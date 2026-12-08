import Page from "@/app/admin/(protected)/training/page";

export default function CampusTrainingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Page searchParams={searchParams as never} />;
}
