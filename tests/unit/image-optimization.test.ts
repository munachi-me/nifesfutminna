import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { optimizeImageBuffer } from "@/lib/images/optimize-image";

describe("server image optimization", () => {
  it("resizes and compresses a large profile photo", async () => {
    const original = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: { r: 180, g: 40, b: 90 } },
    })
      .jpeg({ quality: 100 })
      .toBuffer();

    const result = await optimizeImageBuffer({
      content: original,
      mimeType: "image/jpeg",
      fileName: "portrait.jpg",
      profile: "PROFILE_PHOTO",
    });

    expect(result.optimized).toBe(true);
    expect(result.mimeType).toBe("image/webp");
    expect(result.fileName).toBe("portrait.webp");
    expect(result.width).toBeLessThanOrEqual(512);
    expect(result.height).toBeLessThanOrEqual(512);
    expect(result.content.byteLength).toBeLessThan(original.byteLength);
  });

  it("leaves PDFs untouched", async () => {
    const pdf = Buffer.from("%PDF-1.7\n% test document\n");
    const result = await optimizeImageBuffer({
      content: pdf,
      mimeType: "application/pdf",
      fileName: "guide.pdf",
      profile: "ATTACHMENT_IMAGE",
    });
    expect(result.optimized).toBe(false);
    expect(result.content).toBe(pdf);
    expect(result.mimeType).toBe("application/pdf");
  });
});
