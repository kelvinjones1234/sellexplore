"use client";

import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  AlertTriangleIcon,
  CheckIcon,
  Loader2Icon,
  XIcon,
} from "@/src/components/icons";
import { KILL_SWITCH_CONFIRMATION_TEXT } from "@/src/lib/validations/admin-settings";

export interface DangerConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  expectedText?: string;
  isSubmitting?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (payload: {
    reason: string;
    confirmationText: string;
  }) => void | Promise<void>;
}

/**
 * Portaled solid modal requiring an audit reason (min 5 chars) and typing
 * `CONFIRM` before committing high-impact platform actions.
 */
export function DangerConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm change",
  expectedText = KILL_SWITCH_CONFIRMATION_TEXT,
  isSubmitting = false,
  error = null,
  onCancel,
  onConfirm,
}: DangerConfirmModalProps) {
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <DangerConfirmModalContent
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      expectedText={expectedText}
      isSubmitting={isSubmitting}
      error={error}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
    document.body,
  );
}

function DangerConfirmModalContent({
  title,
  description,
  confirmLabel,
  expectedText,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
}: Required<
  Pick<
    DangerConfirmModalProps,
    | "title"
    | "description"
    | "confirmLabel"
    | "expectedText"
    | "isSubmitting"
    | "error"
    | "onCancel"
    | "onConfirm"
  >
>) {
  const titleId = useId();
  const reasonId = useId();
  const confirmId = useId();

  const [reason, setReason] = useState("");
  const [confirmationText, setConfirmationText] = useState("");

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitting, onCancel]);

  const trimmedReasonLen = reason.trim().length;
  const reasonValid = trimmedReasonLen >= 5;
  const textMatches = confirmationText.trim() === expectedText;
  const canSubmit = reasonValid && textMatches && !isSubmitting;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onConfirm({
      reason: reason.trim(),
      confirmationText: confirmationText.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.56)" }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] rounded-[16px] shadow-[var(--shadow-lg)] w-full max-w-md overflow-hidden"
      >
        <div className="bg-[var(--dash-danger-soft)] border-b border-[var(--dash-danger-border)] px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[9px] bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] inline-flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2
              id={titleId}
              className="text-[15px] font-semibold leading-snug text-[var(--dash-danger)] pt-1"
            >
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50"
          >
            <XIcon className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-5 space-y-4">
            <p className="dash-body">{description}</p>

            <div>
              <FloatingLabelTextarea
                id={reasonId}
                rows={3}
                autoFocus
                placeholder="Reason for audit log (min 5 chars)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                disabled={isSubmitting}
              />
              <div className="mt-1 flex items-center justify-end">
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                    reasonValid
                      ? "text-[var(--dash-success)]"
                      : "text-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {reasonValid && <CheckIcon className="w-3 h-3" strokeWidth={2} />}
                  <span>{trimmedReasonLen}/5 min</span>
                </span>
              </div>
            </div>

            <div>
              <FloatingLabelInput
                id={confirmId}
                type="text"
                autoComplete="off"
                placeholder={`Type ${expectedText} to continue`}
                value={confirmationText}
                onChange={(event) => setConfirmationText(event.target.value)}
                disabled={isSubmitting}
              />
              {textMatches && (
                <div className="mt-1 flex items-center justify-end">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--dash-success)]">
                    <CheckIcon className="w-3 h-3" strokeWidth={2} />
                    Verified
                  </span>
                </div>
              )}
            </div>

            {error && (
              <p
                role="alert"
                className="bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] rounded-[10px] px-3 py-2 text-[13px]"
              >
                {error}
              </p>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="dash-btn-secondary min-h-[44px] px-4"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] px-5 rounded-full bg-[var(--dash-danger)] text-white text-[13px] font-medium hover:bg-[#b02828] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] focus-visible:ring-offset-2"
            >
              {isSubmitting && (
                <Loader2Icon
                  className="w-4 h-4 animate-spin shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>{isSubmitting ? "Applying..." : confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DangerConfirmModal;
