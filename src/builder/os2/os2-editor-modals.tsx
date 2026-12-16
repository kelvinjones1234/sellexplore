"use client";

import React from "react";
import Link from "next/link";
import { LockIcon, XIcon } from "@/src/components/icons";
import {
  AUTOSAVE_COPY,
  AUTOSAVE_DOT_COLOR,
  type AutosaveStatus,
} from "./os2-editor-constants";

export function AutosaveIndicator({
  status,
  isLocked = false,
}: {
  status: AutosaveStatus;
  isLocked?: boolean;
}) {
  const pulse = !isLocked && (status === "saving" || status === "unsaved");
  const label =
    isLocked && status === "unsaved"
      ? "Upgrade to save"
      : AUTOSAVE_COPY[status];

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] whitespace-nowrap">
      <span
        className={`w-2 h-2 rounded-full inline-block shrink-0 ${pulse ? "animate-pulse" : ""}`}
        style={{ backgroundColor: AUTOSAVE_DOT_COLOR[status] }}
      />
      <span>{label}</span>
    </span>
  );
}

export function OS2CreateCustomPageModal({
  isOpen,
  newPageTitle,
  newPageSlug,
  creatingPage,
  onTitleChange,
  onSlugChange,
  onSubmit,
  onClose,
}: {
  isOpen: boolean;
  newPageTitle: string;
  newPageSlug: string;
  creatingPage: boolean;
  onTitleChange: (title: string) => void;
  onSlugChange: (slug: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onClick={onClose}
      />
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md rounded-t-[18px] sm:rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-3.5 shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-semibold text-[var(--dash-ink)]">
            Create Custom Page
          </h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            Page Title
          </span>
          <input
            type="text"
            required
            value={newPageTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Lookbook"
            className="w-full h-10 sm:h-9 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[12.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            URL Slug (/pages/...)
          </span>
          <input
            type="text"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            value={newPageSlug}
            onChange={(e) => onSlugChange(e.target.value)}
            placeholder="lookbook"
            className="w-full h-10 sm:h-9 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[12.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={creatingPage}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {creatingPage ? "Creating…" : "Create Page"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function OS2ProUpgradeModal({
  isOpen,
  themeName,
  isPublishedProLocked,
  onClose,
}: {
  isOpen: boolean;
  themeName: string;
  isPublishedProLocked: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-md rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] p-5 sm:p-6 space-y-4 text-center shadow-xl"
      >
        <div className="w-11 h-11 mx-auto rounded-full bg-[var(--dash-brand)] text-white flex items-center justify-center">
          <LockIcon className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <p className="dash-overline">Pro Theme</p>
          <h3 className="text-[16px] font-semibold text-[var(--dash-ink)]">
            {isPublishedProLocked
              ? `Upgrade to edit & republish ${themeName}`
              : `Upgrade to publish ${themeName}`}
          </h3>
          <p className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
            {isPublishedProLocked
              ? "Your Grow or Pro plan expired. Live shoppers currently see Default Template while your Pro theme customizations stay preserved. Upgrade to resume saving and publishing."
              : "Your draft customizations are safely saved and previewable. Upgrade to a Grow or Pro plan to publish this Pro theme live."}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <Link
            href="/dashboard/subscription"
            className="min-h-[44px] sm:min-h-0 sm:h-10 px-5 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12.5px] font-semibold inline-flex items-center justify-center"
          >
            View Plans &amp; Upgrade
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-0 sm:h-10 px-5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] font-medium text-[var(--dash-ink)] cursor-pointer"
          >
            {isPublishedProLocked ? "Close" : "Keep Editing Draft"}
          </button>
        </div>
      </div>
    </div>
  );
}
