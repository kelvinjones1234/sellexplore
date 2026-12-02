"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { XIcon } from "@/src/components/icons";

const emptySubscribe = () => () => {};
const MODAL_EASE = [0.23, 1, 0.32, 1] as const;

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
  icon?: React.ReactNode;
  error?: string | null;
  confirmDisabled?: boolean;
  confirmVariant?: "danger" | "brand";
  children?: React.ReactNode;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  isLoading = false,
  icon,
  error = null,
  confirmDisabled = false,
  confirmVariant = "danger",
  children,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const onConfirmRef = useRef(onConfirm);
  const prefersReducedMotion = useReducedMotion();

  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const theme =
    confirmVariant === "brand"
      ? {
          confirmBtnClass: "dash-btn-primary shadow-none h-9 px-4",
          iconBg: "bg-[var(--dash-brand)]",
          iconColor: "text-white",
        }
      : {
          confirmBtnClass:
            "rounded-full h-9 px-4 bg-[var(--dash-danger)] text-white text-[13px] font-medium hover:opacity-90 active:scale-[0.96] transition-[opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] focus-visible:ring-offset-2",
          iconBg: "bg-[var(--dash-danger)]",
          iconColor: "text-white",
        };

  useEffect(() => {
    onCloseRef.current = onClose;
    onConfirmRef.current = onConfirm;
  }, [onClose, onConfirm]);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;

    if (modal) {
      setTimeout(() => {
        const focusable = modal.querySelectorAll<HTMLElement>(
          "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
        );
        focusable[0]?.focus();
      }, 50);
    }

    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!isLoading) onCloseRef.current();
        return;
      }

      if (e.key === "Tab" && modal) {
        const focusable = modal.querySelectorAll<HTMLElement>(
          "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])",
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      previouslyFocused?.focus?.();
    };
  }, [isOpen, isLoading]);

  if (!isMounted) return null;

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
          key="confirmation-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: MODAL_EASE }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onMouseDown={() => {
              if (!isLoading) {
                onClose();
              }
            }}
          />
          <motion.div
            key="confirmation-modal-panel"
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmation-modal-title"
            aria-describedby={
              description || children
                ? "confirmation-modal-description"
                : undefined
            }
            initial={panelInitial}
            animate={panelAnimate}
            exit={panelExit}
            className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] rounded-[16px] border border-[var(--dash-border-strong)] p-5 sm:p-6 shadow-xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {icon && (
                  <div
                    className={`flex shrink-0 items-center justify-center w-9 h-9 rounded-full ${theme.iconBg} ${theme.iconColor}`}
                  >
                    {icon}
                  </div>
                )}
                <h2
                  id="confirmation-modal-title"
                  className="dash-section-title truncate"
                >
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-full text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                aria-label="Close dialog"
                disabled={isLoading}
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            {/* Body */}
            {(description || children) && (
              <div
                id="confirmation-modal-description"
                className="mb-5 dash-body-sm text-[var(--dash-ink-secondary)]"
              >
                {description}
                {children}
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-danger)]">
                <p className="text-[12.5px] text-[var(--dash-danger)]">
                  {error}
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="dash-btn-secondary h-9 px-4 disabled:opacity-50"
                disabled={isLoading}
              >
                {cancelText}
              </button>
              <button
                type="button"
                onClick={() => onConfirmRef.current()}
                className={`inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none ${theme.confirmBtnClass}`}
                disabled={isLoading || confirmDisabled}
              >
                {isLoading ? `${confirmText}...` : confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default ConfirmationModal;
