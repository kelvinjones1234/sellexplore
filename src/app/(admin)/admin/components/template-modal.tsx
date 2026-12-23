"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  Loader2Icon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
import TemplateThumbnailImage from "@/src/components/template-thumbnail-image";
import {
  DEFAULT_TEMPLATE_THUMBNAIL,
  isDefaultTemplateThumbnail,
} from "@/src/lib/template-thumbnail";
import {
  getRegisteredCodeManifests,
  isValidTemplateSlug,
  isValidTemplateThumbnailUrl,
  normalizeTemplateSlug,
  type AdminTemplateCategoryDTO,
  type AdminTemplateDTO,
  type UnlinkedCodeManifestDTO,
} from "@/src/lib/admin/templates-shared";
import { DEFAULT_TEMPLATE_ID } from "@/src/templates/manifests";

const subscribeHydration = () => () => {};

export type TemplateModalTarget =
  | { mode: "create"; prefill?: UnlinkedCodeManifestDTO }
  | { mode: "edit"; template: AdminTemplateDTO }
  | null;

interface TemplateModalProps {
  target: TemplateModalTarget;
  categories: AdminTemplateCategoryDTO[];
  catalogedSlugs: string[];
  onClose: () => void;
  onSaved: (mode: "create" | "edit", template: AdminTemplateDTO) => void;
}

