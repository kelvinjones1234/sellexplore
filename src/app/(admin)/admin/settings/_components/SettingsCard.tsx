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
 * Borderless solid white section card for `/admin/settings`.
 * Uses tonal surface shifts and landing-palette warm sand accents instead of borders.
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
      className={`bg-[var(--dash-surface)] rounded-[16px] md:rounded-[20px] overflow-hidden ${className}`.trim()}
    >
      <header
        className={`px-5 pt-5 pb-3.5 sm:px-6 sm:pt-5 sm:pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
          isDanger ? "bg-[var(--dash-danger-soft)]" : ""
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          {resolvedIcon && (
            <span
              aria-hidden="true"
              className={`w-9 h-9 rounded-[10px] inline-flex items-center justify-center shrink-0 mt-0.5 ${
                isDanger
                  ? "bg-[var(--dash-surface)] text-[var(--dash-danger)]"
                  : "bg-[var(--color-warm-sand)] text-[var(--color-hero-dark-orange)]"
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

      <div className="px-5 pb-5 pt-1 sm:px-6 sm:pb-6 sm:pt-2">{children}</div>

      {footer && (
        <footer className="px-5 py-3.5 sm:px-6 bg-[var(--dash-surface-subtle)]">
          {footer}
        </footer>
      )}
    </section>
  );
}

export default SettingsCard;
