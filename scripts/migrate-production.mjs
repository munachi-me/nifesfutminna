import { execFileSync } from "node:child_process";

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const environment = process.env.VERCEL_ENV ?? "local";

if (environment !== "production") {
  console.log(`[migrate-production] environment=${environment}; skipping migrations`);
  process.exit(0);
}

console.log("[migrate-production] applying pending production migrations");
execFileSync(npx, ["prisma", "migrate", "deploy"], { stdio: "inherit", env: process.env });
