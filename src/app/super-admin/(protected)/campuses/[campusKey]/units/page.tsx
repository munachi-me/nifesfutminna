import Page from "@/app/admin/(protected)/units/page";

export default function CampusUnitsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
