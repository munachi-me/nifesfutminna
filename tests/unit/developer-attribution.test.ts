import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DeveloperAttribution } from "@/components/DeveloperAttribution";

describe("DeveloperAttribution", () => {
  it("renders the attribution with a safe GitHub link", () => {
    const html = renderToStaticMarkup(createElement(DeveloperAttribution, { tone: "dark" }));

    expect(html).toContain("Developed by Munachi");
    expect(html).not.toContain(">GitHub<");
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('href="https://github.com/munachi-me"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('aria-label="GitHub profile for Munachi (opens in a new tab)"');
  });
});
