import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { retrieveFile } from "@/modules/files/files.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await context.params;
  const actor = (await getWorkspaceActor()) ?? (await getCurrentActor());
  try {
    return await retrieveFile(fileId, actor);
  } catch {
    return NextResponse.json({ error: "FILE_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
