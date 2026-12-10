import { expect, test } from "@playwright/test";

const ASSETS = [
  "/media/nifes/website/community-worship.webp",
  "/media/nifes/website/bible-study.webp",
  "/media/nifes/website/community-gathering.webp",
  "/media/nifes/website/life26-conference.webp",
  "/media/nifes/website/leadership-address.webp",
  "/media/nifes/website/prayer-meeting.webp",
  "/media/nifes/units/prayer.webp",
  "/media/nifes/units/bible-study.webp",
  "/media/nifes/units/ushering.webp",
  "/media/nifes/units/technical.webp",
  "/media/nifes/units/choir.webp",
  "/media/nifes/units/press.webp",
  "/media/nifes/units/evangelism.webp",
  "/media/nifes/units/drama.webp",
];

test("reused NIFES website images are local, optimised assets", async ({ request }) => {
  for (const asset of ASSETS) {
    const response = await request.get(asset);
    expect(response.ok(), asset).toBeTruthy();
    expect(response.headers()["content-type"], asset).toContain("image/webp");
  }
});

test("pre-authentication pages use the refreshed NIFES imagery", async ({ page }) => {
  await page.goto("/");
  const hero = page.getByAltText("A NIFES FUTMinna member praying at a Freshers Week gathering.");
  await expect(hero).toBeVisible();
  expect(await hero.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  await page.goto("/about");
  const study = page.getByAltText("NIFES FUTMinna students seated together at the Freshers Summit on GK Campus.");
  await expect(study).toBeVisible();
  expect(await study.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);

  await page.goto("/leadership");
  const leadership = page.getByAltText("NIFES FUTMinna students seated together at the Freshers Summit on GK Campus.");
  await expect(leadership).toBeVisible();

  await page.goto("/fellowship/units");
  await expect(page.getByAltText("The NIFES FUTMinna Prayer Unit.")).toBeVisible();
  await expect(page.getByAltText("The NIFES FUTMinna Choir, also known as The Lord's Habitation.")).toBeVisible();
});
