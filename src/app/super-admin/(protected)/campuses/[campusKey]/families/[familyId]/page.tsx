import Page from "@/app/admin/(protected)/families/[familyId]/page";

export default async function CampusFamilyPage({ params, searchParams }: {
  params: Promise<{ campusKey: string; familyId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Page params={Promise.resolve(await params) as never} searchParams={searchParams as never} />;
}
