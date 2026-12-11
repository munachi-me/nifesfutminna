import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getCampusPrisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { RowActionGroupLabel, RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/dashboard/Icon";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import {
  createDcgGroupAction,
  deleteDcgGroupAction,
  setDcgGroupActiveAction,
  updateDcgGroupAction,
} from "@/app/admin/actions";
import { CampusTabs } from "@/components/app/CampusTabs";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { adminCampusSectionPath } from "@/lib/routes";

const CELL_TYPES = [
  { value: "ON_CAMPUS", label: "On campus" },
  { value: "OFF_CAMPUS", label: "Off campus" },
];

const COMPOSITIONS = [
  { value: "MIXED", label: "Mixed" },
  { value: "MALE_ONLY", label: "Brothers only" },
  { value: "FEMALE_ONLY", label: "Sisters only" },
];

export default async function AdminDcg({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string; updated?: string; created?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, error, deleted, updated, created } = await searchParams;
  const campusContext = await resolveCampusContext(actor, ["dcg:manage", "dcg:cell.manage"], campusKey);
  const globalDirectory = Boolean(actor.isSuperAdmin && !campusKey && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const gkDb = getCampusPrisma("GK");
  const gk = campusContext.campuses.find((campus) => campus.key === "GK") ?? (await gkDb.campus.findUnique({ where: { key: "GK" } }));
  if (!gk) return <EmptyState message="GK campus is not configured." />;
  const campusManager = can(actor, "dcg:manage", { campusId: gk.id }) || can(actor, "system:manage");
  const cellFacilitator = hasPermissionAssignment(actor, ["dcg:cell.manage"]);
  const allowed = (selectedCampus === null || selectedCampus.key === "GK") && (campusManager || cellFacilitator);
  const canDelete = can(actor, "system:manage", {});
  if (!allowed && selectedCampus?.key === "GK") return <Notice tone="error">You do not have DCG management access.</Notice>;

  const groups = allowed
    ? await gkDb.dcgGroup.findMany({
        where: {
          campusId: gk.id,
          ...(campusManager ? {} : { facilitatorAssignments: { some: { userId: actor.id, endedAt: null } } }),
        },
        include: {
          _count: {
            select: {
              memberships: true,
              programs: true,
            },
          },
          facilitatorAssignments: {
            where: { endedAt: null },
            include: { user: { select: { id: true, name: true } } },
          },
        },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
      })
    : [];
  const activeMembers = allowed
    ? await gkDb.dcgMembership.groupBy({
        by: ["dcgGroupId"],
        where: { dcgGroup: { campusId: gk.id }, status: "ACTIVE" },
        _count: { _all: true },
      })
    : [];
  const pendingMembers = allowed
    ? await gkDb.dcgMembership.groupBy({
        by: ["dcgGroupId"],
        where: { dcgGroup: { campusId: gk.id }, status: "PENDING" },
        _count: { _all: true },
      })
    : [];
  const activeByGroup = new Map(activeMembers.map((row) => [row.dcgGroupId, row._count._all]));
  const pendingByGroup = new Map(pendingMembers.map((row) => [row.dcgGroupId, row._count._all]));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="DCG administration"
        description="GK campus cells, facilitators and meetings."
        actions={
          campusManager && (selectedCampus === null || selectedCampus.key === "GK") ? (
            <EntityFormDialog
              triggerLabel="Create DCG cell"
              triggerIcon="plus"
              title="Create DCG cell"
              description="Create a GK campus cell with its location, type and meeting rhythm."
              action={createDcgGroupAction}
              submitLabel="Create cell"
              pendingLabel="Creating…"
              size="lg"
            >
              <input type="hidden" name="campusId" value={gk.id} />
              <input type="hidden" name="campusKey" value="GK" />
              <FormGrid>
                <FormField label="Cell name" required>
                  <input name="name" required className="field" />
                </FormField>
                <FormField label="Location">
                  <input name="location" placeholder="e.g. ETF Hall, Room 4" className="field" />
                </FormField>
                <FormField label="Cell type">
                  <select name="cellType" className="field" defaultValue="ON_CAMPUS">
                    {CELL_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>{type.label}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Composition">
                  <select name="genderComposition" className="field" defaultValue="MIXED">
                    {COMPOSITIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Meeting schedule" className="sm:col-span-2">
                  <input name="meetingSchedule" placeholder="e.g. Thursdays, 5:00 PM" className="field" />
                </FormField>
              </FormGrid>
            </EntityFormDialog>
          ) : null
        }
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/dcg`}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
      />
      {selectedCampus && selectedCampus.key !== "GK" ? (
        <EmptyState message="DCG currently operates at GK campus only. Bosso DCG records are not configured." />
      ) : null}
      {error ? (
        <Notice tone="error">
          {error === "HAS_DEPENDENCIES"
            ? "This DCG cell still has programs or announcements. Remove those first, or deactivate the cell instead."
            : error === "FORBIDDEN"
              ? "You do not have permission for that DCG action."
              : error === "DUPLICATE_NAME"
                ? "A DCG cell with that name already exists at GK campus."
                : `That DCG change could not be saved (${error}).`}
        </Notice>
      ) : null}
      {deleted ? <Notice tone="success">DCG cell deleted.</Notice> : null}
      {updated ? <Notice tone="success">DCG change saved.</Notice> : null}
      {created ? <Notice tone="success">DCG cell created.</Notice> : null}

      {selectedCampus === null || selectedCampus.key === "GK" ? (
        <Card title={`DCG cells (${groups.length})`} description="Only GK cells are shown because DCG currently operates at GK campus only.">
          {groups.length === 0 ? <EmptyState message="No DCG cells configured." /> : (
            <div className="overflow-x-auto">
              <table className="app-table min-w-[980px]">
                <thead>
                  <tr>
                    <th>Cell</th>
                    <th>Type</th>
                    <th>Facilitator</th>
                    <th>Members</th>
                    <th>Meetings</th>
                    <th>Status</th>
                    <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
                </thead>
                <tbody>
                  {groups.map((group) => {
                    const facilitator = group.facilitatorAssignments[0]?.user;
                    return (
                      <ClickableTableRow key={`GK:${group.id}`} href={adminCampusSectionPath(actor, "GK", `/dcg/${group.id}`)}>

                        <td>
                          <Link href={adminCampusSectionPath(actor, "GK", `/dcg/${group.id}`)} className="font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                            {group.name}
                          </Link>
                          <p className="text-[11px] text-[var(--app-text-muted)]">{group.location ?? "Location not set"}</p>
                        </td>
                        <td className="text-xs text-[var(--app-text-secondary)]">
                          {group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus"}
                          <span className="block text-[10px] text-[var(--app-text-subtle)]">
                            {COMPOSITIONS.find((option) => option.value === group.genderComposition)?.label}
                          </span>
                        </td>
                        <td className="text-xs">
                          {facilitator ? (
                            <Link href={adminCampusSectionPath(actor, "GK", `/members/${facilitator.id}`)} className="font-medium text-[var(--app-text-secondary)] hover:text-[var(--app-link)]">
                              {facilitator.name}
                            </Link>
                          ) : (
                            <span className="text-[var(--app-text-subtle)]">Not assigned</span>
                          )}
                        </td>
                        <td className="text-xs text-[var(--app-text-secondary)]">
                          {activeByGroup.get(group.id) ?? 0} active
                          <span className="block text-[10px] text-[var(--app-text-subtle)]">
                            {pendingByGroup.get(group.id) ?? 0} pending
                          </span>
                        </td>
                        <td className="text-xs text-[var(--app-text-secondary)]">{group._count.programs}</td>
                        <td><StatusBadge status={group.isActive ? "ACTIVE" : "ARCHIVED"} /></td>
                      <td className="app-action-cell">
                          <RowActionMenu label={`Actions for ${group.name}`}>
                            <RowActionGroupLabel>Manage</RowActionGroupLabel>
                            <RowActionLink href={adminCampusSectionPath(actor, "GK", `/dcg/${group.id}`)} icon="eye">Open cell workspace</RowActionLink>
                            {campusManager ? (
                              <CrudDialogTrigger
                                className="app-menu-item w-full justify-start"
                                icon="pencil"
                                dialog={{
                                  kind: "form",
                                  title: `Edit ${group.name}`,
                                  description: "Update the cell name, location, type, composition and meeting rhythm.",
                                  action: updateDcgGroupAction,
                                  submitLabel: "Save changes",
                                  pendingLabel: "Saving…",
                                  size: "lg",
                                  content: (
                                    <>
                                      <input type="hidden" name="groupId" value={group.id} />
                                      <input type="hidden" name="campusKey" value="GK" />
                                      <FormGrid>
                                        <FormField label="Cell name" required>
                                          <input name="name" required defaultValue={group.name} className="field" />
                                        </FormField>
                                        <FormField label="Location">
                                          <input name="location" defaultValue={group.location ?? ""} placeholder="Location" className="field" />
                                        </FormField>
                                        <FormField label="Cell type">
                                          <select name="cellType" defaultValue={group.cellType} className="field">
                                            {CELL_TYPES.map((type) => (
                                              <option key={type.value} value={type.value}>{type.label}</option>
                                            ))}
                                          </select>
                                        </FormField>
                                        <FormField label="Composition">
                                          <select name="genderComposition" defaultValue={group.genderComposition} className="field">
                                            {COMPOSITIONS.map((option) => (
                                              <option key={option.value} value={option.value}>{option.label}</option>
                                            ))}
                                          </select>
                                        </FormField>
                                        <FormField label="Meeting schedule" className="sm:col-span-2">
                                          <input name="meetingSchedule" defaultValue={group.meetingSchedule ?? ""} placeholder="Meeting schedule" className="field" />
                                        </FormField>
                                      </FormGrid>
                                    </>
                                  ),
                                }}
                              >
                                Edit cell
                              </CrudDialogTrigger>
                            ) : null}
                            {campusManager ? <form action={setDcgGroupActiveAction}>
                              <input type="hidden" name="groupId" value={group.id} />
                              <input type="hidden" name="campusKey" value="GK" />
                              <input type="hidden" name="active" value={group.isActive ? "false" : "true"} />
                              <PendingButton
                                label={group.isActive ? "Archive cell" : "Restore cell"}
                                pendingLabel="Saving…"
                                variant="plain"
                                className="app-menu-item w-full justify-start"
                              >
                                <Icon name={group.isActive ? "close" : "check"} className="h-4 w-4" />
                                {group.isActive ? "Archive cell" : "Restore cell"}
                              </PendingButton>
                            </form> : null}
                            {canDelete ? (
                              <>
                                <RowActionSeparator />
                                <form action={deleteDcgGroupAction} data-row-menu-keep-open>
                                  <input type="hidden" name="groupId" value={group.id} />
                                  <input type="hidden" name="campusKey" value="GK" />
                                  <ConfirmSubmit
                                    label="Delete cell permanently"
                                    pendingLabel="Deleting…"
                                    confirmLabel="Delete permanently"
                                    title="Delete this DCG cell permanently?"
                                    description={`“${group.name}” will be removed if it has no linked members, programs, announcements or files. Archive it instead to keep its history.`}
                                    className="app-menu-item app-menu-danger w-full justify-start"
                                    icon="trash"
                                  />
                                </form>
                              </>
                            ) : null}
                          </RowActionMenu>
                        </td>
                    </ClickableTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
