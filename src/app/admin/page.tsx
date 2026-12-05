import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";

export default async function AdminHome() {
  const actor = await getCurrentActor();
  const [pendingVerifications, pendingUnits, pendingFamilies, openServices] = await Promise.all([
    prisma.studentVerificationCase.count({ where: { status: "PENDING" } }),
    prisma.unitMembershipApplication.count({ where: { status: "PENDING" } }),
    prisma.familyMembershipApplication.count({ where: { status: "PENDING" } }),
    prisma.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
  ]);
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card title="Pending verifications"><p className="text-3xl font-bold">{pendingVerifications}</p></Card>
      <Card title="Pending unit applications"><p className="text-3xl font-bold">{pendingUnits}</p></Card>
      <Card title="Pending family applications"><p className="text-3xl font-bold">{pendingFamilies}</p></Card>
      <Card title="Open service requests"><p className="text-3xl font-bold">{openServices}</p></Card>
    </div>
  );
}
