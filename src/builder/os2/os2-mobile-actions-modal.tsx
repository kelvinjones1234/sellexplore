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
  ChevronRightIcon,
  ExternalLinkIcon,
  FilesIcon,
  LinkIcon,
  Loader2Icon,
  LockIcon,
  MonitorIcon,
  MoveIcon,
  RefreshCwIcon,
  RocketIcon,
  SaveIcon,
  SmartphoneIcon,
  SquareDashedIcon,
  UnlinkIcon,
  XIcon,
} from "@/src/components/icons";

const emptySubscribe = () => () => {};
const SHEET_EASE = [0.23, 1, 0.32, 1] as const;
const SHEET_EXIT_EASE = [0.32, 0.72, 0, 1] as const;

const SECTION_LABEL_CLASS =
  "px-1 text-[11px] font-medium leading-4 tracking-[0.01em] text-[var(--dash-ink-tertiary)]";
const CARD_CLASS =
  "overflow-hidden rounded-[16px] border border-[var(--dash-border)] bg-[var(--dash-surface)] shadow-[var(--dash-shadow-card)]";
const ROW_CLASS =
  "group flex min-h-[48px] w-full items-center gap-2.5 bg-[var(--dash-surface)] px-3.5 py-1.5 text-left transition-colors duration-150 hover:bg-[var(--dash-surface-subtle)] active:bg-[var(--dash-surface-inset)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]";
const PREVIEW_ROW_CLASS =
  "flex min-h-[52px] flex-col items-stretch gap-2 px-3.5 py-2 xx:flex-row xx:items-center xx:justify-between xx:gap-2.5 xx:py-0.5";
