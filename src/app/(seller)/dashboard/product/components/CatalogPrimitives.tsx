"use client";

import React, { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";

const MODAL_EASE = [0.23, 1, 0.32, 1] as const;

const emptySubscribe = () => () => {};
export function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

// Shared form control styles bound strictly to --dash-* tokens
export const dashInputClass =
  "w-full h-10 px-3 rounded-[10px] bg-[var(--dash-surface-subtle)] focus:bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--dash-brand)]/15 text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] transition-[background-color,border-color,box-shadow] duration-150 disabled:opacity-60 disabled:cursor-not-allowed";

export const dashTextareaClass =
  "w-full px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] focus:bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--dash-brand)]/15 text-[16px] sm:text-[14px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] transition-[background-color,border-color,box-shadow] duration-150 resize-none disabled:opacity-60 disabled:cursor-not-allowed";

export const dashCheckboxClass =
  "h-4 w-4 rounded-[4px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] accent-[var(--dash-brand)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-1";

interface DashFieldProps {
  label: string;
  htmlFor?: string;
  meta?: React.ReactNode;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
}

export const DashField: React.FC<DashFieldProps> = ({
  label,
  htmlFor,
  meta,
  hint,
  error,
  required,
  children,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <label
        htmlFor={htmlFor}
        className="text-[12.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-secondary)]"
      >
        {label}
        {required && (
          <span className="text-[var(--dash-brand)] ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {meta && (
        <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
          {meta}
        </span>
      )}
    </div>
    {children}
    {error ? (
      <p className="text-[12px] text-[var(--dash-danger)]">{error}</p>
    ) : hint ? (
      <p className="text-[12px] text-[var(--dash-ink-tertiary)]">{hint}</p>
    ) : null}
  </div>
);

interface DashSwitchProps {
  checked: boolean;
  onChange: () => void;
  id?: string;
  ariaLabel: string;
  disabled?: boolean;
}

export const DashSwitch: React.FC<DashSwitchProps> = ({
  checked,
  onChange,
  id,
  ariaLabel,
  disabled = false,
}) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    disabled={disabled}
    onClick={onChange}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
      checked
        ? "bg-[var(--dash-brand)]"
        : "bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]"
    }`}
  >
    <span
      className={`inline-block h-[18px] w-[18px] rounded-full bg-white transform transition-transform duration-150 ${
        checked ? "translate-x-[20px]" : "translate-x-0.5"
      }`}
    />
  </button>
);

interface CatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: "sm" | "md" | "lg";
  zIndexClass?: string;
  footer?: React.ReactNode;
  disableClose?: boolean;
  children: React.ReactNode;
}

const MODAL_WIDTH_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
};

export const CatalogModal: React.FC<CatalogModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = "md",
  zIndexClass = "z-50",
  footer,
  disableClose = false,
  children,
}) => {
  const mounted = useIsClient();
  const prefersReducedMotion = useReducedMotion();
  const titleId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !disableClose) {
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, disableClose]);

  if (!mounted) return null;

  const panelInitial = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 12, scale: 0.97 };
  const panelAnimate = prefersReducedMotion
    ? { opacity: 1, transition: { duration: 0.15 } }
    : {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: { duration: 0.22, ease: MODAL_EASE },
      };
  const panelExit = prefersReducedMotion
    ? { opacity: 0, transition: { duration: 0.12 } }
    : {
        opacity: 0,
        y: 6,
        scale: 0.98,
        transition: { duration: 0.15, ease: MODAL_EASE },
      };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="catalog-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: MODAL_EASE }}
          className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-[2px] sm:p-4`}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !disableClose) {
              onClose();
            }
          }}
        >
          <motion.div
            key="catalog-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            className={`w-full ${MODAL_WIDTH_CLASSES[maxWidth]} bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] rounded-t-[16px] sm:rounded-[16px] max-h-[92vh] sm:max-h-[86vh] flex flex-col overflow-hidden`}
          >
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 px-4 sm:px-5 py-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
              <div className="min-w-0">
                <h2 id={titleId} className="dash-section-title truncate">
                  {title}
                </h2>
                {subtitle && (
                  <p className="dash-caption mt-0.5 truncate">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={disableClose}
                aria-label="Close modal"
                className="w-8 h-8 -mr-1 -mt-0.5 shrink-0 inline-flex items-center justify-center rounded-[8px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] disabled:opacity-50"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 sm:py-5">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-end gap-2.5">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

interface CatalogBulkBarProps {
  selectedCount: number;
  singularLabel: string;
  pluralLabel: string;
  onClear: () => void;
  onDelete: () => void;
  isDeleting?: boolean;
}

export const CatalogBulkBar: React.FC<CatalogBulkBarProps> = ({
  selectedCount,
  singularLabel,
  pluralLabel,
  onClear,
  onDelete,
  isDeleting = false,
}) => {
  if (selectedCount <= 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[var(--dash-brand-soft)]/70 border-b border-[var(--dash-brand-border)]">
      <p className="text-[13px] text-[var(--dash-ink-secondary)]">
        <span className="font-semibold tabular-nums text-[var(--dash-ink)]">
          {selectedCount}
        </span>{" "}
        {selectedCount === 1 ? singularLabel : pluralLabel} selected
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClear}
          disabled={isDeleting}
          className="dash-btn-secondary h-8 px-3 text-[12.5px] disabled:opacity-50"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={isDeleting}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--dash-danger)] text-white text-[12.5px] font-medium hover:opacity-90 active:scale-[0.96] transition-[opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] disabled:opacity-50"
        >
          <Trash2Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
};

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  totalItems?: number;
  itemsPerPage: number;
  pageSizeOptions?: number[];
  selectId?: string;
  onPageChange: (nextPage: number) => void;
  onItemsPerPageChange: (nextSize: number) => void;
}

