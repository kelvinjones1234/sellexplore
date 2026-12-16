"use client";

import { useEffect } from "react";
import { EditIcon, XIcon } from "@/src/components/icons";

export function parseRadiusPx(raw?: string): number {
  if (!raw) return 40;
  const trimmed = raw.trim();
  if (trimmed === "9999px") return 40;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)/);
  if (!match) return 12;
  const n = parseFloat(match[1]);
  if (!Number.isFinite(n)) return 12;
  return n >= 999 ? 40 : Math.min(48, Math.max(0, Math.round(n)));
}

export function isPillRadius(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed === "9999px") return true;
  const match = trimmed.match(/^(\d+(?:\.\d+)?)/);
  if (!match) return false;
  return parseFloat(match[1]) >= 999;
}

export function computePopoverCoords(
  trigger: HTMLElement,
  popWidth: number,
  popHeight: number,
): { top: number; left: number } {
  const rect = trigger.getBoundingClientRect();
  const clampedW = Math.min(popWidth, window.innerWidth - 24);
  const left = Math.max(
    12,
    Math.min(window.innerWidth - clampedW - 12, rect.left),
  );
  const top =
    rect.bottom + popHeight + 12 < window.innerHeight
      ? rect.bottom + 8
      : Math.max(12, rect.top - popHeight - 8);
  return { top, left };
}

export function usePopoverDismiss(
  isOpen: boolean,
  triggerRef: React.RefObject<HTMLElement | null>,
  popoverRef: React.RefObject<HTMLElement | null>,
  onClose: () => void,
  ignoreSelector?: string,
) {
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target) ||
        (ignoreSelector &&
          target instanceof Element &&
          Boolean(target.closest(ignoreSelector)))
      ) {
        return;
      }
      onClose();
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, triggerRef, popoverRef, onClose, ignoreSelector]);
}

export function QuickBarShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-builder-ui="true"
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="sticky top-2 sm:top-2.5 z-[60] mx-auto w-fit max-w-[calc(100vw-16px)] pointer-events-auto"
    >
      <div className="relative flex flex-nowrap items-center gap-1 px-2 py-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-md overflow-x-auto no-scrollbar">
        {children}
      </div>
    </div>
  );
}

export function QuickBarDivider({
  hideOnMobile = false,
}: {
  hideOnMobile?: boolean;
}) {
  return (
    <div
      className={
        hideOnMobile
          ? "hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0"
          : "h-4 w-px bg-[var(--dash-border)] mx-0.5 shrink-0"
      }
    />
  );
}

export function QuickBarEditButton({
  onClick,
  title,
}: {
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="lg:hidden h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
    >
      <EditIcon className="w-3.5 h-3.5" />
      <span>Edit</span>
    </button>
  );
}

export function QuickBarCloseButton({
  onClick,
  title,
}: {
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="w-8 h-8 sm:w-7 sm:h-7 rounded-[7px] flex items-center justify-center shrink-0 text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
    >
      <XIcon className="w-3.5 h-3.5" />
    </button>
  );
}
