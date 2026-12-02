"use client";

import React, { useState } from "react";
import {
  ChevronDownIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  MoveIcon,
  PlusIcon,
  Trash2Icon,
} from "@/src/components/icons";
import type { OS2Scope } from "@/src/templates/os2.types";
import { useOS2Editor } from "./editor-context";

const MIME_SECTION = "application/x-sellexplore-section";
const MIME_BLOCK = "application/x-sellexplore-block";
const MIME_NEW_SECTION = "application/x-sellexplore-new-section";
const MIME_MEDIA = "application/x-sellexplore-media";

interface SectionFrameProps {
  sectionId: string;
  sectionType: string;
  label: string;
  scope: OS2Scope;
  index: number;
  totalCount: number;
  disabled?: boolean;
  removable?: boolean;
  duplicatable?: boolean;
  reorderable?: boolean;
  floatingOverlay?: boolean;
  children: React.ReactNode;
}

export function SectionFrame({
  sectionId,
  sectionType,
  label,
  scope,
  index,
  totalCount,
  disabled = false,
  removable = true,
  duplicatable = true,
  reorderable = true,
  floatingOverlay = false,
  children,
}: SectionFrameProps) {
  const {
    isDesignMode,
    elementSelectorMode,
    canvasVisualScale = 1,
    selectedTarget,
    hoveredTarget,
    onSelectTarget,
    onHoverTarget,
    onMoveSection,
    onReorderSection,
    onDuplicateSection,
    onToggleSectionDisabled,
    onDeleteSection,
    onOpenInsertModal,
    onDropNewSection,
    onDropMediaOnSection,
  } = useOS2Editor();

  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  const [dropEdge, setDropEdge] = useState<"top" | "bottom" | "media" | null>(
    null,
  );

  if (!isDesignMode || (floatingOverlay && !disabled)) {
    if (floatingOverlay && isDesignMode) {
      return <>{children}</>;
    }
    return (
      <div
        data-section-id={sectionId}
        data-section-type={sectionType}
        className="w-full @container"
      >
        {children}
      </div>
    );
  }

  const isSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    !selectedTarget?.blockId;
  const isChildSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    Boolean(selectedTarget?.blockId);
  const isHovered =
    hoveredTarget?.scope === scope && hoveredTarget?.sectionId === sectionId;

  const handleSectionDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    const types = Array.from(e.dataTransfer.types);
    if (types.includes(MIME_MEDIA)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setDropEdge("media");
      return;
    }
    if (
      types.includes(MIME_SECTION) ||
      (scope === "page" && types.includes(MIME_NEW_SECTION))
    ) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      setDropEdge(e.clientY < mid ? "top" : "bottom");
    }
  };

  const handleSectionDrop = (e: React.DragEvent<HTMLDivElement>) => {
    const edge = dropEdge;
    setDropEdge(null);

    const mediaUrl = e.dataTransfer.getData(MIME_MEDIA);
    if (mediaUrl) {
      e.preventDefault();
      e.stopPropagation();
      onDropMediaOnSection?.(scope, sectionId, mediaUrl);
      return;
    }

    const newSectionRaw = e.dataTransfer.getData(MIME_NEW_SECTION);
    if (newSectionRaw && scope === "page") {
      try {
        const parsed = JSON.parse(newSectionRaw) as { sectionType?: string };
        if (parsed.sectionType) {
          e.preventDefault();
          e.stopPropagation();
          const insertAfter = edge === "top" ? index - 1 : index;
          onDropNewSection?.(scope, parsed.sectionType, insertAfter);
          return;
        }
      } catch {
        // Ignore malformed payload
      }
    }

    const sectionRaw = e.dataTransfer.getData(MIME_SECTION);
    if (sectionRaw) {
      try {
        const parsed = JSON.parse(sectionRaw) as {
          scope?: OS2Scope;
          index?: number;
        };
        if (parsed.scope === scope && typeof parsed.index === "number") {
          e.preventDefault();
          e.stopPropagation();
          const targetIdx =
            edge === "top"
              ? parsed.index < index
                ? index - 1
                : index
              : parsed.index < index
                ? index
                : index + 1;
          const clamped = Math.max(0, Math.min(totalCount - 1, targetIdx));
          if (clamped !== parsed.index) {
            onReorderSection?.(scope, parsed.index, clamped);
          }
        }
      } catch {
        // Ignore malformed payload
      }
    }
  };

  if (disabled) {
    return (
      <div
        data-os2-section={`${scope}:${sectionId}`}
        data-section-id={sectionId}
        data-section-type={sectionType}
        onClick={(e) => {
          e.stopPropagation();
          onSelectTarget?.({ scope, sectionId });
        }}
        className={`relative w-full py-3 px-4 border-y border-dashed flex items-center justify-between gap-3 cursor-pointer transition-colors ${
          isSelected
            ? "border-[#BC5633] bg-[#faf0ec]"
            : "border-[var(--dash-border-strong,#d6d3cd)] bg-[var(--dash-surface-subtle,#f6f4f0)]"
        }`}
      >
        <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-ink-tertiary,#6b6661)]">
          <EyeOffIcon className="w-4 h-4" strokeWidth={1.6} />
          <span>{label} (hidden)</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSectionDisabled?.(scope, sectionId);
          }}
          className="px-3 py-1 rounded-full bg-[var(--dash-surface,#ffffff)] border border-[var(--dash-border-strong,#d6d3cd)] text-[12px] font-medium text-[var(--dash-ink,#0f0e0d)] hover:border-[#BC5633] hover:text-[#BC5633] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Show section</span>
        </button>
      </div>
    );
  }

  return (
    <div
      data-os2-section={`${scope}:${sectionId}`}
      data-section-id={sectionId}
      data-section-type={sectionType}
      onMouseEnter={() => onHoverTarget?.({ scope, sectionId })}
      onMouseLeave={() => onHoverTarget?.(null)}
      onDragOver={handleSectionDragOver}
      onDragLeave={() => setDropEdge(null)}
      onDrop={handleSectionDrop}
      onClick={(e) => {
        e.stopPropagation();
        onSelectTarget?.({ scope, sectionId });
      }}
      className="group/os2sec group/section relative w-full @container"
    >
      {/* Drag-and-drop insertion indicators */}
      {dropEdge === "top" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 right-0 h-[3px] bg-[var(--dash-brand,#BC5633)] z-40"
        />
      ) : null}
      {dropEdge === "bottom" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-[3px] bg-[var(--dash-brand,#BC5633)] z-40"
        />
      ) : null}
      {dropEdge === "media" ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 ring-2 ring-inset ring-[var(--dash-brand,#BC5633)] bg-[var(--dash-brand,#BC5633)]/5"
        />
      ) : null}

      {/* Zoom-invariant selection & hover outline (matches 87c143b CanvasSectionWrapper) */}
      {(isSelected || isHovered || isChildSelected || elementSelectorMode) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 transition-[box-shadow] duration-150"
          style={{
            boxShadow: isSelected
              ? `inset 0 0 0 ${Math.max(1.5, 2 * invScale)}px #BC5633`
              : isChildSelected
                ? `inset 0 0 0 ${Math.max(1, 1.5 * invScale)}px rgba(188, 86, 51, 0.55)`
                : isHovered
                  ? `inset 0 0 0 ${Math.max(1, 1.5 * invScale)}px rgba(188, 86, 51, 0.45)`
                  : `inset 0 0 0 ${Math.max(1, invScale)}px rgba(188, 86, 51, 0.3)`,
          }}
        />
      )}

      {/* Floating Section Pill (top-left, zoom-invariant) */}
      {(isSelected || isHovered || elementSelectorMode) && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ transform: `scale(${invScale})` }}
          className="absolute top-2.5 left-2.5 z-40 origin-top-left inline-flex items-center gap-1 rounded-full bg-[#0f0e0d]/90 text-white px-2.5 py-1 shadow-md backdrop-blur-sm"
        >
          <span
            draggable={reorderable}
            onDragStart={(e) => {
              const activeEl = document.activeElement as HTMLElement | null;
              if (
                activeEl?.isContentEditable ||
                (e.target as HTMLElement | null)?.closest(
                  "[data-os2-inline-editing='true']",
                )
              ) {
                e.preventDefault();
                return;
              }
              e.stopPropagation();
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData(
                MIME_SECTION,
                JSON.stringify({ scope, sectionId, index }),
              );
            }}
            className={`inline-flex items-center gap-1 text-[11px] font-medium tracking-[-0.01em] whitespace-nowrap ${
              reorderable ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            title={reorderable ? "Drag to reorder section" : label}
          >
            {reorderable ? (
              <MoveIcon className="w-3 h-3 opacity-75 shrink-0" />
            ) : null}
            <span>{label}</span>
          </span>

          {(isSelected || isHovered) && (
            <div className="flex items-center gap-0.5 ml-1 pl-1 border-l border-white/20">
              {reorderable && (
                <>
                  <button
                    type="button"
                    disabled={index <= 0}
                    onClick={() => onMoveSection?.(scope, sectionId, -1)}
                    title="Move section up"
                    aria-label={`Move ${label} up`}
                    className="p-0.5 rounded hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronDownIcon className="w-3 h-3 rotate-180" />
                  </button>
                  <button
                    type="button"
                    disabled={index >= totalCount - 1}
                    onClick={() => onMoveSection?.(scope, sectionId, 1)}
                    title="Move section down"
                    aria-label={`Move ${label} down`}
                    className="p-0.5 rounded hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronDownIcon className="w-3 h-3" />
                  </button>
                </>
              )}
              {duplicatable && onDuplicateSection && (
                <button
                  type="button"
                  onClick={() => onDuplicateSection(scope, sectionId)}
                  title="Duplicate section"
                  aria-label={`Duplicate ${label}`}
                  className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
                >
                  <CopyIcon className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleSectionDisabled?.(scope, sectionId)}
                title="Hide section"
                aria-label={`Hide ${label}`}
                className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
              >
                <EyeOffIcon className="w-3 h-3" />
              </button>
              {removable && totalCount > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteSection?.(scope, sectionId)}
                  title="Remove section"
                  aria-label={`Remove ${label}`}
                  className="p-0.5 rounded text-red-300 hover:bg-red-500/25 cursor-pointer"
                >
                  <Trash2Icon className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {children}

      {isSelected && scope === "page" && onOpenInsertModal && (
        <div
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-40 origin-center"
          style={{ transform: `translateX(-50%) scale(${invScale})` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => onOpenInsertModal(scope, index)}
            className="h-6 px-2.5 rounded-full bg-[var(--dash-brand,#BC5633)] text-white text-[11px] font-medium inline-flex items-center gap-1 shadow-sm hover:opacity-95 active:scale-[0.96] transition-transform cursor-pointer"
          >
            <PlusIcon className="w-3 h-3" />
            <span>Add section</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface BlockFrameProps {
  scope: OS2Scope;
  sectionId: string;
  blockId: string;
  blockType?: string;
  label?: string;
  index?: number;
  totalCount?: number;
  draggableBlock?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function BlockFrame({
  scope,
  sectionId,
  blockId,
  label,
  index,
  draggableBlock = true,
  className = "",
  style,
  children,
}: BlockFrameProps) {
  const {
    isDesignMode,
    elementSelectorMode,
    selectedTarget,
    onSelectTarget,
    onReorderBlock,
    onDropMediaOnSection,
  } = useOS2Editor();

  const [dragHighlight, setDragHighlight] = useState(false);

  if (!isDesignMode) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  const isSelected =
    selectedTarget?.scope === scope &&
    selectedTarget?.sectionId === sectionId &&
    selectedTarget?.blockId === blockId;

  const canDrag = Boolean(draggableBlock && typeof index === "number" && onReorderBlock);

  return (
    <div
      data-os2-target={`${scope}:${sectionId}:${blockId}`}
      data-block-id={blockId}
      title={label}
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag || typeof index !== "number") return;
        const activeEl = document.activeElement as HTMLElement | null;
        if (
          activeEl?.isContentEditable ||
          (e.target as HTMLElement | null)?.closest(
            "[data-os2-inline-editing='true']",
          )
        ) {
          e.preventDefault();
          return;
        }
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(
          MIME_BLOCK,
          JSON.stringify({ scope, sectionId, blockId, index }),
        );
      }}
      onDragOver={(e) => {
        const types = Array.from(e.dataTransfer.types);
        if (types.includes(MIME_MEDIA)) {
          e.preventDefault();
          e.stopPropagation();
          e.dataTransfer.dropEffect = "copy";
          setDragHighlight(true);
          return;
        }
        if (canDrag && types.includes(MIME_BLOCK)) {
          e.preventDefault();
          e.stopPropagation();
          setDragHighlight(true);
        }
      }}
      onDragLeave={() => setDragHighlight(false)}
      onDrop={(e) => {
        setDragHighlight(false);
        const mediaUrl = e.dataTransfer.getData(MIME_MEDIA);
        if (mediaUrl) {
          e.preventDefault();
          e.stopPropagation();
          onDropMediaOnSection?.(scope, sectionId, mediaUrl, blockId);
          return;
        }
        if (!canDrag || typeof index !== "number") return;
        const raw = e.dataTransfer.getData(MIME_BLOCK);
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw) as {
            scope?: OS2Scope;
            sectionId?: string;
            index?: number;
          };
          if (
            parsed.scope === scope &&
            parsed.sectionId === sectionId &&
            typeof parsed.index === "number" &&
            parsed.index !== index
          ) {
            e.preventDefault();
            e.stopPropagation();
            onReorderBlock?.(scope, sectionId, parsed.index, index);
          }
        } catch {
          // Ignore malformed payload
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectTarget?.({ scope, sectionId, blockId });
      }}
      style={style}
      className={`group/os2blk relative rounded-lg transition-[box-shadow,background-color] duration-150 ${
        canDrag ? "cursor-pointer" : "cursor-pointer"
      } ${
        dragHighlight
          ? "ring-2 ring-[var(--dash-brand,#BC5633)] bg-[var(--dash-brand,#BC5633)]/10"
          : isSelected
            ? "ring-2 ring-[var(--dash-brand,#BC5633)] ring-offset-2"
            : elementSelectorMode
              ? "outline outline-1 outline-dashed outline-black/25 hover:ring-1 hover:ring-[var(--dash-brand,#BC5633)]/60"
              : "hover:ring-1 hover:ring-[var(--dash-brand,#BC5633)]/50"
      } ${className}`}
    >
      {elementSelectorMode && label && !isSelected ? (
        <span className="pointer-events-none opacity-0 group-hover/os2blk:opacity-100 transition-opacity absolute -top-2.5 left-1.5 z-30 px-1.5 py-0.5 rounded bg-[#0F0E0D] text-white text-[9.5px] font-medium whitespace-nowrap shadow-xs">
          {label}
        </span>
      ) : null}
      {children}
    </div>
  );
}
