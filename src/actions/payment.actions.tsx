"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/server-auth";
import {
  createSubaccount,
  deactivateSubaccount,
  listBanks,
  resolveAccountNumber,
  initializeTransaction,
  type PaystackBank,
  type ResolvedAccount,
} from "@/src/lib/paystack/paystack";

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

/** Platform commission (%) routed to the main account on each sale. */
function getPlatformCommission() {
  const raw = Number(process.env.PLATFORM_COMMISSION_PERCENT ?? 5);
  return Number.isFinite(raw) && raw >= 0 ? Math.min(raw, 100) : 5;
}

function serializeAccount(account: {
  id: string;
  paymentProvider: string;
  subaccountCode: string;
  businessName: string;
  accountNumber: string;
  accountName: string;
  bankCode: string;
  bankName: string;
  email: string | null;
  commissionPercentage: { toString: () => string } | null;
  status: string;
  createdAt: Date;
}) {
  return {
    id: account.id,
    paymentProvider: account.paymentProvider,
    subaccountCode: account.subaccountCode,
    businessName: account.businessName,
    accountNumber: account.accountNumber,
    accountName: account.accountName,
    bankCode: account.bankCode,
    bankName: account.bankName,
    email: account.email,
    commissionPercentage: account.commissionPercentage
      ? Number(account.commissionPercentage)
      : null,
    status: account.status,
    createdAt: account.createdAt.toISOString(),
  };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

// ----------------------------------------------------------------------
// READ: Payment setup status
// ----------------------------------------------------------------------
export async function getPaymentSettingsAction() {
  try {
    const storeId = await getAuthStoreId();
    const account = await prisma.paymentAccount.findUnique({
      where: { storeId },
    });

    return {
      success: true as const,
      commission: getPlatformCommission(),
      account: account ? serializeAccount(account) : null,
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: Banks + account resolution
// ----------------------------------------------------------------------
export async function listBanksAction(): Promise<
  { success: true; banks: PaystackBank[] } | { success: false; error: string }
> {
  try {
    const banks = await listBanks("NGN");
    return { success: true, banks };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function resolveAccountAction(input: {
  bankCode: string;
  accountNumber: string;
}): Promise<
  | { success: true; account: ResolvedAccount }
  | { success: false; error: string }
> {
  try {
    if (!input.bankCode || !input.accountNumber) {
      throw new Error("Select a bank and enter your account number.");
    }
    const account = await resolveAccountNumber(input);
    return { success: true, account };
  } catch (error: unknown) {
    return { success: false, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// CONNECT: Create Paystack subaccount + persist account
// ----------------------------------------------------------------------
export async function connectPaymentAction(input: {
  businessName: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  email?: string;
}) {
  try {
    const storeId = await getAuthStoreId();

    const businessName = input.businessName.trim();
    const accountNumber = input.accountNumber.trim();
    const accountName = input.accountName.trim();

    if (!businessName) throw new Error("Business name is required.");
    if (!input.bankCode || !input.bankName)
      throw new Error("Please select a settlement bank.");
    if (!/^\d{10}$/.test(accountNumber))
      throw new Error("Enter a valid 10-digit account number.");
    if (!accountName) throw new Error("Account name is required.");

    const existing = await prisma.paymentAccount.findUnique({
      where: { storeId },
    });
    if (existing && existing.status === "active") {
      return {
        success: false as const,
        error: "Your store already has an active payment account.",
      };
    }

    const commission = getPlatformCommission();

    const subaccount = await createSubaccount({
      businessName,
      settlementBank: input.bankCode,
      accountNumber,
      percentageCharge: commission,
      primaryContactEmail: input.email || undefined,
    });

    const account = await prisma.paymentAccount.upsert({
      where: { storeId },
      update: {
        subaccountCode: subaccount.subaccount_code,
        businessName,
        accountNumber,
        accountName,
        bankCode: input.bankCode,
        bankName: input.bankName,
        email: input.email || null,
        commissionPercentage: commission,
        status: "active",
      },
      create: {
        storeId,
        subaccountCode: subaccount.subaccount_code,
        businessName,
        accountNumber,
        accountName,
        bankCode: input.bankCode,
        bankName: input.bankName,
        email: input.email || null,
        commissionPercentage: commission,
      },
    });

    revalidatePath("/dashboard/payment");
    return { success: true as const, account: serializeAccount(account) };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// DISCONNECT: Deactivate the subaccount on Paystack
// ----------------------------------------------------------------------
export async function disconnectPaymentAction() {
  try {
    const storeId = await getAuthStoreId();
    const account = await prisma.paymentAccount.findUnique({
      where: { storeId },
    });

    if (!account) {
      throw new Error("No connected payment account found.");
    }

    try {
      await deactivateSubaccount(account.subaccountCode);
    } catch (error: unknown) {
      // A missing/deactivated remote subaccount shouldn't block the UI.
      console.warn("Paystack deactivate warning", errorMessage(error));
    }

    await prisma.paymentAccount.update({
      where: { id: account.id },
      data: { status: "disconnected" },
    });

    revalidatePath("/dashboard/payment");
    return { success: true as const };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: Wallet / transaction history (minimal wallet)
// ----------------------------------------------------------------------
export async function getWalletDataAction() {
  try {
    const storeId = await getAuthStoreId();

    const transactions = await prisma.paymentTransaction.findMany({
      where: { storeId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const totalReceived = transactions
      .filter((t) => t.status === "success")
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const serialized = transactions.map((t) => ({
      id: t.id,
      reference: t.reference,
      status: t.status,
      amount: Number(t.amount),
      currency: t.currency,
      fees: t.fees !== null && t.fees !== undefined ? Number(t.fees) : null,
      createdAt: t.createdAt.toISOString(),
    }));

    return {
      success: true as const,
      wallet: {
        totalReceived: Number(totalReceived.toFixed(2)),
        currency: "NGN",
        transactionCount: serialized.length,
      },
      transactions: serialized,
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// CHECKOUT: Server-side transaction init with subaccount split
// ----------------------------------------------------------------------
export async function initializeCheckoutPaymentAction(input: {
  storeSlug: string;
  email: string;
  amount: number; // in naira (integer currency units × 100 internally)
  metadata?: Record<string, unknown>;
}) {
  try {
    const store = await prisma.store.findUnique({
      where: { slug: input.storeSlug },
      select: {
        id: true,
        contactEmail: true,
        paymentAccount: { select: { id: true, subaccountCode: true } },
      },
    });

    if (!store) throw new Error("Store not found.");

    const amountInKobo = Math.round(input.amount * 100);
    if (!(amountInKobo > 0)) throw new Error("Invalid payment amount.");

    const reference = `SEX${Date.now()}_${Math.floor(
      Math.random() * 1000000,
    )}`;

    // Persist the payment attempt (pending) so the webhook can reconcile it.
    await prisma.paymentTransaction.create({
      data: {
        storeId: store.id,
        reference,
        status: "pending",
        amount: (amountInKobo / 100).toFixed(2),
        accountId: store.paymentAccount?.id ?? null,
      },
    });

    const init = await initializeTransaction({
      email: input.email || store.contactEmail || "customer@example.com",
      amount: amountInKobo,
      reference,
      subaccount: store.paymentAccount?.subaccountCode,
      metadata: input.metadata,
    });

    return {
      success: true as const,
      reference,
      accessCode: init.access_code,
      authorizationUrl: init.authorization_url,
      subaccount: store.paymentAccount?.subaccountCode ?? null,
    };
  } catch (error: unknown) {
    console.error("initializeCheckoutPayment", error);
    return { success: false as const, error: errorMessage(error) };
  }
}