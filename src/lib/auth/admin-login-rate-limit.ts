import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { gkPrisma } from "@/lib/db/client";

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

function keyHash(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

export function adminLoginRateLimitKey(kind: "member" | "super", identifier: string, ip: string): string {
  return `${kind}:${keyHash(identifier)}:${keyHash(ip || "unknown")}`;
}

export async function checkAdminLoginRateLimit(
  key: string,
  now: Date = new Date(),
  db: PrismaClient = gkPrisma,
): Promise<{ allowed: boolean; retryAfterMs: number }> {
  const since = new Date(now.getTime() - WINDOW_MS);
  const count = await db.securityEvent.count({
    where: {
      eventType: "ADMIN_LOGIN_FAILED",
      detail: { startsWith: `${key}:` },
      createdAt: { gte: since },
    },
  });
  if (count < MAX_FAILURES) return { allowed: true, retryAfterMs: 0 };
  return { allowed: false, retryAfterMs: WINDOW_MS };
}

export async function recordAdminLoginFailure(
  key: string,
  ip: string,
  now: Date = new Date(),
  db: PrismaClient = gkPrisma,
): Promise<void> {
  await db.securityEvent.create({
    data: {
      eventType: "ADMIN_LOGIN_FAILED",
      detail: `${key}:${now.getTime()}`,
      ipAddress: ip || null,
    },
  });
}
