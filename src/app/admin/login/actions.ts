"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import {
  adminLoginRateLimitKey,
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from "@/lib/auth/admin-login-rate-limit";
import { clearAdminContext, setAdminContext } from "@/lib/auth/admin-context";
import {
  clearSuperAdminSession,
  getSuperAdminSession,
  isSuperAdminConfigured,
  setSuperAdminSession,
  verifySuperAdminCredentials,
} from "@/lib/auth/super-admin";
import {
  adminLandingPath,
  getActiveAdminAssignment,
  lookupActiveAdminPositionsByEmail,
  type AdminPositionOption,
} from "@/modules/administration/admin-positions";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

async function requestIp(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() || headerStore.get("x-real-ip") || "unknown";
}

export async function lookupAdminPositionsAction(
  emailInput: string,
): Promise<{ ok: true; positions: AdminPositionOption[] } | { ok: false; reason: "RATE_LIMITED" | "INVALID_EMAIL" }> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, reason: "INVALID_EMAIL" };
  const ip = await requestIp();
  const limit = checkRateLimit({
    key: rateLimitKey("admin-position-lookup", ip, email),
    maxAttempts: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return { ok: false, reason: "RATE_LIMITED" };
  return { ok: true, positions: await lookupActiveAdminPositionsByEmail(email) };
}

export async function adminLoginAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const assignmentId = value(form, "assignmentId");
  const ip = await requestIp();
  const rateKey = adminLoginRateLimitKey("member", email || "unknown", ip);

  const limit = await checkAdminLoginRateLimit(rateKey);
  if (!limit.allowed) redirect("/admin/login?error=RATE_LIMITED");

  if (!email || !password || !assignmentId) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, status: true } });
  if (!user || user.status !== "ACTIVE") {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const assignment = await getActiveAdminAssignment(user.id, assignmentId);
  if (!assignment) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  let signedInUserId: string | null = null;
  try {
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: await headers(),
    });
    signedInUserId = result.user?.id ?? null;
  } catch {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  if (!signedInUserId || signedInUserId !== user.id) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const rechecked = await getActiveAdminAssignment(user.id, assignmentId);
  if (!rechecked) {
    try {
      await auth.api.signOut({ headers: await headers() });
    } catch {
      // The admin context was never established.
    }
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  await clearSuperAdminSession();
  await setAdminContext(user.id, assignmentId);
  await prisma.securityEvent.create({
    data: { userId: user.id, eventType: "ADMIN_LOGIN_SUCCESS", ipAddress: ip, detail: "member-admin" },
  });
  redirect(`${adminLandingPath(rechecked.option)}?welcome=1`);
}

export async function superAdminLoginAction(form: FormData) {
  const username = value(form, "username");
  const password = String(form.get("password") ?? "");
  const ip = await requestIp();
  const rateKey = adminLoginRateLimitKey("super", username || "unknown", ip);

  if (!isSuperAdminConfigured()) redirect("/super-admin/login?error=NOT_CONFIGURED");

  const limit = await checkAdminLoginRateLimit(rateKey);
  if (!limit.allowed) redirect("/super-admin/login?error=RATE_LIMITED");

  if (!username || !password || !verifySuperAdminCredentials(username, password)) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/super-admin/login?error=INVALID_SUPER_ADMIN_LOGIN");
  }

  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // No member session is required for the environment login.
  }
  await clearAdminContext();
  const established = await setSuperAdminSession();
  if (!established) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/super-admin/login?error=NOT_CONFIGURED");
  }

  await prisma.securityEvent.create({
    data: { eventType: "SUPER_ADMIN_LOGIN_SUCCESS", ipAddress: ip, detail: "environment-super-admin" },
  });
  redirect("/super-admin/members?welcome=1");
}

export async function adminLogoutAction() {
  const wasSuperAdmin = Boolean(await getSuperAdminSession());
  await clearAdminContext();
  await clearSuperAdminSession();
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // The administrator may have signed in only with the environment credential.
  }
  redirect(wasSuperAdmin ? "/super-admin/login?loggedout=1" : "/admin/login?loggedout=1");
}
