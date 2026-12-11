import DirectoryMemberPage from "@/app/(member)/directory/[userId]/page";

export default async function MemberDetailPage({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return DirectoryMemberPage({ params: Promise.resolve({ userId: memberId }) });
}
