import { describe, expect, it } from "vitest";
import { statusLabel, statusTone, statusToneClass } from "@/lib/ui/status";

describe("semantic status tones", () => {
  it("maps positive, pending, negative and neutral states consistently", () => {
    expect(statusTone("ACTIVE")).toBe("positive");
    expect(statusTone("APPROVED")).toBe("positive");
    expect(statusTone("PENDING")).toBe("pending");
    expect(statusTone("UNDER_REVIEW")).toBe("pending");
    expect(statusTone("FAILED")).toBe("negative");
    expect(statusTone("REJECTED")).toBe("negative");
    expect(statusTone("ARCHIVED")).toBe("neutral");
    expect(statusTone("UNREAD")).toBe("attention");
  });

  it("falls back safely for an unknown status and keeps text readable", () => {
    expect(statusTone("SOMETHING_NEW")).toBe("neutral");
    expect(statusToneClass("SOMETHING_NEW")).toContain("bg-slate-100");
    expect(statusLabel("IN_PRAYER")).toBe("in prayer");
  });
});
