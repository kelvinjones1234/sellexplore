"use client";

import React, { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import {
  ExternalLinkIcon,
  LinkIcon,
  Loader2Icon,
  LockIcon,
  MonitorIcon,
  MoveIcon,
  RedoIcon,
  RefreshCwIcon,
  RocketIcon,
  SaveIcon,
  SettingsIcon,
  SmartphoneIcon,
  SquareDashedIcon,
  UndoIcon,
  UnlinkIcon,
  XIcon,
} from "@/src/components/icons";

const emptySubscribe = () => () => {};
const SHEET_EASE = [0.23, 1, 0.32, 1] as const;
const SHEET_EXIT_EASE = [0.32, 0.72, 0, 1] as const;

export interface OS2MobileActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  autosaveBadge: React.ReactNode;
  isSaving: boolean;
  isPublishedProLocked: boolean;
  onManualSave: () => void;
  publishing: boolean;
  isProLockedForPublish: boolean;
  currentStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  onPublish: () => void;
  device: "desktop" | "mobile";
  onDeviceChange: (device: "desktop" | "mobile") => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  previewHref: string | null;
  onOpenPreview: (
    e: React.MouseEvent<HTMLAnchorElement>,
    afterSave?: () => void,
  ) => void | Promise<void>;
  onOpenPagesAndHistory: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  linksDisabled: boolean;
  onToggleLinksDisabled: () => void;
  previewDataMode: "live" | "sample";
  onPreviewDataModeChange: (mode: "live" | "sample") => void;
  onResetPage: () => void;
}

const groupVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.04 + index * 0.035,
      duration: 0.22,
      ease: SHEET_EASE,
    },
  }),
};

