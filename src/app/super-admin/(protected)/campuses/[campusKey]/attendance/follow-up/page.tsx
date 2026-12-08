import Page from "@/app/admin/(protected)/attendance/follow-up/page";

export default function CampusAttendanceFollowUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
