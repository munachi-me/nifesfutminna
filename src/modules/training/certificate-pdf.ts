import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface CertificateInput {
  memberName: string;
  title: string;
  completedAt: Date;
  certificateCode: string;
  campusName?: string | null;
}

function clean(value: string): string {
  return value.replace(/[^\x20-\x7E]/g, "").slice(0, 120);
}

export async function buildCertificatePdf(input: CertificateInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const ink = rgb(0.12, 0.11, 0.15);
  const brand = rgb(0.76, 0.08, 0.42);
  const gold = rgb(0.75, 0.58, 0.22);

  page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: gold, borderWidth: 2 });
  page.drawRectangle({ x: 34, y: 34, width: 774, height: 527, borderColor: brand, borderWidth: 0.8 });

  const center = (text: string, y: number, size: number, font = regular, color = ink) => {
    const safe = clean(text);
    const width = font.widthOfTextAtSize(safe, size);
    page.drawText(safe, { x: (842 - width) / 2, y, size, font, color });
  };

  center("NIFES FUTMINNA", 500, 18, bold, brand);
  center("Gidan Kwano · Bosso", 478, 11, regular, ink);
  center("CERTIFICATE OF COMPLETION", 420, 30, bold, ink);
  center("This certifies that", 375, 13, italic, ink);
  center(input.memberName, 325, 30, bold, brand);
  center("has successfully completed", 285, 13, italic, ink);
  center(input.title, 245, 20, bold, ink);
  center(`Completed on ${input.completedAt.toLocaleDateString("en-NG", { dateStyle: "long" })}`, 205, 12, regular, ink);
  if (input.campusName) center(input.campusName, 185, 10, regular, ink);

  page.drawLine({ start: { x: 260, y: 130 }, end: { x: 420, y: 130 }, color: ink, thickness: 0.8 });
  page.drawText("Authorised signature", { x: 285, y: 112, size: 9, font: regular, color: ink });
  page.drawLine({ start: { x: 470, y: 130 }, end: { x: 630, y: 130 }, color: ink, thickness: 0.8 });
  page.drawText("Verify online", { x: 512, y: 112, size: 9, font: regular, color: ink });

  center(`Certificate code: ${input.certificateCode}`, 76, 9, regular, ink);
  center("Verify this certificate at nifesfutminna.com.ng/certificates", 60, 8, regular, ink);

  return pdf.save();
}
