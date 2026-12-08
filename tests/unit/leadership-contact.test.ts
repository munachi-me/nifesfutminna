import { describe, expect, it } from "vitest";
import { isValidContactEmail, isValidContactPhone, normalizeWhatsAppNumber, phoneHref, selectPublicPresidentContact, whatsappHref, type LeadershipContactCandidate } from "@/modules/leadership/leadership.rules";

const now = new Date("2026-12-05T09:00:00Z");

function candidate(overrides: Partial<LeadershipContactCandidate> = {}): LeadershipContactCandidate {
  return {
    effectiveFrom: new Date("2026-09-01T00:00:00Z"),
    effectiveUntil: null,
    position: { key: "PRESIDENT", campusId: "gk" },
    user: { name: "Chapter President", phone: "+234 800 000 0000", status: "ACTIVE" },
    ...overrides,
  };
}

describe("public President contact", () => {
  it("returns the active President's registered phone automatically", () => {
    expect(selectPublicPresidentContact([candidate()], now)).toEqual({
      campusId: "gk",
      name: "Chapter President",
      phone: "+234 800 000 0000",
    });
  });

  it("returns null when the President has no usable phone", () => {
    expect(selectPublicPresidentContact([candidate({ user: { name: "President", phone: null, status: "ACTIVE" } })], now)).toBeNull();
    expect(selectPublicPresidentContact([candidate({ user: { name: "President", phone: "   ", status: "ACTIVE" } })], now)).toBeNull();
  });

  it("returns null when the President position is vacant", () => {
    expect(selectPublicPresidentContact([], now)).toBeNull();
  });

  it("ignores expired, future and inactive assignments", () => {
    expect(
      selectPublicPresidentContact([candidate({ effectiveUntil: new Date("2026-11-01T00:00:00Z") })], now),
    ).toBeNull();
    expect(
      selectPublicPresidentContact([candidate({ effectiveFrom: new Date("2027-01-01T00:00:00Z") })], now),
    ).toBeNull();
    expect(
      selectPublicPresidentContact([candidate({ user: { name: "President", phone: "+234 800 000 0000", status: "GRADUATED" } })], now),
    ).toBeNull();
  });

  it("only uses the President position", () => {
    expect(
      selectPublicPresidentContact([candidate({ position: { key: "VICE_PRESIDENT", campusId: "gk" } })], now),
    ).toBeNull();
  });

  it("resolves GK and Bosso Presidents separately", () => {
    const gk = candidate({
      position: { key: "PRESIDENT", campusId: "gk" },
      user: { name: "GK President", phone: "+234 800 000 0001", status: "ACTIVE" },
    });
    const bosso = candidate({
      position: { key: "PRESIDENT", campusId: "bosso" },
      user: { name: "Bosso President", phone: "+234 800 000 0002", status: "ACTIVE" },
    });

    expect(selectPublicPresidentContact([gk, bosso], now, "gk")).toEqual({
      campusId: "gk",
      name: "GK President",
      phone: "+234 800 000 0001",
    });
    expect(selectPublicPresidentContact([gk, bosso], now, "bosso")).toEqual({
      campusId: "bosso",
      name: "Bosso President",
      phone: "+234 800 000 0002",
    });
  });

  it("reflects a leadership change to the new active President", () => {
    const former = candidate({
      effectiveFrom: new Date("2025-09-01T00:00:00Z"),
      effectiveUntil: new Date("2026-09-01T00:00:00Z"),
      user: { name: "Former President", phone: "+234 800 000 0001", status: "ACTIVE" },
    });
    const current = candidate({
      effectiveFrom: new Date("2026-09-02T00:00:00Z"),
      user: { name: "New President", phone: "+234 800 000 0002", status: "ACTIVE" },
    });

    expect(selectPublicPresidentContact([former, current], now)?.name).toBe("New President");
  });

  it("uses the most recent current assignment", () => {
    const older = candidate({
      effectiveFrom: new Date("2025-09-01T00:00:00Z"),
      user: { name: "Former President", phone: "+234 800 000 0001", status: "ACTIVE" },
    });
    expect(selectPublicPresidentContact([older, candidate()], now)?.name).toBe("Chapter President");
  });

  it("builds a safe telephone link", () => {
    expect(phoneHref("+234 (800) 000-0000")).toBe("tel:+2348000000000");
  });

  it("hides contact actions for unusable phone numbers and emails", () => {
    expect(isValidContactPhone("+234 (800) 000-0000")).toBe(true);
    expect(isValidContactPhone("0803 123 4567")).toBe(true);
    expect(isValidContactPhone("12345")).toBe(false);
    expect(isValidContactPhone(null)).toBe(false);
    expect(isValidContactEmail("leader@nifesfutminna.com.ng")).toBe(true);
    expect(isValidContactEmail("not-an-email")).toBe(false);
    expect(isValidContactEmail(null)).toBe(false);
  });

  it("normalizes Nigerian WhatsApp numbers", () => {
    expect(normalizeWhatsAppNumber("0803 123 4567")).toBe("2348031234567");
    expect(normalizeWhatsAppNumber("+234 803 123 4567")).toBe("2348031234567");
    expect(normalizeWhatsAppNumber("002348031234567")).toBe("2348031234567");
    expect(whatsappHref("0803 123 4567")).toBe("https://wa.me/2348031234567");
    expect(whatsappHref("")).toBeNull();
    expect(whatsappHref("12345")).toBeNull();
  });
});
