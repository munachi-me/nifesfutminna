import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";

export default async function SecuritySettings() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const user = await prisma.user.findUnique({ where: { id: actor.id }, include: { twoFactor: true } });
  const privileged = actor.assignments.some((a) =>
    a.roleKey === "SUPER_ADMIN" || a.roleKey === "CENTRAL_EXEC" ||
    a.roleKey === "CAMPUS_PRESIDENT" || a.roleKey === "CAMPUS_GEN_SEC" || a.roleKey === "CAMPUS_FOLLOWUP_SEC");
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Security settings</h1>
      <Card title="Two-factor authentication">
        {privileged ? (
          <p className="text-sm text-amber-700">2FA is mandatory for your administrative role{user?.twoFactor?.enabled ? " — currently enabled" : " — setup required before admin use"}.</p>
        ) : (
          <p className="text-sm text-slate-600">2FA is optional for members but encouraged{user?.twoFactor?.enabled ? " — currently enabled" : ""}.</p>
        )}
      </Card>
      <Card title="Sessions">
        <p className="text-sm text-slate-600">Member sessions expire after 30 days of inactivity; administrator sessions after 12 hours. &quot;Log out of all devices&quot; is available in the account menu.</p>
      </Card>
      <Card title="Security notifications">
        <p className="text-sm text-slate-600">You are notified of password changes, email changes, new-device logins where detectable, suspension and reactivation.</p>
      </Card>
    </div>
  );
}
