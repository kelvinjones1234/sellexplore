"use client";

import React, { useState } from "react";
import { ArrowUpRightIcon, XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { triggerBachsPayoutAction } from "@/src/actions/payment.actions";
import type { BachsPayoutDestination } from "@/src/lib/bachs/bachs.types";

interface WithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableBalance: string;
  destinations: BachsPayoutDestination[];
  onSuccess: () => void;
}

function formatNgn(amount: string | number): string {
  const numeric = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) return "₦0.00";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(numeric);
}

export default function WithdrawModal({
  isOpen,
  onClose,
  availableBalance,
  destinations,
  onSuccess,
}: WithdrawModalProps) {
  const usableDestinations = destinations.filter(
    (d) => d.is_usable !== false && d.status !== "rejected",
  );
  const [destinationId, setDestinationId] = useState(
    usableDestinations[0]?.id ?? "",
  );
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeDestId =
    destinationId && usableDestinations.some((d) => d.id === destinationId)
      ? destinationId
      : usableDestinations[0]?.id ?? "";

  const selectedDestination = usableDestinations.find(
    (d) => d.id === activeDestId,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!activeDestId) {
      setError("Link a bank account before requesting a payout.");
      return;
    }

    const numericAmount = Number(amount);
    const numericAvail = Number(availableBalance);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid withdrawal amount in NGN.");
      return;
    }
    if (Number.isFinite(numericAvail) && numericAmount > numericAvail) {
      setError("Amount exceeds your available Bachs NGN balance.");
      return;
    }

    const destinationLabel = selectedDestination
      ? [
          selectedDestination.bank_name || selectedDestination.name,
          selectedDestination.account_number,
        ]
          .filter(Boolean)
          .join(" · ")
      : undefined;

    setSubmitting(true);
    try {
      const res = await triggerBachsPayoutAction({
        destinationId: activeDestId,
        amount: numericAmount.toFixed(2),
        destinationLabel,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setAmount("");
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not initiate payout.",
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
        aria-labelledby="withdraw-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--dash-border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
              <ArrowUpRightIcon className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="withdraw-modal-title" className="dash-section-title">
                Withdraw to bank
              </h2>
              <p className="dash-caption tabular-nums">
                Available in Bachs: {formatNgn(availableBalance)}
              </p>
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
            name="destination_id"
            placeholder="Destination bank account"
            value={activeDestId}
            disabled={submitting || usableDestinations.length === 0}
            onChange={(val) => setDestinationId(String(val))}
            options={usableDestinations.map((d) => ({
              value: d.id,
              label: [
                d.bank_name || d.name || "Bank account",
                d.account_number ? `•••• ${d.account_number.slice(-4)}` : null,
                d.account_name ? `(${d.account_name})` : null,
              ]
                .filter(Boolean)
                .join(" "),
            }))}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="dash-caption">Withdrawal amount (NGN)</span>
              <button
                type="button"
                onClick={() => setAmount(availableBalance)}
                className="text-[12px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)]"
              >
                Use max ({formatNgn(availableBalance)})
              </button>
            </div>
            <FloatingLabelInput
              name="amount"
              placeholder="Amount (NGN)"
              inputMode="decimal"
              value={amount}
              disabled={submitting}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                setAmount(cleaned);
              }}
            />
          </div>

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
              disabled={submitting || usableDestinations.length === 0}
              className="dash-btn-primary shadow-none h-10 px-5 disabled:opacity-60"
            >
              {submitting ? "Sending payout..." : "Confirm withdrawal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
