"use client";

import React, {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { CheckIcon, PlusIcon, Trash2Icon, XIcon } from "@/src/components/icons";
import type { OS2EditorPageState } from "./os2-store-bridge";
import type { OS2SectionInstance } from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

const emptySubscribe = () => () => {};
const SHEET_EASE = [0.23, 1, 0.32, 1] as const;
const SHEET_EXIT_EASE = [0.32, 0.72, 0, 1] as const;

export interface OS2MobilePageSwitcherProps {
  isOpen: boolean;
  pages: OS2EditorPageState[];
  activePageKey: string;
  manifest: TemplateManifestV2;
  storeName: string;
  storefrontCssVars: React.CSSProperties;
  onSelectPage: (pageKey: string) => void;
  onDeleteCustomPage: (pageKey: string) => void;
  onCreateCustomPage: () => void;
  onClose: () => void;
}

type MiniBlockKind =
  | "hero"
  | "product-detail"
  | "categories"
  | "merchandising"
  | "story"
  | "trust";

function classifySectionKind(
  section: OS2SectionInstance,
  pageKey: string,
  manifest: TemplateManifestV2,
): MiniBlockKind {
  const type = section.type;
  const category = manifest.os2Sections[type]?.category;

  if (type === "main-product") return "product-detail";
  if (type === "categories-page" || type === "categories-rail") {
    return "categories";
  }
  if (
    type === "main-category" ||
    type === "featured-products" ||
    type === "items-group"
  ) {
    return "merchandising";
  }
  if (type === "hero-banner" || type === "about-hero" || category === "Hero") {
    return "hero";
  }
  if (
    type === "about-gallery" ||
    type === "about-offer" ||
    category === "Story"
  ) {
    return "story";
  }
  if (category === "Merchandising") return "merchandising";
  if (category === "Page Core") {
    if (pageKey === "product-detail") return "product-detail";
    if (pageKey === "categories-index") return "categories";
    if (pageKey === "category-detail") return "merchandising";
  }
  return "trust";
}

function getEnabledSections(page: OS2EditorPageState): OS2SectionInstance[] {
  const { order = [], sections = {} } = page.templateJson ?? {};
  const enabled: OS2SectionInstance[] = [];
  for (const id of order) {
    const instance = sections[id];
    if (instance && !instance.disabled) {
      enabled.push(instance);
    }
  }
  return enabled;
}

function MiniatureSectionBlock({ kind }: { kind: MiniBlockKind }) {
  switch (kind) {
    case "hero":
      return (
        <div
          className="rounded-[5px] p-1.5 flex flex-col justify-between min-h-[34px] border"
          style={{
            backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
            borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
          }}
        >
          <div className="space-y-1">
            <div
              className="h-1.5 w-3/4 rounded-full opacity-80"
              style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
            />
            <div
              className="h-1 w-1/2 rounded-full opacity-35"
              style={{
                backgroundColor: "var(--brand-text-secondary, #6e6a68)",
              }}
            />
          </div>
          <div
            className="mt-1.5 h-2 w-7 rounded-full"
            style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
          />
        </div>
      );

    case "product-detail":
      return (
        <div className="flex flex-col gap-1.5">
          <div
            className="w-full aspect-[4/3] rounded-[5px] border flex items-end justify-center p-1"
            style={{
              backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
              borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
            }}
          >
            <div className="flex items-center gap-0.5">
              <span
                className="w-1.5 h-1.5 rounded-full opacity-70"
                style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full opacity-25"
                style={{ backgroundColor: "var(--brand-text-muted, #9a9694)" }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full opacity-25"
                style={{ backgroundColor: "var(--brand-text-muted, #9a9694)" }}
              />
            </div>
          </div>
          <div className="space-y-1 px-0.5">
            <div
              className="h-1.5 w-4/5 rounded-full opacity-75"
              style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
            />
            <div
              className="h-1 w-1/3 rounded-full opacity-85"
              style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
            />
            <div className="flex items-center gap-1 pt-0.5">
              <span
                className="h-2 w-4 rounded-full border"
                style={{
                  borderColor: "var(--brand-border-strong, rgba(15,14,13,0.14))",
                }}
              />
              <span
                className="h-2 w-4 rounded-full border"
                style={{
                  borderColor: "var(--brand-border-strong, rgba(15,14,13,0.14))",
                }}
              />
              <span
                className="h-2 w-4 rounded-full border"
                style={{
                  borderColor: "var(--brand-border-strong, rgba(15,14,13,0.14))",
                }}
              />
            </div>
            <div
              className="h-2.5 w-full rounded-full mt-0.5"
              style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
            />
          </div>
        </div>
      );

    case "categories":
      return (
        <div className="space-y-1">
          <div
            className="h-1 w-2/5 rounded-full opacity-55"
            style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
          />
          <div className="grid grid-cols-2 gap-1">
            {[0, 1, 2, 3].map((tile) => (
              <div
                key={tile}
                className="aspect-[5/4] rounded-[4px] border p-0.5 flex items-end"
                style={{
                  backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
                  borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
                }}
              >
                <div
                  className="h-1.5 w-3/4 rounded-[2px]"
                  style={{
                    backgroundColor: "var(--brand-surface, #ffffff)",
                    border: "0.5px solid var(--brand-border, rgba(15,14,13,0.08))",
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      );

    case "merchandising":
      return (
        <div className="space-y-1">
          <div
            className="h-1 w-2/5 rounded-full opacity-55"
            style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
          />
          <div className="grid grid-cols-2 gap-1">
            {[0, 1].map((card) => (
              <div key={card} className="space-y-0.5">
                <div
                  className="aspect-square rounded-[4px] border"
                  style={{
                    backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
                    borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
                  }}
                />
                <div
                  className="h-1 w-4/5 rounded-full opacity-60"
                  style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
                />
                <div
                  className="h-1 w-1/2 rounded-full opacity-75"
                  style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
                />
              </div>
            ))}
          </div>
        </div>
      );

    case "story":
      return (
        <div className="grid grid-cols-2 gap-1 items-center">
          <div
            className="aspect-[4/3] rounded-[4px] border"
            style={{
              backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
              borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
            }}
          />
          <div className="space-y-1 px-0.5">
            <div
              className="h-1.5 w-full rounded-full opacity-70"
              style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
            />
            <div
              className="h-1 w-4/5 rounded-full opacity-35"
              style={{
                backgroundColor: "var(--brand-text-secondary, #6e6a68)",
              }}
            />
            <div
              className="h-1 w-3/5 rounded-full opacity-35"
              style={{
                backgroundColor: "var(--brand-text-secondary, #6e6a68)",
              }}
            />
          </div>
        </div>
      );

    case "trust":
      return (
        <div
          className="rounded-[4px] border p-1 grid grid-cols-3 gap-1"
          style={{
            backgroundColor: "var(--brand-surface-subtle, #f8f9fa)",
            borderColor: "var(--brand-border, rgba(15,14,13,0.08))",
          }}
        >
          {[0, 1, 2].map((col) => (
            <div key={col} className="flex flex-col items-center gap-0.5">
              <span
                className="w-2 h-2 rounded-full opacity-75"
                style={{ backgroundColor: "var(--brand-primary, #BC5633)" }}
              />
              <span
                className="h-0.5 w-4/5 rounded-full opacity-45"
                style={{ backgroundColor: "var(--brand-text, #0f0e0d)" }}
              />
            </div>
          ))}
        </div>
      );
  }
}

function MiniaturePagePreviewBody({
  enabledSections,
  pageKey,
  manifest,
}: {
  enabledSections: OS2SectionInstance[];
  pageKey: string;
  manifest: TemplateManifestV2;
}) {
  if (enabledSections.length === 0) {
    return (
      <div
        className="flex-1 min-h-0 flex items-center justify-center rounded-[5px] border border-dashed p-2"
        style={{
          borderColor: "var(--brand-border-strong, rgba(15,14,13,0.16))",
        }}
      >
        <span
          className="text-[7px] font-medium tracking-tight opacity-55"
          style={{ color: "var(--brand-text-muted, #9a9694)" }}
        >
          Empty page
        </span>
      </div>
    );
  }

  const visibleSections = enabledSections.slice(0, 4);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
      {visibleSections.map((section, idx) => (
        <MiniatureSectionBlock
          key={`${section.type}-${idx}`}
          kind={classifySectionKind(section, pageKey, manifest)}
        />
      ))}
    </div>
  );
}

export default function OS2MobilePageSwitcher({
  isOpen,
  pages,
  activePageKey,
  manifest,
  storeName,
  storefrontCssVars,
  onSelectPage,
  onDeleteCustomPage,
  onCreateCustomPage,
  onClose,
}: OS2MobilePageSwitcherProps) {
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
      const sheet = sheetRef.current;
      if (!sheet) return;
      const activeCard = sheet.querySelector<HTMLElement>(
        '[aria-current="page"]',
      );
      if (activeCard) {
        activeCard.focus({ preventScroll: true });
      } else {
        closeBtnRef.current?.focus({ preventScroll: true });
      }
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

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 z-[75] flex flex-col justify-end"
          role="presentation"
        >
          {/* Backdrop Scrim */}
          <motion.div
            key="mobile-page-switcher-backdrop"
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

          {/* Slide-Up Page Sheet */}
          <motion.div
            key="mobile-page-switcher-sheet"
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
            className="relative z-10 w-full max-h-[86dvh] rounded-t-[24px] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] shadow-[0_-16px_40px_rgba(15,14,13,0.18)] flex flex-col overflow-hidden"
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
                      Pages
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[10.5px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                      {pages.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-0.5">
                    Tap a page to switch
                  </p>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  aria-label="Close pages menu"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={onClose}
                  className="relative w-9 h-9 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 inline-flex items-center justify-center shrink-0 cursor-pointer after:content-[''] after:absolute after:-inset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Miniature Pages Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[var(--dash-canvas)] px-4 py-3.5">
              <div className="grid grid-cols-2 gap-3">
                {pages.map((page, index) => {
                  const isActive = page.pageKey === activePageKey;
                  const enabledSections = getEnabledSections(page);
                  const enabledSectionCount = enabledSections.length;

                  return (
                    <motion.div
                      key={page.pageKey}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 12 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.24,
                        delay: prefersReducedMotion
                          ? 0
                          : Math.min(index * 0.035, 0.21),
                        ease: SHEET_EASE,
                      }}
                      className="relative"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectPage(page.pageKey)}
                        aria-current={isActive ? "page" : undefined}
                        className="group w-full text-left flex flex-col gap-1.5 rounded-[16px] active:scale-[0.97] transition-transform duration-150 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--dash-canvas)]"
                      >
                        {/* Outer Page Card Frame */}
                        <div
                          className={`relative w-full aspect-[3/4.1] rounded-[16px] p-[5px] transition-[border-color,box-shadow,background-color] duration-150 ${
                            isActive
                              ? "bg-[var(--dash-brand-soft)] ring-2 ring-[var(--dash-brand)] shadow-[0_6px_18px_rgba(188,86,51,0.16)]"
                              : "bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[0_1px_3px_rgba(15,14,13,0.05),0_4px_10px_-2px_rgba(15,14,13,0.04)] group-hover:border-[var(--dash-border-strong)]"
                          }`}
                        >
                          {/* Inner Miniature Page Sheet */}
                          <div
                            className="w-full h-full rounded-[11px] overflow-hidden border flex flex-col relative select-none pointer-events-none"
                            style={{
                              ...storefrontCssVars,
                              backgroundColor: "var(--brand-bg, #ffffff)",
                              borderColor:
                                "var(--brand-border, rgba(15,14,13,0.08))",
                            }}
                          >
                            {/* Miniature Storefront Navbar */}
                            <div
                              className="h-4 px-2 flex items-center justify-between gap-1 border-b shrink-0"
                              style={{
                                backgroundColor:
                                  "var(--brand-surface, #ffffff)",
                                borderColor:
                                  "var(--brand-border, rgba(15,14,13,0.08))",
                              }}
                            >
                              <span
                                className="text-[6px] font-semibold tracking-tight truncate max-w-[65%]"
                                style={{
                                  color: "var(--brand-text, #0f0e0d)",
                                }}
                              >
                                {storeName}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className="w-2.5 h-0.5 rounded-full opacity-35"
                                  style={{
                                    backgroundColor:
                                      "var(--brand-text, #0f0e0d)",
                                  }}
                                />
                                <span
                                  className="w-2.5 h-0.5 rounded-full opacity-35"
                                  style={{
                                    backgroundColor:
                                      "var(--brand-text, #0f0e0d)",
                                  }}
                                />
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      "var(--brand-primary, #BC5633)",
                                  }}
                                />
                              </div>
                            </div>

                            {/* Miniature Page Content */}
                            <div className="flex-1 min-h-0 p-1.5 flex flex-col overflow-hidden">
                              <MiniaturePagePreviewBody
                                enabledSections={enabledSections}
                                pageKey={page.pageKey}
                                manifest={manifest}
                              />
                            </div>

                            {/* Miniature Storefront Footer */}
                            <div
                              className="h-3.5 px-2 flex items-center justify-between border-t shrink-0"
                              style={{
                                backgroundColor:
                                  "var(--brand-surface-subtle, #f8f9fa)",
                                borderColor:
                                  "var(--brand-border, rgba(15,14,13,0.08))",
                              }}
                            >
                              <span
                                className="w-5 h-0.5 rounded-full opacity-35"
                                style={{
                                  backgroundColor:
                                    "var(--brand-text, #0f0e0d)",
                                }}
                              />
                              <span
                                className="w-3 h-0.5 rounded-full opacity-25"
                                style={{
                                  backgroundColor:
                                    "var(--brand-text-secondary, #6e6a68)",
                                }}
                              />
                            </div>
                          </div>

                          {/* Active Check Badge */}
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[var(--dash-brand)] text-white shadow-sm flex items-center justify-center ring-2 ring-[var(--dash-surface)]"
                            >
                              <CheckIcon className="w-3 h-3" />
                            </span>
                          )}

                          {/* Custom Hidden Micro-badge */}
                          {page.isCustom && !page.isPublished && (
                            <span className="absolute bottom-2.5 left-2.5 px-1.5 py-0.5 rounded-full bg-[var(--dash-surface)]/95 border border-[var(--dash-border-strong)] text-[9px] font-semibold text-[var(--dash-ink-secondary)]">
                              Hidden
                            </span>
                          )}
                        </div>

                        {/* Label Metadata Beneath Rectangle */}
                        <div className="px-1 min-w-0">
                          <p
                            className={`text-[12.5px] leading-snug truncate ${
                              isActive
                                ? "font-semibold text-[var(--dash-brand)]"
                                : "font-medium text-[var(--dash-ink)]"
                            }`}
                          >
                            {page.title}
                          </p>
                          <div className="flex items-center justify-between gap-1.5 text-[10.5px] leading-tight">
                            <span className="font-mono text-[var(--dash-ink-tertiary)] truncate">
                              {page.route}
                            </span>
                            <span className="tabular-nums text-[var(--dash-ink-muted)] shrink-0">
                              {enabledSectionCount}{" "}
                              {enabledSectionCount === 1 ? "sec" : "secs"}
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Custom Page Delete Action (Sibling, never nested) */}
                      {page.isCustom && (
                        <button
                          type="button"
                          aria-label={`Delete ${page.title}`}
                          onClick={() => onDeleteCustomPage(page.pageKey)}
                          className="absolute top-2 left-2 z-10 w-7 h-7 rounded-full bg-[var(--dash-surface)]/95 border border-[var(--dash-border-strong)] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center shadow-xs active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer after:content-[''] after:absolute after:-inset-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Sticky Bottom Footer */}
            <div className="shrink-0 bg-[var(--dash-surface)] border-t border-[var(--dash-border)] px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={onCreateCustomPage}
                className="w-full min-h-[44px] px-4 rounded-full bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[var(--dash-brand)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Create custom page</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
