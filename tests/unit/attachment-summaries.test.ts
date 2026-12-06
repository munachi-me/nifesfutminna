import { describe, expect, it } from "vitest";
import { attachmentSummaries } from "@/lib/content/attachments";

describe("attachmentSummaries", () => {
  it("drops storage keys and provider URLs before client rendering", () => {
    const files = [
      {
        id: "file-1",
        originalName: "brief.pdf",
        mimeType: "application/pdf",
        sizeBytes: 4096,
        storageKey: "nifes/private/brief",
        secureUrl: "https://res.cloudinary.com/example/private/brief.pdf",
        visibility: "PRIVATE",
        createdAt: new Date(),
      },
    ];
    const summaries = attachmentSummaries(files);

    expect(summaries).toEqual([
      { id: "file-1", originalName: "brief.pdf", mimeType: "application/pdf", sizeBytes: 4096 },
    ]);
    expect(summaries[0]).not.toHaveProperty("secureUrl");
    expect(summaries[0]).not.toHaveProperty("storageKey");
  });
});
