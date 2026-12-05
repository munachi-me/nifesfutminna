import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { getAdminActor } from "@/lib/auth/admin-server";
import { retrieveFile } from "@/modules/files/files.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await context.params;
  const actor = (await getAdminActor()) ?? (await getCurrentActor());
  try {
    return await retrieveFile(fileId, actor);
  } catch {
    return NextResponse.json({ error: "FILE_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
