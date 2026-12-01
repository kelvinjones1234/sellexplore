"use client";

import React, { useEffect, useState } from "react";
import { LandmarkIcon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  addPayoutBankAccountAction,
  listNigerianBanksAction,
} from "@/src/actions/payment.actions";
import type { BachsBank, BachsPayoutDestination } from "@/src/lib/bachs/bachs.types";

interface AddBankDestinationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdded: (destination: BachsPayoutDestination) => void;
}

export default function AddBankDestinationModal({
  isOpen,
  onClose,
  onAdded,
}: AddBankDestinationModalProps) {
  if (!isOpen) return null;
  return <AddBankDestinationModalContent onClose={onClose} onAdded={onAdded} />;
}

function AddBankDestinationModalContent({
  onClose,
  onAdded,
}: Omit<AddBankDestinationModalProps, "isOpen">) {
  const [banks, setBanks] = useState<BachsBank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [label, setLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listNigerianBanksAction()
      .then((res) => {
        if (!active) return;
        if (res.success) {
          setBanks(res.banks);
          setError(null);
        } else {
          setError(res.error);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load bank list.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingBanks(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!bankCode) {
      setError("Please select a bank.");
      return;
    }
    if (!/^\d{10}$/.test(accountNumber.trim())) {
      setError("Enter a valid 10-digit Nigerian account number.");
      return;
    }
    if (!accountName.trim()) {
      setError("Enter the account holder name.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await addPayoutBankAccountAction({
        bankCode,
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim(),
        label: label.trim() || undefined,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setBankCode("");
      setAccountNumber("");
      setAccountName("");
      setLabel("");
      onAdded(res.destination);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to link bank account.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-bank-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--dash-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
              <LandmarkIcon className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div>
              <h2 id="add-bank-title" className="dash-section-title">
                Link Nigerian bank account
              </h2>
              <p className="dash-caption">Saved directly on your Bachs account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform]"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <FloatingLabelSelect
            name="bank_code"
            placeholder={loadingBanks ? "Loading banks..." : "Settlement bank"}
            value={bankCode}
            disabled={loadingBanks || submitting}
            onChange={(val) => setBankCode(String(val))}
            options={banks.map((b) => ({
              value: b.code,
              label: b.name,
            }))}
          />

          <FloatingLabelInput
            name="account_number"
            placeholder="10-digit NUBAN account number"
            inputMode="numeric"
            maxLength={10}
            value={accountNumber}
            disabled={submitting}
            onChange={(e) =>
              setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
          />

          <FloatingLabelInput
            name="account_name"
            placeholder="Account holder name"
            value={accountName}
            disabled={submitting}
            onChange={(e) => setAccountName(e.target.value)}
          />

          <FloatingLabelInput
            name="label"
            placeholder="Label (optional, e.g. Main Business Account)"
            value={label}
            disabled={submitting}
            onChange={(e) => setLabel(e.target.value)}
          />

          {error && (
            <p className="text-[12.5px] text-[var(--dash-danger)] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] rounded-[10px] px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="dash-btn-secondary shadow-none h-10 px-4"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || loadingBanks}
              className="dash-btn-primary shadow-none h-10 px-5 disabled:opacity-60"
            >
              {submitting ? "Linking..." : "Save bank account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
