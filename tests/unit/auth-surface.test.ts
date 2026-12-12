import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("authentication surface", () => {
  it("uses a fixed image composition with only the form column scrolling", () => {
    const shell = read("src/components/auth/AuthShell.tsx");
    expect(shell).toContain("fixed inset-0");
    expect(shell).toContain("h-[100dvh]");
    expect(shell).toContain("auth-form-scroll");
    expect(shell).toContain("overflow-y-auto");
    expect(shell).toContain("next/image");
    expect(shell).not.toContain("auth-shell");
  });

  it("keeps the auth surface permanently light with a borderless, shadowless form", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".auth-page");
    expect(css).toContain(".auth-form-panel");
    expect(css).toContain(".auth-form-scroll");
    expect(css).toContain("background: #f3efe6");
    // Authentication never follows the dark theme.
    expect(css).not.toContain('html[data-theme="dark"] .auth-page');
    // The form container is part of the page: no card box, border or shadow.
    expect(css).not.toContain(".auth-card");
    const shell = read("src/components/auth/AuthShell.tsx");
    expect(shell).toContain("auth-form");
    expect(shell).not.toContain("auth-card");
  });

  it("keeps personal contact details off public executive cards", () => {
    expect(read("src/components/public/CampusLeadershipTabs.tsx")).not.toContain(
      "contact={{ phone: member.phone, email: member.email }}",
    );
    expect(read("src/app/(public)/campuses/[campusKey]/page.tsx")).not.toContain(
      "contact={{ phone: member.phone, email: member.email }}",
    );
    const card = read("src/components/members/ProfileCard.tsx");
    expect(card).toContain("whatsappHref");
    expect(card).toContain("phoneHref");
    expect(card).toContain("mailto:");
  });
});
