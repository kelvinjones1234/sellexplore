// src/lib/wholesale/validation.ts
// Dependency-free wholesale clone eligibility guards and wholesaler WhatsApp
// fulfillment link builder (strictly wholesale-only; never leaks retail markup).

import {
  MAX_WHOLESALE_PRICE,
  minorUnitsToNumber,
  parseNonNegativeMinorUnits,
  type NumericPriceInput,
} from "./pricing";

export type WholesaleLinkStatusValue = "ACTIVE" | "PAUSED" | "REVOKED";

export type CloneEligibilityDenialCode =
  | "SELF_CLONE_NOT_ALLOWED"
  | "WHOLESALER_SUSPENDED"
  | "WHOLESALER_INACTIVE"
  | "WHOLESALER_NOT_APPROVED"
  | "WHOLESALE_DISABLED"
  | "INVALID_WHOLESALE_CODE"
  | "LINK_PAUSED"
  | "LINK_REVOKED"
  | "DAISY_CHAIN_NOT_ALLOWED"
  | "PRODUCT_UNLISTED"
  | "PRODUCT_CLONE_DISABLED";

export interface CloneEligibilityStoreInput {
  id: string;
  isApprovedWholesaler: boolean;
  isWholesaleSource: boolean;
  suspendedAt?: Date | string | null;
  maintenanceMode?: boolean;
  isActive?: boolean;
  wholesaleCode?: string | null;
}

export interface CloneEligibilityProductInput {
  id?: string;
  allowResellerClone: boolean;
  sourceProductId?: string | null;
  adminUnlistedAt?: Date | string | null;
}

export interface CloneEligibilityInput {
  wholesalerStore: CloneEligibilityStoreInput;
  resellerStoreId?: string | null;
  providedWholesaleCode?: string | null;
  existingLinkStatus?: WholesaleLinkStatusValue | null;
  product?: CloneEligibilityProductInput | null;
}

export type CloneEligibilityResult =
  | { eligible: true }
  | {
      eligible: false;
      code: CloneEligibilityDenialCode;
      reason: string;
    };

/**
 * Validates whether a reseller store (and optionally a specific source product)
 * is eligible to clone from a wholesaler store.
 */
export function validateCloneEligibility(
  input: CloneEligibilityInput,
): CloneEligibilityResult {
  const {
    wholesalerStore,
    resellerStoreId,
    providedWholesaleCode,
    existingLinkStatus,
    product,
  } = input;

  const trimmedWholesalerId = wholesalerStore.id?.trim() ?? "";
  const trimmedResellerId = resellerStoreId?.trim() ?? "";

  if (
    trimmedWholesalerId.length > 0 &&
    trimmedResellerId.length > 0 &&
    trimmedWholesalerId === trimmedResellerId
  ) {
    return {
      eligible: false,
      code: "SELF_CLONE_NOT_ALLOWED",
      reason: "You cannot import products from your own store.",
    };
  }

  if (wholesalerStore.suspendedAt != null) {
    return {
      eligible: false,
      code: "WHOLESALER_SUSPENDED",
      reason: "This wholesaler store is currently suspended.",
    };
  }

  if (
    wholesalerStore.isActive === false ||
    wholesalerStore.maintenanceMode === true
  ) {
    return {
      eligible: false,
      code: "WHOLESALER_INACTIVE",
      reason: "This wholesaler store is currently inactive.",
    };
  }

  if (wholesalerStore.isApprovedWholesaler !== true) {
    return {
      eligible: false,
      code: "WHOLESALER_NOT_APPROVED",
      reason: "This store is not an approved wholesaler on SellExplore.",
    };
  }

  if (!wholesalerStore.isWholesaleSource) {
    return {
      eligible: false,
      code: "WHOLESALE_DISABLED",
      reason: "This store is not enabled as a wholesale source.",
    };
  }

  const expectedCode = wholesalerStore.wholesaleCode?.trim() ?? "";
  if (expectedCode.length > 0) {
    const providedCode = providedWholesaleCode?.trim() ?? "";
    if (
      providedCode.length === 0 ||
      providedCode.toUpperCase() !== expectedCode.toUpperCase()
    ) {
      return {
        eligible: false,
        code: "INVALID_WHOLESALE_CODE",
        reason: "A valid wholesale invite code is required for this catalog.",
      };
    }
  }

  if (existingLinkStatus === "REVOKED") {
    return {
      eligible: false,
      code: "LINK_REVOKED",
      reason: "Your reseller access to this wholesaler has been revoked.",
    };
  }

  if (existingLinkStatus === "PAUSED") {
    return {
      eligible: false,
      code: "LINK_PAUSED",
      reason: "Your reseller link with this wholesaler is currently paused.",
    };
  }

  if (product) {
    if (
      product.sourceProductId != null &&
      String(product.sourceProductId).trim().length > 0
    ) {
      return {
        eligible: false,
        code: "DAISY_CHAIN_NOT_ALLOWED",
        reason: "Imported products cannot be re-imported by another store.",
      };
    }

    if (product.adminUnlistedAt != null) {
      return {
        eligible: false,
        code: "PRODUCT_UNLISTED",
        reason: "Unlisted products cannot be imported.",
      };
    }

    if (!product.allowResellerClone) {
      return {
        eligible: false,
        code: "PRODUCT_CLONE_DISABLED",
        reason: "This product is not open for wholesale import.",
      };
    }
  }

  return { eligible: true };
}

