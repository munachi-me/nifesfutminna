export type ServiceCatalogCampus = {
  key: string;
  name: string;
};

export type ServiceCatalogItem = {
  name: string;
  description: string | null;
  campuses: ServiceCatalogCampus[];
};

type ServiceTypeRow = {
  name: string;
  description: string | null;
  unit: {
    campus: ServiceCatalogCampus;
  };
};

/**
 * Service types are stored per campus unit so requests route to the right
 * campus team. The public catalogue is grouped by service name so a service
 * that exists at both campuses is shown once, with its campus coverage.
 */
export function groupServiceTypes(rows: ServiceTypeRow[]): ServiceCatalogItem[] {
  const grouped = new Map<string, ServiceCatalogItem>();

  for (const row of rows) {
    const existing = grouped.get(row.name);
    if (!existing) {
      grouped.set(row.name, {
        name: row.name,
        description: row.description,
        campuses: [row.unit.campus],
      });
      continue;
    }

    if (!existing.campuses.some((campus) => campus.key === row.unit.campus.key)) {
      existing.campuses.push(row.unit.campus);
    }
  }

  return [...grouped.values()]
    .map((item) => ({
      ...item,
      campuses: [...item.campuses].sort((a, b) => campusOrder(a.key) - campusOrder(b.key)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const CAMPUS_ORDER = ["GK", "BOSSO"];

function campusOrder(key: string): number {
  const index = CAMPUS_ORDER.indexOf(key);
  return index === -1 ? CAMPUS_ORDER.length : index;
}

export function campusCoverage(campuses: ServiceCatalogCampus[]): string {
  const names = campuses.map((campus) => (campus.key === "GK" ? "GK" : campus.name));
  if (names.length <= 1) return names[0] ?? "NIFES FUTMinna";
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`;
}
