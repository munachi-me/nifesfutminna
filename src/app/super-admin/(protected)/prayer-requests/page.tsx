import type { Metadata } from "next";
import { PrayerRequestsList } from "@/components/admin/prayer/PrayerRequestsList";

export const metadata: Metadata = { title: "Prayer requests" };

export default async function SuperAdminPrayerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; campus?: string; updated?: string; error?: string }>;
}) {
  return <PrayerRequestsList searchParams={await searchParams} />;
}
