import Page from "@/app/admin/(protected)/programs/page";

export default function CampusProgramsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
