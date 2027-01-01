import { auth } from "@/lib/auth/auth";
import { bearerToken, mobileSessionUserId } from "@/lib/auth/mobile";
import { mobileError, mobileJson } from "@/lib/api/mobile";

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (!token) return mobileError("UNAUTHENTICATED", 401);
  const userId = await mobileSessionUserId(request);
  if (!userId) return mobileError("UNAUTHENTICATED", 401);
  await auth.api
    .signOut({ headers: new Headers({ authorization: `Bearer ${token}` }) })
    .catch(() => undefined);
  return mobileJson({ ok: true });
}
