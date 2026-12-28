import sharp from "sharp";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getStorageProvider, isStorageConfigured } from "@/lib/storage";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { getBirthdayFlyerAccess } from "@/modules/birthdays/birthday-celebration.service";

export const runtime = "nodejs";

function clientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

async function fetchFlyer(file: { secureUrl: string | null; storageKey: string; resourceType: string; visibility: string }) {
  if (!isStorageConfigured()) {
    if (!file.secureUrl) return null;
    const response = await fetch(file.secureUrl.startsWith("/") ? new URL(file.secureUrl, "http://localhost").toString() : file.secureUrl);
    return response.ok ? response : null;
  }
  const provider = getStorageProvider();
  const url = file.secureUrl || (file.visibility === "PUBLIC"
    ? provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw")
    : provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw"));
  if (!url) return null;
  const response = await fetch(url);
  return response.ok ? response : null;
}

export async function GET(request: NextRequest, context: { params: Promise<{ occurrenceId: string }> }) {
  const limit = checkRateLimit({
    key: rateLimitKey("birthday-flyer", clientIp(request)),
    maxAttempts: 120,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } });
  }

  const { occurrenceId } = await context.params;
  try {
    const workspaceActor = await getWorkspaceActor().catch(() => null);
    const actor = workspaceActor ?? (await getCurrentActor().catch(() => null));
    const access = await getBirthdayFlyerAccess(actor, occurrenceId);
    if (!access) return new Response("Not found", { status: 404 });

    const download = request.nextUrl.searchParams.get("download") === "1";
    const requestedFormat = request.nextUrl.searchParams.get("format")?.toLowerCase();
    const wantsPng = requestedFormat === "png";
    const wantsJpeg = requestedFormat === "jpg" || requestedFormat === "jpeg";
    const file = access.file;
    if (!download && !wantsPng && file.visibility === "PUBLIC" && file.secureUrl) {
      return Response.redirect(file.secureUrl, 302);
    }
    if (!download && !wantsPng && isStorageConfigured() && file.visibility === "PUBLIC") {
      return Response.redirect(getStorageProvider().publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format), 302);
    }

    const upstream = await fetchFlyer(file);
    if (!upstream) return new Response("Flyer temporarily unavailable", { status: 503 });

    const contentType = wantsPng ? "image/png" : wantsJpeg ? "image/jpeg" : file.mimeType || "image/png";
    const headers = new Headers({
      "Content-Type": contentType,
      "Cache-Control": access.isPublic ? "public, max-age=3600, s-maxage=86400" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    const fileName = wantsPng
      ? file.originalName.replace(/\.[^.]+$/, "") + ".png"
      : wantsJpeg
        ? file.originalName.replace(/\.[^.]+$/, "") + ".jpg"
        : file.originalName;
    if (download) {
      headers.set("Content-Disposition", `attachment; filename="${encodeURIComponent(fileName)}"`);
    } else {
      headers.set("Content-Disposition", `inline; filename="${encodeURIComponent(fileName)}"`);
    }
    if (wantsPng || wantsJpeg) {
      const source = Buffer.from(await upstream.arrayBuffer());
      const converted = wantsPng
        ? await sharp(source).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
        : await sharp(source).jpeg({ quality: 94, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
      return new Response(converted, { headers });
    }
    return new Response(upstream.body, { headers });
  } catch {
    return NextResponse.json({ error: "FLYER_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
