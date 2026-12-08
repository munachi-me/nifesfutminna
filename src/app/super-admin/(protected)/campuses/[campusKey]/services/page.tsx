import Page from "@/app/admin/(protected)/services/page";

export default function CampusServicesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
