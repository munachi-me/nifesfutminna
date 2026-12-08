import { redirect } from "next/navigation";

export default async function CampusRootPage({ params }: { params: Promise<{ campusKey: string }> }) {
  const { campusKey } = await params;
  redirect(`/super-admin/campuses/${campusKey.toLowerCase()}/members`);
}
