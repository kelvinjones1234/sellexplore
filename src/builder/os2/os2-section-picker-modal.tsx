"use client";

import React, { useMemo, useState } from "react";
import { PlusIcon, SearchIcon, XIcon } from "@/src/components/icons";
import {
  isSectionAllowedInTarget,
  type OS2Scope,
  type OS2SectionSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import { useOS2EditorStore } from "./use-os2-editor-store";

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
  const activePageKey = useOS2EditorStore((s) => s.activePageKey);
  const pagesByKey = useOS2EditorStore((s) => s.pagesByKey);
  const headerGroup = useOS2EditorStore((s) => s.headerGroup);
  const footerGroup = useOS2EditorStore((s) => s.footerGroup);
  const addSection = useOS2EditorStore((s) => s.addSection);

  const activePage = pagesByKey[activePageKey];
  const container =
    scope === "header"
      ? headerGroup
      : scope === "footer"
        ? footerGroup
        : (activePage?.templateJson ?? { sections: {}, order: [] });

  const eligibleSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(manifest.os2Sections).filter((schema) => {
      const allowed = isSectionAllowedInTarget(
        schema,
        {
          scope,
          pageKey: activePageKey,
          isCustomPage: activePage?.isCustom,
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
    activePage?.isCustom,
    container.order,
    container.sections,
    query,
  ]);

  const handleAdd = (schema: OS2SectionSchema) => {
    addSection(scope, schema, insertAfterIndex);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--dash-ink)]">
              Add section to{" "}
              {scope === "header"
                ? "Header"
                : scope === "footer"
                  ? "Footer"
                  : activePage?.title ?? "Template"}
            </h2>
            <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
              Repeatable OS 2.0 sections can be placed in any order.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
          <div className="flex items-center gap-2 h-9 px-3 rounded-xl bg-[var(--dash-surface)] border border-[var(--dash-border)]">
            <SearchIcon className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0" />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sections..."
              className="w-full bg-transparent text-[13px] text-[var(--dash-ink)] outline-none"
            />
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-2">
          {eligibleSections.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
              No eligible sections match your search.
            </p>
          ) : (
            eligibleSections.map((schema) => (
              <button
                key={schema.type}
                type="button"
                onClick={() => handleAdd(schema)}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/30 text-left active:scale-[0.99] transition-[border-color,background-color,transform] duration-150 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                      {schema.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]">
                      {schema.category}
                    </span>
                  </div>
                  {schema.description ? (
                    <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5 line-clamp-2">
                      {schema.description}
                    </p>
                  ) : null}
                </div>
                <span className="w-8 h-8 rounded-full bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] inline-flex items-center justify-center shrink-0">
                  <PlusIcon className="w-4 h-4" />
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
