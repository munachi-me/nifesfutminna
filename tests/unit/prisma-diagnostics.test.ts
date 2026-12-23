import { Prisma } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withPrismaDiagnostics } from "@/lib/db/diagnostics";

function knownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("test failure", { code, clientVersion: "test" });
}

describe("Prisma diagnostics", () => {
  afterEach(() => vi.restoreAllMocks());

  it("retries a transient pool timeout once and then succeeds", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let calls = 0;
    const result = await withPrismaDiagnostics("test.read", async () => {
      calls += 1;
      if (calls === 1) throw knownError("P2024");
      return "ok";
    });
    expect(result).toBe("ok");
    expect(calls).toBe(2);
  });

  it("rethrows a persistent failure with its Prisma code", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let calls = 0;
    await expect(
      withPrismaDiagnostics("test.write", async () => {
        calls += 1;
        throw knownError("P2022");
      }),
    ).rejects.toMatchObject({ code: "P2022" });
    expect(calls).toBe(1);
  });
});
