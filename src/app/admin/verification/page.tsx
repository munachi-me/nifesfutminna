import { getCurrentActor } from "@/lib/auth/server";
import { canVerifyStudents } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminVerification() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  // Campuses the actor may verify for: system scope sees all; campus scope sees own.
  const campusScopes = actor.assignments.filter((a) => a.permissions.includes("verification:decide"));
  const isSystemScope = campusScopes.some((a) => a.scopeType === "SYSTEM");
  const campusIds = campusScopes.map((a) => a.campusId).filter((v): v is string => Boolean(v));
  const cases = await prisma.studentVerificationCase.findMany({
    where: {
      status: "PENDING",
      ...(isSystemScope ? {} : campusIds.length ? { campusId: { in: campusIds } } : { id: "none" }),
    },
    include: { user: { select: { name: true, email: true, department: true, academicLevel: true } }, campus: true },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  return (
    <div>
      <h1 className="text-xl font-bold">Student verification queue</h1>
      <p className="mt-1 text-sm text-slate-600">Scoped to your authorized campuses only. Unit and family heads cannot verify students.</p>
      <div className="mt-4 space-y-3">
        {cases.length === 0 ? <EmptyState message="No pending verification cases in your scope." /> : cases.map((c) => (
          <Card key={c.id} title={`${c.user.name} — ${c.campus.name}`}>
            <p className="text-sm text-slate-600">{c.user.department} · {c.user.academicLevel ?? "level n/a"} · {c.user.email}</p>
            {c.flaggedForReview ? <p className="mt-1 text-xs font-semibold text-red-600">Flagged for review (repeated applications)</p> : null}
            <p className="mt-1 text-xs text-slate-400">Case {c.id}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
