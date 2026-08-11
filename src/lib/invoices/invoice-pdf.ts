// src/lib/invoices/invoice-pdf.ts
//
// PDF invoice generation with PDFKit. This is a real document renderer (not an
// HTML screenshot): text wraps across lines, tables flow across pages, long
// product names are handled, and every page carries a footer. Amounts are
// rendered with the ISO currency code because the built-in WinAnsi fonts can't
// encode the Naira glyph.

import PDFDocument from "pdfkit";
import type { InvoiceData } from "./types";
import { formatDateLong, formatMoneyPdf } from "./format";
import { INVOICE_PAYMENT_LABELS, INVOICE_STATUS_LABELS } from "./status";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM_GUARD = 70;

const BRAND = "#bc5633";
const DARK = "#111827";
const MID = "#4b5563";
const MUTED = "#9ca3af";
const LINE = "#e5e7eb";

const COL_ITEM = { x: MARGIN, w: 232 };
const COL_QTY = { x: MARGIN + 232, w: 46 };
const COL_UNIT = { x: MARGIN + 278, w: 96 };
const COL_TOTAL = { x: MARGIN + 374, w: 121 };
const TABLE_RIGHT = COL_TOTAL.x + COL_TOTAL.w;

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  if (!/^https?:\/\//.test(url)) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    return buffer.length > 0 && buffer.length < 5 * 1024 * 1024
      ? buffer
      : null;
  } catch {
    return null;
  }
}

export async function generateInvoicePdf(
  data: InvoiceData,
): Promise<Buffer> {
  const logo = data.store.logo ? await fetchImageBuffer(data.store.logo) : null;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: MARGIN,
      bufferPages: true,
      info: {
        Title: `Invoice ${data.number}`,
        Author: data.store.name,
        Subject: `Invoice ${data.number} — ${data.store.name}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    try {
      drawHeader(doc, data, logo);
      drawMeta(doc, data);
      drawItemsTable(doc, data);
      drawTotals(doc, data);
      stampPageFooters(doc, data);
    } catch (error) {
      reject(error);
      return;
    }

    doc.end();
  });
}

function drawHeader(
  doc: PDFKit.PDFDocument,
  data: InvoiceData,
  logo: Buffer | null,
): void {
  // Store identity (left)
  if (logo) {
    doc.image(logo, MARGIN, MARGIN, { fit: [44, 44] });
    doc
      .font("Helvetica-Bold")
      .fontSize(16)
      .fillColor(DARK)
      .text(data.store.name, MARGIN + 54, MARGIN + 4, {
        width: 260,
        lineBreak: false,
      });
  } else {
    doc
      .font("Helvetica-Bold")
      .fontSize(16)
      .fillColor(DARK)
      .text(data.store.name, MARGIN, MARGIN, {
        width: 260,
        lineBreak: false,
      });
  }

  const sellerMeta = [
    data.store.address,
    data.store.location,
    data.store.phone,
    data.store.email,
  ].filter(Boolean) as string[];

  const metaY = logo ? MARGIN + 40 : MARGIN + 24;
  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(MUTED)
    .text(sellerMeta.join("\n"), MARGIN, metaY, { width: 260, lineBreak: true });

  // Document title (right)
  doc
    .font("Helvetica-Bold")
    .fontSize(22)
    .fillColor(DARK)
    .text("INVOICE", TABLE_RIGHT, MARGIN, { width: 130, align: "right" });

  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor(BRAND)
    .text(data.number, TABLE_RIGHT, MARGIN + 28, {
      width: 130,
      align: "right",
    });

  doc
    .font("Helvetica")
    .fontSize(8)
    .fillColor(MUTED)
    .text(
      [
        `Payment: ${INVOICE_PAYMENT_LABELS[data.paymentStatus]}`,
        `Status: ${INVOICE_STATUS_LABELS[data.status]}`,
      ].join("\n"),
      TABLE_RIGHT,
      MARGIN + 46,
      { width: 130, align: "right" },
    );

  doc
    .moveTo(MARGIN, 108)
    .lineTo(TABLE_RIGHT, 108)
    .lineWidth(1)
    .strokeColor(LINE)
    .stroke();

  doc.y = 124;
}

function drawMeta(doc: PDFKit.PDFDocument, data: InvoiceData): void {
  const orderRef = data.order.reference || data.order.id.slice(0, 8);
  const customerLines = [
    data.customer.name,
    data.customer.phone,
    data.customer.email ?? undefined,
    data.customer.address ?? undefined,
  ].filter(Boolean) as string[];

  // Bill To (left)
  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor(MUTED)
    .text("BILL TO", MARGIN, doc.y, { width: 200, lineBreak: false });
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(DARK)
    .text(customerLines.join("\n"), MARGIN, doc.y + 14, { width: 220, lineBreak: true });

  // Meta (right)
  const metaRight = [
    ["Invoice date", formatDateLong(data.issueDate)],
    ["Order", `#${orderRef}`],
    ["Currency", data.currency],
  ];

  let y = 124;
  for (const [label, value] of metaRight) {
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor(MUTED)
      .text(label, TABLE_RIGHT - 150, y, { width: 60, align: "right" });
    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(DARK)
      .text(value, TABLE_RIGHT - 86, y, { width: 86, align: "right" });
    y += 16;
  }

  doc.y = Math.max(doc.y + 8, 124 + 3 * 16 + 8);
}

