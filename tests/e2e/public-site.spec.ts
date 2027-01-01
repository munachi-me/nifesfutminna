import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = [
  ["/", /Students reaching students/i],
  ["/about", /A student-led fellowship, rooted in Christ/i],
  ["/programs", /Formation for the whole of life/i],
  ["/campuses", /Two campuses. One fellowship/i],
  ["/campuses/gk", /Gidan Kwano/i],
  ["/campuses/bosso", /Bosso/i],
  ["/leadership", /The people serving/i],
  ["/fellowship", /A fellowship, not a crowd/i],
  ["/fellowship/units", /Serving is part of belonging/i],
  ["/fellowship/families", /A forum that moves with you/i],
  ["/fellowship/dcg", /Small enough to know you/i],
  ["/gallery", /The fellowship, in frames/i],
  ["/announcements", /What you need to know/i],
  ["/services", /Ask a unit to serve/i],
  ["/prayer-request", /We stand with you/i],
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

test("public footer includes the developer attribution", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer").last();
  await expect(footer.getByText("Developed by Munachi")).toBeVisible();
  const github = footer.getByRole("link", { name: "GitHub profile for Munachi (opens in a new tab)" });
  await expect(github).toHaveText("");
  await expect(github.locator("svg")).toBeVisible();
  await expect(github).toHaveAttribute("href", "https://github.com/munachi-me");
  await expect(github).toHaveAttribute("target", "_blank");
  await expect(github).toHaveAttribute("rel", /noopener/);
});

test("public footer attribution does not overflow on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const footer = page.locator("footer").last();
  await expect(footer.getByRole("link", { name: "GitHub profile for Munachi (opens in a new tab)" })).toBeVisible();
  expect(await footer.evaluate((element) => element.scrollWidth > element.clientWidth + 1)).toBe(false);
});

test("forums alias redirects to the canonical public page", async ({ page }) => {
  await page.goto("/forums");
  await expect(page).toHaveURL(/\/fellowship\/families$/);
  await expect(page.getByRole("heading", { level: 1, name: /A forum that moves with you/i })).toBeVisible();
});

test("legacy prayer alias redirects to the canonical public form", async ({ page }) => {
  await page.goto("/prayer");
  await expect(page).toHaveURL(/\/prayer-request$/);
  await expect(page.getByRole("heading", { level: 1, name: /We stand with you/i })).toBeVisible();
});

test("public fellowship pages keep internal administration out of public view", async ({ page }) => {
  for (const path of ["/fellowship/units", "/fellowship/families", "/fellowship/dcg"]) {
    await page.goto(path);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/Unit Head|Family LC|FYB Cord|administrative access|pending application|withdraw a pending/i);
  }
});

test("public policies avoid implementation detail and expose a contents navigation", async ({ page }) => {
  for (const path of ["/privacy", "/terms"]) {
    await page.goto(path);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/Cloudinary|SMTP|audit log|Administrative access|Family LC|Unit Head|Gmail (SMTP|API)/i);
  }

  await page.goto("/privacy");
  const contents = page.getByRole("navigation", { name: "Privacy contents" }).first();
  await expect(contents).toBeVisible();
  await contents.getByRole("link", { name: /What other people can see/i }).click();
  await expect(page).toHaveURL(/#what-others-can-see$/);
});

test("nested public pages provide an unobtrusive back control", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/campuses/gk");
  await page.waitForLoadState("networkidle");
  const back = page.getByRole("link", { name: /All campuses/i });
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute("href", "/campuses");
  await back.evaluate((element) => (element as HTMLAnchorElement).click());
  await expect(page).toHaveURL(/\/campuses$/, { timeout: 20_000 });
  await context.close();
});

