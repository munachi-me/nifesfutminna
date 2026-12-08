import Page from "@/app/admin/(protected)/members/page";

export default function CampusMembersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
