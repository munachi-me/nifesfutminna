import Page from "@/app/admin/(protected)/prayer-requests/page";

export default function CampusPrayerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; campus?: string; updated?: string; error?: string }>;
}) {
  return <Page searchParams={searchParams} />;
}
