"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";

type ConfirmationVariant = "danger" | "warning" | "primary";

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmationVariant;
  isLoading?: boolean;
  icon?: React.ReactNode;
  error?: string | null;
  confirmDisabled?: boolean;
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
  variant = "danger",
  isLoading = false,
  icon,
  error = null,
  confirmDisabled = false,
  children,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const onConfirmRef = useRef(onConfirm);

  const [isMounted, setIsMounted] = useState(false);
  
  // New delayed-unmount states to fix the invisible click-trap
  const [shouldRender, setShouldRender] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  // Semantic mappings pulling STRICTLY from your global.css tokens
  const themeMap: Record<
    ConfirmationVariant,
    { confirmBtn: string; iconBg: string; iconColor: string }
  > = {
    danger: {
      confirmBtn: "bg-[var(--color-danger)] text-[var(--color-on-danger)] hover:opacity-90",
      iconBg: "bg-[var(--color-danger)]/10",
      iconColor: "text-[var(--color-danger)]",
    },
    warning: {
      confirmBtn: "bg-[var(--color-warning)] text-[var(--color-on-warning)] hover:opacity-90",
      iconBg: "bg-[var(--color-warning)]/10",
      iconColor: "text-[var(--color-warning)]",
    },
    primary: {
      confirmBtn: "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-hover)]",
      iconBg: "bg-[var(--color-brand-primary)]/10",
      iconColor: "text-[var(--color-brand-primary)]",
    },
  };

  const theme = themeMap[variant];

  // Hydration fix for portals
  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Update refs to always point to the latest functions
  useEffect(() => {
    onCloseRef.current = onClose;
    onConfirmRef.current = onConfirm;
  }, [onClose, onConfirm]);

  // Master controller for mounting and animating out
  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsExiting(false);
    } else if (shouldRender) {
      setIsExiting(true);
      // Wait for exit animation to finish before removing from DOM
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsExiting(false);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [isOpen, shouldRender]);

  // Focus trap & Overflow management
  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const modal = modalRef.current;

    if (modal) {
      // Small delay ensures animation starts before we grab focus
      setTimeout(() => {
        const focusable = modal.querySelectorAll<HTMLElement>(
          "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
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

      // Trap Tab key within the modal
      if (e.key === "Tab" && modal) {
        const focusable = modal.querySelectorAll<HTMLElement>(
          "button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"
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

  // Don't render until client-side hydration is complete, and we should be rendering
  if (!isMounted || !shouldRender) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm transition-opacity duration-250 ease-out p-4 ${
        isExiting ? "opacity-0" : "opacity-100"
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmation-modal-title"
        aria-describedby={
          description || children ? "confirmation-modal-description" : undefined
        }
        className={`
          w-full max-w-md bg-[var(--color-bg-surface)] 
          rounded-[var(--radius-xl)] shadow-[var(--shadow-lg)] 
          border border-[var(--color-border-default)]
          p-[var(--space-5)] sm:p-[var(--space-6)]
          transition-all duration-250 ease-out
          ${isExiting ? "scale-95 opacity-0 translate-y-2" : "animate-in zoom-in-95 fade-in slide-in-from-bottom-2"}
        `}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-[var(--space-4)]">
          <div className="flex items-center gap-[var(--space-3)]">
            {icon && (
              <div
                className={`flex shrink-0 items-center justify-center w-10 h-10 rounded-full ${theme.iconBg} ${theme.iconColor}`}
              >
                {icon}
              </div>
            )}
            <h2
              id="confirmation-modal-title"
              className="text-lg font-semibold text-[var(--color-text-primary)]"
            >
              {title}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-1.5 -mr-1.5 -mt-1.5 rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)]"
            aria-label="Close dialog"
            disabled={isLoading}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {(description || children) && (
          <div
            id="confirmation-modal-description"
            className="mb-[var(--space-5)] text-sm text-[var(--color-text-secondary)] leading-relaxed"
          >
            {description}
            {children}
          </div>
        )}

        {error && (
          <div className="mb-[var(--space-5)] p-[var(--space-3)] rounded-[var(--radius-md)] bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/20">
            <p className="text-xs text-[var(--color-danger)]">
              {error}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-[var(--space-3)] pt-[var(--space-2)]">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-[var(--color-text-secondary)] bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-[var(--radius-md)] hover:bg-[var(--color-bg-secondary)] hover:text-[var(--color-text-primary)] transition-colors focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)]"
            disabled={isLoading}
          >
            {cancelText}
          </button>
          <button
            onClick={() => onConfirmRef.current()}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-[var(--radius-md)] transition-all active:scale-[var(--scale-pressed)] focus:outline-none focus:ring-[var(--focus-ring-width)] focus:ring-[var(--focus-ring-color)] disabled:opacity-50 disabled:pointer-events-none ${theme.confirmBtn}`}
            disabled={isLoading || confirmDisabled}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {confirmText}...
              </>
            ) : (
              confirmText
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ConfirmationModal;