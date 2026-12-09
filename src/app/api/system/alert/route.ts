import { bossoPrisma, gkPrisma } from "@/lib/db/client";

/** Critical alert intake (backup failure, DB health, security). CRON_SECRET protected. */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { category?: string; message?: string };
  if (!body.category || !body.message) return Response.json({ error: "category and message required" }, { status: 422 });
  await Promise.all([
    gkPrisma.adminAlert.create({ data: { category: body.category, message: body.message } }),
    bossoPrisma.adminAlert.create({ data: { category: body.category, message: body.message } }),
  ]);
  return Response.json({ ok: true }, { status: 201 });
}