test("official social links and email are present and safe", async ({ page }) => {
  await page.goto("/contact");
  const instagram = page.getByRole("link", { name: /Instagram/i }).first();
  await expect(instagram).toHaveAttribute("href", "https://www.instagram.com/nifesfutminna?igsh=MXMzZDZzZnR2ZWFsaQ==");
  await expect(instagram).toHaveAttribute("rel", /noopener/);
  await expect(page.getByRole("link", { name: /Facebook/i }).first()).toHaveAttribute(
    "href",
    "https://www.facebook.com/nifesfutminnaofficial",
  );
  await expect(page.getByRole("link", { name: /^X —/i }).first()).toHaveAttribute(
    "href",
    "https://x.com/nifesfutminna26",
  );
  await expect(page.getByRole("link", { name: /youtube/i }).first()).toHaveAttribute(
    "href",
    "https://youtube.com/@nifesfutminnaa",
  );
  await expect(page.getByRole("link", { name: /tiktok/i }).first()).toHaveAttribute(
    "href",
    "https://www.tiktok.com/@nifesfutminna",
  );
  await expect(page.getByRole("link", { name: "nifesfutminna25@gmail.com" }).first()).toHaveAttribute(
    "href",
    "mailto:nifesfutminna25@gmail.com",
  );
});

test("confirmed schedule and chapter identity are visible", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByText("Sunday Service", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("2:30 PM", { exact: true }).first()).toBeVisible();

  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "Core values." })).toBeVisible();
  await expect(page.getByText(/movement of Christ-like students/i)).toBeVisible();
});

