import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(root: string): string[] {
  return readdirSync(root).flatMap((entry) => {
    const path = join(root, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

describe("single application database", () => {
  it("does not reintroduce campus-specific Prisma clients", () => {
    const offenders = sourceFiles(join(process.cwd(), "src")).filter((file) => {
      const content = readFileSync(file, "utf8");
      return /\bgkPrisma\b|\bbossoPrisma\b|\ballCampusPrismas\b|\bgetCampusPrisma\b|DATABASE_URL_POOLED_[AB]/.test(content);
    });
    expect(offenders).toEqual([]);
  });
});
