import { getCampusPrisma, prisma } from "@/lib/db/client";
import { compareCampuses } from "@/lib/campuses";
import { countAcross, findCampusRowsAcross } from "@/lib/db/cross-campus";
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
import { getPrayerAccess } from "@/modules/prayer/prayer.service";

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
        { label: "My certificates", href: "/dashboard/certificates", icon: "programs" },
        { label: "My memberships", href: "/dashboard/memberships", icon: "members" },
      ],
    },
    {
      label: "Community",
      items: [
        { label: "My Forum", href: "/families", icon: "families" },
        { label: "My Unit", href: "/units", icon: "units" },
        { label: "My DCG", href: "/dcg", icon: "dcg" },
        { label: "Members Directory", href: "/directory", icon: "members" },
        { label: "Birthdays", href: "/birthdays", icon: "birthday" },
      ],
    },
    {
      label: "Engage",
      items: [
        { label: "Attendance", href: "/attendance", icon: "attendance" },
        { label: "Notifications", href: "/notifications", icon: "bell" },
      ],
    },
  ];
}

export async function buildSuperAdminNavigation() {
    const [campuses, unitPending, familyPending, servicePending, prayerPending, deletionPending, failedEmail, failedCleanup] = await Promise.all([
      findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } })),
      countAcross((db) => db.unitMembershipApplication.count({ where: { status: "PENDING" } })),
      countAcross((db) => db.familyMembershipApplication.count({ where: { status: "PENDING" } })),
      countAcross((db) => db.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } })),
      countAcross((db) => db.prayerRequest.count({ where: { status: { in: ["NEW", "RECEIVED"] } } })),
      countAcross((db) => db.accountDeletionRequest.count({ where: { status: "PENDING" } })),
      countAcross((db) => db.emailDeliveryRecord.count({ where: { status: "FAILED" } })),
      countAcross((db) => db.assetDeletionJob.count({ where: { status: "FAILED" } })),
    ]);

    const nav: DashboardNavGroup[] = [
        {
          label: "Control centre",
          items: [
            { label: "Overview", href: "/admin", icon: "overview" as const },
            { label: "System overview", href: "/admin/system", icon: "settings" as const },
            { label: "Audit log", href: "/admin/audit", icon: "audit" as const },
            { label: "Reports & exports", href: "/admin/reports", icon: "audit" as const },
          ],
        },
        {
          label: "People & organization",
          items: [
            ...campuses.map((campus) => ({
              label: `${campus.name} campus`,
              href: `/admin/campuses/${campus.key.toLowerCase()}`,
              icon: "overview" as const,
            })),
            { label: "Members", href: "/admin/members", icon: "members" as const },
            { label: "Birthdays", href: "/super-admin/birthdays", icon: "birthday" as const },
            { label: "Applications", href: "/admin/applications", icon: "attendance" as const, badge: unitPending + familyPending },
            { label: "Leadership", href: "/admin/leadership", icon: "leadership" as const },
            { label: "Forums", href: "/admin/families", icon: "families" as const },
            { label: "Units", href: "/admin/units", icon: "units" as const },
            { label: "Forum promotion", href: "/admin/forum-promotion", icon: "families" as const },
            { label: "DCG", href: "/admin/dcg", icon: "dcg" as const },
          ],
        },
        {
          label: "Programs & operations",
          items: [
            { label: "Programs", href: "/admin/programs", icon: "programs" as const },
            { label: "Announcements", href: "/admin/announcements", icon: "announcements" as const },
            { label: "Attendance", href: "/admin/attendance", icon: "attendance" as const },
            { label: "Attendance follow-up", href: "/admin/attendance/follow-up", icon: "attendance" as const },
            { label: "Training records", href: "/admin/training", icon: "programs" as const },
            { label: "Service requests", href: "/admin/services", icon: "services" as const, badge: servicePending },
            { label: "Prayer requests", href: "/admin/prayer-requests", icon: "services" as const, badge: prayerPending },
          ],
        },
        {
          label: "System",
          items: [
            { label: "Files & media", href: "/admin/system/storage", icon: "files" as const },
            { label: "Email delivery", href: "/admin/system/email", icon: "mail" as const, badge: failedEmail },
            { label: "Notifications", href: "/admin/system/notifications", icon: "bell" as const },
            { label: "Deletion requests", href: "/admin/account-deletion-requests", icon: "trash" as const, badge: deletionPending },
            { label: "Deleted accounts", href: "/admin/deleted-accounts", icon: "trash" as const },
            { label: "Cleanup & health", href: "/admin/system/cleanup", icon: "shield" as const, badge: failedCleanup },
            { label: "Role assignments", href: "/admin/system/roles", icon: "roles" as const },
            { label: "Access review", href: "/admin/system/access", icon: "members" as const },
            { label: "Security alerts", href: "/admin/system/alerts", icon: "bell" as const },
            { label: "System settings", href: "/admin/system/settings", icon: "settings" as const },
          ],
        },
      ];
    const superPath = (href: string) => (href === "/admin" ? "/super-admin" : href.replace(/^\/admin/, "/super-admin"));
    return {
      nav: nav.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item, href: superPath(item.href) })) })),
      roleLabel: "Super Administrator",
      contextLabel: "System-wide access",
    };
}

