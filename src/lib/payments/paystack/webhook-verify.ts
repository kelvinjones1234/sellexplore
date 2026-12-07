// src/lib/payments/paystack/webhook-verify.ts
//
// Dual-header cryptographic verifier for Paystack webhooks:
//   1. If `Paystack-Signature` header + `PAYSTACK_WEBHOOK_SECRET` are present,
//      verify `t={ts},v1={keyId}:{sig}` HMAC-SHA512 over `"{ts}.{raw_body}"`
//      with 300s replay tolerance and constant-time compare (fail closed).
//   2. Otherwise verify legacy `x-paystack-signature` HMAC-SHA512 over raw body
//      using `PAYSTACK_SECRET_KEY` with constant-time compare.

import { createHmac, timingSafeEqual } from "node:crypto";

export const DEFAULT_PAYSTACK_WEBHOOK_TOLERANCE_SECONDS = 300;

const SHA512_HEX_RE = /^[a-fA-F0-9]{128}$/;
const INTEGER_STRING_RE = /^\d+$/;

export type PaystackWebhookHeaders =
  | Headers
  | Record<string, string | string[] | undefined>;

export type PaystackWebhookVerifyFailureReason =
  | "missing_secret"
  | "missing_signature_header"
  | "duplicate_signature_header"
  | "malformed_signature_header"
  | "invalid_timestamp"
  | "timestamp_out_of_tolerance"
  | "signature_mismatch";

export type PaystackWebhookVerifyResult =
  | {
      valid: true;
      scheme: "v2" | "legacy";
      timestamp?: number;
      keyId?: string;
    }
  | {
      valid: false;
      scheme: "v2" | "legacy" | "none";
      reason: PaystackWebhookVerifyFailureReason;
    };

export interface PaystackWebhookSecrets {
  webhookSecret?: string | null;
  secretKey?: string | null;
}

export interface PaystackWebhookVerifyOptions {
  toleranceSeconds?: number;
  nowSeconds?: number;
}

function readSingleHeader(
  headers: PaystackWebhookHeaders,
  name: string,
): { ok: true; value: string | undefined } | { ok: false; reason: "duplicate_signature_header" } {
  if (headers instanceof Headers) {
    return { ok: true, value: headers.get(name) ?? undefined };
  }

  const target = name.toLowerCase();
  const matches = Object.entries(headers).filter(
    ([key]) => key.toLowerCase() === target,
  );
  if (matches.length > 1) {
    return { ok: false, reason: "duplicate_signature_header" };
  }

  const raw = matches[0]?.[1];
  if (Array.isArray(raw)) {
    if (raw.length > 1) {
      return { ok: false, reason: "duplicate_signature_header" };
    }
    return { ok: true, value: raw[0] };
  }
  return { ok: true, value: raw };
}

