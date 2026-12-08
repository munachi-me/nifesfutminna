import Page from "@/app/admin/(protected)/announcements/page";

export default function CampusAnnouncementsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
