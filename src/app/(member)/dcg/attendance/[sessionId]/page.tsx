import { redirect } from "next/navigation";

export default async function MemberDcgAttendancePage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  redirect(`/admin/attendance/${sessionId}`);
}
