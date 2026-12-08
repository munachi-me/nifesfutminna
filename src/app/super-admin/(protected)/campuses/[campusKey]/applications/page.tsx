import Page from "@/app/admin/(protected)/applications/page";

export default function CampusApplicationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
