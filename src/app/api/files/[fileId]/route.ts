import { getCurrentActor } from "@/lib/auth/server";
import { retrieveFile } from "@/modules/files/files.service";

/** Private-file retrieval is always backend-authorized; never a raw Drive URL. */
export async function GET(_req: Request, ctx: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await ctx.params;
  const actor = await getCurrentActor();
  return retrieveFile(fileId, actor);
}
