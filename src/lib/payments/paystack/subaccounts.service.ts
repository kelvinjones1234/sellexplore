// src/lib/payments/paystack/subaccounts.service.ts
//
// Paystack Vendor Subaccounts Engine:
//   - 24h cached Nigerian bank list (`GET /bank?country=nigeria`)
//   - 10-digit NUBAN account resolution (`GET /bank/resolve`)
//   - Subaccount creation (`POST /subaccount`) & update (`PUT /subaccount/{code}`)
//   - Duplicate bank account collision protection
//   - Live verification status sync (`GET /subaccount/{code}`)
//
// Zero top-level Next.js imports for clean Node `--experimental-strip-types` tests.

import { getPaystackPlatformPercentageCharge } from "../config";
import {
  PaystackApiError,
  type PaystackBank,
  type PaystackCreateSubaccountInput,
  type PaystackResolvedAccount,
  type PaystackSubaccount,
  type PaystackUpdateSubaccountInput,
} from "./client";

export const NIGERIAN_BANKS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const NUBAN_RE = /^\d{10}$/;

export type PaystackSubaccountErrorCode =
  | "STORE_NOT_FOUND"
  | "INVALID_BANK_CODE"
  | "INVALID_BANK_NAME"
  | "INVALID_ACCOUNT_NUMBER"
  | "ACCOUNT_NOT_FOUND"
  | "RATE_LIMITED"
  | "DUPLICATE_BANK_ACCOUNT"
  | "SUBACCOUNT_NOT_FOUND"
  | "PAYSTACK_UNAVAILABLE"
  | "PAYSTACK_API_ERROR";

export class PaystackSubaccountServiceError extends Error {
  readonly code: PaystackSubaccountErrorCode;

  constructor(message: string, code: PaystackSubaccountErrorCode) {
    super(message);
    this.name = "PaystackSubaccountServiceError";
    this.code = code;
  }
}

export interface PaystackBankOption {
  code: string;
  name: string;
  slug: string;
}

export interface ResolveVendorBankAccountInput {
  bankCode: string;
  accountNumber: string;
}

export interface ResolveVendorBankAccountResult {
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

export interface UpsertVendorSubaccountInput {
  storeId: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
}

export interface VendorPaystackSubaccountDTO {
  id: string;
  storeId: string;
  subaccountCode: string;
  businessName: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  percentageCharge: number;
  isActive: boolean;
  isVerified: boolean;
  lastSyncedAt: string | null;
}

export interface UpsertVendorSubaccountResult {
  mode: "created" | "updated";
  subaccount: VendorPaystackSubaccountDTO;
}

export interface StorePaystackSubaccountRecord {
  id: string;
  storeId: string;
  subaccountCode: string;
  businessName: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  percentageCharge: number | string | { toString(): string };
  isActive: boolean;
  isVerified: boolean;
  lastSyncedAt: Date | null;
}

export interface SubaccountStoreRecord {
  id: string;
  store_name: string;
  slug: string;
  contactEmail: string | null;
  phone: string | null;
  owner: {
    name: string;
    email: string;
    phone: string | null;
  };
  paystackSubaccount: StorePaystackSubaccountRecord | null;
}

export interface PaystackSubaccountsDbClient {
  store: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<SubaccountStoreRecord | null>;
  };
  storePaystackSubaccount: {
    findUnique(args: {
      where: { storeId: string };
    }): Promise<StorePaystackSubaccountRecord | null>;
    findFirst(args: {
      where: {
        bankCode: string;
        accountNumber: string;
        storeId?: { not: string };
      };
    }): Promise<StorePaystackSubaccountRecord | null>;
    create(args: {
      data: Record<string, unknown>;
    }): Promise<StorePaystackSubaccountRecord>;
    update(args: {
      where: { storeId: string };
      data: Record<string, unknown>;
    }): Promise<StorePaystackSubaccountRecord>;
  };
}

export interface PaystackSubaccountsDeps {
  db?: PaystackSubaccountsDbClient;
  env?: Record<string, string | undefined>;
  now?: () => Date;
  listBanks?: () => Promise<PaystackBank[]>;
  resolveAccount?: (input: {
    accountNumber: string;
    bankCode: string;
  }) => Promise<PaystackResolvedAccount>;
  createSubaccount?: (
    input: PaystackCreateSubaccountInput,
  ) => Promise<PaystackSubaccount>;
  updateSubaccount?: (
    subaccountCode: string,
    input: PaystackUpdateSubaccountInput,
  ) => Promise<PaystackSubaccount>;
  fetchSubaccount?: (subaccountCode: string) => Promise<PaystackSubaccount>;
  invalidateStoreCache?: (
    storeId: string,
    slug: string,
    source: "action" | "route",
  ) => Promise<void> | void;
}

