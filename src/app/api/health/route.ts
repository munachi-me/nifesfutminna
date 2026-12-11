import { prisma } from "@/lib/db/client";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const campuses = await prisma.campus.count();
    return Response.json({ status: "ok", database: "up", campuses, time: new Date().toISOString() });
  } catch {
    return Response.json({ status: "degraded", database: "down" }, { status: 503 });
  }
}
