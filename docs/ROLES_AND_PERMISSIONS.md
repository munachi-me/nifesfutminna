# Roles and Permissions

RBAC + resource scope. Authorization runs server-side for every protected read/write (`src/lib/rbac/authorize.ts`).

| Role | Default grants (seed templates, configurable) | Scope |
|---|---|---|
| Technical Super Admin | all permissions | SYSTEM |
| Central executives | verification, members(+contact), leadership, programs, announcements, attendance, audit, units/families management | SYSTEM/CENTRAL (cross-campus) |
| Campus President | verification, members(+contact), leadership, programs(+approve), announcements, attendance, units/families/DCG/services, audit | CAMPUS (own) |
| Campus General Secretary | verification, members(+contact), programs, announcements, attendance, services, audit | CAMPUS (own) |
| Campus Follow-up Secretary | verification:decide, members:read ONLY | CAMPUS (own) |
| Unit head | unit management, unit membership decisions, programs, announcements, attendance manage/mark, members:read, files | UNIT (own unit) |
| Selected unit executive | EMPTY by default — unit head grants individually | UNIT |
| Family head | family management, membership decisions, programs, announcements, attendance, members:read | FAMILY (own campus family) |
| Selected family executive | EMPTY by default — family head delegates individually | FAMILY |
| Verified member | verification:request | own record |
| Pending user | public pages, own profile/verification status, support only | — |
| Public visitor | public pages and public announcements | — |

Enforced behaviors (tested in `tests/unit/rbac.test.ts`):
- Campus isolation both directions; central roles cross campuses per granted permissions only.
- Follow-up Secretary verifies own campus and gains NO unrelated permissions.
- Unit/family heads cannot verify general student status.
- A selected unit executive may mark attendance but not approve membership (granular keys).
- Status gates: PENDING_VERIFICATION / SUSPENDED / GRADUATED / DEACTIVATED lose member privileges.
- Audit log readable only with `audit:read`; no write/delete path exists.

Exact central/campus position roster and permission mapping remains an open owner decision (DECISIONS.md).
