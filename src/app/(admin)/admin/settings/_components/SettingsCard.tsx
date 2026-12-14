import React from "react";
import { AlertTriangleIcon } from "@/src/components/icons";

export interface SettingsCardProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  variant?: "default" | "danger";
  action?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Solid white section card for `/admin/settings`.
 * Supports a `danger` variant with solid danger-soft header and danger border.
 */
export function SettingsCard({
  title,
  description,
  icon,
  variant = "default",
  action,
  footer,
  children,
  className = "",
}: SettingsCardProps) {
  const isDanger = variant === "danger";
  const resolvedIcon =
    icon ??
    (isDanger ? (
      <AlertTriangleIcon className="w-4 h-4" strokeWidth={1.75} />
    ) : null);

  return (
    <section
      className={`bg-[var(--dash-surface)] rounded-[14px] md:rounded-[16px] border ${
        isDanger
          ? "border-[var(--dash-danger-border)]"
          : "border-[var(--dash-border)]"
      } ${className}`.trim()}
    >
      <header
        className={`rounded-t-[13px] md:rounded-t-[15px] px-4 py-3.5 sm:px-5 sm:py-4 border-b flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          isDanger
            ? "border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)]"
            : "border-[var(--dash-border)]"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          {resolvedIcon && (
            <span
              aria-hidden="true"
              className={`w-8 h-8 rounded-[9px] border inline-flex items-center justify-center shrink-0 mt-0.5 ${
                isDanger
                  ? "bg-[var(--dash-surface)] border-[var(--dash-danger-border)] text-[var(--dash-danger)]"
                  : "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
              }`}
            >
              {resolvedIcon}
            </span>
          )}
          <div className="min-w-0">
            <h2
              className={`dash-section-title ${
                isDanger ? "text-[var(--dash-danger)]" : ""
              }`.trim()}
            >
              {title}
            </h2>
            {description && (
              <p className="dash-body-sm mt-0.5">{description}</p>
            )}
          </div>
        </div>

        {action && (
          <div className="shrink-0 flex items-center gap-2 self-start sm:self-center">
            {action}
          </div>
        )}
      </header>

      <div className="p-4 sm:p-5">{children}</div>

      {footer && (
        <footer className="rounded-b-[13px] md:rounded-b-[15px] px-4 py-3 sm:px-5 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
          {footer}
        </footer>
      )}
    </section>
  );
}

export default SettingsCard;
