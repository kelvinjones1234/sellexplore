// src/lib/invoices/invoice-pdf.ts
//
// PDF invoice generation with @react-pdf/renderer. The document markup lives
// in InvoiceDocument.tsx (a React component tree rendered to a PDF buffer
// here). Unlike the previous pdfkit implementation there is no runtime font
// discovery — react-pdf embeds its fonts at build time, so standalone/serverless
// deployments never hit ENOENT .../Helvetica.afm.

import { renderToBuffer } from "@react-pdf/renderer";
import type { InvoiceData } from "./invoice.types";
import { InvoiceDocument } from "./invoice-document";

export async function generateInvoicePdf(
  data: InvoiceData,
): Promise<Buffer> {
  const buffer = await renderToBuffer(
    <InvoiceDocument invoice={data} />,
  );
  return Buffer.from(buffer);
}
