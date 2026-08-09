"use client";

import React, { useEffect, useState } from "react";
import {
  listBanksAction,
  resolveAccountAction,
  connectPaymentAction,
} from "@/src/actions/payment.actions";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import { CreditCardIcon } from "@/src/components/icons";
import { ShieldCheck } from "lucide-react";

interface ConnectFormProps {
  onConnected: (account: {
    businessName: string;
    bankName: string;
    accountName: string;
    accountNumber: string;
  }) => void;
}

interface BankOption {
  code: string;
  name: string;
}

const ConnectForm: React.FC<ConnectFormProps> = ({ onConnected }) => {
  const { showToast } = useToast();

  const [banks, setBanks] = useState<BankOption[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(true);

  const [businessName, setBusinessName] = useState("");
  const [bankCode, setBankCode] = useState<string | number>("");
  const [accountNumber, setAccountNumber] = useState("");
  const [email, setEmail] = useState("");

  const [resolving, setResolving] = useState(false);
  const [resolvedName, setResolvedName] = useState<string | null>(null);
  const [resolvedError, setResolvedError] = useState<string | null>(null);

  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listBanksAction().then((res) => {
      if (cancelled) return;
      if (res.success) {
        setBanks(res.banks.map((b) => ({ code: b.code, name: b.name })));
      } else {
        showToast("Error", res.error, "error");
      }
      setLoadingBanks(false);
    });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  const bankName = banks.find((b) => b.code === String(bankCode))?.name ?? "";

  const handleResolve = async () => {
    setResolving(true);
    setResolvedError(null);
    setResolvedName(null);
    try {
      const res = await resolveAccountAction({
        bankCode: String(bankCode),
        accountNumber,
      });
      if (res.success) {
        setResolvedName(res.account.account_name);
      } else {
        setResolvedError(res.error);
      }
    } finally {
      setResolving(false);
    }
  };

  const canResolve = Boolean(bankCode) && accountNumber.length === 10;
  const canConnect = Boolean(businessName.trim()) && Boolean(resolvedName);

  const handleConnect = async () => {
    if (!canConnect) return;
    setConnecting(true);
    try {
      const res = await connectPaymentAction({
        businessName,
        bankCode: String(bankCode),
        bankName,
        accountNumber,
        accountName: resolvedName ?? "",
        email: email || undefined,
      });
      if (res.success) {
        showToast("Success", "Payment account connected.", "success");
        onConnected({
          businessName: businessName.trim(),
          bankName,
          accountName: res.account.accountName,
          accountNumber: res.account.accountNumber,
        });
      } else {
        showToast("Error", res.error, "error");
      }
    } finally {
      setConnecting(false);
    }
  };

  if (loadingBanks) {
    return <PageLoader message="Loading banks..." />;
  }

  return (
    <div className="bg-[var(--color-bg-surface)] rounded-2xl border border-[var(--color-border-default)] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-primary)]/10 flex items-center justify-center text-[var(--color-brand-primary)] shrink-0">
          <CreditCardIcon className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-semibold text-[var(--color-text-primary)]">
            Connect Paystack
          </h3>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Your customers pay you directly. Funds settle to the bank account
            you add below, minus a small platform commission.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <FloatingLabelInput
          name="businessName"
          placeholder="Business name"
          value={businessName}
          onChange={(e) => setBusinessName(e.target.value)}
        />
        <FloatingLabelInput
          name="email"
          placeholder="Contact email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <FloatingLabelSelect
          name="bankCode"
          placeholder="Settlement bank"
          value={bankCode}
          onChange={(v) => {
            setBankCode(v);
            setResolvedName(null);
          }}
          options={banks.map((b) => ({ value: b.code, label: b.name }))}
        />

        <FloatingLabelInput
          name="accountNumber"
          placeholder="Account number"
          inputMode="numeric"
          maxLength={10}
          value={accountNumber}
          onChange={(e) => {
            setAccountNumber(e.target.value.replace(/\D/g, ""));
            setResolvedName(null);
          }}
        />

        {!resolvedName ? (
          <button
            type="button"
            onClick={handleResolve}
            disabled={!canResolve || resolving}
            className="w-full py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors disabled:opacity-50"
          >
            {resolving ? "Checking..." : "Verify account name"}
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/5 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                {resolvedName}
              </p>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {accountNumber} · {bankName || "selected bank"}
              </p>
            </div>
            <ShieldCheck className="w-5 h-5 text-[var(--color-success)] shrink-0" />
          </div>
        )}

        {resolvedError && (
          <p className="text-sm text-[var(--color-danger)]">{resolvedError}</p>
        )}

        <button
          type="button"
          onClick={handleConnect}
          disabled={!canConnect || connecting}
          className="w-full rounded-xl py-3 text-sm font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {connecting ? "Connecting..." : "Connect payment account"}
        </button>

        <p className="text-xs text-[var(--color-text-muted)] text-center">
          Secured by Paystack · Your bank details are never stored by us.
        </p>
      </div>
    </div>
  );
};

export default ConnectForm;