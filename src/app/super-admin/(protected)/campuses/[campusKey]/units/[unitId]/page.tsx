import Page from "@/app/admin/(protected)/units/[unitId]/page";

export default async function CampusUnitPage({ params, searchParams }: {
  params: Promise<{ campusKey: string; unitId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Page params={Promise.resolve(await params) as never} searchParams={searchParams as never} />;
}
