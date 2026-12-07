import { redirect } from "next/navigation";

/** Anonymised account records are Super Administrator-only. */
export default function LegacyDeletedAccountsPage() {
  redirect("/admin");
}
