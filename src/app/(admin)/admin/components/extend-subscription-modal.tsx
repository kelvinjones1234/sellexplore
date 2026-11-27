"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircleIcon, CalendarIcon, XIcon } from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import {
  formatPlanTierLabel,
  formatSubscriptionDate,
  type AdminSubscriptionItem,
} from "@/src/lib/admin/subscriptions-shared";

interface ExtendSubscriptionModalProps {
  isOpen: boolean;
  item: AdminSubscriptionItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const emptySubscribe = () => () => {};

function ExtendSubscriptionDialog({
  item,
  onClose,
  onSuccess,
}: {
  item: AdminSubscriptionItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [daysPreset, setDaysPreset] = useState<string>("30");
  const [customDays, setCustomDays] = useState<string>("14");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedDays =
    daysPreset === "custom" ? Number(customDays) : Number(daysPreset);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError("Please enter a reason (at least 3 characters).");
      return;
    }
    if (!Number.isInteger(resolvedDays) || resolvedDays < 1 || resolvedDays > 3650) {
      setError("Extension must be between 1 and 3650 days.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/subscriptions/${encodeURIComponent(item.storeId)}/extend`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            days: resolvedDays,
            reason: trimmedReason,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Failed to extend expiry.");
        return;
      }

      showToast(
        "Expiry Extended",
        `${item.storeName} extended by ${resolvedDays} days.`,
        "success",
      );
      onSuccess();
      onClose();
    } catch {
      setError("Network error while extending expiry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="extend-plan-title"
    >
      <div className="dash-card w-full max-w-md p-5 sm:p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] flex items-center justify-center shrink-0">
              <CalendarIcon
                className="w-4 h-4 text-[var(--dash-brand)]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2
                id="extend-plan-title"
                className="text-[15px] font-semibold text-[var(--dash-ink)] truncate"
              >
                Extend Plan Expiry
              </h2>
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                {item.storeName} · {formatPlanTierLabel(item.plan)} · Current:{" "}
                {formatSubscriptionDate(item.planExpiresAt)}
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5">
              Extension Window
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { value: "7", label: "+7 days" },
                { value: "30", label: "+30 days" },
                { value: "90", label: "+90 days" },
                { value: "custom", label: "Custom" },
              ].map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setDaysPreset(preset.value)}
                  className={`h-9 px-2.5 rounded-lg text-[12px] font-medium border transition-[background-color,border-color,color] duration-150 ${
                    daysPreset === preset.value
                      ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand)] text-[var(--dash-brand)]"
                      : "bg-[var(--dash-surface)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {daysPreset === "custom" && (
            <div>
              <label
                htmlFor="extend-custom-days"
                className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
              >
                Number of Days
              </label>
              <input
                id="extend-custom-days"
                type="number"
                min={1}
                max={3650}
                value={customDays}
                onChange={(e) => setCustomDays(e.target.value)}
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] tabular-nums focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="extend-reason"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Reason (logged to Admin Audit Log)
            </label>
            <textarea
              id="extend-reason"
              rows={3}
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Billing issue grace period, Support extension..."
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
              className="dash-btn-primary h-10 px-4 text-[13px]"
            >
              {submitting ? "Extending..." : "Extend Expiry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ExtendSubscriptionModal({
  isOpen,
  item,
  onClose,
  onSuccess,
}: ExtendSubscriptionModalProps) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isHydrated || !isOpen || !item) return null;

  return createPortal(
    <ExtendSubscriptionDialog
      key={item.storeId}
      item={item}
      onClose={onClose}
      onSuccess={onSuccess}
    />,
    document.body,
  );
}