const ICON_TILE_CLASS =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] transition-colors duration-150 group-hover:bg-[var(--dash-surface)]";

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

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid w-full shrink-0 grid-cols-2 gap-0.5 rounded-[14px] border border-[var(--dash-border)] bg-[var(--dash-canvas)] p-0.5 xx:w-[172px]"
    >
      {options.map((option) => {
        const isActive = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-[11px] px-2 text-[11.5px] active:scale-[0.97] transition-[background-color,color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] cursor-pointer ${
              isActive
                ? "bg-[var(--dash-brand-soft)] font-semibold text-[var(--dash-brand)] shadow-[0_1px_2px_rgba(15,14,13,0.06)] ring-1 ring-inset ring-[var(--dash-brand-border)]"
                : "font-medium text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)]"
            }`}
          >
            {option.icon ? (
              <span aria-hidden="true" className="shrink-0">
                {option.icon}
              </span>
            ) : null}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ToggleSwitch({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-[background-color,border-color] duration-150 ${
        checked
          ? "border-[var(--dash-brand)] bg-[var(--dash-brand)]"
          : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-inset)]"
      }`}
    >
      <span
        className={`block h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(15,14,13,0.18),0_0_0_0.5px_rgba(15,14,13,0.06)] transition-transform duration-150 ease-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </span>
  );
}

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
      ? "Upgrade to publish"
      : currentStatus === "PUBLISHED"
        ? "Republish"
        : "Publish";

  const viewportOptions = [
    {
      value: "desktop" as const,
      label: "Desktop",
      icon: <MonitorIcon className="h-3.5 w-3.5" />,
    },
    {
      value: "mobile" as const,
      label: "Mobile",
      icon: <SmartphoneIcon className="h-3.5 w-3.5" />,
    },
  ];

  const dataModeOptions = [
    { value: "live" as const, label: "Live store" },
    { value: "sample" as const, label: "Sample" },
  ];

  const previewLabelId = `${titleId}-preview`;
  const storefrontLabelId = `${titleId}-storefront`;
  const canvasLabelId = `${titleId}-canvas`;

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
            className="relative z-10 mx-auto flex max-h-[86dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[24px] border-t border-[var(--dash-border-strong)] bg-[var(--dash-surface)] shadow-[0_-16px_40px_rgba(15,14,13,0.18)] sm:mb-4 sm:rounded-[24px] sm:border sm:border-[var(--dash-border-strong)]"
          >
            {/* Grab Handle + Header */}
            <div
              onPointerDown={(e) => {
                if (!prefersReducedMotion) dragControls.start(e);
              }}
              className="shrink-0 touch-none select-none border-b border-[var(--dash-border)] bg-[var(--dash-surface)]"
            >
              <div className="flex justify-center pb-1 pt-2.5">
                <span
                  aria-hidden="true"
                  className="h-1 w-9 rounded-full bg-[var(--dash-border-strong)]"
                />
              </div>

              <div className="flex items-start justify-between gap-3 px-4 pb-3.5 pt-1">
                <div className="min-w-0 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h2
                      id={titleId}
                      className="text-[15px] font-semibold leading-5 tracking-[-0.02em] text-[var(--dash-ink)]"
                    >
                      Studio actions
                    </h2>
                    <span className="inline-flex h-6 items-center rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] px-2 tabular-nums">
                      {autosaveBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-4 text-[var(--dash-ink-tertiary)]">
                    Preview, canvas &amp; publishing controls
                  </p>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  aria-label="Close studio actions"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  className="relative -mr-0.5 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] transition-[background-color,color,transform] duration-150 after:absolute after:-inset-1 after:content-[''] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-surface)]"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[var(--dash-canvas)] px-4 py-3">
              {/* Section 1: Preview Controls */}
              <motion.section
                custom={0}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                aria-labelledby={previewLabelId}
                className="space-y-2"
              >
                <h3 id={previewLabelId} className={SECTION_LABEL_CLASS}>
                  Preview
                </h3>

                <div className={CARD_CLASS}>
                  <div className={PREVIEW_ROW_CLASS}>
                    <p className="min-w-0 text-[12.5px] font-medium leading-[17px] text-[var(--dash-ink)]">
                      Viewport
                    </p>
                    <SegmentedControl
                      label="Preview viewport"
                      value={device}
                      options={viewportOptions}
                      onChange={onDeviceChange}
                    />
                  </div>

                  <div className="mx-3.5 h-px bg-[var(--dash-border)]" />

                  <div className={PREVIEW_ROW_CLASS}>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium leading-[17px] text-[var(--dash-ink)]">
                        Preview data
                      </p>
                      <p className="mt-0.5 text-[11px] leading-4 text-[var(--dash-ink-tertiary)]">
                        {previewDataMode === "live"
                          ? "Real store data"
                          : "Placeholder data"}
                      </p>
                    </div>
                    <SegmentedControl
                      label="Preview data mode"
                      value={previewDataMode}
                      options={dataModeOptions}
                      onChange={onPreviewDataModeChange}
                    />
                  </div>
                </div>
              </motion.section>

              {/* Section 2: Storefront Navigation */}
              <motion.section
                custom={1}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                aria-labelledby={storefrontLabelId}
                className="space-y-2"
              >
                <h3 id={storefrontLabelId} className={SECTION_LABEL_CLASS}>
                  Storefront
                </h3>

                <div className={CARD_CLASS}>
                  {previewHref && (
                    <>
                      <Link
                        href={previewHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          void onOpenPreview(e, onClose);
                        }}
                        className={ROW_CLASS}
                      >
                        <span aria-hidden="true" className={ICON_TILE_CLASS}>
                          <ExternalLinkIcon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium leading-[17px] text-[var(--dash-ink)]">
                            Preview storefront
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] leading-4 text-[var(--dash-ink-tertiary)]">
                            Open your draft in a new tab
                          </span>
                        </span>
                        <ChevronRightIcon
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-[var(--dash-ink-muted)] transition-colors duration-150 group-hover:text-[var(--dash-ink-secondary)]"
                        />
                      </Link>
                      <div className="mx-3.5 h-px bg-[var(--dash-border)]" />
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPagesAndHistory();
                    }}
                    className={`${ROW_CLASS} cursor-pointer`}
                  >
                    <span aria-hidden="true" className={ICON_TILE_CLASS}>
                      <FilesIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium leading-[17px] text-[var(--dash-ink)]">
                        Pages &amp; history
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] leading-4 text-[var(--dash-ink-tertiary)]">
                        Switch pages or restore a version
                      </span>
                    </span>
                    <ChevronRightIcon
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--dash-ink-muted)] transition-colors duration-150 group-hover:text-[var(--dash-ink-secondary)]"
                    />
                  </button>
                </div>
              </motion.section>

              {/* Section 3: Canvas Behavior */}
              <motion.section
                custom={2}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
                aria-labelledby={canvasLabelId}
                className="space-y-2"
              >
                <h3 id={canvasLabelId} className={SECTION_LABEL_CLASS}>
                  Canvas
                </h3>

                <div className={CARD_CLASS}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!linksDisabled}
                    aria-labelledby={`${titleId}-links-label`}
                    aria-describedby={`${titleId}-links-desc`}
                    onClick={onToggleLinksDisabled}
                    className={`${ROW_CLASS} cursor-pointer`}
                  >
                    <span aria-hidden="true" className={ICON_TILE_CLASS}>
                      {linksDisabled ? (
                        <UnlinkIcon className="h-4 w-4" />
                      ) : (
                        <LinkIcon className="h-4 w-4" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        id={`${titleId}-links-label`}
                        className="block text-[13px] font-medium leading-[17px] text-[var(--dash-ink)]"
                      >
                        Interactive links
                      </span>
                      <span
                        id={`${titleId}-links-desc`}
                        className="mt-0.5 block text-[11px] leading-4 text-[var(--dash-ink-tertiary)]"
                      >
                        {linksDisabled
                          ? "Select elements instead of opening links"
                          : "Open links instead of selecting"}
                      </span>
                    </span>
                    <ToggleSwitch checked={!linksDisabled} />
                  </button>

                  <div className="mx-3.5 h-px bg-[var(--dash-border)]" />

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showGrid}
                    aria-labelledby={`${titleId}-grid-label`}
                    aria-describedby={`${titleId}-grid-desc`}
                    onClick={onToggleGrid}
                    className={`${ROW_CLASS} cursor-pointer`}
                  >
                    <span aria-hidden="true" className={ICON_TILE_CLASS}>
                      <SquareDashedIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        id={`${titleId}-grid-label`}
                        className="block text-[13px] font-medium leading-[17px] text-[var(--dash-ink)]"
                      >
                        Layout grid
                      </span>
                      <span
                        id={`${titleId}-grid-desc`}
                        className="mt-0.5 block text-[11px] leading-4 text-[var(--dash-ink-tertiary)]"
                      >
                        Show alignment guides on the canvas
                      </span>
                    </span>
                    <ToggleSwitch checked={showGrid} />
                  </button>

                  <div className="mx-3.5 h-px bg-[var(--dash-border)]" />

                  <button
                    type="button"
                    role="switch"
                    aria-checked={snapEnabled}
                    aria-labelledby={`${titleId}-snap-label`}
                    aria-describedby={`${titleId}-snap-desc`}
                    onClick={onToggleSnap}
                    className={`${ROW_CLASS} cursor-pointer`}
                  >
                    <span aria-hidden="true" className={ICON_TILE_CLASS}>
                      <MoveIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        id={`${titleId}-snap-label`}
                        className="block text-[13px] font-medium leading-[17px] text-[var(--dash-ink)]"
                      >
                        Snap to grid
                      </span>
                      <span
                        id={`${titleId}-snap-desc`}
                        className="mt-0.5 block text-[11px] leading-4 text-[var(--dash-ink-tertiary)]"
                      >
                        Align elements to guides and edges
                      </span>
                    </span>
                    <ToggleSwitch checked={snapEnabled} />
                  </button>
                </div>
              </motion.section>

              {/* Section 4: Quiet Destructive Action */}
              <motion.div
                custom={3}
                initial={prefersReducedMotion ? false : "hidden"}
                animate="visible"
                variants={groupVariants}
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onResetPage();
                  }}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[var(--dash-surface)] px-4 text-[12.5px] font-semibold text-[var(--dash-danger)] transition-[background-color,transform] duration-150 hover:bg-[var(--dash-danger-soft)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-canvas)]"
                >
                  <RefreshCwIcon
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0"
                  />
                  <span>Reset this page</span>
                </button>
              </motion.div>
            </div>

            {/* Sticky Thumb-Zone Action Bar (Save Draft + Publish / Republish) */}
            <div className="flex shrink-0 items-center gap-2.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  onManualSave();
                  onClose();
                }}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3.5 text-[12.5px] font-semibold text-[var(--dash-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--dash-surface-subtle)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-surface)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isPublishedProLocked ? (
                  <LockIcon
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-[var(--dash-ink-secondary)]"
                  />
                ) : (
                  <SaveIcon
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 text-[var(--dash-ink-secondary)]"
                  />
                )}
                <span>{isPublishedProLocked ? "Upgrade" : "Save draft"}</span>
              </button>

              <button
                type="button"
                disabled={publishing}
                aria-busy={publishing}
                onClick={() => {
                  onClose();
                  onPublish();
                }}
                className="inline-flex min-h-[44px] flex-[1.35] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--dash-brand)] px-4 text-[12.5px] font-semibold text-white shadow-[var(--dash-shadow-brand)] transition-[background-color,transform] duration-150 hover:bg-[var(--dash-brand-hover)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-surface)] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {publishing ? (
                  <Loader2Icon
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                    strokeWidth={1.75}
                  />
                ) : isProLockedForPublish ? (
                  <LockIcon
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                ) : (
                  <RocketIcon
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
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
