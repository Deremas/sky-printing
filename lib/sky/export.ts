import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { ReportResult } from "@/lib/sky/reports";
import { getSettings } from "@/lib/sky/settings";

function filterLine(filters: Record<string, string>) {
  const parts = Object.entries(filters).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`);
  return parts.length ? parts.join(" · ") : "No extra filters";
}

export async function reportWorkbook(report: ReportResult) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(report.title.slice(0, 31));
  sheet.addRow([report.title]);
  sheet.addRow([filterLine(report.filters)]);
  sheet.addRow([]);
  sheet.addRow(report.columns.map((column) => column.header));
  for (const row of report.rows) sheet.addRow(report.columns.map((column) => row[column.key] ?? ""));
  if (report.totals) sheet.addRow(report.columns.map((column) => report.totals?.[column.key] ?? ""));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function reportPdf(report: ReportResult) {
  const settings = await getSettings();
  const doc = new PDFDocument({ margin: 40, size: "A4", bufferPages: true });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(chunk as Buffer));
  const done = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));
  doc.fontSize(16).text(settings.businessName || "Sky Printing");
  doc.fontSize(10).text([settings.businessAddress, settings.businessPhone, settings.businessEmail].filter(Boolean).join(" · ") || " ");
  doc.moveDown();
  doc.fontSize(14).text(report.title);
  doc.fontSize(9).text(`Generated ${new Date().toLocaleString()} · ${filterLine(report.filters)}`);
  doc.moveDown();
  for (const metric of report.metrics) doc.fontSize(10).text(`${metric.label}: ${metric.value}`);
  doc.moveDown();
  doc.fontSize(9).text(report.columns.map((column) => column.header).join(" | "));
  for (const row of report.rows) {
    doc.text(report.columns.map((column) => String(row[column.key] ?? "")).join(" | "));
  }
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i += 1) {
    doc.switchToPage(i);
    doc.fontSize(8).text(`Page ${i + 1} of ${pages.count}`, 40, doc.page.height - 30);
  }
  doc.end();
  return done;
}
