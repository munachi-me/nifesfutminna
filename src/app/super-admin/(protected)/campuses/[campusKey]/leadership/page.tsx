import Page from "@/app/admin/(protected)/leadership/page";

export default function CampusLeadershipPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
