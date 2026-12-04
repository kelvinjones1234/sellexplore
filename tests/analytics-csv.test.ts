import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildProductsCsv, escapeCsvCell } from "@/src/lib/analytics/csv";
import type { AnalyticsProductRow } from "@/src/lib/analytics/shared";

const ROW: AnalyticsProductRow = {
  productId: "p1",
  name: 'Ankara "Royal", Blue',
  slug: "ankara-royal-blue",
  imageUrl: null,
  views: 120,
  cartAdds: 9,
  whatsappClicks: 4,
  unitsSold: 3,
  revenue: 45000,
  conversionRate: 2.5,
  whatsappRate: 3.3,
  stockQuantity: 2,
  availability: true,
  opportunityFlag: "LOW_STOCK_HIGH_DEMAND",
};

describe("escapeCsvCell", () => {
  it("quotes cells containing commas, quotes or newlines", () => {
    assert.equal(escapeCsvCell('a,"b"'), '"a,""b"""');
    assert.equal(escapeCsvCell("line\nbreak"), '"line\nbreak"');
  });

  it("neutralises spreadsheet formula triggers", () => {
    assert.equal(escapeCsvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
    assert.equal(escapeCsvCell("+1"), "'+1");
    assert.equal(escapeCsvCell("-2"), "'-2");
  });

  it("renders null as an empty cell and numbers unchanged", () => {
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell(42), "42");
  });
});

describe("buildProductsCsv", () => {
  it("emits a header and one CRLF-terminated line per product", () => {
    const csv = buildProductsCsv([ROW]);
    const lines = csv.split("\r\n");
    assert.equal(lines[0].startsWith("Product,Slug,Views"), true);
    assert.equal(lines[1], '"Ankara ""Royal"", Blue",ankara-royal-blue,120,9,4,3,45000,2.5,3.3,2,Yes,LOW_STOCK_HIGH_DEMAND');
    assert.equal(csv.endsWith("\r\n"), true);
  });

  it("returns only the header for an empty product list", () => {
    const csv = buildProductsCsv([]);
    assert.equal(csv.split("\r\n").filter(Boolean).length, 1);
  });
});
