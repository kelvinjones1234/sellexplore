"use client";
import React, { useState } from "react";
import { XIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import { updateWalletDetailsAction } from "@/src/actions/wallet.actions";

interface UpdateWalletDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  banks: { value: string; label: string }[];
  initialBankCode: string;
  initialAccountNumber: string;
}

const UpdateWalletDetailsModal: React.FC<UpdateWalletDetailsModalProps> = ({
  isOpen,
  onClose,
  banks,
  initialBankCode,
  initialAccountNumber,
}) => {
  const [bankCode, setBankCode] = useState(initialBankCode);
  const [accountNumber, setAccountNumber] = useState(initialAccountNumber);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankCode) {
      setError("Please select a bank.");
      return;
    }
    if (!accountNumber || accountNumber.length !== 10) {
      setError("Please enter a valid 10-digit account number.");
      return;
    }

    setLoading(true);
    try {
      const res = await updateWalletDetailsAction({
        bank_code: bankCode,
        account_number: accountNumber,
      });
      if (!res.success) {
        throw new Error(res.error);
      }
      onClose();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to update wallet details",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 text-[var(--color-text-secondary)] flex items-center justify-center z-50 px-4">
      <div className="bg-[var(--color-bg-surface)] rounded-3xl shadow-xl w-full max-w-md max-h-[85vh] flex flex-col animate-in fade-in-0 zoom-in-95">
        <div className="flex-shrink-0 justify-between items-center p-6 border-b border-[var(--color-border-strong)]">
          <div className="flex justify-between items-center gap-4">
            <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
              Update Wallet Details
            </h2>
            <button
              onClick={onClose}
              className="p-1 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)] transition"
              aria-label="Close modal"
              disabled={loading}
            >
              <XIcon className="w-5 h-5 text-[var(--color-text-secondary)]" />
            </button>
          </div>
          <p className="text-[13px] text-[var(--color-text-secondary)] mt-2">
            The bank account your wallet withdrawals are sent to.
          </p>

          {error && (
            <div className="mt-4 p-3 bg-[var(--color-danger)/10] text-[var(--color-danger)] rounded-lg text-sm">
              {error}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <FloatingLabelSelect
                name="bank"
                value={bankCode}
                onChange={(val) => {
                  setBankCode(val.toString());
                  setError(null);
                }}
                placeholder="Select Bank"
                options={banks}
                disabled={loading}
              />
              <FloatingLabelInput
                type="text"
                name="accountNumber"
                inputMode="numeric"
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(
                    e.target.value.replace(/\D/g, "").slice(0, 10),
                  );
                  setError(null);
                }}
                placeholder="Account Number"
                disabled={loading}
              />
            </div>
            <div className="flex justify-end gap-4 mt-6">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-primary)] text-[var(--color-text-secondary)] transition"
                aria-label="Cancel"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] transition disabled:opacity-50"
                aria-label="Update wallet details"
              >
                {loading ? "Updating..." : "Update Details"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default UpdateWalletDetailsModal;