export async function buildAdminNavigation(actor: Actor) {
  if (actor.isSuperAdmin) {
    return { nav: [] as DashboardNavGroup[], roleLabel: "Member", contextLabel: "No administrative scope" };
  }

  if (!hasAdminAccess(actor)) {
    return { nav: [] as DashboardNavGroup[], roleLabel: "Member", contextLabel: "No administrative scope" };
  }

  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, [
    ...MEMBER_PERMISSIONS,
    ...UNIT_PERMISSIONS,
    ...FAMILY_PERMISSIONS,
    "leadership:manage",
    "dcg:manage",
    "dcg:cell.manage",
    "dcg:content.manage",
    "programs:manage",
    "announcements:manage",
    ...ATTENDANCE_PERMISSIONS,
    ...SERVICE_PERMISSIONS,
    "prayer:manage",
    "audit:read",
    "accounts:deletion.review",
  ]);
  const unitIds = unitIdsFor(actor, [...UNIT_PERMISSIONS, ...MEMBER_PERMISSIONS, ...ATTENDANCE_PERMISSIONS, "announcements:manage", "programs:manage"]);
  const familyIds = familyIdsFor(actor, [...FAMILY_PERMISSIONS, ...MEMBER_PERMISSIONS, ...ATTENDANCE_PERMISSIONS, "announcements:manage", "programs:manage"]);

  const [campuses, unitPending, familyPending, servicePending, deletionPending, prayerAccess] = await Promise.all([
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      orderBy: { sortOrder: "asc" },
    }).then((rows) => rows.sort(compareCampuses)),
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
      ? prisma.serviceRequest.count({
          where: {
            status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
            ...(system
              ? {}
              : {
                  OR: [
                    ...(unitIds.length ? [{ assignedUnitId: { in: unitIds } }] : []),
                    ...(campusIds.length ? [{ serviceType: { unit: { campusId: { in: campusIds } } } }] : []),
                  ],
                }),
          },
        })
      : Promise.resolve(0),
    hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system
      ? prisma.accountDeletionRequest.count({
          where: {
            status: "PENDING",
            ...(system ? {} : { user: { campusId: { in: campusIds.length ? campusIds : ["none"] } } }),
          },
        })
      : Promise.resolve(0),
    getPrayerAccess(actor),
  ]);

  const prayerPending = prayerAccess.all
    ? await countAcross((db) => db.prayerRequest.count({ where: { status: { in: ["NEW", "RECEIVED"] } } }))
    : (
        await Promise.all(
          prayerAccess.campusKeys.map(async (key) => {
            const db = getCampusPrisma(key);
            const campus = await db.campus.findUnique({ where: { key }, select: { id: true } });
            return campus
              ? db.prayerRequest.count({ where: { campusId: campus.id, status: { in: ["NEW", "RECEIVED"] } } })
              : 0;
          }),
        )
      ).reduce((total, value) => total + value, 0);

  const organizationItems = [
    ...(hasPermissionAssignment(actor, MEMBER_PERMISSIONS)
      ? [
          { label: "Members", href: "/admin/members", icon: "members" as const },
          { label: "Birthdays", href: "/admin/birthdays", icon: "birthday" as const },
        ]
      : []),
    ...(hasPermissionAssignment(actor, ["leadership:manage"])
      ? [{ label: "Leadership", href: "/admin/leadership", icon: "leadership" as const }]
      : []),
    ...(hasPermissionAssignment(actor, FAMILY_PERMISSIONS)
      ? [{ label: "Forums", href: "/admin/families", icon: "families" as const }]
      : []),
    ...(hasPermissionAssignment(actor, UNIT_PERMISSIONS)
      ? [{ label: "Units", href: "/admin/units", icon: "units" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["members:manage", "families:reassign"])
      ? [{ label: "Forum promotion", href: "/admin/forum-promotion", icon: "families" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["dcg:manage", "dcg:cell.manage"])
      ? [{ label: "DCG", href: "/admin/dcg", icon: "dcg" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["dcg:content.manage"])
      ? [{ label: "DCG content", href: "/admin/dcg/content", icon: "announcements" as const }]
      : []),
  ];

  const operationItems = [
    ...(hasPermissionAssignment(actor, [...UNIT_PERMISSIONS, ...FAMILY_PERMISSIONS])
      ? [{ label: "Applications", href: "/admin/applications", icon: "attendance" as const, badge: unitPending + familyPending }]
      : []),
    ...(hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])
      ? [{ label: "Programs", href: "/admin/programs", icon: "programs" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ["announcements:manage"])
      ? [{ label: "Announcements", href: "/admin/announcements", icon: "announcements" as const }]
      : []),
    ...(hasPermissionAssignment(actor, ATTENDANCE_PERMISSIONS)
      ? [
          { label: "Attendance", href: "/admin/attendance", icon: "attendance" as const },
          { label: "Attendance follow-up", href: "/admin/attendance/follow-up", icon: "attendance" as const },
        ]
      : []),
    ...(hasPermissionAssignment(actor, ["members:manage"])
      ? [{ label: "Training records", href: "/admin/training", icon: "programs" as const }]
      : []),
    ...(hasPermissionAssignment(actor, SERVICE_PERMISSIONS)
      ? [{ label: "Services", href: "/admin/services", icon: "services" as const, badge: servicePending }]
      : []),
    ...(prayerAccess.all || prayerAccess.campusKeys.length > 0
      ? [{ label: "Prayer requests", href: "/admin/prayer-requests", icon: "services" as const, badge: prayerPending }]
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
  ];

  const groups: DashboardNavGroup[] = [
    { label: "Overview", items: [{ label: "Dashboard", href: "/admin", icon: "overview" }] },
  ];

  if (campuses.length > 0) {
    groups.push({
      label: "Campuses",
      items: campuses.map((campus) => ({
        label: `${campus.name} campus`,
        href: `/admin/campuses/${campus.key.toLowerCase()}`,
        icon: "overview" as const,
      })),
    });
  }
  if (organizationItems.length > 0) groups.push({ label: "Organization", items: organizationItems });
  if (operationItems.length > 0) groups.push({ label: "Operations", items: operationItems });
  if (governanceItems.length > 0) groups.push({ label: "Governance", items: governanceItems });

  const campusWorkspace = actor.workspaceBase?.match(/^\/admin\/campuses\/[^/]+/)?.[0] ?? null;
  const workspaceHref = (href: string) =>
    campusWorkspace && href.startsWith("/admin/") && !href.startsWith("/admin/campuses/")
      ? `${campusWorkspace}${href.slice("/admin".length)}`
      : href;
  const scopedGroups = groups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, href: workspaceHref(item.href) })),
  }));

  const primary = actor.assignments.find((assignment) => assignment.permissions.length > 0);
  const roleLabel = system
    ? "Super Administrator"
    : primary
      ? primary.roleKey
          .replaceAll("_", " ")
          .toLowerCase()
          .replace(/\b\w/g, (character) => character.toUpperCase())
      : "Member";

  const scope = campuses.length > 0
    ? campuses.map((campus) => campus.name).join(" · ")
    : primary?.scopeType === "UNIT"
      ? "Unit-scoped access"
      : primary?.scopeType === "FAMILY"
        ? "Forum-scoped access"
        : "Assigned scope";

  return { nav: scopedGroups, roleLabel, contextLabel: scope };
}
