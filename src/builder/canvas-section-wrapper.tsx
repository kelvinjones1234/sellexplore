"use client";

import React from "react";
import {
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import { getTemplateManifest } from "@/src/templates/manifests";

interface CanvasSectionWrapperProps {
  sectionId: string;
  label?: string;
  pageId?: string;
  children: React.ReactNode;
}

export default function CanvasSectionWrapper({
  sectionId,
  label,
  pageId = "home",
  children,
}: CanvasSectionWrapperProps) {
  const selectedSectionId = useBuilderStore((state) => state.selectedSectionId);
  const hoveredSectionId = useBuilderStore((state) => state.hoveredSectionId);
  const setSelectedSectionId = useBuilderStore(
    (state) => state.setSelectedSectionId,
  );
  const setHoveredSectionId = useBuilderStore(
    (state) => state.setHoveredSectionId,
  );
  const setSelectedBlockId = useBuilderStore(
    (state) => state.setSelectedBlockId,
  );
  const setIsEditingText = useBuilderStore((state) => state.setIsEditingText);
  const isHidden = useBuilderStore(
    (state) => Boolean(state.sectionProps[sectionId]?.hidden),
  );
  const toggleSectionHidden = useBuilderStore(
    (state) => state.toggleSectionHidden,
  );
  const pageSections = useBuilderStore((state) => state.pageSections);
  const activeTemplateId = useBuilderStore((state) => state.activeTemplateId);
  const moveSection = useBuilderStore((state) => state.moveSection);
  const canvasVisualScale = useBuilderStore((state) => state.canvasVisualScale);

  const manifest = getTemplateManifest(activeTemplateId);
  const schema = manifest.sectionSchemas[sectionId];
  const displayLabel = label ?? schema?.label ?? sectionId;
  const isSelected = selectedSectionId === sectionId;
  const isHovered = hoveredSectionId === sectionId;
  const showChrome = isSelected || isHovered;
  const invScale = 1 / Math.max(0.3, Math.min(2, canvasVisualScale || 1));

  const sections = pageSections[pageId] ?? [];
  const index = sections.indexOf(sectionId);
  const canReorder = Boolean(schema?.reorderable && index !== -1);

  const handleSelect = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSectionId(sectionId);
    setSelectedBlockId(null);
    setIsEditingText(false);
  };

  if (isHidden) {
    return (
      <div
        data-section-id={sectionId}
        onClick={handleSelect}
        className={`relative w-full py-3 px-4 border-y border-dashed flex items-center justify-between gap-3 cursor-pointer transition-colors ${
          isSelected
            ? "border-[#BC5633] bg-[#faf0ec]"
            : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)]"
        }`}
      >
        <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-ink-tertiary)]">
          <EyeOffIcon className="w-4 h-4" strokeWidth={1.6} />
          <span>{displayLabel} (hidden)</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleSectionHidden(sectionId);
          }}
          className="px-3 py-1 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[12px] font-medium text-[var(--dash-ink)] hover:border-[#BC5633] hover:text-[#BC5633] inline-flex items-center gap-1.5 transition-colors"
        >
          <EyeIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
          <span>Show section</span>
        </button>
      </div>
    );
  }

  return (
    <div
      data-section-id={sectionId}
      onClick={handleSelect}
      onMouseEnter={() => setHoveredSectionId(sectionId)}
      onMouseLeave={() => {
        if (hoveredSectionId === sectionId) setHoveredSectionId(null);
      }}
      className="relative w-full group/section"
    >
      {children}

      {/* Zoom-invariant selection/hover outline */}
      {showChrome && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
          style={{
            boxShadow: isSelected
              ? `inset 0 0 0 ${Math.max(1.5, 2 * invScale)}px #BC5633`
              : `inset 0 0 0 ${Math.max(1, 1.5 * invScale)}px rgba(188, 86, 51, 0.45)`,
          }}
        />
      )}

      {/* Floating Section Pill (top-left of section) */}
      {showChrome && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2.5 left-2.5 z-40 origin-top-left inline-flex items-center gap-1 rounded-full bg-[#0f0e0d]/90 text-white px-2.5 py-1 shadow-md backdrop-blur-sm"
          style={{ transform: `scale(${invScale})` }}
        >
          <span className="text-[11px] font-medium tracking-[-0.01em] whitespace-nowrap">
            {displayLabel}
          </span>

          {canReorder && (
            <div className="flex items-center gap-0.5 ml-1 pl-1 border-l border-white/20">
              <button
                type="button"
                disabled={index <= 0}
                onClick={() => moveSection(pageId, index, index - 1)}
                aria-label={`Move ${displayLabel} up`}
                title="Move section up"
                className="p-1.5 sm:p-0.5 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer active:scale-[0.96] transition-[background-color,transform]"
              >
                <ChevronDownIcon className="w-3 h-3 rotate-180" strokeWidth={2} />
              </button>
              <button
                type="button"
                disabled={index >= sections.length - 1}
                onClick={() => moveSection(pageId, index, index + 1)}
                aria-label={`Move ${displayLabel} down`}
                title="Move section down"
                className="p-1.5 sm:p-0.5 rounded hover:bg-white/15 disabled:opacity-35 cursor-pointer active:scale-[0.96] transition-[background-color,transform]"
              >
                <ChevronDownIcon className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => toggleSectionHidden(sectionId)}
            aria-label={`Hide ${displayLabel}`}
            title="Hide section"
            className="p-1.5 sm:p-0.5 rounded hover:bg-white/15 ml-0.5 cursor-pointer active:scale-[0.96] transition-[background-color,transform]"
          >
            <EyeOffIcon className="w-3 h-3" strokeWidth={1.8} />
          </button>
        </div>
      )}
    </div>
  );
}
