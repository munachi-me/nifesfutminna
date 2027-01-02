import type { MobileUser } from "./types";

export type PortalKey = "member" | "admin";

export interface PortalOption {
  key: PortalKey;
  label: string;
  detail: string;
}

export function hasAdminPortal(user: Pick<MobileUser, "adminPositions"> | null | undefined): boolean {
  return Boolean(user?.adminPositions.length);
}

export function availablePortals(user: Pick<MobileUser, "adminPositions"> | null | undefined): PortalOption[] {
  const portals: PortalOption[] = [
    { key: "member", label: "Member portal", detail: "Dashboard, community, attendance and notices" },
  ];
  if (hasAdminPortal(user)) {
    portals.push({
      key: "admin",
      label: "Admin portal",
      detail: user?.adminPositions.map((position) => position.label).join(" · ") ?? "Scoped leadership tools",
    });
  }
  return portals;
}
