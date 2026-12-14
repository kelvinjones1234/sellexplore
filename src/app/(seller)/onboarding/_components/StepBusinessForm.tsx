"use client";

import React from "react";
import {
  AlertCircleIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";

interface SelectOption {
  value: string;
  label: string;
}

interface StepBusinessFieldErrors {
  nicheId?: string;
  location?: string;
  whatsapp?: string;
  form?: string;
}

interface StepBusinessFormProps {
  storeName: string;
  previewDomain: string;
  nicheId: string;
  location: string;
  whatsapp: string;
  whatsappPreview: string | null;
  nicheOptions: SelectOption[];
  locationOptions: SelectOption[];
  isFetchingNiches: boolean;
  nichesEmpty: boolean;
  nichesError: string | null;
  isSubmitting: boolean;
  fieldErrors: StepBusinessFieldErrors;
  onNicheChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onWhatsappChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRetryNiches: () => void;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function StepBusinessForm({
  storeName,
  previewDomain,
  nicheId,
  location,
  whatsapp,
  whatsappPreview,
  nicheOptions,
  locationOptions,
  isFetchingNiches,
  nichesEmpty,
  nichesError,
  isSubmitting,
  fieldErrors,
  onNicheChange,
  onLocationChange,
  onWhatsappChange,
  onRetryNiches,
  onBack,
  onSubmit,
}: StepBusinessFormProps) {
  const displayStoreName = storeName.trim() || "Your store";
  const monogram = displayStoreName.charAt(0).toUpperCase();

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div>
        <p className="hidden lg:block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-brand-primary)] tabular-nums">
          Step 2 of 3
        </p>
        <h2 className="lg:mt-1 text-[21px] sm:text-[24px] font-semibold tracking-[-0.035em] leading-[1.18] text-[var(--dash-ink)]">
          Business &amp; contact details
        </h2>
        <p className="mt-1 text-[13.5px] text-[var(--dash-ink-tertiary)] leading-[1.45]">
          Help shoppers discover your store and reach you on WhatsApp.
        </p>
      </div>

      {/* Compact Step 1 Summary Strip */}
      <div className="rounded-[12px] bg-[var(--dash-surface-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
              {displayStoreName}
            </p>
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
              https://{previewDomain}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="min-h-[36px] px-2.5 rounded-full text-[12px] font-medium text-[var(--color-brand-primary)] hover:bg-[var(--dash-surface)] transition-[background-color] duration-150 cursor-pointer shrink-0 disabled:opacity-60"
        >
          Edit
        </button>
      </div>

      {fieldErrors.form && (
        <div
          role="alert"
          className="rounded-[12px] bg-[var(--dash-danger-soft)] px-3.5 py-2.5 flex items-start gap-2 text-[11px] leading-[1.35] text-[var(--dash-danger)]"
        >
          <AlertCircleIcon
            className="w-3.5 h-3.5 shrink-0 mt-0.5"
            strokeWidth={1.8}
          />
          <span className="min-w-0">{fieldErrors.form}</span>
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <FloatingLabelSelect
            name="nicheId"
            value={nicheId}
            onChange={(val) => onNicheChange(String(val))}
            placeholder={
              isFetchingNiches
                ? "Loading business niches..."
                : nichesEmpty
                  ? "No niches available"
                  : "Select a Business Niche"
            }
            options={nicheOptions}
            disabled={isFetchingNiches || isSubmitting}
            error={fieldErrors.nicheId}
          />

          {(nichesError || (!isFetchingNiches && nichesEmpty)) && (
            <div className="rounded-[12px] bg-[var(--dash-danger-soft)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-[11px] leading-[1.35] text-[var(--dash-danger)]">
                {nichesError || "Unable to load business niches."}
              </p>
              <button
                type="button"
                onClick={onRetryNiches}
                disabled={isFetchingNiches}
                className="dash-btn-secondary min-h-[40px] px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <RefreshCwIcon
                  className={`w-3.5 h-3.5 ${
                    isFetchingNiches ? "animate-spin" : ""
                  }`}
                  strokeWidth={1.75}
                />
                <span>Retry loading niches</span>
              </button>
            </div>
          )}
        </div>

        <FloatingLabelSelect
          name="location"
          value={location}
          onChange={(val) => onLocationChange(String(val))}
          placeholder="Select Your State"
          options={locationOptions}
          disabled={isSubmitting}
          error={fieldErrors.location}
        />

        <div className="space-y-1.5">
          <FloatingLabelInput
            id="whatsapp-input"
            type="tel"
            inputMode="tel"
            name="whatsapp"
            value={whatsapp}
            onChange={onWhatsappChange}
            placeholder="WhatsApp Number (Optional)"
            disabled={isSubmitting}
            error={fieldErrors.whatsapp}
            className="!text-[16px] sm:!text-sm"
          />
          {whatsappPreview && !fieldErrors.whatsapp ? (
            <p className="text-[11px] leading-[1.35] text-[var(--dash-success)] tabular-nums px-0.5">
              WhatsApp link ready: wa.me/{whatsappPreview}
            </p>
          ) : (
            <p className="text-[11px] leading-[1.35] text-[var(--dash-ink-tertiary)] px-0.5">
              e.g. 0801 234 5678 &mdash; for buyer updates and 1-tap WhatsApp
              checkout.
            </p>
          )}
        </div>
      </div>

      <div className="pt-1">
        <button
          type="submit"
          disabled={isSubmitting || isFetchingNiches || nichesEmpty}
          className="btn-brand-pill w-full min-h-[48px] px-5 text-[14px] font-medium tracking-[-0.015em] hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2Icon className="w-4 h-4 animate-spin" strokeWidth={1.8} />
              <span>Creating store...</span>
            </>
          ) : (
            <span>Create my store</span>
          )}
        </button>
      </div>
    </form>
  );
}
