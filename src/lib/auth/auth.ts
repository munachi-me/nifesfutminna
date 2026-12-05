import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db/client";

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
 * Better Auth — email/password only. Email verification is not required for
 * initial activation. Cookies stay host-only; do not add a domain attribute.
 */
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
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
    requireEmailVerification: false,
    minPasswordLength: 10,
    autoSignIn: true,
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
  user: {
    additionalFields: {
      phone: { type: "string", required: false },
      gender: { type: "string", required: false },
      campusId: { type: "string", required: false },
      department: { type: "string", required: false },
      academicLevel: { type: "string", required: false },
      location: { type: "string", required: false },
      matricNumber: { type: "string", required: false },
    },
  },
  session: {
    expiresIn: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
  },
  plugins: [nextCookies()],
});
