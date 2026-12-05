import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  ["/", /Students reaching students/i],
  ["/about", /A student-led fellowship, rooted in Christ/i],
  ["/programs", /Formation for the whole of life/i],
  ["/campuses", /Two campuses. One fellowship/i],
  ["/campuses/gk", /Gidan Kwano/i],
  ["/campuses/bosso", /Bosso/i],
  ["/fellowship", /A fellowship, not a crowd/i],
  ["/fellowship/units", /Every member has a place to serve/i],
  ["/fellowship/families", /A family that moves with your cohort/i],
  ["/fellowship/dcg", /Small enough to know you/i],
  ["/gallery", /The fellowship, in frames/i],
  ["/announcements", /What you need to know/i],
  ["/services", /Ask a unit to serve/i],
  ["/services/request", /Tell us what you need/i],
  ["/contact", /Talk to us/i],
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

test("official social links and email are present and safe", async ({ page }) => {
  await page.goto("/contact");
  const instagram = page.getByRole("link", { name: /Instagram/i }).first();
  await expect(instagram).toHaveAttribute("href", "https://instagram.com/nifesfutminna");
  await expect(instagram).toHaveAttribute("rel", /noopener/);
  await expect(page.getByRole("link", { name: /youtube/i }).first()).toHaveAttribute(
    "href",
    "https://youtube.com/@Nifesfutminnaa",
  );
  await expect(page.getByRole("link", { name: "nifesfutminna25@gmail.com" }).first()).toHaveAttribute(
    "href",
    "mailto:nifesfutminna25@gmail.com",
  );
});

test("both campus locations link to Google Maps directions", async ({ page }) => {
  await page.goto("/contact");
  await expect(
    page.locator('a[href="https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Gidan+Kwano"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('a[href="https://www.google.com/maps/search/?api=1&query=Chapel+of+Grace+FUT+Minna+Bosso"]').first(),
  ).toBeVisible();
});

test("removed national about pages redirect to the local About page", async ({ page }) => {
  const response = await page.goto("/about/vision-mission");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/about$/);
});

test("mobile navigation exposes the public pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Open navigation menu").click();
  await expect(page.getByRole("link", { name: "Campuses", exact: true })).toBeVisible();
});
