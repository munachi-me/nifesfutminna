import Page from "@/app/admin/(protected)/attendance/[sessionId]/page";

export default async function CampusSessionPage({ params, searchParams }: {
  params: Promise<{ campusKey: string; sessionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Page params={Promise.resolve(await params) as never} searchParams={searchParams as never} />;
}
