"use client";

import React from "react";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  MailIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from "@/src/components/icons";
import type { EmailHealthStatus } from "@/src/lib/email/types";

interface EmailHealthStripProps {
  health: EmailHealthStatus;
  adminEmail: string;
}

export function EmailHealthStrip({
  health,
  adminEmail,
}: EmailHealthStripProps) {
  const { dailyUsage } = health;
  const nonCriticalCap = Math.max(
    1,
    dailyUsage.dailyLimit - dailyUsage.p0Reserve,
  );
  const usedPct = Math.min(
    100,
    Math.round((dailyUsage.sentToday / Math.max(1, dailyUsage.dailyLimit)) * 100),
  );
  const reserveStartPct = Math.round(
    (nonCriticalCap / Math.max(1, dailyUsage.dailyLimit)) * 100,
  );

  const remainingBadgeClasses =
    dailyUsage.nonCriticalRemaining === 0
      ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]"
      : dailyUsage.nonCriticalRemaining <= 20
        ? "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]"
        : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]";

  const missingVars: string[] = [];
  if (!health.configured) missingVars.push("BREVO_API_KEY");
  if (!health.senderConfigured) missingVars.push("BREVO_SENDER_EMAIL");

  return (
    <section aria-label="Email health and quota" className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
        {/* Daily Quota Hero Card */}
        <div className="sm:col-span-2 lg:col-span-6 dash-card p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline">Daily Quota &middot; UTC</span>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums ${remainingBadgeClasses}`}
            >
              {dailyUsage.nonCriticalRemaining} non-critical left
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="dash-metric">
                {dailyUsage.sentToday}{" "}
                <span className="text-[14px] font-medium text-[var(--dash-ink-tertiary)]">
                  / {dailyUsage.dailyLimit}
                </span>
              </p>
              <span className="tabular-nums text-[12px] font-medium text-[var(--dash-ink-tertiary)]">
                {usedPct}% used
              </span>
            </div>

            <div className="relative h-2 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${usedPct}%`,
                  backgroundColor:
                    dailyUsage.nonCriticalRemaining === 0
                      ? "var(--dash-danger)"
                      : "var(--dash-brand)",
                }}
              />
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-0.5 bg-[var(--dash-ink)]"
                style={{ left: `${reserveStartPct}%` }}
                title={`Non-critical cap (${nonCriticalCap})`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
            <span>Non-critical cap: {nonCriticalCap}</span>
            <span>{dailyUsage.p0Reserve} reserved for P0 Auth &amp; Security</span>
          </div>
        </div>

        {/* Brevo API Status Card */}
        <div className="lg:col-span-3 dash-card p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="dash-overline">Brevo API</span>
            <div className="h-8 w-8 rounded-[9px] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0">
              <MailIcon
                className="size-4 text-[var(--dash-ink-secondary)]"
                strokeWidth={1.75}
              />
            </div>
          </div>

          <div>
            {health.configured ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                <CheckCircle2Icon className="size-3.5 shrink-0" strokeWidth={2} />
                Connected
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                <XCircleIcon className="size-3.5 shrink-0" strokeWidth={2} />
                Missing Key
              </span>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--dash-ink-muted)]">
              Test recipient
            </p>
            <p
              className="text-[12.5px] font-medium text-[var(--dash-ink-secondary)] truncate mt-0.5"
              title={adminEmail}
            >
              {adminEmail}
            </p>
          </div>
        </div>

        {/* Sender Identity Card */}
        <div className="lg:col-span-3 dash-card p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="dash-overline">Sender Mode</span>
            <div className="h-8 w-8 rounded-[9px] bg-[var(--dash-surface-subtle)] flex items-center justify-center shrink-0">
              <ShieldCheckIcon
                className="size-4 text-[var(--dash-ink-secondary)]"
                strokeWidth={1.75}
              />
            </div>
          </div>

          <div>
            {!health.senderConfigured ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                <AlertCircleIcon className="size-3.5 shrink-0" strokeWidth={2} />
                Missing Sender
              </span>
            ) : health.usingFreeGmailDomain ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border-strong)]">
                <AlertTriangleIcon className="size-3.5 shrink-0" strokeWidth={2} />
                Gmail Beta
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                <ShieldCheckIcon className="size-3.5 shrink-0" strokeWidth={2} />
                Custom Domain
              </span>
            )}
          </div>

          <p className="text-[12px] leading-[1.45] text-[var(--dash-ink-tertiary)]">
            {!health.senderConfigured
              ? "Configure BREVO_SENDER_EMAIL in your environment before sending live emails."
              : health.usingFreeGmailDomain
                ? "Using a free Gmail sender. Verify a custom domain in Brevo for best inbox placement."
                : "Authenticated custom sender domain active for high-deliverability mail."}
          </p>
        </div>
      </div>

      {missingVars.length > 0 && (
        <div
          role="status"
          className="rounded-[12px] bg-[var(--dash-warning-soft)] border border-[var(--dash-brand-border)] px-3.5 py-2.5 flex items-start gap-2.5 text-[12.5px] text-[var(--dash-ink-secondary)]"
        >
          <AlertTriangleIcon
            className="size-4 text-[var(--dash-warning)] shrink-0 mt-0.5"
            strokeWidth={2}
          />
          <p className="leading-[1.45]">
            Live email delivery requires{" "}
            <span className="font-mono font-semibold text-[var(--dash-ink)]">
              {missingVars.join(" and ")}
            </span>{" "}
            to be configured in your environment variables.
          </p>
        </div>
      )}
    </section>
  );
}
