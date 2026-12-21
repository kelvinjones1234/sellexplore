"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { Loader2Icon, XIcon } from "@/src/components/icons";
import {
  isValidTemplateSlug,
  normalizeTemplateSlug,
  type AdminTemplateCategoryDTO,
} from "@/src/lib/admin/templates-shared";

const subscribeHydration = () => () => {};

export type TemplateCategoryModalTarget =
  | { mode: "create" }
  | { mode: "edit"; category: AdminTemplateCategoryDTO }
  | null;

interface TemplateCategoryModalProps {
  target: TemplateCategoryModalTarget;
  onClose: () => void;
  onSaved: (
    mode: "create" | "edit",
    category: AdminTemplateCategoryDTO,
  ) => void;
}

export default function TemplateCategoryModal({
  target,
  onClose,
  onSaved,
}: TemplateCategoryModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !target) return null;

  const modalKey =
    target.mode === "edit" ? `edit-${target.category.id}` : "create";

  return (
    <TemplateCategoryModalDialog
      key={modalKey}
      target={target}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function TemplateCategoryModalDialog({
  target,
  onClose,
  onSaved,
}: {
  target: NonNullable<TemplateCategoryModalTarget>;
  onClose: () => void;
  onSaved: (
    mode: "create" | "edit",
    category: AdminTemplateCategoryDTO,
  ) => void;
}) {
  const initialCategory = target.mode === "edit" ? target.category : null;

  const [name, setName] = useState(initialCategory?.name ?? "");
  const [slug, setSlug] = useState(initialCategory?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(target.mode === "edit");
  const [description, setDescription] = useState(
    initialCategory?.description ?? "",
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

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(normalizeTemplateSlug(value));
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
    const normalizedSlug = normalizeTemplateSlug(slug || trimmedName);

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setError("Category name must be between 2 and 60 characters.");
      return;
    }

    if (!isValidTemplateSlug(normalizedSlug)) {
      setError(
        "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
      );
      return;
    }

    if (description.trim().length > 240) {
      setError("Description must be 240 characters or fewer.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const endpoint =
        target.mode === "edit"
          ? `/api/admin/templates/categories/${target.category.id}`
          : "/api/admin/templates/categories";

      const res = await fetch(endpoint, {
        method: target.mode === "edit" ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          slug: normalizedSlug,
          description: description.trim() || null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        category?: AdminTemplateCategoryDTO;
        error?: string;
      } | null;

      if (!res.ok || !payload?.category) {
        throw new Error(payload?.error || "Unable to save template category.");
      }

      onSaved(target.mode, payload.category);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save template category.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-category-modal-title"
        className="relative z-10 w-full max-w-md max-h-[92dvh] flex flex-col bg-[var(--dash-surface)] rounded-t-[20px] sm:rounded-[16px] border border-[var(--dash-border-strong)] shadow-xl overflow-hidden"
      >
        <div className="px-5 pt-3 sm:pt-5 pb-3.5 border-b border-[var(--dash-border)] shrink-0">
          <div
            aria-hidden="true"
            className="sm:hidden w-9 h-1 rounded-full bg-[var(--dash-border-strong)] mx-auto mb-3"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="dash-overline">Template Catalog</p>
              <h2
                id="template-category-modal-title"
                className="dash-section-title mt-0.5 truncate"
              >
                {target.mode === "edit" ? "Edit category" : "New category"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close modal"
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 -mr-2 -mt-1.5 sm:mr-0 sm:mt-0 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form
          id="admin-template-category-form"
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4"
        >
          {error && (
            <div
              role="alert"
              className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)]"
            >
              <p className="text-[12.5px] font-medium text-[var(--dash-ink)]">
                {error}
              </p>
            </div>
          )}

          <FloatingLabelInput
            name="template-category-name"
            placeholder="Category name (e.g. Fashion & Beauty)"
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            required
          />

          <div className="space-y-1.5">
            <FloatingLabelInput
              name="template-category-slug"
              placeholder="URL slug (e.g. fashion-beauty)"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              required
            />
            <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
              Used in gallery filters and URLs — lowercase letters and hyphens
              only.
            </p>
          </div>

          <FloatingLabelTextarea
            name="template-category-description"
            placeholder="Optional description (240 chars max)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </form>

        <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="admin-template-category-form"
            disabled={isSubmitting}
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting && <Loader2Icon className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {target.mode === "edit" ? "Save category" : "Create category"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
