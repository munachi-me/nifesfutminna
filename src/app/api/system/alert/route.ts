import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/client";

/** Critical alert intake (backup failure, DB health, security). CRON_SECRET protected. */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { category?: string; message?: string; dedupeKey?: string };
  if (!body.category || !body.message) return Response.json({ error: "category and message required" }, { status: 422 });

  const hourBucket = new Date().toISOString().slice(0, 13);
  const digest = createHash("sha256")
    .update(`${body.category}\n${body.message}`)
    .digest("hex")
    .slice(0, 32);
  const dedupeKey = body.dedupeKey?.trim()
    ? body.dedupeKey.trim().slice(0, 200)
    : `admin-alert:${hourBucket}:${digest}`;

  try {
    await prisma.adminAlert.create({
      data: { category: body.category, message: body.message, dedupeKey },
    });
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return Response.json({ ok: true, deduplicated: true }, { status: 200 });
    }
    throw error;
  }
}
