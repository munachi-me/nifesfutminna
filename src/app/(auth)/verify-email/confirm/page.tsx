import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";

function errorCode(error: unknown): string {
  if (!error || typeof error !== "object" || !("body" in error)) return "INVALID_LINK";
  const code = (error as { body?: { code?: string } }).body?.code;
  return code === "TOKEN_EXPIRED" ? "CODE_EXPIRED" : "INVALID_LINK";
}

export default async function VerifyEmailConfirm({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  if (error) redirect(`/verify-email?error=${error === "TOKEN_EXPIRED" ? "CODE_EXPIRED" : "INVALID_LINK"}`);
  if (!token) redirect("/verify-email?error=INVALID_LINK");
  try {
    await auth.api.verifyEmail({ query: { token } });
  } catch (cause) {
    redirect(`/verify-email?error=${errorCode(cause)}`);
  }
  redirect("/verify-email/success");
}
