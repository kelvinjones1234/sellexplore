"use client";

import React, { useMemo, useState } from "react";
import { PlusIcon, SearchIcon, XIcon } from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  isSectionAllowedInTarget,
  type OS2Scope,
  type OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";

interface OS2SectionPickerModalProps {
  manifest: TemplateManifestV2;
  scope: OS2Scope;
  insertAfterIndex?: number;
  onClose: () => void;
}

export default function OS2SectionPickerModal({
  manifest,
  scope,
  insertAfterIndex,
  onClose,
}: OS2SectionPickerModalProps) {
  const [query, setQuery] = useState("");
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const addOS2Section = useBuilderStore((s) => s.addOS2Section);

  const activePage = os2PagesByKey[activePageKey];
  const activePageIsCustom = activePage?.isCustom;
  const container =
    scope === "header"
      ? os2HeaderGroup
      : scope === "footer"
        ? os2FooterGroup
        : (activePage?.templateJson ?? { sections: {}, order: [] });

  const eligibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(manifest.os2Sections).filter((schema) => {
      const allowed = isSectionAllowedInTarget(
        schema,
        {
          scope,
          pageKey: activePageKey,
          isCustomPage: activePageIsCustom,
        },
        container.order,
        container.sections,
      );
      if (!allowed) return false;
      if (!q) return true;
      return (
        schema.name.toLowerCase().includes(q) ||
        schema.category.toLowerCase().includes(q) ||
        (schema.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    manifest.os2Sections,
    scope,
    activePageKey,
    activePageIsCustom,
    container.order,
    container.sections,
    query,
  ]);

  const handleAdd = (schema: OS2SectionSchema) => {
    addOS2Section(scope, schema, insertAfterIndex);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add section"
        className="relative z-10 w-full max-w-lg rounded-t-[18px] sm:rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl overflow-hidden flex flex-col max-h-[85dvh] sm:max-h-[80vh] pb-[env(safe-area-inset-bottom)] sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header + Search */}
        <div className="sticky top-0 z-10 bg-[var(--dash-surface)] border-b border-[var(--dash-border)]">
          <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[var(--dash-border)]">
            <div className="min-w-0">
              <h2 className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                Add section to{" "}
                {scope === "header"
                  ? "Header"
                  : scope === "footer"
                    ? "Footer"
                    : activePage?.title ?? "Template"}
              </h2>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                Tap a section to insert it in place.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer shrink-0 active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <XIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>

          <div className="px-4 py-2.5 bg-[var(--dash-surface-subtle)]">
            <div className="flex items-center gap-2 h-10 sm:h-8 px-2.5 rounded-[9px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] focus-within:border-[var(--dash-brand)]">
              <SearchIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sections…"
                aria-label="Search sections"
                className="w-full bg-[var(--dash-surface)] text-[16px] sm:text-[12px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none"
              />
            </div>
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-1.5">
          {eligibleSections.length === 0 ? (
            <p className="py-8 text-center text-[12px] text-[var(--dash-ink-tertiary)]">
              No eligible sections match your search.
            </p>
          ) : (
            eligibleSections.map((schema) => (
              <button
                key={schema.type}
                type="button"
                onClick={() => handleAdd(schema)}
                className="group w-full flex items-center justify-between gap-2.5 p-2.5 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)] text-left active:scale-[0.99] transition-[border-color,background-color,transform] duration-150 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[12px] font-medium text-[var(--dash-ink)]">
                      {schema.name}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[9.5px] font-semibold uppercase tracking-[0.03em] text-[var(--dash-ink-secondary)] tabular-nums">
                      {schema.category}
                    </span>
                  </div>
                  {schema.description && (
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-0.5 line-clamp-2 leading-snug">
                      {schema.description}
                    </p>
                  )}
                </div>
                <span className="w-7 h-7 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] group-hover:bg-[var(--dash-brand)] group-hover:text-white inline-flex items-center justify-center shrink-0 transition-colors">
                  <PlusIcon className="w-3.5 h-3.5" />
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