function safeCompareHexDigest(expected: Buffer, candidateHex: string): boolean {
  if (!SHA512_HEX_RE.test(candidateHex)) return false;
  const candidate = Buffer.from(candidateHex, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(expected, candidate);
}

/**
 * Deterministic Paystack webhook idempotency key for `PaymentWebhookEvent.dedupeKey`
 * (e.g. `paystack:charge.success:se_ord_123_a1_ab12cd34`).
 */
export function buildPaystackWebhookDedupeKey(
  eventType: string,
  referenceOrId: string,
): string {
  return `paystack:${eventType.trim().toLowerCase()}:${referenceOrId.trim()}`;
}

/**
 * Verifies a Paystack webhook using dual-header support:
 *   1. V2 `Paystack-Signature` (`t={ts},v1={keyId}:{sig}`) when both the header
 *      and `secrets.webhookSecret` are present (fails closed on mismatch/replay).
 *   2. Legacy `x-paystack-signature` (raw-body HMAC-SHA512 with `secrets.secretKey`).
 */
export function verifyPaystackWebhookSignature(
  rawBody: string | Uint8Array,
  headers: PaystackWebhookHeaders,
  secrets: PaystackWebhookSecrets,
  options?: PaystackWebhookVerifyOptions,
): PaystackWebhookVerifyResult {
  const bodyBytes =
    typeof rawBody === "string"
      ? Buffer.from(rawBody, "utf8")
      : Buffer.from(rawBody);

  const v2HeaderRes = readSingleHeader(headers, "paystack-signature");
  if (!v2HeaderRes.ok) {
    return { valid: false, scheme: "v2", reason: v2HeaderRes.reason };
  }
  const v2Header = v2HeaderRes.value?.trim();
  const webhookSecret = (secrets.webhookSecret ?? "").trim();

  // Path 1: V2 Paystack-Signature (t=...,v1=keyId:sig)
  if (v2Header && webhookSecret) {
    const parts = v2Header
      .split(",")
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const timestamps: string[] = [];
    const entries: Array<{ keyId: string; sig: string }> = [];

    for (const part of parts) {
      const eqIdx = part.indexOf("=");
      if (eqIdx === -1) {
        return { valid: false, scheme: "v2", reason: "malformed_signature_header" };
      }
      const key = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      if (!val) continue;

      if (key === "t") {
        timestamps.push(val);
      } else if (key === "v1") {
        const colonIdx = val.indexOf(":");
        if (colonIdx <= 0 || colonIdx === val.length - 1) {
          return { valid: false, scheme: "v2", reason: "malformed_signature_header" };
        }
        const keyId = val.slice(0, colonIdx).trim();
        const sig = val.slice(colonIdx + 1).trim();
        if (!keyId || !sig) {
          return { valid: false, scheme: "v2", reason: "malformed_signature_header" };
        }
        entries.push({ keyId, sig });
      }
    }

    if (timestamps.length !== 1 || entries.length === 0) {
      return { valid: false, scheme: "v2", reason: "malformed_signature_header" };
    }

    const rawTs = timestamps[0];
    if (!INTEGER_STRING_RE.test(rawTs)) {
      return { valid: false, scheme: "v2", reason: "invalid_timestamp" };
    }
    const timestamp = Number(rawTs);
    if (!Number.isSafeInteger(timestamp)) {
      return { valid: false, scheme: "v2", reason: "invalid_timestamp" };
    }

    const tolerance =
      options?.toleranceSeconds ?? DEFAULT_PAYSTACK_WEBHOOK_TOLERANCE_SECONDS;
    const nowSeconds = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - timestamp) > tolerance) {
      return { valid: false, scheme: "v2", reason: "timestamp_out_of_tolerance" };
    }

    const expected = createHmac("sha512", webhookSecret)
      .update(`${rawTs}.`, "utf8")
      .update(bodyBytes)
      .digest();

    let matchedKeyId: string | undefined;
    for (const entry of entries) {
      if (safeCompareHexDigest(expected, entry.sig)) {
        matchedKeyId = entry.keyId;
      }
    }

    if (!matchedKeyId) {
      return { valid: false, scheme: "v2", reason: "signature_mismatch" };
    }

    return {
      valid: true,
      scheme: "v2",
      timestamp,
      keyId: matchedKeyId,
    };
  }

  // Path 2: Legacy x-paystack-signature (HMAC-SHA512 over raw body using PAYSTACK_SECRET_KEY)
  const secretKey = (secrets.secretKey ?? "").trim();
  if (!secretKey) {
    return { valid: false, scheme: "legacy", reason: "missing_secret" };
  }

  const legacyHeaderRes = readSingleHeader(headers, "x-paystack-signature");
  if (!legacyHeaderRes.ok) {
    return { valid: false, scheme: "legacy", reason: legacyHeaderRes.reason };
  }

  const legacySig = legacyHeaderRes.value?.trim();
  if (!legacySig) {
    return { valid: false, scheme: "legacy", reason: "missing_signature_header" };
  }

  const expected = createHmac("sha512", secretKey).update(bodyBytes).digest();
  if (!safeCompareHexDigest(expected, legacySig)) {
    return { valid: false, scheme: "legacy", reason: "signature_mismatch" };
  }

  return { valid: true, scheme: "legacy" };
}
