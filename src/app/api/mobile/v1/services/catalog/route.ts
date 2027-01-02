import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { mobileJson } from "@/lib/api/mobile";
import type { MobileServiceCatalogItem } from "@nifes/contracts";

export async function GET() {
  const rows = await prisma.serviceType.findMany({
    where: { isActive: true },
    include: { unit: { include: { campus: true } } },
    orderBy: [{ name: "asc" }],
  });
  const services: MobileServiceCatalogItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    campusId: row.unit.campusId,
    campusKey: normalizeCampusKey(row.unit.campus.key) ?? "GK",
    campusName: row.unit.campus.name,
    unitName: row.unit.name,
  }));
  return mobileJson({ services });
}
