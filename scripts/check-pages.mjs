/**
 * Smoke-checks portal routes against the local dev server: status, redirect
 * target, shell presence and page title. Used during the redesign review.
 * Usage: node scripts/check-pages.mjs <cookieJarPath> <path> [path...]
 */
import { readFileSync } from "node:fs";

const [jarPath, ...paths] = process.argv.slice(2);
const cookieHeader = readFileSync(jarPath, "utf8")
  .split("\n")
  .map((line) => line.replace(/^#HttpOnly_/, ""))
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => line.split("\t"))
  .filter((parts) => parts.length >= 7)
  .map((parts) => `${parts[5]}=${parts[6]}`)
  .join("; ");

for (const path of paths) {
  try {
    const response = await fetch(`http://localhost:3000${path}`, {
      headers: { cookie: cookieHeader },
      redirect: "manual",
    });
    const html = await response.text();
    const redirect = html.match(/id="__next-page-redirect" http-equiv="refresh" content="1;url=([^"]*)"/)?.[1] ?? "";
    const title = html.match(/<title>([^<]*)/)?.[1] ?? "";
    const shell = (html.match(/app-sidebar/g) ?? []).length;
    const accountMenu = html.includes('aria-label="Account menu"');
    const breadcrumb = html.includes('aria-label="Breadcrumb"');
    console.log(
      `${String(response.status).padEnd(4)} ${path.padEnd(36)} shell:${shell > 0 ? "Y" : "N"} account:${accountMenu ? "Y" : "N"} crumbs:${breadcrumb ? "Y" : "N"} redirect:${redirect || "-"} title:${title.slice(0, 50)}`,
    );
  } catch (error) {
    console.log(`ERR  ${path} ${error.message}`);
  }
}
