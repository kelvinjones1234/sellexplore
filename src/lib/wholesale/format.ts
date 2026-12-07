// src/lib/wholesale/format.ts
// Client-safe Naira formatting and clone URL state builder.

import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";
import type {
  WholesaleMarkupType,
  WholesaleRoundTo,
} from "./pricing";

/**
 * Deterministically formats an NGN amount (e.g. `12500 -> "₦12,500"`,
 * `12500.5 -> "₦12,500.50"`) without locale drift between SSR and CSR.
 */
export function formatNgn(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  const roundedMinor = Math.round(abs * 100);
  const whole = Math.floor(roundedMinor / 100);
  const kobo = roundedMinor % 100;
  const wholeFormatted = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  if (kobo === 0) {
    return `${sign}₦${wholeFormatted}`;
  }
  return `${sign}₦${wholeFormatted}.${kobo.toString().padStart(2, "0")}`;
}

export interface BuildClonePageUrlState {
  mode?: "all" | "pick";
  productIds?: readonly string[];
  markupType?: WholesaleMarkupType;
  markupValue?: string;
  roundTo?: WholesaleRoundTo;
  code?: string | null;
  autoSyncPrice?: boolean;
}

const MAX_SERIALIZED_PICK_IDS = 50;

/**
 * Builds `/wholesale/[storeSlug]?...` preserving markup rules, selection mode, and
 * optional invite code across login, signup, and store onboarding redirects.
 */
export function buildClonePageUrl(
  storeSlug: string,
  state: BuildClonePageUrlState = {},
): string {
  const basePath = `/wholesale/${encodeURIComponent(storeSlug)}`;
  const params = new URLSearchParams();

  if (state.markupType) {
    params.set("markupType", state.markupType);
  }
  if (state.markupValue !== undefined && state.markupValue.trim() !== "") {
    params.set("markupValue", state.markupValue.trim());
  }
  if (state.roundTo !== undefined && state.roundTo !== 0) {
    params.set("roundTo", String(state.roundTo));
  }
  if (state.mode === "pick") {
    params.set("mode", "pick");
    const ids = (state.productIds ?? [])
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, MAX_SERIALIZED_PICK_IDS);
    if (ids.length > 0) {
      params.set("ids", ids.join(","));
    }
  }
  const trimmedCode = state.code?.trim();
  if (trimmedCode) {
    params.set("code", trimmedCode);
  }
  if (state.autoSyncPrice) {
    params.set("syncPrice", "1");
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

/**
 * Formats an ISO sync timestamp into a compact freshness label
 * (e.g. `"Synced just now"`, `"Synced 4m ago"`, `"Synced 2h ago"`, `"Synced 3d ago"`).
 */
export function formatRelativeSyncTime(
  isoDate: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!isoDate) return "Not synced yet";
  const parsedMs = Date.parse(isoDate);
  if (!Number.isFinite(parsedMs)) return "Not synced yet";

  const diffSeconds = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSeconds < 60) {
    return "Synced just now";
  }
  if (diffSeconds < 3600) {
    return `Synced ${Math.floor(diffSeconds / 60)}m ago`;
  }
  if (diffSeconds < 86400) {
    return `Synced ${Math.floor(diffSeconds / 3600)}h ago`;
  }
  return `Synced ${Math.floor(diffSeconds / 86400)}d ago`;
}

/**
 * Builds a crisp WhatsApp share message inviting resellers in a group/chat to
 * clone the wholesaler's catalog in 60 seconds.
 */
export function buildWholesalerCatalogShareMessage(params: {
  storeName: string;
  cloneUrl: string;
  wholesaleCode?: string | null;
  wholesaleNote?: string | null;
}): string {
  const storeName = params.storeName.trim() || "our store";
  const cloneUrl = params.cloneUrl.trim();
  const code = params.wholesaleCode?.trim() || "";
  const note = params.wholesaleNote?.replace(/\s+/g, " ").trim() || "";

  const lines = [
    `Import ${storeName}'s wholesale catalog to your SellExplore store in 60 seconds:`,
    "Set your own profit markup and keep stock synced automatically.",
    cloneUrl,
  ];

  if (code) {
    lines.push(`Invite code: ${code}`);
  }
  if (note) {
    lines.push(`Note: ${note}`);
  }

  return lines.join("\n");
}

/**
 * Builds a pre-filled WhatsApp URL so unapproved sellers can request
 * Wholesaler access directly from SellExplore support.
 */
export function buildWholesalerRequestWhatsAppUrl(params: {
  storeName: string;
  storeSlug: string;
  supportPhone?: string | null;
}): string {
  const storeName = params.storeName.trim() || "my store";
  const storeSlug = params.storeSlug.trim();
  const message = storeSlug
    ? `Hi SellExplore team, I'd like to request Wholesaler access for my store "${storeName}" (/@${storeSlug}) so resellers can clone my catalog.`
    : `Hi SellExplore team, I'd like to request Wholesaler access for my store "${storeName}" so resellers can clone my catalog.`;

  return buildWhatsAppShareUrl(
    params.supportPhone ?? process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "",
    message,
  );
}
