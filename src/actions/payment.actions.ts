"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/auth";
import { errorMessage } from "@/src/lib/error-message";
import { getApexUrl } from "@/src/lib/site";
import {
  createAccountOnboardingLink,
  createConnectedAccount,
  createPayout,
  createPayoutDestination,
  deriveBachsAccountState,
  getAccountBalances,
  getConnectedAccount,
  isBachsConfigured,
  listNigerianBanks,
  listPayoutDestinations,
  listPayouts,
} from "@/src/lib/bachs/client";
import {
  decimalToMinorUnits,
  normalizeDecimalAmount,
} from "@/src/lib/bachs/money";
import type {
  BachsBank,
  BachsCapabilitiesMap,
  BachsOnboardingStatus,
  BachsPayoutDestination,
} from "@/src/lib/bachs/bachs.types";

export interface PayoutHistoryItem {
  id: string;
  bachsPayoutId: string;
  amount: string;
  currency: string;
  status: string;
  destinationId: string | null;
  destinationLabel: string | null;
  reference: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface PayoutsDashboardData {
  configured: boolean;
  storeName: string;
  bachsAccountId: string | null;
  onboardingStatus: BachsOnboardingStatus;
  capabilities: BachsCapabilitiesMap;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  balance: {
    currency: string;
    available: string;
    pending: string;
  };
  salesRevenue: {
    totalPaidRevenue: string;
    paidOrderCount: number;
    currency: string;
  };
  destinations: BachsPayoutDestination[];
  payouts: PayoutHistoryItem[];
  liveSyncError: string | null;
}

function parseCapabilities(raw: unknown): BachsCapabilitiesMap {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as BachsCapabilitiesMap;
  }
  return {};
}

function normalizePayoutStatus(raw: string | undefined): string {
  const s = (raw ?? "").toLowerCase();
  if (s === "succeeded" || s === "paid") return "paid";
  if (s === "failed") return "failed";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "processing") return "processing";
  return "pending";
}

