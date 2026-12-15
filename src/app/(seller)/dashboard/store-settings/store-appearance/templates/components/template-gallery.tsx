"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CopyIcon,
  EditIcon,
  EyeIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  LockIcon,
  PaletteIcon,
  RefreshCwIcon,
  RocketIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import PageLoader from "@/src/components/page-loader";
import FloatingLabelInput from "@/src/components/floating-label-input";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import {
  deleteDraftThemeAction,
  duplicateThemeAction,
  installThemeAction,
  listStoreThemesAction,
  listThemeVersionsAction,
  publishThemeAction,
  renameThemeAction,
  rollbackThemeVersionAction,
  type StoreThemeSummaryDTO,
  type StoreThemeVersionDTO,
} from "@/src/actions/theme-library.actions";
import { useToast } from "@/src/context/toast-context";
import { getStoreUrl } from "@/src/lib/site";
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
  engineVersion?: 1 | 2;
}

interface Props {
  initialTemplates: Template[];
  initialError?: string | null;
  activeTemplateKey?: string | null;
  storeHasProAccess?: boolean;
  initialPublishedTheme?: StoreThemeSummaryDTO | null;
  initialPublishedThemeRequiresUpgrade?: boolean;
  initialDraftThemes?: StoreThemeSummaryDTO[];
  storeSlug?: string;
}

type UpgradeModalTarget = {
  name: string;
  templateId?: string;
  slug?: string;
  isOS2?: boolean;
  mode: "catalog" | "publish";
} | null;

