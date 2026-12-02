"use client";

import React, { useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import type {
  OS2Scope,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import { useOS2EditorStore } from "./use-os2-editor-store";

interface OS2SectionsTreeProps {
  manifest: TemplateManifestV2;
  onOpenAddSection: (scope: OS2Scope) => void;
  onInspectMobile?: () => void;
}

export default function OS2SectionsTree({
  manifest,
  onOpenAddSection,
  onInspectMobile,
}: OS2SectionsTreeProps) {
  const activePageKey = useOS2EditorStore((s) => s.activePageKey);
  const headerGroup = useOS2EditorStore((s) => s.headerGroup);
  const footerGroup = useOS2EditorStore((s) => s.footerGroup);
  const pagesByKey = useOS2EditorStore((s) => s.pagesByKey);
  const selectedTarget = useOS2EditorStore((s) => s.selectedTarget);
  const setSelectedTarget = useOS2EditorStore((s) => s.setSelectedTarget);
  const setHoveredTarget = useOS2EditorStore((s) => s.setHoveredTarget);
  const moveSection = useOS2EditorStore((s) => s.moveSection);
  const toggleSectionDisabled = useOS2EditorStore(
    (s) => s.toggleSectionDisabled,
  );
  const removeSection = useOS2EditorStore((s) => s.removeSection);
  const addBlock = useOS2EditorStore((s) => s.addBlock);
  const moveBlock = useOS2EditorStore((s) => s.moveBlock);
  const toggleBlockDisabled = useOS2EditorStore((s) => s.toggleBlockDisabled);
  const removeBlock = useOS2EditorStore((s) => s.removeBlock);

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [blockPickerFor, setBlockPickerFor] = useState<string | null>(null);

  const activePage = pagesByKey[activePageKey];
  const pageContainer = activePage?.templateJson ?? { sections: {}, order: [] };

  const renderGroup = (
    scope: OS2Scope,
    groupTitle: string,
    container: { sections: Record<string, OS2SectionInstance>; order: string[] },
  ) => {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <p className="dash-overline">{groupTitle}</p>
          <span className="text-[10.5px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
            {container.order.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {container.order.map((sectionId, idx) => {
            const inst = container.sections[sectionId];
            if (!inst) return null;
            const schema = manifest.os2Sections[inst.type];
            const label = schema?.name ?? inst.type;
            const blockOrder =
              inst.blockOrder ?? Object.keys(inst.blocks ?? {});
            const hasBlockDefs = Boolean(schema?.blocks?.length);
            const isExpanded = !collapsed[sectionId] && (blockOrder.length > 0 || hasBlockDefs);
            const isSelected =
              selectedTarget?.scope === scope &&
              selectedTarget?.sectionId === sectionId &&
              !selectedTarget?.blockId;
            const canRemove =
              scope === "page"
                ? (schema?.limit ?? 99) > 1 && container.order.length > 1
                : container.order.length > 1;

            const availableBlocksToAdd = (schema?.blocks ?? []).filter((bDef) => {
              if (bDef.limit === undefined) return true;
              const existingCount = blockOrder.filter(
                (bId) => inst.blocks?.[bId]?.type === bDef.type,
              ).length;
              return existingCount < bDef.limit;
            });

            const maxBlocksReached =
              schema?.maxBlocks !== undefined &&
              blockOrder.length >= schema.maxBlocks;

            return (
              <div
                key={sectionId}
                className={`rounded-[10px] border transition-colors ${
                  isSelected
                    ? "border-[var(--dash-brand)] bg-[var(--dash-surface)]"
                    : "border-[var(--dash-border)] bg-[var(--dash-surface)]"
                }`}
              >
                <div
                  onMouseEnter={() => setHoveredTarget({ scope, sectionId })}
                  onMouseLeave={() => setHoveredTarget(null)}
                  className={`min-h-[38px] lg:min-h-[34px] flex items-center gap-1 px-2 py-1 ${
                    !hasBlockDefs || !isExpanded ? "rounded-[9px]" : "rounded-t-[9px]"
                  } ${
                    isSelected
                      ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)]"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                  }`}
                >
                  {hasBlockDefs ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((prev) => ({
                          ...prev,
                          [sectionId]: !prev[sectionId],
                        }))
                      }
                      aria-label={isExpanded ? "Collapse blocks" : "Expand blocks"}
                      className={`w-6 h-6 rounded-md inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isSelected
                          ? "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                          : "text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
                      }`}
                    >
                      {isExpanded ? (
                        <ChevronDownIcon className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRightIcon className="w-3.5 h-3.5" />
                      )}
                    </button>
                  ) : (
                    <span
                      className={`w-6 h-6 inline-flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "text-[var(--dash-brand)]"
                          : "text-[var(--dash-ink-muted)]"
                      }`}
                    >
                      <LayersIcon className="w-3.5 h-3.5" />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTarget({ scope, sectionId });
                      onInspectMobile?.();
                    }}
                    className={`flex-1 min-w-0 text-left text-[12px] truncate cursor-pointer ${
                      inst.disabled
                        ? "line-through text-[var(--dash-ink-muted)] font-medium"
                        : isSelected
                          ? "text-[var(--dash-ink)] font-semibold"
                          : "text-[var(--dash-ink)] font-medium"
                    }`}
                  >
                    {label}
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(scope, idx, idx - 1)}
                      title="Move up"
                      aria-label={`Move ${label} up`}
                      className={`w-7 h-7 lg:w-6 lg:h-6 rounded-md inline-flex items-center justify-center disabled:opacity-30 cursor-pointer transition-colors ${
                        isSelected
                          ? "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
                      }`}
                    >
                      <ChevronDownIcon className="w-3 h-3 rotate-180" />
                    </button>
                    <button
                      type="button"
                      disabled={idx >= container.order.length - 1}
                      onClick={() => moveSection(scope, idx, idx + 1)}
                      title="Move down"
                      aria-label={`Move ${label} down`}
                      className={`w-7 h-7 lg:w-6 lg:h-6 rounded-md inline-flex items-center justify-center disabled:opacity-30 cursor-pointer transition-colors ${
                        isSelected
                          ? "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
                      }`}
                    >
                      <ChevronDownIcon className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSectionDisabled(scope, sectionId)}
                      title={inst.disabled ? "Show section" : "Hide section"}
                      aria-label={inst.disabled ? `Show ${label}` : `Hide ${label}`}
                      className={`w-7 h-7 lg:w-6 lg:h-6 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors ${
                        isSelected
                          ? "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface)]"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)]"
                      }`}
                    >
                      {inst.disabled ? (
                        <EyeOffIcon className="w-3.5 h-3.5" />
                      ) : (
                        <EyeIcon className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {canRemove && (
                      <>
                        <span
                          aria-hidden="true"
                          className="w-px h-3.5 mx-0.5 bg-[var(--dash-border-strong)]"
                        />
                        <button
                          type="button"
                          onClick={() => removeSection(scope, sectionId)}
                          title="Remove section"
                          aria-label={`Remove ${label}`}
                          className="w-7 h-7 lg:w-6 lg:h-6 rounded-md inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:bg-[var(--dash-danger)] hover:text-white cursor-pointer transition-colors"
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Nested Blocks */}
                {hasBlockDefs && isExpanded && (
                  <div className="px-2 pb-2 pt-1 ml-4 pl-2 border-l border-[var(--dash-border)] space-y-1">
                    {blockOrder.map((blockId, bIdx) => {
                      const block = inst.blocks?.[blockId];
                      if (!block) return null;
                      const bSchema = schema?.blocks?.find(
                        (b) => b.type === block.type,
                      );
                      const bLabel = bSchema?.name ?? block.type;
                      const isBSelected =
                        selectedTarget?.scope === scope &&
                        selectedTarget?.sectionId === sectionId &&
                        selectedTarget?.blockId === blockId;

                      return (
                        <div
                          key={blockId}
                          className={`flex items-center justify-between gap-1 px-2 py-1 rounded-[8px] text-[11.5px] transition-colors ${
                            isBSelected
                              ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold border-l-2 border-l-[var(--dash-brand)]"
                              : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTarget({ scope, sectionId, blockId });
                              onInspectMobile?.();
                            }}
                            className={`flex-1 min-w-0 text-left truncate cursor-pointer ${
                              block.disabled
                                ? "line-through text-[var(--dash-ink-muted)]"
                                : ""
                            }`}
                          >
                            {bLabel}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={bIdx === 0}
                              onClick={() =>
                                moveBlock(scope, sectionId, bIdx, bIdx - 1)
                              }
                              aria-label={`Move ${bLabel} up`}
                              className={`w-6 h-6 lg:w-5 lg:h-5 rounded-md inline-flex items-center justify-center disabled:opacity-30 cursor-pointer transition-colors ${
                                isBSelected
                                  ? "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)]"
                                  : "text-[var(--dash-ink-tertiary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
                              }`}
                            >
                              <ChevronDownIcon className="w-3 h-3 rotate-180" />
                            </button>
                            <button
                              type="button"
                              disabled={bIdx >= blockOrder.length - 1}
                              onClick={() =>
                                moveBlock(scope, sectionId, bIdx, bIdx + 1)
                              }
                              aria-label={`Move ${bLabel} down`}
                              className={`w-6 h-6 lg:w-5 lg:h-5 rounded-md inline-flex items-center justify-center disabled:opacity-30 cursor-pointer transition-colors ${
                                isBSelected
                                  ? "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)]"
                                  : "text-[var(--dash-ink-tertiary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
                              }`}
                            >
                              <ChevronDownIcon className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleBlockDisabled(scope, sectionId, blockId)
                              }
                              aria-label={block.disabled ? "Show block" : "Hide block"}
                              className={`w-6 h-6 lg:w-5 lg:h-5 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors ${
                                isBSelected
                                  ? "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)]"
                                  : "text-[var(--dash-ink-tertiary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
                              }`}
                            >
                              {block.disabled ? (
                                <EyeOffIcon className="w-3 h-3" />
                              ) : (
                                <EyeIcon className="w-3 h-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                removeBlock(scope, sectionId, blockId)
                              }
                              aria-label={`Remove ${bLabel}`}
                              className="w-6 h-6 lg:w-5 lg:h-5 rounded-md inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:bg-[var(--dash-danger)] hover:text-white cursor-pointer transition-colors"
                            >
                              <Trash2Icon className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {!maxBlocksReached && availableBlocksToAdd.length > 0 && (
                      <div className="pt-0.5 relative">
                        {availableBlocksToAdd.length === 1 ? (
                          <button
                            type="button"
                            onClick={() =>
                              addBlock(scope, sectionId, availableBlocksToAdd[0])
                            }
                            className="w-full h-7 px-2 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink)] transition-colors cursor-pointer"
                          >
                            <PlusIcon className="w-3 h-3" />
                            <span>Add {availableBlocksToAdd[0].name}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setBlockPickerFor((curr) =>
                                  curr === sectionId ? null : sectionId,
                                )
                              }
                              className="w-full h-7 px-2 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink)] transition-colors cursor-pointer"
                            >
                              <PlusIcon className="w-3 h-3" />
                              <span>Add block</span>
                            </button>
                            {blockPickerFor === sectionId && (
                              <div className="mt-1 p-1 rounded-xl border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] shadow-md space-y-0.5">
                                {availableBlocksToAdd.map((bDef) => (
                                  <button
                                    key={bDef.type}
                                    type="button"
                                    onClick={() => {
                                      addBlock(scope, sectionId, bDef);
                                      setBlockPickerFor(null);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg text-left text-[11.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] cursor-pointer transition-colors"
                                  >
                                    {bDef.name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onOpenAddSection(scope)}
          className="w-full h-9 lg:h-8 px-3 rounded-[9px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
        >
          <PlusIcon className="w-3.5 h-3.5" />
          <span>Add section</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {renderGroup("header", "Header", headerGroup)}
      <div className="pt-4 border-t border-[var(--dash-border)]">
        {renderGroup(
          "page",
          `Template · ${activePage?.title ?? activePageKey}`,
          pageContainer,
        )}
      </div>
      <div className="pt-4 border-t border-[var(--dash-border)]">
        {renderGroup("footer", "Footer", footerGroup)}
      </div>
    </div>
  );
}
