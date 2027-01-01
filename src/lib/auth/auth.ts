import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { bearer, emailOTP, username } from "better-auth/plugins";
import type { PrismaClient } from "@prisma/client";
import { normalizeCampusKey, prisma, type CampusKey } from "@/lib/db/client";

function secret(): string {
  const value = process.env.BETTER_AUTH_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET must be set in production");
  }
  return "development-only-secret-change-me";
}

const appUrl = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const primaryDomain = process.env.PRIMARY_DOMAIN;

/**
 * Better Auth — email/password with a single-use six-digit email verification
 * code. Accounts are created unverified; the member portal is gated until the
 * code is accepted and progressive onboarding is complete. Password reset
 * stays a link-based flow. Cookies stay host-only; do not add a domain
 * attribute.
 */
export const MEMBER_SESSION_SECONDS = 7 * 24 * 60 * 60;

function createAuth(db: PrismaClient) {
  return betterAuth({
    database: prismaAdapter(db, { provider: "postgresql" }),
    secret: secret(),
    baseURL: appUrl,
    trustedOrigins: [
      appUrl,
      ...(primaryDomain
        ? [`https://${primaryDomain}`, `https://app.${primaryDomain}`, `http://${primaryDomain}`]
        : []),
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      autoSignIn: false,
      async sendResetPassword({ user, url }) {
        const { sendTemplatedEmail } = await import("@/modules/notifications/services/email.service");
        const { emailTemplates } = await import("@/modules/notifications/templates");
        await sendTemplatedEmail({
          to: user.email,
          template: "password-reset",
          rendered: emailTemplates.passwordReset(url),
        });
      },
    },
    emailVerification: {
      sendOnSignUp: false,
      sendOnSignIn: false,
      autoSignInAfterVerification: true,
      expiresIn: 10 * 60,
    },
    user: {
      additionalFields: {
        username: { type: "string", required: true },
        usernameNormalized: { type: "string", required: true },
        phone: { type: "string", required: false },
        gender: { type: "string", required: false },
        campusId: { type: "string", required: false },
        department: { type: "string", required: false },
        academicLevel: { type: "string", required: false },
        location: { type: "string", required: false },
        matricNumber: { type: "string", required: false },
        birthdayDay: { type: "number", required: false },
        birthdayMonth: { type: "number", required: false },
      },
    },
    session: {
      expiresIn: MEMBER_SESSION_SECONDS,
      updateAge: 24 * 60 * 60,
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    rateLimit: {
      enabled: process.env.AUTH_RATE_LIMIT_DISABLED !== "1",
      window: 60,
      max: 30,
    },
    advanced: {
      cookiePrefix: "better-auth",
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
        displayUsername: false,
        usernameValidator: (value) => /^[A-Za-z][A-Za-z0-9_]{2,29}$/.test(value),
      }),
      emailOTP({
        overrideDefaultEmailVerification: true,
        otpLength: 6,
        expiresIn: 10 * 60,
        allowedAttempts: 5,
        storeOTP: "hashed",
        rateLimit: { window: 60, max: 3 },
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== "email-verification") return;
          const user = await db.user.findUnique({
            where: { email },
            select: { id: true, name: true },
          });
          const { sendTemplatedEmail } = await import("@/modules/notifications/services/email.service");
          const { emailTemplates } = await import("@/modules/notifications/templates");
          await sendTemplatedEmail({
            to: email,
            template: "email-verification",
            rendered: emailTemplates.verificationCode(user?.name ?? "there", otp),
            options: {
              category: "SECURITY",
              relatedUserId: user?.id,
              storePayload: false,
            },
          });
        },
      }),
      bearer(),
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;

let authInstance: Auth | undefined;

function getAuth(): Auth {
  if (!authInstance) authInstance = createAuth(prisma);
  return authInstance;
}

/**
 * Better Auth's Prisma adapter reads the generated runtime data model when it
 * is constructed. Defer construction so route modules can be imported during
 * Next.js build-time data collection without a database URL.
 */
export const auth = new Proxy({} as Auth, {
  get(_target, property) {
    const instance = getAuth();
    const value = Reflect.get(instance, property);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

/** @deprecated Authentication is no longer campus-database specific. */
export const gkAuth = auth;
/** @deprecated Authentication is no longer campus-database specific. */
export const bossoAuth = auth;

export function authForCampus(campus: CampusKey | string) {
  if (!normalizeCampusKey(campus)) throw new Error("Invalid campus for authentication.");
  return auth;
}
