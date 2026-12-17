import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("profile card system", () => {
  it("uses the shared portrait shell for member and public cards", () => {
    expect(read("src/components/profiles/MemberProfileCard.tsx")).toContain("ProfileCardShell");
    expect(read("src/components/members/ProfileCard.tsx")).toContain("ProfileCardShell");
    expect(read("src/components/profiles/ProfileCardShell.tsx")).toContain("data-profile-image");
    expect(read("src/components/profiles/ProfileCardShell.tsx")).toContain("aspect-[4/5]");
  });

  it("shows family, unit, campus and role without exposing private contact data", () => {
    const directoryCard = read("src/components/profiles/MemberProfileCard.tsx");
    expect(directoryCard).toContain("Family");
    expect(directoryCard).toContain("Unit");
    expect(directoryCard).toContain("member.campus");
    expect(directoryCard).not.toContain("member.phone");
    expect(directoryCard).not.toContain("member.email");

    const publicCard = read("src/components/members/ProfileCard.tsx");
    expect(publicCard).toContain("badge={primaryPosition}");
    expect(publicCard).toContain("whatsappHref");
  });

  it("uses the same birthday card for today and upcoming celebrations", () => {
    const birthdayCard = read("src/components/birthdays/MemberBirthdayCard.tsx");
    expect(birthdayCard).toContain("MemberProfileCard");
    expect(birthdayCard).toContain("MemberBirthdayTodayStrip");
    expect(birthdayCard).toContain("MemberBirthdayWeekPanel");
    expect(birthdayCard).toContain("Today");
    expect(birthdayCard).toContain("occurrenceLabel");
  });

  it("keeps the birthday greeting celebratory without emoji-dependent glyphs", () => {
    const greeting = read("src/components/birthdays/BirthdayGreeting.tsx");
    expect(greeting).toContain("Happy Birthday, {name}!");
    expect(greeting).not.toContain("🎉");
  });
});
