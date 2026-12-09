import { bossoPrisma, gkPrisma } from "@/lib/db/client";

/** Cron callback from GitHub Actions backup workflow (CRON_SECRET protected). */
export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { status?: string };
  await Promise.all([
    gkPrisma.backupRun.create({ data: { status: body.status === "success" ? "SUCCESS" : "FAILED", finishedAt: new Date() } }),
    bossoPrisma.backupRun.create({ data: { status: body.status === "success" ? "SUCCESS" : "FAILED", finishedAt: new Date() } }),
  ]);
  return Response.json({ ok: true });
}
