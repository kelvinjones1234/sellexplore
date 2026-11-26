"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/src/lib/prisma";
import { getAuthStoreId } from "@/src/lib/auth";
import { hashSecret, verifySecret } from "@/src/lib/auth/password";
import { errorMessage } from "@/src/lib/error-message";
import { getPlatformCommission } from "@/src/lib/platform";
import {
  createTransferRecipient,
  initiateTransfer,
  listBanks,
  resolveAccountNumber,
} from "@/src/lib/paystack/paystack";

// ----------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------

const PIN_REGEX = /^\d{4,6}$/;

function assertPin(pin: string, label = "PIN") {
  if (!PIN_REGEX.test(pin)) {
    throw new Error(`${label} must be 4–6 digits.`);
  }
}

function round2(value: number) {
  return Number(value.toFixed(2));
}

// ----------------------------------------------------------------------
// Ledger helpers
// ----------------------------------------------------------------------

// The platform commission is split off by Paystack at charge time (subaccount
// split), so the seller only ever receives (amount - commission). Fees are
// borne by the main account by default. Pending withdrawals are reserved so a
// concurrent withdrawal can never spend the same money twice.
function computeLedgerBalance(txns: {
  amount: { toString(): string };
  status: string;
  kind: string;
}[]): number {
  const commission = getPlatformCommission();
  const netMultiplier = 1 - commission / 100;

  let balance = 0;
  for (const t of txns) {
    const amount = Number(t.amount);
    if (t.kind === "withdrawal") {
      // Reservations (pending) and settled withdrawals both reduce the balance.
      if (t.status === "success" || t.status === "pending") {
        balance -= amount;
      }
    } else if (t.status === "success") {
      balance += amount * netMultiplier;
    }
  }
  return round2(balance);
}

async function getLedger(storeId: string) {
  const txns = await prisma.paymentTransaction.findMany({
    where: { storeId },
    select: { amount: true, status: true, kind: true },
  });
  return computeLedgerBalance(txns);
}

async function getOrCreateWallet(storeId: string) {
  return prisma.wallet.upsert({
    where: { storeId },
    update: {},
    create: { storeId },
  });
}

async function verifyPin(storeId: string, pin: string, walletId: string) {
  const wallet = await prisma.wallet.findFirst({
    where: { id: walletId, storeId },
  });
  if (!wallet?.pinHash) throw new Error("Set up a wallet PIN first.");
  if (wallet.disabled) {
    throw new Error(
      "Your wallet is disabled after too many failed attempts. Contact support.",
    );
  }

  const ok = await verifySecret(pin, wallet.pinHash);
  if (!ok) {
    const attempts = wallet.attempts + 1;
    await prisma.wallet.update({
      where: { id: walletId },
      data: {
        attempts,
        disabled: attempts >= 5,
      },
    });
    const left = 5 - attempts;
    throw new Error(
      left > 0
        ? `Incorrect PIN. ${left} attempt${left === 1 ? "" : "s"} remaining.`
        : "Wallet disabled after too many failed attempts. Contact support.",
    );
  }

  await prisma.wallet.update({
    where: { id: walletId },
    data: { attempts: 0 },
  });
  return wallet;
}

// ----------------------------------------------------------------------
// READ: wallet status
// ----------------------------------------------------------------------

export interface WalletStatusResult {
  activated: boolean;
  disabled: boolean;
  bank_name: string | null;
  bank_code: string | null;
  account_number: string | null;
  account_name: string | null;
  balance: number;
  currency: string;
}

