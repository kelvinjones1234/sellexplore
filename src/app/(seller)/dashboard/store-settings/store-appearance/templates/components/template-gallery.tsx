"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeftIcon,
  LayoutTemplateIcon,
  LockIcon,
  PaletteIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import PageLoader from "@/src/components/page-loader";
import FloatingLabelInput from "@/src/components/floating-label-input";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import { CatalogErrorState } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";

const MOTION_EASE = [0.23, 1, 0.32, 1] as const;

export interface Template {
  id: string;
  name: string;
  slug?: string;
  category: string;
  thumbnail: string;
  isPro?: boolean;
  isNew?: boolean;
}

interface Props {
  initialTemplates: Template[];
  initialError?: string | null;
  activeTemplateKey?: string | null;
  storeHasProAccess?: boolean;
}

export default function TemplateGallery({
  initialTemplates,
  initialError = null,
  activeTemplateKey = null,
  storeHasProAccess = true,
}: Props) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [navigatingId, setNavigatingId] = useState<string | null>(null);

  const isTemplateActive = useCallback(
    (template: Template) =>
      Boolean(
        activeTemplateKey &&
        (template.slug === activeTemplateKey ||
          template.id === activeTemplateKey),
      ),
    [activeTemplateKey],
  );

  const activeTemplate = useMemo(
    () => templates.find((t) => isTemplateActive(t)) ?? null,
    [templates, isTemplateActive],
  );

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const template of templates) {
      counts.set(template.category, (counts.get(template.category) ?? 0) + 1);
    }

    return [
      { id: "all", label: "All templates", count: templates.length },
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
      const matchesCategory =
        effectiveCategory === "all" || template.category === effectiveCategory;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;
      return (
        template.name.toLowerCase().includes(normalizedQuery) ||
        template.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [templates, effectiveCategory, trimmedQuery]);

  const groupedTemplates = useMemo(() => {
    if (effectiveCategory !== "all" || trimmedQuery) return [];
    const groups = new Map<string, Template[]>();
    for (const template of filteredTemplates) {
      const existing = groups.get(template.category);
      if (existing) {
        existing.push(template);
      } else {
        groups.set(template.category, [template]);
      }
    }
    return Array.from(groups.entries()).map(([categoryName, items]) => ({
      id: categoryName,
      title: categoryName,
      templates: items,
    }));
  }, [filteredTemplates, effectiveCategory, trimmedQuery]);

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      const result = await getActiveTemplatesAction();
      if (result.success) {
        setTemplates(result.data);
        setLoadError(null);
      } else {
        setLoadError(result.error || "Failed to load templates.");
      }
    } catch {
      setLoadError("Failed to load templates.");
    } finally {
      setRetrying(false);
    }
  };

  const handleSelectTemplate = (templateId: string) => {
    if (navigatingId) return;
    const target = templates.find((t) => t.id === templateId);
    if (target?.isPro && !storeHasProAccess) {
      setNavigatingId(templateId);
      router.push("/dashboard/subscription");
      return;
    }
    setNavigatingId(templateId);
    router.push(`/dashboard/template/${templateId}`);
  };

  if (retrying) {
    return <PageLoader message="Loading templates..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
        <div className="dash-card shadow-none overflow-hidden">
          <CatalogErrorState
            title="Could not load templates"
            message={loadError}
            onRetry={handleRetry}
          />
        </div>
      </div>
    );
  }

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

  const activeFilterLabel =
    effectiveCategory === "all" ? null : effectiveCategory;

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 md:space-y-5">
      <DashboardPageHeader
        title="Templates"
        subtitle="Pick a theme for your storefront."
        backHref="/dashboard/store-settings"
        backLabel="Back to store settings"
        actions={
          activeTemplate ? (
            <button
              type="button"
              onClick={() => handleSelectTemplate(activeTemplate.id)}
              disabled={Boolean(navigatingId)}
              className="dash-btn-primary shadow-none h-9 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap disabled:opacity-60"
            >
              <PaletteIcon className="w-4 h-4" strokeWidth={1.6} />
              <span>Customize</span>
            </button>
          ) : undefined
        }
      />

      {/* Catalog Workbench Card */}
      <section className="dash-card shadow-none overflow-hidden">
        {/* Category Tabs & Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-3 sm:px-4 md:px-5 pt-2 pb-3 md:py-0 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div
            role="tablist"
            aria-label="Template categories"
            className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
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
                  className={`relative inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    isSelected
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{category.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                      isSelected
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                    }`}
                  >
                    {category.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64 lg:w-72 md:py-2 shrink-0">
            <FloatingLabelInput
              type="search"
              name="template-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search templates..."
              aria-label="Search templates"
              icon={<SearchIcon strokeWidth={1.6} />}
              className="pr-8 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
              >
                <XIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Gallery Body */}
        <div className="p-3 sm:p-4 md:p-5">
          {templates.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10 px-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/illustrations/customization.svg"
                alt=""
                aria-hidden="true"
                width={641}
                height={621}
                className="w-28 sm:w-32 h-auto"
              />
              <h2 className="dash-section-title mt-4">
                No templates available yet
              </h2>
              <p className="dash-body-sm mt-1 max-w-sm">
                Storefront themes are being prepared for your catalog. Check
                back soon or return to store settings.
              </p>
              <Link
                href="/dashboard/store-settings"
                className="dash-btn-secondary shadow-none h-9 px-4 inline-flex items-center gap-1.5 mt-4"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Back to store settings</span>
              </Link>
            </div>
          ) : filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mb-3">
                <SearchIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <h2 className="dash-section-title">No matching templates</h2>
              <p className="dash-body-sm mt-1 max-w-sm">
                {trimmedQuery && activeFilterLabel
                  ? `No templates in "${activeFilterLabel}" match "${trimmedQuery}".`
                  : trimmedQuery
                    ? `No templates match "${trimmedQuery}".`
                    : `No templates are currently available in "${activeFilterLabel}".`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveCategory("all");
                }}
                className="dash-btn-secondary shadow-none h-9 px-4 mt-4"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {trimmedQuery ? (
                <motion.div
                  key={`search-${effectiveCategory}-${trimmedQuery}`}
                  initial={motionInitial}
                  animate={motionAnimate}
                  exit={motionExit}
                  transition={transitionSpec}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="dash-section-title truncate">
                      Results for &ldquo;{trimmedQuery}&rdquo;
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] shrink-0">
                      {filteredTemplates.length}{" "}
                      {filteredTemplates.length === 1
                        ? "template"
                        : "templates"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                    {filteredTemplates.map((template) => (
                      <TemplateCard
                        key={template.id}
                        template={template}
                        isActive={isTemplateActive(template)}
                        isLocked={Boolean(template.isPro && !storeHasProAccess)}
                        isNavigating={navigatingId === template.id}
                        isAnyNavigating={Boolean(navigatingId)}
                        onSelect={handleSelectTemplate}
                      />
                    ))}
                  </div>
                </motion.div>
              ) : groupedTemplates.length > 1 ? (
                <motion.div
                  key="grouped-all"
                  initial={motionInitial}
                  animate={motionAnimate}
                  exit={motionExit}
                  transition={transitionSpec}
                  className="space-y-7"
                >
                  {groupedTemplates.map((group) => (
                    <section key={group.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="dash-section-title">{group.title}</h2>
                        <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] shrink-0">
                          {group.templates.length}{" "}
                          {group.templates.length === 1
                            ? "template"
                            : "templates"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                        {group.templates.map((template) => (
                          <TemplateCard
                            key={template.id}
                            template={template}
                            isActive={isTemplateActive(template)}
                            isLocked={Boolean(template.isPro && !storeHasProAccess)}
                            isNavigating={navigatingId === template.id}
                            isAnyNavigating={Boolean(navigatingId)}
                            onSelect={handleSelectTemplate}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </motion.div>
              ) : (
                <motion.div
                  key={`grid-${effectiveCategory}`}
                  initial={motionInitial}
                  animate={motionAnimate}
                  exit={motionExit}
                  transition={transitionSpec}
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
                >
                  {filteredTemplates.map((template) => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      isActive={isTemplateActive(template)}
                      isLocked={Boolean(template.isPro && !storeHasProAccess)}
                      isNavigating={navigatingId === template.id}
                      isAnyNavigating={Boolean(navigatingId)}
                      onSelect={handleSelectTemplate}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </section>
    </div>
  );
}

interface TemplateCardProps {
  template: Template;
  isActive: boolean;
  isLocked: boolean;
  isNavigating: boolean;
  isAnyNavigating: boolean;
  onSelect: (templateId: string) => void;
}

function TemplateCard({
  template,
  isActive,
  isLocked,
  isNavigating,
  isAnyNavigating,
  onSelect,
}: TemplateCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <article className="group min-w-0">
      <button
        type="button"
        onClick={() => onSelect(template.id)}
        disabled={isAnyNavigating}
        aria-label={
          isLocked
            ? `Upgrade to unlock ${template.name} Pro template`
            : `${isActive ? "Customize" : "Use"} ${template.name} template`
        }
        className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 rounded-[12px] active:scale-[0.98] transition-transform duration-150 motion-reduce:transform-none disabled:cursor-wait"
      >
        {/* Thumbnail */}
        <span
          className={`relative block aspect-[4/5] w-full rounded-[12px] overflow-hidden bg-[var(--dash-surface-subtle)] border transition-[border-color,box-shadow] duration-200 ${
            isActive
              ? "border-[var(--dash-brand)]"
              : "border-[var(--dash-border)] group-hover:border-[var(--dash-brand)]/40 group-hover:shadow-md"
          }`}
        >
          {template.thumbnail && !imgError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={template.thumbnail}
              alt={`${template.name} storefront preview`}
              loading="lazy"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04] motion-reduce:transform-none"
            />
          ) : (
            <span className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--dash-ink-muted)] px-3 text-center">
              <LayoutTemplateIcon className="w-7 h-7" strokeWidth={1.5} />
              <span className="text-[12px] font-medium">
                Preview unavailable
              </span>
            </span>
          )}

          {/* Solid Status & Tier Tags */}
          {(isActive || template.isNew || template.isPro) && (
            <span className="pointer-events-none absolute top-2 left-2 flex flex-wrap items-center gap-1">
              {isActive && (
                <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-success)] text-white text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                  Active
                </span>
              )}
              {template.isNew && (
                <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-brand)] text-[var(--dash-on-brand)] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                  New
                </span>
              )}
              {template.isPro && (
                <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-ink)] text-[var(--dash-surface)] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight inline-flex items-center gap-1">
                  {isLocked && <LockIcon className="w-2.5 h-2.5" />}
                  <span>Pro</span>
                </span>
              )}
            </span>
          )}

          {/* Scrim */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 via-black/20 to-transparent transition-opacity duration-200 ${
              isNavigating
                ? "opacity-100"
                : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
            }`}
          />

          {/* Overlay Action CTA */}
          <span
            className={`absolute inset-x-0 bottom-0 p-2 transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              isNavigating
                ? "translate-y-0 opacity-100"
                : "translate-y-0 opacity-100 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100"
            }`}
          >
            <span
              className={`w-full h-8 px-2.5 rounded-full text-[11.5px] sm:text-[12px] font-medium inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors duration-150 ${
                isLocked
                  ? "bg-[var(--dash-ink)] text-white"
                  : "bg-[var(--dash-brand)] group-hover:bg-[var(--dash-brand-hover)] text-[var(--dash-on-brand)]"
              }`}
            >
              {isNavigating ? (
                <span>Opening...</span>
              ) : isLocked ? (
                <>
                  <LockIcon className="w-3 h-3" />
                  <span>Upgrade to Pro</span>
                </>
              ) : (
                <span>{isActive ? "Customize" : "Use template"}</span>
              )}
            </span>
          </span>
        </span>

        {/* Meta */}
        <span className="block mt-2 px-0.5 min-w-0">
          <span className="block text-[13px] sm:text-[13.5px] font-medium tracking-[-0.015em] text-[var(--dash-ink)] group-hover:text-[var(--dash-brand)] leading-snug truncate transition-colors duration-150">
            {template.name}
          </span>
          <span className="block text-[11.5px] sm:text-[12px] font-normal text-[var(--dash-ink-tertiary)] truncate mt-0.5">
            {template.category}
          </span>
        </span>
      </button>
    </article>
  );
}
