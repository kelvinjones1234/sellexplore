// src/lib/payments/bachs/webhook-verify.ts
//
// Cryptographic X-Bachs-Signature-V2 verifier:
//   Header format: `t={unix_seconds},v1={hmac_sha256_hex}` (supports rotated multi-v1)
//   Signed payload: `${timestamp}.${raw_body}`
//   Replay guard: 300s default tolerance, constant-time comparison.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { WebhookEvent, WebhookHeaders } from "@bachs/sdk";

export const DEFAULT_BACHS_WEBHOOK_TOLERANCE_SECONDS = 300;

const SHA256_HEX_RE = /^[a-fA-F0-9]{64}$/;
const INTEGER_STRING_RE = /^\d+$/;

export type BachsWebhookVerifyFailureReason =
  | "missing_secret"
  | "missing_signature_header"
  | "duplicate_signature_header"
  | "malformed_signature_header"
  | "invalid_timestamp"
  | "timestamp_out_of_tolerance"
  | "signature_mismatch"
  | "invalid_json"
  | "invalid_event_envelope";

export type BachsWebhookVerifyResult =
  | { valid: true; timestamp: number }
  | { valid: false; reason: BachsWebhookVerifyFailureReason };

export type BachsWebhookConstructResult =
  | { valid: true; timestamp: number; event: WebhookEvent; dedupeKey: string }
  | { valid: false; reason: BachsWebhookVerifyFailureReason };

export interface BachsVerifyOptions {
  toleranceSeconds?: number;
  nowSeconds?: number;
}

function readSingleHeader(
  headers: WebhookHeaders,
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

export function buildBachsWebhookDedupeKey(eventId: string): string {
  const trimmed = eventId.trim();
  return trimmed.startsWith("bachs:") ? trimmed : `bachs:${trimmed}`;
}

/**
 * Strictly verifies the Bachs `X-Bachs-Signature-V2` header (`t={ts},v1={sig}`)
 * using HMAC-SHA256 over `"{ts}.{raw_body}"` with rotated multi-`v1` support,
 * 300s replay tolerance, and constant-time digest comparison.
 */
export function verifyBachsWebhookSignature(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string | null | undefined,
  options?: BachsVerifyOptions,
): BachsWebhookVerifyResult {
  const cleanSecret = (secret ?? "").trim();
  if (!cleanSecret) {
    return { valid: false, reason: "missing_secret" };
  }

  const headerRes = readSingleHeader(headers, "x-bachs-signature-v2");
  if (!headerRes.ok) {
    return { valid: false, reason: headerRes.reason };
  }

  const headerValue = headerRes.value?.trim();
  if (!headerValue) {
    return { valid: false, reason: "missing_signature_header" };
  }

  const parts = headerValue
    .split(",")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);

  const timestamps: string[] = [];
  const signatures: string[] = [];

  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) {
      return { valid: false, reason: "malformed_signature_header" };
    }
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!val) continue;
    if (key === "t") {
      timestamps.push(val);
    } else if (key === "v1") {
      signatures.push(val);
    }
  }

  if (timestamps.length !== 1 || signatures.length === 0) {
    return { valid: false, reason: "malformed_signature_header" };
  }

  const rawTs = timestamps[0];
  if (!INTEGER_STRING_RE.test(rawTs)) {
    return { valid: false, reason: "invalid_timestamp" };
  }
  const timestamp = Number(rawTs);
  if (!Number.isSafeInteger(timestamp)) {
    return { valid: false, reason: "invalid_timestamp" };
  }

  const tolerance =
    options?.toleranceSeconds ?? DEFAULT_BACHS_WEBHOOK_TOLERANCE_SECONDS;
  const nowSeconds = options?.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > tolerance) {
    return { valid: false, reason: "timestamp_out_of_tolerance" };
  }

  const bodyBytes =
    typeof rawBody === "string"
      ? Buffer.from(rawBody, "utf8")
      : Buffer.from(rawBody);

  const expectedDigest = createHmac("sha256", cleanSecret)
    .update(`${rawTs}.`, "utf8")
    .update(bodyBytes)
    .digest();

  let matched = false;
  for (const candidate of signatures) {
    if (!SHA256_HEX_RE.test(candidate)) continue;
    const candidateDigest = Buffer.from(candidate, "hex");
    if (
      candidateDigest.length === expectedDigest.length &&
      timingSafeEqual(expectedDigest, candidateDigest)
    ) {
      matched = true;
    }
  }

  if (!matched) {
    return { valid: false, reason: "signature_mismatch" };
  }

  return { valid: true, timestamp };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Verifies the `X-Bachs-Signature-V2` signature on raw bytes, then parses and
 * validates the Bachs webhook event envelope (`id`, `type`, `data`).
 */
export function constructBachsWebhookEvent(
  rawBody: string | Uint8Array,
  headers: WebhookHeaders,
  secret: string | null | undefined,
  options?: BachsVerifyOptions,
): BachsWebhookConstructResult {
  const sigRes = verifyBachsWebhookSignature(rawBody, headers, secret, options);
  if (!sigRes.valid) {
    return sigRes;
  }

  const text =
    typeof rawBody === "string"
      ? rawBody
      : new TextDecoder("utf-8", { fatal: true }).decode(rawBody);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { valid: false, reason: "invalid_json" };
  }

  if (
    !isRecord(parsed) ||
    typeof parsed.id !== "string" ||
    parsed.id.trim().length === 0 ||
    typeof parsed.type !== "string" ||
    parsed.type.trim().length === 0 ||
    !isRecord(parsed.data)
  ) {
    return { valid: false, reason: "invalid_event_envelope" };
  }

  const event: WebhookEvent = {
    ...parsed,
    id: parsed.id.trim(),
    type: parsed.type.trim(),
    created_at: typeof parsed.created_at === "string" ? parsed.created_at : "",
    organization_id:
      typeof parsed.organization_id === "string" ? parsed.organization_id : "",
    data: parsed.data,
  };

  return {
    valid: true,
    timestamp: sigRes.timestamp,
    event,
    dedupeKey: buildBachsWebhookDedupeKey(event.id),
  };
}