export default function OS2MobileActionsModal({
  isOpen,
  onClose,
  autosaveBadge,
  isSaving,
  isPublishedProLocked,
  onManualSave,
  publishing,
  isProLockedForPublish,
  currentStatus,
  onPublish,
  device,
  onDeviceChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  previewHref,
  onOpenPreview,
  onOpenPagesAndHistory,
  showGrid,
  onToggleGrid,
  snapEnabled,
  onToggleSnap,
  linksDisabled,
  onToggleLinksDisabled,
  previewDataMode,
  onPreviewDataModeChange,
  onResetPage,
}: OS2MobileActionsModalProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const dragControls = useDragControls();
  const prefersReducedMotion = useReducedMotion();

  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === "Tab" && sheetRef.current) {
        const focusable = Array.from(
          sheetRef.current.querySelectorAll<HTMLElement>(
            "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
          ),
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
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isMounted) return null;

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 450) {
      onClose();
    }
  };

  const publishLabel = publishing
    ? "Publishing…"
    : isProLockedForPublish
      ? "Upgrade to Publish"
      : currentStatus === "PUBLISHED"
        ? "Republish"
        : "Publish";

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 z-[75] flex flex-col justify-end sm:items-center sm:px-4"
          role="presentation"
        >
          {/* Backdrop Scrim */}
          <motion.div
            key="mobile-actions-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.14 : 0.22,
              ease: SHEET_EASE,
            }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F0E0D]/45 backdrop-blur-[2px]"
          />

          {/* Bottom-to-Top Slide-Up Modal Sheet */}
          <motion.div
            key="mobile-actions-sheet"
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            drag={prefersReducedMotion ? false : "y"}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            animate={
              prefersReducedMotion
                ? { opacity: 1, transition: { duration: 0.15 } }
                : {
                    y: 0,
                    transition: {
                      type: "spring",
                      stiffness: 360,
                      damping: 36,
                      mass: 0.9,
                    },
                  }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.12 } }
                : {
                    y: "100%",
                    transition: { duration: 0.22, ease: SHEET_EXIT_EASE },
                  }
            }
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[520px] mx-auto max-h-[86dvh] rounded-t-[24px] sm:mb-4 sm:rounded-[24px] sm:border sm:border-[var(--dash-border-strong)] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] shadow-[0_-16px_40px_rgba(15,14,13,0.18)] flex flex-col overflow-hidden"
          >
            {/* Grab Handle + Header */}
            <div
              onPointerDown={(e) => {
                if (!prefersReducedMotion) dragControls.start(e);
              }}
              className="shrink-0 bg-[var(--dash-surface)] border-b border-[var(--dash-border)] touch-none select-none"
            >
              <div className="flex justify-center pt-2.5 pb-1">
                <span className="w-9 h-1 rounded-full bg-[var(--dash-border-strong)]" />
              </div>

              <div className="px-4 pb-3 pt-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2
                      id={titleId}
                      className="text-[14px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)]"
                    >
                      Studio Actions
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[10.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)] inline-flex items-center">
                      {autosaveBadge}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-0.5">
                    Viewport, canvas &amp; publishing controls
                  </p>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  aria-label="Close studio actions"
                  onClick={onClose}
                  className="relative w-9 h-9 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 inline-flex items-center justify-center shrink-0 cursor-pointer after:content-[''] after:absolute after:-inset-1 focus-visible:outline-none"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[var(--dash-canvas)] px-4 py-3.5 space-y-4">
              {/* Section 1: Viewport & History */}
              <motion.section
                custom={0}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                className="space-y-2"
              >
                <p className="text-[11px] font-medium tracking-[0.01em] text-[var(--dash-ink-tertiary)] px-1">
                  Preview Viewport
                </p>

                <div
                  role="group"
                  aria-label="Preview viewport"
                  className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05),0_4px_10px_-2px_rgba(15,14,13,0.04)]"
                >
                  <button
                    type="button"
                    aria-pressed={device === "desktop"}
                    onClick={() => onDeviceChange("desktop")}
                    className={`min-h-[40px] rounded-[11px] text-[12px] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                      device === "desktop"
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-semibold ring-1 ring-[var(--dash-brand)]/35"
                        : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    <MonitorIcon className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={device === "mobile"}
                    onClick={() => onDeviceChange("mobile")}
                    className={`min-h-[40px] rounded-[11px] text-[12px] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                      device === "mobile"
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-semibold ring-1 ring-[var(--dash-brand)]/35"
                        : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    <SmartphoneIcon className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
              </motion.section>

              {/* Section 2: Storefront & Pages */}
              <motion.section
                custom={1}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                className="space-y-2"
              >
                <p className="text-[11px] font-medium tracking-[0.01em] text-[var(--dash-ink-tertiary)] px-1">
                  Storefront
                </p>

                <div className="rounded-[16px] border border-[var(--dash-border)] bg-[var(--dash-surface)] shadow-[0_1px_3px_rgba(15,14,13,0.05),0_4px_10px_-2px_rgba(15,14,13,0.04)] overflow-hidden divide-y divide-[var(--dash-border)]">
                  {previewHref && (
                    <Link
                      href={previewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        void onOpenPreview(e, onClose);
                      }}
                      className="w-full min-h-[48px] px-3.5 bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-between gap-2 active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                    >
                      <span>Preview Storefront</span>
                      <ExternalLinkIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPagesAndHistory();
                    }}
                    className="w-full min-h-[48px] px-3.5 bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[13px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-between gap-2 active:scale-[0.99] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] cursor-pointer"
                  >
                    <span>Pages &amp; History</span>
                    <SettingsIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                  </button>
                </div>
              </motion.section>

              {/* Section 3: Canvas & Data */}
              <motion.section
                custom={2}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                className="space-y-2"
              >
                <p className="text-[11px] font-medium tracking-[0.01em] text-[var(--dash-ink-tertiary)] px-1">
                  Canvas &amp; Data
                </p>

                <button
                  type="button"
                  aria-pressed={linksDisabled}
                  onClick={onToggleLinksDisabled}
                  className={`w-full min-h-[44px] px-3.5 rounded-[14px] text-[12.5px] inline-flex items-center justify-between gap-2 active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                    linksDisabled
                      ? "bg-[var(--dash-brand)] text-white font-semibold border border-[var(--dash-brand)]"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-medium border border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {linksDisabled ? (
                      <UnlinkIcon className="w-4 h-4 shrink-0" />
                    ) : (
                      <LinkIcon className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {linksDisabled
                        ? "Links Disabled (Click to Edit)"
                        : "Interactive Links (Click to Navigate)"}
                    </span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                      linksDisabled
                        ? "bg-[#A34828] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    {linksDisabled ? "Edit" : "Live"}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={showGrid}
                    onClick={onToggleGrid}
                    className={`min-h-[44px] px-3 rounded-[14px] text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[background-color,color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                      showGrid
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-semibold ring-2 ring-[var(--dash-brand)] shadow-[0_6px_18px_rgba(188,86,51,0.16)]"
                        : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] font-medium border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05)] hover:border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <SquareDashedIcon className="w-3.5 h-3.5" />
                    <span>Grid</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={snapEnabled}
                    onClick={onToggleSnap}
                    className={`min-h-[44px] px-3 rounded-[14px] text-[12.5px] inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[background-color,color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                      snapEnabled
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-semibold ring-2 ring-[var(--dash-brand)] shadow-[0_6px_18px_rgba(188,86,51,0.16)]"
                        : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] font-medium border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05)] hover:border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <MoveIcon className="w-3.5 h-3.5" />
                    <span>Snap</span>
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Preview data mode"
                  className="grid grid-cols-2 gap-1 p-1 rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05),0_4px_10px_-2px_rgba(15,14,13,0.04)]"
                >
                  {(
                    [
                      { id: "live", label: "Live Store" },
                      { id: "sample", label: "Sample" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={previewDataMode === opt.id}
                      onClick={() => onPreviewDataModeChange(opt.id)}
                      className={`min-h-[40px] rounded-[11px] text-[12px] capitalize active:scale-[0.97] transition-[background-color,color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
                        previewDataMode === opt.id
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-semibold ring-1 ring-[var(--dash-brand)]/35"
                          : "text-[var(--dash-ink-secondary)] font-medium hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </motion.section>

              {/* Section 4: Quiet Destructive Action */}
              <motion.div
                custom={3}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                className="pt-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onResetPage();
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-[14px] border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05)] bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] text-white text-[13px] font-medium inline-flex items-center justify-between gap-2 active:scale-[0.97] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] cursor-pointer"
                >
                  <span>Reset this page</span>
                  <RefreshCwIcon className="w-4 h-4" />
                </button>
              </motion.div>
            </div>

            {/* Sticky Thumb-Zone Action Bar (Save Draft + Publish / Republish) */}
            <div className="shrink-0 bg-[var(--dash-surface)] border-t border-[var(--dash-border)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] flex items-center gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  onManualSave();
                  onClose();
                }}
                className="flex-1 min-h-[44px] px-3.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.97] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 disabled:opacity-55 cursor-pointer"
              >
                <SaveIcon className="w-3.5 h-3.5 text-[var(--dash-ink-secondary)] shrink-0" />
                <span>{isPublishedProLocked ? "Upgrade" : "Save draft"}</span>
              </button>

              <button
                type="button"
                disabled={publishing}
                onClick={() => {
                  onClose();
                  onPublish();
                }}
                className="flex-[1.35] min-h-[44px] px-4 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-[0_4px_16px_rgba(188,86,51,0.24)] active:scale-[0.97] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
              >
                {publishing ? (
                  <Loader2Icon
                    className="w-4 h-4 animate-spin"
                    strokeWidth={1.75}
                  />
                ) : isProLockedForPublish ? (
                  <LockIcon className="w-4 h-4" strokeWidth={1.75} />
                ) : (
                  <RocketIcon className="w-4 h-4" strokeWidth={1.75} />
                )}
                <span>{publishLabel}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
