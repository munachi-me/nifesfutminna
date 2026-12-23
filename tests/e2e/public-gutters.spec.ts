import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  "/",
  "/about",
  "/announcements",
  "/birthdays",
  "/campuses",
  "/campuses/gk",
  "/contact",
  "/fellowship",
  "/fellowship/dcg",
  "/fellowship/families",
  "/fellowship/units",
  "/gallery",
  "/leadership",
  "/prayer-request",
  "/privacy",
  "/programs",
  "/services",
  "/terms",
];

test("public pages keep their final section inside the page gutter", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of PUBLIC_PAGES) {
    await page.goto(path, { waitUntil: "networkidle" });
    const result = await page.evaluate(() => {
      const main = document.querySelector("main");
      const last = main?.lastElementChild as HTMLElement | null;
      if (!last) return { missing: true };
      const texts = [...last.querySelectorAll<HTMLElement>("p, h1, h2, h3, a, span")]
        .filter((element) => (element.textContent ?? "").trim().length > 0)
        .map((element) => element.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0);
      return {
        missing: false,
        left: texts.length ? Math.min(...texts.map((rect) => rect.left)) : 0,
        right: texts.length ? Math.max(...texts.map((rect) => rect.right)) : 0,
        scrollWidth: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
      };
    });
    expect(result.missing, path).toBe(false);
    if (result.missing) continue;
    expect(result.left, path).toBeGreaterThanOrEqual(15);
    expect(result.right, path).toBeLessThanOrEqual(result.viewport - 15);
    expect(result.scrollWidth, path).toBeLessThanOrEqual(result.viewport + 1);
  }
});

test("auth form gutters stay symmetrical", async ({ page }) => {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/login", { waitUntil: "domcontentloaded" });
    await page.locator(".auth-form").waitFor();
    const gaps = await page.evaluate(() => {
      const panel = document.querySelector(".auth-form-panel")!.getBoundingClientRect();
      const form = document.querySelector(".auth-form")!.getBoundingClientRect();
      return { left: form.left - panel.left, right: panel.right - form.right };
    });
    expect(Math.abs(gaps.left - gaps.right), `${width}px`).toBeLessThanOrEqual(1);
  }
});
