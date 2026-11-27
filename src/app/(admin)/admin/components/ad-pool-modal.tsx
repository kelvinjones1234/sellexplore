"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AlertCircleIcon, TrendingUpIcon, XIcon } from "@/src/components/icons";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { useToast } from "@/src/context/toast-context";
import type {
  AdminAdPoolListItem,
  AdminNicheOption,
} from "@/src/lib/admin/ad-pools-shared";

interface AdPoolModalProps {
  isOpen: boolean;
  pool: AdminAdPoolListItem | null;
  niches: AdminNicheOption[];
  onClose: () => void;
  onSuccess: () => void;
}

const emptySubscribe = () => () => {};

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function AdPoolDialog({
  pool,
  niches,
  onClose,
  onSuccess,
}: {
  pool: AdminAdPoolListItem | null;
  niches: AdminNicheOption[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const isEditing = Boolean(pool);

  const [name, setName] = useState(pool?.name ?? "");
  const [nicheId, setNicheId] = useState(
    pool?.niche.id ?? niches[0]?.id ?? "",
  );
  const [targetBudget, setTargetBudget] = useState(
    pool ? String(pool.targetBudget) : "50000",
  );
  const [startDate, setStartDate] = useState(
    toDateInputValue(pool?.startDate ?? null),
  );
  const [endDate, setEndDate] = useState(
    toDateInputValue(pool?.endDate ?? null),
  );
  const [targetUrl, setTargetUrl] = useState(pool?.targetUrl ?? "");
  const [notes, setNotes] = useState(pool?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("Pool name must be at least 2 characters.");
      return;
    }
    if (!nicheId) {
      setError("Please select a target niche.");
      return;
    }
    const parsedBudget = Number(targetBudget);
    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      setError("Target budget must be greater than 0.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("End date must be on or after the start date.");
      return;
    }

    const payload = {
      name: trimmedName,
      nicheId,
      targetBudget: parsedBudget,
      startDate: startDate
        ? new Date(`${startDate}T00:00:00.000Z`).toISOString()
        : null,
      endDate: endDate
        ? new Date(`${endDate}T23:59:59.000Z`).toISOString()
        : null,
      targetUrl: targetUrl.trim() || null,
      notes: notes.trim() || null,
    };

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        isEditing && pool
          ? `/api/admin/ad-pools/${encodeURIComponent(pool.id)}`
          : "/api/admin/ad-pools",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Failed to save ad pool.");
        return;
      }

      showToast(
        isEditing ? "Pool Updated" : "Pool Created",
        `${trimmedName} has been saved.`,
        "success",
      );
      onSuccess();
      onClose();
    } catch {
      setError("Network error while saving ad pool.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ad-pool-modal-title"
    >
      <div className="dash-card w-full max-w-lg p-5 sm:p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] flex items-center justify-center shrink-0">
              <TrendingUpIcon
                className="w-4 h-4 text-[var(--dash-brand)]"
                strokeWidth={1.75}
              />
            </div>
            <div className="min-w-0">
              <h2
                id="ad-pool-modal-title"
                className="text-[15px] font-semibold text-[var(--dash-ink)] truncate"
              >
                {isEditing ? "Edit Niche Ad Pool" : "Create Niche Ad Pool"}
              </h2>
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                {isEditing
                  ? "Update campaign parameters, budget, or tracking notes."
                  : "Group niche stores behind a shared promotional campaign budget."}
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
            <label
              htmlFor="ad-pool-name"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Pool Name
            </label>
            <input
              id="ad-pool-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Lagos Fashion — Dec Pool"
              className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FloatingLabelSelect
                name="ad-pool-niche"
                placeholder="Target Niche"
                value={nicheId}
                onChange={(val) => setNicheId(String(val))}
                margin="mb-0"
                options={niches.map((n) => ({
                  value: n.id,
                  label: `${n.name} (${n.storeCount})`,
                }))}
              />
            </div>

            <div>
              <label
                htmlFor="ad-pool-budget"
                className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5 sm:sr-only"
              >
                Target Budget (₦)
              </label>
              <input
                id="ad-pool-budget"
                type="number"
                required
                min={1}
                step="0.01"
                value={targetBudget}
                onChange={(e) => setTargetBudget(e.target.value)}
                placeholder="Target budget (₦)"
                aria-label="Target Budget in Naira"
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] tabular-nums focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ad-pool-start"
                className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
              >
                Start Date (optional)
              </label>
              <input
                id="ad-pool-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>

            <div>
              <label
                htmlFor="ad-pool-end"
                className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
              >
                End Date (optional)
              </label>
              <input
                id="ad-pool-end"
                type="date"
                min={startDate || undefined}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="ad-pool-url"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Landing / Target URL (optional)
            </label>
            <input
              id="ad-pool-url"
              type="text"
              maxLength={500}
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="/explore?niche=fashion"
              className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
            />
          </div>

          <div>
            <label
              htmlFor="ad-pool-notes"
              className="block text-[12px] font-medium text-[var(--dash-ink-secondary)] mb-1.5"
            >
              Campaign Notes / Ad Platform IDs (optional)
            </label>
            <textarea
              id="ad-pool-notes"
              rows={3}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Meta campaign ID, creative notes, UTM tracking, or performance summary..."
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
              {submitting
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Ad Pool"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdPoolModal({
  isOpen,
  pool,
  niches,
  onClose,
  onSuccess,
}: AdPoolModalProps) {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isHydrated || !isOpen) return null;

  return createPortal(
    <AdPoolDialog
      key={pool ? pool.id : "new-ad-pool"}
      pool={pool}
      niches={niches}
      onClose={onClose}
      onSuccess={onSuccess}
    />,
    document.body,
  );
}
