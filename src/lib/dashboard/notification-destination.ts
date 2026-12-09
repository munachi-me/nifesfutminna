export type NotificationDestinationInput = {
  variant: "member" | "admin";
  mode?: "member" | "admin";
  isSuperAdmin?: boolean;
};

/**
 * Resolves the notification inbox from the active workspace, not from a
 * hard-coded link. The Super Administrator context is a separate system
 * workspace even though it renders through the admin shell.
 */
export function notificationDestination({
  variant,
  mode,
  isSuperAdmin = false,
}: NotificationDestinationInput): string {
  if (isSuperAdmin) return "/super-admin/system/notifications";
  if (variant === "admin" || mode === "admin") return "/admin/notifications";
  return "/notifications";
}