export interface WholesalerOrderWhatsAppItem {
  productTitle: string;
  variant?: string | null;
  quantity: number;
  wholesaleUnitCost: NumericPriceInput;
}

export interface WholesalerOrderWhatsAppMessageInput {
  wholesalerStoreName?: string | null;
  resellerStoreName?: string | null;
  orderReference?: string | null;
  items: readonly WholesalerOrderWhatsAppItem[];
  currency?: string;
}

export interface WholesalerOrderWhatsAppInput
  extends WholesalerOrderWhatsAppMessageInput {
  wholesalerPhone: string;
  defaultCountryCode?: string;
}

const ZERO_BIGINT = BigInt(0);
const HUNDRED_BIGINT = BigInt(100);
const MAX_PRICE_MINOR = BigInt(Math.round(MAX_WHOLESALE_PRICE * 100));

function sanitizeLineText(value: string): string {
  return value.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function formatMinorUnits(minor: bigint, currency: string): string {
  const whole = minor / HUNDRED_BIGINT;
  const frac = minor % HUNDRED_BIGINT;
  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  if (frac === ZERO_BIGINT) {
    return `${currency} ${wholeFormatted}`;
  }
  const fracFormatted = frac.toString().padStart(2, "0");
  return `${currency} ${wholeFormatted}.${fracFormatted}`;
}

/**
 * Normalizes a phone number into digits suitable for `https://wa.me/<digits>`.
 * Converts local leading-zero numbers (e.g. `0803...`) using `defaultCountryCode`
 * (defaults to Nigeria `234`).
 */
export function normalizeWhatsAppPhone(
  phone: string | null | undefined,
  defaultCountryCode = "234",
): string {
  if (typeof phone !== "string") return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `${defaultCountryCode}${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Builds the plain-text WhatsApp fulfillment message sent from a reseller to a
 * wholesaler. Uses strictly wholesale product title, optional variant, quantity,
 * and wholesale unit/line/total cost — never retail price, markup, or profit.
 */
export function buildWholesalerOrderWhatsAppMessage(
  input: WholesalerOrderWhatsAppMessageInput,
): string {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new RangeError(
      "At least one wholesale item is required to build a WhatsApp order message.",
    );
  }

  const currency = sanitizeLineText(input.currency ?? "NGN") || "NGN";
  const wholesalerName = input.wholesalerStoreName
    ? sanitizeLineText(input.wholesalerStoreName)
    : "";
  const resellerName = input.resellerStoreName
    ? sanitizeLineText(input.resellerStoreName)
    : "";
  const orderRef = input.orderReference
    ? sanitizeLineText(input.orderReference)
    : "";

  let grandTotalMinor = ZERO_BIGINT;
  const itemLines: string[] = [];

  for (const rawItem of input.items) {
    // Explicitly project only allowed wholesale fields so any extra retail
    // fields attached at runtime can never leak into the message.
    const productTitle = sanitizeLineText(rawItem.productTitle ?? "");
    if (!productTitle) {
      throw new RangeError("Each wholesale order item must have a productTitle.");
    }

    const quantity = rawItem.quantity;
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new RangeError(
        `Invalid quantity for "${productTitle}": must be a positive integer.`,
      );
    }

    const unitCostMinor = parseNonNegativeMinorUnits(rawItem.wholesaleUnitCost);
    if (unitCostMinor === null || unitCostMinor > MAX_PRICE_MINOR) {
      throw new RangeError(
        `Invalid wholesaleUnitCost for "${productTitle}": must be between 0 and ${minorUnitsToNumber(MAX_PRICE_MINOR)}.`,
      );
    }

    const variant = rawItem.variant ? sanitizeLineText(rawItem.variant) : "";
    const lineTotalMinor = unitCostMinor * BigInt(quantity);
    grandTotalMinor += lineTotalMinor;

    const variantPart = variant ? ` (${variant})` : "";
    const unitLabel = formatMinorUnits(unitCostMinor, currency);
    const lineLabel = formatMinorUnits(lineTotalMinor, currency);

    itemLines.push(
      `- ${quantity}x ${productTitle}${variantPart} - ${unitLabel} each (${lineLabel})`,
    );
  }

  const greeting = wholesalerName ? `Hello ${wholesalerName},` : "Hello,";

  const headerParts = ["Wholesale order request"];
  if (resellerName) {
    headerParts.push(`from ${resellerName}`);
  }
  if (orderRef) {
    headerParts.push(`(#${orderRef})`);
  }

  const lines = [
    greeting,
    `${headerParts.join(" ")}:`,
    "",
    ...itemLines,
    "",
    `Wholesale Total: ${formatMinorUnits(grandTotalMinor, currency)}`,
    "Please confirm stock availability and dispatch details.",
  ];

  return lines.join("\n");
}

/**
 * Builds a clean `https://wa.me/...` URL containing strictly wholesale item
 * details (title, variant, quantity, and wholesale cost).
 */
export function buildWholesalerOrderWhatsAppUrl(
  input: WholesalerOrderWhatsAppInput,
): string {
  const message = buildWholesalerOrderWhatsAppMessage({
    wholesalerStoreName: input.wholesalerStoreName,
    resellerStoreName: input.resellerStoreName,
    orderReference: input.orderReference,
    items: input.items,
    currency: input.currency,
  });

  const normalizedPhone = normalizeWhatsAppPhone(
    input.wholesalerPhone,
    input.defaultCountryCode ?? "234",
  );
  const encoded = encodeURIComponent(message);

  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
