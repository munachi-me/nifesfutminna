import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("profile card system", () => {
  it("uses the shared portrait shell for member and public cards", () => {
    expect(read("src/components/profiles/MemberProfileCard.tsx")).toContain("ProfileCardShell");
    expect(read("src/components/members/ProfileCard.tsx")).toContain("ProfileCardShell");
    const shell = read("src/components/profiles/ProfileCardShell.tsx");
    expect(shell).toContain("data-profile-image");
    expect(shell).toContain("aspect-[4/5]");
    expect(shell).not.toContain("aspect-square");
    expect(shell).toContain("data-card-link");
    expect(shell).toContain("whitespace-nowrap");
    expect(shell).not.toContain("topRight");
  });

  it("shows campus, forum and unit metadata with contact actions only for authorised Excos", () => {
    const directoryCard = read("src/components/profiles/MemberProfileCard.tsx");
    expect(directoryCard).toContain("member.campus");
    expect(directoryCard).toContain("member.family");
    expect(directoryCard).toContain("member.unit");
    expect(directoryCard).toContain("member.isExco");
    expect(directoryCard).toContain("phoneHref");
    expect(directoryCard).toContain('join(" • ")');
    expect(directoryCard).not.toContain(" Campus");
    expect(directoryCard).not.toContain("mailto:");
    expect(directoryCard).not.toContain('name="eye"');

    const publicCard = read("src/components/members/ProfileCard.tsx");
    expect(publicCard).toContain("shortDesignation(primaryPosition)");
    expect(publicCard).toContain("whatsappHref");
    expect(publicCard).not.toContain("mailto:");
    expect(publicCard).not.toContain('name="eye"');
    expect(publicCard).not.toContain("topRight");
  });

  it("uses the same birthday card for today and upcoming celebrations", () => {
    const birthdayCard = read("src/components/birthdays/MemberBirthdayCard.tsx");
    expect(birthdayCard).toContain("MemberProfileCard");
    expect(birthdayCard).toContain("MemberBirthdayTodayStrip");
    expect(birthdayCard).toContain("MemberBirthdayWeekPanel");
    expect(birthdayCard).toContain("Today");
    expect(birthdayCard).toContain("occurrenceLabel");
    expect(birthdayCard).toContain("birthdayLabel");
    expect(birthdayCard).toContain("grid-cols-2");
  });

  it("keeps the Admin Portal birthday presentation separate from the member cards", () => {
    const adminBirthday = read("src/components/birthdays/BirthdayMemberCard.tsx");
    expect(adminBirthday).not.toContain("MemberProfileCard");
    expect(adminBirthday).toContain("BirthdayTodayStrip");
    expect(adminBirthday).toContain("BirthdayWeekPanel");
  });

  it("keeps the birthday greeting celebratory without emoji-dependent glyphs", () => {
    const greeting = read("src/components/birthdays/BirthdayGreeting.tsx");
    expect(greeting).toContain("Happy Birthday, {name}!");
    expect(greeting).not.toContain("🎉");
  });
});
