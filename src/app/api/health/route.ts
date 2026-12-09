import { allCampusPrismas } from "@/lib/db/client";

export async function GET() {
  const checks = await Promise.allSettled(allCampusPrismas().map(({ db }) => db.$queryRaw`SELECT 1`));
  const down = checks.filter((check) => check.status === "rejected").length;
  if (down > 0) {
    return Response.json({ status: "degraded", database: down === checks.length ? "down" : "partial", failed: down }, { status: 503 });
  }
  return Response.json({ status: "ok", database: "up", campuses: checks.length, time: new Date().toISOString() });
}