export default function TemplateModal({
  target,
  categories,
  catalogedSlugs,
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
    target.mode === "edit"
      ? `edit-${target.template.id}`
      : `create-${target.prefill?.slug ?? "blank"}`;

  return (
    <TemplateModalDialog
      key={modalKey}
      target={target}
      categories={categories}
      catalogedSlugs={catalogedSlugs}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function TemplateModalDialog({
  target,
  categories,
  catalogedSlugs,
  onClose,
  onSaved,
}: {
  target: NonNullable<TemplateModalTarget>;
  categories: AdminTemplateCategoryDTO[];
  catalogedSlugs: string[];
  onClose: () => void;
  onSaved: (mode: "create" | "edit", template: AdminTemplateDTO) => void;
}) {
  const initialTemplate = target.mode === "edit" ? target.template : null;
  const prefill = target.mode === "create" ? target.prefill : undefined;
  const codeManifests = useMemo(() => getRegisteredCodeManifests(), []);
  const catalogedSet = useMemo(
    () => new Set(catalogedSlugs),
    [catalogedSlugs],
  );

  const firstUnlinkedSlug =
    codeManifests.find((m) => !catalogedSet.has(m.slug))?.slug ??
    codeManifests[0]?.slug ??
    DEFAULT_TEMPLATE_ID;

  const initialSlug =
    initialTemplate?.slug ?? prefill?.slug ?? firstUnlinkedSlug;
  const initialManifest =
    codeManifests.find((m) => m.slug === initialSlug) ?? codeManifests[0];

  const [slug, setSlug] = useState(initialSlug);
  const [name, setName] = useState(
    initialTemplate?.name ??
      prefill?.name ??
      initialManifest?.name ??
      "",
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialTemplate?.categoryId ?? "none",
  );
  const initialManifestPreview =
    prefill?.previewImage ?? initialManifest?.previewImage ?? "";

  const [thumbnail, setThumbnail] = useState(() => {
    if (initialTemplate) {
      return !isDefaultTemplateThumbnail(initialTemplate.thumbnail)
        ? (initialTemplate.thumbnail ?? "")
        : "";
    }
    return initialManifestPreview &&
      !isDefaultTemplateThumbnail(initialManifestPreview)
      ? initialManifestPreview
      : "";
  });

  const [isActive, setIsActive] = useState(initialTemplate?.isActive ?? true);
  const [isPro, setIsPro] = useState(
    initialTemplate?.isPro ??
      (prefill
        ? prefill.accessTier === "pro"
        : initialManifest?.accessTier === "pro"),
  );
  const [isNew, setIsNew] = useState(initialTemplate?.isNew ?? true);

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isCoreDefault = initialTemplate?.slug === DEFAULT_TEMPLATE_ID;
  const isOrphaned = Boolean(
    initialTemplate && !initialTemplate.isRegisteredInCode,
  );
  const isInUse = Boolean(initialTemplate && initialTemplate.storesCount > 0);
  const selectedManifest = codeManifests.find((m) => m.slug === slug) ?? null;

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

  const handleSelectManifest = (nextSlug: string) => {
    const prevPreview = selectedManifest?.previewImage ?? "";
    setSlug(nextSlug);
    const nextManifest = codeManifests.find((m) => m.slug === nextSlug);
    if (nextManifest && target.mode === "create") {
      setName(nextManifest.name);
      setIsPro(nextManifest.accessTier === "pro");
      if (!thumbnail.trim() || thumbnail.trim() === prevPreview) {
        const nextPreview = nextManifest.previewImage ?? "";
        setThumbnail(
          nextPreview && !isDefaultTemplateThumbnail(nextPreview)
            ? nextPreview
            : "",
        );
      }
    }
    if (error) setError(null);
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
      : normalizeTemplateSlug(slug);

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

    if (thumbnail.trim() && !isValidTemplateThumbnailUrl(thumbnail)) {
      setError(
        "Thumbnail must be a valid HTTP(S) URL or root-relative path.",
      );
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
          thumbnail: thumbnail.trim() || DEFAULT_TEMPLATE_THUMBNAIL,
          categoryId: categoryId === "none" ? null : categoryId,
          isActive,
          isPro,
          isNew,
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

  const manifestOptions = codeManifests.map((m) => {
    const alreadyCataloged =
      catalogedSet.has(m.slug) && m.slug !== initialTemplate?.slug;
    return {
      value: m.slug,
      label: alreadyCataloged
        ? `${m.name} (${m.slug}) — Already added`
        : `${m.name} (${m.slug})`,
      disabled: alreadyCataloged,
    };
  });

  const categoryOptions = [
    { value: "none", label: "Uncategorized" },
    ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  const accessSwitches = [
    {
      key: "active",
      label: "Published in seller gallery",
      hint: "Sellers can preview and apply this template",
      checked: isActive,
      disabled: isCoreDefault || (isOrphaned && !isActive),
      onToggle: () => setIsActive((v) => !v),
    },
    {
      key: "pro",
      label: "Pro plan required",
      hint: "Restricts template to Grow and Pro stores",
      checked: isPro,
      disabled: isCoreDefault,
      onToggle: () => setIsPro((v) => !v),
    },
    {
      key: "new",
      label: 'Show "New" badge',
      hint: "Highlights this template as newly released",
      checked: isNew,
      disabled: false,
      onToggle: () => setIsNew((v) => !v),
    },
  ] as const;

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-5">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!isSubmitting && !isUploading) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
        className="relative z-10 w-full max-w-xl max-h-[92dvh] flex flex-col bg-[var(--dash-surface)] rounded-t-[20px] sm:rounded-[16px] border border-[var(--dash-border-strong)] shadow-xl overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="px-5 pt-3 sm:pt-4 pb-3.5 border-b border-[var(--dash-border)] shrink-0">
          <div
            aria-hidden="true"
            className="sm:hidden w-9 h-1 rounded-full bg-[var(--dash-border-strong)] mx-auto mb-3"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="dash-overline">Template Catalog</p>
              <h2
                id="template-modal-title"
                className="dash-section-title mt-0.5 truncate"
              >
                {target.mode === "edit"
                  ? "Edit template"
                  : "Add template to catalog"}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isUploading}
              aria-label="Close template modal"
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 -mr-2 -mt-1.5 sm:mr-0 sm:mt-0 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form
          id="admin-template-form"
          onSubmit={handleSubmit}
          className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5"
        >
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)]"
            >
              <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                {error}
              </p>
            </div>
          )}

          {/* Section 1: Code Template Source */}
          <div className="space-y-2.5">
            <p className="dash-overline">Code template source</p>
            <FloatingLabelSelect
              name="template-manifest-slug"
              placeholder="Select code template"
              value={slug}
              disabled={isCoreDefault || isInUse || Boolean(prefill)}
              onChange={(val) => handleSelectManifest(String(val))}
              options={manifestOptions}
            />

            {selectedManifest && (
              <div className="p-3 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11.5px] text-[var(--dash-ink-secondary)]">
                    src/templates/{selectedManifest.slug}
                  </span>
                  <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    v{selectedManifest.version} ·{" "}
                    {selectedManifest.sectionsCount}{" "}
                    {selectedManifest.sectionsCount === 1
                      ? "section"
                      : "sections"}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--dash-ink-tertiary)] line-clamp-2">
                  {selectedManifest.description}
                </p>
              </div>
            )}

            {(isCoreDefault || isInUse) && (
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                {isCoreDefault
                  ? "The default fallback template slug cannot be changed."
                  : "Slug cannot be changed while stores are using this template."}
              </p>
            )}
          </div>

          {/* Section 2: Gallery Listing & Thumbnail */}
          <div className="pt-4 border-t border-[var(--dash-border)] space-y-3.5">
            <p className="dash-overline">Gallery listing &amp; thumbnail</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FloatingLabelInput
                name="template-name"
                placeholder="Display name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                required
              />
              <FloatingLabelSelect
                name="template-category"
                placeholder="Category"
                value={categoryId}
                onChange={(val) => setCategoryId(String(val))}
                options={categoryOptions}
              />
            </div>

            <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/50 p-3.5 flex items-start gap-3.5">
              <div className="w-20 aspect-[4/5] rounded-[10px] outline outline-1 -outline-offset-1 outline-black/10 bg-[var(--dash-surface)] overflow-hidden shrink-0 flex items-center justify-center">
                <TemplateThumbnailImage
                  src={thumbnail || DEFAULT_TEMPLATE_THUMBNAIL}
                  alt="Template thumbnail preview"
                  fit="contain"
                  logoPaddingClassName="p-2.5"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="dash-btn-secondary shadow-none min-h-[40px] sm:min-h-0 sm:h-8 px-3 inline-flex items-center gap-1.5 text-[12px]"
                  >
                    {isUploading ? (
                      <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <UploadIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{isUploading ? "Uploading…" : "Upload image"}</span>
                  </button>
                  {thumbnail.trim() ? (
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => setThumbnail("")}
                      className="min-h-[40px] sm:min-h-0 px-2 text-[12px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] transition-colors cursor-pointer"
                    >
                      Reset to logo
                    </button>
                  ) : (
                    <span className="text-[11.5px] font-medium text-[var(--dash-ink-tertiary)]">
                      Using default logo
                    </span>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                    className="hidden"
                    onChange={handleThumbnailUpload}
                  />
                </div>

                <FloatingLabelInput
                  name="template-thumbnail-url"
                  placeholder="Or paste custom image URL"
                  value={thumbnail}
                  onChange={(e) => setThumbnail(e.target.value)}
                />
                <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                  Defaults to the Riff logo until you upload or paste a custom
                  4:5 image.
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Visibility & Access */}
          <div className="pt-4 border-t border-[var(--dash-border)] space-y-2.5">
            <p className="dash-overline">Visibility &amp; access</p>

            <div className="rounded-[12px] border border-[var(--dash-border)] divide-y divide-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden">
              {accessSwitches.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  disabled={item.disabled}
                  onClick={item.onToggle}
                  className="w-full min-h-[56px] px-3.5 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--dash-surface-subtle)]/70 transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[var(--dash-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
                >
                  <div className="min-w-0">
                    <span className="block text-[13px] font-medium text-[var(--dash-ink)]">
                      {item.label}
                    </span>
                    <span className="block text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
                      {item.hint}
                    </span>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 ${
                      item.checked
                        ? "bg-[var(--dash-brand)]"
                        : "bg-[var(--dash-border-strong)]"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        item.checked ? "translate-x-[18px]" : "translate-x-[2px]"
                      }`}
                    />
                  </span>
                </button>
              ))}
            </div>

            {isCoreDefault && (
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                Default Template must stay Published and Free so every
                storefront always has a safe fallback.
              </p>
            )}
            {isOrphaned && (
              <p className="text-[11.5px] text-[var(--dash-danger)]">
                Code bundle is missing from the registry, so this template
                cannot be published.
              </p>
            )}
          </div>
        </form>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="admin-template-form"
            disabled={isSubmitting || isUploading}
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmitting && <Loader2Icon className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {target.mode === "edit" ? "Save changes" : "Add to catalog"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
