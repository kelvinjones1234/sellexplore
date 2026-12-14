"use client";

import React from "react";
import { Loader2Icon } from "@/src/components/icons";

export interface StickySaveBarProps {
  isDirty: boolean;
  isSaving: boolean;
  onDiscard: () => void;
  onSave: () => void;
  message?: string;
  changeCount?: number;
  saveLabel?: string;
  discardLabel?: string;
  disabled?: boolean;
}

/**
 * Sticky bottom save bar shown only while the active settings form is dirty.
 * Uses solid landing-palette `--color-hero-dark-orange` (`#542211`) surface
 * with mobile-first 44px thumb-balanced buttons.
 */
export function StickySaveBar({
  isDirty,
  isSaving,
  onDiscard,
  onSave,
  message = "You have unsaved changes.",
  changeCount,
  saveLabel = "Save changes",
  discardLabel = "Discard",
  disabled = false,
}: StickySaveBarProps) {
  if (!isDirty) return null;

  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className="sticky bottom-3 z-30 mt-4 rounded-[16px] bg-[var(--color-hero-dark-orange)] text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-[transform,opacity] duration-150 ease-out"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          aria-hidden="true"
          className="w-2 h-2 rounded-full bg-[var(--color-brand-wash)] shrink-0"
        />
        <p className="text-[13px] font-medium text-white truncate">{message}</p>
        {typeof changeCount === "number" && changeCount > 0 && (
          <span className="inline-flex items-center rounded-full bg-[var(--color-espresso-scrim)] text-[var(--color-terracotta-blush)] text-[11px] font-medium px-2.5 py-0.5 tabular-nums shrink-0">
            {changeCount} {changeCount === 1 ? "field" : "fields"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
        <button
          type="button"
          onClick={onDiscard}
          disabled={isSaving || disabled}
          className="min-h-[44px] px-4 rounded-full bg-[var(--color-espresso-scrim)] text-[var(--color-terracotta-blush)] text-[13px] font-medium hover:bg-[#2b1007] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {discardLabel}
        </button>

        <button
          type="button"
          onClick={onSave}
          disabled={isSaving || disabled}
          className="min-h-[44px] px-5 rounded-full bg-[var(--dash-brand)] text-white text-[13px] font-medium hover:bg-[var(--dash-brand-hover)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {isSaving && (
            <Loader2Icon
              className="w-4 h-4 animate-spin shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <span>{isSaving ? "Saving..." : saveLabel}</span>
        </button>
      </div>
    </div>
  );
}

export default StickySaveBar;
