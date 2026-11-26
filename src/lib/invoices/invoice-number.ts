// src/lib/invoices/invoice-number.ts
//
// Collision-safe, server-side invoice numbering. Numbers are generated inside
// the SAME transaction that inserts the invoice, using a single PostgreSQL row
// as an atomic counter (`ON CONFLICT ... DO UPDATE SET sequence = sequence + 1
// RETURNING`). Two concurrent checkouts can therefore never observe the same
// sequence value.
//
// Format: INV-<year>-<6-digit padded sequence>  e.g. INV-2026-000001

import type { Prisma } from "@prisma/client";

export function buildInvoiceNumber(year: number, sequence: number): string {
  return `INV-${year}-${String(sequence).padStart(6, "0")}`;
}

/**
 * Atomically reserves the next invoice number for a year and returns it.
 * Must be called with a transaction client (`prisma.$transaction` / the same
 * tx that creates the invoice) so the counter bump and the invoice insert are
 * atomic.
 */
export async function nextInvoiceNumber(
  tx: Prisma.TransactionClient,
  date: Date = new Date(),
): Promise<string> {
  const year = date.getUTCFullYear();

  const rows = await tx.$queryRaw<{ sequence: number }[]>`
    INSERT INTO "invoice_counters" ("year", "sequence")
    VALUES (${year}, 1)
    ON CONFLICT ("year")
    DO UPDATE SET "sequence" = "invoice_counters"."sequence" + 1
    RETURNING "sequence"
  `;

  const sequence = Number(rows?.[0]?.sequence);
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error("Failed to allocate invoice number.");
  }

  return buildInvoiceNumber(year, sequence);
}
