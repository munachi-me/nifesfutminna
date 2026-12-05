import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db/client";
import { SESSION_POLICY } from "./session";

/**
 * Better Auth - email/password only (spec 6.1). No email verification at
 * registration, no social/phone login. Secure HTTP-only, host-only cookies
 * (do NOT broaden domain across subdomains - spec 4).
 */
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    minPasswordLength: 10,
  },
  session: {
    expiresIn: SESSION_POLICY.memberInactivityDays * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // refresh daily on activity
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // Cookies: Better Auth defaults are HTTP-only/SameSite=Lax; secure in production.
  // No `domain` attribute -> host-only cookies (do not broaden across subdomains).
  plugins: [nextCookies()],
});
