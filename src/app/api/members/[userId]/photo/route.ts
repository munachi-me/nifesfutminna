import { NextResponse, type NextRequest } from "next/server";
import { retrieveMemberPhoto } from "@/modules/files/files.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ userId: string }> }) {
  const { userId } = await context.params;
  try {
    return await retrieveMemberPhoto(userId, null);
  } catch {
    return NextResponse.json({ error: "PHOTO_RETRIEVAL_FAILED" }, { status: 500 });
  }
}
