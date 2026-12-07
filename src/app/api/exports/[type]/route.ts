import { getWorkspaceActor } from "@/lib/auth/workspace";
import {
  EXPORT_TYPES,
  ExportError,
  generateExport,
  type ExportFilters,
  type ExportFormat,
  type ExportType,
} from "@/modules/reports";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FORMATS = new Set<ExportFormat>(["csv", "xlsx", "pdf"]);

function parseDate(value: string | null, endOfDay = false): Date | undefined {
  if (!value) return undefined;
  const date = new Date(endOfDay ? `${value}T23:59:59.999` : `${value}T00:00:00.000`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export async function GET(request: Request, context: { params: Promise<{ type: string }> }) {
  const actor = await getWorkspaceActor();
  if (!actor) return new Response("Unauthorized", { status: 401 });

  const { type: rawType } = await context.params;
  if (!EXPORT_TYPES.includes(rawType as ExportType)) {
    return new Response("Unknown export type", { status: 404 });
  }
  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "csv") as ExportFormat;
  if (!FORMATS.has(format)) return new Response("Unsupported format", { status: 400 });

  const filters: ExportFilters = {
    from: parseDate(url.searchParams.get("from")),
    to: parseDate(url.searchParams.get("to"), true),
    q: url.searchParams.get("q")?.trim() || undefined,
    level: url.searchParams.get("level") || undefined,
    campusId: url.searchParams.get("campus") || undefined,
    unitId: url.searchParams.get("unit") || undefined,
    familyId: url.searchParams.get("family") || undefined,
    sessionId: url.searchParams.get("session") || undefined,
    programId: url.searchParams.get("program") || undefined,
    status: url.searchParams.get("status") || undefined,
  };

  try {
    const exported = await generateExport({
      actor,
      type: rawType as ExportType,
      format,
      filters,
      generatedBy: actor.isSuperAdmin ? "Super Administrator" : actor.roleLabel,
    });
    const body =
      typeof exported.body === "string" ? exported.body : new Uint8Array(exported.body);
    return new Response(body, {
      headers: {
        "Content-Type": exported.contentType,
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Export-Rows": String(exported.rowCount),
      },
    });
  } catch (error) {
    if (error instanceof ExportError) {
      const status = error.code === "FORBIDDEN" ? 403 : 400;
      return new Response(error.code, { status });
    }
    console.error("Export failed", error instanceof Error ? error.message : "unknown error");
    return new Response("Export failed", { status: 500 });
  }
}
