import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  ["/", /Students reaching students/i],
  ["/about", /campus fellowship with a clear calling/i],
  ["/about/vision-mission", /Christ-like students/i],
  ["/about/core-values", /Ten convictions/i],
  ["/about/beliefs", /fundamental truths of Scripture/i],
  ["/about/philosophy", /Students reaching students for Christ/i],
  ["/about/history", /movement that began with students/i],
  ["/programs", /Formation for campus life/i],
  ["/campuses", /One fellowship. Two campus communities/i],
  ["/campuses/gk", /Gidan Kwano/i],
  ["/campuses/bosso", /Bosso/i],
  ["/fellowship", /community where faith becomes visible/i],
  ["/fellowship/units", /Every member has a place to serve/i],
  ["/fellowship/families", /family that moves with your cohort/i],
  ["/fellowship/dcg", /Small enough to know you/i],
  ["/gallery", /life we share, told with care/i],
  ["/announcements", /What the fellowship wants you to know/i],
  ["/services", /Ask a unit to serve your event/i],
  ["/services/request", /Tell us what you need/i],
  ["/contact", /Let's talk/i],
  ["/privacy", /treated as a responsibility/i],
  ["/terms", /shared platform needs shared standards/i],
] as const;

for (const [path, heading] of PUBLIC_PAGES) {
  test(`public page ${path} renders`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  });
}

test("official social links are present and external", async ({ page }) => {
  await page.goto("/contact");
  const instagram = page.getByRole("link", { name: /Instagram/i }).first();
  await expect(instagram).toHaveAttribute("href", "https://www.instagram.com/nifesfutminna");
  await expect(instagram).toHaveAttribute("rel", /noopener/);
});

test("mobile navigation exposes the public pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Open navigation menu").click();
  await expect(page.getByRole("link", { name: "Core Values", exact: true })).toBeVisible();
});
