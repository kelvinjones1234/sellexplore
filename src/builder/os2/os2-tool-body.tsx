"use client";

import React from "react";
import { RefreshCwIcon } from "@/src/components/icons";
import ElementsPanel from "@/src/builder/panels/elements-panel";
import MediaPanel from "@/src/builder/panels/media-panel";
import PagesPanel from "@/src/builder/panels/pages-panel";
import SectionsLayersPanel from "@/src/builder/panels/sections-layers-panel";
import TextPanel from "@/src/builder/panels/text-panel";
import BrandSettings from "@/src/builder/utils/brand-settings";
import type { OS2Scope } from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import type { BuilderToolId } from "./os2-editor-constants";
import type { OS2EditorPageState } from "./os2-store-bridge";
import OS2ThemeSettingsPanel from "./os2-theme-settings-panel";

export interface OS2ToolBodyProps {
  tool: BuilderToolId;
  isMobile: boolean;
  mobileStructureTab: "sections" | "elements" | "text";
  activePageKey: string;
  activePageTitle: string | undefined;
  manifest: TemplateManifestV2;
  storeThemeId: string;
  gridSize: 4 | 8 | 16;
  customPages: OS2EditorPageState[];
  onChangeMobileStructureTab: (tab: "sections" | "elements" | "text") => void;
  onInspectSelection: () => void;
  onOpenOS2InsertModal: (scope: OS2Scope, insertAfterIndex?: number) => void;
  onSelectPage: (pageKey: string) => void;
  onCloseMobileSheet: () => void;
  onCreateCustomPage: () => void;
  onToggleCustomPagePublished: (pageKey: string, published: boolean) => void;
  onDeleteCustomPage: (pageKey: string) => void;
  onRollback: (versionId: string) => Promise<void>;
  onSetGridSize: (step: 4 | 8 | 16) => void;
  onOpenResetConfirm: () => void;
}

export default function OS2ToolBody({
  tool,
  isMobile,
  mobileStructureTab,
  activePageKey,
  activePageTitle,
  manifest,
  storeThemeId,
  gridSize,
  customPages,
  onChangeMobileStructureTab,
  onInspectSelection,
  onOpenOS2InsertModal,
  onSelectPage,
  onCloseMobileSheet,
  onCreateCustomPage,
  onToggleCustomPagePublished,
  onDeleteCustomPage,
  onRollback,
  onSetGridSize,
  onOpenResetConfirm,
}: OS2ToolBodyProps) {
  switch (tool) {
    case "sections":
      return (
        <div className="p-3 space-y-3">
          {isMobile && (
            <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[9px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
              {(
                [
                  { id: "sections", label: "Sections" },
                  { id: "elements", label: "Elements" },
                  { id: "text", label: "Text" },
                ] as const
              ).map((sub) => {
                const active = mobileStructureTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onChangeMobileStructureTab(sub.id)}
                    className={`h-8 rounded-[7px] text-[11px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          )}

          {isMobile && mobileStructureTab === "elements" ? (
            <ElementsPanel
              activePage={activePageKey}
              onInspectSelection={onInspectSelection}
            />
          ) : isMobile && mobileStructureTab === "text" ? (
            <TextPanel
              activePage={activePageKey}
              onInspectSelection={onInspectSelection}
            />
          ) : (
            <SectionsLayersPanel
              activePage={activePageKey}
              onInspectSelection={onInspectSelection}
              onOpenOS2InsertModal={onOpenOS2InsertModal}
            />
          )}
        </div>
      );
    case "elements":
      return (
        <div className="p-3">
          <ElementsPanel
            activePage={activePageKey}
            onInspectSelection={onInspectSelection}
          />
        </div>
      );
    case "text":
      return (
        <div className="p-3">
          <TextPanel
            activePage={activePageKey}
            onInspectSelection={onInspectSelection}
          />
        </div>
      );
    case "media":
      return (
        <div className="p-3">
          <MediaPanel activePage={activePageKey} />
        </div>
      );
    case "theme":
      return (
        <div className="p-3 space-y-5">
          <BrandSettings />
          {(manifest.presets?.length ||
            manifest.settingsSchema.some((g) => g.settings.length > 0)) && (
            <div className="pt-3.5 border-t border-[var(--dash-border)]">
              <OS2ThemeSettingsPanel
                manifest={manifest}
                excludeBrandKeys={true}
              />
            </div>
          )}
        </div>
      );
    case "settings":
      return (
        <div className="p-3 space-y-4">
          <PagesPanel
            activePage={activePageKey}
            setActivePage={onSelectPage}
            onAfterSelectPage={isMobile ? onCloseMobileSheet : undefined}
            customPages={customPages}
            onCreateCustomPage={onCreateCustomPage}
            onToggleCustomPagePublished={onToggleCustomPagePublished}
            onDeleteCustomPage={onDeleteCustomPage}
            storeThemeId={storeThemeId}
            onOS2Rollback={onRollback}
          />

          <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="dash-overline">Snap Grid Step</span>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {([4, 8, 16] as const).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => onSetGridSize(step)}
                    className={`h-7 px-2.5 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
                      gridSize === step
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {step}px
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
            <p className="dash-overline">Reset active page</p>
            <p className="text-[11px] text-[var(--dash-ink-tertiary)] leading-snug">
              Restore default sections, copy, and styles for{" "}
              <span className="font-medium text-[var(--dash-ink-secondary)]">
                {activePageTitle ?? "this page"}
              </span>{" "}
              while keeping other pages and theme settings intact. A backup
              snapshot is saved automatically.
            </p>
            <button
              type="button"
              onClick={onOpenResetConfirm}
              className="w-full h-9 lg:h-8 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white text-[11.5px] font-medium text-[var(--dash-danger)] inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
            >
              <RefreshCwIcon className="w-3.5 h-3.5" />
              <span>Reset page to defaults</span>
            </button>
          </div>
        </div>
      );
  }
}
