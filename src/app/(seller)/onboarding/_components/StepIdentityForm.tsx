"use client";

import React from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  GlobeIcon,
  Loader2Icon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";

export type SlugCheckStatus = "idle" | "checking" | "available" | "unavailable";

interface StepIdentityFormProps {
  storeName: string;
  slug: string;
  slugManuallyEdited: boolean;
  suggestedSlug: string;
  previewDomain: string;
  slugStatus: SlugCheckStatus;
  slugStatusReason: string | null;
  storeNameError?: string;
  slugError?: string;
  onStoreNameChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSlugChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onUseSuggestedSlug: () => void;
  onContinue: () => void;
}

export function StepIdentityForm({
  storeName,
  slug,
  slugManuallyEdited,
  suggestedSlug,
  previewDomain,
  slugStatus,
  slugStatusReason,
  storeNameError,
  slugError,
  onStoreNameChange,
  onSlugChange,
  onUseSuggestedSlug,
  onContinue,
}: StepIdentityFormProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onContinue();
      }}
      noValidate
      className="space-y-5"
    >
      <div>
        <p className="hidden lg:block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-brand-primary)] tabular-nums">
          Step 1 of 3
        </p>
        <h2 className="lg:mt-1 text-[21px] sm:text-[24px] font-semibold tracking-[-0.035em] leading-[1.18] text-[var(--dash-ink)]">
          Name your store
        </h2>
        <p className="mt-1 text-[13.5px] text-[var(--dash-ink-tertiary)] leading-[1.45]">
          Choose your brand name and claim a clean link buyers will remember.
        </p>
      </div>

      <div className="space-y-4">
        <FloatingLabelInput
          id="store-name-input"
          type="text"
          name="storeName"
          value={storeName}
          onChange={onStoreNameChange}
          placeholder="Store Name (e.g. Eko Atelier)"
          error={storeNameError}
          className="!text-[16px] sm:!text-sm"
          required
        />

        <div className="space-y-2.5">
          <FloatingLabelInput
            id="store-slug-input"
            type="text"
            name="slug"
            value={slug}
            onChange={onSlugChange}
            placeholder="Storefront Link"
            error={slugError}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="!text-[16px] sm:!text-sm"
          />

          {slugManuallyEdited && suggestedSlug && suggestedSlug !== slug && (
            <button
              type="button"
              onClick={onUseSuggestedSlug}
              className="min-h-[32px] max-w-full px-1 py-1 text-[11.5px] font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors cursor-pointer truncate block"
            >
              Use suggested: {suggestedSlug}
            </button>
          )}

          {/* Borderless Live Storefront URL Card */}
          <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] px-3.5 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 text-[10.5px] font-medium uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
                <GlobeIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span className="truncate">Live storefront URL</span>
              </div>

              {slugStatus === "checking" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] text-[10.5px] font-medium leading-none shrink-0">
                  <Loader2Icon
                    className="w-3 h-3 animate-spin"
                    strokeWidth={1.8}
                  />
                  <span>Checking...</span>
                </span>
              )}

              {slugStatus === "available" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-success-soft)] text-[var(--dash-success)] text-[10.5px] font-semibold leading-none shrink-0">
                  <CheckCircle2Icon className="w-3 h-3" strokeWidth={1.8} />
                  <span>Available</span>
                </span>
              )}

              {slugStatus === "unavailable" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] text-[10.5px] font-semibold leading-none shrink-0">
                  <AlertCircleIcon className="w-3 h-3" strokeWidth={1.8} />
                  <span>Unavailable</span>
                </span>
              )}
            </div>

            <p className="text-[13px] tracking-[-0.01em] leading-[1.35] break-all">
              <span className="text-[var(--dash-ink-muted)] font-normal">
                https://
              </span>
              <span className="font-semibold text-[var(--dash-ink)]">
                {previewDomain}
              </span>
            </p>

            {slugStatus === "unavailable" && slugStatusReason && (
              <p
                role="alert"
                className="text-[10.5px] leading-[1.35] tracking-[-0.005em] text-[var(--dash-danger)]"
              >
                {slugStatusReason}
              </p>
            )}
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={slugStatus === "checking"}
        className="btn-brand-pill w-full min-h-[48px] px-6 text-[14px] font-medium tracking-[-0.015em] hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
      >
        <span>Continue</span>
      </button>
    </form>
  );
}
