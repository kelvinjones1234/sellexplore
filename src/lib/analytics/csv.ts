// Pure CSV serialisation for the vendor analytics product export.

import { sanitizeCsvCell } from "./format";
import type { AnalyticsProductRow } from "./shared";

const PRODUCT_CSV_HEADERS = [
  "Product",
  "Slug",
  "Views",
  "Add to cart",
  "WhatsApp clicks",
  "Units sold",
  "Revenue (NGN)",
  "Conversion rate (%)",
  "WhatsApp rate (%)",
  "Stock",
  "Available",
  "Opportunity flag",
] as const;

/** Quotes a cell when needed and neutralises spreadsheet formula injection. */
export function escapeCsvCell(value: string | number | boolean | null): string {
  return sanitizeCsvCell(value);
}

export function buildProductsCsv(rows: AnalyticsProductRow[]): string {
  const lines = [PRODUCT_CSV_HEADERS.map((h) => escapeCsvCell(h)).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.name,
        row.slug,
        row.views,
        row.cartAdds,
        row.whatsappClicks,
        row.unitsSold,
        row.revenue,
        row.conversionRate,
        row.whatsappRate,
        row.stockQuantity,
        row.availability ? "Yes" : "No",
        row.opportunityFlag ?? "",
      ]
        .map((cell) => escapeCsvCell(cell))
        .join(","),
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}
