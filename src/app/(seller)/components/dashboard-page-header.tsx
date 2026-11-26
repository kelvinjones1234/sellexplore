import React from "react";
import Link from "next/link";
import { ArrowLeftIcon } from "@/src/components/icons";

interface DashboardPageHeaderProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  /** Stack right-side actions underneath on mobile when multiple buttons are shown. */
  stackActionsOnMobile?: boolean;
}

export default function DashboardPageHeader({
  title,
  subtitle,
  backHref,
  backLabel = "Go back",
  meta,
  actions,
  stackActionsOnMobile = false,
}: DashboardPageHeaderProps) {
  return (
    <section
      className={`flex gap-3 ${
        stackActionsOnMobile
          ? "flex-col sm:flex-row sm:items-center sm:justify-between"
          : "items-center justify-between"
      }`}
    >
      <div
        className={`flex gap-2.5 sm:gap-3 min-w-0 ${
          meta ? "items-start" : "items-center"
        }`}
      >
        {backHref && (
          <Link
            href={backHref}
            aria-label={backLabel}
            title={backLabel}
            className="w-9 h-9 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
          >
            <ArrowLeftIcon className="w-4 h-4" strokeWidth={1.75} />
          </Link>
        )}

        <div className="min-w-0">
          <h1 className="dash-title truncate">{title}</h1>
          {subtitle && (
            <p className="dash-body-sm truncate mt-0.5">{subtitle}</p>
          )}
          {meta && <div className="mt-1.5">{meta}</div>}
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0">{actions}</div>
      )}
    </section>
  );
}
