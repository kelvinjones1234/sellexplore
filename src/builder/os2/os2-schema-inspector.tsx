"use client";

import React, { useState } from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  ChevronDownIcon,
  ImageIcon,
  LayersIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import ColorPickerPopover from "@/src/builder/utils/color-picker-popover";
import IconPickerPopover from "@/src/builder/utils/icon-picker-popover";
import type {
  OS2Scope,
  OS2SettingSchema,
} from "@/src/templates/os2.types";
import type { TemplateManifestV2 } from "@/src/templates/template.types";
import { useOS2EditorStore } from "./use-os2-editor-store";

const FONT_PICKER_OPTIONS = [
  { label: "Inter (Clean Sans)", value: "Inter, sans-serif" },
  {
    label: "Plus Jakarta Sans",
    value: "'Plus Jakarta Sans', Inter, sans-serif",
  },
  { label: "Playfair Display (Serif)", value: "'Playfair Display', serif" },
  { label: "DM Sans (Geometric)", value: "'DM Sans', Inter, sans-serif" },
  { label: "Space Grotesk", value: "'Space Grotesk', sans-serif" },
  { label: "Merriweather (Editorial)", value: "'Merriweather', serif" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
  { label: "Monospace", value: "ui-monospace, SFMono-Regular, monospace" },
];

interface OS2SchemaInspectorProps {
  manifest: TemplateManifestV2;
  catalog: StoreCatalogData | null;
}

function ImagePickerField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (nextUrl: string) => void;
}) {
  const { showToast } = useToast();
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        showToast("Upload failed", json.error || "Please try again.", "error");
        return;
      }
      onChange(json.url);
      showToast("Image uploaded", undefined, "success");
    } catch {
      showToast("Upload failed", "Network error uploading image.", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
          {label}
        </span>
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-[10.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] cursor-pointer"
          >
            Clear
          </button>
        ) : null}
      </div>

      {value ? (
        <div className="relative aspect-[16/9] w-full rounded-[10px] overflow-hidden border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)]">
          <img
            src={value}
            alt={label}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Remove ${label}`}
            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-[#0F0E0D] hover:bg-[#C83232] text-white inline-flex items-center justify-center shadow-sm transition-colors cursor-pointer"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="h-16 rounded-[10px] border border-dashed border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center gap-1.5 text-[var(--dash-ink-muted)]">
          <ImageIcon className="w-4 h-4" />
          <span className="text-[11px]">No image selected</span>
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto] gap-1.5 items-center">
        <input
          type="url"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder || "https://…"}
          className="min-w-0 h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
        />
        <label className="h-9 lg:h-8 px-2.5 rounded-[8px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150">
          {uploading ? (
            <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <UploadIcon className="w-3.5 h-3.5" />
          )}
          <span>{uploading ? "…" : "Upload"}</span>
          <input
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>
    </div>
  );
}

export function SettingFieldControl({
  schema,
  value,
  catalog,
  customPageRoutes = [],
  onChange,
}: {
  schema: OS2SettingSchema;
  value: unknown;
  catalog: StoreCatalogData | null;
  customPageRoutes?: { label: string; href: string }[];
  onChange: (val: unknown) => void;
}) {
  const effective = value !== undefined ? value : schema.default;

  switch (schema.type) {
    case "text":
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <input
            type="text"
            value={typeof effective === "string" ? effective : String(effective ?? "")}
            placeholder={schema.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
        </label>
      );

    case "textarea":
    case "richtext":
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <textarea
            rows={3}
            value={typeof effective === "string" ? effective : String(effective ?? "")}
            placeholder={schema.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className="w-full p-2 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)] resize-y"
          />
        </label>
      );

    case "url": {
      const strVal = typeof effective === "string" ? effective : "";
      const quickLinks = [
        { label: "Home", href: "/" },
        { label: "Catalog", href: "/categories" },
        { label: "About", href: "/about" },
        ...customPageRoutes,
      ];
      return (
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <input
            type="text"
            value={strVal}
            placeholder={schema.placeholder || "/categories"}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
          <div className="flex flex-wrap gap-1">
            {quickLinks.map((q) => (
              <button
                key={`${q.label}-${q.href}`}
                type="button"
                onClick={() => onChange(q.href)}
                className={`px-2 py-1 lg:py-0.5 rounded-[6px] text-[10.5px] border cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                  strVal === q.href
                    ? "border-[var(--dash-brand)] bg-[var(--dash-brand)] text-white font-medium"
                    : "border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] hover:border-[var(--dash-brand)]"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    case "color": {
      const strVal = typeof effective === "string" ? effective : "";
      const hex = /^#[0-9a-f]{3,8}$/i.test(strVal) ? strVal : "#000000";
      const isOptionalOverride = schema.default === "";
      return (
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--dash-ink-secondary)]">
          <span className="font-medium truncate">{schema.label}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {isOptionalOverride && strVal ? (
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-[10.5px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
              >
                Default
              </button>
            ) : null}
            <span className="text-[10.5px] font-mono tabular-nums uppercase text-[var(--dash-ink-tertiary)]">
              {strVal ? hex : "Auto"}
            </span>
            <ColorPickerPopover
              label={schema.label}
              currentColor={hex}
              onChange={(nextHex) => onChange(nextHex)}
            />
          </div>
        </div>
      );
    }

    case "select":
    case "color_scheme":
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <select
            value={String(effective ?? "")}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            {(schema.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      );

    case "range": {
      const num = typeof effective === "number" ? effective : Number(effective ?? schema.min ?? 0);
      return (
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-medium text-[var(--dash-ink-secondary)] truncate">
              {schema.label}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[10.5px] font-mono font-medium tabular-nums text-[var(--dash-ink)] shrink-0">
              {num}
              {schema.unit ?? ""}
            </span>
          </div>
          <input
            type="range"
            min={schema.min ?? 0}
            max={schema.max ?? 100}
            step={schema.step ?? 1}
            value={num}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full accent-[var(--dash-brand,#BC5633)] cursor-pointer"
          />
        </label>
      );
    }

    case "checkbox":
      return (
        <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
          <span className="text-[11.5px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <span className="relative inline-flex shrink-0 items-center">
            <input
              type="checkbox"
              checked={Boolean(effective)}
              onChange={(e) => onChange(e.target.checked)}
              className="peer sr-only"
            />
            <span className="w-9 h-5 rounded-full border border-[#C5CBD0] bg-[#D5D9DD] peer-checked:bg-[var(--dash-brand)] peer-checked:border-[var(--dash-brand)] transition-colors duration-150 block" />
            <span className="absolute left-0.5 w-4 h-4 rounded-full bg-white border border-[var(--dash-border-strong)] shadow-xs transition-transform duration-150 peer-checked:translate-x-4 peer-checked:border-white" />
          </span>
        </label>
      );

    case "image_picker":
      return (
        <ImagePickerField
          label={schema.label}
          value={typeof effective === "string" ? effective : ""}
          placeholder={schema.placeholder}
          onChange={onChange}
        />
      );

    case "collection_source": {
      const categories = catalog?.categories ?? [];
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <select
            value={String(effective ?? "all")}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            <option value="all">All Available Products</option>
            <option value="featured">Featured Products</option>
            <option value="hot-deals">Hot Deals &amp; Discounts</option>
            <option value="recent">Recently Added</option>
            {categories.length > 0 && (
              <optgroup label="Store Categories">
                {categories.map((cat) => (
                  <option key={cat.id} value={`category:${cat.id}`}>
                    Category: {cat.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      );
    }

    case "category_picker": {
      const categories = catalog?.categories ?? [];
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <select
            value={String(effective ?? "")}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            <option value="">None selected</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </label>
      );
    }

    case "product_picker": {
      const products = catalog?.products ?? [];
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <select
            value={String(effective ?? "")}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            <option value="">None selected</option>
            {products.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.name}
              </option>
            ))}
          </select>
        </label>
      );
    }

    case "icon_picker":
      return (
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <IconPickerPopover
            label={schema.label}
            value={typeof effective === "string" && effective ? effective : "sparkles"}
            allowNone={true}
            onChange={(nextIcon) => onChange(nextIcon)}
          />
        </div>
      );

    case "font_picker": {
      const currentFont =
        typeof effective === "string" && effective ? effective : "Inter, sans-serif";
      const hasPreset = FONT_PICKER_OPTIONS.some((o) => o.value === currentFont);
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <select
            value={currentFont}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 lg:h-8 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[12px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          >
            {!hasPreset && (
              <option value={currentFont}>{currentFont}</option>
            )}
            {FONT_PICKER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      );
    }

    case "image_list": {
      const urls = Array.isArray(effective)
        ? effective.filter((u): u is string => typeof u === "string")
        : [];
      return (
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label} (one URL per line)
          </span>
          <textarea
            rows={3}
            value={urls.join("\n")}
            onChange={(e) =>
              onChange(
                e.target.value
                  .split("\n")
                  .map((s) => s.trim())
                  .filter(Boolean),
              )
            }
            placeholder="https://…"
            className="w-full p-2 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
          />
        </label>
      );
    }

    case "alignment": {
      const curAlign =
        typeof effective === "string"
          ? effective
          : effective && typeof effective === "object"
            ? String((effective as { desktop?: string }).desktop || "left")
            : "left";
      return (
        <div className="space-y-1">
          <span className="block text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            {schema.label}
          </span>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            {(["left", "center", "right"] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => onChange(pos)}
                className={`h-8 lg:h-7 rounded-[6px] text-[11px] font-medium capitalize transition-colors ${
                  curAlign === pos
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>
      );
    }
  }
}

export default function OS2SchemaInspector({
  manifest,
  catalog,
}: OS2SchemaInspectorProps) {
  const selectedTarget = useOS2EditorStore((s) => s.selectedTarget);
  const setSelectedTarget = useOS2EditorStore((s) => s.setSelectedTarget);
  const activePageKey = useOS2EditorStore((s) => s.activePageKey);
  const pagesByKey = useOS2EditorStore((s) => s.pagesByKey);
  const headerGroup = useOS2EditorStore((s) => s.headerGroup);
  const footerGroup = useOS2EditorStore((s) => s.footerGroup);
  const navigation = useOS2EditorStore((s) => s.navigation);
  const setNavigation = useOS2EditorStore((s) => s.setNavigation);
  const updateSectionSetting = useOS2EditorStore((s) => s.updateSectionSetting);
  const updateBlockSetting = useOS2EditorStore((s) => s.updateBlockSetting);

  const customPageRoutes = Object.values(pagesByKey)
    .filter((p) => p.isCustom)
    .map((p) => ({ label: p.title, href: p.route }));

  if (!selectedTarget) {
    return (
      <div className="p-6 text-center space-y-2 text-[var(--dash-ink-tertiary)]">
        <div className="w-10 h-10 mx-auto rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center">
          <LayersIcon className="w-4 h-4" />
        </div>
        <p className="text-[13px] font-medium text-[var(--dash-ink)]">
          Select a section or block
        </p>
        <p className="text-[11.5px] leading-relaxed">
          Click any element in the canvas or Sections tree to edit its schema
          settings and content.
        </p>
      </div>
    );
  }

  const scope: OS2Scope = selectedTarget.scope;
  const container =
    scope === "header"
      ? headerGroup
      : scope === "footer"
        ? footerGroup
        : (pagesByKey[activePageKey]?.templateJson ?? {
            sections: {},
            order: [],
          });

  const section = container.sections[selectedTarget.sectionId];
  if (!section) return null;

  const sectionSchema = manifest.os2Sections[section.type];
  if (!sectionSchema) return null;

  if (selectedTarget.blockId) {
    const block = section.blocks?.[selectedTarget.blockId];
    const blockSchema = block
      ? sectionSchema.blocks?.find((b) => b.type === block.type)
      : undefined;

    if (!block || !blockSchema) return null;

    return (
      <div className="p-3 space-y-3.5">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--dash-border)]">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() =>
                setSelectedTarget({
                  scope,
                  sectionId: selectedTarget.sectionId,
                })
              }
              className="text-[11px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
            >
              ← {sectionSchema.name}
            </button>
            <h3 className="text-[13px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
              {blockSchema.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTarget(null)}
            aria-label="Clear selection"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer shrink-0"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>

        {blockSchema.settings.length === 0 ? (
          <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
            No configurable fields on this block.
          </p>
        ) : (
          <div className="space-y-3">
            {blockSchema.settings.map((field) => (
              <SettingFieldControl
                key={field.id}
                schema={field}
                value={block.settings?.[field.id]}
                catalog={catalog}
                customPageRoutes={customPageRoutes}
                onChange={(val) =>
                  updateBlockSetting(
                    scope,
                    selectedTarget.sectionId,
                    selectedTarget.blockId!,
                    field.id,
                    val,
                  )
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3.5 pb-8">
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[var(--dash-border)]">
        <div className="min-w-0">
          <p className="dash-overline">{sectionSchema.category}</p>
          <h3 className="text-[13px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
            {sectionSchema.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setSelectedTarget(null)}
          aria-label="Clear selection"
          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer shrink-0"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {sectionSchema.settings.length > 0 && (
        <div className="space-y-3">
          {sectionSchema.settings.map((field) => (
            <SettingFieldControl
              key={field.id}
              schema={field}
              value={section.settings?.[field.id]}
              catalog={catalog}
              customPageRoutes={customPageRoutes}
              onChange={(val) =>
                updateSectionSetting(
                  scope,
                  selectedTarget.sectionId,
                  field.id,
                  val,
                )
              }
            />
          ))}
        </div>
      )}

      {section.type === "header-navbar" && (
        <div className="pt-3 border-t border-[var(--dash-border)] space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="dash-overline">Navigation Menu</p>
            <button
              type="button"
              onClick={() =>
                setNavigation([
                  ...navigation,
                  { label: "New Link", href: "/categories" },
                ])
              }
              className="text-[11px] font-medium text-[var(--dash-brand)] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <PlusIcon className="w-3 h-3" />
              <span>Add link</span>
            </button>
          </div>
          <div className="space-y-1.5">
            {navigation.map((item, idx) => (
              <div
                key={`nav-edit-${idx}`}
                className="p-2 rounded-[9px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] space-y-1.5"
              >
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => {
                      const next = [...navigation];
                      next[idx] = { ...item, label: e.target.value };
                      setNavigation(next);
                    }}
                    placeholder="Label"
                    className="flex-1 min-w-0 h-8 lg:h-7 px-2 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                  />
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...navigation];
                      const [m] = next.splice(idx, 1);
                      next.splice(idx - 1, 0, m);
                      setNavigation(next);
                    }}
                    aria-label="Move link up"
                    className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] disabled:opacity-30 cursor-pointer shrink-0"
                  >
                    <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setNavigation(navigation.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove link"
                    className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white cursor-pointer shrink-0 transition-colors"
                  >
                    <Trash2Icon className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.href}
                  onChange={(e) => {
                    const next = [...navigation];
                    next[idx] = { ...item, href: e.target.value };
                    setNavigation(next);
                  }}
                  placeholder="/categories"
                  className="w-full h-8 lg:h-7 px-2 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] lg:text-[11px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