interface DrawableRow {
  cells: {
    text: string;
    x: number;
    w: number;
    align: "left" | "right";
    bold?: boolean;
    color?: string;
    fontSize?: number;
  }[];
}

function drawTableRows(
  doc: PDFKit.PDFDocument,
  rows: DrawableRow[],
  header: DrawableRow,
): void {
  const rowHeight = (row: DrawableRow) => {
    let max = 18;
    for (const cell of row.cells) {
      const h = doc.heightOfString(cell.text, {
        width: cell.w,
        font: cell.bold ? "Helvetica-Bold" : "Helvetica",
        fontSize: cell.fontSize ?? 9,
      });
      max = Math.max(max, h + 8);
    }
    return max;
  };

  const drawRow = (row: DrawableRow) => {
    const h = rowHeight(row);
    const baseline = doc.y;
    for (const cell of row.cells) {
      doc
        .font(cell.bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(cell.fontSize ?? 9)
        .fillColor(cell.color ?? DARK)
        .text(cell.text, cell.x, baseline, {
          width: cell.w,
          align: cell.align,
          lineBreak: true,
          height: h,
          ellipsis: false,
        });
    }
    doc.y = baseline + h;
  };

  const drawHeader = () => {
    drawRow(header);
    doc
      .moveTo(MARGIN, doc.y - 2)
      .lineTo(TABLE_RIGHT, doc.y - 2)
      .lineWidth(0.75)
      .strokeColor(LINE)
      .stroke();
    doc.moveDown(0.4);
  };

  drawHeader();

  for (const row of rows) {
    if (doc.y + rowHeight(row) > PAGE_HEIGHT - BOTTOM_GUARD) {
      doc.addPage();
      drawHeader();
    }
    drawRow(row);
  }
}

function drawItemsTable(doc: PDFKit.PDFDocument, data: InvoiceData): void {
  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor(DARK)
    .text("Items", MARGIN, doc.y, { width: 200, lineBreak: false });
  doc.moveDown(0.6);

  const header: DrawableRow = {
    cells: [
      { text: "ITEM", x: COL_ITEM.x, w: COL_ITEM.w, align: "left", bold: true, color: MUTED, fontSize: 8 },
      { text: "QTY", x: COL_QTY.x, w: COL_QTY.w, align: "right", bold: true, color: MUTED, fontSize: 8 },
      { text: "UNIT PRICE", x: COL_UNIT.x, w: COL_UNIT.w, align: "right", bold: true, color: MUTED, fontSize: 8 },
      { text: "TOTAL", x: COL_TOTAL.x, w: COL_TOTAL.w, align: "right", bold: true, color: MUTED, fontSize: 8 },
    ],
  };

  const rows: DrawableRow[] = data.items.map((item) => {
    const name = item.option
      ? `${item.name}\n${item.option}`
      : item.name;
    return {
      cells: [
        { text: name, x: COL_ITEM.x, w: COL_ITEM.w, align: "left" as const },
        { text: String(item.quantity), x: COL_QTY.x, w: COL_QTY.w, align: "right" as const },
        { text: formatMoneyPdf(item.unitPrice, data.currency), x: COL_UNIT.x, w: COL_UNIT.w, align: "right" as const },
        { text: formatMoneyPdf(item.lineTotal, data.currency), x: COL_TOTAL.x, w: COL_TOTAL.w, align: "right" as const, bold: true },
      ],
    };
  });

  drawTableRows(doc, rows, header);
  doc.moveDown(0.8);
}

function drawTotals(doc: PDFKit.PDFDocument, data: InvoiceData): void {
  if (doc.y > PAGE_HEIGHT - BOTTOM_GUARD - 150) doc.addPage();

  const leftX = TABLE_RIGHT - 200;
  const rightX = TABLE_RIGHT;
  const labelW = 100;
  const valueW = 100;

  const row = (label: string, value: string, opts?: { bold?: boolean; color?: string }) => {
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor(opts?.color ?? MID)
      .text(label, leftX, doc.y, { width: labelW, align: "left", lineBreak: false });
    doc
      .font(opts?.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(9)
      .fillColor(opts?.color ?? DARK)
      .text(value, rightX - valueW, doc.y, { width: valueW, align: "right", lineBreak: false });
    doc.moveDown(0.9);
  };

  row("Subtotal", formatMoneyPdf(data.subtotal, data.currency));
  if (data.discount > 0) row("Discount", `-${formatMoneyPdf(data.discount, data.currency)}`, { color: "#059669" });
  row("Shipping", formatMoneyPdf(data.shippingFee, data.currency));
  if (data.tax > 0) row("Tax", formatMoneyPdf(data.tax, data.currency));

  doc
    .moveTo(leftX, doc.y + 2)
    .lineTo(rightX, doc.y + 2)
    .lineWidth(1)
    .strokeColor(DARK)
    .stroke();
  doc.moveDown(0.4);

  row("Total", formatMoneyPdf(data.total, data.currency), { bold: true, color: DARK });
  row("Amount paid", formatMoneyPdf(data.amountPaid, data.currency), {
    color: data.amountPaid > 0 ? "#059669" : MID,
  });
  row(
    "Amount due",
    formatMoneyPdf(data.amountDue, data.currency),
    data.amountDue > 0 ? { bold: true, color: BRAND } : { bold: true, color: "#059669" },
  );

  doc.moveDown(1.6);
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(MID)
    .text(
      `Payment status: ${INVOICE_PAYMENT_LABELS[data.paymentStatus]}`,
      MARGIN,
      doc.y,
      { width: 200, lineBreak: false },
    );
  doc.moveDown(1);
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor(MUTED)
    .text("Thank you for your business.", MARGIN, doc.y, {
      width: 300,
      lineBreak: false,
    });
}

function stampPageFooters(
  doc: PDFKit.PDFDocument,
  data: InvoiceData,
): void {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .moveTo(MARGIN, PAGE_HEIGHT - 46)
      .lineTo(TABLE_RIGHT, PAGE_HEIGHT - 46)
      .lineWidth(0.75)
      .strokeColor(LINE)
      .stroke();
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(MUTED)
      .text(data.number, MARGIN, PAGE_HEIGHT - 40, {
        width: 200,
        align: "left",
        lineBreak: false,
      });
    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor(MUTED)
      .text(`Page ${i + 1} of ${range.count}`, MARGIN, PAGE_HEIGHT - 40, {
        width: CONTENT_WIDTH,
        align: "right",
        lineBreak: false,
      });
  }
  doc.switchToPage(range.start + range.count - 1);
}
