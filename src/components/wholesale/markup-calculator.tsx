"use client";

import React from "react";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  PackageIcon,
  PercentIcon,
  TrendingUpIcon,
} from "@/src/components/icons";
import { formatNgn } from "@/src/lib/wholesale/format";
import {
  computeResellerPrice,
  validateMarkupConfig,
  WHOLESALE_ROUND_TO_OPTIONS,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";

export interface MarkupPreviewSample {
  id: string;
  name: string;
  wholesalePrice: number;
  thumbnailUrl?: string | null;
}

export interface WholesaleMarkupCalculatorProps {
  markupType: WholesaleMarkupType;
  markupValue: string;
  roundTo: WholesaleRoundTo;
  onMarkupTypeChange: (nextType: WholesaleMarkupType) => void;
  onMarkupValueChange: (nextValue: string) => void;
  onRoundToChange: (nextRoundTo: WholesaleRoundTo) => void;
  sampleProducts: readonly MarkupPreviewSample[];
  disabled?: boolean;
}

const FIXED_PRESETS = ["1000", "2500", "5000"] as const;
const PERCENT_PRESETS = ["15", "25", "40"] as const;

const ROUND_LABELS: Record<WholesaleRoundTo, string> = {
  0: "Exact",
  100: "Nearest ₦100",
  500: "Nearest ₦500",
  1000: "Nearest ₦1,000",
};

/**
 * Reusable reseller markup calculator + live 2-item Wholesale -> Retail -> Profit
 * preview card. Designed for mobile-first 360px+ viewports with solid surfaces.
 */
export function WholesaleMarkupCalculator({
  markupType,
  markupValue,
  roundTo,
  onMarkupTypeChange,
  onMarkupValueChange,
  onRoundToChange,
  sampleProducts,
  disabled = false,
}: WholesaleMarkupCalculatorProps) {
  const trimmedInput = markupValue.trim();
  const validation =
    trimmedInput.length === 0
      ? {
          valid: false as const,
          reason: "Enter a markup amount (0 or higher) to preview your prices.",
        }
      : validateMarkupConfig({
          markupType,
          markupValue: trimmedInput,
          roundTo,
        });

  const presets = markupType === "FIXED" ? FIXED_PRESETS : PERCENT_PRESETS;
  const visibleSamples = sampleProducts.slice(0, 2);

  return (
    <div className="space-y-4 min-w-0">
      {/* 1. Segmented Mode Toggle: +₦ Fixed vs +% Percent */}
      <div className="space-y-1.5">
        <span className="block text-[12px] font-medium tracking-[-0.014em] text-[var(--dash-ink-secondary,#332f2d)]">
          Markup rule
        </span>
        <div
          role="radiogroup"
          aria-label="Markup type"
          className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--dash-surface-inset,#f2f4f5)] border border-[var(--dash-border,#ebebeb)]"
        >
          <button
            type="button"
            role="radio"
            aria-checked={markupType === "FIXED"}
            disabled={disabled}
            onClick={() => onMarkupTypeChange("FIXED")}
            className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full text-[13px] font-medium tracking-[-0.014em] inline-flex items-center justify-center gap-1.5 transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand,#BC5633)] ${
              markupType === "FIXED"
                ? "bg-[var(--dash-surface,#ffffff)] text-[var(--dash-ink,#000000)] shadow-[var(--dash-shadow-card,0_1px_2px_rgba(0,0,0,0.06))]"
                : "bg-transparent text-[var(--dash-ink-tertiary,#787574)] hover:text-[var(--dash-ink,#000000)]"
            }`}
          >
            <span className="tabular-nums">+₦</span>
            <span>Fixed</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={markupType === "PERCENT"}
            disabled={disabled}
            onClick={() => onMarkupTypeChange("PERCENT")}
            className={`min-h-[40px] sm:min-h-[36px] px-3 rounded-full text-[13px] font-medium tracking-[-0.014em] inline-flex items-center justify-center gap-1.5 transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand,#BC5633)] ${
              markupType === "PERCENT"
                ? "bg-[var(--dash-surface,#ffffff)] text-[var(--dash-ink,#000000)] shadow-[var(--dash-shadow-card,0_1px_2px_rgba(0,0,0,0.06))]"
                : "bg-transparent text-[var(--dash-ink-tertiary,#787574)] hover:text-[var(--dash-ink,#000000)]"
            }`}
          >
            <PercentIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Percent</span>
          </button>
        </div>
      </div>

      {/* 2. Numeric Input + Quick Presets */}
      <div className="space-y-2">
        <label
          htmlFor="wholesale-markup-input"
          className="block text-[12px] font-medium tracking-[-0.014em] text-[var(--dash-ink-secondary,#332f2d)]"
        >
          {markupType === "FIXED"
            ? "Amount added per item (₦)"
            : "Percentage markup (%)"}
        </label>

        <div
          className={`flex items-center min-h-[44px] sm:min-h-[40px] rounded-[10px] bg-[var(--dash-surface,#ffffff)] border px-3.5 gap-2 transition-[border-color,box-shadow] duration-150 ${
            !validation.valid
              ? "border-[var(--dash-danger,#c83232)] focus-within:ring-2 focus-within:ring-[var(--dash-danger,#c83232)]/15"
              : "border-[var(--dash-border-strong,#d1d5db)] focus-within:border-[var(--dash-brand,#BC5633)] focus-within:ring-2 focus-within:ring-[var(--dash-brand,#BC5633)]/15"
          }`}
        >
          {markupType === "FIXED" && (
            <span className="text-[14px] font-medium text-[var(--dash-ink-tertiary,#787574)] tabular-nums select-none">
              +₦
            </span>
          )}
          <input
            id="wholesale-markup-input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            disabled={disabled}
            value={markupValue}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^0-9.]/g, "");
              const parts = raw.split(".");
              const cleaned =
                parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : raw;
              onMarkupValueChange(cleaned);
            }}
            placeholder={markupType === "FIXED" ? "2000" : "25"}
            aria-invalid={!validation.valid}
            className="w-full min-w-0 bg-transparent text-[16px] sm:text-[14.5px] font-medium tabular-nums text-[var(--dash-ink,#000000)] placeholder:text-[var(--dash-ink-muted,#9ca3af)] focus:outline-none py-1.5 disabled:opacity-60"
          />
          {markupType === "PERCENT" && (
            <span className="text-[14px] font-medium text-[var(--dash-ink-tertiary,#787574)] tabular-nums select-none">
              %
            </span>
          )}
        </div>

        {/* Quick-fill chips */}
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => {
            const isActive = trimmedInput === preset;
            const label =
              markupType === "FIXED"
                ? `+${formatNgn(Number(preset))}`
                : `+${preset}%`;
            return (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => onMarkupValueChange(preset)}
                className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-full border text-[12px] font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand,#BC5633)] ${
                  isActive
                    ? "bg-[var(--dash-brand-soft,#faf0ec)] border-[var(--dash-brand,#BC5633)] text-[var(--dash-brand,#BC5633)]"
                    : "bg-[var(--dash-surface,#ffffff)] border-[var(--dash-border,#ebebeb)] text-[var(--dash-ink-secondary,#332f2d)] hover:border-[var(--dash-border-strong,#d1d5db)]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {!validation.valid && (
          <p
            role="alert"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-danger,#c83232)]"
          >
            <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{validation.reason}</span>
          </p>
        )}
      </div>

      {/* 3. Rounding Selector */}
      <div className="space-y-1.5">
        <span className="block text-[12px] font-medium tracking-[-0.014em] text-[var(--dash-ink-secondary,#332f2d)]">
          Price rounding
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {WHOLESALE_ROUND_TO_OPTIONS.map((option) => {
            const isActive = roundTo === option;
            return (
              <button
                key={option}
                type="button"
                disabled={disabled}
                aria-pressed={isActive}
                onClick={() => onRoundToChange(option)}
                className={`min-h-[40px] sm:min-h-[36px] px-2.5 rounded-[10px] border text-[12px] font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand,#BC5633)] ${
                  isActive
                    ? "bg-[var(--dash-brand-soft,#faf0ec)] border-[var(--dash-brand,#BC5633)] text-[var(--dash-brand,#BC5633)]"
                    : "bg-[var(--dash-surface,#ffffff)] border-[var(--dash-border,#ebebeb)] text-[var(--dash-ink-secondary,#332f2d)] hover:border-[var(--dash-border-strong,#d1d5db)]"
                }`}
              >
                {ROUND_LABELS[option]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Live Before -> After Price Preview (2 Sample Products, flat divided list) */}
      {visibleSamples.length > 0 && (
        <div className="rounded-[12px] bg-[var(--dash-surface,#ffffff)] border border-[var(--dash-border,#ebebeb)] p-3.5 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-[-0.014em] text-[var(--dash-ink,#000000)]">
              <TrendingUpIcon
                className="w-3.5 h-3.5 text-[var(--dash-brand,#BC5633)] shrink-0"
                aria-hidden="true"
              />
              <span>Live price preview</span>
            </span>
            <span className="text-[11px] font-normal text-[var(--dash-ink-tertiary,#787574)] truncate">
              Wholesale → Selling → Profit
            </span>
          </div>

          <div className="divide-y divide-[var(--dash-border,#ebebeb)]">
            {visibleSamples.map((item) => {
              let retailPrice: number | null = null;
              let profit: number | null = null;
              let previewError: string | null = null;

              if (validation.valid) {
                try {
                  retailPrice = computeResellerPrice(
                    item.wholesalePrice,
                    validation.markupType,
                    validation.markupValue,
                    validation.roundTo,
                  );
                  profit = retailPrice - item.wholesalePrice;
                } catch (err) {
                  previewError =
                    err instanceof Error
                      ? err.message
                      : "Computed price exceeds maximum limit.";
                }
              }

              return (
                <div
                  key={item.id}
                  className="py-2.5 first:pt-1 last:pb-0 flex flex-col gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-[9px] bg-[var(--dash-surface-subtle,#f8f9fa)] ring-1 ring-inset ring-black/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.name}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PackageIcon
                          className="w-4 h-4 text-[var(--dash-ink-tertiary,#787574)]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="min-w-0 flex-1 text-[13px] font-medium tracking-[-0.014em] text-[var(--dash-ink,#000000)] truncate">
                      {item.name}
                    </p>
                  </div>

                  {previewError ? (
                    <p className="text-[12px] font-medium text-[var(--dash-danger,#c83232)]">
                      {previewError}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-[12px] text-[var(--dash-ink-tertiary,#787574)] tabular-nums">
                          {formatNgn(item.wholesalePrice)}
                        </span>
                        <ArrowRightIcon
                          className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary,#787574)] shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-[13.5px] font-semibold tracking-[-0.02em] text-[var(--dash-ink,#000000)] tabular-nums">
                          {retailPrice !== null ? formatNgn(retailPrice) : "—"}
                        </span>
                      </div>

                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--dash-success-soft,#eef8f3)] border border-[var(--dash-success-border,#c3dfd2)] text-[11px] font-medium text-[var(--dash-success,#16794f)] tabular-nums shrink-0">
                        {profit !== null ? `+${formatNgn(profit)} profit` : "Enter markup"}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
