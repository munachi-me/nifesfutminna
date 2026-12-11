import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("authentication surface", () => {
  it("uses a fixed image composition with only the form column scrolling", () => {
    const shell = read("src/components/auth/AuthShell.tsx");
    const css = read("src/app/globals.css");
    expect(shell).toContain("auth-page");
    expect(shell).toContain("auth-split");
    expect(shell).toContain("auth-form-scroll");
    expect(shell).toContain("overflow-y-auto");
    expect(shell).toContain("next/image");
    expect(shell).not.toContain("auth-shell");
    expect(css).toContain(".auth-page {");
    expect(css).toContain("position: fixed");
    expect(css).toContain("height: 100dvh");
  });

  it("styles the auth surface light, with a borderless and shadowless form", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain(".auth-page");
    expect(css).toContain(".auth-form-panel");
    expect(css).toContain(".auth-form-scroll");
    expect(css).toContain("background: #f7f3ea");
    expect(css).toContain(".auth-page .auth-card { border: 0; border-radius: 0; background: transparent; padding: 0; box-shadow: none; }");
    expect(css).toContain('html[data-theme="dark"] .auth-page');
  });

  it("passes contact details to public executive cards", () => {
    expect(read("src/components/public/CampusLeadershipTabs.tsx")).toContain(
      "contact={{ phone: member.phone, email: member.email }}",
    );
    expect(read("src/app/(public)/campuses/[campusKey]/page.tsx")).toContain(
      "contact={{ phone: member.phone, email: member.email }}",
    );
    const card = read("src/components/members/ProfileCard.tsx");
    expect(card).toContain("whatsappHref");
    expect(card).toContain("phoneHref");
    expect(card).toContain("mailto:");
  });
});
