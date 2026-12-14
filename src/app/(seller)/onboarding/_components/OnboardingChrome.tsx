"use client";

import React from "react";
import { CheckIcon, GlobeIcon, StoreIcon } from "@/src/components/icons";

export type OnboardingStep = 1 | 2 | 3;

export const STEP_LABELS: Array<{
  step: OnboardingStep;
  title: string;
  subtitle: string;
}> = [
  {
    step: 1,
    title: "Store identity",
    subtitle: "Name and storefront link",
  },
  {
    step: 2,
    title: "Business & contact",
    subtitle: "Category, state, and WhatsApp",
  },
  {
    step: 3,
    title: "Launch store",
    subtitle: "Add products or go live",
  },
];

interface OnboardingMobileHeaderProps {
  step: OnboardingStep;
  progressPercent: number;
}

export function OnboardingMobileHeader({
  step,
  progressPercent,
}: OnboardingMobileHeaderProps) {
  return (
    <header className="lg:hidden bg-white px-4 pt-3.5 pb-3.5 shrink-0">
      <div className="max-w-[520px] mx-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--color-brand-primary)] text-white flex items-center justify-center shrink-0">
              <StoreIcon className="w-3.5 h-3.5" strokeWidth={1.85} />
            </span>
            <span className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)]">
              Riff
            </span>
            <span
              aria-hidden="true"
              className="w-1 h-1 rounded-full bg-[var(--dash-ink-muted)] shrink-0"
            />
            <span className="text-[12.5px] text-[var(--dash-ink-tertiary)] truncate">
              Store Setup
            </span>
          </div>

          <span className="px-2.5 py-1 rounded-full bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] text-[11px] font-medium tabular-nums shrink-0">
            Step {step} of 3
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Onboarding progress"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="grid grid-cols-3 gap-1.5 mt-3"
        >
          {STEP_LABELS.map((item) => {
            const activeOrDone = step >= item.step;
            return (
              <div
                key={item.step}
                className={`h-1 rounded-full transition-colors duration-200 ${
                  activeOrDone
                    ? "bg-[var(--color-brand-primary)]"
                    : "bg-[var(--dash-surface-inset)]"
                }`}
              />
            );
          })}
        </div>
      </div>
    </header>
  );
}

interface OnboardingDesktopRailProps {
  step: OnboardingStep;
  userFirstName: string;
  storeName: string;
  previewDomain: string;
  nicheName: string;
  location: string;
}

export function OnboardingDesktopRail({
  step,
  userFirstName,
  storeName,
  previewDomain,
  nicheName,
  location,
}: OnboardingDesktopRailProps) {
  const trimmedName = storeName.trim();
  const monogram = trimmedName ? trimmedName.charAt(0).toUpperCase() : "";

  return (
    <aside className="hidden lg:flex lg:w-[390px] xl:w-[430px] shrink-0 bg-[var(--color-hero-dark-orange)] text-white p-9 xl:p-10 flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[var(--color-brand-primary)] text-white flex items-center justify-center shrink-0">
              <StoreIcon className="w-4 h-4" strokeWidth={1.8} />
            </span>
            <span className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-[#E5CFC6] truncate">
              Riff Merchant Studio
            </span>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#3e170a] text-[#E5CFC6] text-[12px] font-medium tabular-nums shrink-0">
            Step {step} of 3
          </span>
        </div>

        <h1 className="mt-8 text-[28px] xl:text-[30px] font-semibold tracking-[-0.04em] leading-[1.12] text-white text-balance">
          {userFirstName
            ? `Set up your store, ${userFirstName}.`
            : "Launch your Riff store."}
        </h1>
        <p className="mt-3 text-[13.5px] leading-[1.5] text-[#E5CFC6] text-pretty">
          Claim your custom link, pick your niche, and start accepting online
          and WhatsApp orders in minutes.
        </p>

        {/* Connected Vertical Stepper */}
        <ol className="mt-9">
          {STEP_LABELS.map((item, idx) => {
            const isDone = step > item.step || (step === 3 && item.step === 3);
            const isCurrent = step === item.step && step !== 3;
            const isLast = idx === STEP_LABELS.length - 1;

            return (
              <li
                key={item.step}
                className="relative flex items-start gap-3.5 pb-6 last:pb-0"
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[15px] top-9 bottom-1 w-px transition-colors duration-200 ${
                      isDone ? "bg-[var(--color-brand-primary)]" : "bg-[#6b3320]"
                    }`}
                  />
                )}
                <span
                  className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-[12.5px] font-semibold tabular-nums shrink-0 transition-colors duration-200 ${
                    isDone
                      ? "bg-[var(--color-brand-primary)] text-white"
                      : isCurrent
                        ? "bg-white text-[var(--color-hero-dark-orange)]"
                        : "bg-[#3e170a] text-[#E5CFC6]"
                  }`}
                >
                  {isDone ? (
                    <CheckIcon className="w-4 h-4" strokeWidth={2.2} />
                  ) : (
                    item.step
                  )}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p
                    className={`text-[13.5px] font-semibold tracking-[-0.015em] ${
                      isCurrent || isDone ? "text-white" : "text-[#E5CFC6]/80"
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-[12px] text-[#E5CFC6]/75 mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        {/* Live Storefront Preview Card */}
        <div className="mt-8 rounded-[16px] bg-[#3e170a]/75 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#E5CFC6]/75">
              Storefront Preview
            </span>
            {step === 3 && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--color-brand-primary)] text-white text-[10px] font-semibold">
                Live
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full bg-[var(--color-brand-primary)] text-white font-semibold text-[14px] flex items-center justify-center shrink-0"
            >
              {monogram || <StoreIcon className="w-4 h-4" strokeWidth={1.8} />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-white truncate">
                {trimmedName || "Your Store Name"}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#E5CFC6]/85 truncate">
                <GlobeIcon className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                <span className="truncate">https://{previewDomain}</span>
              </p>
            </div>
          </div>

          {(nicheName || location) && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {nicheName && (
                <span className="px-2.5 py-1 rounded-full bg-[#542211] text-[11px] font-medium text-[#E5CFC6] truncate max-w-full">
                  {nicheName}
                </span>
              )}
              {location && (
                <span className="px-2.5 py-1 rounded-full bg-[#542211] text-[11px] font-medium text-[#E5CFC6] truncate max-w-full">
                  {location}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="pt-6 border-t border-[#6b3320] text-[11.5px] text-[#E5CFC6]/80">
        Live in minutes &middot; Free to launch &middot; Paystack T+1 payouts
      </div>
    </aside>
  );
}
