"use client";

import React, { useState } from "react";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { CheckCircle2Icon, GlobeIcon, Loader2Icon } from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { ExploreConfigDTO } from "@/src/lib/admin/explore-shared";

interface ExploreSeoTabProps {
  config: ExploreConfigDTO;
  isSuperAdmin: boolean;
  onSaved: (next: ExploreConfigDTO) => void;
}

export default function ExploreSeoTab({
  config,
  isSuperAdmin,
  onSaved,
}: ExploreSeoTabProps) {
  const { showToast } = useToast();
  const [seoTitle, setSeoTitle] = useState(config.seoTitle);
  const [seoDescription, setSeoDescription] = useState(config.seoDescription);
  const [seoOgImageUrl, setSeoOgImageUrl] = useState(config.seoOgImageUrl ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/explore/config", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          seoTitle: seoTitle.trim(),
          seoDescription: seoDescription.trim(),
          seoOgImageUrl: seoOgImageUrl.trim() || null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        config?: ExploreConfigDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.config) {
        throw new Error(payload?.error || "Failed to update SEO settings.");
      }
      onSaved(payload.config);
      showToast(
        "SEO settings saved",
        "Metadata for /explore updated cleanly.",
        "success",
      );
    } catch (err) {
      showToast(
        "Save failed",
        err instanceof Error ? err.message : "Unable to update SEO settings.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 dash-card p-5 space-y-4">
          <div>
            <h2 className="dash-section-title">Search &amp; Social Metadata</h2>
            <p className="dash-body-sm mt-0.5">
              Controls the document title, meta description, and Open Graph
              preview image emitted by /explore.
            </p>
          </div>

          <div>
            <FloatingLabelInput
              name="seoTitle"
              disabled={!isSuperAdmin}
              required
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              placeholder="Meta Title"
              margin="mb-0"
            />
            <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 tabular-nums">
              {seoTitle.length} / 60 recommended characters
            </p>
          </div>

          <div>
            <FloatingLabelTextarea
              name="seoDescription"
              disabled={!isSuperAdmin}
              rows={3}
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              placeholder="Meta Description"
            />
            <p className="text-[11px] text-[var(--dash-ink-tertiary)] -mt-2 tabular-nums">
              {seoDescription.length} / 160 recommended characters
            </p>
          </div>

          <FloatingLabelInput
            name="seoOgImageUrl"
            disabled={!isSuperAdmin}
            value={seoOgImageUrl}
            onChange={(e) => setSeoOgImageUrl(e.target.value)}
            placeholder="Open Graph Image URL (optional, 1200×630 recommended)"
            margin="mb-0"
          />
        </section>

        <section className="lg:col-span-5 dash-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <GlobeIcon className="w-4 h-4 text-[var(--dash-brand)]" />
            <h2 className="dash-section-title">Search Snippet Preview</h2>
          </div>

          <div className="p-4 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-1.5">
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
              sellexplore.com/explore
            </p>
            <p className="text-[15px] font-semibold text-[#1a0dab] leading-snug line-clamp-2">
              {seoTitle || "Explore Marketplace | SellExplore"}
            </p>
            <p className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed line-clamp-3">
              {seoDescription ||
                "Discover independent Nigerian brands, curated stores, and trending products on SellExplore."}
            </p>
          </div>

          {seoOgImageUrl.trim() && (
            <div className="rounded-[12px] overflow-hidden border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] aspect-[1200/630]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={seoOgImageUrl}
                alt="Explore Open Graph preview"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </section>
      </div>

      {isSuperAdmin && (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="dash-btn-primary h-10 px-5 text-[13px] inline-flex items-center gap-2 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2Icon className="w-4 h-4 animate-spin" />
                <span>Saving SEO...</span>
              </>
            ) : (
              <>
                <CheckCircle2Icon className="w-4 h-4" />
                <span>Save SEO Settings</span>
              </>
            )}
          </button>
        </div>
      )}
    </form>
  );
}
