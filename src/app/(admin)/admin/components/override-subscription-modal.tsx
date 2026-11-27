"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircleIcon, RefreshCwIcon, XIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { useToast } from "@/src/context/toast-context";
import {
  formatPlanTierLabel,
  type AdminSubscriptionItem,
  type StorePlanValue,
} from "@/src/lib/admin/subscriptions-shared";

interface OverrideSubscriptionModalProps {
  isOpen: boolean;
  item: AdminSubscriptionItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const emptySubscribe = () => () => {};

function defaultDateInput(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function OverrideSubscriptionDialog({
  item,
  onClose,
  onSuccess,
}: {
  item: AdminSubscriptionItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [plan, setPlan] = useState<StorePlanValue>(
    item.plan === "FREE" ? "GROW" : item.plan,
  );
  const [durationPreset, setDurationPreset] = useState<string>("30");
  const [customDate, setCustomDate] = useState<string>(() =>
    defaultDateInput(30),
  );
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError("Please enter a reason (at least 3 characters).");
      return;
    }

    const payload: Record<string, unknown> = {
      plan,
      reason: trimmedReason,
    };

    if (plan !== "FREE") {
      if (durationPreset === "custom") {
        if (!customDate) {
          setError("Select a future expiry date.");
          return;
        }
        payload.expiresAt = new Date(`${customDate}T23:59:59.000Z`).toISOString();
      } else if (durationPreset === "none") {
        payload.noExpiry = true;
      } else {
        payload.durationDays = Number(durationPreset);
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/subscriptions/${encodeURIComponent(item.storeId)}/override`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Failed to update subscription.");
        return;
      }

      showToast(
        "Plan Updated",
        `${item.storeName} moved to ${formatPlanTierLabel(plan)} (Manual Override).`,
        "success",
      );
      onSuccess();
      onClose();
    } catch {
      setError("Network error while updating subscription.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-plan-title"
    >
      <div className="dash-card w-full max-w-md p-5 sm:p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] flex items-center justify-center shrink-0">
              <RefreshCwIcon
                className="w-4 h-4 text-[var(--dash-brand)]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2
                id="override-plan-title"
                className="text-[15px] font-semibold text-[var(--dash-ink)] truncate"
              >
                Grant / Override Plan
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <FloatingLabelSelect
            name="override-plan"
            placeholder="Target Plan"
            value={plan}
            onChange={(val) => setPlan(String(val) as StorePlanValue)}
            options={[
              { value: "FREE", label: "Free (₦0)" },
              { value: "GROW", label: "Grow (₦2,500/mo)" },
              { value: "PRO", label: "Pro (₦5,000/mo)" },
            ]}
          />

          {plan !== "FREE" && (
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5">
                  Duration Preset
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { value: "30", label: "+30 days" },
                    { value: "90", label: "+90 days" },
                    { value: "365", label: "+1 year" },
                    { value: "custom", label: "Custom date" },
                  ].map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setDurationPreset(preset.value)}
                      className={`h-9 px-2.5 rounded-lg text-[12px] font-medium border transition-[background-color,border-color,color] duration-150 ${
                        durationPreset === preset.value
                          ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand)] text-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {durationPreset === "custom" && (
                <div>
                  <label
                    htmlFor="override-custom-date"
                    className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
                  >
                    Expiry Date
                  </label>
                  <input
                    id="override-custom-date"
                    type="date"
                    min={defaultDateInput(1)}
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2 text-[12px] text-[var(--dash-ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={durationPreset === "none"}
                  onChange={(e) =>
                    setDurationPreset(e.target.checked ? "none" : "30")
                  }
                  className="rounded border-[var(--dash-border-strong)] text-[var(--dash-brand)] focus:ring-[var(--dash-brand)]"
                />
                Grant without expiry date (ongoing comp)
              </label>
            </div>
          )}

          <div>
            <label
              htmlFor="override-reason"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Reason (logged to Admin Audit Log)
            </label>
            <textarea
              id="override-reason"
              rows={3}
              required
              minLength={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Manual bank transfer verified, Support comp..."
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
              {submitting ? "Saving..." : "Apply Override"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function OverrideSubscriptionModal({
  isOpen,
  item,
  onClose,
  onSuccess,
}: OverrideSubscriptionModalProps) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isHydrated || !isOpen || !item) return null;

  return createPortal(
    <OverrideSubscriptionDialog
      key={item.storeId}
      item={item}
      onClose={onClose}
      onSuccess={onSuccess}
    />,
    document.body,
  );
}
