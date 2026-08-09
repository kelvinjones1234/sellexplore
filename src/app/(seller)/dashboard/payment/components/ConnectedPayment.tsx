"use client";

import React, { useState } from "react";
import {
  disconnectPaymentAction,
  getWalletDataAction,
} from "@/src/actions/payment.actions";
import { useToast } from "@/src/context/ToastContext";
import { CreditCardIcon, ExternalLinkIcon } from "@/src/components/icons";
import ConfirmationModal from "@/src/components/ConfirmationModal";

interface AccountView {
  id: string;
  subaccountCode: string;
  businessName: string;
  accountNumber: string;
  accountName: string;
  bankName: string;
  email: string | null;
  commissionPercentage: number | null;
  currency?: string;
  status: string;
}

interface ConnectedPaymentProps {
  account: AccountView;
  onDisconnected: () => void;
}

interface TransactionRow {
  id: string;
  reference: string;
  status: string;
  amount: number;
  currency: string;
  createdAt: string;
}

const ConnectedPayment: React.FC<ConnectedPaymentProps> = ({
  account,
  onDisconnected,
}) => {
  const { showToast } = useToast();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const [transactions, setTransactions] = useState<TransactionRow[] | null>(
    null,
  );
  const [transactionCount, setTransactionCount] = useState<number | null>(null);

  const loadTransactions = async () => {
    const res = await getWalletDataAction();
    if (res.success) {
      setTransactions(res.transactions);
      setTransactionCount(res.wallet.transactionCount);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await disconnectPaymentAction();
      if (res.success) {
        showToast("Success", "Payment account disconnected.", "success");
        setConfirmOpen(false);
        onDisconnected();
      } else {
        showToast("Error", res.error, "error");
        setConfirmOpen(false);
      }
    } finally {
      setDisconnecting(false);
    }
  };

  const masked = (n: string) => `••••${n.slice(-4)}`;

  const statusColor =
    account.status === "active"
      ? "var(--color-success)"
      : "var(--color-text-muted)";

  return (
    <div className="space-y-4">
      {/* Status hero */}
      <div className="bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-success)]/10 flex items-center justify-center text-[var(--color-success)] shrink-0">
              <CreditCardIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[var(--color-text-primary)]">
                  Payments connected
                </h3>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    color: statusColor,
                    borderColor: statusColor,
                    backgroundColor: "transparent",
                    opacity: 0.9,
                  }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: statusColor }}
                  />
                  {account.status === "disconnected"
                    ? "Disconnected"
                    : "Active"}
                </span>
              </div>
              <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                {account.businessName} · settled via{" "}
                {account.bankName || "your bank"}
              </p>
            </div>
          </div>
        </div>

        {/* Settlement account */}
        <div className="mt-5 rounded-xl border border-[var(--color-border-default)] p-4">
          <p className="text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
            Settlement account
          </p>
          <div className="mt-2 flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                {account.accountName}
              </p>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                {masked(account.accountNumber)} · {account.bankName}
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-[var(--color-text-muted)]">
                Commission
              </p>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                {account.commissionPercentage ?? 5}%
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => {
              loadTransactions();
              setConfirmOpen(true);
            }}
            className="flex-1 rounded-xl border border-[var(--color-border-strong)] px-4 py-3 text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger)]/5 transition-colors"
          >
            Disconnect payment account
          </button>
          <a
            href="https://dashboard.paystack.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 rounded-xl border border-[var(--color-brand-primary)] px-4 py-3 text-sm font-medium text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/5 transition-colors inline-flex items-center justify-center gap-1.5"
          >
            Manage on Paystack
            <ExternalLinkIcon className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Transactions preview */}
      <div className="bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-[var(--color-text-primary)]">
              Recent transactions
            </h3>
            {transactionCount !== null && (
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                {transactionCount} payment{transactionCount === 1 ? "" : "s"}
              </p>
            )}
          </div>
          {transactions === null && (
            <button
              type="button"
              onClick={loadTransactions}
              className="rounded-lg border border-[var(--color-border-strong)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-bg-secondary)] transition-colors"
            >
              Load
            </button>
          )}
        </div>

        {transactions === null ? (
          <p className="mt-4 text-sm text-[var(--color-text-muted)]">
            Load your recent payments to see what has settled.
          </p>
        ) : transactions.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--color-text-muted)]">
            No payments yet. Share your store link to start selling.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--color-border-default)]">
            {transactions.slice(0, 6).map((t) => (
              <li
                key={t.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                    {t.reference}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {new Date(t.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`text-sm font-semibold ${
                    t.status === "success"
                      ? "text-[var(--color-success)]"
                      : "text-[var(--color-text-secondary)]"
                  }`}
                >
                  ₦{t.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDisconnect}
        isLoading={disconnecting}
        title="Disconnect payment account?"
        description="You will stop receiving payments through this account. You can reconnect anytime."
        confirmText={disconnecting ? "Disconnecting..." : "Disconnect"}
        variant="danger"
      />
    </div>
  );
};

export default ConnectedPayment;