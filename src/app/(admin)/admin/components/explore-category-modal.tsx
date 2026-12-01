"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  ExploreGridIcon,
  Loader2Icon,
  XIcon,
} from "@/src/components/icons";
import {
  EXPLORE_CATEGORY_ICON_OPTIONS,
  isValidExploreCategorySlug,
  normalizeExploreCategorySlug,
  type AdminExploreCategoryDTO,
} from "@/src/lib/admin/explore-shared";

const subscribeHydration = () => () => {};

export type ExploreCategoryModalTarget =
  | { mode: "create" }
  | { mode: "edit"; category: AdminExploreCategoryDTO }
  | null;

interface ExploreCategoryModalProps {
  target: ExploreCategoryModalTarget;
  onClose: () => void;
  onSaved: (mode: "create" | "edit", category: AdminExploreCategoryDTO) => void;
}

export default function ExploreCategoryModal({
  target,
  onClose,
  onSaved,
}: ExploreCategoryModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !target) return null;

  const modalKey =
    target.mode === "edit" ? `edit-${target.category.id}` : "create";

  return (
    <ExploreCategoryModalDialog
      key={modalKey}
      target={target}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function ExploreCategoryModalDialog({
  target,
  onClose,
  onSaved,
}: {
  target: NonNullable<ExploreCategoryModalTarget>;
  onClose: () => void;
  onSaved: (mode: "create" | "edit", category: AdminExploreCategoryDTO) => void;
}) {
  const initialCategory = target.mode === "edit" ? target.category : null;

  const [name, setName] = useState(initialCategory?.name ?? "");
  const [slug, setSlug] = useState(initialCategory?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(target.mode === "edit");
  const [description, setDescription] = useState(
    initialCategory?.description ?? "",
  );
  const [icon, setIcon] = useState(initialCategory?.icon ?? "");
  const [imageUrl, setImageUrl] = useState(initialCategory?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(initialCategory?.isActive ?? true);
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

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(normalizeExploreCategorySlug(value));
    }
    if (error) setError(null);
  };

  const handleSlugChange = (value: string) => {
    setSlugTouched(true);
    setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const normalizedSlug = normalizeExploreCategorySlug(slug || trimmedName);

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Category name must be between 2 and 80 characters.");
      return;
    }

    if (!isValidExploreCategorySlug(normalizedSlug)) {
      setError(
        "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
      );
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const url =
        target.mode === "edit"
          ? `/api/admin/explore/categories/${target.category.id}`
          : "/api/admin/explore/categories";
      const method = target.mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          slug: normalizedSlug,
          description: description.trim() || null,
          icon: icon || null,
          imageUrl: imageUrl.trim() || null,
          isActive,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        category?: AdminExploreCategoryDTO;
        error?: string;
      } | null;

      if (!res.ok || !payload?.category) {
        throw new Error(payload?.error || "Unable to save Explore category.");
      }

      onSaved(target.mode, payload.category);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save Explore category.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const iconOptions = EXPLORE_CATEGORY_ICON_OPTIONS.map((opt) => ({
    value: opt.value,
    label: opt.label,
  }));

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
        aria-labelledby="explore-category-modal-title"
        className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
              <ExploreGridIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h2
              id="explore-category-modal-title"
              className="dash-section-title truncate"
            >
              {target.mode === "edit"
                ? "Edit Explore Category"
                : "New Explore Category"}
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
          <FloatingLabelInput
            name="name"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="Category name (e.g. Fashion & Apparel)"
            required
          />

          <div>
            <FloatingLabelInput
              name="slug"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="URL slug (e.g. fashion-apparel)"
              required
            />
            <p className="dash-caption mt-1 font-mono">
              /explore/{normalizeExploreCategorySlug(slug || name) || "slug"}
            </p>
          </div>

          <FloatingLabelSelect
            name="icon"
            value={icon}
            onChange={(val) => setIcon(String(val))}
            placeholder="Pill icon"
            options={iconOptions}
          />

          <FloatingLabelInput
            name="imageUrl"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Cover image URL (optional, https://...)"
          />

          <FloatingLabelTextarea
            name="description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
          />

          <label className="flex items-center justify-between gap-3 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] cursor-pointer">
            <div>
              <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                Visible on Explore
              </p>
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                Hidden categories are excluded from public discovery pills.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded-[4px] border border-[var(--dash-border-strong)] accent-[var(--dash-brand)] cursor-pointer"
            />
          </label>

          {error && (
            <p className="text-[12px] font-medium text-[var(--dash-danger)]">
              {error}
            </p>
          )}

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
                  {target.mode === "edit" ? "Save changes" : "Create category"}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
