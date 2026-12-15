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
  CheckIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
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
  const [thumbnail, setThumbnail] = useState(
    initialTemplate?.thumbnail ??
      prefill?.previewImage ??
      initialManifest?.previewImage ??
      "",
  );
  const [thumbnailError, setThumbnailError] = useState(false);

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
    setSlug(nextSlug);
    const nextManifest = codeManifests.find((m) => m.slug === nextSlug);
    if (nextManifest && target.mode === "create") {
      setName(nextManifest.name);
      if (!thumbnail.trim() && nextManifest.previewImage) {
        setThumbnail(nextManifest.previewImage);
        setThumbnailError(false);
      }
      setIsPro(nextManifest.accessTier === "pro");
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
          thumbnail: thumbnail.trim() || null,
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
    const engineLabel = m.engineVersion === 2 ? "OS 2.0" : "Classic";
    return {
      value: m.slug,
      label: alreadyCataloged
        ? `${m.name} (${m.slug}) · ${engineLabel} — Already in catalog`
        : `${m.name} (${m.slug}) · ${engineLabel}`,
      disabled: alreadyCataloged,
    };
  });

  const categoryOptions = [
    { value: "none", label: "Uncategorized" },
    ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onClick={() => {
          if (!isSubmitting && !isUploading) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-modal-title"
        className="relative z-10 w-full max-w-2xl max-h-[92dvh] flex flex-col bg-[var(--dash-surface)] rounded-[16px] border border-[var(--dash-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="dash-overline">Code-Driven Template Catalog</p>
            <h2
              id="template-modal-title"
              className="dash-section-title mt-0.5 truncate"
            >
              {target.mode === "edit"
                ? `Edit "${target.template.name}"`
                : prefill
                  ? `Add "${prefill.name}" to catalog`
                  : "Register code template"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting || isUploading}
            aria-label="Close template modal"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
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
              className="p-3.5 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)]"
            >
              <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                {error}
              </p>
            </div>
          )}

          {/* Registered Code Manifest */}
          <div className="space-y-2.5">
            <FloatingLabelSelect
              name="template-manifest-slug"
              placeholder="Code manifest (src/templates/<slug>)"
              value={slug}
              disabled={isCoreDefault || isInUse || Boolean(prefill)}
              onChange={(val) => handleSelectManifest(String(val))}
              options={manifestOptions}
            />

            {selectedManifest && (
              <div className="p-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-medium text-[var(--dash-ink)]">
                      Code Bundle Details · v{selectedManifest.version}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${
                        selectedManifest.engineVersion === 2
                          ? "bg-[var(--dash-brand)] text-white"
                          : "bg-[var(--dash-ink)] text-white"
                      }`}
                    >
                      {selectedManifest.engineVersion === 2
                        ? "OS 2.0 Unified Engine"
                        : "Classic v1 Engine"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--dash-ink-tertiary)]">
                    src/templates/{selectedManifest.slug}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--dash-ink-secondary)]">
                  {selectedManifest.description}
                </p>
                <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                  {selectedManifest.sectionsCount} home sections defined in code (
                  {selectedManifest.defaultSections.join(", ")})
                </p>
              </div>
            )}

            {(isCoreDefault || isInUse) && (
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                {isCoreDefault
                  ? "The core default-template slug is locked."
                  : "Manifest slug cannot be changed while active stores use this template."}
              </p>
            )}
          </div>

          {/* Display Name & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FloatingLabelInput
              name="template-name"
              placeholder="Gallery display name"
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

          {/* Thumbnail Upload + URL Fallback */}
          <div className="pt-4 border-t border-[var(--dash-border)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="dash-overline">Gallery Thumbnail</p>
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
                  <img
                    src={thumbnail}
                    alt="Template thumbnail preview"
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
                  placeholder="Thumbnail URL (R2 upload or static path)"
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
          </div>

          {/* Availability & Tier Flags */}
          <div className="pt-4 border-t border-[var(--dash-border)] space-y-2.5">
            <p className="dash-overline">Availability &amp; Tier</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    label: "Active in gallery",
                    hint: "Visible to sellers",
                    checked: isActive,
                    disabled: isCoreDefault || (isOrphaned && !isActive),
                    onToggle: () => setIsActive((v) => !v),
                  },
                  {
                    label: "Pro template",
                    hint: "Requires Grow / Pro",
                    checked: isPro,
                    disabled: isCoreDefault,
                    onToggle: () => setIsPro((v) => !v),
                  },
                  {
                    label: "New badge",
                    hint: "Highlights card",
                    checked: isNew,
                    disabled: false,
                    onToggle: () => setIsNew((v) => !v),
                  },
                ] as const
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  disabled={item.disabled}
                  onClick={item.onToggle}
                  className={`min-h-[44px] p-3 rounded-[10px] border text-left transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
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
            {isCoreDefault && (
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                Protected fallback template — Default Template must remain Published and Free so storefronts always have a safe fallback.
              </p>
            )}
            {isOrphaned && (
              <p className="text-[11.5px] text-[var(--dash-danger)]">
                Code bundle missing from registry — cannot be published.
              </p>
            )}
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-end gap-2.5 shrink-0">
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
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center gap-2 disabled:opacity-60"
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
