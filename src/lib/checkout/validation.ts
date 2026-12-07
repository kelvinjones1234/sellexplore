// src/lib/checkout/validation.ts
//
// Pure TypeScript validation & Nigerian phone normalization helpers for the
// unified guest checkout form. Every failure returns a specific, actionable
// message telling the shopper exactly what to fix.

export const CHECKOUT_FIELD_ORDER = [
  "fullName",
  "phone",
  "email",
  "address",
  "city",
  "state",
  "deliveryNote",
] as const;

export type CheckoutFormField = (typeof CHECKOUT_FIELD_ORDER)[number];

export interface CheckoutFormValues {
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  state: string;
  deliveryNote?: string;
}

export type CheckoutFieldErrors = Partial<Record<CheckoutFormField, string>>;

export interface NormalizedCheckoutValues {
  fullName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  deliveryNote: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: CheckoutFieldErrors;
  firstInvalidField: CheckoutFormField | null;
  normalized: NormalizedCheckoutValues;
}

export interface ParsedNigerianPhone {
  valid: boolean;
  /** E.164 format (`+2348031234567`) when valid, otherwise `null`. */
  e164: string | null;
  /** Local 11-digit format (`08031234567`) when valid, otherwise `null`. */
  local: string | null;
  /** WhatsApp digits (`2348031234567`) when valid, otherwise `null`. */
  whatsapp: string | null;
  error: string | null;
}

// Valid Nigerian mobile subscriber prefixes after leading `0` or `+234`:
// 70x, 71x, 80x, 81x, 90x, 91x (10 subscriber digits total).
const NG_SUBSCRIBER_PATTERN = /^[789][01]\d{8}$/;
const ALLOWED_PHONE_CHARS = /^[+\d\s\-().]+$/;
const EMAIL_LOCAL_PATTERN = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const EMAIL_DOMAIN_PATTERN =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

/**
 * Parses and normalizes Nigerian phone numbers (`080...`, `+234...`, `234...`,
 * including spaces/hyphens and accidental `+2340...`), returning specific
 * adaptive guidance whenever the input is incomplete or malformed.
 */
export function parseNigerianPhone(
  raw: string | null | undefined,
): ParsedNigerianPhone {
  const input = (raw ?? "").trim();

  if (!input) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Enter your phone number so the courier can reach you",
    };
  }

  if (!ALLOWED_PHONE_CHARS.test(input)) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Remove letters or symbols — use digits only (e.g. 0803 123 4567)",
    };
  }

  // Reject misplaced '+' signs (anything other than a single leading '+').
  if (input.indexOf("+") > 0 || input.indexOf("+", 1) !== -1) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Place '+' only at the beginning (e.g. +234 803 123 4567)",
    };
  }

  const hasLeadingPlus = input.startsWith("+");
  const digits = input.replace(/\D/g, "");

  if (!digits) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Enter your phone number so the courier can reach you",
    };
  }

  // International Nigerian format: +234..., 234..., or 00234...
  const isIntl234 =
    digits.startsWith("234") || digits.startsWith("00234");
  if (isIntl234) {
    const afterCode = digits.startsWith("00234")
      ? digits.slice(5)
      : digits.slice(3);
    // Gracefully strip a redundant leading 0 typed after +234 (e.g. +234 0803...)
    const subscriber =
      afterCode.startsWith("0") && afterCode.length >= 11
        ? afterCode.slice(1)
        : afterCode;

    if (subscriber.length < 10) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error: "Enter all 10 digits after +234 (e.g. +234 803 123 4567)",
      };
    }

    if (subscriber.length > 10) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error:
          "Remove extra digits — enter 10 digits after +234 (e.g. +234 803 123 4567)",
      };
    }

    if (!NG_SUBSCRIBER_PATTERN.test(subscriber)) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error:
          "Use a valid Nigerian mobile prefix after +234 (70, 80, 81, 90, or 91)",
      };
    }

    return {
      valid: true,
      e164: `+234${subscriber}`,
      local: `0${subscriber}`,
      whatsapp: `234${subscriber}`,
      error: null,
    };
  }

  // Foreign international country code (starts with '+' but not '+234')
  if (hasLeadingPlus) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error:
        "Enter a Nigerian phone number starting with 080, 081, 090, 070, or +234",
    };
  }

  // Local 11-digit Nigerian format starting with '0'
  if (digits.startsWith("0")) {
    if (digits.length < 11) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error: "Enter all 11 digits of your phone number (e.g. 0803 123 4567)",
      };
    }

    if (digits.length > 11) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error:
          "Remove extra digits — Nigerian phone numbers are 11 digits (e.g. 0803 123 4567)",
      };
    }

    const subscriber = digits.slice(1);
    if (!NG_SUBSCRIBER_PATTERN.test(subscriber)) {
      return {
        valid: false,
        e164: null,
        local: null,
        whatsapp: null,
        error:
          "Start with a valid Nigerian mobile prefix like 070, 080, 081, 090, or 091",
      };
    }

    return {
      valid: true,
      e164: `+234${subscriber}`,
      local: `0${subscriber}`,
      whatsapp: `234${subscriber}`,
      error: null,
    };
  }

  // 10 digits where shopper omitted the leading 0 (e.g. 8031234567)
  if (digits.length === 10 && NG_SUBSCRIBER_PATTERN.test(digits)) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Add the leading 0 or +234 to your number (e.g. 0803 123 4567)",
    };
  }

  if (digits.length < 11) {
    return {
      valid: false,
      e164: null,
      local: null,
      whatsapp: null,
      error: "Enter all 11 digits of your phone number (e.g. 0803 123 4567)",
    };
  }

  return {
    valid: false,
    e164: null,
    local: null,
    whatsapp: null,
    error:
      "Start your Nigerian phone number with 070, 080, 081, 090, 091, or +234",
  };
}

