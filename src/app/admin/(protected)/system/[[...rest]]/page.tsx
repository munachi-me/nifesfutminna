import { redirect } from "next/navigation";

/**
 * System-wide tools are owned by the Super Administrator. Legacy /admin/system
 * links are safe to send back to the ordinary administration overview.
 */
export default function LegacyAdminSystemPage() {
  redirect("/admin");
}