export const CatalogPagination: React.FC<CatalogPaginationProps> = ({
  page,
  totalPages,
  totalItems,
  itemsPerPage,
  pageSizeOptions = [10, 20, 50, 100],
  selectId = "catalog-items-per-page",
  onPageChange,
  onItemsPerPageChange,
}) => {
  const safeTotalPages = Math.max(1, totalPages || 1);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[var(--dash-border)] bg-[var(--dash-surface)]">
      <div className="flex items-center gap-2">
        <label
          htmlFor={selectId}
          className="text-[12.5px] text-[var(--dash-ink-tertiary)]"
        >
          Rows per page
        </label>
        <select
          id={selectId}
          value={itemsPerPage}
          onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
          className="h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[12.5px] font-medium tabular-nums text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
        {typeof totalItems === "number" && (
          <span className="hidden sm:inline text-[12px] tabular-nums text-[var(--dash-ink-muted)] ml-1">
            {totalItems.toLocaleString()} total
          </span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="dash-btn-secondary h-8 px-3 text-[12.5px] inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <ChevronLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Previous</span>
        </button>

        <span className="text-[12.5px] text-[var(--dash-ink-tertiary)] px-2 tabular-nums">
          Page{" "}
          <span className="font-semibold text-[var(--dash-ink)]">{page}</span>{" "}
          of{" "}
          <span className="font-semibold text-[var(--dash-ink)]">
            {safeTotalPages}
          </span>
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          disabled={page >= safeTotalPages || totalPages === 0}
          className="dash-btn-secondary h-8 px-3 text-[12.5px] inline-flex items-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span>Next</span>
          <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
};

interface CatalogEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const CatalogEmptyState: React.FC<CatalogEmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-14 px-4">
    <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="dash-section-title">{title}</h3>
    <p className="dash-body-sm mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface CatalogErrorStateProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export const CatalogErrorState: React.FC<CatalogErrorStateProps> = ({
  title,
  message,
  onRetry,
}) => (
  <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
        <AlertCircleIcon className="w-5 h-5" strokeWidth={1.6} />
      </div>
      <div>
        <h3 className="dash-section-title">{title}</h3>
        <p className="dash-body-sm mt-0.5">{message}</p>
      </div>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="dash-btn-secondary h-9 px-4 shrink-0"
    >
      Try again
    </button>
  </div>
);
