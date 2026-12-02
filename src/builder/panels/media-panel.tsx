"use client";

import React, { useState } from "react";
import {
  ImageIcon,
  LinkIcon,
  Loader2Icon,
  Trash2Icon,
  UploadIcon,
  XIcon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  getOS2ActiveMediaSectionIds,
  getOS2SectionDynamicSchema,
  resolveOS2SubSectionSchema,
} from "@/src/builder/os2/os2-store-bridge";
import { getTemplateManifest } from "@/src/templates/manifests";
import {
  OVERLAY_OPTIONS,
  type OverlayType,
} from "@/src/storefront-core/overlay-presets";
import { useToast } from "@/src/context/toast-context";

const OVERLAY_SWATCH_COLOR: Record<OverlayType, string> = {
  "frosted-glass": "#E5E7EB",
  "classic-noir": "#0F0E0D",
  "warm-cinematic": "#665A54",
  "accent-glow": "#BC5633",
  subtle: "#B8B5B0",
  none: "#FFFFFF",
};
import type {
  OS2PageTemplateJson,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import {
  isOS2Manifest,
  type SectionSchema,
} from "@/src/templates/template.types";

interface MediaPanelProps {
  activePage: string;
}

const EMPTY_PROPS: Record<string, unknown> = {};
const EMPTY_OS2_PAGE: OS2PageTemplateJson = { sections: {}, order: [] };

export default function MediaPanel({ activePage }: MediaPanelProps) {
  const { showToast } = useToast();
  const pageSections = useBuilderStore((s) => s.pageSections);
  const activeTemplateId = useBuilderStore((s) => s.activeTemplateId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const sectionPropsMap = useBuilderStore((s) => s.sectionProps);
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);

  const os2Mode = useBuilderStore((s) => s.os2Mode);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);

  const manifest = getTemplateManifest(activeTemplateId);
  const os2Manifest = os2Mode && isOS2Manifest(manifest) ? manifest : null;
  const pageTemplate =
    os2PagesByKey[activePageKey]?.templateJson ?? EMPTY_OS2_PAGE;
  const mediaSectionIds = os2Manifest
    ? getOS2ActiveMediaSectionIds(
        os2HeaderGroup,
        pageTemplate,
        os2FooterGroup,
        os2Manifest,
      )
    : manifest.getMediaSectionIds(activePage, pageSections);
  const [targetSectionId, setTargetSectionId] = useState<string>(
    mediaSectionIds[0] || "",
  );
  const [targetImageSettingId, setTargetImageSettingId] = useState<string>("");
  const [isAddingUrl, setIsAddingUrl] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const findOS2Instance = (id: string): OS2SectionInstance | undefined =>
    pageTemplate.sections[id] ??
    os2HeaderGroup.sections[id] ??
    os2FooterGroup.sections[id];

  const resolveMediaSchema = (id: string): SectionSchema | null | undefined => {
    if (!os2Manifest) {
      return manifest.sectionSchemas[id];
    }
    const directInst = findOS2Instance(id);
    if (directInst) {
      return getOS2SectionDynamicSchema(id, directInst, os2Manifest);
    }
    return resolveOS2SubSectionSchema(id, os2Manifest, {
      headerGroup: os2HeaderGroup,
      pageTemplate,
      footerGroup: os2FooterGroup,
    });
  };

  const selectedDyn =
    os2Manifest && selectedSectionId
      ? getOS2SectionDynamicSchema(
          selectedSectionId,
          findOS2Instance(selectedSectionId),
          os2Manifest,
        )
      : null;
  const selectedSubFirst = selectedSectionId
    ? os2Manifest
      ? selectedDyn?.subSections?.[0]?.id
      : manifest.sectionSchemas[selectedSectionId]?.subSections?.[0]?.id
    : undefined;
  const mappedSelection =
    selectedSubFirst && mediaSectionIds.includes(selectedSubFirst)
      ? selectedSubFirst
      : selectedSectionId === "about-gallery" &&
          mediaSectionIds.includes("about-gallery-0")
        ? "about-gallery-0"
        : selectedSectionId;

  if (mediaSectionIds.length === 0) {
    return (
      <div className="p-3.5 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] space-y-2">
        <div className="w-8 h-8 rounded-[6px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[var(--dash-brand)] flex items-center justify-center">
          <ImageIcon className="w-4 h-4" />
        </div>
        <h3 className="text-[12px] font-semibold text-[var(--dash-ink)]">
          Catalog-driven imagery
        </h3>
        <p className="text-[11px] text-[var(--dash-ink-secondary)] leading-relaxed">
          Product gallery photos are pulled directly from each item in your
          store catalog. Manage product images anytime under{" "}
          <span className="font-medium text-[var(--dash-ink)]">
            Dashboard → Products
          </span>
          .
        </p>
      </div>
    );
  }

  const activeId =
    mappedSelection && mediaSectionIds.includes(mappedSelection)
      ? mappedSelection
      : mediaSectionIds.includes(targetSectionId)
        ? targetSectionId
        : mediaSectionIds[0];
  const resolvedDyn = os2Manifest
    ? getOS2SectionDynamicSchema(activeId, findOS2Instance(activeId), os2Manifest)
    : null;
  const schema = resolveMediaSchema(activeId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sectionProps = (sectionPropsMap[activeId] || EMPTY_PROPS) as Record<string, any>;

  const mediaControl = schema?.controls.find(
    (c) => c.type === "backgroundMedia",
  );
  const overlayControl = schema?.controls.find((c) => c.type === "overlay");
  const os2ImageSettings =
    !mediaControl && os2Mode && resolvedDyn?.os2Schema
      ? resolvedDyn.os2Schema.settings.filter(
          (s) => s.type === "image_picker" || s.type === "image_list",
        )
      : [];
  const activeImageSetting =
    os2ImageSettings.find((s) => s.id === targetImageSettingId) ??
    os2ImageSettings[0];
  const isSinglePickerMode =
    !mediaControl && activeImageSetting?.type === "image_picker";
  const isImageListMode =
    !mediaControl && activeImageSetting?.type === "image_list";
  const activePropKey = activeImageSetting?.id ?? "backgroundImages";

  const maxImages = mediaControl
    ? mediaControl.type === "backgroundMedia"
      ? (mediaControl.maxImages ?? 3)
      : 3
    : isSinglePickerMode
      ? 1
      : 6;
  const allowAnimation =
    mediaControl && mediaControl.type === "backgroundMedia"
      ? Boolean(mediaControl.allowAnimation)
      : false;
  const allowOpacity =
    overlayControl && overlayControl.type === "overlay"
      ? Boolean(overlayControl.allowOpacity)
      : true;

  const rawSettingValue = activeImageSetting
    ? sectionProps[activePropKey]
    : undefined;
  const images: string[] = mediaControl
    ? Array.isArray(sectionProps.backgroundImages)
      ? sectionProps.backgroundImages
      : sectionProps.backgroundImage
        ? [sectionProps.backgroundImage]
        : []
    : isImageListMode
      ? Array.isArray(rawSettingValue)
        ? rawSettingValue.filter((u): u is string => typeof u === "string" && u.length > 0)
        : []
      : typeof rawSettingValue === "string" && rawSettingValue.length > 0
        ? [rawSettingValue]
        : [];

  const animVal =
    sectionProps.backgroundAnimation === false
      ? "none"
      : sectionProps.backgroundAnimation === true
        ? "ken-burns"
        : String(sectionProps.backgroundAnimation || "crossfade");

  const overlayStyle = String(sectionProps.overlayStyle || "frosted-glass");
  const overlayOpacity =
    typeof sectionProps.overlayOpacity === "number"
      ? sectionProps.overlayOpacity
      : 100;

  const handleAddImage = (url: string, source: "url" | "upload") => {
    if (images.length >= maxImages) {
      showToast(
        "Limit reached",
        `Up to ${maxImages} image${maxImages > 1 ? "s" : ""} allowed here.`,
        "warning",
      );
      return;
    }
    const trimmed = url.trim();
    if (!trimmed) return;
    if (isSinglePickerMode) {
      updateSectionProp(activeId, activePropKey, trimmed);
    } else if (isImageListMode) {
      updateSectionProp(activeId, activePropKey, [...images, trimmed]);
    } else {
      updateSectionProp(activeId, "backgroundImages", [...images, trimmed]);
    }
    setNewImageUrl("");
    setIsAddingUrl(false);
    showToast(
      source === "upload" ? "Image uploaded" : "Image added",
      "Canvas background updated.",
      "success",
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (data.url) handleAddImage(data.url, "upload");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      showToast("Upload failed", msg, "error");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const selectedOverlayMeta =
    OVERLAY_OPTIONS.find((o) => o.value === overlayStyle) ?? OVERLAY_OPTIONS[0];

  return (
    <div className="space-y-4 pb-6">
      {/* Media Slot Switcher */}
      <div className="space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
          Media slot
        </p>
        <div
          className={`grid gap-1.5 ${
            mediaSectionIds.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {mediaSectionIds.map((secId) => {
            const active = secId === activeId;
            const secSchema = resolveMediaSchema(secId);
            return (
              <button
                key={secId}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTargetSectionId(secId);
                  setTargetImageSettingId("");
                  setSelectedSectionId(secId);
                }}
                className={`h-8 lg:h-7 px-2.5 rounded-lg text-[11px] font-medium border text-left flex items-center justify-between gap-1.5 cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                  active
                    ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                    : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <span className="truncate">{secSchema?.label || secId}</span>
              </button>
            );
          })}
        </div>
      </div>

      {os2ImageSettings.length > 1 && (
        <div className="space-y-2 pt-3.5 border-t border-[var(--dash-border)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
            Image field
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {os2ImageSettings.map((setting) => {
              const active = setting.id === activeImageSetting?.id;
              return (
                <button
                  key={setting.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTargetImageSettingId(setting.id)}
                  className={`h-8 lg:h-7 px-2.5 rounded-lg text-[11px] font-medium border text-left flex items-center justify-between gap-1.5 cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                    active
                      ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span className="truncate">{setting.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload & URL Actions */}
      <div className="space-y-2.5 pt-3.5 border-t border-[var(--dash-border)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
            Background images
          </span>
          <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface-inset)] text-[10px] font-mono font-medium tabular-nums text-[var(--dash-ink-secondary)]">
            {images.length}/{maxImages}
          </span>
        </div>

        {images.length < maxImages && (
          <div className="grid grid-cols-2 gap-1.5">
            <label className="h-9 lg:h-8 px-2.5 rounded-lg bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-[var(--dash-on-brand)] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.96] transition-[background-color,transform] duration-150">
              <UploadIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Upload</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <button
              type="button"
              aria-expanded={isAddingUrl}
              onClick={() => setIsAddingUrl((prev) => !prev)}
              className={`h-9 lg:h-8 px-2.5 rounded-lg text-[11px] font-medium border inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                isAddingUrl
                  ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink)] border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Paste URL</span>
            </button>
          </div>
        )}

        {isAddingUrl && images.length < maxImages && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddImage(newImageUrl, "url");
            }}
            className="flex items-center gap-1.5 p-1.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)]"
          >
            <input
              type="url"
              name={`media-url-${activeId}`}
              aria-label="Image URL"
              placeholder="https://image-url..."
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              className="flex-1 min-w-0 h-8 lg:h-7 px-2 rounded-[6px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] focus:border-[var(--dash-brand)] text-[11.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none transition-colors duration-150"
            />
            <button
              type="submit"
              className="h-8 lg:h-7 px-2.5 rounded-[6px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-medium shrink-0 cursor-pointer active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAddingUrl(false);
                setNewImageUrl("");
              }}
              aria-label="Cancel URL input"
              title="Cancel"
              className="w-8 h-8 lg:w-7 lg:h-7 rounded-[6px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] inline-flex items-center justify-center shrink-0 cursor-pointer active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {isUploading && (
          <div className="h-10 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] flex items-center justify-center gap-2 text-[11px] font-medium text-[var(--dash-ink-secondary)]">
            <Loader2Icon className="w-3.5 h-3.5 animate-spin text-[var(--dash-brand)]" />
            <span>Uploading image…</span>
          </div>
        )}

        {images.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            {images.map((img, i) => (
              <div
                key={`${img}-${i}`}
                className="group relative aspect-square rounded-[6px] overflow-hidden bg-[var(--dash-surface)] border border-[var(--dash-border-strong)]"
              >
                <img
                  src={img}
                  alt={`Section media ${i + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    const nextImages = images.filter((_, idx2) => idx2 !== i);
                    if (isSinglePickerMode) {
                      updateSectionProp(activeId, activePropKey, "");
                    } else if (isImageListMode) {
                      updateSectionProp(activeId, activePropKey, nextImages);
                    } else {
                      updateSectionProp(activeId, "backgroundImages", nextImages);
                      if (nextImages.length === 0) {
                        updateSectionProp(
                          activeId,
                          "backgroundImage",
                          undefined,
                        );
                      }
                    }
                  }}
                  aria-label={`Remove image ${i + 1}`}
                  title="Remove image"
                  className="absolute top-1 right-1 w-6 h-6 lg:w-5 lg:h-5 rounded-[5px] inline-flex items-center justify-center bg-[var(--dash-ink)] hover:bg-[var(--dash-danger)] text-white opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer active:scale-[0.96] transition-[opacity,background-color,transform] duration-150"
                >
                  <Trash2Icon className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          !isUploading && (
            <div className="h-10 px-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center gap-1.5 text-[11px] text-[var(--dash-ink-tertiary)]">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Using default template photo</span>
            </div>
          )
        )}
      </div>

      {/* Motion Effect */}
      {allowAnimation && images.length > 0 && (
        <div className="space-y-2 pt-3.5 border-t border-[var(--dash-border)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
            Motion effect
          </p>
          <div className="grid grid-cols-3 gap-1 p-[3px] rounded-[9px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            {(
              [
                { value: "none", label: "None" },
                { value: "crossfade", label: "Fade" },
                { value: "ken-burns", label: "Zoom" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={animVal === opt.value}
                onClick={() =>
                  updateSectionProp(activeId, "backgroundAnimation", opt.value)
                }
                className={`h-8 lg:h-7 rounded-[6px] text-[11px] font-medium cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                  animVal === opt.value
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Atmospheric Overlay */}
      {overlayControl && (
        <div className="space-y-2.5 pt-3.5 border-t border-[var(--dash-border)]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--dash-ink-tertiary)]">
            Overlay &amp; contrast
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            {OVERLAY_OPTIONS.map((opt) => {
              const active = overlayStyle === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    updateSectionProp(activeId, "overlayStyle", opt.value)
                  }
                  className={`h-8 lg:h-7 px-2 rounded-lg border text-[11px] flex items-center gap-1.5 text-left cursor-pointer active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                    active
                      ? "border-[var(--dash-brand)] ring-1 ring-[var(--dash-brand)] bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:border-[var(--dash-brand)] hover:text-[var(--dash-ink)] font-medium"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-[var(--dash-border-strong)]"
                    style={{ backgroundColor: OVERLAY_SWATCH_COLOR[opt.value] }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[10.5px] text-[var(--dash-ink-tertiary)]">
            {selectedOverlayMeta.desc}
          </p>

          {allowOpacity && overlayStyle !== "none" && (
            <div className="p-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--dash-ink-secondary)] font-medium">
                  Overlay strength
                </span>
                <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[10.5px] font-mono font-medium tabular-nums text-[var(--dash-ink)]">
                  {overlayOpacity}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={overlayOpacity}
                onChange={(e) =>
                  updateSectionProp(
                    activeId,
                    "overlayOpacity",
                    Number(e.target.value),
                  )
                }
                className="w-full h-5 accent-[var(--dash-brand)] cursor-pointer"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
