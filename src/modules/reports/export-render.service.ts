import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { actorAuditFields } from "@/lib/rbac/actor";
import { can, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import {
  buildDataset,
  MAX_EXPORT_ROWS,
  sanitizeSpreadsheetValue,
  type ExportDataset,
  type ExportFilters,
  type ExportFormat,
  type ExportType,
} from "./export-data.service";

function csvCell(value: string | number | null): string {
  const text = value == null ? "" : String(value);
  const safe = typeof value === "string" ? sanitizeSpreadsheetValue(text) : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function renderCsv(dataset: ExportDataset): string {
  return [dataset.columns, ...dataset.rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export async function renderXlsx(dataset: ExportDataset): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "NIFES FUTMinna";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(dataset.title.slice(0, 31));
  sheet.columns = dataset.columns.map((column) => ({
    header: column,
    key: column,
    width: Math.min(42, Math.max(16, column.length + 6)),
  }));
  dataset.rows.forEach((row) =>
    sheet.addRow(
      row.map((value) => (typeof value === "string" ? sanitizeSpreadsheetValue(value) : value)),
    ),
  );
  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF173B57" },
  };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  if (dataset.columns.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: dataset.columns.length },
    };
  }
  const summary = workbook.addWorksheet("Report information");
  summary.addRows([
    ["Report", dataset.title],
    ["Generated", new Date().toISOString()],
    ...dataset.summary.map((line) => ["Summary", line]),
    ["Note", "Rows are limited to the exporting administrator's authorised scope."],
  ]);
  summary.getColumn(1).width = 18;
  summary.getColumn(2).width = 90;
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function pdfSafe(value: string | number | null): string {
  return String(value ?? "")
    .replace(/[^\x20-\x7E£€]/g, "?")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(text: string, maxChars: number, maxLines = 4): string[] {
  if (!text) return [""];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length > maxChars && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = `${current} ${word}`.trim();
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) lines.push("");
  if (lines.join(" ").length < text.length) {
    lines[lines.length - 1] = `${lines[lines.length - 1]?.slice(0, Math.max(0, maxChars - 1)) ?? ""}…`;
  }
  return lines;
}

export async function renderPdf(
  dataset: ExportDataset,
  meta: { generatedBy: string; scope: string; range: string },
): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`NIFES FUTMinna — ${dataset.title}`);
  pdf.setAuthor("NIFES FUTMinna");
  pdf.setCreator("NIFES FUTMinna Digital Ecosystem");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 842;
  const pageHeight = 595;
  const margin = 28;
  const brand = rgb(0.09, 0.23, 0.34);
  const muted = rgb(0.38, 0.42, 0.46);
  const border = rgb(0.86, 0.88, 0.9);
  const available = pageWidth - margin * 2;
  const weights = dataset.columns.map((column) => Math.max(8, Math.min(28, column.length + 2)));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const widths = weights.map((weight) => (weight / totalWeight) * available);
  const fontSize = dataset.columns.length > 9 ? 6 : 7;
  const lineHeight = fontSize + 2.5;
  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const footer = () => {
    page.drawText("NIFES FUTMinna · Confidential administrative report", {
      x: margin,
      y: 16,
      size: 7,
      font,
      color: muted,
    });
  };

  const newPage = () => {
    footer();
    page = pdf.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  };

  page.drawText("NIFES FUTMINNA", { x: margin, y, size: 9, font: bold, color: brand });
  y -= 18;
  page.drawText(pdfSafe(dataset.title), { x: margin, y, size: 17, font: bold, color: brand });
  y -= 18;
  page.drawText(pdfSafe(`Scope: ${meta.scope}`), { x: margin, y, size: 8, font, color: muted });
  y -= 11;
  page.drawText(pdfSafe(`Period: ${meta.range}`), { x: margin, y, size: 8, font, color: muted });
  y -= 11;
  page.drawText(pdfSafe(`Generated: ${new Date().toLocaleString("en-NG")} by ${meta.generatedBy}`), {
    x: margin,
    y,
    size: 8,
    font,
    color: muted,
  });
  y -= 15;
  for (const line of dataset.summary) {
    page.drawText(pdfSafe(line), { x: margin, y, size: 8, font, color: muted });
    y -= 10;
  }
  y -= 4;
  page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: brand });
  y -= 12;

  const drawHeader = () => {
    let x = margin;
    dataset.columns.forEach((column, index) => {
      page.drawText(pdfSafe(column).slice(0, 36), { x: x + 2, y, size: fontSize, font: bold, color: brand });
      x += widths[index] ?? 0;
    });
    y -= 5;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 0.6, color: brand });
    y -= lineHeight + 2;
  };

  drawHeader();

  dataset.rows.forEach((row) => {
    const cellLines = row.map((value, index) => {
      const maxChars = Math.max(5, Math.floor(((widths[index] ?? 20) - 4) / (fontSize * 0.52)));
      return wrapText(pdfSafe(value), maxChars);
    });
    const rowHeight = Math.max(...cellLines.map((lines) => lines.length), 1) * lineHeight + 4;
    if (y - rowHeight < 30) {
      newPage();
      drawHeader();
    }
    let x = margin;
    cellLines.forEach((lines, index) => {
      let lineY = y;
      lines.forEach((line) => {
        page.drawText(line, { x: x + 2, y: lineY, size: fontSize, font, color: rgb(0.18, 0.2, 0.22) });
        lineY -= lineHeight;
      });
      x += widths[index] ?? 0;
    });
    y -= rowHeight;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 0.3, color: border });
  });
  footer();

  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    current.drawText(`Page ${index + 1} of ${pages.length}`, {
      x: pageWidth - margin - 60,
      y: 16,
      size: 7,
      font,
      color: muted,
    });
  });

  return Buffer.from(await pdf.save());
}

export async function generateExport(params: {
  actor: Actor;
  type: ExportType;
  format: ExportFormat;
  filters: ExportFilters;
  generatedBy: string;
}) {
  const dataset = await buildDataset(params.actor, params.type, params.filters);
  if (dataset.rows.length > MAX_EXPORT_ROWS) throw new Error("TOO_MANY_ROWS");
  const filename = `${params.type}-${new Date().toISOString().slice(0, 10)}.${params.format}`;
  let body: Buffer | string;
  let contentType: string;
  if (params.format === "csv") {
    body = `\uFEFF${renderCsv(dataset)}`;
    contentType = "text/csv; charset=utf-8";
  } else if (params.format === "xlsx") {
    body = await renderXlsx(dataset);
    contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  } else {
    body = await renderPdf(dataset, {
      generatedBy: params.generatedBy,
      scope: can(params.actor, "system:manage", {}) ? "System-wide" : "Authorised administrative scope",
      range:
        params.filters.from || params.filters.to
          ? `${params.filters.from ? params.filters.from.toISOString().slice(0, 10) : "Start"} to ${params.filters.to ? params.filters.to.toISOString().slice(0, 10) : "Present"}`
          : "All recorded dates",
    });
    contentType = "application/pdf";
  }

  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "export.generate",
    entityType: "Export",
    entityId: `${params.type}:${params.format}`,
    after: {
      type: params.type,
      format: params.format,
      rows: dataset.rows.length,
      filters: Object.fromEntries(
        Object.entries(params.filters).filter(([, value]) => value != null),
      ),
    },
  });
  return { filename, contentType, body, rowCount: dataset.rows.length };
}
