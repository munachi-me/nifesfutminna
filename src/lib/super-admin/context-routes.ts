const GLOBAL_SECTIONS = [
  "/system",
  "/audit",
  "/reports",
  "/account-deletion-requests",
  "/deleted-accounts",
] as const;

/**
 * Control centre and System routes are deliberately system-wide. Campus
 * context is only meaningful for the remaining Super Administrator sections.
 */
export function isSuperAdminGlobalPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/super-admin") return true;
  return GLOBAL_SECTIONS.some(
    (section) => path === `/super-admin${section}` || path.startsWith(`/super-admin${section}/`),
  );
}
