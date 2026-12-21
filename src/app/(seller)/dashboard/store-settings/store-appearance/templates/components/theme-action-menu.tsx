"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Loader2Icon,
  MoreHorizontalIcon,
  XIcon,
} from "@/src/components/icons";

const emptySubscribe = () => () => {};
const MENU_EASE = [0.23, 1, 0.32, 1] as const;

export interface ThemeActionMenuItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
  external?: boolean;
  variant?: "default" | "danger";
  disabled?: boolean;
  loading?: boolean;
}

interface ThemeActionMenuProps {
  title: string;
  ariaLabel: string;
  items: ThemeActionMenuItem[];
  disabled?: boolean;
  triggerClassName?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
}

export default function ThemeActionMenu({
  title,
  ariaLabel,
  items,
  disabled = false,
  triggerClassName = "",
}: ThemeActionMenuProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [open, setOpen] = useState(false);
  const [isMobileSheet, setIsMobileSheet] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords>({ top: 0, left: 0 });

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 240;
    const estimatedHeight = items.length * 52 + 16;
    const margin = 12;

    let left = rect.right - menuWidth;
    if (left < margin) left = margin;
    if (left + menuWidth > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - menuWidth - margin);
    }

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const top =
      spaceBelow >= estimatedHeight || rect.top < estimatedHeight
        ? Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - margin)
        : Math.max(margin, rect.top - estimatedHeight - 6);

    setCoords({ top, left });
  }, [items.length]);

  const handleToggle = () => {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const mobile =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 639px)").matches;
    setIsMobileSheet(mobile);
    if (!mobile) {
      updatePopoverPosition();
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    if (isMobileSheet) {
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener("keydown", handleKeyDown);
      };
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleDismiss = () => setOpen(false);

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("scroll", handleDismiss, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("scroll", handleDismiss, true);
    };
  }, [open, isMobileSheet]);

  const handleItemClick = (item: ThemeActionMenuItem) => {
    if (item.disabled || item.loading) return;
    setOpen(false);
    item.onClick?.();
  };

  const renderDesktopItem = (item: ThemeActionMenuItem) => {
    const isDanger = item.variant === "danger";
    const baseClasses = `w-full flex items-start gap-2.5 px-3 py-2 rounded-[10px] text-left transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
      isDanger
        ? "text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)]"
        : "text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
    }`;

    const content = (
      <>
        <span
          className={`mt-0.5 shrink-0 [&>svg]:w-4 [&>svg]:h-4 ${
            isDanger
              ? "text-[var(--dash-danger)]"
              : "text-[var(--dash-ink-tertiary)]"
          }`}
        >
          {item.loading ? (
            <Loader2Icon className="w-4 h-4 animate-spin" />
          ) : (
            item.icon
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-medium leading-snug">
            {item.label}
          </span>
          {item.description && (
            <span
              className={`block text-[11.5px] leading-snug mt-0.5 ${
                isDanger
                  ? "text-[var(--dash-danger)]/80"
                  : "text-[var(--dash-ink-tertiary)]"
              }`}
            >
              {item.description}
            </span>
          )}
        </span>
      </>
    );

    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          target={item.external ? "_blank" : undefined}
          rel={item.external ? "noopener noreferrer" : undefined}
          role="menuitem"
          onClick={() => setOpen(false)}
          className={baseClasses}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        role="menuitem"
        disabled={item.disabled || item.loading}
        onClick={() => handleItemClick(item)}
        className={baseClasses}
      >
        {content}
      </button>
    );
  };

  const renderMobileItem = (item: ThemeActionMenuItem) => {
    const isDanger = item.variant === "danger";
    const baseClasses = `w-full min-h-[52px] flex items-center gap-3 px-4 py-3 text-left transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
      isDanger
        ? "text-[var(--dash-danger)] active:bg-[var(--dash-danger-soft)]"
        : "text-[var(--dash-ink)] active:bg-[var(--dash-surface-subtle)]"
    }`;

    const content = (
      <>
        <span
          className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4 ${
            isDanger
              ? "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)]"
              : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]"
          }`}
        >
          {item.loading ? (
            <Loader2Icon className="w-4 h-4 animate-spin" />
          ) : (
            item.icon
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14.5px] font-medium leading-snug">
            {item.label}
          </span>
          {item.description && (
            <span
              className={`block text-[12px] leading-snug mt-0.5 ${
                isDanger
                  ? "text-[var(--dash-danger)]/80"
                  : "text-[var(--dash-ink-tertiary)]"
              }`}
            >
              {item.description}
            </span>
          )}
        </span>
      </>
    );

    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          target={item.external ? "_blank" : undefined}
          rel={item.external ? "noopener noreferrer" : undefined}
          onClick={() => setOpen(false)}
          className={baseClasses}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        disabled={item.disabled || item.loading}
        onClick={() => handleItemClick(item)}
        className={baseClasses}
      >
        {content}
      </button>
    );
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={handleToggle}
        className={`relative w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${triggerClassName}`}
      >
        <MoreHorizontalIcon className="w-4 h-4" />
      </button>

      {isMounted &&
        createPortal(
          <AnimatePresence>
            {open && isMobileSheet && (
              <motion.div
                key="theme-action-sheet-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: MENU_EASE }}
                className="fixed inset-0 z-[75] flex items-end justify-center sm:hidden"
              >
                <div
                  aria-hidden="true"
                  className="fixed inset-0 bg-[#0F0E0D]/55"
                  onMouseDown={() => setOpen(false)}
                />
                <motion.div
                  key="theme-action-sheet-panel"
                  role="dialog"
                  aria-modal="true"
                  aria-label={ariaLabel}
                  initial={
                    prefersReducedMotion ? { opacity: 0 } : { y: 28, opacity: 0 }
                  }
                  animate={
                    prefersReducedMotion ? { opacity: 1 } : { y: 0, opacity: 1 }
                  }
                  exit={
                    prefersReducedMotion ? { opacity: 0 } : { y: 18, opacity: 0 }
                  }
                  transition={{ duration: 0.2, ease: MENU_EASE }}
                  className="relative z-10 w-full rounded-t-[20px] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] shadow-xl overflow-hidden pb-[max(1rem,env(safe-area-inset-bottom))]"
                >
                  <div
                    aria-hidden="true"
                    className="flex justify-center pt-2.5 pb-1"
                  >
                    <span className="w-9 h-1 rounded-full bg-[var(--dash-border-strong)]" />
                  </div>
                  <div className="px-4 py-2.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[var(--dash-ink)] truncate">
                      {title}
                    </p>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close menu"
                      className="min-w-[40px] min-h-[40px] -mr-2 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] active:bg-[var(--dash-surface-subtle)]"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--dash-border)]">
                    {items.map(renderMobileItem)}
                  </div>
                  <div className="px-4 pt-3">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="dash-btn-secondary w-full h-11 inline-flex items-center justify-center text-[13.5px]"
                    >
                      Cancel
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}

            {open && !isMobileSheet && (
              <motion.div
                key="theme-action-popover"
                ref={popoverRef}
                role="menu"
                aria-label={ariaLabel}
                style={{ top: coords.top, left: coords.left }}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.96, y: -4 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, scale: 1, y: 0 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.97, y: -2 }
                }
                transition={{ duration: 0.14, ease: MENU_EASE }}
                className="fixed z-[75] w-60 rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-lg p-1.5"
              >
                {items.map(renderDesktopItem)}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
