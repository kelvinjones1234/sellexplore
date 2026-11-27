"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangleIcon,
  Loader2Icon,
  XIcon,
} from "@/src/components/icons";

const subscribeHydration = () => () => {};

interface SuspendStoreModalProps {
  store: {
    id: string;
    storeName: string;
    slug: string;
  } | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SuspendStoreModal({
  store,
  onClose,
  onSuccess,
}: SuspendStoreModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !store) return null;

  return (
    <SuspendStoreModalDialog
      key={store.id}
      store={store}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function SuspendStoreModalDialog({
  store,
  onClose,
  onSuccess,
}: {
  store: NonNullable<SuspendStoreModalProps["store"]>;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Please provide a suspension reason (at least 3 characters).");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/admin/stores/${store.id}/suspend`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: trimmed }),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error || "Unable to suspend store.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to suspend store.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="suspend-store-title"
        className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h2
              id="suspend-store-title"
              className="dash-section-title truncate"
            >
              Suspend Store
            </h2>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50"
          >
            <XIcon className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
              {store.storeName}
            </p>
            <p className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
              /{store.slug}
            </p>
          </div>

          <p className="text-[13px] leading-[1.45] text-[var(--dash-ink-secondary)]">
            Suspending immediately takes the public storefront and product pages
            offline, hides the store from Explore &amp; sitemaps, blocks new
            orders, and locks seller catalog editing.
          </p>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="suspend-reason"
                className="text-[12.5px] font-medium text-[var(--dash-ink)]"
              >
                Suspension reason <span className="text-[var(--dash-danger)]">*</span>
              </label>
              <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                {reason.trim().length}/500
              </span>
            </div>

            <textarea
              id="suspend-reason"
              name="reason"
              rows={3}
              maxLength={500}
              required
              disabled={isSubmitting}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Explain why this store is being suspended (visible to the store owner and recorded in audit logs)..."
              className="w-full rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3.5 py-2.5 text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none focus:border-[var(--dash-brand)] transition-colors duration-150 resize-none disabled:opacity-60"
            />

            {error && (
              <p className="mt-1.5 text-[12px] font-medium text-[var(--dash-danger)]">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="dash-btn-secondary h-9 px-4 text-[13px] disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[13px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
            >
              {isSubmitting ? (
                <>
                  <Loader2Icon
                    className="w-3.5 h-3.5 animate-spin"
                    strokeWidth={1.75}
                  />
                  <span>Suspending...</span>
                </>
              ) : (
                <span>Suspend store</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