/**
 * Convenience helper returning the canonical E.164 Nigerian phone string
 * (`+2348031234567`) when valid, or `null` otherwise.
 */
export function normalizeNigerianPhone(
  raw: string | null | undefined,
): string | null {
  return parseNigerianPhone(raw).e164;
}

function validateFullName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Enter your full name for delivery";
  }
  if (trimmed.length < 2) {
    return "Enter at least 2 characters for your name";
  }
  if (trimmed.length > 100) {
    return "Keep your full name under 100 characters";
  }
  if (!/[a-zA-Z\u00C0-\u024F]/.test(trimmed)) {
    return "Enter a valid name using letters";
  }
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length < 2) {
    return "Enter both your first and last name";
  }
  return null;
}

function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  // Email is optional on guest checkout.
  if (!trimmed) return null;

  if (/\s/.test(trimmed)) {
    return "Remove spaces from your email address";
  }

  const atIndex = trimmed.indexOf("@");
  if (atIndex === -1) {
    return "Include an '@' symbol in your email address (e.g. name@example.com)";
  }

  if (trimmed.indexOf("@", atIndex + 1) !== -1) {
    return "Use only one '@' symbol in your email address";
  }

  const localPart = trimmed.slice(0, atIndex);
  const domainPart = trimmed.slice(atIndex + 1);

  if (!localPart || !EMAIL_LOCAL_PATTERN.test(localPart)) {
    return "Enter the part before '@' in your email address (e.g. name@example.com)";
  }

  if (
    !domainPart ||
    domainPart.includes("..") ||
    !EMAIL_DOMAIN_PATTERN.test(domainPart)
  ) {
    return "Enter a complete email domain like gmail.com (e.g. name@example.com)";
  }

  return null;
}

function validateAddress(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Enter your street address for delivery";
  }
  if (trimmed.length < 8) {
    return "Include your house number and street name (at least 8 characters)";
  }
  if (trimmed.length > 250) {
    return "Keep your delivery address under 250 characters";
  }
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return "Include both a street name and area or landmark so the rider can locate you";
  }
  return null;
}

function validateCity(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Enter your city or town (e.g. Ikeja, Lekki, Wuse)";
  }
  if (trimmed.length < 2) {
    return "Enter a full city or town name (at least 2 characters)";
  }
  if (trimmed.length > 80) {
    return "Keep the city name under 80 characters";
  }
  return null;
}

function validateState(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Select or enter your state (e.g. Lagos, Abuja FCT, Rivers)";
  }
  if (trimmed.length < 2) {
    return "Enter a full state name (e.g. Lagos, Rivers)";
  }
  if (trimmed.length > 60) {
    return "Keep the state name under 60 characters";
  }
  return null;
}

function validateDeliveryNote(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 300) {
    return "Keep your delivery note under 300 characters";
  }
  return null;
}

/**
 * Validates a single guest checkout field for on-blur / inline feedback.
 * Returns `null` when valid, or an adaptive error string when invalid.
 */
export function validateField(
  field: CheckoutFormField,
  value: string | null | undefined,
): string | null {
  const safe = typeof value === "string" ? value : "";
  switch (field) {
    case "fullName":
      return validateFullName(safe);
    case "phone":
      return parseNigerianPhone(safe).error;
    case "email":
      return validateEmail(safe);
    case "address":
      return validateAddress(safe);
    case "city":
      return validateCity(safe);
    case "state":
      return validateState(safe);
    case "deliveryNote":
      return validateDeliveryNote(safe);
  }
}

/**
 * Validates all guest checkout fields in canonical visual order and returns
 * field errors, the first invalid field key (for auto-scroll/focus), and
 * cleaned/normalized values ready for order submission.
 */
export function validateCheckoutForm(
  values: Partial<CheckoutFormValues>,
): CheckoutValidationResult {
  const errors: CheckoutFieldErrors = {};
  let firstInvalidField: CheckoutFormField | null = null;

  for (const field of CHECKOUT_FIELD_ORDER) {
    const error = validateField(field, values[field]);
    if (error) {
      errors[field] = error;
      if (firstInvalidField === null) {
        firstInvalidField = field;
      }
    }
  }

  const parsedPhone = parseNigerianPhone(values.phone);

  return {
    valid: firstInvalidField === null,
    errors,
    firstInvalidField,
    normalized: {
      fullName: (values.fullName ?? "").trim().replace(/\s+/g, " "),
      phone: parsedPhone.e164 ?? (values.phone ?? "").trim(),
      email: (values.email ?? "").trim().toLowerCase(),
      address: (values.address ?? "").trim().replace(/\s+/g, " "),
      city: (values.city ?? "").trim().replace(/\s+/g, " "),
      state: (values.state ?? "").trim().replace(/\s+/g, " "),
      deliveryNote: (values.deliveryNote ?? "").trim(),
    },
  };
}
