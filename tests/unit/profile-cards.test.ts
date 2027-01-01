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

  it("builds a responsive birthday banner with the member photo and flyer actions", () => {
    const greeting = read("src/components/birthdays/BirthdayGreeting.tsx");
    expect(greeting).toContain("data-birthday-banner");
    expect(greeting).toContain("w-full max-w-full min-w-0");
    expect(greeting).toContain("[overflow-wrap:anywhere]");
    expect(greeting).toContain("data-birthday-banner-content");
    expect(greeting).not.toContain("aspect-[16/9]");
    expect(greeting).not.toContain("sm:min-h-[24rem]");
    expect(greeting).toContain("Happy Birthday, {celebration.firstName}!");
    expect(greeting).toContain("View Flyer");
    expect(greeting).toContain("Download Flyer");
    expect(greeting).toContain("ProfileImage");
    expect(greeting).toContain("BirthdayFlyerPreview");
    expect(greeting).not.toContain("🎉");
  });

  it("keeps the flyer preview focused on the artwork with PNG and JPG downloads", () => {
    const preview = read("src/components/birthdays/BirthdayFlyerPreview.tsx");
    expect(preview).toContain("data-birthday-preview");
    expect(preview).toContain("Download PNG");
    expect(preview).toContain("Download JPG");
    expect(preview).toContain("Preparing your flyer");
    expect(preview).toContain("onError");
    expect(preview).toContain("aria-modal");
  });
});
