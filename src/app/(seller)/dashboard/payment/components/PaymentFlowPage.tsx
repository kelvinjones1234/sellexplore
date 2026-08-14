"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/src/components/icons";
import PageLoader from "@/src/components/PageLoader";
import { getPaymentSettingsAction } from "@/src/actions/payment.actions";
import ConnectForm from "./ConnectForm";
import ConnectedPayment from "./ConnectedPayment";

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

const PaymentFlowPage = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState<AccountView | null>(null);
  const [commission, setCommission] = useState<number>(5);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await getPaymentSettingsAction();
        if (!res.success) {
          setError(res.error);
          return;
        }
        setCommission(res.commission);
        setAccount(res.account);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Failed to load payment setup.",
        );
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const refreshSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPaymentSettingsAction();
      if (!res.success) {
        setError(res.error);
        return;
      }
      setCommission(res.commission);
      setAccount(res.account);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load payment setup.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] flex flex-col">
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/store-settings">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Payments</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-warning)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      <main className="flex-1 pb-12 bg-[var(--color-bg-primary)]">
        <div className="max-w-xl mx-auto py-6 px-4 sm:py-8">
          <div className="text-center mt-6 mb-4">
            <h2 className="font-semibold text-[var(--color-text-primary)]">
              Payments
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              {account
                ? "Manage how you receive money from customers."
                : "Connect a bank account to start collecting payments."}
            </p>
          </div>

          {loading ? (
            <PageLoader message="Loading payment settings..." />
          ) : error ? (
            <div className="rounded-2xl border border-[var(--color-danger)]/20 bg-[var(--color-danger)]/5 p-5 text-sm text-[var(--color-danger)]">
              {error}
            </div>
          ) : account && account.status === "active" ? (
            <ConnectedPayment
              account={account}
              onDisconnected={() => setAccount(null)}
            />
          ) : (
            <ConnectForm onConnected={() => refreshSettings()} />
          )}

          <p className="mt-6 text-center text-xs text-[var(--color-text-muted)]">
            A {commission}% platform commission applies to each sale. The
            remainder settles to your bank account via Paystack.
          </p>
        </div>
      </main>
    </div>
  );
};

export default PaymentFlowPage;