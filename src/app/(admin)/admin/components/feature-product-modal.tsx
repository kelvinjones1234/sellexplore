"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  Loader2Icon,
  SparklesIcon,
  XIcon,
} from "@/src/components/icons";

const subscribeHydration = () => () => {};

export interface FeatureProductTarget {
  id: string;
  name: string;
  storeName: string;
  isFeatured: boolean;
  featuredOrder: number | null;
  featuredUntil: string | null;
  exploreCategoryId: string | null;
}

interface FeatureProductModalProps {
  product: FeatureProductTarget | null;
  categories: Array<{ id: string; name: string; slug: string }>;
  onClose: () => void;
  onSuccess: (isFeatured: boolean) => void;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export default function FeatureProductModal({
  product,
  categories,
  onClose,
  onSuccess,
}: FeatureProductModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !product) return null;

  return (
    <FeatureProductModalDialog
      key={product.id}
      product={product}
      categories={categories}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function FeatureProductModalDialog({
  product,
  categories,
  onClose,
  onSuccess,
}: {
  product: FeatureProductTarget;
  categories: Array<{ id: string; name: string; slug: string }>;
  onClose: () => void;
  onSuccess: (isFeatured: boolean) => void;
}) {
  const [featuredOrder, setFeaturedOrder] = useState(
    product.featuredOrder != null ? String(product.featuredOrder) : "0",
  );
  const [featuredUntil, setFeaturedUntil] = useState(
    toDateInputValue(product.featuredUntil),
  );
  const [exploreCategoryId, setExploreCategoryId] = useState(
    product.exploreCategoryId ?? "",
  );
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

  const submitFeature = async (isFeatured: boolean) => {
    setError(null);
    setIsSubmitting(true);

    try {
      const parsedOrder =
        featuredOrder.trim() === ""
          ? null
          : Number.parseInt(featuredOrder.trim(), 10);

      if (
        isFeatured &&
        parsedOrder !== null &&
        (!Number.isInteger(parsedOrder) || parsedOrder < 0 || parsedOrder > 10000)
      ) {
        throw new Error("Order must be a whole number between 0 and 10000.");
      }

      const res = await fetch(`/api/admin/products/${product.id}/feature`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          isFeatured,
          featuredOrder: isFeatured ? parsedOrder : null,
          featuredUntil: isFeatured && featuredUntil ? featuredUntil : null,
          exploreCategoryId: exploreCategoryId || null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error || "Unable to update Spotlight settings.");
      }

      onSuccess(isFeatured);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update Spotlight settings.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions = [
    { value: "", label: "Use store niche (default)" },
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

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
        aria-labelledby="feature-product-title"
        className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-brand)] text-white flex items-center justify-center shrink-0">
              <SparklesIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h2
              id="feature-product-title"
              className="dash-section-title truncate"
            >
              {product.isFeatured
                ? "Edit Spotlight Placement"
                : "Pin to Explore Spotlight"}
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitFeature(true);
          }}
          className="p-4 sm:p-5 space-y-4"
        >
          <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
              {product.name}
            </p>
            <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
              {product.storeName}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="spotlight-order"
                className="block text-[12.5px] font-medium text-[var(--dash-ink)] mb-1.5"
              >
                Spotlight order
              </label>
              <input
                id="spotlight-order"
                type="number"
                min={0}
                max={10000}
                disabled={isSubmitting}
                value={featuredOrder}
                onChange={(e) => setFeaturedOrder(e.target.value)}
                className="w-full h-10 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 text-[13.5px] tabular-nums text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)] transition-colors duration-150"
              />
              <p className="dash-caption mt-1">Lower numbers appear first.</p>
            </div>

            <div>
              <label
                htmlFor="spotlight-until"
                className="block text-[12.5px] font-medium text-[var(--dash-ink)] mb-1.5"
              >
                Expiry date (optional)
              </label>
              <input
                id="spotlight-until"
                type="date"
                disabled={isSubmitting}
                value={featuredUntil}
                onChange={(e) => setFeaturedUntil(e.target.value)}
                className="w-full h-10 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3 text-[13.5px] tabular-nums text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)] transition-colors duration-150"
              />
              <p className="dash-caption mt-1">Leave blank for no expiry.</p>
            </div>
          </div>

          <div>
            <FloatingLabelSelect
              name="exploreCategoryId"
              value={exploreCategoryId}
              onChange={(val) => setExploreCategoryId(String(val))}
              placeholder="Explore Category"
              options={categoryOptions}
            />
          </div>

          {error && (
            <p className="text-[12px] font-medium text-[var(--dash-danger)]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {product.isFeatured ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitFeature(false)}
                className="inline-flex items-center justify-center h-9 px-3.5 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[12.5px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-60"
              >
                Unpin
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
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
                className="dash-btn-primary inline-flex items-center justify-center gap-1.5 h-9 px-4 text-[13px] disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2Icon
                      className="w-3.5 h-3.5 animate-spin"
                      strokeWidth={1.75}
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>
                    {product.isFeatured ? "Save placement" : "Pin to Spotlight"}
                  </span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
