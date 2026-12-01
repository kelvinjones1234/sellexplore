"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  CheckIcon,
  ChevronDownIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
import {
  ADMIN_TEMPLATE_BG_SWATCHES,
  ADMIN_TEMPLATE_FONT_OPTIONS,
  ADMIN_TEMPLATE_NAVBAR_HEIGHT_OPTIONS,
  ADMIN_TEMPLATE_PRIMARY_SWATCHES,
  ADMIN_TEMPLATE_RADIUS_OPTIONS,
  ADMIN_TEMPLATE_TEXT_SWATCHES,
  getRegisteredEngineOptions,
  isValidHexColor,
  isValidTemplateSlug,
  isValidTemplateThumbnailUrl,
  normalizeTemplateSlug,
  type AdminTemplateCategoryDTO,
  type AdminTemplateDTO,
} from "@/src/lib/admin/templates-shared";
import { deriveGoogleFontsFromBrand } from "@/src/lib/templates/resolve-template";
import {
  buildGoogleFontsHref,
  DEFAULT_TEMPLATE_ID,
  getTemplateManifest,
} from "@/src/templates/manifests";
import type { GlobalBrandDefaults } from "@/src/templates/template.types";

const subscribeHydration = () => () => {};

export type TemplateModalTarget =
  | { mode: "create" }
  | { mode: "edit"; template: AdminTemplateDTO }
  | null;

interface TemplateModalProps {
  target: TemplateModalTarget;
  categories: AdminTemplateCategoryDTO[];
  onClose: () => void;
  onSaved: (mode: "create" | "edit", template: AdminTemplateDTO) => void;
}

