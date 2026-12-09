import type { Metadata } from "next";
import { PrayerRequestDetail } from "@/components/admin/prayer/PrayerRequestDetail";

export const metadata: Metadata = { title: "Prayer request" };

export default async function SuperAdminPrayerRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  const { requestId } = await params;
  return <PrayerRequestDetail requestId={requestId} searchParams={await searchParams} />;
}
