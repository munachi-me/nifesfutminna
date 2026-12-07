import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { retrieveMemberPhoto } from "@/modules/files/files.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  const actor = (await getCurrentActor()) ?? (await getWorkspaceActor());
  try {
    return await retrieveMemberPhoto(userId, actor);
  } catch {
    return NextResponse.json({ error: "PHOTO_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
