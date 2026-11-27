"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircleIcon, AlertTriangleIcon, XIcon } from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import {
  formatPlanTierLabel,
  type AdminSubscriptionItem,
} from "@/src/lib/admin/subscriptions-shared";

interface RevokeSubscriptionModalProps {
  isOpen: boolean;
  item: AdminSubscriptionItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const emptySubscribe = () => () => {};

function RevokeSubscriptionDialog({
  item,
  onClose,
  onSuccess,
}: {
  item: AdminSubscriptionItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError("Please provide a revocation reason (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/subscriptions/${encodeURIComponent(item.storeId)}/revoke`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: trimmedReason }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Failed to revoke plan.");
        return;
      }

      showToast(
        "Plan Revoked",
        `${item.storeName} reverted to standard Free plan.`,
        "success",
      );
      onSuccess();
      onClose();
    } catch {
      setError("Network error while revoking plan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revoke-plan-title"
    >
      <div className="dash-card w-full max-w-md p-5 sm:p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] flex items-center justify-center shrink-0">
              <AlertTriangleIcon
                className="w-4 h-4 text-[var(--dash-danger)]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2
                id="revoke-plan-title"
                className="text-[15px] font-semibold text-[var(--dash-ink)] truncate"
              >
                Revoke to Free Plan
              </h2>
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                {item.storeName} (currently {formatPlanTierLabel(item.plan)})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] text-[var(--dash-ink-secondary)] mb-4">
          This immediately sets the store back to the <strong>Free</strong>{" "}
          plan with status <strong>Active</strong> and clears any expiry date.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="revoke-reason"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Revocation Reason (required)
            </label>
            <textarea
              id="revoke-reason"
              rows={3}
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Comp expired, chargeback received..."
              className="w-full rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 py-2 text-[13px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:border-[var(--dash-brand)]"
            />
          </div>

          {error && (
            <div className="rounded-lg px-3 py-2 bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[12px] text-[var(--dash-danger)] flex items-start gap-2">
              <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="dash-btn-secondary h-10 px-4 text-[13px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-4 rounded-lg text-[13px] font-medium bg-[var(--dash-danger)] text-white hover:opacity-90 disabled:opacity-50 transition-opacity duration-150"
            >
              {submitting ? "Revoking..." : "Revoke to Free"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function RevokeSubscriptionModal({
  isOpen,
  item,
  onClose,
  onSuccess,
}: RevokeSubscriptionModalProps) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isHydrated || !isOpen || !item) return null;

  return createPortal(
    <RevokeSubscriptionDialog
      key={item.storeId}
      item={item}
      onClose={onClose}
      onSuccess={onSuccess}
    />,
    document.body,
  );
}
