"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2Icon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  GlobeIcon,
  LayersIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  MailIcon,
  PackageIcon,
} from "@/src/components/icons";
import { getStoreDomain } from "@/src/lib/site";

interface CreatedStoreSummary {
  id: string;
  store_name: string;
  slug: string;
}

interface StepLaunchCompleteProps {
  createdStore: CreatedStoreSummary;
  userEmail: string;
  emailVerified: boolean;
  copiedStoreUrl: boolean;
  isResendingEmail: boolean;
  resendCooldown: number;
  resendFeedback: string | null;
  resendError: string | null;
  onCopyStoreUrl: () => void;
  onResendVerification: () => void;
}

export function StepLaunchComplete({
  createdStore,
  userEmail,
  emailVerified,
  copiedStoreUrl,
  isResendingEmail,
  resendCooldown,
  resendFeedback,
  resendError,
  onCopyStoreUrl,
  onResendVerification,
}: StepLaunchCompleteProps) {
  const domain = getStoreDomain(createdStore.slug);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="w-11 h-11 rounded-full bg-[var(--dash-success-soft)] text-[var(--dash-success)] flex items-center justify-center">
          <CheckCircle2Icon className="w-5 h-5" strokeWidth={1.9} />
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--dash-success)] pt-1">
          Store live
        </p>
        <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.035em] leading-[1.16] text-[var(--dash-ink)]">
          {createdStore.store_name} is ready
        </h2>
        <p className="text-[13.5px] text-[var(--dash-ink-tertiary)] leading-[1.45]">
          Your storefront is live. Pick your first step below to start selling.
        </p>
      </div>

      {/* Live Storefront Link Card */}
      <div className="rounded-[14px] bg-[var(--dash-surface-subtle)] p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
            <GlobeIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
            <span>Your storefront link</span>
          </p>
          <p className="mt-1 text-[13px] tracking-[-0.01em] leading-[1.35] break-all">
            <span className="text-[var(--dash-ink-muted)] font-normal">
              https://
            </span>
            <span className="font-semibold text-[var(--dash-ink)]">
              {domain}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onCopyStoreUrl}
          className="shrink-0 min-h-[40px] px-3.5 rounded-full bg-white text-[var(--dash-ink)] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
        >
          {copiedStoreUrl ? (
            <>
              <CheckIcon
                className="w-3.5 h-3.5 text-[var(--dash-success)]"
                strokeWidth={2}
              />
              <span>Copied</span>
            </>
          ) : (
            <>
              <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Email Verification Reminder */}
      {!emailVerified && (
        <div className="rounded-[14px] bg-[var(--dash-surface-subtle)] p-3.5 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <span className="w-8 h-8 rounded-full bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
              <MailIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[var(--dash-ink)]">
                Verify your email
              </p>
              <p className="text-[12px] text-[var(--dash-ink-secondary)] mt-0.5 leading-[1.4]">
                Check your inbox and spam folder at{" "}
                <span className="font-medium text-[var(--dash-ink)] break-all">
                  {userEmail}
                </span>{" "}
                to unlock payouts and account alerts.
              </p>
            </div>
          </div>

          {resendFeedback && (
            <p className="text-[11px] leading-[1.35] font-medium text-[var(--dash-success)]">
              {resendFeedback}
            </p>
          )}
          {resendError && (
            <p
              role="alert"
              className="text-[10.5px] leading-[1.35] font-medium text-[var(--dash-danger)]"
            >
              {resendError}
            </p>
          )}

          <button
            type="button"
            onClick={onResendVerification}
            disabled={isResendingEmail || resendCooldown > 0}
            className="min-h-[40px] px-3.5 rounded-full bg-white text-[var(--dash-ink)] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[var(--dash-surface-inset)] tabular-nums active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--dash-brand)]"
          >
            {isResendingEmail ? (
              <>
                <Loader2Icon
                  className="w-3.5 h-3.5 animate-spin"
                  strokeWidth={1.75}
                />
                <span>Sending...</span>
              </>
            ) : resendCooldown > 0 ? (
              <span>Resend in {resendCooldown}s</span>
            ) : (
              <span>Resend verification email</span>
            )}
          </button>
        </div>
      )}

      {/* Next Moves */}
      <div className="space-y-3 pt-1">
        <Link
          href="/dashboard/product/add-product"
          className="btn-brand-pill w-full min-h-[48px] px-5 text-[14px] font-medium hover:bg-[var(--color-brand-hover)] flex items-center justify-center gap-2.5 active:scale-[0.96] transition-[transform,background-color] duration-150"
        >
          <PackageIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span className="truncate">Add your first product</span>
        </Link>

        <div className="rounded-[14px] bg-[var(--dash-surface-subtle)] divide-y divide-[var(--dash-border)] overflow-hidden">
          <Link
            href="/dashboard/wholesale"
            className="min-h-[56px] px-3.5 py-2.5 hover:bg-[var(--dash-surface-inset)]/70 flex items-center justify-between gap-3 active:scale-[0.99] transition-[background-color,transform] duration-150"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-white text-[var(--dash-ink-secondary)] flex items-center justify-center shrink-0">
                <LayersIcon className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                  Clone from a wholesaler
                </p>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                  Import ready-to-sell catalog items
                </p>
              </div>
            </div>
            <ChevronRightIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.8}
            />
          </Link>

          <Link
            href="/dashboard/overview"
            className="min-h-[56px] px-3.5 py-2.5 hover:bg-[var(--dash-surface-inset)]/70 flex items-center justify-between gap-3 active:scale-[0.99] transition-[background-color,transform] duration-150"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-white text-[var(--dash-ink-secondary)] flex items-center justify-center shrink-0">
                <LayoutDashboardIcon className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                  Go to dashboard
                </p>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                  Manage orders, themes, and payouts
                </p>
              </div>
            </div>
            <ChevronRightIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.8}
            />
          </Link>

          <Link
            href="/dashboard/get-started"
            className="min-h-[56px] px-3.5 py-2.5 hover:bg-[var(--dash-surface-inset)]/70 flex items-center justify-between gap-3 active:scale-[0.99] transition-[background-color,transform] duration-150"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-8 h-8 rounded-full bg-white text-[var(--dash-ink-secondary)] flex items-center justify-center shrink-0">
                <CheckCircle2Icon className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                  View setup checklist
                </p>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                  Track all store launch milestones
                </p>
              </div>
            </div>
            <ChevronRightIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.8}
            />
          </Link>
        </div>
      </div>
    </div>
  );
}
