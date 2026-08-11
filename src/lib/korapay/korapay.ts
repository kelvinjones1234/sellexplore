// src/lib/korapay/korapay.ts
//
// Server-side Kora Identity client for KYC (BVN / NIN) verification.
// Never import this module from a client component — the secret key must
// stay on the server. All callers are server actions.
//
// Two modes, controlled by the KYC_MODE env var (default "demo"):
//   demo  → no network calls; every well-formed ID verifies against the
//           submitted names. Used for local development & QA.
//   live  → real BVN/NIN lookups against Kora's Identity API.
//
// Endpoints (see https://developers.korapay.com):
//   BVN → POST https://api.korapay.com/merchant/api/v1/identities/ng/bvn
//   NIN → POST https://api.korapay.com/merchant/api/v1/identities/ng/nin

export const KORA_BASE_URL = "https://api.korapay.com/merchant/api/v1";

const SECRET = process.env.KORA_SECRET_KEY ?? "";

export function isKycDemo() {
  const mode = (process.env.KYC_MODE ?? "").trim().toLowerCase();
  if (mode) return mode === "demo";
  // Fail safe: real verification in production unless explicitly set to "demo".
  return process.env.NODE_ENV !== "production";
}

function header(): Record<string, string> {
  return {
    Authorization: `Bearer ${SECRET}`,
    "Content-Type": "application/json",
  };
}

async function request<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${KORA_BASE_URL}${path}`, {
    method: "POST",
    headers: header(),
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const payload = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: T;
  };

  if (!res.ok || payload.status === false) {
    const message =
      payload.message || `Kora request failed (${res.status})`;
    console.error("Kora API error", path, message);
    throw new Error(message);
  }

  return payload.data as T;
}

// ----------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------

export interface KoraValidationResult {
  value: string | null;
  match: boolean;
}

export interface KoraIdentity {
  reference: string;
  id: string;
  id_type: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  date_of_birth: string | null;
  phone_number: string | null;
  gender: string | null;
  validation: {
    first_name: KoraValidationResult;
    last_name: KoraValidationResult;
    date_of_birth: KoraValidationResult | null;
  };
}

export interface VerificationResult {
  verified: boolean;
  reference: string;
  first_name: string;
  last_name: string;
}

function isWellFormedId(id: string, kind: "bvn" | "nin") {
  return kind === "bvn" ? /^\d{11}$/.test(id) : /^\d{11}$/.test(id);
}

// ----------------------------------------------------------------------
// BVN
// ----------------------------------------------------------------------

export async function verifyBvn(input: {
  bvn: string;
  firstName: string;
  lastName: string;
}): Promise<VerificationResult> {
  const bvn = input.bvn.trim();
  if (!isWellFormedId(bvn, "bvn")) {
    throw new Error("Enter a valid 11-digit BVN.");
  }
  if (!input.firstName || !input.lastName) {
    throw new Error("Your first and last names must match your BVN.");
  }

  // Demo mode: verify any well-formed BVN.
  if (isKycDemo()) {
    return {
      verified: true,
      reference: `DEMO-BVN-${Date.now()}`,
      first_name: input.firstName,
      last_name: input.lastName,
    };
  }

  const identity = await request<KoraIdentity>("/identities/ng/bvn", {
    id: bvn,
    verification_consent: true,
    validation: {
      first_name: input.firstName,
      last_name: input.lastName,
    },
  });

  const firstMatch = identity.validation?.first_name?.match === true;
  const lastMatch = identity.validation?.last_name?.match === true;

  return {
    verified: firstMatch && lastMatch,
    reference: identity.reference,
    first_name: identity.first_name,
    last_name: identity.last_name,
  };
}

// ----------------------------------------------------------------------
// NIN
// ----------------------------------------------------------------------

export async function verifyNin(input: {
  nin: string;
  firstName: string;
  lastName: string;
}): Promise<VerificationResult> {
  const nin = input.nin.trim();
  if (!isWellFormedId(nin, "nin")) {
    throw new Error("Enter a valid 11-digit NIN.");
  }
  if (!input.firstName || !input.lastName) {
    throw new Error("Your first and last names must match your NIN.");
  }

  if (isKycDemo()) {
    return {
      verified: true,
      reference: `DEMO-NIN-${Date.now()}`,
      first_name: input.firstName,
      last_name: input.lastName,
    };
  }

  const identity = await request<KoraIdentity>("/identities/ng/nin", {
    id: nin,
    verification_consent: true,
    validation: {
      first_name: input.firstName,
      last_name: input.lastName,
    },
  });

  const firstMatch = identity.validation?.first_name?.match === true;
  const lastMatch = identity.validation?.last_name?.match === true;

  return {
    verified: firstMatch && lastMatch,
    reference: identity.reference,
    first_name: identity.first_name,
    last_name: identity.last_name,
  };
}