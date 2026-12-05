import { prisma } from "@/lib/db/client";
import {
  can,
  campusIdsFor,
  familyIdsFor,
  hasAdminAccess,
  hasPermissionAssignment,
  unitIdsFor,
  type Actor,
} from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import type { DashboardNavGroup } from "@/components/dashboard/DashboardShell";

const MEMBER_PERMISSIONS: readonly PermissionKey[] = [
  "members:read",
  "members:read.contact",
  "members:read.brothers",
  "members:read.sisters",
  "members:manage",
  "members:manage.brothers",
  "members:manage.sisters",
];

const UNIT_PERMISSIONS: readonly PermissionKey[] = ["units:manage", "units:membership.decide"];
const FAMILY_PERMISSIONS: readonly PermissionKey[] = ["families:manage", "families:membership.decide", "families:head.assign"];
const ATTENDANCE_PERMISSIONS: readonly PermissionKey[] = ["attendance:manage", "attendance:mark", "attendance:correct"];
const SERVICE_PERMISSIONS: readonly PermissionKey[] = ["services:manage", "services:review"];

export function memberNavigation(): DashboardNavGroup[] {
  return [
    {
      label: "Your space",
      items: [
        { label: "Overview", href: "/dashboard", icon: "overview" },
        { label: "Programs", href: "/dashboard/programs", icon: "programs" },
        { label: "Announcements", href: "/dashboard/announcements", icon: "announcements" },
      ],
    },
    {
      label: "Community",
      items: [
        { label: "My memberships", href: "/dashboard/memberships", icon: "members" },
        { label: "Units", href: "/units", icon: "units" },
        { label: "Families", href: "/families", icon: "families" },
        { label: "DCG", href: "/dcg", icon: "dcg" },
      ],
    },
    {
      label: "Engage",
      items: [
        { label: "Attendance", href: "/attendance", icon: "attendance" },
        { label: "Notifications", href: "/notifications", icon: "bell" },
      ],
    },
    {
      label: "Account",
      items: [
        { label: "Profile", href: "/profile", icon: "user" },
        { label: "Settings", href: "/settings", icon: "settings" },
      ],
    },
  ];
}

