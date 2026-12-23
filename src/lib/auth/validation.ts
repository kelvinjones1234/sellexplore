// Pure-JS auth input validation & normalization (safe for client, Edge, and server).

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "./constants";

export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 120;

const utf8Encoder = new TextEncoder();

export function normalizeEmail(email: unknown): string {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return (
    typeof email === "string" &&
    email.length > 0 &&
    email.length <= MAX_EMAIL_LENGTH &&
    EMAIL_REGEX.test(email)
  );
}

export function validatePassword(
  password: unknown,
): { valid: true } | { valid: false; error: string } {
  const value = typeof password === "string" ? password : "";
  if (value.length < PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
    };
  }
  if (value.trim().length === 0) {
    return {
      valid: false,
      error: "Password cannot be blank.",
    };
  }
  if (utf8Encoder.encode(value).length > PASSWORD_MAX_LENGTH) {
    return {
      valid: false,
      error: `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true };
}

function normalizeNamePart(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ");
}

export function validateFullName(
  name: unknown,
): { valid: true; value: string } | { valid: false; error: string } {
  const normalized = normalizeNamePart(name);
  if (normalized.length < MIN_NAME_LENGTH) {
    return { valid: false, error: "Enter your full name." };
  }
  if (normalized.length > MAX_NAME_LENGTH) {
    return {
      valid: false,
      error: `Full name must be ${MAX_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, value: normalized };
}

export function splitFullName(fullName: string | null | undefined): {
  firstName: string;
  lastName: string;
} {
  const normalized = normalizeNamePart(fullName);
  if (!normalized) {
    return { firstName: "", lastName: "" };
  }
  const [firstName, ...rest] = normalized.split(" ");
  return {
    firstName,
    lastName: rest.join(" "),
  };
}

export function resolveUserNames(user: {
  name?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}): { firstName: string; lastName: string } {
  const firstName = normalizeNamePart(user.firstName);
  const lastName = normalizeNamePart(user.lastName);
  if (firstName || lastName) {
    return { firstName, lastName };
  }
  return splitFullName(user.name);
}

export function combineFullName(
  fallbackFullName: string,
  firstName?: string | null,
  lastName?: string | null,
): string {
  const combined = [normalizeNamePart(firstName), normalizeNamePart(lastName)]
    .filter(Boolean)
    .join(" ");
  return combined || normalizeNamePart(fallbackFullName);
}
