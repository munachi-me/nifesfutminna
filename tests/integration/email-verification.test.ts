import { afterAll, describe, expect, it } from "vitest";
import { authForCampus } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";

const auth = authForCampus("GK");

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdUserIds: string[] = [];
const createdEmails: string[] = [];

async function createUnverifiedUser(label: string) {
  const email = `qa-verify-${label}-${suffix}@example.com`;
  const user = await prisma.user.create({
    data: { name: `QA Verify ${label}`, email, emailVerified: false, status: "ACTIVE" },
  });
  createdUserIds.push(user.id);
  createdEmails.push(email);
  return { user, email };
}

suite("email verification codes", () => {
  afterAll(async () => {
    if (createdEmails.length) {
      await prisma.verification.deleteMany({
        where: { identifier: { in: createdEmails.map((email) => `email-verification:${email}`) } },
      });
    }
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdEmails.length) {
      await prisma.emailDeliveryRecord.deleteMany({ where: { toEmail: { in: createdEmails } } });
    }
  });

  it("creates an unverified account and blocks sign-in until the code is accepted", async () => {
    const email = `qa-verify-signup-${suffix}@example.com`;
    createdEmails.push(email);
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const username = `qa_signup_${Date.now().toString(36)}`;

    const result = await auth.api.signUpEmail({
      body: {
        name: "QA Verify Signup",
        email,
        username,
        usernameNormalized: username,
        password: "CorrectHorseBattery1",
        phone: "08000000000",
        gender: "MALE",
        campusId: campus.id,
        academicLevel: "200",
        department: "Computer Science",
        location: "Hostel",
        matricNumber: null,
        birthdayDay: 14,
        birthdayMonth: 6,
      },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });

    expect(result.user?.email).toBe(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    createdUserIds.push(user.id);
    expect(user.emailVerified).toBe(false);

    await expect(
      auth.api.signInEmail({
        body: { email, password: "CorrectHorseBattery1" },
        headers: new Headers({ origin: "http://localhost:3000" }),
      }),
    ).rejects.toBeTruthy();

    const otp = await auth.api.createVerificationOTP({
      body: { email, type: "email-verification" },
    });
    await auth.api.verifyEmailOTP({
      body: { email, otp },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });

    const signedIn = await auth.api.signInEmail({
      body: { email, password: "CorrectHorseBattery1" },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });
    expect(signedIn.user.email).toBe(email);
  });

  it("verifies an account with a valid six-digit code", async () => {
    const { user, email } = await createUnverifiedUser("valid");
    const otp = await auth.api.createVerificationOTP({
      body: { email, type: "email-verification" },
    });

    expect(otp).toMatch(/^\d{6}$/);
    const result = await auth.api.verifyEmailOTP({
      body: { email, otp },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });

    expect(result.status).toBe(true);
    expect(result.token).toBeTruthy();
    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.emailVerified).toBe(true);

    await expect(
      auth.api.verifyEmailOTP({
        body: { email, otp },
        headers: new Headers({ origin: "http://localhost:3000" }),
      }),
    ).rejects.toBeTruthy();
  });

  it("rejects a wrong code and leaves the account unverified", async () => {
    const { user, email } = await createUnverifiedUser("invalid");
    const otp = await auth.api.createVerificationOTP({
      body: { email, type: "email-verification" },
    });
    const wrong = otp === "000000" ? "111111" : "000000";

    await expect(
      auth.api.verifyEmailOTP({
        body: { email, otp: wrong },
        headers: new Headers({ origin: "http://localhost:3000" }),
      }),
    ).rejects.toBeTruthy();

    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(unchanged.emailVerified).toBe(false);
  });
});
