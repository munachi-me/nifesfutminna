import { execFileSync } from "node:child_process";

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const environment = process.env.VERCEL_ENV ?? "local";

if (environment !== "production") {
  console.log(`[migrate-production] environment=${environment}; skipping migrations`);
  process.exit(0);
}

function fail(message, exitCode = 1) {
  console.error(`[migrate-production] ${message}`);
  process.exit(exitCode);
}

if (!process.env.DATABASE_URL) {
  fail("DATABASE_URL is not set for production; refusing to continue without a database.");
}

// Schema migrations need a direct connection. A pooled URL can break the
// advisory lock and DDL that Prisma relies on, so prefer the direct URL when
// the platform provides one. The URL is never printed.
const directUrl = process.env.DIRECT_URL || process.env.POSTGRES_URL_NON_POOLING;
const migrationUrl = directUrl || process.env.DATABASE_URL;

console.log(
  `[migrate-production] applying pending production migrations (${directUrl ? "direct" : "default"} connection)`,
);

try {
  // Prisma writes its own error output straight to the build log (stdio inherit).
  execFileSync(npx, ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: migrationUrl },
  });
} catch (error) {
  const exitCode = typeof error.status === "number" && error.status !== 0 ? error.status : 1;
  fail(
    [
      `prisma migrate deploy failed (exit ${exitCode}). The build is stopped.`,
      "No migration was marked as applied or rolled back. Prisma's error above is the source of truth.",
      "Next steps: inspect the _prisma_migrations table for rows with finished_at IS NULL,",
      "and resolve manually with `prisma migrate resolve` only after verifying the database state.",
      "Do not run `prisma migrate reset` against production.",
    ].join("\n"),
    exitCode,
  );
}

console.log("[migrate-production] production migrations applied");
