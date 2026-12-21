"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  LockIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import type { StoreDraftQuota } from "@/src/lib/template-access-shared";

const MOTION_EASE = [0.23, 1, 0.32, 1] as const;

export interface Template {
  id: string;
  name: string;
  slug?: string;
  category: string;
  thumbnail: string;
  isPro?: boolean;
  isNew?: boolean;
  engineVersion?: 2;
}

type TierFilter = "all" | "free" | "pro";

interface TemplateCatalogSectionProps {
  templates: Template[];
  draftQuota: StoreDraftQuota;
  hasProAccess: boolean;
  isTemplateActive: (template: Template) => boolean;
  navigatingId: string | null;
  onSelectTemplate: (templateId: string) => void;
}

export default function TemplateCatalogSection({
  templates,
  draftQuota,
  hasProAccess,
  isTemplateActive,
  navigatingId,
  onSelectTemplate,
}: TemplateCatalogSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");

  const hasFreeAndPro = useMemo(() => {
    let hasFree = false;
    let hasPro = false;
    for (const template of templates) {
      if (template.isPro) hasPro = true;
      else hasFree = true;
      if (hasFree && hasPro) return true;
    }
    return false;
  }, [templates]);

  const effectiveTier: TierFilter = hasFreeAndPro ? tierFilter : "all";

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const template of templates) {
      counts.set(template.category, (counts.get(template.category) ?? 0) + 1);
    }

    return [
      { id: "all", label: "All", count: templates.length },
      ...Array.from(counts.entries()).map(([category, count]) => ({
        id: category,
        label: category,
        count,
      })),
    ];
  }, [templates]);

  const effectiveCategory = useMemo(
    () =>
      categories.some((c) => c.id === activeCategory) ? activeCategory : "all",
    [categories, activeCategory],
  );

  const trimmedQuery = query.trim();

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = trimmedQuery.toLowerCase();
    return templates.filter((template) => {
      if (effectiveCategory !== "all" && template.category !== effectiveCategory) {
        return false;
      }
      if (effectiveTier === "free" && template.isPro) return false;
      if (effectiveTier === "pro" && !template.isPro) return false;
      if (!normalizedQuery) return true;
      return (
        template.name.toLowerCase().includes(normalizedQuery) ||
        template.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [templates, effectiveCategory, effectiveTier, trimmedQuery]);

  const groupedTemplates = useMemo(() => {
    if (effectiveCategory !== "all" || effectiveTier !== "all" || trimmedQuery) {
      return [];
    }
    const groups = new Map<string, Template[]>();
    for (const template of filteredTemplates) {
      const existing = groups.get(template.category);
      if (existing) existing.push(template);
      else groups.set(template.category, [template]);
    }
    return Array.from(groups.entries()).map(([categoryName, items]) => ({
      id: categoryName,
      title: categoryName,
      templates: items,
    }));
  }, [filteredTemplates, effectiveCategory, effectiveTier, trimmedQuery]);

  const clearFilters = () => {
    setQuery("");
    setActiveCategory("all");
    setTierFilter("all");
  };

  const transitionSpec = prefersReducedMotion
    ? { duration: 0.12 }
    : { duration: 0.16, ease: MOTION_EASE };
  const motionInitial = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: 4 };
  const motionAnimate = prefersReducedMotion
    ? { opacity: 1 }
    : { opacity: 1, y: 0 };
  const motionExit = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, y: -2 };

  return (
    <section
      aria-label="Explore templates"
      className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="dash-section-title">Explore Templates</h2>
            <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] text-[11px] font-medium tabular-nums">
              {templates.length}
            </span>
          </div>
          <p className="dash-body-sm mt-0.5">
            {draftQuota.canCreateDraft
              ? "Select any design to install it as a private draft. Your live store stays unchanged until you publish."
              : draftQuota.effectivePlan === "FREE"
                ? "Browse available designs. Draft themes are available exclusively on paid plans."
                : "Browse available designs. Free up a draft slot or upgrade to install another template."}
          </p>
        </div>
      </div>

      {!draftQuota.canCreateDraft && (
        <div
          role="status"
          className={`mx-4 sm:mx-5 mb-3.5 px-3.5 py-2.5 rounded-[12px] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            draftQuota.isOverLimit
              ? "bg-[var(--dash-warning-soft)]"
              : "bg-[var(--dash-brand-soft)]"
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <LockIcon
              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                draftQuota.isOverLimit
                  ? "text-[var(--dash-warning)]"
                  : "text-[var(--dash-brand)]"
              }`}
            />
            <p className="text-[12px] text-[var(--dash-ink-secondary)] leading-relaxed">
              {draftQuota.effectivePlan === "FREE"
                ? "Draft themes are available exclusively on paid plans. Upgrade to Grow (up to 2 drafts) or Pro (up to 6 drafts) to install templates as drafts."
                : draftQuota.effectivePlan === "GROW"
                  ? `Draft limit reached (${draftQuota.draftCount} / ${draftQuota.maxDrafts}). Upgrade to Pro for up to 6 draft themes, or delete an unused draft.`
                  : `Draft limit reached (${draftQuota.draftCount} / ${draftQuota.maxDrafts}). Delete an unused draft to install a new template.`}
            </p>
          </div>

          {draftQuota.canUpgradeForMoreDrafts && (
            <Link
              href="/dashboard/subscription"
              className="dash-btn-primary shadow-none min-h-[40px] sm:min-h-0 sm:h-8 px-3.5 inline-flex items-center justify-center text-[12px] whitespace-nowrap shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150"
            >
              {draftQuota.effectivePlan === "GROW"
                ? "Upgrade to Pro"
                : "Upgrade plan"}
            </Link>
          )}
        </div>
      )}

      {/* Clean Responsive Toolbar */}
      <div className="px-4 sm:px-5 pb-3.5 border-b border-[var(--dash-border)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          {/* Pill Search */}
          <div className="relative flex-1 min-w-0 sm:max-w-sm">
            <div className="flex items-center h-11 sm:h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] focus-within:bg-[var(--dash-surface)] focus-within:border-[var(--dash-brand)] focus-within:ring-2 focus-within:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150">
              <SearchIcon className="w-4 h-4 ml-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates..."
                aria-label="Search templates"
                className="w-full h-full px-2.5 pr-10 bg-transparent text-base sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] absolute right-1 sm:right-1.5 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Tier Segmented Filter */}
          {hasFreeAndPro && (
            <div
              role="group"
              aria-label="Filter by price tier"
              className="p-1 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] inline-flex items-center self-start sm:self-auto shrink-0"
            >
              {(["all", "free", "pro"] as const).map((tier) => {
                const selected = effectiveTier === tier;
                const label =
                  tier === "all" ? "All" : tier === "free" ? "Free" : "Pro";
                return (
                  <button
                    key={tier}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTierFilter(tier)}
                    className={`min-h-[36px] sm:min-h-0 sm:h-8 px-3.5 rounded-full text-[12.5px] font-medium transition-[background-color,color,box-shadow] duration-150 cursor-pointer ${
                      selected
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] shadow-sm"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Category Pills Rail */}
        {categories.length > 2 && (
          <div
            role="tablist"
            aria-label="Template categories"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5"
          >
            {categories.map((category) => {
              const isSelected = effectiveCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(category.id)}
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-medium whitespace-nowrap snap-start transition-[background-color,color,border-color] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-1 ${
                    isSelected
                      ? "bg-[var(--dash-ink)] text-white"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)] hover:text-[var(--dash-ink)] hover:border-[var(--dash-border-strong)]"
                  }`}
                >
                  <span>{category.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isSelected
                        ? "text-white/75"
                        : "text-[var(--dash-ink-muted)]"
                    }`}
                  >
                    {category.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Gallery Grid */}
      <div className="p-3.5 sm:p-5">
        {templates.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-10 px-4">
            <img
              src="/illustrations/customization.svg"
              alt=""
              aria-hidden="true"
              width={641}
              height={621}
              className="w-28 sm:w-32 h-auto"
            />
            <h3 className="dash-section-title mt-4">
              No templates available yet
            </h3>
            <p className="dash-body-sm mt-1 max-w-sm">
              Storefront themes are being prepared for your catalog. Check back
              soon or return to store settings.
            </p>
            <Link
              href="/dashboard/store-settings"
              className="dash-btn-secondary h-10 sm:h-9 px-4 inline-flex items-center gap-1.5 mt-4"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>Back to store settings</span>
            </Link>
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-12 px-4">
            <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mb-3">
              <SearchIcon className="w-5 h-5" />
            </div>
            <h3 className="dash-section-title">No matching templates</h3>
            <p className="dash-body-sm mt-1 max-w-sm">
              Try adjusting your search or clearing the active filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="dash-btn-secondary h-10 sm:h-9 px-4 mt-4"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {groupedTemplates.length > 1 ? (
              <motion.div
                key="grouped-catalog"
                initial={motionInitial}
                animate={motionAnimate}
                exit={motionExit}
                transition={transitionSpec}
                className="space-y-7"
              >
                {groupedTemplates.map((group) => (
                  <div key={group.id} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14.5px] sm:text-[15px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)]">
                        {group.title}
                      </h3>
                      <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                        {group.templates.length}{" "}
                        {group.templates.length === 1
                          ? "template"
                          : "templates"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                      {group.templates.map((template) => (
                        <TemplateCard
                          key={template.id}
                          template={template}
                          draftQuota={draftQuota}
                          isActive={isTemplateActive(template)}
                          isLocked={Boolean(template.isPro && !hasProAccess)}
                          isNavigating={navigatingId === template.id}
                          isAnyNavigating={Boolean(navigatingId)}
                          onSelect={onSelectTemplate}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key={`filtered-${effectiveCategory}-${effectiveTier}-${trimmedQuery}`}
                initial={motionInitial}
                animate={motionAnimate}
                exit={motionExit}
                transition={transitionSpec}
                className="space-y-3.5"
              >
                {(trimmedQuery || effectiveTier !== "all") && (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium text-[var(--dash-ink-secondary)] truncate">
                      {trimmedQuery
                        ? `Results for “${trimmedQuery}”`
                        : effectiveTier === "free"
                          ? "Free templates"
                          : "Pro templates"}
                    </p>
                    <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                      {filteredTemplates.length}{" "}
                      {filteredTemplates.length === 1
                        ? "template"
                        : "templates"}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {filteredTemplates.map((template) => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      draftQuota={draftQuota}
                      isActive={isTemplateActive(template)}
                      isLocked={Boolean(template.isPro && !hasProAccess)}
                      isNavigating={navigatingId === template.id}
                      isAnyNavigating={Boolean(navigatingId)}
                      onSelect={onSelectTemplate}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}

interface TemplateCardProps {
  template: Template;
  draftQuota: StoreDraftQuota;
  isActive: boolean;
  isLocked: boolean;
  isNavigating: boolean;
  isAnyNavigating: boolean;
  onSelect: (templateId: string) => void;
}

function TemplateCard({
  template,
  draftQuota,
  isActive,
  isLocked,
  isNavigating,
  isAnyNavigating,
  onSelect,
}: TemplateCardProps) {
  const [imgError, setImgError] = useState(false);

  const isDraftBlocked = !draftQuota.canCreateDraft;
  const isHardDisabled = isDraftBlocked && !draftQuota.canUpgradeForMoreDrafts;
  const showLockStyle = isLocked || isDraftBlocked;

  const actionLabel = isNavigating
    ? "Installing…"
    : isHardDisabled
      ? "Draft limit reached"
      : isDraftBlocked
        ? draftQuota.effectivePlan === "FREE"
          ? "Upgrade to install"
          : "Upgrade for drafts"
        : isLocked
          ? "Unlock Pro"
          : isActive
            ? "Install copy"
            : "Add as draft";

  const mobileActionLabel = isNavigating
    ? "Adding…"
    : isHardDisabled
      ? "Limit reached"
      : isDraftBlocked
        ? "Upgrade"
        : isActive
          ? "Live"
          : "Select";

  return (
    <article className="group min-w-0">
      <button
        type="button"
        onClick={() => onSelect(template.id)}
        disabled={isAnyNavigating || isHardDisabled}
        aria-label={
          isHardDisabled
            ? `${template.name} unavailable because your draft theme limit is reached`
            : isDraftBlocked
              ? `Upgrade to install ${template.name} as a draft theme`
              : isLocked
                ? `View upgrade options for ${template.name} Pro template`
                : `Add ${template.name} template as draft`
        }
        className={`w-full h-full flex flex-col rounded-[18px] sm:rounded-[20px] p-1.5 sm:p-2 text-left transition-[background-color,opacity,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 ${
          isHardDisabled
            ? "bg-[var(--dash-surface-subtle)] opacity-65 cursor-not-allowed"
            : "bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)]/60 cursor-pointer active:scale-[0.98] motion-reduce:transform-none disabled:cursor-wait"
        }`}
      >
        {/* Concentric Inner Preview */}
        <span className="relative block aspect-[4/5] w-full rounded-[12px] sm:rounded-[14px] overflow-hidden bg-[var(--dash-surface-inset)] outline outline-1 outline-black/10">
          {template.thumbnail && !imgError ? (
            <img
              src={template.thumbnail}
              alt={`${template.name} storefront preview`}
              loading="lazy"
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover object-top transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transform-none ${
                isHardDisabled ? "" : "group-hover:scale-[1.03]"
              }`}
            />
          ) : (
            <span className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--dash-ink-muted)] px-3 text-center">
              <LayoutTemplateIcon className="w-6 h-6" strokeWidth={1.5} />
              <span className="text-[11.5px] font-medium">
                Preview unavailable
              </span>
            </span>
          )}

          {/* Minimal Corner Badges */}
          {isActive ? (
            <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/95 text-[var(--dash-ink)] text-[10.5px] font-semibold leading-none shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--dash-success)]" />
              <span>Live</span>
            </span>
          ) : template.isNew ? (
            <span className="pointer-events-none absolute top-2 left-2 inline-flex items-center px-2 py-1 rounded-full bg-white/95 text-[var(--dash-ink)] text-[10.5px] font-semibold leading-none shadow-sm">
              New
            </span>
          ) : null}

          {template.isPro && (
            <span className="pointer-events-none absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--dash-ink)]/90 text-white text-[10.5px] font-semibold leading-none shadow-sm">
              {isLocked && <LockIcon className="w-2.5 h-2.5" />}
              <span>Pro</span>
            </span>
          )}

          {/* Desktop-Only Hover CTA Pill (clean mobile thumbnails) */}
          <span
            className={`hidden sm:flex pointer-events-none absolute inset-x-2.5 bottom-2.5 items-center justify-center transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              isNavigating
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0"
            }`}
          >
            <span
              className={`w-full h-9 px-3 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shadow-md ${
                showLockStyle
                  ? "bg-[var(--dash-ink)] text-white"
                  : "bg-[var(--dash-brand)] text-white"
              }`}
            >
              {isNavigating ? (
                <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
              ) : showLockStyle ? (
                <LockIcon className="w-3 h-3" />
              ) : null}
              <span>{actionLabel}</span>
            </span>
          </span>
        </span>

        {/* Footer Meta */}
        <span className="block px-1 pt-2.5 pb-1 min-w-0">
          <span className="flex items-center justify-between gap-2">
            <span
              className={`text-[13px] sm:text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)] truncate transition-colors duration-150 ${
                isHardDisabled ? "" : "group-hover:text-[var(--dash-brand)]"
              }`}
            >
              {template.name}
            </span>
            <span
              className={`text-[11px] shrink-0 ${
                template.isPro
                  ? "text-[var(--dash-ink)] font-medium"
                  : "text-[var(--dash-ink-tertiary)]"
              }`}
            >
              {template.isPro ? "Pro" : "Free"}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 mt-0.5">
            <span className="text-[11.5px] sm:text-[12px] text-[var(--dash-ink-tertiary)] truncate">
              {template.category}
            </span>
            <span
              className={`sm:hidden text-[11px] font-medium shrink-0 inline-flex items-center gap-1 ${
                isHardDisabled
                  ? "text-[var(--dash-ink-tertiary)]"
                  : isDraftBlocked
                    ? "text-[var(--dash-ink)]"
                    : "text-[var(--dash-brand)]"
              }`}
            >
              {isDraftBlocked && !isNavigating && (
                <LockIcon className="w-2.5 h-2.5" />
              )}
              <span>{mobileActionLabel}</span>
            </span>
          </span>
        </span>
      </button>
    </article>
  );
}
