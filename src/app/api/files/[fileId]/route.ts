import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { allCampusPrismas } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { retrieveFile } from "@/modules/files/files.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await context.params;
  const workspaceActor = await getWorkspaceActor();
  try {
    if (workspaceActor?.isSuperAdmin) {
      let last: Response | null = null;
      for (const { key } of allCampusPrismas()) {
        const response = await runWithCampus(key, () => retrieveFile(fileId, workspaceActor));
        if (response.status !== 404) return response;
        last = response;
      }
      return last ?? new Response("Not found", { status: 404 });
    }
    const actor = workspaceActor ?? (await getCurrentActor());
    return await retrieveFile(fileId, actor);
  } catch {
    return NextResponse.json({ error: "FILE_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
