import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("auth session request context", () => {
  it("reads request headers before constructing Better Auth", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/auth/server.ts"), "utf8");
    const headersCall = source.indexOf("await headers()");
    const authCall = source.indexOf("auth.api.getSession");

    expect(headersCall).toBeGreaterThan(-1);
    expect(authCall).toBeGreaterThan(-1);
    expect(headersCall).toBeLessThan(authCall);
  });
});