export async function buildAdminNavigation(actor: Actor) {
  if (actor.isSuperAdmin) {
    return {
      nav: [
        {
          label: "System",
          items: [
            { label: "Dashboard", href: "/admin", icon: "overview" as const },
            { label: "System tools", href: "/admin/system", icon: "settings" as const },
          ],
        },
        {
          label: "People",
          items: [{ label: "Member administration", href: "/admin/members", icon: "members" as const }],
        },
        {
          label: "Governance",
          items: [{ label: "Audit log", href: "/admin/audit", icon: "audit" as const }],
        },
      ],
      roleLabel: "Super Administrator",
    };
  }
  if (!hasAdminAccess(actor)) {
    return { nav: [] as DashboardNavGroup[], roleLabel: "Member" };
  }

  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, [
    ...MEMBER_PERMISSIONS,
    ...UNIT_PERMISSIONS,
    ...FAMILY_PERMISSIONS,
    "leadership:manage",
    "dcg:manage",
    "programs:manage",
    "announcements:manage",
    ...ATTENDANCE_PERMISSIONS,
    ...SERVICE_PERMISSIONS,
    "audit:read",
    "accounts:deletion.review",
  ]);
  const unitIds = unitIdsFor(actor, [...UNIT_PERMISSIONS, ...MEMBER_PERMISSIONS, ...ATTENDANCE_PERMISSIONS, "announcements:manage", "programs:manage"]);
  const familyIds = familyIdsFor(actor, [...FAMILY_PERMISSIONS, ...MEMBER_PERMISSIONS, ...ATTENDANCE_PERMISSIONS, "announcements:manage", "programs:manage"]);

  const [campuses, units, families, unitPending, familyPending, servicePending, deletionPending] = await Promise.all([
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      orderBy: { name: "asc" },
    }),
    unitIds.length > 0
      ? prisma.unit.findMany({ where: { id: { in: unitIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    familyIds.length > 0
      ? prisma.campusFamily.findMany({
          where: { id: { in: familyIds } },
          select: { id: true, identity: { select: { name: true, level: true } } },
          orderBy: { identity: { level: "asc" } },
        })
      : Promise.resolve([]),
    hasPermissionAssignment(actor, UNIT_PERMISSIONS)
      ? prisma.unitMembershipApplication.count({
          where: {
            status: "PENDING",
            OR: [
              ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
              ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : []),
            ],
          },
        })
      : Promise.resolve(0),
    hasPermissionAssignment(actor, FAMILY_PERMISSIONS)
      ? prisma.familyMembershipApplication.count({
          where: {
            status: "PENDING",
            OR: [
              ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
              ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : []),
            ],
          },
        })
      : Promise.resolve(0),
    hasPermissionAssignment(actor, SERVICE_PERMISSIONS)
      ? prisma.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } })
      : Promise.resolve(0),
    hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system
      ? prisma.accountDeletionRequest.count({
          where: {
            status: "PENDING",
            ...(system ? {} : { user: { campusId: { in: campusIds.length ? campusIds : ["none"] } } }),
          },
        })
      : Promise.resolve(0),
  ]);

  const peopleItems = [
    ...(hasPermissionAssignment(actor, MEMBER_PERMISSIONS)
      ? [{ label: "Members", href: "/admin/members", icon: "members" as const }]
      : []),
    ...(hasPermissionAssignment(actor, UNIT_PERMISSIONS) || hasPermissionAssignment(actor, FAMILY_PERMISSIONS)
      ? [{ label: "Applications", href: "/admin/applications", icon: "attendance" as const, badge: unitPending + familyPending }]
      : []),
    ...(hasPermissionAssignment(actor, UNIT_PERMISSIONS)
      ? [{ label: "Units", href: "/admin/units", icon: "units" as const }]
      : []),
    ...(hasPermissionAssignment(actor, FAMILY_PERMISSIONS)
      ? [{ label: "Families", href: "/admin/families", icon: "families" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["leadership:manage"])
      ? [{ label: "Leadership", href: "/admin/leadership", icon: "leadership" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["dcg:manage"])
      ? [{ label: "DCG", href: "/admin/dcg", icon: "dcg" as const }]
      : []),
  ];

  const operationItems = [
    ...(hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])
      ? [{ label: "Programs", href: "/admin/programs", icon: "programs" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["announcements:manage"])
      ? [{ label: "Announcements", href: "/admin/announcements", icon: "announcements" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ATTENDANCE_PERMISSIONS)
      ? [{ label: "Attendance", href: "/admin/attendance", icon: "attendance" as const }]
      : []),
    ...(hasPermissionAssignment(actor, SERVICE_PERMISSIONS)
      ? [{ label: "Services", href: "/admin/services", icon: "services" as const, badge: servicePending }]
      : []),
  ];

  const governanceItems = [
    ...(hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system
      ? [{ label: "Deletion requests", href: "/admin/account-deletion-requests", icon: "trash" as const, badge: deletionPending }]
      : []),
    ...(hasPermissionAssignment(actor, ["audit:read"])
      ? [{ label: "Audit log", href: "/admin/audit", icon: "audit" as const }]
      : []),
    { label: "Settings", href: "/admin/settings", icon: "settings" as const },
    ...(system ? [{ label: "System", href: "/admin/system", icon: "shield" as const }] : []),
  ];

  const groups: DashboardNavGroup[] = [{ label: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: "overview" }] }];

  if (campuses.length > 0) {
    groups.push({
      label: "Campuses",
      items: campuses.map((campus) => ({
        label: campus.name,
        href: `/admin/campus/${campus.key.toLowerCase()}`,
        icon: "overview" as const,
      })),
    });
  }

  if (peopleItems.length > 0) groups.push({ label: "People", items: peopleItems });
  if (units.length > 0) {
    groups.push({
      label: "My units",
      items: units.map((unit) => ({ label: unit.name, href: `/admin/units/${unit.id}`, icon: "units" as const })),
    });
  }
  if (families.length > 0) {
    groups.push({
      label: "My families",
      items: families.map((family) => ({
        label: `${family.identity.name} (${family.identity.level}L)`,
        href: `/admin/families/${family.id}`,
        icon: "families" as const,
      })),
    });
  }
  if (operationItems.length > 0) groups.push({ label: "Operations", items: operationItems });
  if (governanceItems.length > 0) groups.push({ label: "Governance", items: governanceItems });

  const primary = actor.assignments.find((assignment) => assignment.permissions.length > 0);
  const roleLabel = system
    ? "Super Administrator"
    : primary
      ? primary.roleKey
          .replaceAll("_", " ")
          .toLowerCase()
          .replace(/\b\w/g, (character) => character.toUpperCase())
      : "Member";

  return { nav: groups, roleLabel };
}
