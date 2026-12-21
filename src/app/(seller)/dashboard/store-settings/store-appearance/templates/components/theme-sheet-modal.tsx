"use client";

import React, { useEffect, useId, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { XIcon } from "@/src/components/icons";

const emptySubscribe = () => () => {};
const MODAL_EASE = [0.23, 1, 0.32, 1] as const;

interface ThemeSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  preventClose?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export default function ThemeSheetModal({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  preventClose = false,
  maxWidthClass = "sm:max-w-md",
  children,
  footer,
}: ThemeSheetModalProps) {
  const titleId = useId();
  const prefersReducedMotion = useReducedMotion();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !preventClose) {
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, preventClose, onClose]);

  if (!isMounted) return null;

  const panelInitial = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 18, scale: 0.98 };
  const panelAnimate = prefersReducedMotion
    ? { opacity: 1, transition: { duration: 0.14 } }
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
        y: 12,
        scale: 0.98,
        transition: { duration: 0.16, ease: MODAL_EASE },
      };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="theme-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: MODAL_EASE }}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D]/55"
            onMouseDown={() => {
              if (!preventClose) onClose();
            }}
          />

          <motion.div
            key="theme-sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 w-full ${maxWidthClass} max-h-[90dvh] flex flex-col rounded-t-[20px] sm:rounded-[18px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl overflow-hidden`}
          >
            {/* Mobile sheet handle */}
            <div
              aria-hidden="true"
              className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0"
            >
              <span className="w-9 h-1 rounded-full bg-[var(--dash-border-strong)]" />
            </div>

            {/* Header */}
            <div className="px-5 pt-2.5 sm:pt-5 pb-3.5 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                {icon && (
                  <div className="shrink-0 w-9 h-9 rounded-full bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] flex items-center justify-center">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] leading-snug"
                  >
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] mt-0.5 leading-relaxed">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={preventClose}
                onClick={onClose}
                aria-label="Close dialog"
                className="shrink-0 -mr-2 -mt-1.5 sm:mr-0 sm:mt-0 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 pb-5 overflow-y-auto overscroll-contain min-h-0 flex-1">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] shrink-0">
                {footer}
              </div>
            )}
            {!footer && (
              <div
                aria-hidden="true"
                className="h-[env(safe-area-inset-bottom)] sm:hidden shrink-0"
              />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