function getThemeEditorHref(theme: StoreThemeSummaryDTO): string {
  return theme.engineVersion === 2
    ? `/dashboard/themes/${encodeURIComponent(theme.id)}`
    : `/dashboard/template/${encodeURIComponent(theme.templateSlug)}`;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export default function TemplateGallery({
  initialTemplates,
  initialError = null,
  activeTemplateKey = null,
  storeHasProAccess = true,
  initialPublishedTheme = null,
  initialPublishedThemeRequiresUpgrade = false,
  initialDraftThemes = [],
  storeSlug = "",
}: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [publishedTheme, setPublishedTheme] =
    useState<StoreThemeSummaryDTO | null>(initialPublishedTheme);
  const [publishedThemeRequiresUpgrade, setPublishedThemeRequiresUpgrade] =
    useState(initialPublishedThemeRequiresUpgrade);
  const [draftThemes, setDraftThemes] =
    useState<StoreThemeSummaryDTO[]>(initialDraftThemes);
  const [hasProAccess, setHasProAccess] = useState(storeHasProAccess);
  const [resolvedStoreSlug, setResolvedStoreSlug] = useState(storeSlug);

  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [navigatingId, setNavigatingId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<StoreThemeSummaryDTO | null>(
    null,
  );
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StoreThemeSummaryDTO | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const [versionsTarget, setVersionsTarget] =
    useState<StoreThemeSummaryDTO | null>(null);
  const [versionsList, setVersionsList] = useState<StoreThemeVersionDTO[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(
    null,
  );

  const [upgradeTarget, setUpgradeTarget] = useState<UpgradeModalTarget>(null);
  const [publishTarget, setPublishTarget] =
    useState<StoreThemeSummaryDTO | null>(null);
  const [installTarget, setInstallTarget] = useState<Template | null>(null);

  const currentLiveSlug =
    publishedTheme?.templateSlug ?? activeTemplateKey ?? null;
  const showExpiredProBanner = Boolean(
    publishedThemeRequiresUpgrade || (publishedTheme?.isPro && !hasProAccess),
  );

  const refreshLibrary = useCallback(async () => {
    const res = await listStoreThemesAction();
    if (res.success) {
      setPublishedTheme(res.data.publishedTheme);
      setPublishedThemeRequiresUpgrade(
        Boolean(res.data.publishedThemeRequiresUpgrade),
      );
      setDraftThemes(res.data.draftThemes);
      setHasProAccess(res.data.hasProAccess);
      if (res.data.storeSlug) {
        setResolvedStoreSlug(res.data.storeSlug);
      }
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (upgradeTarget && !navigatingId) setUpgradeTarget(null);
      else if (renameTarget && !renaming) setRenameTarget(null);
      else if (deleteTarget && !deleting) setDeleteTarget(null);
      else if (versionsTarget && !restoringVersionId) setVersionsTarget(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    upgradeTarget,
    navigatingId,
    renameTarget,
    renaming,
    deleteTarget,
    deleting,
    versionsTarget,
    restoringVersionId,
  ]);

  const isTemplateActive = useCallback(
    (template: Template) =>
      Boolean(
        currentLiveSlug &&
        (template.slug === currentLiveSlug || template.id === currentLiveSlug),
      ),
    [currentLiveSlug],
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
      const [result] = await Promise.all([
        getActiveTemplatesAction(),
        refreshLibrary(),
      ]);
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

  const proceedInstallOrOpenTemplate = async (target: Template) => {
    if (navigatingId || busyActionId) return;
    const targetSlug = target.slug || target.id;
    const isOS2 = target.engineVersion === 2;

    if (!isOS2) {
      setNavigatingId(target.id);
      setInstallTarget(null);
      setUpgradeTarget(null);
      router.push(`/dashboard/template/${encodeURIComponent(target.id)}`);
      return;
    }

    setNavigatingId(target.id);
    try {
      const res = await installThemeAction(targetSlug);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setInstallTarget(null);
          setUpgradeTarget({
            name: target.name,
            templateId: target.id,
            slug: targetSlug,
            isOS2,
            mode: "catalog",
          });
          setNavigatingId(null);
          return;
        }
        showToast("Could not add theme", res.message, "error");
        setNavigatingId(null);
        return;
      }
      setInstallTarget(null);
      setUpgradeTarget(null);
      showToast(
        "Theme added to library",
        `"${target.name}" installed as a draft with your brand colors, logo, and products intact.`,
        "success",
      );
      await refreshLibrary();
      router.push(`/dashboard/themes/${encodeURIComponent(res.data.id)}`);
    } catch {
      showToast("Could not add theme", "Please try again.", "error");
      setNavigatingId(null);
    }
  };

  const handleSelectCatalogTemplate = async (templateId: string) => {
    if (navigatingId || busyActionId) return;
    const target = templates.find((t) => t.id === templateId);
    if (!target) return;

    const targetSlug = target.slug || target.id;
    const isOS2 = target.engineVersion === 2;

    if (target.isPro && !hasProAccess) {
      setUpgradeTarget({
        name: target.name,
        templateId: target.id,
        slug: targetSlug,
        isOS2,
        mode: "catalog",
      });
      return;
    }

    setInstallTarget(target);
  };

  const handleDuplicate = async (theme: StoreThemeSummaryDTO) => {
    if (busyActionId) return;
    setBusyActionId(`dup:${theme.id}`);
    try {
      const res = await duplicateThemeAction(theme.id);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeTarget({
            name: theme.name,
            mode: "publish",
          });
          return;
        }
        showToast("Duplicate failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      showToast(
        "Theme duplicated",
        `"${res.data.name}" saved to your Theme Library.`,
        "success",
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handlePublishDraft = (theme: StoreThemeSummaryDTO) => {
    if (busyActionId) return;
    if (theme.isPro && !hasProAccess) {
      setUpgradeTarget({
        name: theme.name,
        mode: "publish",
      });
      return;
    }
    setPublishTarget(theme);
  };

  const handleConfirmPublishDraft = async () => {
    if (!publishTarget || busyActionId) return;
    const target = publishTarget;
    setBusyActionId(`pub:${target.id}`);
    try {
      const res = await publishThemeAction(target.id);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setPublishTarget(null);
          setUpgradeTarget({
            name: target.name,
            mode: "publish",
          });
          return;
        }
        showToast("Publish failed", res.message, "error");
        return;
      }
      setPublishTarget(null);
      await refreshLibrary();
      showToast(
        "Theme switched live",
        `"${target.name}" is now live with your brand colors, logo, and products intact.`,
        "success",
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSubmitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || renaming) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;

    setRenaming(true);
    try {
      const res = await renameThemeAction(renameTarget.id, trimmed);
      if (!res.success) {
        showToast("Rename failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      setRenameTarget(null);
      showToast("Theme renamed", `Updated name to "${res.name}".`, "success");
    } finally {
      setRenaming(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await deleteDraftThemeAction(deleteTarget.id);
      if (!res.success) {
        showToast("Delete failed", res.message, "error");
        return;
      }
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      await refreshLibrary();
      showToast(
        "Draft removed",
        `"${deletedName}" was deleted from your library.`,
        "success",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenVersions = async (theme: StoreThemeSummaryDTO) => {
    setVersionsTarget(theme);
    setVersionsList([]);
    setLoadingVersions(true);
    try {
      const res = await listThemeVersionsAction(theme.id);
      if (res.success) {
        setVersionsList(res.versions);
      } else {
        showToast("Could not load versions", res.message, "error");
      }
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!versionsTarget || restoringVersionId) return;
    setRestoringVersionId(versionId);
    try {
      const res = await rollbackThemeVersionAction(versionsTarget.id, versionId);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setVersionsTarget(null);
          setUpgradeTarget({
            name: versionsTarget.name,
            mode: "publish",
          });
          return;
        }
        showToast("Restore failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      setVersionsTarget(null);
      showToast(
        "Theme restored",
        "Restored the selected published snapshot.",
        "success",
      );
    } finally {
      setRestoringVersionId(null);
    }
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
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-5 md:space-y-6 overflow-x-clip">
      <DashboardPageHeader
        title="Themes & Templates"
        subtitle="Manage your live storefront theme, preview brand-inherited drafts, or switch to a new layout."
        backHref="/dashboard/store-settings"
        backLabel="Back to store settings"
        actions={
          publishedTheme ? (
            <Link
              href={getThemeEditorHref(publishedTheme)}
              className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <PaletteIcon className="w-4 h-4" strokeWidth={1.6} />
              <span>Customize live theme</span>
            </Link>
          ) : undefined
        }
      />

      {showExpiredProBanner && (
        <section
          role="status"
          aria-label="Pro plan inactive notice"
          className="dash-card shadow-none border-l-4 border-l-[var(--dash-brand)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[var(--dash-brand)] text-white inline-flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-[14px] font-semibold text-[var(--dash-ink)]">
                Pro theme paused — Default Template is live
              </h2>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
                Your Grow or Pro plan is inactive, so live visitors see Default Template while your brand colors, logo, products, and saved Pro sections stay intact. Upgrade to restore{" "}
                <strong className="font-medium text-[var(--dash-ink)]">
                  {publishedTheme?.name ?? "your Pro theme"}
                </strong>{" "}
                or publish a Free theme below.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center justify-center shrink-0 whitespace-nowrap"
          >
            Upgrade plan
          </Link>
        </section>
      )}

      {/* 1. Current Live Theme Hero Card */}
      {publishedTheme && (
        <section
          aria-label="Current live theme"
          className="dash-card shadow-none overflow-hidden p-4 sm:p-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4 sm:gap-5 items-center">
            <div className="aspect-[16/10] w-full rounded-[10px] overflow-hidden bg-[var(--dash-surface-subtle)] outline outline-1 outline-black/10">
              {publishedTheme.thumbnail ? (
                <img
                  src={publishedTheme.thumbnail}
                  alt={`${publishedTheme.name} live theme preview`}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[var(--dash-ink-muted)]">
                  <LayoutTemplateIcon className="w-6 h-6" strokeWidth={1.5} />
                  <span className="text-[11px] font-medium">Active theme</span>
                </div>
              )}
            </div>

            <div className="min-w-0 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight ${
                      showExpiredProBanner
                        ? "bg-[var(--dash-ink)] text-white"
                        : "bg-[var(--dash-success)] text-white"
                    }`}
                  >
                    {showExpiredProBanner ? "Fallback Active" : "Active"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight ${
                      publishedTheme.engineVersion === 2
                        ? "bg-[var(--dash-brand)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    {publishedTheme.engineVersion === 2 ? "OS 2.0" : "Classic"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight inline-flex items-center gap-1 ${
                      publishedTheme.isPro
                        ? "bg-[var(--dash-ink)] text-white"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border border-[var(--dash-border)]"
                    }`}
                  >
                    {publishedTheme.isPro && !hasProAccess && (
                      <LockIcon className="w-2.5 h-2.5" />
                    )}
                    <span>{publishedTheme.isPro ? "Pro" : "Free"}</span>
                  </span>
                </div>

                <div>
                  <h2 className="text-[17px] sm:text-[19px] font-semibold tracking-[-0.025em] text-[var(--dash-ink)] truncate">
                    {publishedTheme.name}
                  </h2>
                  <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-0.5 tabular-nums">
                    {publishedTheme.templateName}
                    {publishedTheme.publishedAt
                      ? ` · Published ${formatShortDate(publishedTheme.publishedAt)}`
                      : ""}
                    {` · ${publishedTheme.pagesCount} ${publishedTheme.pagesCount === 1 ? "page" : "pages"}`}
                  </p>
                  <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-1 inline-flex items-center gap-1">
                    <ShieldCheckIcon className="w-3.5 h-3.5 text-[var(--dash-success)] shrink-0" />
                    <span>Brand colors, logo &amp; products stay intact across theme switches.</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                <Link
                  href={getThemeEditorHref(publishedTheme)}
                  className="dash-btn-primary shadow-none col-span-2 sm:col-span-1 h-11 sm:h-9 px-4 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150"
                >
                  <PaletteIcon className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>Customize</span>
                </Link>

                {resolvedStoreSlug && (
                  <Link
                    href={getStoreUrl(resolvedStoreSlug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150"
                  >
                    <span>View store</span>
                  </Link>
                )}

                <button
                  type="button"
                  disabled={Boolean(busyActionId)}
                  onClick={() => handleDuplicate(publishedTheme)}
                  className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150 disabled:opacity-50"
                >
                  {busyActionId === `dup:${publishedTheme.id}` ? (
                    <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CopyIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                  )}
                  <span>Duplicate</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyActionId)}
                  onClick={() => {
                    setRenameTarget(publishedTheme);
                    setRenameValue(publishedTheme.name);
                  }}
                  className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150 disabled:opacity-50"
                >
                  <EditIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                  <span>Rename</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyActionId)}
                  onClick={() => handleOpenVersions(publishedTheme)}
                  className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] tabular-nums active:scale-[0.96] transition-transform duration-150 disabled:opacity-50"
                >
                  <RefreshCwIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                  <span>
                    Versions ({publishedTheme.versionsCount})
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. Theme Library (Drafts) */}
      <section
        aria-label="Theme library drafts"
        className="dash-card shadow-none overflow-hidden"
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div>
            <h2 className="dash-section-title">Theme Library</h2>
            <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-0.5">
              Preview and customize drafts using your store&apos;s live products, brand colors, and logo before switching.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] text-[11.5px] font-medium tabular-nums shrink-0">
            {draftThemes.length} / 10 drafts
          </span>
        </div>

        {draftThemes.length === 0 ? (
          <div className="px-4 sm:px-5 py-7 text-center space-y-1">
            <p className="text-[13.5px] font-medium text-[var(--dash-ink)]">
              No draft themes saved yet
            </p>
            <p className="dash-body-sm text-[var(--dash-ink-tertiary)] max-w-md mx-auto">
              Duplicate your live theme or select any theme below to customize and preview changes safely before publishing.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {draftThemes.map((draft) => {
              const isPublishing = busyActionId === `pub:${draft.id}`;
              const isDuplicating = busyActionId === `dup:${draft.id}`;
              const publishLocked = Boolean(draft.isPro && !hasProAccess);

              return (
                <div
                  key={draft.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-20 aspect-[16/10] rounded-[8px] overflow-hidden bg-[var(--dash-surface-subtle)] outline outline-1 outline-black/10 shrink-0">
                      {draft.thumbnail ? (
                        <img
                          src={draft.thumbnail}
                          alt={draft.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--dash-ink-muted)]">
                          <LayoutTemplateIcon className="w-4 h-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[14px] font-semibold text-[var(--dash-ink)] truncate max-w-[240px]">
                          {draft.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-ink)] text-white text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                          Draft
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight ${
                            draft.engineVersion === 2
                              ? "bg-[var(--dash-brand)] text-white"
                              : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                          }`}
                        >
                          {draft.engineVersion === 2 ? "OS 2.0" : "Classic"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight inline-flex items-center gap-1 ${
                            draft.isPro
                              ? "bg-[var(--dash-ink)] text-white"
                              : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border border-[var(--dash-border)]"
                          }`}
                        >
                          {publishLocked && <LockIcon className="w-2.5 h-2.5" />}
                          <span>{draft.isPro ? "Pro" : "Free"}</span>
                        </span>
                      </div>

                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
                        {draft.templateName} · Updated{" "}
                        {formatShortDate(draft.updatedAt)} · {draft.pagesCount}{" "}
                        {draft.pagesCount === 1 ? "page" : "pages"}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:shrink-0">
                    <Link
                      href={getThemeEditorHref(draft)}
                      className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150"
                    >
                      <PaletteIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                      <span>Customize</span>
                    </Link>

                    <button
                      type="button"
                      disabled={Boolean(busyActionId)}
                      onClick={() => handlePublishDraft(draft)}
                      className={`h-11 sm:h-9 px-3.5 rounded-full text-[13px] sm:text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-50 ${
                        publishLocked
                          ? "bg-[var(--dash-ink)] text-white hover:opacity-90"
                          : "bg-[var(--dash-brand)] text-white hover:bg-[var(--dash-brand-hover)]"
                      }`}
                    >
                      {isPublishing ? (
                        <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                      ) : publishLocked ? (
                        <LockIcon className="w-3.5 h-3.5" />
                      ) : null}
                      <span>
                        {isPublishing
                          ? "Publishing…"
                          : publishLocked
                            ? "Upgrade to Publish"
                            : "Publish"}
                      </span>
                    </button>

                    {/* Secondary row on mobile; inline on desktop */}
                    <div className="col-span-2 flex items-center justify-end gap-2 sm:contents">
                      {resolvedStoreSlug && (
                        <Link
                          href={`/${encodeURIComponent(resolvedStoreSlug)}?previewThemeId=${encodeURIComponent(draft.id)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dash-btn-secondary shadow-none h-11 sm:h-9 px-3 flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] active:scale-[0.96] transition-transform duration-150"
                        >
                          <EyeIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                          <span>Preview</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        disabled={Boolean(busyActionId)}
                        onClick={() => handleDuplicate(draft)}
                        aria-label={`Duplicate ${draft.name}`}
                        title="Duplicate draft"
                        className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-40"
                      >
                        {isDuplicating ? (
                          <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CopyIcon className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(busyActionId)}
                        onClick={() => {
                          setRenameTarget(draft);
                          setRenameValue(draft.name);
                        }}
                        aria-label={`Rename ${draft.name}`}
                        title="Rename draft"
                        className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer disabled:opacity-40"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(busyActionId)}
                        onClick={() => setDeleteTarget(draft)}
                        aria-label={`Delete ${draft.name}`}
                        title="Delete draft"
                        className="w-11 h-11 sm:w-9 sm:h-9 shrink-0 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger-soft)] hover:text-[var(--dash-danger)] hover:border-[var(--dash-danger-border)] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Theme Store Catalog Workbench */}
      <section
        aria-label="Theme store catalog"
        className="dash-card shadow-none overflow-hidden"
      >
        <div className="px-3 sm:px-4 md:px-5 pt-3.5 pb-1 flex items-center justify-between gap-3">
          <div>
            <h2 className="dash-section-title">Theme Store</h2>
            <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-0.5">
              Every template inherits your brand colors, logo, navigation, and live products — only the section layout changes.
            </p>
          </div>
        </div>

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
                  className={`relative min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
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
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 transition-colors"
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
                    <h3 className="dash-section-title truncate">
                      Results for &ldquo;{trimmedQuery}&rdquo;
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] shrink-0">
                      {filteredTemplates.length}{" "}
                      {filteredTemplates.length === 1
                        ? "template"
                        : "templates"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                    {filteredTemplates.map((template) => (
                      <TemplateCard
                        key={template.id}
                        template={template}
                        isActive={isTemplateActive(template)}
                        isLocked={Boolean(template.isPro && !hasProAccess)}
                        isNavigating={navigatingId === template.id}
                        isAnyNavigating={Boolean(navigatingId)}
                        onSelect={handleSelectCatalogTemplate}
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
                        <h3 className="dash-section-title">{group.title}</h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium tabular-nums bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] shrink-0">
                          {group.templates.length}{" "}
                          {group.templates.length === 1
                            ? "template"
                            : "templates"}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4">
                        {group.templates.map((template) => (
                          <TemplateCard
                            key={template.id}
                            template={template}
                            isActive={isTemplateActive(template)}
                            isLocked={Boolean(template.isPro && !hasProAccess)}
                            isNavigating={navigatingId === template.id}
                            isAnyNavigating={Boolean(navigatingId)}
                            onSelect={handleSelectCatalogTemplate}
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
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4"
                >
                  {filteredTemplates.map((template) => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      isActive={isTemplateActive(template)}
                      isLocked={Boolean(template.isPro && !hasProAccess)}
                      isNavigating={navigatingId === template.id}
                      isAnyNavigating={Boolean(navigatingId)}
                      onSelect={handleSelectCatalogTemplate}
                    />
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      </section>

      {/* Rename Modal */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => !renaming && setRenameTarget(null)}
          />
          <form
            onSubmit={handleSubmitRename}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full sm:max-w-md rounded-t-[20px] sm:rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[var(--dash-ink)]">
                Rename theme
              </h3>
              <button
                type="button"
                disabled={renaming}
                onClick={() => setRenameTarget(null)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1.5">
              <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                Theme name
              </span>
              <input
                type="text"
                required
                maxLength={80}
                autoFocus
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="w-full h-11 sm:h-10 px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-base sm:text-[13px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
              />
            </label>
            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={renaming}
                onClick={() => setRenameTarget(null)}
                className="dash-btn-secondary shadow-none h-11 sm:h-9 px-4 text-[13px] sm:text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={renaming || !renameValue.trim()}
                className="dash-btn-primary shadow-none h-11 sm:h-9 px-4 text-[13px] sm:text-[12.5px] disabled:opacity-50"
              >
                {renaming ? "Saving…" : "Save name"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Draft Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => !deleting && setDeleteTarget(null)}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full sm:max-w-md rounded-t-[20px] sm:rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-[var(--dash-ink)]">
                Delete draft theme
              </h3>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[var(--dash-ink-secondary)] leading-relaxed">
              Delete &ldquo;{deleteTarget.name}&rdquo; from your Theme Library? This removes all draft sections and custom pages on this copy and cannot be undone.
            </p>
            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="dash-btn-secondary shadow-none h-11 sm:h-9 px-4 text-[13px] sm:text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-11 sm:h-9 px-4 rounded-full bg-[var(--dash-danger)] text-white text-[13px] sm:text-[12.5px] font-semibold inline-flex items-center justify-center active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Deleting…" : "Delete draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {versionsTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => !restoringVersionId && setVersionsTarget(null)}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full sm:max-w-md rounded-t-[20px] sm:rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-[var(--dash-ink)] truncate">
                  Version History · {versionsTarget.name}
                </h3>
                <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                  Restore any published checkpoint.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(restoringVersionId)}
                onClick={() => setVersionsTarget(null)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            {loadingVersions ? (
              <div className="py-8 flex justify-center text-[var(--dash-ink-tertiary)]">
                <Loader2Icon className="w-5 h-5 animate-spin" />
              </div>
            ) : versionsList.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
                No published snapshots recorded yet. Publishing a theme creates an automatic rollback checkpoint.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {versionsList.map((version) => (
                  <div
                    key={version.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                        {version.label}
                      </p>
                      <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                        {new Date(version.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(restoringVersionId)}
                      onClick={() => handleRestoreVersion(version.id)}
                      className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {restoringVersionId === version.id ? "Restoring…" : "Restore"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Switch Live Theme Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(publishTarget)}
        onClose={() => {
          if (!busyActionId) setPublishTarget(null);
        }}
        onConfirm={handleConfirmPublishDraft}
        title={
          publishTarget
            ? `Switch live theme to "${publishTarget.name}"?`
            : "Switch live theme?"
        }
        confirmText="Switch live theme"
        cancelText="Keep current"
        confirmVariant="brand"
        isLoading={Boolean(publishTarget && busyActionId === `pub:${publishTarget.id}`)}
        icon={<RocketIcon className="w-5 h-5" />}
      >
        {publishTarget && (
          <div className="space-y-2.5 text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
            <p>
              Your live storefront section layout will update to{" "}
              <strong className="font-semibold text-[var(--dash-ink)]">
                {publishTarget.name}
              </strong>{" "}
              ({publishTarget.templateName}).
            </p>
            <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] space-y-1 text-[12px]">
              <p className="font-medium text-[var(--dash-ink)]">
                What stays intact automatically:
              </p>
              <p>Brand colors, store logo, fonts, navigation, all products, categories, and order history remain unchanged. Your previous theme stays saved in your library.</p>
            </div>
          </div>
        )}
      </ConfirmationModal>

      {/* Install / Open Template Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(installTarget)}
        onClose={() => {
          if (!navigatingId) setInstallTarget(null);
        }}
        onConfirm={async () => {
          if (installTarget) {
            await proceedInstallOrOpenTemplate(installTarget);
          }
        }}
        title={
          installTarget
            ? installTarget.engineVersion === 2
              ? `Add "${installTarget.name}" to your library?`
              : `Open "${installTarget.name}"?`
            : "Add template?"
        }
        confirmText={
          installTarget?.engineVersion === 2
            ? "Install as draft"
            : "Open template"
        }
        cancelText="Cancel"
        confirmVariant="brand"
        isLoading={Boolean(installTarget && navigatingId === installTarget.id)}
        icon={<LayoutTemplateIcon className="w-5 h-5" />}
      >
        {installTarget && (
          <div className="space-y-2.5 text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
            <p>
              Your brand colors, store logo, navigation, and live products will carry over into{" "}
              <strong className="font-semibold text-[var(--dash-ink)]">
                {installTarget.name}
              </strong>{" "}
              while its section layout is prepared.
            </p>
            <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
              Your current live storefront stays untouched until you choose to publish.
            </p>
          </div>
        )}
      </ConfirmationModal>

      {/* Pro Upgrade Required Modal */}
      {upgradeTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => !navigatingId && setUpgradeTarget(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full sm:max-w-md rounded-t-[20px] sm:rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 space-y-4 text-center shadow-xl"
          >
            <div className="w-11 h-11 mx-auto rounded-full bg-[var(--dash-ink)] text-white flex items-center justify-center">
              <LockIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="dash-overline">Pro Theme</p>
              <h3 className="text-[17px] font-semibold text-[var(--dash-ink)]">
                Upgrade to unlock {upgradeTarget.name}
              </h3>
              <p className="text-[13px] text-[var(--dash-ink-secondary)] leading-relaxed">
                {upgradeTarget.mode === "catalog" && upgradeTarget.isOS2
                  ? "Publishing Pro themes requires an active Grow or Pro plan. Upgrade now, or install a private draft to preview it with your brand colors, logo, and products."
                  : "This Pro storefront theme requires an active Grow or Pro subscription to publish live. Your brand colors, logo, and products stay intact when you upgrade."}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/dashboard/subscription"
                className="dash-btn-primary shadow-none min-h-[44px] sm:h-10 px-5 inline-flex items-center justify-center"
              >
                View Plans &amp; Upgrade
              </Link>
              {upgradeTarget.mode === "catalog" &&
                upgradeTarget.isOS2 &&
                upgradeTarget.templateId && (
                  <button
                    type="button"
                    disabled={Boolean(navigatingId)}
                    onClick={() => {
                      const tpl = templates.find(
                        (item) => item.id === upgradeTarget.templateId,
                      );
                      if (tpl) void proceedInstallOrOpenTemplate(tpl);
                    }}
                    className="dash-btn-secondary shadow-none min-h-[44px] sm:h-10 px-5 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {navigatingId === upgradeTarget.templateId && (
                      <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>
                      {navigatingId === upgradeTarget.templateId
                        ? "Installing draft…"
                        : "Try as private draft"}
                    </span>
                  </button>
                )}
              <button
                type="button"
                disabled={Boolean(navigatingId)}
                onClick={() => setUpgradeTarget(null)}
                className="dash-btn-secondary shadow-none min-h-[44px] sm:h-10 px-5 inline-flex items-center justify-center"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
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
  const isOS2 = template.engineVersion === 2;

  return (
    <article className="group min-w-0">
      <button
        type="button"
        onClick={() => onSelect(template.id)}
        disabled={isAnyNavigating}
        aria-label={
          isLocked
            ? `Upgrade to unlock ${template.name} Pro template`
            : `${isOS2 ? "Install" : isActive ? "Customize" : "Use"} ${template.name} template`
        }
        className="w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 rounded-[12px] active:scale-[0.98] transition-transform duration-150 motion-reduce:transform-none disabled:cursor-wait"
      >
        {/* Thumbnail */}
        <span
          className={`relative block aspect-[4/5] w-full rounded-[12px] overflow-hidden bg-[var(--dash-surface-subtle)] border transition-[border-color,box-shadow] duration-200 ${
            isActive
              ? "border-[var(--dash-brand)]"
              : "border-[var(--dash-border)] group-hover:border-[var(--dash-brand)] group-hover:shadow-md"
          }`}
        >
          {template.thumbnail && !imgError ? (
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
          <span className="pointer-events-none absolute top-2 left-2 right-2 flex flex-wrap items-center gap-1">
            {isActive && (
              <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-success)] text-white text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                Active
              </span>
            )}
            {isOS2 && (
              <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-brand)] text-white text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                OS 2.0
              </span>
            )}
            {template.isNew && (
              <span className="px-2 py-0.5 rounded-[6px] bg-[var(--dash-brand)] text-[var(--dash-on-brand)] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight">
                New
              </span>
            )}
            <span
              className={`px-2 py-0.5 rounded-[6px] text-[10px] font-semibold tracking-[0.04em] uppercase leading-tight inline-flex items-center gap-1 ${
                template.isPro
                  ? "bg-[var(--dash-ink)] text-[var(--dash-surface)]"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink)] border border-[var(--dash-border-strong)]"
              }`}
            >
              {isLocked && <LockIcon className="w-2.5 h-2.5" />}
              <span>{template.isPro ? "Pro" : "Free"}</span>
            </span>
          </span>

          {/* Solid Action CTA */}
          <span
            className={`absolute inset-x-0 bottom-0 p-2 transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
              isNavigating
                ? "translate-y-0 opacity-100"
                : "translate-y-0 opacity-100 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100"
            }`}
          >
            <span
              className={`w-full min-h-[44px] sm:min-h-0 sm:h-8 px-2.5 rounded-full text-[11.5px] sm:text-[12px] font-medium inline-flex items-center justify-center gap-1.5 shadow-md transition-colors duration-150 ${
                isLocked
                  ? "bg-[var(--dash-ink)] text-white"
                  : "bg-[var(--dash-brand)] group-hover:bg-[var(--dash-brand-hover)] text-[var(--dash-on-brand)]"
              }`}
            >
              {isNavigating ? (
                <span>{isOS2 ? "Installing…" : "Opening..."}</span>
              ) : isLocked ? (
                <>
                  <LockIcon className="w-3 h-3" />
                  <span>Upgrade to Pro</span>
                </>
              ) : isOS2 ? (
                <span>{isActive ? "Install copy" : "Add to library"}</span>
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
