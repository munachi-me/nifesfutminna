import Page from "@/app/super-admin/(protected)/system/roles/page";

export default async function CampusRolesPage({
  params,
  searchParams,
}: {
  params: Promise<{ campusKey: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { campusKey } = await params;
  const query = await searchParams;
  return <Page searchParams={Promise.resolve({ ...query, campus: campusKey })} />;
}
