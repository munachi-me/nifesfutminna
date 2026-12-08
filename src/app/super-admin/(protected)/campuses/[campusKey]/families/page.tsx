import Page from "@/app/admin/(protected)/families/page";

export default function CampusFamiliesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
