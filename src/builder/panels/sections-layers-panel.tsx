"use client";

import { useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LayersIcon,
  MoveIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { getOS2SectionDynamicSchema } from "@/src/builder/os2/os2-store-bridge";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { getTemplateManifest } from "@/src/templates/manifests";
import type {
  OS2BlockSchema,
  OS2Scope,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import { isOS2Manifest } from "@/src/templates/template.types";

const MIME_TREE_SECTION = "application/x-sellexplore-tree-section";

interface SectionsLayersPanelProps {
  activePage: string;
  onInspectSelection?: () => void;
  onOpenOS2InsertModal?: (scope: OS2Scope, insertAfterIndex?: number) => void;
}

export default function SectionsLayersPanel({
  activePage,
  onInspectSelection,
  onOpenOS2InsertModal,
}: SectionsLayersPanelProps) {
  const os2Mode = useBuilderStore((state) => state.os2Mode);
  const os2HeaderGroup = useBuilderStore((state) => state.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((state) => state.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((state) => state.os2PagesByKey);
  const activePageKey = useBuilderStore((state) => state.activePageKey);
  const pageSections = useBuilderStore((state) => state.pageSections);
  const activeTemplateId = useBuilderStore((state) => state.activeTemplateId);
  const addSection = useBuilderStore((state) => state.addSection);
  const removeSection = useBuilderStore((state) => state.removeSection);
  const moveSection = useBuilderStore((state) => state.moveSection);
  const sectionProps = useBuilderStore((state) => state.sectionProps);
  const toggleSectionHidden = useBuilderStore(
    (state) => state.toggleSectionHidden,
  );
  const addOS2Section = useBuilderStore((state) => state.addOS2Section);
  const duplicateOS2Section = useBuilderStore(
    (state) => state.duplicateOS2Section,
  );
  const removeOS2Section = useBuilderStore((state) => state.removeOS2Section);
  const moveOS2Section = useBuilderStore((state) => state.moveOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (state) => state.toggleOS2SectionDisabled,
  );
  const addOS2Block = useBuilderStore((state) => state.addOS2Block);
  const removeOS2Block = useBuilderStore((state) => state.removeOS2Block);
  const moveOS2Block = useBuilderStore((state) => state.moveOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (state) => state.toggleOS2BlockDisabled,
  );

  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const selectedBlockId = useBuilderStore((state) => state.selectedBlockId);
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const selectedOS2Block = useBuilderStore((state) => state.selectedOS2Block);
  const setSelectedOS2Block = useBuilderStore(
    (state) => state.setSelectedOS2Block,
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
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);

  const manifest = getTemplateManifest(activeTemplateId);

  const hiddenElementIds = Object.entries(isHidden)
    .filter(([, hidden]) => Boolean(hidden))
    .map(([id]) => id);

  const scrollSectionIntoView = (id: string) => {
    const el = document.querySelector(`[data-section-id="${id}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  if (os2Mode && isOS2Manifest(manifest)) {
    const activeOS2Page = os2PagesByKey[activePageKey];
    const pageContainer = activeOS2Page?.templateJson ?? {
      sections: {},
      order: [],
    };

    const presentTypes = new Set(
      Object.values(pageContainer.sections).map((s) => s.type),
    );
    const missingDefaultHomeSchemas =
      activePageKey === "home"
        ? Object.entries(manifest.defaultPageTemplates.home.sections)
            .filter(([id, inst]) => !presentTypes.has(inst.type) && id !== "footer-1")
            .map(([id, inst]) => ({
              id,
              schema: manifest.os2Sections[inst.type],
            }))
            .filter((entry) => Boolean(entry.schema))
        : [];

    const renderOS2ScopeGroup = (
      scope: OS2Scope,
      groupTitle: string,
      order: string[],
      sections: Record<string, OS2SectionInstance>,
    ) => (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="dash-overline">{groupTitle}</p>
          <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-muted)]">
            {order.length}
          </span>
        </div>

        <div className="space-y-2">
          {order.map((sectionId, idx) => {
            const inst = sections[sectionId];
            if (!inst) return null;
            const schema = getOS2SectionDynamicSchema(sectionId, inst, manifest);
            const label = schema?.label ?? sectionId;
            const nodes = schema?.editableNodes ?? [];
            const os2Blocks = inst.blocks ?? {};
            const os2BlockOrder = inst.blockOrder ?? [];
            const os2BlockSchemas = schema?.os2Schema?.blocks ?? [];
            const hasChildren = nodes.length > 0 || os2BlockOrder.length > 0;
            const isSectionSelected = selectedSectionId === sectionId;
            const isSectionHidden = Boolean(
              inst.disabled || sectionProps[sectionId]?.hidden,
            );
            const isExpanded = !collapsed[sectionId] && hasChildren;
            const canReorder = Boolean(schema?.reorderable);
            const canDuplicate = Boolean(schema?.duplicatable && scope === "page");
            const canRemove = Boolean(
              scope === "page" && schema?.removable && order.length > 1,
            );
            const rowDragKey = `${scope}:${sectionId}`;

            return (
              <div
                key={sectionId}
                onDragOver={(e) => {
                  if (!canReorder) return;
                  if (e.dataTransfer.types.includes(MIME_TREE_SECTION)) {
                    e.preventDefault();
                    setDragTargetKey(rowDragKey);
                  }
                }}
                onDragLeave={() => {
                  if (dragTargetKey === rowDragKey) setDragTargetKey(null);
                }}
                onDrop={(e) => {
                  setDragTargetKey(null);
                  const raw = e.dataTransfer.getData(MIME_TREE_SECTION);
                  if (!raw) return;
                  try {
                    const parsed = JSON.parse(raw) as {
                      scope?: OS2Scope;
                      index?: number;
                    };
                    if (
                      parsed.scope === scope &&
                      typeof parsed.index === "number" &&
                      parsed.index !== idx
                    ) {
                      e.preventDefault();
                      moveOS2Section(scope, parsed.index, idx);
                    }
                  } catch {
                    // Ignore malformed DnD payload
                  }
                }}
                className={`rounded-[12px] border transition-colors ${
                  dragTargetKey === rowDragKey
                    ? "border-[var(--dash-brand)] ring-2 ring-[var(--dash-brand)]/25 bg-[var(--dash-brand-soft)]/30"
                    : isSectionSelected
                      ? "border-[var(--dash-brand-border)] bg-[var(--dash-brand-soft)]/50"
                      : "border-[var(--dash-border)] bg-[var(--dash-surface)]"
                }`}
              >
                <div
                  onMouseEnter={() => setHoveredSectionId(sectionId)}
                  onMouseLeave={() => setHoveredSectionId(null)}
                  className="min-h-[44px] flex items-center gap-1 px-2.5 py-2"
                >
                  {canReorder && (
                    <span
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData(
                          MIME_TREE_SECTION,
                          JSON.stringify({ scope, index: idx }),
                        );
                      }}
                      title="Drag to reorder section"
                      className="w-5 h-5 rounded inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] cursor-grab active:cursor-grabbing shrink-0"
                    >
                      <MoveIcon className="w-3 h-3" />
                    </span>
                  )}

                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((prev) => ({
                          ...prev,
                          [sectionId]: !prev[sectionId],
                        }))
                      }
                      aria-label={isExpanded ? "Collapse layers" : "Expand layers"}
                      className="w-8 h-8 lg:w-5 lg:h-5 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-ink)] shrink-0"
                    >
                      {isExpanded ? (
                        <ChevronDownIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                  ) : (
                    <span className="w-8 h-8 lg:w-5 lg:h-5 inline-flex items-center justify-center text-[var(--dash-ink-muted)] shrink-0">
                      <LayersIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={1.6} />
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSectionId(sectionId);
                      setSelectedBlockId(null);
                      setSelectedOS2Block(null);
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
                          setSelectedOS2Block(null);
                          setIsEditingText(false);
                          scrollSectionIntoView(sectionId);
                          onInspectSelection();
                        }}
                        aria-label={`Inspect ${label}`}
                        title="Edit section properties"
                        className="lg:hidden w-9 h-9 rounded-[10px] inline-flex items-center justify-center text-[var(--dash-brand)] bg-[var(--dash-brand-soft)] active:scale-[0.96] transition-transform"
                      >
                        <EditIcon className="w-4 h-4" />
                      </button>
                    )}

                    {canReorder && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveOS2Section(scope, idx, idx - 1)}
                          aria-label={`Move ${label} up`}
                          title="Move up"
                          className="w-9 h-9 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-30"
                        >
                          <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3 rotate-180" strokeWidth={1.8} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === order.length - 1}
                          onClick={() => moveOS2Section(scope, idx, idx + 1)}
                          aria-label={`Move ${label} down`}
                          title="Move down"
                          className="w-9 h-9 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-30"
                        >
                          <ChevronDownIcon className="w-3.5 h-3.5 lg:w-3 lg:h-3" strokeWidth={1.8} />
                        </button>
                      </>
                    )}

                    {canDuplicate && (
                      <button
                        type="button"
                        onClick={() =>
                          duplicateOS2Section(scope, sectionId, manifest)
                        }
                        aria-label={`Duplicate ${label}`}
                        title="Duplicate section"
                        className="hidden lg:inline-flex w-6 h-6 rounded-full items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                      >
                        <CopyIcon className="w-3 h-3" strokeWidth={1.7} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleOS2SectionDisabled(scope, sectionId)}
                      aria-label={isSectionHidden ? `Show ${label}` : `Hide ${label}`}
                      title={isSectionHidden ? "Show section" : "Hide section"}
                      className="w-9 h-9 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                    >
                      {isSectionHidden ? (
                        <EyeOffIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                      ) : (
                        <EyeIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                      )}
                    </button>

                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => removeOS2Section(scope, sectionId)}
                        aria-label={`Remove ${label}`}
                        title="Remove from page"
                        className="w-9 h-9 lg:w-6 lg:h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)]"
                      >
                        <Trash2Icon className="w-4 h-4 lg:w-3.5 lg:h-3.5" strokeWidth={1.6} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Child Element Layers (canvas editable nodes + OS 2.0 blocks) */}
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

                    {os2BlockOrder.map((bId, bIdx) => {
                      const block = os2Blocks[bId];
                      if (!block) return null;
                      const bSchema: OS2BlockSchema | undefined =
                        os2BlockSchemas.find((b) => b.type === block.type);
                      const isBSelected =
                        selectedOS2Block?.scope === scope &&
                        selectedOS2Block?.sectionId === sectionId &&
                        selectedOS2Block?.blockId === bId;
                      const bLabel = bSchema?.name ?? block.type;
                      return (
                        <div
                          key={bId}
                          className={`flex items-center justify-between gap-1 px-2 py-1 rounded-[7px] text-[12px] transition-colors ${
                            isBSelected
                              ? "bg-[var(--dash-brand-soft)]/60 text-[var(--dash-brand)] font-medium"
                              : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOS2Block({
                                scope,
                                sectionId,
                                blockId: bId,
                              });
                              onInspectSelection?.();
                            }}
                            className={`flex-1 min-w-0 py-0.5 text-left truncate cursor-pointer ${
                              block.disabled ? "line-through opacity-50" : ""
                            }`}
                          >
                            {bLabel}
                          </button>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={bIdx === 0}
                              onClick={() =>
                                moveOS2Block(scope, sectionId, bIdx, bIdx - 1)
                              }
                              aria-label="Move block up"
                              className="w-5 h-5 rounded inline-flex items-center justify-center hover:bg-black/5 disabled:opacity-30"
                            >
                              <ChevronDownIcon className="w-3 h-3 rotate-180" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                toggleOS2BlockDisabled(scope, sectionId, bId)
                              }
                              aria-label={block.disabled ? "Show block" : "Hide block"}
                              className="w-5 h-5 rounded inline-flex items-center justify-center hover:bg-black/5"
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
                                removeOS2Block(scope, sectionId, bId)
                              }
                              aria-label="Remove block"
                              className="w-5 h-5 rounded inline-flex items-center justify-center text-[var(--dash-ink-muted)] hover:text-[var(--dash-danger)]"
                            >
                              <Trash2Icon className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {os2BlockSchemas.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1">
                        {os2BlockSchemas.map((bs) => (
                          <button
                            key={bs.type}
                            type="button"
                            onClick={() => addOS2Block(scope, sectionId, bs)}
                            className="px-2 py-1 rounded-md border border-dashed border-[var(--dash-border-strong)] text-[11px] font-medium text-[var(--dash-ink-secondary)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1"
                          >
                            <PlusIcon className="w-3 h-3" />
                            <span>{bs.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="space-y-5 pb-8">
        {os2HeaderGroup.order.length > 0 &&
          renderOS2ScopeGroup(
            "header",
            "Header",
            os2HeaderGroup.order,
            os2HeaderGroup.sections,
          )}

        {renderOS2ScopeGroup(
          "page",
          activeOS2Page?.title || "Page sections",
          pageContainer.order,
          pageContainer.sections,
        )}

        {onOpenOS2InsertModal && (
          <button
            type="button"
            onClick={() => onOpenOS2InsertModal("page")}
            className="w-full h-10 lg:h-9 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/30 text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <PlusIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Add section</span>
          </button>
        )}

        {missingDefaultHomeSchemas.length > 0 && (
          <div className="pt-3 border-t border-[var(--dash-border)] space-y-2">
            <p className="dash-overline">Quick add</p>
            <div className="space-y-1.5">
              {missingDefaultHomeSchemas.map(({ id, schema }) =>
                schema ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => addOS2Section("page", schema)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/30 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                        {schema.name}
                      </p>
                      {schema.description && (
                        <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                          {schema.description}
                        </p>
                      )}
                    </div>
                    <PlusIcon
                      className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                      strokeWidth={1.75}
                    />
                  </button>
                ) : null,
              )}
            </div>
          </div>
        )}

        {os2FooterGroup.order.length > 0 && (
          <div className="pt-3 border-t border-[var(--dash-border)]">
            {renderOS2ScopeGroup(
              "footer",
              "Footer",
              os2FooterGroup.order,
              os2FooterGroup.sections,
            )}
          </div>
        )}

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

  // Legacy v1 path
  const sectionIds = manifest.getPageSectionIds(activePage, pageSections);
  const missingHomeSections =
    activePage === "home"
      ? manifest.homeSections.filter((sec) => !sectionIds.includes(sec.id))
      : [];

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
