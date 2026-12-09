import { describe, expect, it } from "vitest";
import { IMAGE_PRESENTATION, imageFitClass } from "@/lib/images/presentation";

describe("image presentation", () => {
  it("keeps logos and full event images complete", () => {
    expect(IMAGE_PRESENTATION.logo.fit).toBe("contain");
    expect(IMAGE_PRESENTATION.eventDetail.fit).toBe("contain");
    expect(IMAGE_PRESENTATION.announcement.fit).toBe("contain");
    expect(imageFitClass("contain")).toBe("object-contain");
  });

  it("uses intentional crops for avatars and event cards", () => {
    expect(IMAGE_PRESENTATION.avatar.fit).toBe("cover");
    expect(IMAGE_PRESENTATION.eventCard.fit).toBe("cover");
    expect(imageFitClass("cover")).toBe("object-cover");
  });

  it("positions portrait crops toward the subject rather than the top edge", () => {
    expect(IMAGE_PRESENTATION.portrait.position).toBe("center 24%");
    expect(IMAGE_PRESENTATION.avatar.position).toBe("center 28%");
  });
});
