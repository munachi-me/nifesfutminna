import { describe, expect, it } from "vitest";
import {
  hasMeaningfulContent,
  richTextToPlainText,
  safeRichText,
  sanitizeRichText,
} from "@/lib/content/rich-text";

describe("rich text sanitization", () => {
  it("preserves allowed formatting", () => {
    const html = sanitizeRichText("<p><strong>Hello</strong> <em>fellowship</em></p><ul><li>One</li></ul>");
    expect(html).toContain("<strong>Hello</strong>");
    expect(html).toContain("<em>fellowship</em>");
    expect(html).toContain("<ul><li>One</li></ul>");
  });

  it("removes scripts, event handlers and javascript URLs", () => {
    const html = sanitizeRichText(
      '<p onclick="alert(1)">Safe</p><script>alert(1)</script><a href="javascript:alert(1)">Bad</a>',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("Safe");
    expect(html).toContain("Bad");
  });

  it("escapes plain text and keeps line breaks", () => {
    const html = sanitizeRichText("Line one\nA & B < C");
    expect(html).toContain("A &amp; B &lt; C");
    expect(html.match(/<p>/g)).toHaveLength(2);
  });

  it("adds safe external link attributes", () => {
    const html = sanitizeRichText('<a href="https://example.com">Example</a>');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("strips legacy unsafe markup at render time", () => {
    const html = safeRichText('<img src=x onerror="alert(1)"><p>Legacy</p>');
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror");
    expect(html).toContain("Legacy");
  });

  it("converts rich text to bounded plain text", () => {
    expect(richTextToPlainText("<p>Hello <strong>world</strong></p>")).toBe("Hello world");
    expect(richTextToPlainText("<p>Hello world</p>", 8)).toBe("Hello w…");
  });

  it("detects empty rich content", () => {
    expect(hasMeaningfulContent("<p><br /></p>")).toBe(false);
    expect(hasMeaningfulContent("<p> </p>")).toBe(false);
    expect(hasMeaningfulContent("<p>Programme</p>")).toBe(true);
  });
});
