import { afterAll, describe, expect, it } from "vitest";
import { authForCampus } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";

const auth = authForCampus("GK");
const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdUserIds: string[] = [];

suite("username sign-in", () => {
  afterAll(async () => {
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("creates a username and signs in with it case-insensitively", async () => {
    const email = `qa-username-${suffix}@example.com`;
    const username = `qa_user_${Date.now().toString(36)}`;
    const password = "CorrectHorseBattery1";
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });

    const result = await auth.api.signUpEmail({
      body: {
        name: "QA Username",
        email,
        username,
        usernameNormalized: username,
        password,
        campusId: campus.id,
        gender: "MALE",
        academicLevel: "200",
        department: "Computer Science",
        location: "Hostel",
        birthdayDay: 14,
        birthdayMonth: 6,
      },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });
    const userId = result.user?.id;
    if (userId) createdUserIds.push(userId);

    const stored = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(stored.username).toBe(username.toLowerCase());
    expect(stored.usernameNormalized).toBe(username.toLowerCase());

    const otp = await auth.api.createVerificationOTP({ body: { email, type: "email-verification" } });
    await auth.api.verifyEmailOTP({
      body: { email, otp },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });

    const signedIn = await auth.api.signInUsername({
      body: { username: username.toUpperCase(), password },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });
    expect(signedIn.user.id).toBe(userId);
  });

  it("rejects a duplicate username even when the case differs", async () => {
    const username = `qa_dupe_${Date.now().toString(36)}`;
    const firstEmail = `qa-username-first-${suffix}@example.com`;
    const secondEmail = `qa-username-second-${suffix}@example.com`;
    const password = "CorrectHorseBattery1";

    const first = await auth.api.signUpEmail({
      body: { name: "QA First", email: firstEmail, username, usernameNormalized: username, password },
      headers: new Headers({ origin: "http://localhost:3000" }),
    });
    if (first.user?.id) createdUserIds.push(first.user.id);

    await expect(
      auth.api.signUpEmail({
        body: {
          name: "QA Second",
          email: secondEmail,
          username: username.toUpperCase(),
          usernameNormalized: username,
          password,
        },
        headers: new Headers({ origin: "http://localhost:3000" }),
      }),
    ).rejects.toBeTruthy();

    const matches = await prisma.user.findMany({ where: { usernameNormalized: username } });
    expect(matches).toHaveLength(1);
    expect(await prisma.user.findUnique({ where: { email: secondEmail } })).toBeNull();
  });
});
