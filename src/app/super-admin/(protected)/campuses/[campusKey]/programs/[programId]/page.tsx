import Page from "@/app/admin/(protected)/programs/[programId]/page";

export default async function CampusProgramPage({ params, searchParams }: {
  params: Promise<{ campusKey: string; programId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Page params={Promise.resolve(await params) as never} searchParams={searchParams as never} />;
}
