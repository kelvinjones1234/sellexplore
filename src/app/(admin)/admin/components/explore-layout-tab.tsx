"use client";

import React, { useState } from "react";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  Loader2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import {
  EXPLORE_SECTION_META,
  type AdminExploreCategoryDTO,
  type ExploreConfigDTO,
  type ExploreSectionKey,
} from "@/src/lib/admin/explore-shared";

interface ExploreLayoutTabProps {
  config: ExploreConfigDTO;
  categories: AdminExploreCategoryDTO[];
  isSuperAdmin: boolean;
  onSaved: (next: ExploreConfigDTO) => void;
}

export default function ExploreLayoutTab({
  config,
  categories,
  isSuperAdmin,
  onSaved,
}: ExploreLayoutTabProps) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState<ExploreConfigDTO>(config);
  const [saving, setSaving] = useState(false);

  const moveSection = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= draft.sectionOrder.length) return;
    const nextOrder = [...draft.sectionOrder];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIdx, 0, moved);
    setDraft((prev) => ({ ...prev, sectionOrder: nextOrder }));
  };

  const updateSection = (
    key: ExploreSectionKey,
    patch: Partial<ExploreConfigDTO["sections"][ExploreSectionKey]>,
  ) => {
    setDraft((prev) => {
      const updatedSection = { ...prev.sections[key], ...patch };
      const limitPatch: Partial<ExploreConfigDTO> = {};
      if (key === "hero" && patch.limit !== undefined) {
        limitPatch.maxHeroProducts = patch.limit;
      } else if (key === "featured_stores" && patch.limit !== undefined) {
        limitPatch.maxFeaturedStores = patch.limit;
      } else if (key === "spotlight_products" && patch.limit !== undefined) {
        limitPatch.maxSpotlightProducts = patch.limit;
      }

      return {
        ...prev,
        ...limitPatch,
        sections: {
          ...prev.sections,
          [key]: updatedSection,
        },
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    setSaving(true);
    try {
      const res = await fetch("/api/admin/explore/config", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          heroBadge: draft.heroBadge,
          heroHeadline: draft.heroHeadline,
          heroSubheadline: draft.heroSubheadline,
          heroSearchPlaceholder: draft.heroSearchPlaceholder,
          heroPrimaryCtaLabel: draft.heroPrimaryCtaLabel,
          heroPrimaryCtaUrl: draft.heroPrimaryCtaUrl,
          heroSecondaryCtaLabel: draft.heroSecondaryCtaLabel,
          heroSecondaryCtaUrl: draft.heroSecondaryCtaUrl,
          heroMediaUrl: draft.heroMediaUrl,
          editorialCategorySlug: draft.editorialCategorySlug,
          editorialSubtitle: draft.editorialSubtitle,
          sellerCtaTitle: draft.sellerCtaTitle,
          sellerCtaSubtitle: draft.sellerCtaSubtitle,
          sellerCtaPrimaryLabel: draft.sellerCtaPrimaryLabel,
          sellerCtaPrimaryUrl: draft.sellerCtaPrimaryUrl,
          sellerCtaSecondaryLabel: draft.sellerCtaSecondaryLabel,
          sellerCtaSecondaryUrl: draft.sellerCtaSecondaryUrl,
          sectionOrder: draft.sectionOrder,
          sections: draft.sections,
          maxHeroProducts: draft.maxHeroProducts,
          maxFeaturedStores: draft.maxFeaturedStores,
          maxSpotlightProducts: draft.maxSpotlightProducts,
          autoBackfillStores: draft.autoBackfillStores,
          autoBackfillProducts: draft.autoBackfillProducts,
          hideEmptySections: draft.hideEmptySections,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        config?: ExploreConfigDTO;
        error?: string;
      } | null;

      if (!res.ok || !payload?.config) {
        throw new Error(payload?.error || "Failed to update Explore layout.");
      }

      setDraft(payload.config);
      onSaved(payload.config);
      showToast(
        "Layout saved",
        "Public /explore hero, sections, and fallback rules are now live.",
        "success",
      );
    } catch (err) {
      showToast(
        "Save failed",
        err instanceof Error ? err.message : "Failed to save Explore config.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Hero Content */}
      <section className="dash-card p-5 space-y-4">
        <div>
          <h2 className="dash-section-title">Hero Copy &amp; Search Bar</h2>
          <p className="dash-body-sm mt-0.5">
            Controls the top hero wordmark, badge pill, supporting subheadline,
            search placeholder, and optional action buttons on /explore.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FloatingLabelInput
            name="heroBadge"
            disabled={!isSuperAdmin}
            value={draft.heroBadge ?? ""}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroBadge: e.target.value || null }))
            }
            placeholder="Hero badge pill (optional, e.g. Marketplace)"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="heroHeadline"
            disabled={!isSuperAdmin}
            required
            value={draft.heroHeadline}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroHeadline: e.target.value }))
            }
            placeholder="Hero headline / wordmark"
            margin="mb-0"
          />
        </div>

        <FloatingLabelTextarea
          name="heroSubheadline"
          disabled={!isSuperAdmin}
          rows={2}
          value={draft.heroSubheadline ?? ""}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              heroSubheadline: e.target.value || null,
            }))
          }
          placeholder="Hero subheadline (optional)"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FloatingLabelInput
            name="heroSearchPlaceholder"
            disabled={!isSuperAdmin}
            value={draft.heroSearchPlaceholder}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroSearchPlaceholder: e.target.value }))
            }
            placeholder="Search bar placeholder"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="heroMediaUrl"
            disabled={!isSuperAdmin}
            value={draft.heroMediaUrl ?? ""}
            onChange={(e) =>
              setDraft((p) => ({ ...p, heroMediaUrl: e.target.value || null }))
            }
            placeholder="Optional hero banner media URL (https://...)"
            margin="mb-0"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <FloatingLabelInput
            name="heroPrimaryCtaLabel"
            disabled={!isSuperAdmin}
            value={draft.heroPrimaryCtaLabel ?? ""}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                heroPrimaryCtaLabel: e.target.value || null,
              }))
            }
            placeholder="Primary CTA label (opt)"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="heroPrimaryCtaUrl"
            disabled={!isSuperAdmin}
            value={draft.heroPrimaryCtaUrl ?? ""}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                heroPrimaryCtaUrl: e.target.value || null,
              }))
            }
            placeholder="Primary CTA URL"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="heroSecondaryCtaLabel"
            disabled={!isSuperAdmin}
            value={draft.heroSecondaryCtaLabel ?? ""}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                heroSecondaryCtaLabel: e.target.value || null,
              }))
            }
            placeholder="Secondary CTA label (opt)"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="heroSecondaryCtaUrl"
            disabled={!isSuperAdmin}
            value={draft.heroSecondaryCtaUrl ?? ""}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                heroSecondaryCtaUrl: e.target.value || null,
              }))
            }
            placeholder="Secondary CTA URL"
            margin="mb-0"
          />
        </div>
      </section>

      {/* Section Order, Visibility, Headings & Limits */}
      <section className="dash-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="dash-section-title">
              Section Ordering, Visibility &amp; Limits
            </h2>
            <p className="dash-body-sm mt-0.5">
              Toggle sections on or off, reorder display sequence, and edit
              custom section titles and item caps.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--dash-border)] border border-[var(--dash-border)] rounded-[12px] overflow-hidden">
          {draft.sectionOrder.map((key, idx) => {
            const meta = EXPLORE_SECTION_META[key];
            const section = draft.sections[key];

            return (
              <div
                key={key}
                className="p-3.5 sm:p-4 bg-[var(--dash-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={!isSuperAdmin || idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label={`Move ${meta.label} up`}
                      className="w-9 h-9 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronDownIcon className="w-4 h-4 rotate-180" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        !isSuperAdmin || idx === draft.sectionOrder.length - 1
                      }
                      onClick={() => moveSection(idx, 1)}
                      aria-label={`Move ${meta.label} down`}
                      className="w-9 h-9 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronDownIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                        #{idx + 1}
                      </span>
                      <p className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                        {meta.label}
                      </p>
                    </div>
                    <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
                  <input
                    type="text"
                    disabled={!isSuperAdmin}
                    aria-label={`${meta.label} heading`}
                    value={section.heading}
                    onChange={(e) =>
                      updateSection(key, { heading: e.target.value })
                    }
                    placeholder="Section heading"
                    className="h-9 w-48 px-3 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
                  />

                  {meta.supportsLimit && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                        Max
                      </span>
                      <input
                        type="number"
                        disabled={!isSuperAdmin}
                        min={1}
                        max={24}
                        aria-label={`${meta.label} max items`}
                        value={section.limit ?? 8}
                        onChange={(e) =>
                          updateSection(key, {
                            limit: Math.max(
                              1,
                              Math.min(24, Number(e.target.value || 1)),
                            ),
                          })
                        }
                        className="h-9 w-16 px-2 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] tabular-nums text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
                      />
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 h-9 px-3 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] cursor-pointer text-[12.5px] font-medium text-[var(--dash-ink)]">
                    <input
                      type="checkbox"
                      disabled={!isSuperAdmin}
                      checked={section.enabled}
                      onChange={(e) =>
                        updateSection(key, { enabled: e.target.checked })
                      }
                      className="h-4 w-4 rounded-[4px] accent-[var(--dash-brand)]"
                    />
                    <span>{section.enabled ? "Visible" : "Hidden"}</span>
                  </label>
                </div>
              </div>
            );
          })}
        </div>

        {/* Editorial & Fallback Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <FloatingLabelSelect
            name="editorialCategorySlug"
            disabled={!isSuperAdmin}
            value={draft.editorialCategorySlug ?? ""}
            onChange={(val) =>
              setDraft((p) => ({
                ...p,
                editorialCategorySlug: String(val) || null,
              }))
            }
            placeholder="Editorial Feature Department"
            margin="mb-0"
            options={[
              { value: "", label: "First active category (automatic)" },
              ...categories.map((c) => ({
                value: c.slug,
                label: c.name,
              })),
            ]}
          />
          <FloatingLabelInput
            name="editorialSubtitle"
            disabled={!isSuperAdmin}
            value={draft.editorialSubtitle}
            onChange={(e) =>
              setDraft((p) => ({ ...p, editorialSubtitle: e.target.value }))
            }
            placeholder="Editorial department subtitle"
            margin="mb-0"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {[
            {
              key: "autoBackfillStores" as const,
              title: "Auto-backfill Featured Stores",
              desc: "Fill underfilled store rail with live recent storefronts.",
            },
            {
              key: "autoBackfillProducts" as const,
              title: "Auto-backfill Spotlight Products",
              desc: "Fill empty spotlight slots with recent live catalog items.",
            },
            {
              key: "hideEmptySections" as const,
              title: "Hide Empty Sections",
              desc: "Omit any section from /explore if it has 0 live items.",
            },
          ].map((toggle) => (
            <label
              key={toggle.key}
              className="flex items-start justify-between gap-3 p-3.5 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] cursor-pointer"
            >
              <div>
                <p className="text-[12.5px] font-semibold text-[var(--dash-ink)]">
                  {toggle.title}
                </p>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
                  {toggle.desc}
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!isSuperAdmin}
                checked={draft[toggle.key]}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, [toggle.key]: e.target.checked }))
                }
                className="h-4 w-4 mt-0.5 rounded-[4px] accent-[var(--dash-brand)] shrink-0"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Bottom Seller Callout Copy */}
      <section className="dash-card p-5 space-y-4">
        <div>
          <h2 className="dash-section-title">Seller Callout Band Copy</h2>
          <p className="dash-body-sm mt-0.5">
            Controls the merchant recruitment callout band on /explore.
          </p>
        </div>

        <FloatingLabelInput
          name="sellerCtaTitle"
          disabled={!isSuperAdmin}
          value={draft.sellerCtaTitle}
          onChange={(e) =>
            setDraft((p) => ({ ...p, sellerCtaTitle: e.target.value }))
          }
          placeholder="Seller CTA Headline"
          margin="mb-0"
        />

        <FloatingLabelTextarea
          name="sellerCtaSubtitle"
          disabled={!isSuperAdmin}
          rows={2}
          value={draft.sellerCtaSubtitle}
          onChange={(e) =>
            setDraft((p) => ({ ...p, sellerCtaSubtitle: e.target.value }))
          }
          placeholder="Seller CTA Supporting Copy"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <FloatingLabelInput
            name="sellerCtaPrimaryLabel"
            disabled={!isSuperAdmin}
            value={draft.sellerCtaPrimaryLabel}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                sellerCtaPrimaryLabel: e.target.value,
              }))
            }
            placeholder="Primary Button Label"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="sellerCtaPrimaryUrl"
            disabled={!isSuperAdmin}
            value={draft.sellerCtaPrimaryUrl}
            onChange={(e) =>
              setDraft((p) => ({ ...p, sellerCtaPrimaryUrl: e.target.value }))
            }
            placeholder="Primary Button URL"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="sellerCtaSecondaryLabel"
            disabled={!isSuperAdmin}
            value={draft.sellerCtaSecondaryLabel}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                sellerCtaSecondaryLabel: e.target.value,
              }))
            }
            placeholder="Secondary Button Label"
            margin="mb-0"
          />
          <FloatingLabelInput
            name="sellerCtaSecondaryUrl"
            disabled={!isSuperAdmin}
            value={draft.sellerCtaSecondaryUrl}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                sellerCtaSecondaryUrl: e.target.value,
              }))
            }
            placeholder="Secondary Button URL"
            margin="mb-0"
          />
        </div>
      </section>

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
                <span>Saving configuration...</span>
              </>
            ) : (
              <>
                <CheckCircle2Icon className="w-4 h-4" />
                <span>Save Hero &amp; Layout</span>
              </>
            )}
          </button>
        </div>
      )}
    </form>
  );
}
