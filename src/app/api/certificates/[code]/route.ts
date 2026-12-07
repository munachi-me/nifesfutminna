import { NextResponse, type NextRequest } from "next/server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getCurrentActor } from "@/lib/auth/server";
import { buildCertificatePdf } from "@/modules/training/certificate-pdf";
import { canDownloadCompletion, findCompletionByCode } from "@/modules/training/training.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  const completion = await findCompletionByCode(code);
  if (!completion) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

  const actor = (await getWorkspaceActor()) ?? (await getCurrentActor());
  if (!(await canDownloadCompletion(actor, completion))) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const pdf = await buildCertificatePdf({
    memberName: completion.user.name,
    title: completion.title,
    completedAt: completion.completedAt,
    certificateCode: completion.certificateCode,
    campusName: completion.user.campus?.name ?? null,
  });

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${completion.certificateCode}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
