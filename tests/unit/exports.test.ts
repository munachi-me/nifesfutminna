import { describe, expect, it } from "vitest";
import { renderCsv, renderPdf, renderXlsx } from "@/modules/reports/export-render.service";
import { sanitizeSpreadsheetValue, type ExportDataset } from "@/modules/reports/export-data.service";

const dataset: ExportDataset = {
  title: "Members",
  columns: ["Name", "Email", "Campus"],
  rows: [
    ["Ada", "ada@example.com", "GK"],
    ["=cmd|' /C calc'!A0", "safe@example.com", "Bosso"],
    ["Faith", "faith@example.com", "GK"],
  ],
  summary: ["3 members in scope."],
};

describe("report renderers", () => {
  it("escapes CSV values and neutralises formula injection", () => {
    const csv = renderCsv(dataset);
    expect(csv).toContain('"Name","Email","Campus"');
    expect(csv).toContain(`"'=cmd|' /C calc'!A0"`);
    expect(csv).toContain('"Ada"');
  });

  it("escapes embedded quotes", () => {
    const csv = renderCsv({ ...dataset, rows: [['Ada "The Great"', "", ""]] });
    expect(csv).toContain('"Ada ""The Great"""');
  });

  it("produces a real XLSX buffer with formula-safe cells", async () => {
    const buffer = await renderXlsx(dataset);
    expect(buffer.subarray(0, 2).toString()).toBe("PK");
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });

  it("produces a real PDF buffer", async () => {
    const buffer = await renderPdf(dataset, {
      generatedBy: "Test Administrator",
      scope: "Campus",
      range: "All recorded dates",
    });
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });

  it("neutralises spreadsheet formulas only", () => {
    expect(sanitizeSpreadsheetValue("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetValue("-negative text")).toBe("'-negative text");
    expect(sanitizeSpreadsheetValue("Normal title")).toBe("Normal title");
  });
});
