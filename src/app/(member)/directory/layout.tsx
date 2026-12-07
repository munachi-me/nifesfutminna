import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";

export default async function DirectoryLayout({ children }: { children: React.ReactNode }) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const viewer = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { status: true, isGraduate: true, emailVerified: true },
  });
  if (!viewer || viewer.status !== "ACTIVE" || viewer.isGraduate || !viewer.emailVerified) {
    redirect("/dashboard");
  }
  return children;
}
