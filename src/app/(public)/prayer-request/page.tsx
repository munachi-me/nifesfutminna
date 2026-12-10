import { PrayerPage } from "@/components/public/PrayerPage";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Prayer Request",
  description: "Share a private prayer request with the authorised NIFES FUTMinna prayer team. No account is required.",
  path: "/prayer-request",
});

export default function PrayerRequestRoute() {
  return <PrayerPage />;
}