// ----------------------------------------------------------------------
// READ: Payouts & Earnings Dashboard (Read-only Bachs balance + history)
// ----------------------------------------------------------------------
export async function getPayoutsDashboardAction(): Promise<
  | { success: true; data: PayoutsDashboardData }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();

    const [store, paidOrdersAgg, payoutLogs] = await Promise.all([
      prisma.store.findUnique({
        where: { id: storeId },
        select: {
          id: true,
          store_name: true,
          bachsAccountId: true,
          bachsOnboardingStatus: true,
          bachsCapabilities: true,
          bachsChargesEnabled: true,
          bachsPayoutsEnabled: true,
        },
      }),
      prisma.order.aggregate({
        where: { storeId, paymentStatus: "paid" },
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.payoutLog.findMany({
        where: { storeId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    if (!store) throw new Error("Store not found.");

    const salesRevenue = {
      totalPaidRevenue: normalizeDecimalAmount(
        paidOrdersAgg._sum.total?.toString() ?? "0.00",
      ),
      paidOrderCount: paidOrdersAgg._count._all,
      currency: "NGN",
    };

    const configured = isBachsConfigured();
    const capabilities = parseCapabilities(store.bachsCapabilities);
    const onboardingStatus =
      (store.bachsOnboardingStatus as BachsOnboardingStatus) || "not_started";

    let balance = { currency: "NGN", available: "0.00", pending: "0.00" };
    let destinations: BachsPayoutDestination[] = [];
    const logById = new Map<string, PayoutHistoryItem>(
      payoutLogs.map((l) => [
        l.bachsPayoutId,
        {
          id: l.id,
          bachsPayoutId: l.bachsPayoutId,
          amount: l.amount.toFixed(2),
          currency: l.currency,
          status: l.status,
          destinationId: l.destinationId,
          destinationLabel: l.destinationLabel,
          reference: l.reference,
          failureReason: l.failureReason,
          createdAt: l.createdAt.toISOString(),
        },
      ]),
    );
    let liveSyncError: string | null = null;

    if (store.bachsAccountId && configured) {
      const [balRes, destRes, payoutsRes] = await Promise.allSettled([
        getAccountBalances(store.bachsAccountId),
        listPayoutDestinations(store.bachsAccountId),
        listPayouts(store.bachsAccountId),
      ]);

      if (balRes.status === "fulfilled") {
        balance = {
          currency: balRes.value.currency,
          available: balRes.value.available,
          pending: balRes.value.pending,
        };
      } else {
        liveSyncError = errorMessage(balRes.reason, "Could not sync live Bachs balance.");
      }

      if (destRes.status === "fulfilled") {
        destinations = destRes.value;
      } else if (!liveSyncError) {
        liveSyncError = errorMessage(destRes.reason, "Could not load linked bank accounts.");
      }

      if (payoutsRes.status === "fulfilled") {
        for (const p of payoutsRes.value) {
          if (!p?.id) continue;
          const destObj =
            p.destination && typeof p.destination === "object"
              ? p.destination
              : null;
          const destId =
            typeof p.destination === "string"
              ? p.destination
              : destObj?.id ?? null;
          const matchedDest = destId
            ? destinations.find((d) => d.id === destId)
            : undefined;
          const destLabel =
            destObj?.bank_name ||
            destObj?.name ||
            (matchedDest
              ? [matchedDest.bank_name || matchedDest.name, matchedDest.account_number]
                  .filter(Boolean)
                  .join(" · ")
              : null);

          logById.set(p.id, {
            id: logById.get(p.id)?.id ?? p.id,
            bachsPayoutId: p.id,
            amount: normalizeDecimalAmount(p.amount),
            currency: (p.currency || "NGN").toUpperCase(),
            status: normalizePayoutStatus(p.status),
            destinationId: destId,
            destinationLabel: destLabel || logById.get(p.id)?.destinationLabel || null,
            reference: p.reference ?? logById.get(p.id)?.reference ?? null,
            failureReason: p.failure_reason ?? logById.get(p.id)?.failureReason ?? null,
            createdAt: p.created_at ?? logById.get(p.id)?.createdAt ?? new Date().toISOString(),
          });
        }
      }
    }

    const payouts = Array.from(logById.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return {
      success: true,
      data: {
        configured,
        storeName: store.store_name,
        bachsAccountId: store.bachsAccountId,
        onboardingStatus,
        capabilities,
        chargesEnabled: store.bachsChargesEnabled,
        payoutsEnabled: store.bachsPayoutsEnabled,
        balance,
        salesRevenue,
        destinations,
        payouts,
        liveSyncError,
      },
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// ONBOARDING: Create Bachs Connect Account (NGN enabled) + Hosted Link
// ----------------------------------------------------------------------
export async function startBachsOnboardingAction(): Promise<
  | { success: true; onboardingUrl: string; accountId: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();

    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        slug: true,
        store_name: true,
        contactEmail: true,
        bachsAccountId: true,
        bachsOnboardingStatus: true,
        owner: { select: { email: true } },
      },
    });
    if (!store) throw new Error("Store not found.");

    let accountId = store.bachsAccountId;
    if (!accountId) {
      const email = store.contactEmail || store.owner.email;
      const account = await createConnectedAccount({
        email,
        displayName: store.store_name,
        entityType: "individual",
        metadata: {
          tenant_id: store.id,
          store_slug: store.slug,
        },
      });
      accountId = account.id;
      const derived = deriveBachsAccountState(account);

      await prisma.store.update({
        where: { id: store.id },
        data: {
          bachsAccountId: accountId,
          bachsOnboardingStatus: derived.onboardingStatus,
          bachsCapabilities: derived.capabilities as Prisma.InputJsonValue,
          bachsChargesEnabled: derived.chargesEnabled,
          bachsPayoutsEnabled: derived.payoutsEnabled,
        },
      });
    }

    const baseUrl = getApexUrl();
    const link = await createAccountOnboardingLink({
      accountId,
      returnUrl: `${baseUrl}/dashboard/payment?onboarding=return`,
      refreshUrl: `${baseUrl}/dashboard/payment?onboarding=refresh`,
      type: store.bachsOnboardingStatus === "active" ? "update" : "onboarding",
    });

    revalidatePath("/dashboard/payment");
    revalidatePath("/dashboard/get-started");
    return { success: true, onboardingUrl: link.url, accountId };
  } catch (error: unknown) {
    console.error("startBachsOnboardingAction", error);
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// SYNC: Pull latest account status & capabilities from Bachs
// ----------------------------------------------------------------------
export async function syncBachsAccountStatusAction(): Promise<
  | { success: true; onboardingStatus: BachsOnboardingStatus }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        bachsAccountId: true,
        bachsCapabilities: true,
      },
    });
    if (!store?.bachsAccountId) {
      return { success: false, error: "No connected Bachs account found." };
    }

    const remote = await getConnectedAccount(store.bachsAccountId);
    const derived = deriveBachsAccountState(
      remote,
      parseCapabilities(store.bachsCapabilities),
    );

    await prisma.store.update({
      where: { id: store.id },
      data: {
        bachsCapabilities: derived.capabilities as Prisma.InputJsonValue,
        bachsChargesEnabled: derived.chargesEnabled,
        bachsPayoutsEnabled: derived.payoutsEnabled,
        bachsOnboardingStatus: derived.onboardingStatus,
      },
    });

    revalidatePath("/dashboard/payment");
    revalidatePath("/dashboard/get-started");
    return { success: true, onboardingStatus: derived.onboardingStatus };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// PAYOUT DESTINATIONS & WITHDRAWALS (X-Account-Id, zero local ledger)
// ----------------------------------------------------------------------
export async function listNigerianBanksAction(): Promise<
  { success: true; banks: BachsBank[] } | { success: false; error: string }
> {
  try {
    await getAuthStoreId();
    const banks = await listNigerianBanks();
    return { success: true, banks };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function addPayoutBankAccountAction(input: {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  label?: string;
}): Promise<
  | { success: true; destination: BachsPayoutDestination }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true, store_name: true, bachsAccountId: true },
    });
    if (!store?.bachsAccountId) {
      throw new Error("Set up your Bachs payout account first.");
    }

    const bankCode = input.bankCode.trim();
    const accountNumber = input.accountNumber.trim();
    const accountName = input.accountName.trim();

    if (!bankCode) throw new Error("Select a bank.");
    if (!/^\d{10}$/.test(accountNumber)) {
      throw new Error("Enter a valid 10-digit Nigerian account number.");
    }
    if (!accountName) throw new Error("Account holder name is required.");

    const destination = await createPayoutDestination(store.bachsAccountId, {
      bankCode,
      accountNumber,
      accountName,
      name: input.label?.trim() || store.store_name,
    });

    revalidatePath("/dashboard/payment");
    return { success: true, destination };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function triggerBachsPayoutAction(input: {
  destinationId: string;
  amount: string;
  destinationLabel?: string;
}): Promise<
  | { success: true; payoutId: string; status: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: {
        id: true,
        bachsAccountId: true,
        bachsPayoutsEnabled: true,
      },
    });
    if (!store?.bachsAccountId) {
      throw new Error("Set up your Bachs payout account first.");
    }
    if (!store.bachsPayoutsEnabled) {
      throw new Error(
        "Bank payouts are not enabled on your Bachs account yet. Complete verification first.",
      );
    }

    const destinationId = input.destinationId.trim();
    if (!destinationId) {
      throw new Error("Select a verified bank account.");
    }

    const minor = decimalToMinorUnits(input.amount);
    if (minor <= 0) {
      throw new Error("Enter a valid withdrawal amount greater than zero.");
    }
    const amountDecimal = normalizeDecimalAmount(input.amount);

    const reference = `payout-${store.id.slice(0, 8)}-${Date.now()}`;
    const payout = await createPayout(store.bachsAccountId, {
      destinationId,
      amountDecimal,
      currency: "NGN",
      reference,
      idempotencyKey: reference,
    });

    const normalizedStatus = normalizePayoutStatus(payout.status);
    await prisma.payoutLog.upsert({
      where: { bachsPayoutId: payout.id },
      update: {
        status: normalizedStatus,
        destinationId,
        destinationLabel: input.destinationLabel ?? null,
      },
      create: {
        storeId: store.id,
        bachsPayoutId: payout.id,
        bachsAccountId: store.bachsAccountId,
        destinationId,
        destinationLabel: input.destinationLabel ?? null,
        amount: amountDecimal,
        currency: "NGN",
        status: normalizedStatus,
        reference: payout.reference ?? reference,
      },
    });

    revalidatePath("/dashboard/payment");
    return {
      success: true,
      payoutId: payout.id,
      status: normalizedStatus,
    };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}
