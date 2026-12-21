"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDownIcon, XIcon } from "@/src/components/icons";
import InspectorPanel from "@/src/builder/panels/inspector-panel";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import type { BuilderToolId, MobileSheetTab } from "./os2-editor-constants";

export interface OS2MobileToolSheetProps {
  mobileSheet: MobileSheetTab | null;
  mobileSheetTitle: string;
  mobileSheetExpanded: boolean;
  isMobileViewport: boolean;
  activePageKey: string;
  catalog: StoreCatalogData | null;
  customPageRoutes: { label: string; href: string }[];
  focusedField?: { key: string; nonce: number } | null;
  onToggleExpand: () => void;
  onClose: () => void;
  renderToolBody: (tool: BuilderToolId, isMobile: boolean) => React.ReactNode;
}

export default function OS2MobileToolSheet({
  mobileSheet,
  mobileSheetTitle,
  mobileSheetExpanded,
  isMobileViewport,
  activePageKey,
  catalog,
  customPageRoutes,
  focusedField,
  onToggleExpand,
  onClose,
  renderToolBody,
}: OS2MobileToolSheetProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {mobileSheet && (
        <div className="lg:hidden fixed inset-0 z-[65] flex flex-col justify-end md:flex-row md:justify-end">
          <motion.div
            key="mobile-tool-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.14 : 0.22,
              ease: [0.23, 1, 0.32, 1],
            }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0F0E0D]/35 backdrop-blur-[1.5px]"
          />
          <motion.div
            key={`mobile-tool-sheet-${isMobileViewport ? "mobile" : "tablet"}`}
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : isMobileViewport
                  ? { y: "100%" }
                  : { x: "100%" }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1, transition: { duration: 0.15 } }
                : isMobileViewport
                  ? {
                      y: 0,
                      transition: {
                        type: "spring",
                        stiffness: 360,
                        damping: 36,
                        mass: 0.9,
                      },
                    }
                  : {
                      x: 0,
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
                : isMobileViewport
                  ? {
                      y: "100%",
                      transition: {
                        duration: 0.22,
                        ease: [0.32, 0.72, 0, 1],
                      },
                    }
                  : {
                      x: "100%",
                      transition: {
                        duration: 0.22,
                        ease: [0.32, 0.72, 0, 1],
                      },
                    }
            }
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 w-full md:w-[360px] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] md:border-t-0 md:border-l md:border-[var(--dash-border-strong)] shadow-[0_-16px_40px_rgba(15,14,13,0.18)] flex flex-col rounded-t-[24px] md:rounded-none pb-[env(safe-area-inset-bottom)] overflow-hidden transition-[height] duration-200 ease-out ${
              mobileSheetExpanded ? "h-[86dvh]" : "h-[54dvh]"
            } md:h-full`}
          >
            <button
              type="button"
              aria-label={
                mobileSheetExpanded ? "Collapse panel" : "Expand panel"
              }
              onClick={onToggleExpand}
              className="md:hidden flex justify-center pt-2.5 pb-1 w-full cursor-pointer"
            >
              <span className="w-9 h-1 rounded-full bg-[var(--dash-border-strong)]" />
            </button>

            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--dash-border)] shrink-0 bg-[var(--dash-surface)]">
              <span className="text-[13.5px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] truncate">
                {mobileSheetTitle}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label={
                    mobileSheetExpanded ? "Collapse panel" : "Expand panel"
                  }
                  title={
                    mobileSheetExpanded ? "Collapse panel" : "Expand panel"
                  }
                  onClick={onToggleExpand}
                  className="md:hidden relative w-9 h-9 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 inline-flex items-center justify-center cursor-pointer after:content-[''] after:absolute after:-inset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                >
                  <ChevronDownIcon
                    className={`w-4 h-4 transition-transform duration-200 ease-out ${
                      mobileSheetExpanded ? "rotate-0" : "rotate-180"
                    }`}
                  />
                </button>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={onClose}
                  className="relative w-9 h-9 rounded-full inline-flex items-center justify-center bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer after:content-[''] after:absolute after:-inset-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              {mobileSheet === "inspector" ? (
                <InspectorPanel
                  activePage={activePageKey}
                  catalog={catalog}
                  customPageRoutes={customPageRoutes}
                  focusedField={focusedField}
                  onCollapse={onClose}
                />
              ) : (
                renderToolBody(mobileSheet, true)
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
