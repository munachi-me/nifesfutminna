import { expect, test } from "@playwright/test";

const WIDTHS = [320, 360, 375, 390, 414, 430, 768, 1024, 1280];
const ROUTES = [
  "/",
  "/about",
  "/programs",
  "/campuses",
  "/campuses/gk",
  "/campuses/bosso",
  "/leadership",
  "/fellowship",
  "/fellowship/units",
  "/fellowship/families",
  "/fellowship/dcg",
  "/gallery",
  "/announcements",
  "/services",
  "/services/request",
  "/contact",
  "/privacy",
  "/terms",
  "/login",
  "/register",
  "/verify-email",
  "/forgot-password",
  "/reset-password",
];

test("public routes do not overflow mobile viewports", async ({ page }) => {
  test.setTimeout(180_000);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      const result = await page.evaluate(() => {
        const doc = document.documentElement;
        const viewport = doc.clientWidth;
        const hasScroller = (el: Element) => {
          let node = el.parentElement;
          while (node) {
            const overflow = getComputedStyle(node).overflowX;
            if (overflow === "auto" || overflow === "scroll" || overflow === "hidden") return true;
            node = node.parentElement;
          }
          return false;
        };
        const offenders = [...document.body.querySelectorAll<HTMLElement>("*")]
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            return rect.width > 1 && rect.right > viewport + 1 && !hasScroller(el);
          })
          .slice(0, 8)
          .map((el) => {
            const rect = el.getBoundingClientRect();
            return {
              tag: el.tagName.toLowerCase(),
              cls: typeof el.className === "string" ? el.className.slice(0, 100) : "",
              text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 70),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width),
            };
          });
        return { viewport, scrollWidth: document.body.scrollWidth, documentScrollWidth: doc.scrollWidth, offenders };
      });
      if (result.scrollWidth > result.viewport + 1) {
        console.log(JSON.stringify({ width, route, ...result }, null, 2));
      }
      expect(result.scrollWidth, `${route} at ${width}px`).toBeLessThanOrEqual(result.viewport + 1);
    }
  }
});