export default function TemplateModal({
  target,
  categories,
  onClose,
  onSaved,
}: TemplateModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !target) return null;

  const modalKey =
    target.mode === "edit" ? `edit-${target.template.id}` : "create";

  return (
    <TemplateModalDialog
      key={modalKey}
      target={target}
      categories={categories}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function TemplateModalDialog({
  target,
  categories,
  onClose,
  onSaved,
}: {
  target: NonNullable<TemplateModalTarget>;
  categories: AdminTemplateCategoryDTO[];
  onClose: () => void;
  onSaved: (mode: "create" | "edit", template: AdminTemplateDTO) => void;
}) {
  const initialTemplate = target.mode === "edit" ? target.template : null;
  const engines = useMemo(() => getRegisteredEngineOptions(), []);
  const initialEngineSlug =
    initialTemplate?.baseTemplateSlug ||
    engines[0]?.slug ||
    DEFAULT_TEMPLATE_ID;
  const initialManifest = getTemplateManifest(initialEngineSlug);

  const [name, setName] = useState(initialTemplate?.name ?? "");
  const [slug, setSlug] = useState(initialTemplate?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(target.mode === "edit");
  const [description, setDescription] = useState(
    initialTemplate?.description ?? "",
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialTemplate?.categoryId ?? "none",
  );
  const [baseTemplateSlug, setBaseTemplateSlug] =
    useState<string>(initialEngineSlug);
  const [thumbnail, setThumbnail] = useState(initialTemplate?.thumbnail ?? "");
  const [thumbnailError, setThumbnailError] = useState(false);

  const [brandDefaults, setBrandDefaults] = useState<GlobalBrandDefaults>(
    initialTemplate?.brandDefaults ?? { ...initialManifest.brandDefaults },
  );
  const [homeSections, setHomeSections] = useState<string[]>(
    initialTemplate?.defaultSections?.home ?? [
      ...(initialManifest.defaultSections.home ?? []),
    ],
  );

  const [isActive, setIsActive] = useState(initialTemplate?.isActive ?? true);
  const [isPro, setIsPro] = useState(initialTemplate?.isPro ?? false);
  const [isNew, setIsNew] = useState(initialTemplate?.isNew ?? true);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isCoreDefault = initialTemplate?.slug === DEFAULT_TEMPLATE_ID;
  const activeManifest = useMemo(
    () => getTemplateManifest(baseTemplateSlug),
    [baseTemplateSlug],
  );

  const previewFontsHref = useMemo(
    () =>
      buildGoogleFontsHref(
        deriveGoogleFontsFromBrand(
          brandDefaults,
          activeManifest.googleFonts ?? [],
        ),
      ),
    [brandDefaults, activeManifest],
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting && !isUploading) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSubmitting, isUploading, onClose]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched && !isCoreDefault) {
      setSlug(normalizeTemplateSlug(value));
    }
    if (error) setError(null);
  };

  const handleSlugChange = (value: string) => {
    if (isCoreDefault) return;
    setSlugTouched(true);
    setSlug(value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
    if (error) setError(null);
  };

  const handleEngineChange = (nextSlug: string) => {
    setBaseTemplateSlug(nextSlug);
    const nextManifest = getTemplateManifest(nextSlug);
    const allowedIds = new Set(nextManifest.homeSections.map((s) => s.id));
    setHomeSections((prev) => {
      const preserved = prev.filter((id) => allowedIds.has(id));
      return preserved.length > 0
        ? preserved
        : [...(nextManifest.defaultSections.home ?? [])];
    });
  };

  const updateBrandField = <K extends keyof GlobalBrandDefaults>(
    key: K,
    value: GlobalBrandDefaults[K],
  ) => {
    setBrandDefaults((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const toggleHomeSection = (sectionId: string) => {
    setHomeSections((prev) => {
      if (prev.includes(sectionId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== sectionId);
      }
      return [...prev, sectionId];
    });
  };

  const moveHomeSection = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= homeSections.length) return;
    setHomeSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleThumbnailUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as {
        url?: string;
        error?: string;
      } | null;

      if (!res.ok || !payload?.url) {
        throw new Error(payload?.error || "Failed to upload thumbnail.");
      }

      setThumbnail(payload.url);
      setThumbnailError(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload thumbnail.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const normalizedSlug = isCoreDefault
      ? DEFAULT_TEMPLATE_ID
      : normalizeTemplateSlug(slug || trimmedName);

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setError("Template name must be between 2 and 80 characters.");
      return;
    }

    if (!isValidTemplateSlug(normalizedSlug)) {
      setError(
        "Slug must be 2–64 lowercase letters, numbers, or single hyphens.",
      );
      return;
    }

    if (description.trim().length > 280) {
      setError("Description must be 280 characters or fewer.");
      return;
    }

    if (thumbnail.trim() && !isValidTemplateThumbnailUrl(thumbnail)) {
      setError(
        "Thumbnail must be a valid HTTP(S) URL or root-relative path.",
      );
      return;
    }

    for (const [label, hex] of [
      ["Primary color", brandDefaults.primaryColor],
      ["Secondary color", brandDefaults.secondaryColor],
      ["Background color", brandDefaults.backgroundColor],
      ["Text color", brandDefaults.textColor],
    ] as const) {
      if (!isValidHexColor(hex)) {
        setError(`${label} must be a valid 6-digit hex color (e.g. #BC5633).`);
        return;
      }
    }

    if (homeSections.length === 0) {
      setError("Select at least one homepage section.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const endpoint =
        target.mode === "edit"
          ? `/api/admin/templates/${target.template.id}`
          : "/api/admin/templates";

      const res = await fetch(endpoint, {
        method: target.mode === "edit" ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          slug: normalizedSlug,
          description: description.trim() || null,
          thumbnail: thumbnail.trim() || null,
          categoryId: categoryId === "none" ? null : categoryId,
          baseTemplateSlug,
          isActive,
          isPro,
          isNew,
          brandDefaults,
          defaultSections: {
            ...activeManifest.defaultSections,
            home: homeSections,
          },
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        template?: AdminTemplateDTO;
        error?: string;
      } | null;

      if (!res.ok || !payload?.template) {
        throw new Error(payload?.error || "Unable to save template.");
      }

      onSaved(target.mode, payload.template);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save template.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions = [
    { value: "none", label: "Uncategorized" },
    ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  const engineOptions = engines.map((engine) => ({
    value: engine.slug,
    label: `${engine.name} (${engine.slug})`,
  }));

  const previewRadiusPx =
    brandDefaults.borderRadius === "sharp"
      ? "4px"
      : brandDefaults.borderRadius === "pill"
        ? "18px"
        : "10px";

  const previewBtnRadiusPx =
    brandDefaults.borderRadius === "sharp"
      ? "4px"
      : brandDefaults.borderRadius === "pill"
        ? "9999px"
        : "10px";

  const orderedHomeSections = [
    ...homeSections
      .map((id) => activeManifest.homeSections.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    ...activeManifest.homeSections.filter((s) => !homeSections.includes(s.id)),
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !isUploading) {
          onClose();
        }
      }}
    >
      {previewFontsHref && (
        <link rel="stylesheet" href={previewFontsHref} precedence="default" />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
        className="w-full max-w-5xl max-h-[92dvh] flex flex-col bg-[var(--dash-surface)] rounded-[16px] border border-[var(--dash-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-start justify-between gap-3 shrink-0 bg-[var(--dash-surface)]">
          <div className="min-w-0">
            <p className="dash-overline">Storefront Theme Designer</p>
            <h2
              id="template-modal-title"
              className="dash-section-title mt-0.5 truncate"
            >
              {target.mode === "edit"
                ? `Edit "${target.template.name}"`
                : "Create new template theme"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            aria-label="Close template modal"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Two-Column Form Body */}
        <form
          id="admin-template-form"
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto"
        >
          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Controls */}
            <div className="lg:col-span-7 space-y-6">
              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)]"
                >
                  <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                    {error}
                  </p>
                </div>
              )}

              {/* Section 1: Metadata */}
              <section className="space-y-3.5">
                <p className="dash-overline">1. Template Identity</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FloatingLabelInput
                    name="template-name"
                    placeholder="Theme name (e.g. Luxe Boutique)"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    required
                  />
                  <FloatingLabelInput
                    name="template-slug"
                    placeholder="Theme slug (e.g. luxe-boutique)"
                    value={slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    disabled={isCoreDefault}
                    required
                  />
                </div>
                {isCoreDefault && (
                  <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                    The core <span className="font-mono">default-template</span>{" "}
                    slug is locked for backward compatibility.
                  </p>
                )}

                <FloatingLabelTextarea
                  name="template-description"
                  placeholder="Short description shown in seller theme switcher"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FloatingLabelSelect
                    name="template-category"
                    placeholder="Category"
                    value={categoryId}
                    onChange={(val) => setCategoryId(String(val))}
                    options={categoryOptions}
                  />
                  <FloatingLabelSelect
                    name="template-base-engine"
                    placeholder="Base layout engine"
                    value={baseTemplateSlug}
                    onChange={(val) => handleEngineChange(String(val))}
                    options={engineOptions}
                  />
                </div>
              </section>

              {/* Section 2: Thumbnail */}
              <section className="pt-5 border-t border-[var(--dash-border)] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="dash-overline">2. Preview Thumbnail</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="dash-btn-secondary shadow-none h-8 px-3 inline-flex items-center gap-1.5 text-[12px]"
                  >
                    {isUploading ? (
                      <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{isUploading ? "Uploading..." : "Upload image"}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                    className="hidden"
                    onChange={handleThumbnailUpload}
                  />
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-16 aspect-[4/5] rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] overflow-hidden shrink-0 flex items-center justify-center">
                    {thumbnail && !thumbnailError ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbnail}
                        alt="Theme thumbnail preview"
                        onError={() => setThumbnailError(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <LayoutTemplateIcon className="w-5 h-5 text-[var(--dash-ink-muted)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <FloatingLabelInput
                      name="template-thumbnail-url"
                      placeholder="Thumbnail URL (or upload above)"
                      value={thumbnail}
                      onChange={(e) => {
                        setThumbnail(e.target.value);
                        setThumbnailError(false);
                      }}
                    />
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                      Recommended 4:5 portrait image (JPG, PNG, WebP up to 5MB).
                    </p>
                  </div>
                </div>
              </section>

              {/* Section 3: Brand Palette */}
              <section className="pt-5 border-t border-[var(--dash-border)] space-y-4">
                <p className="dash-overline">3. Theme Palette Preset</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      {
                        key: "primaryColor",
                        label: "Primary accent",
                        swatches: ADMIN_TEMPLATE_PRIMARY_SWATCHES,
                      },
                      {
                        key: "secondaryColor",
                        label: "Secondary accent",
                        swatches: ADMIN_TEMPLATE_PRIMARY_SWATCHES,
                      },
                      {
                        key: "backgroundColor",
                        label: "Page background",
                        swatches: ADMIN_TEMPLATE_BG_SWATCHES,
                      },
                      {
                        key: "textColor",
                        label: "Body text",
                        swatches: ADMIN_TEMPLATE_TEXT_SWATCHES,
                      },
                    ] as const
                  ).map(({ key, label, swatches }) => {
                    const value = brandDefaults[key];
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-medium text-[var(--dash-ink)]">
                            {label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="color"
                              aria-label={`${label} color picker`}
                              value={isValidHexColor(value) ? value : "#000000"}
                              onChange={(e) =>
                                updateBrandField(
                                  key,
                                  e.target.value.toUpperCase(),
                                )
                              }
                              className="w-7 h-7 rounded-[6px] border border-[var(--dash-border-strong)] bg-transparent p-0 cursor-pointer"
                            />
                            <input
                              type="text"
                              aria-label={`${label} hex value`}
                              value={value}
                              onChange={(e) =>
                                updateBrandField(
                                  key,
                                  e.target.value.toUpperCase(),
                                )
                              }
                              maxLength={7}
                              className="w-20 h-7 px-2 rounded-[6px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] font-mono text-[11.5px] text-[var(--dash-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--dash-brand)]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {swatches.map((hex) => {
                            const selected =
                              value.toUpperCase() === hex.toUpperCase();
                            return (
                              <button
                                key={`${key}-${hex}`}
                                type="button"
                                aria-label={`${label} ${hex}`}
                                onClick={() => updateBrandField(key, hex)}
                                className={`relative w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                                  selected
                                    ? "ring-2 ring-[var(--dash-ink)] border-white scale-105"
                                    : "border-[var(--dash-border-strong)]"
                                }`}
                                style={{ backgroundColor: hex }}
                              >
                                {selected && (
                                  <CheckIcon className="w-3 h-3 text-white mix-blend-difference absolute inset-0 m-auto" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section 4: Typography, Corners & Header */}
              <section className="pt-5 border-t border-[var(--dash-border)] space-y-4">
                <p className="dash-overline">
                  4. Typography, Corners &amp; Header
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FloatingLabelSelect
                    name="template-heading-font"
                    placeholder="Heading font"
                    value={brandDefaults.headingFont}
                    onChange={(val) =>
                      updateBrandField("headingFont", String(val))
                    }
                    options={ADMIN_TEMPLATE_FONT_OPTIONS.map((f) => ({
                      value: f.value,
                      label: f.label,
                      style: { fontFamily: f.value },
                    }))}
                  />
                  <FloatingLabelSelect
                    name="template-body-font"
                    placeholder="Body font"
                    value={brandDefaults.bodyFont}
                    onChange={(val) =>
                      updateBrandField("bodyFont", String(val))
                    }
                    options={ADMIN_TEMPLATE_FONT_OPTIONS.map((f) => ({
                      value: f.value,
                      label: f.label,
                      style: { fontFamily: f.value },
                    }))}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="block text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                      Corner Radius Style
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {ADMIN_TEMPLATE_RADIUS_OPTIONS.map((opt) => {
                        const active =
                          (brandDefaults.borderRadius ?? "soft") === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              updateBrandField("borderRadius", opt.value)
                            }
                            className={`px-2 py-2 rounded-[10px] border text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                              active
                                ? "bg-[var(--dash-ink)] border-[var(--dash-ink)] text-white"
                                : "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                            }`}
                          >
                            <span className="block text-[12px] font-medium">
                              {opt.label}
                            </span>
                            <span
                              className={`block text-[10.5px] tabular-nums ${
                                active
                                  ? "text-[var(--dash-ink-muted)]"
                                  : "text-[var(--dash-ink-tertiary)]"
                              }`}
                            >
                              {opt.preview}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                      Navbar Height
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ADMIN_TEMPLATE_NAVBAR_HEIGHT_OPTIONS.map((opt) => {
                        const active =
                          (brandDefaults.navbarHeight ?? "64px") === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              updateBrandField("navbarHeight", opt.value)
                            }
                            className={`px-2.5 py-2 rounded-[10px] border text-[11.5px] font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                              active
                                ? "bg-[var(--dash-ink)] border-[var(--dash-ink)] text-white"
                                : "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                            }`}
                          >
                            {opt.value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 5: Default Home Sections */}
              <section className="pt-5 border-t border-[var(--dash-border)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="dash-overline">5. Default Homepage Sections</p>
                  <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    {homeSections.length} enabled
                  </span>
                </div>

                <div className="space-y-2">
                  {orderedHomeSections.map((sec) => {
                    const enabledIndex = homeSections.indexOf(sec.id);
                    const isEnabled = enabledIndex !== -1;

                    return (
                      <div
                        key={sec.id}
                        className={`p-3 rounded-[10px] border flex items-center justify-between gap-3 ${
                          isEnabled
                            ? "border-[var(--dash-border-strong)] bg-[var(--dash-surface)]"
                            : "border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] opacity-75"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleHomeSection(sec.id)}
                          disabled={isEnabled && homeSections.length <= 1}
                          className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <span
                            className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                              isEnabled
                                ? "bg-[var(--dash-brand)] border-[var(--dash-brand)] text-white"
                                : "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-transparent"
                            }`}
                          >
                            <CheckIcon className="w-3 h-3" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
                              {sec.label}
                            </span>
                            <span className="block text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                              {sec.description}
                            </span>
                          </span>
                        </button>

                        {isEnabled && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Move ${sec.label} up`}
                              disabled={enabledIndex === 0}
                              onClick={() => moveHomeSection(enabledIndex, -1)}
                              className="w-7 h-7 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35"
                            >
                              <ChevronDownIcon className="w-3.5 h-3.5 rotate-180" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${sec.label} down`}
                              disabled={enabledIndex === homeSections.length - 1}
                              onClick={() => moveHomeSection(enabledIndex, 1)}
                              className="w-7 h-7 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35"
                            >
                              <ChevronDownIcon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section 6: Visibility & Tier Flags */}
              <section className="pt-5 border-t border-[var(--dash-border)] space-y-2.5">
                <p className="dash-overline">6. Availability &amp; Tier</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        label: "Active in gallery",
                        hint: "Visible to sellers",
                        checked: isActive,
                        onToggle: () => setIsActive((v) => !v),
                      },
                      {
                        label: "Pro template",
                        hint: "Requires Grow / Pro",
                        checked: isPro,
                        onToggle: () => setIsPro((v) => !v),
                      },
                      {
                        label: "New badge",
                        hint: "Highlights card",
                        checked: isNew,
                        onToggle: () => setIsNew((v) => !v),
                      },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      role="switch"
                      aria-checked={item.checked}
                      onClick={item.onToggle}
                      className={`p-3 rounded-[10px] border text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] cursor-pointer ${
                        item.checked
                          ? "bg-[var(--dash-ink)] border-[var(--dash-ink)] text-white"
                          : "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-medium">
                          {item.label}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full inline-flex items-center justify-center ${
                            item.checked
                              ? "bg-[var(--dash-brand)] text-white"
                              : "bg-[var(--dash-surface-inset)] text-transparent"
                          }`}
                        >
                          <CheckIcon className="w-2.5 h-2.5" />
                        </span>
                      </div>
                      <span
                        className={`block text-[11px] mt-0.5 ${
                          item.checked
                            ? "text-[var(--dash-ink-muted)]"
                            : "text-[var(--dash-ink-tertiary)]"
                        }`}
                      >
                        {item.hint}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Right Column: Sticky Live Theme Preview */}
            <div className="lg:col-span-5">
              <div className="lg:sticky lg:top-0 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="dash-overline">Live Theme Preview</p>
                  <div className="flex items-center gap-1.5">
                    {isPro && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-ink)] text-white text-[10px] font-semibold uppercase tracking-wide">
                        Pro
                      </span>
                    )}
                    {isNew && (
                      <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-brand)] text-white text-[10px] font-semibold uppercase tracking-wide">
                        New
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold uppercase tracking-wide ${
                        isActive
                          ? "bg-[var(--dash-success)] text-white"
                          : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                      }`}
                    >
                      {isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>

                {/* Mini Storefront Frame */}
                <div
                  className="rounded-[14px] border border-[var(--dash-border-strong)] overflow-hidden shadow-sm"
                  style={{
                    backgroundColor: brandDefaults.backgroundColor,
                    color: brandDefaults.textColor,
                    fontFamily: brandDefaults.bodyFont,
                  }}
                >
                  {/* Simulated Storefront Navbar */}
                  <div
                    className="px-4 flex items-center justify-between border-b"
                    style={{
                      height: brandDefaults.navbarHeight || "64px",
                      borderColor: `${brandDefaults.textColor}18`,
                    }}
                  >
                    <span
                      className="text-[13.5px] font-semibold tracking-tight truncate"
                      style={{ fontFamily: brandDefaults.headingFont }}
                    >
                      {name.trim() || "Storefront Brand"}
                    </span>
                    <div className="flex items-center gap-2 text-[10.5px] opacity-80">
                      <span>Home</span>
                      <span>Categories</span>
                      <span
                        className="px-2.5 py-1 text-[10px] font-medium text-white"
                        style={{
                          backgroundColor: brandDefaults.primaryColor,
                          borderRadius: previewBtnRadiusPx,
                        }}
                      >
                        Shop
                      </span>
                    </div>
                  </div>

                  {/* Simulated Hero Card */}
                  <div className="p-4 space-y-3">
                    <div
                      className="p-4 border"
                      style={{
                        borderRadius: previewRadiusPx,
                        borderColor: `${brandDefaults.textColor}22`,
                        backgroundColor: `${brandDefaults.secondaryColor}18`,
                      }}
                    >
                      <span
                        className="inline-block px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-white mb-2"
                        style={{
                          backgroundColor: brandDefaults.secondaryColor,
                          borderRadius: previewBtnRadiusPx,
                        }}
                      >
                        New Season
                      </span>
                      <h3
                        className="text-[18px] leading-snug font-semibold"
                        style={{ fontFamily: brandDefaults.headingFont }}
                      >
                        Curated essentials for modern living
                      </h3>
                      <p className="text-[11.5px] opacity-80 mt-1 line-clamp-2">
                        {description.trim() ||
                          "Sellers can customize typography, sections, and brand tokens once applied."}
                      </p>
                      <div className="flex items-center gap-2 mt-3">
                        <span
                          className="px-3 py-1.5 text-[11px] font-medium text-white"
                          style={{
                            backgroundColor: brandDefaults.primaryColor,
                            borderRadius: previewBtnRadiusPx,
                          }}
                        >
                          Shop Collection
                        </span>
                        <span
                          className="px-3 py-1.5 text-[11px] font-medium border"
                          style={{
                            borderColor: `${brandDefaults.textColor}33`,
                            borderRadius: previewBtnRadiusPx,
                          }}
                        >
                          Browse Catalog
                        </span>
                      </div>
                    </div>

                    {/* Simulated 2-up Product Cards */}
                    <div className="grid grid-cols-2 gap-2.5">
                      {["Signature Item", "Limited Edition"].map(
                        (itemLabel, idx) => (
                          <div
                            key={itemLabel}
                            className="p-2.5 border"
                            style={{
                              borderRadius: previewRadiusPx,
                              borderColor: `${brandDefaults.textColor}20`,
                            }}
                          >
                            <div
                              className="h-14 mb-2"
                              style={{
                                borderRadius: previewRadiusPx,
                                backgroundColor:
                                  idx === 0
                                    ? `${brandDefaults.primaryColor}25`
                                    : `${brandDefaults.secondaryColor}25`,
                              }}
                            />
                            <p
                              className="text-[11px] font-medium truncate"
                              style={{ fontFamily: brandDefaults.headingFont }}
                            >
                              {itemLabel}
                            </p>
                            <p
                              className="text-[10.5px] font-semibold mt-0.5 tabular-nums"
                              style={{ color: brandDefaults.primaryColor }}
                            >
                              ₦24,500
                            </p>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                </div>

                {/* Enabled Section Sequence Summary */}
                <div className="p-3.5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-2">
                  <p className="dash-overline">Section Sequence</p>
                  <div className="flex flex-wrap gap-1.5">
                    {homeSections.map((id, idx) => {
                      const def = activeManifest.homeSections.find(
                        (s) => s.id === id,
                      );
                      return (
                        <span
                          key={`${id}-${idx}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[11px] font-medium text-[var(--dash-ink)]"
                        >
                          <span className="text-[var(--dash-ink-muted)] tabular-nums">
                            {idx + 1}.
                          </span>
                          <span>{def?.label || id}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            className="dash-btn-secondary shadow-none h-9 px-4"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="admin-template-form"
            disabled={isSubmitting || isUploading}
            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center gap-2 disabled:opacity-60"
          >
            {isSubmitting && <Loader2Icon className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {target.mode === "edit" ? "Save changes" : "Create template"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
