"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  AlertCircleIcon,
  Loader2Icon,
  SparklesIcon,
  XIcon,
} from "@/src/components/icons";
import type {
  AdminExploreBannerDTO,
  ExploreBannerPlacementValue,
} from "@/src/lib/admin/explore-shared";

const subscribeHydration = () => () => {};

export type ExploreBannerModalTarget =
  | { mode: "create" }
  | { mode: "edit"; banner: AdminExploreBannerDTO }
  | null;

interface ExploreBannerModalProps {
  target: ExploreBannerModalTarget;
  onClose: () => void;
  onSaved: (mode: "create" | "edit", banner: AdminExploreBannerDTO) => void;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ExploreBannerModal({
  target,
  onClose,
  onSaved,
}: ExploreBannerModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !target) return null;

  const modalKey =
    target.mode === "edit" ? `edit-${target.banner.id}` : "create-banner";

  return (
    <ExploreBannerDialog
      key={modalKey}
      target={target}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function ExploreBannerDialog({
  target,
  onClose,
  onSaved,
}: {
  target: NonNullable<ExploreBannerModalTarget>;
  onClose: () => void;
  onSaved: (mode: "create" | "edit", banner: AdminExploreBannerDTO) => void;
}) {
  const initial = target.mode === "edit" ? target.banner : null;

  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [subcaption, setSubcaption] = useState(initial?.subcaption ?? "");
  const [ctaLabel, setCtaLabel] = useState(initial?.ctaLabel ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [fileUrl, setFileUrl] = useState(initial?.file_url ?? "");
  const [placement, setPlacement] = useState<ExploreBannerPlacementValue>(
    initial?.placement ?? "MID_PAGE",
  );
  const [startsAt, setStartsAt] = useState(() =>
    toDatetimeLocalValue(initial?.startsAt ?? null),
  );
  const [endsAt, setEndsAt] = useState(() =>
    toDatetimeLocalValue(initial?.endsAt ?? null),
  );
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [submitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCaption = caption.trim();
    if (trimmedCaption.length < 2 || trimmedCaption.length > 160) {
      setError("Banner title must be between 2 and 160 characters.");
      return;
    }
    if (placement !== "TOP_BAR" && !fileUrl.trim()) {
      setError("Image URL is required for Mid-Page and Category Header banners.");
      return;
    }
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) {
      setError("End date/time must be after start date/time.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const url =
        target.mode === "edit"
          ? `/api/admin/explore/banners/${target.banner.id}`
          : "/api/admin/explore/banners";
      const method = target.mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          caption: trimmedCaption,
          subcaption: subcaption.trim() || null,
          ctaLabel: ctaLabel.trim() || null,
          link: link.trim() || null,
          file_url: fileUrl.trim(),
          placement,
          is_active: isActive,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        banner?: AdminExploreBannerDTO;
        error?: string;
      } | null;

      if (!res.ok || !payload?.banner) {
        throw new Error(payload?.error || "Failed to save Explore banner.");
      }

      onSaved(target.mode, payload.banner);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save Explore banner.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={() => {
          if (!submitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="explore-banner-modal-title"
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)]"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3 sticky top-0 bg-[var(--dash-surface)] z-10">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] text-[var(--dash-brand)] flex items-center justify-center shrink-0">
              <SparklesIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h2
              id="explore-banner-modal-title"
              className="dash-section-title truncate"
            >
              {target.mode === "edit"
                ? "Edit Explore Banner"
                : "New Explore Banner"}
            </h2>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50"
          >
            <XIcon className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <FloatingLabelSelect
            name="placement"
            value={placement}
            onChange={(val) =>
              setPlacement(String(val) as ExploreBannerPlacementValue)
            }
            placeholder="Placement"
            margin="mb-0"
            options={[
              { value: "TOP_BAR", label: "Top Bar (Announcement strip)" },
              { value: "MID_PAGE", label: "Mid-Page (Campaign callout)" },
              {
                value: "CATEGORY_HEADER",
                label: "Category Header (Before grid)",
              },
            ]}
          />

          <FloatingLabelInput
            name="caption"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Headline / Title"
            required
            margin="mb-0"
          />

          <FloatingLabelTextarea
            name="subcaption"
            rows={2}
            value={subcaption}
            onChange={(e) => setSubcaption(e.target.value)}
            placeholder="Supporting subtitle (optional)"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FloatingLabelInput
              name="ctaLabel"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="CTA button label (optional)"
              margin="mb-0"
            />
            <FloatingLabelInput
              name="link"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Destination URL (e.g. /explore/stores)"
              margin="mb-0"
            />
          </div>

          <FloatingLabelInput
            name="file_url"
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder={
              placement === "TOP_BAR"
                ? "Image URL (optional for Top Bar)"
                : "Banner Image URL (https://...)"
            }
            margin="mb-0"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="banner-starts-at"
                className="block text-[11.5px] font-medium text-[var(--dash-ink-secondary)] mb-1"
              >
                Starts At (optional)
              </label>
              <input
                id="banner-starts-at"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] text-[var(--dash-ink)] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="banner-ends-at"
                className="block text-[11.5px] font-medium text-[var(--dash-ink-secondary)] mb-1"
              >
                Ends At (optional)
              </label>
              <input
                id="banner-ends-at"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] text-[var(--dash-ink)] tabular-nums"
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] cursor-pointer">
            <div>
              <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                Active on Explore
              </p>
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                Inactive banners are hidden regardless of start/end dates.
              </p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded-[4px] border border-[var(--dash-border-strong)] accent-[var(--dash-brand)] cursor-pointer"
            />
          </label>

          {error && (
            <div className="rounded-lg px-3 py-2 bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[12px] text-[var(--dash-danger)] flex items-start gap-2">
              <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="dash-btn-secondary h-9 px-4 text-[13px] disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="dash-btn-primary inline-flex items-center justify-center gap-1.5 h-9 px-4 text-[13px] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2Icon
                    className="w-3.5 h-3.5 animate-spin"
                    strokeWidth={1.75}
                  />
                  <span>Saving...</span>
                </>
              ) : (
                <span>
                  {target.mode === "edit" ? "Save changes" : "Create banner"}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
