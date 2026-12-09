"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { bossoPrisma, gkPrisma } from "@/lib/db/client";
import {
  adminLoginRateLimitKey,
  checkAdminLoginRateLimit,
  recordAdminLoginFailure,
} from "@/lib/auth/admin-login-rate-limit";
import {
  clearSuperAdminSession,
  isSuperAdminConfigured,
  setSuperAdminSession,
  verifySuperAdminCredentials,
} from "@/lib/auth/super-admin";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

async function requestIp(): Promise<string> {
  const headerStore = await headers();
  return headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() || headerStore.get("x-real-ip") || "unknown";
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

  const established = await setSuperAdminSession();
  if (!established) {
    await recordAdminLoginFailure(rateKey, ip);
    redirect("/super-admin/login?error=NOT_CONFIGURED");
  }

  await Promise.allSettled([
    gkPrisma.securityEvent.create({
      data: { eventType: "SUPER_ADMIN_LOGIN_SUCCESS", ipAddress: ip, detail: "environment-super-admin" },
    }),
    bossoPrisma.securityEvent.create({
      data: { eventType: "SUPER_ADMIN_LOGIN_SUCCESS", ipAddress: ip, detail: "environment-super-admin" },
    }),
  ]);
  redirect("/super-admin?welcome=1");
}

export async function superAdminLogoutAction() {
  await clearSuperAdminSession();
  redirect("/super-admin/login?loggedout=1");
}