test("auth pages render with accessible password controls", async ({ page }) => {
  test.setTimeout(90_000);
  await page.context().clearCookies();
  await page.goto("/login");
  await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible();
  const password = page.locator('input[name="password"]');
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(page.getByRole("link", { name: /Create an account/i })).toBeVisible();

  await page.goto("/register");
  await expect(page.getByRole("heading", { level: 1, name: "Create your account." })).toBeVisible();
  await expect(page.locator("#register-name")).toBeVisible();
  const stamp = Date.now();
  await page.locator("#register-name").fill("Test Applicant");
  await page.locator("#register-email").fill(`auth-check-${stamp}@example.com`);
  await page.locator("#register-username").fill(`auth_check_${stamp}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator('input[name="password"]').fill("TestPassword123!");
  await page.locator("#register-confirm-password").fill("TestPassword123!");
  await expect(page.locator("#register-username")).toBeHidden();
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/verify-email/, { timeout: 20_000 });

  await page.goto("/complete-profile");
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/verify-email");
  await expect(page.getByRole("heading", { level: 1, name: "Verify your email" })).toBeVisible();
  await expect(page.getByLabel("Verification code")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send new code" })).toBeVisible();
  await expect(page.getByText(/verification link/i)).toHaveCount(0);

  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { level: 1, name: "Reset your password" })).toBeVisible();

  await page.goto("/reset-password");
  await expect(page.getByRole("heading", { level: 1, name: "Choose a new password" })).toBeVisible();
  await expect(page.getByText("This reset link is incomplete.")).toBeVisible();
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

test("mobile navigation exposes the public pages and closes after selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByLabel("Open navigation menu").click();
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(menu.getByRole("link", { name: "Campuses", exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Leadership", exact: true })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Prayer", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await menu.getByRole("link", { name: "Programs", exact: true }).click();
  await expect(page).toHaveURL(/\/programs$/);
  await expect(menu).toBeHidden();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await page.getByLabel("Open navigation menu").click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByLabel("Open navigation menu")).toBeFocused();

  await page.getByLabel("Open navigation menu").click();
  await page.mouse.click(8, 500);
  await expect(menu).toBeHidden();
  await expect(page.getByLabel("Open navigation menu")).toBeFocused();
});

test("campus pages render upcoming program cards or a clear empty state", async ({ page }) => {
  await page.goto("/campuses/gk");
  await expect(page.getByRole("heading", { name: /What's next at GK/i })).toBeVisible();
  const cards = page.locator('a[href^="/programs/"]');
  if ((await cards.count()) === 0) {
    await expect(page.getByText(/No upcoming programs yet/i)).toBeVisible();
  } else {
    expect(await cards.count()).toBeGreaterThan(0);
  }
});

test("prayer request page explains privacy and exposes an accessible form", async ({ page }) => {
  await page.goto("/prayer-request");
  await expect(page.getByRole("heading", { level: 1, name: /We stand with you/i })).toBeVisible();
  await expect(page.getByText(/Shared with the prayer team/i)).toBeVisible();
  await expect(page.getByLabel("Prayer request")).toBeVisible();
  await expect(page.getByLabel(/Phone number/)).toBeVisible();
  await expect(page.getByLabel(/Phone number/)).toHaveAttribute("required", "");
  await expect(page.getByText(/Private by default/i).first()).toBeVisible();
  await expect(page.getByText(/used only to follow up on this request/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Send request" })).toBeVisible();
});

test("gallery uses a bento grid with an accessible lightbox", async ({ page }) => {
  await page.goto("/gallery");
  const images = page.getByRole("button", { name: /Open image:/i });
  await expect(images.first()).toBeVisible();
  expect(await images.count()).toBeGreaterThan(4);
  await images.first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close image viewer" })).toBeVisible();
  await dialog.getByRole("button", { name: "Next image" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close image viewer" }).click();
  await expect(dialog).toBeHidden();
});

test("leadership page separates GK and Bosso and links campus details", async ({ page }) => {
  await page.goto("/leadership");
  await expect(page.getByRole("tab", { name: "GK Campus" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: "Explore GK campus →" })).toBeVisible();
  await page.getByRole("tab", { name: "Bosso Campus" }).click();
  await expect(page.getByRole("tab", { name: "Bosso Campus" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: "Explore Bosso campus →" })).toBeVisible();
});

test("service catalogue lists each service once", async ({ page }) => {
  await page.goto("/services");
  const serviceHeadings = await page.locator("article h3").allTextContents();
  expect(serviceHeadings).toHaveLength(5);
  expect(new Set(serviceHeadings).size).toBe(5);

  const serviceOptions = await page.locator('select[name="serviceName"] option').allTextContents();
  const services = serviceOptions.slice(1);
  expect(services).toHaveLength(5);
  expect(new Set(services).size).toBe(5);
  await expect(page.locator('select[name="campusId"]')).toBeVisible();
});

test("legacy service request URL redirects to the integrated form", async ({ page }) => {
  await page.goto("/services/request");
  await expect(page).toHaveURL(/\/services#request$/);
  await expect(page.getByRole("heading", { level: 2, name: /Tell us about your event/i })).toBeVisible();
});

test("interactive controls expose pointer cursors and visible keyboard focus", async ({ page }) => {
  await page.goto("/");
  const primaryLink = page.locator('header a[href="/about"]').first();
  await expect(primaryLink).toBeVisible();
  expect(await primaryLink.evaluate((element) => getComputedStyle(element).cursor)).toBe("pointer");

  await page.keyboard.press("Tab");
  const focusStyles = await page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element) return null;
    const styles = getComputedStyle(element);
    return { outlineStyle: styles.outlineStyle, outlineWidth: styles.outlineWidth };
  });
  expect(focusStyles).not.toBeNull();
  expect(focusStyles?.outlineStyle).not.toBe("none");
  expect(Number.parseFloat(focusStyles?.outlineWidth ?? "0")).toBeGreaterThan(0);
});

test("reduced motion disables the public marquee animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const marquee = page.locator(".marquee").first();
  if (await marquee.count()) {
    expect(await marquee.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  }
});

test("homepage hero carousel advances, pauses on hover and supports manual controls", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");

  const carousel = page.locator("[data-hero-carousel]");
  await expect(carousel).toBeVisible();
  const first = await carousel.getAttribute("data-hero-slide-index");
  await expect
    .poll(() => carousel.getAttribute("data-hero-slide-index"), { timeout: 10_000 })
    .not.toBe(first);

  await carousel.hover();
  const pausedAt = await carousel.getAttribute("data-hero-slide-index");
  await expect(carousel).toHaveAttribute("data-hero-autoplay", "paused");
  await page.waitForTimeout(7_500);
  await expect(carousel).toHaveAttribute("data-hero-slide-index", pausedAt!);

  await carousel.getByRole("button", { name: "Next hero image" }).click();
  await expect(carousel).not.toHaveAttribute("data-hero-slide-index", pausedAt!);
  await expect(carousel.getByRole("group", { name: "Choose a hero image" })).toBeVisible();
});

test("hero carousel respects reduced motion", async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const carousel = page.locator("[data-hero-carousel]");
  await expect(carousel).toHaveAttribute("data-hero-autoplay", "paused");
  const first = await carousel.getAttribute("data-hero-slide-index");
  await page.waitForTimeout(7_500);
  await expect(carousel).toHaveAttribute("data-hero-slide-index", first!);

  await carousel.getByRole("button", { name: /Show hero image 2 of/i }).click();
  await expect(carousel).toHaveAttribute("data-hero-slide-index", "1");
});
