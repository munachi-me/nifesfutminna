import Page from "@/app/admin/(protected)/audit/page";

export default function CampusAuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
