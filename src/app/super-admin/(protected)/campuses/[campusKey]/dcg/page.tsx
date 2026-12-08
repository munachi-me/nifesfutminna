import Page from "@/app/admin/(protected)/dcg/page";

export default function CampusDcgPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
