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
  /** Keep back button and actions on a single top bar on mobile with full-width title/meta below. */
  mobileInlineActions?: boolean;
}

export default function DashboardPageHeader({
  title,
  subtitle,
  backHref,
  backLabel = "Go back",
  meta,
  actions,
  stackActionsOnMobile = false,
  mobileInlineActions = false,
}: DashboardPageHeaderProps) {
  if (mobileInlineActions) {
    return (
      <section
        className={`grid items-center gap-x-2.5 gap-y-2.5 sm:gap-x-3.5 ${
          meta ? "sm:gap-y-1.5" : "sm:gap-y-0"
        } ${
          backHref
            ? "grid-cols-[auto_minmax(0,1fr)] sm:grid-cols-[auto_minmax(0,1fr)_auto]"
            : "grid-cols-[minmax(0,1fr)_auto]"
        }`}
      >
        {backHref && (
          <Link
            href={backHref}
            aria-label={backLabel}
            title={backLabel}
            className="col-start-1 row-start-1 relative w-9 h-9 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] after:content-[''] after:absolute after:-inset-1 sm:after:inset-0"
          >
            <ArrowLeftIcon
              aria-hidden="true"
              className="w-4 h-4"
              strokeWidth={1.75}
            />
          </Link>
        )}

        <div
          className={`min-w-0 ${
            backHref
              ? "col-span-full row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1"
              : "col-start-1 row-start-1"
          }`}
        >
          <h1
            className="dash-title line-clamp-2 sm:line-clamp-none sm:truncate"
            title={title}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="dash-body-sm line-clamp-2 sm:line-clamp-none sm:truncate mt-0.5">
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div
            className={`row-start-1 justify-self-end flex items-center gap-2.5 sm:gap-2 shrink-0 ${
              backHref ? "col-start-2 sm:col-start-3" : "col-start-2"
            }`}
          >
            {actions}
          </div>
        )}

        {meta && (
          <div
            className={`col-span-full min-w-0 ${
              backHref
                ? "row-start-3 sm:col-span-1 sm:col-start-2 sm:row-start-2"
                : "row-start-2 sm:col-span-1 sm:col-start-1"
            }`}
          >
            {meta}
          </div>
        )}
      </section>
    );
  }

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
        <div className="flex items-center justify-between gap-2 shrink-0">{actions}</div>
      )}
    </section>
  );
}
