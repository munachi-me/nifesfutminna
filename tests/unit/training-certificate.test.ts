import { describe, expect, it } from "vitest";
import { buildCertificatePdf } from "@/modules/training/certificate-pdf";
import { canDownloadCompletion, newCertificateCode } from "@/modules/training/training.service";
import type { Actor } from "@/lib/rbac/authorize";

describe("training certificates", () => {
  it("generates readable certificate codes", () => {
    expect(newCertificateCode(new Date("2026-12-06T00:00:00Z"))).toMatch(/^NIFES-2026-[A-F0-9]{12}$/);
    expect(newCertificateCode()).not.toBe(newCertificateCode());
  });

  it("builds a PDF document", async () => {
    const pdf = await buildCertificatePdf({
      memberName: "Ada Example",
      title: "Discipleship Training 2026",
      completedAt: new Date("2026-12-06T00:00:00Z"),
      certificateCode: "NIFES-2026-ABCDEF12",
      campusName: "Gidan Kwano",
    });
    expect(Buffer.from(pdf).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("allows the owner or a campus administrator to download", async () => {
    const owner: Actor = { id: "owner", status: "ACTIVE", assignments: [] };
    const admin: Actor = {
      id: "admin",
      status: "ACTIVE",
      assignments: [
        {
          roleId: "campus-admin",
          roleKey: "CAMPUS_PRESIDENT",
          scopeType: "CAMPUS",
          campusId: "campus-1",
          permissions: ["members:manage"],
        },
      ],
    };
    const completion = { userId: "owner", user: { campusId: "campus-1" } };
    expect(await canDownloadCompletion(owner, completion)).toBe(true);
    expect(await canDownloadCompletion(admin, completion)).toBe(true);
    expect(await canDownloadCompletion({ id: "other", status: "ACTIVE", assignments: [] }, completion)).toBe(false);
    expect(await canDownloadCompletion(null, completion)).toBe(false);
  });
});
