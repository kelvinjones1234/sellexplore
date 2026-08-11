// src/lib/invoices/auth.ts
//
// Signed access tokens for buyer invoice access. Sellexplore checkouts are
// guest-based (no buyer accounts), so a customer can only reach their own
// invoice through a URL signed with a server-side HMAC secret bound to the
// invoice id. Token values are never guessable/enumerable and a random
// `/invoice/<id>` cannot leak another tenant's document.
//
// Seller / admin access does NOT use these tokens — it is enforced separately
// by session + store ownership checks in the server actions / route handlers.

import { createHmac, timingSafeEqual } from "crypto";

function accessSecret(): string {
  return (
    process.env.INVOICE_ACCESS_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "sellexplore-invoice-access-v1"
  );
}

export function signInvoiceToken(invoiceId: string): string {
  return createHmac("sha256", accessSecret())
    .update(`invoice:${invoiceId}`)
    .digest("base64url");
}

export function verifyInvoiceToken(invoiceId: string, token: string): boolean {
  if (!token || typeof token !== "string") return false;
  const expected = Buffer.from(signInvoiceToken(invoiceId));
  const provided = Buffer.from(token);
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(provided, expected);
}

export function buildBuyerInvoiceUrl(invoiceId: string, storeUrl: string): string {
  const token = signInvoiceToken(invoiceId);
  const sep = storeUrl.endsWith("/") ? "" : "/";
  return `${storeUrl}${sep}invoice/${invoiceId}?token=${encodeURIComponent(token)}`;
}

export function buildBuyerInvoicePdfUrl(invoiceId: string, storeUrl: string): string {
  const token = signInvoiceToken(invoiceId);
  return `/api/invoices/${encodeURIComponent(invoiceId)}/pdf?token=${encodeURIComponent(token)}`;
}
