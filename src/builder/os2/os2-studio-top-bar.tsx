"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  LinkIcon,
  Loader2Icon,
  LockIcon,
  MinusIcon,
  MonitorIcon,
  MoreHorizontalIcon,
  MoveIcon,
  PlusIcon,
  RedoIcon,
  RefreshCwIcon,
  SaveIcon,
  SmartphoneIcon,
  SquareDashedIcon,
  Trash2Icon,
  UndoIcon,
  UnlinkIcon,
} from "@/src/components/icons";
import {
  ZOOM_PRESETS,
  type AutosaveStatus,
} from "./os2-editor-constants";
import { AutosaveIndicator } from "./os2-editor-modals";
import type { OS2EditorPageState } from "./os2-store-bridge";

export interface OS2StudioTopBarProps {
  pageMenuRef: React.RefObject<HTMLDivElement | null>;
  zoomMenuRef: React.RefObject<HTMLDivElement | null>;
  isMobileViewport: boolean;
  isPageMenuOpen: boolean;
  isZoomMenuOpen: boolean;
  isOverflowMenuOpen: boolean;
  activePageTitle: string | undefined;
  activePageKey: string;
  orderedPages: OS2EditorPageState[];
  currentStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  device: "desktop" | "mobile";
  zoom: "fit" | number;
  calculatedZoom: number;
  maxZoom?: number;
  mounted: boolean;
  canUndo: boolean;
  canRedo: boolean;
  showGrid: boolean;
  snapEnabled: boolean;
  linksDisabled: boolean;
  autosaveStatus: AutosaveStatus;
  isPublishedProLocked: boolean;
  previewHref: string | null;
  publishing: boolean;
  isProLockedForPublish: boolean;
  onExitClick: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  onTogglePageMenu: () => void;
  onSelectPage: (pageKey: string) => void;
  onDeleteCustomPage: (pageKey: string) => void | Promise<void>;
  onOpenCreateCustomPage: () => void;
  onDeviceChange: (device: "desktop" | "mobile") => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onToggleZoomMenu: () => void;
  onSelectZoom: (zoom: "fit" | number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleLinksDisabled: () => void;
  onManualSave: () => void;
  onOpenResetConfirm: () => void;
  onOpenPreview: (e: React.MouseEvent<HTMLAnchorElement>) => void | Promise<void>;
  onPublishClick: () => void;
  onToggleOverflowMenu: () => void;
}

export default function OS2StudioTopBar({
  pageMenuRef,
  zoomMenuRef,
  isMobileViewport,
  isPageMenuOpen,
  isZoomMenuOpen,
  isOverflowMenuOpen,
  activePageTitle,
  activePageKey,
  orderedPages,
  currentStatus,
  device,
  zoom,
  calculatedZoom,
  maxZoom = 150,
  mounted,
  canUndo,
  canRedo,
  showGrid,
  snapEnabled,
  linksDisabled,
  autosaveStatus,
  isPublishedProLocked,
  previewHref,
  publishing,
  isProLockedForPublish,
  onExitClick,
  onTogglePageMenu,
  onSelectPage,
  onDeleteCustomPage,
  onOpenCreateCustomPage,
  onDeviceChange,
  onZoomOut,
  onZoomIn,
  onToggleZoomMenu,
  onSelectZoom,
  onUndo,
  onRedo,
  onToggleGrid,
  onToggleSnap,
  onToggleLinksDisabled,
  onManualSave,
  onOpenResetConfirm,
  onOpenPreview,
  onPublishClick,
  onToggleOverflowMenu,
}: OS2StudioTopBarProps) {
  return (
    <header className="flex-none min-h-[52px] sm:h-12 bg-[var(--dash-surface)] border-b border-[var(--dash-border-strong)] flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-3.5 z-40">
      {/* Left: Exit + Page Context + Theme Status */}
      <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink">
        <Link
          href="/dashboard/store-settings/store-appearance/templates"
          title="Back to templates"
          aria-label="Back to templates"
          onClick={onExitClick}
          className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-auto sm:h-8 inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
        >
          <ArrowLeftIcon className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Exit</span>
        </Link>

        <div className="hidden sm:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

        {/* Page Dropdown */}
        <div ref={pageMenuRef} className="relative min-w-0 max-w-full">
          <button
            type="button"
            aria-expanded={isPageMenuOpen}
            aria-haspopup={isMobileViewport ? "dialog" : "menu"}
            aria-label={`Switch page (${activePageTitle ?? "Home"})`}
            onClick={onTogglePageMenu}
            className="min-h-[44px] sm:min-h-0 sm:h-8 max-w-full px-2.5 rounded-full hover:bg-[var(--dash-surface-inset)] inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,border-color,transform] duration-150 cursor-pointer"
          >
            <span className="truncate max-w-[54px] min-[400px]:max-w-[82px] sm:max-w-[140px]">
              {activePageTitle ?? "Home"}
            </span>
            <ChevronDownIcon
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--dash-ink-tertiary)] shrink-0 transition-transform duration-200 ease-out ${
                isPageMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isPageMenuOpen && !isMobileViewport && (
            <div className="hidden md:block absolute left-0 top-full mt-1.5 w-64 max-w-[calc(100vw-20px)] p-1.5 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
              {orderedPages.map((page) => {
                const active = page.pageKey === activePageKey;
                return (
                  <div
                    key={page.pageKey}
                    className={`flex items-center justify-between gap-1 rounded-[9px] px-2.5 py-2 sm:py-1.5 transition-colors duration-150 ${
                      active
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPage(page.pageKey)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <span className="text-[12px] truncate">{page.title}</span>
                      <span className="text-[10px] font-mono shrink-0 text-[var(--dash-ink-tertiary)]">
                        {page.route}
                      </span>
                    </button>
                    {page.isCustom ? (
                      <button
                        type="button"
                        onClick={() => void onDeleteCustomPage(page.pageKey)}
                        aria-label={`Delete ${page.title}`}
                        className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white shrink-0 cursor-pointer transition-colors"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </button>
                    ) : active ? (
                      <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[var(--dash-brand)]" />
                    ) : null}
                  </div>
                );
              })}
              <div className="pt-1 border-t border-[var(--dash-border)]">
                <button
                  type="button"
                  onClick={onOpenCreateCustomPage}
                  className="w-full h-8 px-2.5 rounded-[9px] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Create custom page</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="hidden xl:inline-flex items-center gap-1.5 min-w-0">
          <span className="h-4 w-px bg-[var(--dash-border-strong)] mr-0.5 shrink-0" />
          <span
            className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold shrink-0 ${
              currentStatus === "PUBLISHED"
                ? "border-[#15803D] text-[#15803D]"
                : "border-[var(--dash-border-strong)] text-[var(--dash-ink-secondary)]"
            }`}
          >
            {currentStatus === "PUBLISHED" ? "Live" : "Draft"}
          </span>
        </div>
      </div>

      {/* Center: Viewport Switcher (md+) | Zoom (all viewports) | Undo/Redo | Grid & Snap */}
      <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
        {/* Breakpoint switcher */}
        <div className="hidden md:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
          <button
            type="button"
            title="Desktop viewport (1920px)"
            onClick={() => onDeviceChange("desktop")}
            className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
              device === "desktop"
                ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <MonitorIcon className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Desktop</span>
          </button>
          <button
            type="button"
            title="Mobile viewport (375px)"
            onClick={() => onDeviceChange("mobile")}
            className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
              device === "mobile"
                ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <SmartphoneIcon className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Mobile</span>
          </button>
        </div>

        <div className="hidden md:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

        {/* Zoom Controls (Visible on mobile & desktop) */}
        <div
          ref={zoomMenuRef}
          className="flex items-center min-h-[44px] sm:min-h-0 sm:h-8 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] px-0.5 sm:px-1 relative"
        >
          <button
            type="button"
            disabled={calculatedZoom <= ZOOM_PRESETS[0]}
            onClick={onZoomOut}
            title="Zoom out"
            aria-label="Zoom out"
            className="w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <MinusIcon className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onToggleZoomMenu}
            aria-label="Choose zoom level"
            className="min-h-[36px] sm:min-h-0 px-1 sm:px-1.5 text-[10.5px] sm:text-[11px] font-medium tabular-nums text-[var(--dash-ink)] whitespace-nowrap cursor-pointer"
          >
            <span data-zoom-readout="true" className="sm:hidden">
              {zoom === "fit" ? `Fit ${calculatedZoom}%` : `${calculatedZoom}%`}
            </span>
            <span data-zoom-readout="true" className="hidden sm:inline">
              {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${calculatedZoom}%`}
            </span>
          </button>
          <button
            type="button"
            disabled={calculatedZoom >= maxZoom}
            onClick={onZoomIn}
            title="Zoom in"
            aria-label="Zoom in"
            className="w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
          >
            <PlusIcon className="w-3 h-3" />
          </button>

          {isZoomMenuOpen && (
            <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-32 max-w-[calc(100vw-16px)] p-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
              <button
                type="button"
                onClick={() => onSelectZoom("fit")}
                className={`w-full px-2.5 py-1.5 rounded-[8px] text-[11px] text-left ${
                  zoom === "fit"
                    ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                    : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                Fit to screen
              </button>
              {ZOOM_PRESETS.filter((preset) => preset <= maxZoom).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onSelectZoom(preset)}
                    className={`w-full px-2.5 py-1.5 rounded-[8px] text-[11px] text-left tabular-nums ${
                      zoom === preset
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    {preset}%
                  </button>
                ),
              )}
            </div>
          )}
        </div>

        <div className="hidden md:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

        {/* Undo / Redo Pill (visible on mobile & desktop) */}
        <div className="inline-flex items-center min-h-[44px] sm:min-h-0 sm:h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] shrink-0">
          <button
            type="button"
            disabled={!mounted || !canUndo}
            onClick={onUndo}
            title="Undo (Cmd/Ctrl + Z)"
            aria-label="Undo"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer"
          >
            <UndoIcon className="w-3.5 h-3.5" />
          </button>
          <span
            className="w-px h-3.5 bg-[var(--dash-border-strong)]"
            aria-hidden="true"
          />
          <button
            type="button"
            disabled={!mounted || !canRedo}
            onClick={onRedo}
            title="Redo (Cmd/Ctrl + Shift + Z)"
            aria-label="Redo"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer"
          >
            <RedoIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Link-Lock / Interactive Mode Toggle */}
        <button
          type="button"
          aria-pressed={linksDisabled}
          aria-label={
            linksDisabled
              ? "Links Disabled (Click to Edit). Switch to Interactive Links"
              : "Interactive Links (Click to Navigate). Switch to Edit Mode"
          }
          title={
            linksDisabled
              ? "Links Disabled (Click to Edit)"
              : "Interactive Links (Click to Navigate)"
          }
          onClick={onToggleLinksDisabled}
          className={`hidden sm:inline-flex min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 rounded-full border items-center gap-1 text-[11px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-1 cursor-pointer shrink-0 ${
            linksDisabled
              ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
              : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
          }`}
        >
          {linksDisabled ? (
            <UnlinkIcon className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <LinkIcon className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden xl:inline whitespace-nowrap">
            {linksDisabled ? "Links Off" : "Interactive"}
          </span>
        </button>

        {/* Precision Grid & Snap */}
        <div className="hidden lg:flex items-center gap-1 pl-0.5">
          <button
            type="button"
            onClick={onToggleGrid}
            title="Toggle column grid (G)"
            className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
              showGrid
                ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <SquareDashedIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Grid</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnap}
            title="Toggle magnetic snapping"
            className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
              snapEnabled
                ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <MoveIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Snap</span>
          </button>
        </div>
      </div>

      {/* Right: Save Status, Reset, Preview, Publish & Mobile Overflow */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <button
          type="button"
          disabled={autosaveStatus === "saving"}
          onClick={onManualSave}
          title={
            isPublishedProLocked
              ? "Upgrade to save changes to this Pro theme"
              : "Click to save draft now (Cmd/Ctrl + S)"
          }
          className="hidden sm:inline-flex items-center h-8 px-2.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] transition-colors cursor-pointer disabled:opacity-60"
        >
          <AutosaveIndicator
            status={autosaveStatus}
            isLocked={isPublishedProLocked}
          />
        </button>

        <div className="hidden sm:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

        <button
          type="button"
          onClick={onOpenResetConfirm}
          title={`Reset ${activePageTitle ?? "active page"} to default sections and styles`}
          aria-label={`Reset ${activePageTitle ?? "active page"} to defaults`}
          className="hidden lg:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] hover:border-[var(--dash-danger)] hover:text-[var(--dash-danger)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
        >
          <RefreshCwIcon className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Reset</span>
        </button>

        {previewHref && (
          <Link
            href={previewHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              void onOpenPreview(e);
            }}
            aria-label="Preview live storefront draft"
            title="Preview live storefront draft in new tab"
            className="hidden sm:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
          >
            <ExternalLinkIcon className="w-3.5 h-3.5" />
            <span>Preview</span>
          </Link>
        )}

        {/* OS 2.0 Publish Button (hidden on mobile; available in Studio Actions modal) */}
        <button
          type="button"
          disabled={publishing}
          onClick={onPublishClick}
          className="hidden md:inline-flex h-8 px-3.5 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
        >
          {publishing ? (
            <Loader2Icon
              className="w-3.5 h-3.5 animate-spin"
              strokeWidth={1.75}
            />
          ) : isProLockedForPublish ? (
            <LockIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          ) : (
            <SaveIcon
              className="hidden sm:block w-3.5 h-3.5"
              strokeWidth={1.75}
            />
          )}
          <span className="text-[11px] sm:text-[11.5px] font-semibold">
            {publishing
              ? "Publishing…"
              : isProLockedForPublish
                ? "Upgrade"
                : currentStatus === "PUBLISHED"
                  ? "Republish"
                  : "Publish"}
          </span>
        </button>

        {/* Mobile Overflow Menu Trigger (opens bottom-to-top Studio Actions modal) */}
        <div className="md:hidden relative shrink-0">
          <button
            type="button"
            onClick={onToggleOverflowMenu}
            aria-label="More studio actions"
            aria-expanded={isOverflowMenuOpen}
            className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              isOverflowMenuOpen
                ? "text-[var(--dash-brand)]"
                : "text-[var(--dash-ink)]"
            }`}
          >
            <MoreHorizontalIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
