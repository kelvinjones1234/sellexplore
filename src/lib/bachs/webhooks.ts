// src/lib/bachs/webhooks.ts
//
// Webhook signature verification & event construction for Bachs Connect.
// Fails closed when BACHS_WEBHOOK_SECRET is not configured.

import { createHmac } from "crypto";
import { safeCompareSecret } from "@/src/lib/auth/tokens";
import type { BachsWebhookEvent } from "./types";

const DEFAULT_TOLERANCE_SECONDS = 300;

function computeHmacHex(secret: string, message: string): string {
  return createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

function parseVersionedSignatureHeader(headerValue: string): {
  timestamp: number | null;
  signatures: string[];
} {
  const signatures: string[] = [];
  let timestamp: number | null = null;

  for (const part of headerValue.split(",")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!val) continue;
    if (key === "t") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) timestamp = parsed;
    } else if (key === "v1") {
      signatures.push(val);
    }
  }

  return { timestamp, signatures };
}

function isTimestampWithinTolerance(
  timestampSeconds: number,
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS,
): boolean {
  const nowSeconds = Math.floor(Date.now() / 1000);
  return Math.abs(nowSeconds - timestampSeconds) <= toleranceSeconds;
}

export function verifyBachsWebhookSignature(
  rawBody: string,
  headers: Headers,
): { valid: boolean; reason?: string } {
  const secret = (process.env.BACHS_WEBHOOK_SECRET ?? "").trim();
  if (!secret) {
    console.error("BACHS_WEBHOOK_SECRET is not configured; rejecting webhook.");
    return { valid: false, reason: "missing_webhook_secret" };
  }

  const sigV2 = headers.get("x-bachs-signature-v2");
  const sigV1 = headers.get("x-bachs-signature");
  const tsHeader = headers.get("x-bachs-timestamp");

  if (sigV2) {
    const { timestamp, signatures } = parseVersionedSignatureHeader(sigV2);
    if (timestamp === null || signatures.length === 0) {
      return { valid: false, reason: "malformed_v2_signature" };
    }
    if (!isTimestampWithinTolerance(timestamp)) {
      return { valid: false, reason: "timestamp_out_of_tolerance" };
    }
    const expected = computeHmacHex(secret, `${timestamp}.${rawBody}`);
    const matched = signatures.some((s) => safeCompareSecret(expected, s));
    return matched ? { valid: true } : { valid: false, reason: "signature_mismatch" };
  }

  if (!sigV1) {
    return { valid: false, reason: "missing_signature_header" };
  }

  // Handle structured `t=...,v1=...` sent in X-Bachs-Signature
  if (sigV1.includes("v1=") && sigV1.includes("t=")) {
    const { timestamp, signatures } = parseVersionedSignatureHeader(sigV1);
    if (timestamp === null || signatures.length === 0) {
      return { valid: false, reason: "malformed_signature" };
    }
    if (!isTimestampWithinTolerance(timestamp)) {
      return { valid: false, reason: "timestamp_out_of_tolerance" };
    }
    const expected = computeHmacHex(secret, `${timestamp}.${rawBody}`);
    const matched = signatures.some((s) => safeCompareSecret(expected, s));
    return matched ? { valid: true } : { valid: false, reason: "signature_mismatch" };
  }

  // Handle `X-Bachs-Timestamp` + hex digest in `X-Bachs-Signature`
  if (tsHeader) {
    const timestamp = Number(tsHeader);
    if (!Number.isFinite(timestamp) || !isTimestampWithinTolerance(timestamp)) {
      return { valid: false, reason: "timestamp_out_of_tolerance" };
    }
    const expectedWithTs = computeHmacHex(secret, `${timestamp}.${rawBody}`);
    if (safeCompareSecret(expectedWithTs, sigV1.trim())) {
      return { valid: true };
    }
  }

  // Fallback: raw-body HMAC-SHA256 hex digest (optionally prefixed with sha256=)
  const cleanSig = sigV1.trim().replace(/^sha256=/i, "");
  const expectedRaw = computeHmacHex(secret, rawBody);
  if (safeCompareSecret(expectedRaw, cleanSig)) {
    return { valid: true };
  }

  return { valid: false, reason: "signature_mismatch" };
}

export function constructBachsWebhookEvent(
  rawBody: string,
  headers: Headers,
): BachsWebhookEvent {
  const verification = verifyBachsWebhookSignature(rawBody, headers);
  if (!verification.valid) {
    throw new Error(`Invalid Bachs webhook signature (${verification.reason ?? "invalid"}).`);
  }

  const parsed = JSON.parse(rawBody) as Partial<BachsWebhookEvent>;
  if (!parsed || typeof parsed.id !== "string" || typeof parsed.type !== "string") {
    throw new Error("Invalid Bachs webhook event payload.");
  }

  return {
    id: parsed.id,
    type: parsed.type,
    account: typeof parsed.account === "string" ? parsed.account : null,
    created_at: parsed.created_at,
    data:
      parsed.data && typeof parsed.data === "object"
        ? parsed.data
        : ({} as Record<string, unknown>),
  };
}
