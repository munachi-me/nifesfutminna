import Page from "@/app/admin/(protected)/prayer-requests/[requestId]/page";

export default function CampusPrayerRequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ campusKey: string; requestId: string }>;
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  return <Page params={params} searchParams={searchParams} />;
}
