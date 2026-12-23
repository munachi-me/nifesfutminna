import { execFileSync } from "node:child_process";

const npx = process.platform === "win32" ? "npx.cmd" : "npx";

function run(args) {
  execFileSync(npx, args, { stdio: "inherit", env: process.env });
}

const environment = process.env.VERCEL_ENV ?? "local";
console.log(`[vercel-build] environment=${environment}`);

run(["prisma", "generate"]);

if (environment === "production") {
  console.log("[vercel-build] applying pending production migrations");
  run(["prisma", "migrate", "deploy"]);
} else {
  console.log("[vercel-build] skipping production migrations");
}

run(["next", "build"]);
