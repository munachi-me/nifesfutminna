import Page from "@/app/admin/(protected)/attendance/page";

export default function CampusAttendancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