interface CachedBanksEntry {
  banks: PaystackBankOption[];
  expiresAt: number;
}

const globalForBanks = globalThis as typeof globalThis & {
  __sellexplorePaystackBanksCache?: CachedBanksEntry;
};

export function resetNigerianBanksCacheForTests(): void {
  globalForBanks.__sellexplorePaystackBanksCache = undefined;
}

async function getDefaultDb(): Promise<PaystackSubaccountsDbClient> {
  const { prisma } = await import("@/src/lib/prisma");
  return prisma as unknown as PaystackSubaccountsDbClient;
}

async function defaultInvalidateStoreCache(
  storeId: string,
  slug: string,
  source: "action" | "route",
): Promise<void> {
  const { invalidateStoreShell } = await import("@/src/lib/cache/invalidate");
  invalidateStoreShell(storeId, slug, { source });
}

function toSubaccountDto(
  row: StorePaystackSubaccountRecord,
): VendorPaystackSubaccountDTO {
  return {
    id: row.id,
    storeId: row.storeId,
    subaccountCode: row.subaccountCode,
    businessName: row.businessName,
    bankCode: row.bankCode,
    bankName: row.bankName,
    accountNumber: row.accountNumber,
    accountName: row.accountName,
    percentageCharge: Number(row.percentageCharge),
    isActive: row.isActive,
    isVerified: row.isVerified,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
  };
}

function mapPaystackError(
  err: unknown,
  context: "banks" | "resolve" | "subaccount",
): PaystackSubaccountServiceError {
  if (err instanceof PaystackSubaccountServiceError) return err;

  if (err instanceof PaystackApiError) {
    const msg = err.message || "";
    const lower = msg.toLowerCase();

    if (err.status === 429) {
      return new PaystackSubaccountServiceError(
        "Bank verification is temporarily busy. Please wait a moment and try again.",
        "RATE_LIMITED",
      );
    }

    if (err.isTimeout || err.isNetworkError || err.status >= 500) {
      return new PaystackSubaccountServiceError(
        "Could not reach Paystack right now. Please try again in a moment.",
        "PAYSTACK_UNAVAILABLE",
      );
    }

    if (
      context === "subaccount" &&
      (lower.includes("duplicate") ||
        lower.includes("already exists") ||
        lower.includes("already registered"))
    ) {
      return new PaystackSubaccountServiceError(
        "This bank account is already linked to another payout subaccount. Please use a different bank account.",
        "DUPLICATE_BANK_ACCOUNT",
      );
    }

    if (
      context === "resolve" &&
      (err.status === 400 || err.status === 404 || err.status === 422)
    ) {
      return new PaystackSubaccountServiceError(
        "Could not verify this account number with the selected bank. Check the 10-digit account number and bank and try again.",
        "ACCOUNT_NOT_FOUND",
      );
    }

    return new PaystackSubaccountServiceError(
      msg || "Paystack rejected the payout configuration request.",
      "PAYSTACK_API_ERROR",
    );
  }

  return new PaystackSubaccountServiceError(
    err instanceof Error
      ? err.message
      : "Unexpected Paystack payout configuration error.",
    "PAYSTACK_API_ERROR",
  );
}

