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

import {
  getAppBaseUrl,
  getInvoiceSecret,
  getInvoiceVerificationSecrets,
} from "@/src/lib/auth/config";
import { signScopedToken, verifyScopedToken } from "@/src/lib/auth/tokens";

export function signInvoiceToken(invoiceId: string): string {
  return signScopedToken("invoice", invoiceId, getInvoiceSecret());
}

export function verifyInvoiceToken(invoiceId: string, token: string): boolean {
  return verifyScopedToken(
    "invoice",
    invoiceId,
    token,
    getInvoiceVerificationSecrets(),
  );
}

export function buildBuyerInvoiceUrl(invoiceId: string, storeUrl: string): string {
  const token = signInvoiceToken(invoiceId);
  const sep = storeUrl.endsWith("/") ? "" : "/";
  return `${storeUrl}${sep}invoice/${invoiceId}?token=${encodeURIComponent(token)}`;
}

export function buildBuyerInvoicePdfUrl(
  invoiceId: string,
  _storeUrl?: string,
): string {
  void _storeUrl;
  const token = signInvoiceToken(invoiceId);
  return `${getAppBaseUrl()}/api/invoices/${encodeURIComponent(invoiceId)}/pdf?token=${encodeURIComponent(token)}`;
}
