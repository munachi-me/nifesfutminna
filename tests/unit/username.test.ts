import { describe, expect, it } from "vitest";
import { normalizeUsername, validateUsername } from "@/modules/registration/username";

describe("username policy", () => {
  it("normalizes case and surrounding whitespace", () => {
    expect(normalizeUsername("  Ada_Okafor ")).toBe("ada_okafor");
  });

  it("accepts a readable username and returns its normalized identity", () => {
    expect(validateUsername("Ada_200L")).toEqual({ ok: true, username: "Ada_200L", normalized: "ada_200l" });
  });

  it("requires at least three characters", () => {
    expect(validateUsername("ab")).toEqual({ ok: false, reason: "TOO_SHORT" });
  });

  it("rejects usernames that start with a number or contain separators", () => {
    expect(validateUsername("2ada")).toEqual({ ok: false, reason: "INVALID_CHARACTERS" });
    expect(validateUsername("ada.okafor")).toEqual({ ok: false, reason: "INVALID_CHARACTERS" });
    expect(validateUsername("ada-okafor")).toEqual({ ok: false, reason: "INVALID_CHARACTERS" });
  });

  it("rejects empty usernames", () => {
    expect(validateUsername("   ")).toEqual({ ok: false, reason: "REQUIRED" });
  });
});
