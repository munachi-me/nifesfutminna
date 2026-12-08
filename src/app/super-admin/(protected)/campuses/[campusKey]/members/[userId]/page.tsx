import Page from "@/app/admin/(protected)/members/[userId]/page";

export default async function CampusMemberPage({ params, searchParams }: {
  params: Promise<{ campusKey: string; userId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Page params={Promise.resolve(await params) as never} searchParams={searchParams as never} />;
}
