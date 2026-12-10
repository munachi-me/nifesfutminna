import Page from "@/app/admin/(protected)/forum-promotion/page";

export default function CampusForumsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
