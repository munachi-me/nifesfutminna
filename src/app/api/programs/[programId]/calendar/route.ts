import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor, getMemberPortalAccess } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { isEligibleForProgram } from "@/modules/programs/programs.service";
import { buildProgramCalendar } from "@/modules/programs/program-calendar";

export async function GET(_request: NextRequest, context: { params: Promise<{ programId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const access = await getMemberPortalAccess(actor.id);
  if (!access?.emailVerified) return NextResponse.json({ error: "EMAIL_VERIFICATION_REQUIRED" }, { status: 403 });
  if (!access.onboardingCompletedAt) return NextResponse.json({ error: "ONBOARDING_REQUIRED" }, { status: 403 });

  const { programId } = await context.params;
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (!(await isEligibleForProgram(actor.id, program))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const filename = program.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "program";
  return new NextResponse(buildProgramCalendar(program, appUrl), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
