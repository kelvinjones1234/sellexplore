"use client";

import React from "react";
import Link from "next/link";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  Loader2Icon,
} from "@/src/components/icons";
import { formatCountdown } from "@/src/lib/auth/password-recovery-state";
import { AuthInboxShell } from "./auth-inbox-shell";

export interface CheckInboxActionLink {
  href: string;
  label: string;
  emphasis?: "primary" | "muted";
}

export interface CheckInboxViewProps {
  heading?: string;
  description: React.ReactNode;
  helperText: string;
  sendFailedNotice?: string | null;
  feedbackMessage?: string | null;
  errorMessage?: string | null;
  showEmailInput?: boolean;
  emailInput: string;
  onEmailChange: (value: string) => void;
  emailError?: string;
  isResending: boolean;
  cooldown: number;
  onSubmit: (e: React.FormEvent) => void;
  sendingLabel?: string;
  resendLabel: string;
  resendCooldownPrefix: string;
  secondaryActions: CheckInboxActionLink[];
}

/**
 * Shared check-inbox view with live resend countdown, status/error banners,
 * optional fallback email field, and secondary navigation links.
 */
export function CheckInboxView({
  heading = "Check your inbox",
  description,
  helperText,
  sendFailedNotice,
  feedbackMessage,
  errorMessage,
  showEmailInput = false,
  emailInput,
  onEmailChange,
  emailError,
  isResending,
  cooldown,
  onSubmit,
  sendingLabel = "Sending link...",
  resendLabel,
  resendCooldownPrefix,
  secondaryActions,
}: CheckInboxViewProps) {
  return (
    <AuthInboxShell>
      <div className="space-y-5 min-w-0">
        <div className="space-y-3 min-w-0">
          <div className="space-y-2 min-w-0">
            <h1 className="type-heading-lg text-[var(--color-hero-dark-orange)]">
              {heading}
            </h1>

            <p className="type-body text-[var(--color-slate-ink)]">
              {description}
            </p>

            <p className="type-body-sm text-[var(--color-muted-gray)] text-pretty">
              {helperText}
            </p>
          </div>
        </div>

        {sendFailedNotice && (
          <div
            role="alert"
            className="rounded-[12px] bg-[var(--dash-danger-soft)] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{sendFailedNotice}</span>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[12px] bg-[var(--dash-success-soft)] border border-[#c3dfd2] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-success)]"
          >
            <CheckCircle2Icon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{feedbackMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-[12px] bg-[var(--dash-danger-soft)] px-3.5 py-2.5 flex items-start gap-2.5 text-[13px] text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.75}
            />
            <span className="min-w-0 leading-[1.4]">{errorMessage}</span>
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="space-y-3">
          {showEmailInput && (
            <FloatingLabelInput
              type="email"
              name="email"
              autoComplete="email"
              required
              disabled={isResending}
              value={emailInput}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="Email Address"
              error={emailError}
              className="!text-[16px] sm:!text-sm"
            />
          )}

          <button
            type="submit"
            disabled={isResending || cooldown > 0}
            className="btn-brand-pill w-full min-h-[48px] px-5 type-body font-medium hover:bg-[var(--color-brand-hover)] inline-flex items-center justify-center gap-2 active:enabled:scale-[0.96] motion-reduce:active:scale-100 transition-[transform,background-color] duration-150 disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)]"
          >
            {isResending ? (
              <>
                <Loader2Icon
                  className="w-4 h-4 animate-spin motion-reduce:animate-none"
                  strokeWidth={1.75}
                />
                <span>{sendingLabel}</span>
              </>
            ) : cooldown > 0 ? (
              <span>
                {resendCooldownPrefix}{" "}
                <span className="tabular-nums">
                  {formatCountdown(cooldown)}
                </span>
              </span>
            ) : (
              <span>{resendLabel}</span>
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-[var(--color-faint-border)] flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {secondaryActions.map((action) => (
            <Link
              key={`${action.href}:${action.label}`}
              href={action.href}
              className={`min-h-[44px] px-2 inline-flex items-center text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand-primary)] rounded-full ${
                action.emphasis === "muted"
                  ? "text-[var(--color-muted-gray)] hover:text-[var(--color-slate-ink)]"
                  : "text-[var(--color-slate-ink)] hover:text-[var(--color-brand-primary)]"
              }`}
            >
              {action.label}
            </Link>
          ))}
        </div>
      </div>
    </AuthInboxShell>
  );
}
