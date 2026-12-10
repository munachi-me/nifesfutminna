import { PrayerPage } from "@/components/public/PrayerPage";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Prayer",
  description: "Share a private prayer request with the authorised NIFES FUTMinna prayer team. No account is required.",
  path: "/prayer",
});

export default function PrayerRoute() {
  return <PrayerPage />;
}