export async function listCachedNigerianBanks(
  deps?: PaystackSubaccountsDeps,
): Promise<PaystackBankOption[]> {
  const nowMs = (deps?.now ?? (() => new Date()))().getTime();
  const cached = globalForBanks.__sellexplorePaystackBanksCache;
  if (cached && cached.expiresAt > nowMs) {
    return cached.banks;
  }

  const listBanks =
    deps?.listBanks ??
    (async () => {
      const { listNigerianBanks } = await import("./client");
      return listNigerianBanks({ activeOnly: true });
    });

  let rawBanks: PaystackBank[];
  try {
    rawBanks = await listBanks();
  } catch (err) {
    throw mapPaystackError(err, "banks");
  }

  const deduped = new Map<string, PaystackBankOption>();
  for (const bank of rawBanks) {
    const code = bank.code?.trim();
    const name = bank.name?.trim();
    if (!code || !name || bank.active === false || bank.is_deleted) continue;
    if (!deduped.has(code)) {
      deduped.set(code, {
        code,
        name,
        slug: bank.slug?.trim() || code.toLowerCase(),
      });
    }
  }

  const banks = [...deduped.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  globalForBanks.__sellexplorePaystackBanksCache = {
    banks,
    expiresAt: nowMs + NIGERIAN_BANKS_CACHE_TTL_MS,
  };

  return banks;
}

export async function resolveVendorBankAccount(
  input: ResolveVendorBankAccountInput,
  deps?: PaystackSubaccountsDeps,
): Promise<ResolveVendorBankAccountResult> {
  const bankCode = (input.bankCode ?? "").trim();
  const accountNumber = (input.accountNumber ?? "").trim();

  if (!bankCode || bankCode.length > 32) {
    throw new PaystackSubaccountServiceError(
      "Please select a valid Nigerian bank.",
      "INVALID_BANK_CODE",
    );
  }

  if (!NUBAN_RE.test(accountNumber)) {
    throw new PaystackSubaccountServiceError(
      "Account number must be a valid 10-digit NUBAN.",
      "INVALID_ACCOUNT_NUMBER",
    );
  }

  const resolveAccount =
    deps?.resolveAccount ??
    (async (payload) => {
      const { resolveBankAccount } = await import("./client");
      return resolveBankAccount(payload);
    });

  try {
    const resolved = await resolveAccount({ accountNumber, bankCode });
    const accountName = resolved.account_name?.trim();
    if (!accountName) {
      throw new PaystackSubaccountServiceError(
        "Bank account name could not be confirmed for this account number.",
        "ACCOUNT_NOT_FOUND",
      );
    }

    return {
      bankCode,
      accountNumber: resolved.account_number?.trim() || accountNumber,
      accountName,
    };
  } catch (err) {
    throw mapPaystackError(err, "resolve");
  }
}

export async function upsertVendorPaystackSubaccount(
  input: UpsertVendorSubaccountInput,
  deps?: PaystackSubaccountsDeps,
): Promise<UpsertVendorSubaccountResult> {
  const bankCode = (input.bankCode ?? "").trim();
  const bankName = (input.bankName ?? "").trim();
  const accountNumber = (input.accountNumber ?? "").trim();

  if (!bankName || bankName.length < 2) {
    throw new PaystackSubaccountServiceError(
      "Bank name is required.",
      "INVALID_BANK_NAME",
    );
  }

  // Always verify the 10-digit NUBAN server-side first.
  const resolved = await resolveVendorBankAccount(
    { bankCode, accountNumber },
    deps,
  );

  const db = deps?.db ?? (await getDefaultDb());
  const now = (deps?.now ?? (() => new Date()))();

  const store = await db.store.findUnique({
    where: { id: input.storeId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      phone: true,
      owner: { select: { name: true, email: true, phone: true } },
      paystackSubaccount: true,
    },
  });

  if (!store) {
    throw new PaystackSubaccountServiceError(
      "Store not found.",
      "STORE_NOT_FOUND",
    );
  }

  const collision = await db.storePaystackSubaccount.findFirst({
    where: {
      bankCode: resolved.bankCode,
      accountNumber: resolved.accountNumber,
      storeId: { not: store.id },
    },
  });

  if (collision) {
    throw new PaystackSubaccountServiceError(
      "This bank account is already connected to another SellExplore store. Please use your own store's payout bank account.",
      "DUPLICATE_BANK_ACCOUNT",
    );
  }

  const percentageCharge = getPaystackPlatformPercentageCharge(deps?.env);
  const existing = store.paystackSubaccount;
  const businessName = store.store_name.trim() || "SellExplore Store";
  const contactEmail = store.contactEmail?.trim() || store.owner.email?.trim();
  const contactPhone = store.phone?.trim() || store.owner.phone?.trim();
  const contactName = store.owner.name?.trim();

  let subaccountRes: PaystackSubaccount;
  let mode: "created" | "updated";

  if (!existing) {
    mode = "created";
    const createSub =
      deps?.createSubaccount ??
      (async (payload) => {
        const { createSubaccount } = await import("./client");
        return createSubaccount(payload);
      });

    try {
      subaccountRes = await createSub({
        businessName,
        settlementBank: resolved.bankCode,
        accountNumber: resolved.accountNumber,
        percentageCharge,
        ...(contactEmail ? { primaryContactEmail: contactEmail } : {}),
        ...(contactName ? { primaryContactName: contactName } : {}),
        ...(contactPhone ? { primaryContactPhone: contactPhone } : {}),
        metadata: { storeId: store.id },
      });
    } catch (err) {
      throw mapPaystackError(err, "subaccount");
    }

    const created = await db.storePaystackSubaccount.create({
      data: {
        storeId: store.id,
        subaccountCode: subaccountRes.subaccount_code,
        businessName: subaccountRes.business_name || businessName,
        bankCode: resolved.bankCode,
        bankName,
        accountNumber: resolved.accountNumber,
        accountName: resolved.accountName,
        percentageCharge: (
          subaccountRes.percentage_charge ?? percentageCharge
        ).toFixed(2),
        isActive: subaccountRes.active ?? true,
        isVerified: Boolean(subaccountRes.is_verified),
        lastSyncedAt: now,
      },
    });

    const invalidate =
      deps?.invalidateStoreCache ?? defaultInvalidateStoreCache;
    await invalidate(store.id, store.slug, "action");

    return {
      mode,
      subaccount: toSubaccountDto(created),
    };
  }

  mode = "updated";
  const updateSub =
    deps?.updateSubaccount ??
    (async (code, payload) => {
      const { updateSubaccount } = await import("./client");
      return updateSubaccount(code, payload);
    });

  try {
    subaccountRes = await updateSub(existing.subaccountCode, {
      businessName,
      settlementBank: resolved.bankCode,
      accountNumber: resolved.accountNumber,
      percentageCharge,
      ...(contactEmail ? { primaryContactEmail: contactEmail } : {}),
      ...(contactName ? { primaryContactName: contactName } : {}),
      ...(contactPhone ? { primaryContactPhone: contactPhone } : {}),
      metadata: { storeId: store.id },
    });
  } catch (err) {
    throw mapPaystackError(err, "subaccount");
  }

  const updated = await db.storePaystackSubaccount.update({
    where: { storeId: store.id },
    data: {
      businessName: subaccountRes.business_name || businessName,
      bankCode: resolved.bankCode,
      bankName,
      accountNumber: resolved.accountNumber,
      accountName: resolved.accountName,
      percentageCharge: (
        subaccountRes.percentage_charge ?? percentageCharge
      ).toFixed(2),
      isActive: subaccountRes.active ?? existing.isActive,
      // Reset verification directly from Paystack response because bank edits
      // require re-verification on the Paystack Dashboard.
      isVerified: Boolean(subaccountRes.is_verified),
      lastSyncedAt: now,
    },
  });

  const invalidate = deps?.invalidateStoreCache ?? defaultInvalidateStoreCache;
  await invalidate(store.id, store.slug, "action");

  return {
    mode,
    subaccount: toSubaccountDto(updated),
  };
}

export async function syncSubaccountVerificationStatus(
  storeId: string,
  deps?: PaystackSubaccountsDeps,
): Promise<VendorPaystackSubaccountDTO> {
  const db = deps?.db ?? (await getDefaultDb());
  const now = (deps?.now ?? (() => new Date()))();

  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      id: true,
      store_name: true,
      slug: true,
      contactEmail: true,
      phone: true,
      owner: { select: { name: true, email: true, phone: true } },
      paystackSubaccount: true,
    },
  });

  if (!store) {
    throw new PaystackSubaccountServiceError(
      "Store not found.",
      "STORE_NOT_FOUND",
    );
  }
  if (!store.paystackSubaccount) {
    throw new PaystackSubaccountServiceError(
      "No Paystack subaccount is configured for this store.",
      "SUBACCOUNT_NOT_FOUND",
    );
  }

  const fetchSub =
    deps?.fetchSubaccount ??
    (async (code) => {
      const { fetchSubaccount } = await import("./client");
      return fetchSubaccount(code);
    });

  let remote: PaystackSubaccount;
  try {
    remote = await fetchSub(store.paystackSubaccount.subaccountCode);
  } catch (err) {
    throw mapPaystackError(err, "subaccount");
  }

  const updated = await db.storePaystackSubaccount.update({
    where: { storeId: store.id },
    data: {
      isVerified: Boolean(remote.is_verified),
      isActive: remote.active ?? store.paystackSubaccount.isActive,
      ...(typeof remote.percentage_charge === "number"
        ? { percentageCharge: remote.percentage_charge.toFixed(2) }
        : {}),
      lastSyncedAt: now,
    },
  });

  const invalidate = deps?.invalidateStoreCache ?? defaultInvalidateStoreCache;
  await invalidate(store.id, store.slug, "action");

  return toSubaccountDto(updated);
}

export async function getVendorPaystackSubaccount(
  storeId: string,
  deps?: PaystackSubaccountsDeps,
): Promise<VendorPaystackSubaccountDTO | null> {
  const db = deps?.db ?? (await getDefaultDb());
  const row = await db.storePaystackSubaccount.findUnique({
    where: { storeId },
  });
  return row ? toSubaccountDto(row) : null;
}
