import { describe, expect, it } from "vitest";
import { normalizePhoneNumber } from "@/lib/validation/phone";

describe("phone normalization", () => {
  it("normalizes Nigerian mobile numbers to E.164", () => {
    expect(normalizePhoneNumber("0803 123 4567")).toBe("+2348031234567");
    expect(normalizePhoneNumber("+234 803 123 4567")).toBe("+2348031234567");
    expect(normalizePhoneNumber("2348031234567")).toBe("+2348031234567");
    expect(normalizePhoneNumber("0906-123-4567")).toBe("+2349061234567");
  });

  it("accepts explicitly international numbers", () => {
    expect(normalizePhoneNumber("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhoneNumber("0044 7700 900123")).toBe("+447700900123");
  });

  it("rejects missing, malformed and ambiguous values", () => {
    expect(normalizePhoneNumber("")).toBeNull();
    expect(normalizePhoneNumber("12345")).toBeNull();
    expect(normalizePhoneNumber("0803 123 456")).toBeNull();
    expect(normalizePhoneNumber("0600 123 4567")).toBeNull();
    expect(normalizePhoneNumber("447700900123")).toBeNull();
    expect(normalizePhoneNumber("+234 803 CALL ME")).toBeNull();
  });
});
