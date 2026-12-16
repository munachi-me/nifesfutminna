"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authForCampus } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";
import { setActiveCampus } from "@/lib/db/campus-context";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import {
  adminLoginRateLimitKey,
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from "@/lib/auth/admin-login-rate-limit";
import { clearAdminContext, setAdminContext } from "@/lib/auth/admin-context";
import { findAccountByIdentifier } from "@/modules/members/member-identity.service";
import { validateUsername } from "@/modules/registration/username";
import {
  adminLandingPath,
  getActiveAdminAssignment,
  lookupActiveAdminPositionsByEmailAcrossCampuses,
  type AdminPositionOption,
} from "@/modules/administration/admin-positions";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

async function requestIp(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() || headerStore.get("x-real-ip") || "unknown";
}

function isValidIdentifier(identifier: string): boolean {
  return identifier.includes("@")
    ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier)
    : validateUsername(identifier).ok;
}

export async function lookupAdminPositionsAction(
  identifierInput: string,
): Promise<{ ok: true; positions: AdminPositionOption[] } | { ok: false; reason: "RATE_LIMITED" | "INVALID_IDENTIFIER" }> {
  const identifier = identifierInput.trim();
  if (!isValidIdentifier(identifier)) return { ok: false, reason: "INVALID_IDENTIFIER" };
  const ip = await requestIp();
  const limit = checkRateLimit({
    key: rateLimitKey("admin-position-lookup", ip, identifier.toLowerCase()),
    maxAttempts: 30,
    windowMs: 60_000,
  });
  if (!limit.allowed) return { ok: false, reason: "RATE_LIMITED" };
  const account = await findAccountByIdentifier(identifier);
  if (!account) return { ok: true, positions: [] };
  return { ok: true, positions: await lookupActiveAdminPositionsByEmailAcrossCampuses(account.email) };
}

export async function adminLoginAction(form: FormData) {
  const identifier = value(form, "identifier");
  const password = String(form.get("password") ?? "");
  const assignmentId = value(form, "assignmentId");
  const ip = await requestIp();
  const rateKey = adminLoginRateLimitKey("member", identifier.toLowerCase() || "unknown", ip);

  const limit = await checkAdminLoginRateLimit(rateKey);
  if (!limit.allowed) redirect("/admin/login?error=RATE_LIMITED");

  if (!identifier || !password || !assignmentId) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const account = await findAccountByIdentifier(identifier);
  if (!account) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }
  const email = account.email;

  const options = await lookupActiveAdminPositionsByEmailAcrossCampuses(email);
  const selected = options.find((option) => option.assignmentId === assignmentId);
  const campusKey = selected?.campusKey ?? null;
  if (!campusKey) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const db = prisma;
  const user = await db.user.findUnique({ where: { email }, select: { id: true, status: true } });
  if (!user || user.status !== "ACTIVE") {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  const assignment = await getActiveAdminAssignment(user.id, assignmentId, new Date(), db);
  if (!assignment) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  let signedInUserId: string | null = null;
  try {
    const result = await authForCampus(campusKey).api.signInEmail({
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

  const rechecked = await getActiveAdminAssignment(user.id, assignmentId, new Date(), db);
  if (!rechecked) {
    try {
      await authForCampus(campusKey).api.signOut({ headers: await headers() });
    } catch {
      // The admin context was never established.
    }
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/admin/login?error=INVALID_ADMIN_LOGIN");
  }

  await setActiveCampus(campusKey);
  await setAdminContext(user.id, assignmentId);
  await db.securityEvent.create({
    data: { userId: user.id, eventType: "ADMIN_LOGIN_SUCCESS", ipAddress: ip, detail: "member-admin" },
  });
  redirect(`${adminLandingPath(rechecked.option)}?welcome=1`);
}

export async function adminLogoutAction() {
  await clearAdminContext();
  try {
    await authForCampus("GK").api.signOut({ headers: await headers() });
  } catch {
    // The member session may already have expired.
  }
  redirect("/admin/login?loggedout=1");
}