export async function getWalletStatusAction(): Promise<
  | { success: true; wallet: WalletStatusResult }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const wallet = await getOrCreateWallet(storeId);
    const balance = await getLedger(storeId);

    return {
      success: true,
      wallet: {
        activated: wallet.activated,
        disabled: wallet.disabled,
        bank_name: wallet.bankName,
        bank_code: wallet.bankCode,
        account_number: wallet.accountNumber,
        account_name: wallet.accountName,
        balance,
        currency: "NGN",
      },
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// SETUP: activate wallet (settlement bank + PIN)
// ----------------------------------------------------------------------

export async function setupWalletAction(input: {
  bank_code: string;
  account_number: string;
  pin: string;
  confirm_pin: string;
}): Promise<{ success: true; message: string } | { success: false; error: string }> {
  try {
    const storeId = await getAuthStoreId();

    const bankCode = input.bank_code.trim();
    const accountNumber = input.account_number.trim();

    if (!bankCode) throw new Error("Select your settlement bank.");
    if (!/^\d{10}$/.test(accountNumber))
      throw new Error("Enter a valid 10-digit account number.");
    assertPin(input.pin);
    if (input.pin !== input.confirm_pin)
      throw new Error("PINs do not match.");

    // Resolve the bank name + account name on the server so the client can
    // never tamper with what's stored against the wallet.
    const [banks, resolved] = await Promise.all([
      listBanks("NGN"),
      resolveAccountNumber({ bankCode, accountNumber }),
    ]);
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    if (!bankName) throw new Error("Select a valid settlement bank.");

    const wallet = await getOrCreateWallet(storeId);
    if (wallet.activated) {
      throw new Error("Your wallet is already set up.");
    }

    const pinHash = await hashSecret(input.pin);

    await prisma.wallet.update({
      where: { id: wallet.id },
      data: {
        activated: true,
        disabled: false,
        bankName,
        bankCode,
        accountNumber,
        accountName: resolved.account_name,
        pinHash,
      },
    });

    revalidatePath("/dashboard/payment/wallet");
    return { success: true, message: "Wallet set up successfully." };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// PIN: validate / change / reset
// ----------------------------------------------------------------------

export async function validatePinAction(input: {
  current_pin: string;
}): Promise<{ success: true; message: string } | { success: false; error: string }> {
  try {
    const storeId = await getAuthStoreId();
    const wallet = await getOrCreateWallet(storeId);
    await verifyPin(storeId, input.current_pin, wallet.id);
    return { success: true, message: "PIN valid." };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

export async function changePinAction(input: {
  old_pin: string;
  new_pin: string;
  confirm_new_pin: string;
}): Promise<{ success: true; message: string } | { success: false; error: string }> {
  try {
    const storeId = await getAuthStoreId();
    const wallet = await getOrCreateWallet(storeId);
    await verifyPin(storeId, input.old_pin, wallet.id);

    assertPin(input.new_pin, "New PIN");
    if (input.new_pin !== input.confirm_new_pin)
      throw new Error("New PINs do not match.");
    if (input.new_pin === input.old_pin)
      throw new Error("New PIN must be different from the current one.");

    await prisma.wallet.update({
      where: { id: wallet.id },
      data: { pinHash: await hashSecret(input.new_pin) },
    });

    return { success: true, message: "PIN changed successfully." };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// UPDATE: settlement account details
// ----------------------------------------------------------------------

export async function updateWalletDetailsAction(input: {
  bank_name?: string;
  bank_code?: string;
  account_number?: string;
  account_name?: string;
}): Promise<{ success: true; message: string } | { success: false; error: string }> {
  try {
    const storeId = await getAuthStoreId();
    const wallet = await getOrCreateWallet(storeId);

    const data: Record<string, string | null> = {};

    const newCode = input.bank_code?.trim();
    const newNumber = input.account_number?.trim();
    const codeChanged =
      newCode !== undefined && newCode !== (wallet.bankCode ?? "");
    const accountChanged =
      newNumber !== undefined && newNumber !== (wallet.accountNumber ?? "");

    if (input.bank_code !== undefined) {
      if (!newCode) throw new Error("Select your settlement bank.");
      data.bankCode = newCode;
    }
    if (input.account_number !== undefined) {
      if (!/^\d{10}$/.test(newNumber ?? ""))
        throw new Error("Enter a valid 10-digit account number.");
      data.accountNumber = newNumber ?? "";
    }

    if (codeChanged || accountChanged) {
      // Never trust client-supplied names — re-resolve the account on the
      // server and refresh the cached Paystack recipient for the new account.
      const [banks, resolved] = await Promise.all([
        listBanks("NGN"),
        resolveAccountNumber({
          bankCode: newCode ?? wallet.bankCode ?? "",
          accountNumber: newNumber ?? wallet.accountNumber ?? "",
        }),
      ]);
      const bankName = banks.find((b) => b.code === newCode)?.name ?? "";
      if (!bankName) throw new Error("Select a valid settlement bank.");

      data.bankName = bankName;
      data.bankCode = newCode ?? wallet.bankCode ?? "";
      data.accountNumber = newNumber ?? wallet.accountNumber ?? "";
      data.accountName = resolved.account_name;
      data.recipientCode = null; // old recipient is bound to the old account
    } else {
      if (input.bank_name !== undefined) data.bankName = input.bank_name.trim();
      if (input.account_name !== undefined)
        data.accountName = input.account_name.trim();
    }

    await prisma.wallet.update({ where: { id: wallet.id }, data });
    revalidatePath("/dashboard/payment/wallet");
    return { success: true, message: "Wallet details updated." };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// WITHDRAW
// ----------------------------------------------------------------------

export async function withdrawAction(input: {
  amount: number;
  pin: string;
}): Promise<
  | { success: true; message: string; transaction_id: string }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();
    const wallet = await getOrCreateWallet(storeId);

    if (!wallet.activated) throw new Error("Set up your wallet first.");
    await verifyPin(storeId, input.pin, wallet.id);

    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0)
      throw new Error("Enter a valid withdrawal amount.");
    if (!wallet.bankCode || !wallet.accountNumber || !wallet.accountName)
      throw new Error("Complete your settlement bank details first.");

    const reference = `SEXTX${Date.now()}_${Math.floor(
      Math.random() * 1000000,
    )}`;
    const amountInKobo = Math.round(amount * 100);

    // Check the balance and create the reservation in a single serializable
    // transaction so two concurrent withdrawals cannot both pass the balance
    // check and over-withdraw.
    const txn = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.paymentTransaction.findMany({
          where: { storeId },
          select: { amount: true, status: true, kind: true },
        });
        const balance = computeLedgerBalance(rows);

        if (amount > balance) {
          throw new Error(
            `Insufficient balance. Available: ₦${balance.toLocaleString(undefined, {
              minimumFractionDigits: 2,
            })}`,
          );
        }

        return tx.paymentTransaction.create({
          data: {
            storeId,
            reference,
            status: "pending",
            kind: "withdrawal",
            recipient: wallet.accountName,
            amount: amount.toFixed(2),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    // Paystack transfer recipient is created once, then reused.
    let recipientCode = wallet.recipientCode;
    if (!recipientCode) {
      const recipient = await createTransferRecipient({
        name: wallet.accountName,
        bankCode: wallet.bankCode,
        accountNumber: wallet.accountNumber,
      });
      recipientCode = recipient.recipient_code;
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { recipientCode },
      });
    }

    try {
      await initiateTransfer({
        amount: amountInKobo,
        recipientCode,
        reason: "Wallet withdrawal",
        reference,
      });
    } catch (error: unknown) {
      // Live payout failed — surface it, keep the ledger accurate.
      await prisma.paymentTransaction.update({
        where: { id: txn.id },
        data: { status: "failed" },
      });
      throw error;
    }

    revalidatePath("/dashboard/payment/wallet");
    return {
      success: true,
      message: "Withdrawal initiated. Funds arrive in 1–2 minutes.",
      transaction_id: txn.id,
    };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}

// ----------------------------------------------------------------------
// READ: transaction history
// ----------------------------------------------------------------------

export interface WalletTransaction {
  id: string;
  type: "received" | "withdrawal";
  amount: number;
  currency: string;
  status: "completed" | "pending" | "failed";
  timestamp: string;
  recipient: string | null;
  category: string | null;
  paystack_reference: string | null;
  description: string;
}

export async function getTransactionsAction(input?: {
  status?: string;
  start_date?: string;
  end_date?: string;
}): Promise<
  | { success: true; transactions: WalletTransaction[] }
  | { success: false; error: string }
> {
  try {
    const storeId = await getAuthStoreId();

    const where: {
      storeId: string;
      status?: string;
      createdAt?: { gte?: Date; lte?: Date };
    } = { storeId };

    if (input?.status) where.status = input.status;
    if (input?.start_date || input?.end_date) {
      where.createdAt = {};
      if (input.start_date) where.createdAt.gte = new Date(input.start_date);
      if (input.end_date) where.createdAt.lte = new Date(input.end_date);
    }

    const rows = await prisma.paymentTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const transactions: WalletTransaction[] = rows.map((t) => {
      const isWithdrawal = t.kind === "withdrawal";
      return {
        id: t.id,
        type: isWithdrawal ? "withdrawal" : "received",
        amount: Number(t.amount),
        currency: t.currency,
        status:
          t.status === "success"
            ? "completed"
            : t.status === "failed"
              ? "failed"
              : "pending",
        timestamp: t.createdAt.toISOString(),
        recipient: t.recipient,
        category: null,
        paystack_reference: t.reference,
        description: isWithdrawal
          ? `Withdrawal${t.recipient ? ` to ${t.recipient}` : ""}`
          : "Payment received",
      };
    });

    return { success: true, transactions };
  } catch (error: unknown) {
    return { success: false as const, error: errorMessage(error) };
  }
}
