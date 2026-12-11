import { describe, expect, it } from "vitest";
import {
  isValidContactEmail,
  isValidContactPhone,
  phoneHref,
  whatsappHref,
} from "@/modules/leadership/leadership.rules";

describe("public leadership contact actions", () => {
  it("builds call and WhatsApp links from a Nigerian number", () => {
    expect(phoneHref("0803 123 4567")).toBe("tel:08031234567");
    expect(whatsappHref("0803 123 4567")).toBe("https://wa.me/2348031234567");
    expect(isValidContactPhone("0803 123 4567")).toBe(true);
  });

  it("accepts an international number with an explicit prefix", () => {
    expect(whatsappHref("+234 803 123 4567")).toBe("https://wa.me/2348031234567");
  });

  it("rejects unusable phone values instead of rendering a broken action", () => {
    expect(whatsappHref("not-a-number")).toBeNull();
    expect(isValidContactPhone(null)).toBe(false);
  });

  it("only accepts a plausible email address", () => {
    expect(isValidContactEmail("leader@example.com")).toBe(true);
    expect(isValidContactEmail("not-an-email")).toBe(false);
    expect(isValidContactEmail(null)).toBe(false);
  });
});
