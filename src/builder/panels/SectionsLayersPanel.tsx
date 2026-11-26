"use client";

import React, { useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/useBuilderStore";
import { getTemplateManifest } from "@/src/templates/manifests";

interface SectionsLayersPanelProps {
  activePage: string;
  onInspectSelection?: () => void;
}

export default function SectionsLayersPanel({
  activePage,
  onInspectSelection,
}: SectionsLayersPanelProps) {
  const pageSections = useBuilderStore((state) => state.pageSections);
  const activeTemplateId = useBuilderStore((state) => state.activeTemplateId);
  const addSection = useBuilderStore((state) => state.addSection);
  const removeSection = useBuilderStore((state) => state.removeSection);
  const moveSection = useBuilderStore((state) => state.moveSection);
  const sectionProps = useBuilderStore((state) => state.sectionProps);
  const toggleSectionHidden = useBuilderStore(
    (state) => state.toggleSectionHidden,
  );
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedBlockId = useBuilderStore((state) => state.selectedBlockId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setHoveredSectionId = useBuilderStore(
    (state) => state.setHoveredSectionId,
  );
  const setHoveredBlockId = useBuilderStore((state) => state.setHoveredBlockId);
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const isHidden = useBuilderStore((state) => state.isHidden);
  const restoreElement = useBuilderStore((state) => state.restoreElement);
  const restoreAllElements = useBuilderStore(
    (state) => state.restoreAllElements,
  );

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const manifest = getTemplateManifest(activeTemplateId);
  const sectionIds = manifest.getPageSectionIds(activePage, pageSections);
  const missingHomeSections =
    activePage === "home"
      ? manifest.homeSections.filter((sec) => !sectionIds.includes(sec.id))
      : [];

  const hiddenElementIds = Object.entries(isHidden)
    .filter(([, hidden]) => Boolean(hidden))
    .map(([id]) => id);

  const scrollSectionIntoView = (id: string) => {
    const el = document.querySelector(`[data-section-id="${id}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="dash-overline">Page sections</p>
          <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
            {sectionIds.length}
          </span>
        </div>

        <div className="space-y-2.5">
          {sectionIds.map((sectionId, idx) => {
            const schema = manifest.sectionSchemas[sectionId];
            const label = schema?.label ?? sectionId;
            const nodes = schema?.editableNodes ?? [];
            const isSectionSelected = selectedSectionId === sectionId;
            const isSectionHidden = Boolean(sectionProps[sectionId]?.hidden);
            const isExpanded = !collapsed[sectionId] && nodes.length > 0;

            return (
              <div
                key={sectionId}
                className={`rounded-[12px] border transition-colors ${
                  isSectionSelected
                    ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]/50"
                    : "border-[var(--dash-border)] bg-[var(--dash-surface)]"
                }`}
              >
                {/* Section Header Row */}
                <div
                  onMouseEnter={() => setHoveredSectionId(sectionId)}
                  onMouseLeave={() => setHoveredSectionId(null)}
                  className="min-h-[44px] flex items-center gap-1 px-2.5 py-2"
                >
                  {nodes.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((prev) => ({
                          ...prev,
                          [sectionId]: !prev[sectionId],
                        }))
                      }
                      aria-label={isExpanded ? "Collapse layers" : "Expand layers"}
                      className="w-9 h-9 lg:w-5 lg:h-5 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] shrink-0"
                    >
                      {isExpanded ? (
                        <ChevronDownIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  ) : (
                    <span className="w-9 h-9 lg:w-5 lg:h-5 inline-flex items-center justify-center text-[var(--dash-ink-muted)] shrink-0">
                      <LayersIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={1.6} />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSectionId(sectionId);
                      setSelectedBlockId(null);
                      setIsEditingText(false);
                      scrollSectionIntoView(sectionId);
                    }}
                    className={`flex-1 min-w-0 py-1.5 lg:py-0.5 text-left text-[13px] lg:text-[12.5px] font-medium truncate cursor-pointer ${
                      isSectionHidden
                        ? "text-[var(--dash-ink-muted)] line-through"
                        : isSectionSelected
                          ? "text-[var(--dash-brand)]"
                          : "text-[var(--dash-ink)]"
                    }`}
                  >
                    {label}
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {onInspectSelection && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSectionId(sectionId);
                          setSelectedBlockId(null);
                          setIsEditingText(false);
                          scrollSectionIntoView(sectionId);
                          onInspectSelection();
                        }}
                        aria-label={`Inspect ${label}`}
                        title="Edit section properties"
                        className="lg:hidden w-10 h-10 rounded-[10px] inline-flex items-center justify-center text-[var(--dash-brand)] bg-[var(--dash-brand-soft)] active:scale-[0.96] transition-transform"
                      >
                        <EditIcon className="w-4 h-4" />
                      </button>
                    )}

                    {activePage === "home" && schema?.reorderable && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection("home", idx, idx - 1)}
                          aria-label={`Move ${label} up`}
                          title="Move up"
                          className="w-10 h-10 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-30"
                        >
                          <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3 rotate-180" strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sectionIds.length - 1}
                          onClick={() => moveSection("home", idx, idx + 1)}
                          aria-label={`Move ${label} down`}
                          title="Move down"
                          className="w-10 h-10 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-30"
                        >
                          <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={1.8} />
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleSectionHidden(sectionId)}
                      aria-label={isSectionHidden ? `Show ${label}` : `Hide ${label}`}
                      title={isSectionHidden ? "Show section" : "Hide section"}
                      className="w-10 h-10 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                    >
                      {isSectionHidden ? (
                        <EyeOffIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                      ) : (
                        <EyeIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                      )}
                    </button>

                    {activePage === "home" &&
                      schema?.removable &&
                      sectionIds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSection("home", sectionId)}
                          aria-label={`Remove ${label}`}
                          title="Remove from page"
                          className="w-10 h-10 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)]"
                        >
                          <Trash2Icon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                        </button>
                      )}
                  </div>
                </div>

                {/* Child Element Layers */}
                {isExpanded && (
                  <div className="px-2 pb-2 pt-0.5 ml-4 pl-2 border-l border-[var(--dash-border)] space-y-0.5">
                    {nodes.map((node) => {
                      const isNodeSelected = selectedBlockId === node.id;
                      const isNodeHidden = Boolean(isHidden[node.id]);

                      return (
                        <div
                          key={node.id}
                          onMouseEnter={() => setHoveredBlockId(node.id)}
                          onMouseLeave={() => setHoveredBlockId(null)}
                          className={`flex items-center justify-between gap-1.5 px-2 py-1.5 lg:py-1 rounded-[7px] text-[12px] transition-colors ${
                            isNodeSelected
                              ? "text-[var(--dash-brand)] font-medium"
                              : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isNodeHidden}
                            onClick={() => {
                              setSelectedBlockId(node.id);
                              setSelectedSectionId(null);
                              setIsEditingText(false);
                            }}
                            className={`flex-1 min-w-0 py-0.5 text-left truncate cursor-pointer ${
                              isNodeHidden
                                ? "line-through text-[var(--dash-ink-muted)] cursor-default"
                                : ""
                            }`}
                          >
                            {node.label}
                          </button>

                          {!isNodeHidden && onInspectSelection && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBlockId(node.id);
                                setSelectedSectionId(null);
                                setIsEditingText(false);
                                onInspectSelection();
                              }}
                              aria-label={`Edit ${node.label}`}
                              className="lg:hidden w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] shrink-0"
                            >
                              <EditIcon className="w-3 h-3" />
                            </button>
                          )}

                          {isNodeHidden && (
                            <button
                              type="button"
                              onClick={() => restoreElement(node.id)}
                              className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline shrink-0"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Removed Sections Back (Home) */}
      {missingHomeSections.length > 0 && (
        <div className="pt-3 border-t border-[var(--dash-border)] space-y-2">
          <p className="dash-overline">Add section</p>
          <div className="space-y-1.5">
            {missingHomeSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => addSection("home", sec.id)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/30 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                    {sec.label}
                  </p>
                  <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                    {sec.description}
                  </p>
                </div>
                <PlusIcon
                  className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                  strokeWidth={1.75}
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Hidden Elements Recovery */}
      {hiddenElementIds.length > 0 && (
        <div className="pt-3 border-t border-[var(--dash-border)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="dash-overline">Hidden elements</p>
            <button
              type="button"
              onClick={restoreAllElements}
              className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline inline-flex items-center gap-1"
            >
              <RefreshCwIcon className="w-3 h-3" strokeWidth={1.75} />
              <span>Restore all</span>
            </button>
          </div>
          <div className="space-y-1">
            {hiddenElementIds.map((id) => (
              <div
                key={id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[12px]"
              >
                <span className="truncate text-[var(--dash-ink-secondary)]">
                  {id}
                </span>
                <button
                  type="button"
                  onClick={() => restoreElement(id)}
                  className="text-[11.5px] font-medium text-[var(--dash-brand)] hover:underline shrink-0"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
