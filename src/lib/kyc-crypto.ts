// src/lib/kyc-crypto.ts
//
// Server-side helpers for sensitive KYC identifiers (BVN / NIN). These are
// encrypted at rest with AES-256-GCM using the KYC_ENCRYPTION_KEY env var,
// and never returned to the client in full — only the last 4 digits are
// exposed. If no key is configured (local development) the value is stored
// as-is; masking still applies so nothing sensitive reaches the browser.

import crypto from "crypto";

const ALGO = "aes-256-gcm";
const PREFIX = "enc:v1:";

function getKey(): Buffer | null {
  const raw = process.env.KYC_ENCRYPTION_KEY;
  if (!raw) return null;
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSensitive(value: string): string {
  const key = getKey();
  if (!key || !value) return value;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

export function decryptSensitive(value: string): string {
  if (!value.startsWith(PREFIX)) return value;
  const key = getKey();
  if (!key) return value;
  try {
    const [, ivB64, tagB64, dataB64] = value.split(".");
    const decipher = crypto.createDecipheriv(
      ALGO,
      key,
      Buffer.from(ivB64, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return value;
  }
}

export function maskSensitive(value: string): string {
  if (!value) return "";
  const plain = decryptSensitive(value);
  if (/^\d{10,11}$/.test(plain)) return `***${plain.slice(-4)}`;
  return plain;
}
