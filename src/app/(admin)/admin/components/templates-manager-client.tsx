"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  AlertTriangleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CrownIcon,
  EditIcon,
  ExploreGridIcon,
  LayersIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";
import TemplateThumbnailImage from "@/src/components/template-thumbnail-image";
import { useToast } from "@/src/context/toast-context";
import { DEFAULT_TEMPLATE_THUMBNAIL } from "@/src/lib/template-thumbnail";
import {
  formatAdminTemplateDate,
  getRegisteredCodeManifests,
  type AdminTemplateCategoryDTO,
  type AdminTemplateDTO,
  type AdminTemplatesResponse,
  type UnlinkedCodeManifestDTO,
} from "@/src/lib/admin/templates-shared";
import type { UserRole } from "@/src/lib/auth/roles";
import { DEFAULT_TEMPLATE_ID } from "@/src/templates/manifests";
import TemplateCategoryModal, {
  type TemplateCategoryModalTarget,
} from "./template-category-modal";
import TemplateModal, { type TemplateModalTarget } from "./template-modal";

export interface InitialTemplatesQuery {
  page: number;
  pageSize: number;
  q: string;
  status: string;
  tier: string;
  categoryId: string;
}

interface TemplatesManagerClientProps {
  initialData: AdminTemplatesResponse;
  initialQuery: InitialTemplatesQuery;
  initialTab: "templates" | "categories";
  actorRole: UserRole;
}

type DeleteTargetState =
  | { type: "template"; item: AdminTemplateDTO }
  | { type: "category"; item: AdminTemplateCategoryDTO }
  | null;

type DesktopViewMode = "list" | "gallery";

function buildTemplatesUrl(
  query: InitialTemplatesQuery,
  tab: "templates" | "categories",
): string {
  const params = new URLSearchParams();
  if (tab === "categories") params.set("tab", "categories");
  if (query.q) params.set("q", query.q);
  if (query.status && query.status !== "all")
    params.set("status", query.status);
  if (query.tier && query.tier !== "all") params.set("tier", query.tier);
  if (query.categoryId && query.categoryId !== "all") {
    params.set("categoryId", query.categoryId);
  }
  if (query.page > 1) params.set("page", String(query.page));
  const qs = params.toString();
  return qs ? `/admin/templates?${qs}` : "/admin/templates";
}

function buildTemplatesApiQuery(query: InitialTemplatesQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status && query.status !== "all")
    params.set("status", query.status);
  if (query.tier && query.tier !== "all") params.set("tier", query.tier);
  if (query.categoryId && query.categoryId !== "all") {
    params.set("categoryId", query.categoryId);
  }
  params.set("page", String(query.page));
  params.set("pageSize", String(query.pageSize));
  return params.toString();
}

function getTemplateStatusBadge(tpl: AdminTemplateDTO): {
  label: string;
  className: string;
} {
  if (!tpl.isRegisteredInCode) {
    return {
      label: "Missing code",
      className:
        "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]",
    };
  }
  if (tpl.isActive) {
    return {
      label: "Published",
      className:
        "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]",
    };
  }
  return {
    label: "Draft",
    className:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]",
  };
}

function ThumbnailPreview({
  src,
  alt,
  className = "w-11 aspect-[4/5] rounded-[8px]",
  logoPaddingClassName = "p-1.5",
}: {
  src: string | null;
  alt: string;
  className?: string;
  logoPaddingClassName?: string;
}) {
  return (
    <div
      className={`${className} bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 overflow-hidden shrink-0`}
    >
      <TemplateThumbnailImage
        src={src}
        alt={alt}
        logoPaddingClassName={logoPaddingClassName}
      />
    </div>
  );
}

function TierTogglePill({
  isPro,
  isCore,
  isToggling,
  onToggle,
  compact = false,
}: {
  isPro: boolean;
  isCore: boolean;
  isToggling: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isPro}
      disabled={isCore || isToggling}
      onClick={onToggle}
      title={
        isCore
          ? "Default fallback template stays on Free plan"
          : `Switch to ${isPro ? "Free" : "Pro"} plan`
      }
      className={`inline-flex items-center justify-center gap-1 rounded-full font-medium border transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
        compact ? "min-h-[40px] px-3 text-[12px]" : "h-7 px-2.5 text-[11.5px]"
      } ${
        isPro
          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)] hover:bg-[var(--dash-brand-soft)]"
          : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)] hover:border-[var(--dash-ink-tertiary)]"
      }`}
    >
      {isToggling ? (
        <Loader2Icon className="w-3 h-3 animate-spin shrink-0" />
      ) : isPro ? (
        <CrownIcon className="w-3 h-3 shrink-0" />
      ) : null}
      <span>{isPro ? "Pro" : "Free"}</span>
    </button>
  );
}

function VisibilitySwitch({
  tpl,
  isCore,
  isToggling,
  onToggle,
  mobile = false,
  hideLabel = false,
}: {
  tpl: AdminTemplateDTO;
  isCore: boolean;
  isToggling: boolean;
  onToggle: () => void;
  mobile?: boolean;
  hideLabel?: boolean;
}) {
  if (!tpl.isRegisteredInCode && !tpl.isActive) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-medium bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)] ${
          mobile
            ? "min-h-[36px] px-2.5 text-[11.5px]"
            : "px-2.5 py-1 text-[11.5px]"
        }`}
      >
        <AlertTriangleIcon className="w-3 h-3 shrink-0" />
        <span>Missing code</span>
      </span>
    );
  }

  const disabled =
    isToggling || isCore || (!tpl.isRegisteredInCode && !tpl.isActive);
  const title = isCore
    ? "Default fallback template must stay Published"
    : tpl.isActive
      ? "Hide from seller gallery (move to Draft)"
      : "Publish to seller gallery";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={tpl.isActive}
      aria-label={`${tpl.isActive ? "Unpublish" : "Publish"} ${tpl.name}`}
      disabled={disabled}
      onClick={onToggle}
      title={title}
      className={`group inline-flex items-center gap-2 rounded-full transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
        mobile
          ? "min-h-[40px] pl-2 pr-3 border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]"
          : hideLabel
            ? "p-0.5"
            : "pr-2 pl-0.5 py-0.5"
      }`}
    >
      <span
        className={`relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full transition-colors duration-150 ${
          tpl.isActive
            ? "bg-[var(--dash-success)]"
            : "bg-[var(--dash-border-strong)]"
        }`}
      >
        <span
          className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-150 ${
            tpl.isActive ? "translate-x-[15px]" : "translate-x-[2px]"
          }`}
        >
          {isToggling && (
            <Loader2Icon className="w-2.5 h-2.5 animate-spin text-[var(--dash-ink-tertiary)]" />
          )}
        </span>
      </span>
      {!hideLabel && (
        <span
          className={`text-[12px] font-medium whitespace-nowrap ${
            tpl.isActive
              ? "text-[var(--dash-success)]"
              : "text-[var(--dash-ink-tertiary)]"
          }`}
        >
          {tpl.isActive ? "Published" : "Draft"}
        </span>
      )}
    </button>
  );
}

export default function TemplatesManagerClient({
  initialData,
  initialQuery,
  initialTab,
  actorRole,
}: TemplatesManagerClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  void actorRole;

  const [data, setData] = useState<AdminTemplatesResponse>(initialData);
  const [query, setQuery] = useState<InitialTemplatesQuery>(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery.q);
  const [activeTab, setActiveTab] = useState<"templates" | "categories">(
    initialTab,
  );
  const [viewMode, setViewMode] = useState<DesktopViewMode>("list");

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [togglingTierId, setTogglingTierId] = useState<string | null>(null);
  const [publishingSlug, setPublishingSlug] = useState<string | null>(null);

  const [templateModalTarget, setTemplateModalTarget] =
    useState<TemplateModalTarget>(null);
  const [categoryModalTarget, setCategoryModalTarget] =
    useState<TemplateCategoryModalTarget>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTargetState>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isFirstRenderRef = useRef(true);

  const fetchTemplates = useCallback(
    async (
      nextQuery: InitialTemplatesQuery,
      nextTab: "templates" | "categories" = activeTab,
      syncUrl = true,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      if (syncUrl) {
        router.replace(buildTemplatesUrl(nextQuery, nextTab), {
          scroll: false,
        });
      }

      try {
        const apiQs = buildTemplatesApiQuery(nextQuery);
        const res = await fetch(`/api/admin/templates?${apiQs}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Failed to load templates.");
        }
        const nextData = (await res.json()) as AdminTemplatesResponse;
        setData(nextData);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load templates.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [activeTab, router],
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === query.q) return;
      const next = { ...query, q: trimmed, page: 1 };
      setQuery(next);
      void fetchTemplates(next, activeTab);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, query, activeTab, fetchTemplates]);

  const applyPatch = (patch: Partial<InitialTemplatesQuery>) => {
    const next: InitialTemplatesQuery = {
      ...query,
      ...patch,
      page: patch.page ?? 1,
    };
    setQuery(next);
    setActiveTab("templates");
    void fetchTemplates(next, "templates");
  };

  const resetFilters = () => {
    const cleared: InitialTemplatesQuery = {
      ...query,
      q: "",
      status: "all",
      tier: "all",
      categoryId: "all",
      page: 1,
    };
    setSearchInput("");
    setQuery(cleared);
    void fetchTemplates(cleared, "templates");
  };

  const switchTab = (nextTab: "templates" | "categories") => {
    setActiveTab(nextTab);
    router.replace(buildTemplatesUrl(query, nextTab), { scroll: false });
  };

  const handleToggleActive = async (tpl: AdminTemplateDTO) => {
    if (togglingId || tpl.slug === DEFAULT_TEMPLATE_ID) return;
    if (!tpl.isRegisteredInCode && !tpl.isActive) return;
    setTogglingId(tpl.id);
    try {
      const res = await fetch(`/api/admin/templates/${tpl.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !tpl.isActive }),
      });
      const payload = (await res.json().catch(() => null)) as {
        template?: AdminTemplateDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.template) {
        throw new Error(payload?.error || "Unable to update template status.");
      }

      showToast(
        payload.template.isActive
          ? "Template published"
          : "Template moved to draft",
        `"${tpl.name}" is now ${payload.template.isActive ? "Published" : "Draft"} in the seller gallery.`,
        "success",
      );
      await fetchTemplates(query, activeTab, false);
    } catch (err) {
      showToast(
        "Status update failed",
        err instanceof Error ? err.message : "Unable to update template.",
        "error",
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleToggleTier = async (tpl: AdminTemplateDTO) => {
    if (togglingTierId || tpl.slug === DEFAULT_TEMPLATE_ID) return;
    setTogglingTierId(tpl.id);
    try {
      const res = await fetch(`/api/admin/templates/${tpl.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isPro: !tpl.isPro }),
      });
      const payload = (await res.json().catch(() => null)) as {
        template?: AdminTemplateDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.template) {
        throw new Error(payload?.error || "Unable to update template tier.");
      }

      showToast(
        "Plan updated",
        `"${tpl.name}" is now on the ${payload.template.isPro ? "Pro" : "Free"} plan.`,
        "success",
      );
      await fetchTemplates(query, activeTab, false);
    } catch (err) {
      showToast(
        "Plan update failed",
        err instanceof Error ? err.message : "Unable to update plan.",
        "error",
      );
    } finally {
      setTogglingTierId(null);
    }
  };

  const handleQuickPublishManifest = async (
    manifest: UnlinkedCodeManifestDTO,
  ) => {
    if (publishingSlug) return;
    setPublishingSlug(manifest.slug);
    try {
      const res = await fetch("/api/admin/templates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: manifest.slug }),
      });
      const payload = (await res.json().catch(() => null)) as {
        template?: AdminTemplateDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.template) {
        throw new Error(payload?.error || "Unable to publish template.");
      }

      showToast(
        "Template published",
        `"${payload.template.name}" is now live in the seller gallery.`,
        "success",
      );
      await fetchTemplates(query, activeTab, false);
    } catch (err) {
      showToast(
        "Publish failed",
        err instanceof Error ? err.message : "Unable to publish template.",
        "error",
      );
    } finally {
      setPublishingSlug(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const url =
        deleteTarget.type === "template"
          ? `/api/admin/templates/${deleteTarget.item.id}`
          : `/api/admin/templates/categories/${deleteTarget.item.id}`;

      const res = await fetch(url, { method: "DELETE" });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error || "Unable to delete item.");
      }

      showToast(
        deleteTarget.type === "template"
          ? "Template removed"
          : "Category deleted",
        deleteTarget.type === "template"
          ? `"${deleteTarget.item.name}" was removed from the catalog.`
          : `"${deleteTarget.item.name}" category was removed.`,
        "success",
      );
      setDeleteTarget(null);
      await fetchTemplates(query, activeTab, false);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete item.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(
    query.q ||
    query.status !== "all" ||
    query.tier !== "all" ||
    query.categoryId !== "all",
  );

  const summaryCards = [
    {
      key: "all",
      label: "Total",
      value: data.summary.total,
      subtitle: `${data.summary.storesUsingTemplates} ${data.summary.storesUsingTemplates === 1 ? "store" : "stores"} active`,
      active:
        activeTab === "templates" &&
        query.status === "all" &&
        query.tier === "all" &&
        query.categoryId === "all",
      action: { kind: "filter" as const, status: "all", tier: "all" },
    },
    {
      key: "active",
      label: "Published",
      value: data.summary.active,
      subtitle:
        data.summary.orphanedCount > 0
          ? `${data.summary.inactive} draft · ${data.summary.orphanedCount} missing code`
          : `${data.summary.inactive} draft`,
      active:
        activeTab === "templates" &&
        query.status === "active" &&
        query.tier === "all",
      action: { kind: "filter" as const, status: "active", tier: "all" },
    },
    {
      key: "pro",
      label: "Pro tier",
      value: data.summary.pro,
      subtitle: "Grow & Pro plans",
      active:
        activeTab === "templates" &&
        query.tier === "pro" &&
        query.status === "all",
      action: { kind: "filter" as const, status: "all", tier: "pro" },
    },
    {
      key: "categories",
      label: "Categories",
      value: data.summary.categoriesCount,
      subtitle: "Gallery groups",
      active: activeTab === "categories",
      action: { kind: "tab" as const, tab: "categories" as const },
    },
  ];

  const statusPills = [
    { id: "all", label: "All" },
    { id: "active", label: "Published" },
    { id: "inactive", label: "Draft" },
    ...(data.summary.orphanedCount > 0 || query.status === "orphaned"
      ? [
          {
            id: "orphaned",
            label:
              data.summary.orphanedCount > 0
                ? `Missing code (${data.summary.orphanedCount})`
                : "Missing code",
          },
        ]
      : []),
  ];

  const unlinkedSlugSet = new Set(
    data.unlinkedManifests.map((manifest) => manifest.slug),
  );
  const catalogedSlugs = getRegisteredCodeManifests()
    .map((manifest) => manifest.slug)
    .filter((slug) => !unlinkedSlugSet.has(slug));

  const hasUnlinked = data.unlinkedManifests.length > 0;

  const categoryFilterOptions = [
    { value: "all", label: "All categories" },
    { value: "uncategorized", label: "Uncategorized" },
    ...data.categories.map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  const tierFilterOptions = [
    { value: "all", label: "All plans" },
    { value: "free", label: "Free" },
    { value: "pro", label: "Pro" },
  ];

  return (
    <div className="space-y-4 overflow-x-clip">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="dash-title">Templates</h1>
          <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-0.5 max-w-xl">
            Manage storefront templates shown to sellers, organize categories,
            and control Free vs. Pro access.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCategoryModalTarget({ mode: "create" })}
            className={`${
              activeTab === "categories"
                ? "dash-btn-primary"
                : "dash-btn-secondary"
            } shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 whitespace-nowrap`}
          >
            <PlusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>New category</span>
          </button>

          <button
            type="button"
            disabled={!hasUnlinked}
            title={
              !hasUnlinked
                ? "All code templates are already in the catalog"
                : "Add a new code template to the catalog"
            }
            onClick={() =>
              setTemplateModalTarget({
                mode: "create",
                prefill: data.unlinkedManifests[0],
              })
            }
            className={`${
              activeTab === "templates" && hasUnlinked
                ? "dash-btn-primary"
                : "dash-btn-secondary"
            } shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed`}
          >
            <PlusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Add template</span>
            {hasUnlinked && (
              <span
                className={`ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-semibold tabular-nums leading-none ${
                  activeTab === "templates"
                    ? "bg-white/25 text-white"
                    : "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                }`}
              >
                {data.unlinkedManifests.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Calm 4-Metric Quick-Filter Strip */}
      <section
        aria-label="Template catalog summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        {summaryCards.map((card) => (
          <button
            key={card.key}
            type="button"
            aria-pressed={card.active}
            onClick={() => {
              if (card.action.kind === "tab") {
                switchTab(card.action.tab);
              } else {
                applyPatch({
                  status: card.action.status,
                  tier: card.action.tier,
                });
              }
            }}
            className={`dash-card border p-3 sm:p-4 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
              card.active
                ? "bg-[var(--dash-brand-soft)]/60 border-[var(--dash-brand)]"
                : "border-[var(--dash-border)] hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <div className="flex items-center gap-1.5">
              {card.active && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[var(--dash-brand)] shrink-0"
                />
              )}
              <p
                className={`dash-overline truncate ${
                  card.active ? "!text-[var(--dash-brand)]" : ""
                }`}
              >
                {card.label}
              </p>
            </div>
            <p className="dash-metric tabular-nums mt-1">{card.value}</p>
            <p className="text-[11.5px] mt-1 truncate tabular-nums text-[var(--dash-ink-tertiary)]">
              {card.subtitle}
            </p>
          </button>
        ))}
      </section>

      {/* Streamlined Ready-to-Publish Callout */}
      {hasUnlinked && (
        <section
          aria-label="New templates ready to publish"
          className="rounded-[14px] md:rounded-[16px] bg-[var(--dash-brand-soft)]/55 border border-[var(--dash-brand-border)] p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)]">
                  Ready to publish
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--dash-brand)] text-white text-[11px] font-semibold tabular-nums leading-none">
                  {data.unlinkedManifests.length}
                </span>
              </div>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] mt-0.5">
                New templates found in code. Publish now or customize details
                first.
              </p>
            </div>
          </div>

          <div className="rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border)] divide-y divide-[var(--dash-border)] overflow-hidden">
            {data.unlinkedManifests.map((manifest) => {
              const isPublishingThis = publishingSlug === manifest.slug;
              return (
                <div
                  key={manifest.slug}
                  className="p-3 sm:px-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <ThumbnailPreview
                      src={DEFAULT_TEMPLATE_THUMBNAIL}
                      alt={manifest.name}
                      className="w-10 sm:w-11 aspect-[4/5] rounded-[7px]"
                      logoPaddingClassName="p-1.5"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                          {manifest.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                            manifest.accessTier === "pro"
                              ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                              : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                          }`}
                        >
                          {manifest.accessTier === "pro" && (
                            <CrownIcon className="w-2.5 h-2.5" />
                          )}
                          <span>
                            {manifest.accessTier === "pro" ? "Pro" : "Free"}
                          </span>
                        </span>
                      </div>
                      <p className="text-[11.5px] font-mono text-[var(--dash-ink-tertiary)] truncate tabular-nums">
                        {manifest.slug} · v{manifest.version} ·{" "}
                        {manifest.sectionsCount}{" "}
                        {manifest.sectionsCount === 1 ? "section" : "sections"}
                      </p>
                      <p className="text-[12px] text-[var(--dash-ink-secondary)] line-clamp-1">
                        {manifest.description}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(publishingSlug)}
                      onClick={() =>
                        setTemplateModalTarget({
                          mode: "create",
                          prefill: manifest,
                        })
                      }
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 text-[12px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                      <span>Customize</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(publishingSlug)}
                      onClick={() => void handleQuickPublishManifest(manifest)}
                      className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 text-[12px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      {isPublishingThis ? (
                        <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <PlusIcon className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isPublishingThis ? "Publishing…" : "Publish"}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Orphaned DB Records Warning Banner */}
      {data.summary.orphanedCount > 0 && (
        <section
          role="alert"
          aria-label="Missing code bundles"
          className="rounded-[14px] md:rounded-[16px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] inline-flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <AlertTriangleIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)] tabular-nums">
                Missing code bundles ({data.summary.orphanedCount})
              </h2>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] mt-0.5">
                These catalog entries no longer match a template in code. Stores
                using them safely fall back to Default Template.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              applyPatch({
                status: query.status === "orphaned" ? "all" : "orphaned",
              })
            }
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 text-[12px] whitespace-nowrap shrink-0"
          >
            {query.status === "orphaned"
              ? "Show all templates"
              : `Review missing (${data.summary.orphanedCount})`}
          </button>
        </section>
      )}

      {/* Main Workbench Card */}
      <section className="dash-card border border-[var(--dash-border)]">
        {/* Tabs + Desktop View Switcher */}
        <div className="flex items-center justify-between gap-3 px-3.5 sm:px-5 border-b border-[var(--dash-border)] bg-[var(--dash-surface)] rounded-t-[14px] md:rounded-t-[16px]">
          <div
            role="tablist"
            aria-label="Template catalog views"
            className="flex items-center gap-1"
          >
            {(
              [
                {
                  id: "templates",
                  label: "Templates",
                  count: data.summary.total,
                },
                {
                  id: "categories",
                  label: "Categories",
                  count: data.categories.length,
                },
              ] as const
            ).map((tabItem) => {
              const selected = activeTab === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => switchTab(tabItem.id)}
                  className={`relative min-h-[46px] inline-flex items-center gap-2 px-3 text-[13px] font-medium border-b-2 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)] ${
                    selected
                      ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                      : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  <span>{tabItem.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                      selected
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    {tabItem.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTab === "templates" && (
            <div
              role="group"
              aria-label="Layout view"
              className="hidden md:inline-flex items-center rounded-full bg-[var(--dash-surface-subtle)] p-0.5 border border-[var(--dash-border)]"
            >
              {(
                [
                  { id: "list", label: "List", icon: LayersIcon },
                  { id: "gallery", label: "Gallery", icon: ExploreGridIcon },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setViewMode(id)}
                    className={`h-7 px-3 rounded-full inline-flex items-center gap-1.5 text-[12px] font-medium transition-[background-color,color,box-shadow] duration-150 cursor-pointer ${
                      active
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] shadow-sm"
                        : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {activeTab === "templates" ? (
          <>
            {/* Compact Responsive Filter Toolbar */}
            <div className="p-3.5 sm:px-5 sm:py-3.5 border-b border-[var(--dash-border)] bg-[var(--dash-surface)] space-y-2.5">
              {/* Row 1: Single-row Status Pill Rail */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
                {statusPills.map((pill) => {
                  const active = query.status === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPatch({ status: pill.id })}
                      className={`shrink-0 min-h-[36px] sm:min-h-0 sm:h-8 px-3.5 rounded-full text-[12.5px] font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.96] motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                        active
                          ? "bg-[var(--dash-ink)] text-white"
                          : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-inset)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Search + Category + Plan Selects */}
              <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-2.5">
                <div className="relative flex-1 md:max-w-sm">
                  <FloatingLabelInput
                    type="search"
                    name="admin-template-search"
                    placeholder="Search name, slug, or category"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    icon={<SearchIcon className="w-4 h-4" />}
                    className="pr-9 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      aria-label="Clear search"
                      className="w-8 h-8 md:w-7 md:h-7 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 md:flex md:items-center gap-2">
                  <div className="md:w-[190px]">
                    <FloatingLabelSelect
                      name="admin-template-category-filter"
                      placeholder="Category"
                      value={query.categoryId}
                      onChange={(val) =>
                        applyPatch({ categoryId: String(val) })
                      }
                      options={categoryFilterOptions}
                    />
                  </div>

                  <div className="md:w-[140px]">
                    <FloatingLabelSelect
                      name="admin-template-tier-filter"
                      placeholder="Plan"
                      value={query.tier}
                      onChange={(val) => applyPatch({ tier: String(val) })}
                      options={tierFilterOptions}
                    />
                  </div>
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="hidden md:inline-flex items-center h-9 px-2 text-[12.5px] font-medium text-[var(--dash-brand)] hover:underline whitespace-nowrap cursor-pointer md:ml-auto"
                  >
                    Clear filters
                  </button>
                )}
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between gap-2 pt-0.5 text-[12px] text-[var(--dash-ink-tertiary)]">
                  <span className="tabular-nums">
                    Showing {data.pagination.total} matching{" "}
                    {data.pagination.total === 1 ? "template" : "templates"}
                  </span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="md:hidden text-[12px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="p-3.5 sm:px-5 border-b border-[var(--dash-border)]">
                <div
                  role="alert"
                  className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] flex items-center justify-between gap-3"
                >
                  <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchTemplates(query, activeTab, false)}
                    className="dash-btn-secondary shadow-none min-h-[36px] sm:h-8 px-3 text-[12px] shrink-0"
                  >
                    Retry
                  </button>
                </div>
              </div>
            )}

            {data.items.length === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center justify-center">
                <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mb-3">
                  <LayoutTemplateIcon className="w-5 h-5" />
                </div>
                <h2 className="dash-section-title">No templates found</h2>
                <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-1 max-w-sm">
                  {hasActiveFilters
                    ? "Try adjusting or clearing your filters to see other templates."
                    : "Scaffold a new template with npm run new:template <slug>, then publish it here."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 mt-4"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table View (6 clean columns) */}
                {viewMode === "list" ? (
                  <div
                    className={`hidden md:block overflow-x-auto transition-opacity duration-150 ${
                      isLoading ? "opacity-60" : "opacity-100"
                    }`}
                  >
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
                          <th className="py-2.5 pl-5 pr-3 dash-overline font-semibold">
                            Template
                          </th>
                          <th className="py-2.5 px-3 dash-overline font-semibold">
                            Category
                          </th>
                          <th className="py-2.5 px-3 dash-overline font-semibold">
                            Plan
                          </th>
                          <th className="py-2.5 px-3 dash-overline font-semibold">
                            Visibility
                          </th>
                          <th className="py-2.5 px-3 dash-overline font-semibold">
                            Stores
                          </th>
                          <th className="py-2.5 pl-3 pr-5 dash-overline font-semibold text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--dash-border)] text-[13px]">
                        {data.items.map((tpl) => {
                          const isCore = tpl.slug === DEFAULT_TEMPLATE_ID;
                          const deleteDisabled = isCore || tpl.storesCount > 0;
                          const isToggling = togglingId === tpl.id;
                          const isTogglingTier = togglingTierId === tpl.id;

                          return (
                            <tr
                              key={tpl.id}
                              className="hover:bg-[var(--dash-surface-subtle)]/70 transition-colors duration-100"
                            >
                              <td className="py-3 pl-5 pr-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <ThumbnailPreview
                                    src={tpl.thumbnail}
                                    alt={tpl.name}
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-semibold text-[var(--dash-ink)] truncate">
                                        {tpl.name}
                                      </span>
                                      {tpl.isNew && (
                                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] text-[10px] font-semibold uppercase tracking-wide shrink-0 leading-none">
                                          New
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11.5px] font-mono text-[var(--dash-ink-tertiary)] truncate tabular-nums mt-0.5">
                                      {tpl.slug}
                                      {tpl.isRegisteredInCode
                                        ? ` · v${tpl.manifestVersion}`
                                        : ""}
                                    </p>
                                    {isCore && (
                                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--dash-ink-tertiary)]">
                                        <ShieldCheckIcon className="w-3 h-3 shrink-0 text-[var(--dash-success)]" />
                                        <span>Default fallback</span>
                                      </p>
                                    )}
                                    {!tpl.isRegisteredInCode && (
                                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--dash-danger)]">
                                        <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                                        <span>
                                          {tpl.storesCount > 0
                                            ? "Missing code bundle · fallback active"
                                            : "Missing code bundle · safe to delete"}
                                        </span>
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                {tpl.categoryName ? (
                                  <span className="text-[var(--dash-ink-secondary)]">
                                    {tpl.categoryName}
                                  </span>
                                ) : (
                                  <span className="text-[var(--dash-ink-muted)]">
                                    Uncategorized
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <TierTogglePill
                                  isPro={tpl.isPro}
                                  isCore={isCore}
                                  isToggling={isTogglingTier}
                                  onToggle={() => void handleToggleTier(tpl)}
                                />
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <VisibilitySwitch
                                  tpl={tpl}
                                  isCore={isCore}
                                  isToggling={isToggling}
                                  onToggle={() => void handleToggleActive(tpl)}
                                />
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap">
                                <p className="font-medium tabular-nums text-[var(--dash-ink)]">
                                  {tpl.storesCount}{" "}
                                  <span className="font-normal text-[var(--dash-ink-tertiary)]">
                                    {tpl.storesCount === 1 ? "store" : "stores"}
                                  </span>
                                </p>
                                <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                                  Updated{" "}
                                  {formatAdminTemplateDate(tpl.updatedAt)}
                                </p>
                              </td>

                              <td className="py-3 pl-3 pr-5">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTemplateModalTarget({
                                        mode: "edit",
                                        template: tpl,
                                      })
                                    }
                                    aria-label={`Edit ${tpl.name}`}
                                    className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] inline-flex items-center gap-1.5"
                                  >
                                    <EditIcon className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={deleteDisabled}
                                    onClick={() => {
                                      setDeleteError(null);
                                      setDeleteTarget({
                                        type: "template",
                                        item: tpl,
                                      });
                                    }}
                                    title={
                                      isCore
                                        ? "Default fallback template cannot be deleted"
                                        : tpl.storesCount > 0
                                          ? "Used by stores — switch to Draft instead"
                                          : "Delete template"
                                    }
                                    aria-label={`Delete ${tpl.name}`}
                                    className="w-8 h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center text-[var(--dash-ink-secondary)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--dash-surface)] disabled:hover:border-[var(--dash-border)] disabled:hover:text-[var(--dash-ink-secondary)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                                  >
                                    <Trash2Icon className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  /* Desktop Gallery Grid View */
                  <div
                    className={`hidden md:grid p-4 sm:p-5 grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 transition-opacity duration-150 ${
                      isLoading ? "opacity-60" : "opacity-100"
                    }`}
                  >
                    {data.items.map((tpl) => {
                      const isCore = tpl.slug === DEFAULT_TEMPLATE_ID;
                      const deleteDisabled = isCore || tpl.storesCount > 0;
                      const isToggling = togglingId === tpl.id;
                      const isTogglingTier = togglingTierId === tpl.id;
                      const statusBadge = getTemplateStatusBadge(tpl);

                      return (
                        <article
                          key={tpl.id}
                          className="rounded-[14px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden flex flex-col hover:border-[var(--dash-border-strong)] transition-colors duration-150"
                        >
                          <div className="relative p-2 bg-[var(--dash-surface-subtle)]">
                            <ThumbnailPreview
                              src={tpl.thumbnail}
                              alt={tpl.name}
                              className="w-full aspect-[4/5] rounded-[10px]"
                              logoPaddingClassName="p-6"
                            />
                            {tpl.isNew && (
                              <span className="absolute top-3.5 left-3.5 px-2 py-0.5 rounded-full bg-[var(--dash-surface)]/95 border border-[var(--dash-brand-border)] text-[var(--dash-brand)] text-[10px] font-semibold uppercase tracking-wide shadow-sm">
                                New
                              </span>
                            )}
                            <span
                              className={`absolute top-3.5 right-3.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium shadow-sm ${statusBadge.className}`}
                            >
                              {statusBadge.label}
                            </span>
                          </div>

                          <div className="p-3 space-y-1 flex-1 flex flex-col">
                            <h3 className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                              {tpl.name}
                            </h3>
                            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                              <span className="font-mono">{tpl.slug}</span> ·{" "}
                              {tpl.categoryName || "Uncategorized"}
                            </p>
                            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                              {tpl.storesCount}{" "}
                              {tpl.storesCount === 1 ? "store" : "stores"}
                              {tpl.isRegisteredInCode
                                ? ` · v${tpl.manifestVersion}`
                                : ""}
                            </p>
                            {isCore && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-ink-tertiary)]">
                                <ShieldCheckIcon className="w-3 h-3 shrink-0 text-[var(--dash-success)]" />
                                <span>Default fallback</span>
                              </p>
                            )}
                            {!tpl.isRegisteredInCode && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-danger)]">
                                <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                                <span>Missing code bundle</span>
                              </p>
                            )}
                          </div>

                          <div className="px-3 py-2.5 border-t border-[var(--dash-border)] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <TierTogglePill
                                isPro={tpl.isPro}
                                isCore={isCore}
                                isToggling={isTogglingTier}
                                onToggle={() => void handleToggleTier(tpl)}
                              />
                              <VisibilitySwitch
                                tpl={tpl}
                                isCore={isCore}
                                isToggling={isToggling}
                                onToggle={() => void handleToggleActive(tpl)}
                                hideLabel
                              />
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setTemplateModalTarget({
                                    mode: "edit",
                                    template: tpl,
                                  })
                                }
                                title={`Edit ${tpl.name}`}
                                aria-label={`Edit ${tpl.name}`}
                                className="w-7 h-7 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                              >
                                <EditIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deleteDisabled}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget({
                                    type: "template",
                                    item: tpl,
                                  });
                                }}
                                title={
                                  isCore
                                    ? "Default fallback template cannot be deleted"
                                    : tpl.storesCount > 0
                                      ? "Used by stores — switch to Draft instead"
                                      : "Delete template"
                                }
                                aria-label={`Delete ${tpl.name}`}
                                className="w-7 h-7 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center text-[var(--dash-ink-secondary)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-[var(--dash-surface)] disabled:hover:border-[var(--dash-border)] disabled:hover:text-[var(--dash-ink-secondary)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                              >
                                <Trash2Icon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Mobile-Native Card List */}
                <div
                  className={`md:hidden p-3 space-y-2.5 bg-[var(--dash-surface-subtle)]/50 transition-opacity duration-150 ${
                    isLoading ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {data.items.map((tpl) => {
                    const isCore = tpl.slug === DEFAULT_TEMPLATE_ID;
                    const deleteDisabled = isCore || tpl.storesCount > 0;
                    const isToggling = togglingId === tpl.id;
                    const isTogglingTier = togglingTierId === tpl.id;
                    const statusBadge = getTemplateStatusBadge(tpl);

                    return (
                      <article
                        key={tpl.id}
                        className="rounded-[14px] border border-[var(--dash-border)] bg-[var(--dash-surface)] p-3.5 space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <ThumbnailPreview
                            src={tpl.thumbnail}
                            alt={tpl.name}
                            className="w-14 aspect-[4/5] rounded-[9px]"
                            logoPaddingClassName="p-2"
                          />

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h3 className="text-[14px] font-semibold text-[var(--dash-ink)] truncate">
                                  {tpl.name}
                                </h3>
                                {tpl.isNew && (
                                  <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] text-[9.5px] font-semibold uppercase tracking-wide shrink-0 leading-none">
                                    New
                                  </span>
                                )}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 ${statusBadge.className}`}
                              >
                                {statusBadge.label}
                              </span>
                            </div>

                            <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                              <span>{tpl.categoryName || "Uncategorized"}</span>{" "}
                              · <span className="font-mono">{tpl.slug}</span>
                            </p>

                            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                              {tpl.storesCount}{" "}
                              {tpl.storesCount === 1 ? "store" : "stores"}
                              {tpl.isRegisteredInCode
                                ? ` · v${tpl.manifestVersion}`
                                : ""}{" "}
                              · {formatAdminTemplateDate(tpl.updatedAt)}
                            </p>

                            {isCore && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-ink-tertiary)]">
                                <ShieldCheckIcon className="w-3 h-3 shrink-0 text-[var(--dash-success)]" />
                                <span>Default fallback</span>
                              </p>
                            )}
                            {!tpl.isRegisteredInCode && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-danger)]">
                                <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                                <span>
                                  {tpl.storesCount > 0
                                    ? "Missing code · stores use fallback"
                                    : "Missing code · safe to delete"}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[var(--dash-border)] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <TierTogglePill
                              isPro={tpl.isPro}
                              isCore={isCore}
                              isToggling={isTogglingTier}
                              onToggle={() => void handleToggleTier(tpl)}
                              compact
                            />
                            {tpl.isRegisteredInCode && (
                              <VisibilitySwitch
                                tpl={tpl}
                                isCore={isCore}
                                isToggling={isToggling}
                                onToggle={() => void handleToggleActive(tpl)}
                                mobile
                              />
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setTemplateModalTarget({
                                  mode: "edit",
                                  template: tpl,
                                })
                              }
                              className="dash-btn-secondary shadow-none min-h-[40px] px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
                            >
                              <EditIcon className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            {!deleteDisabled && (
                              <button
                                type="button"
                                aria-label={`Delete ${tpl.name}`}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget({
                                    type: "template",
                                    item: tpl,
                                  });
                                }}
                                className="min-w-[40px] min-h-[40px] rounded-full border border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] inline-flex items-center justify-center active:scale-[0.96] motion-reduce:active:scale-100 transition-transform duration-150 cursor-pointer"
                              >
                                <Trash2Icon className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="px-3.5 sm:px-5 py-3 border-t border-[var(--dash-border)] rounded-b-[14px] md:rounded-b-[16px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-[12px] text-[var(--dash-ink-tertiary)]">
                  <span className="tabular-nums text-center sm:text-left">
                    Page {data.pagination.page} of {data.pagination.totalPages}{" "}
                    · {data.pagination.total}{" "}
                    {data.pagination.total === 1 ? "template" : "templates"}
                  </span>
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
                    <button
                      type="button"
                      disabled={data.pagination.page <= 1 || isLoading}
                      onClick={() =>
                        applyPatch({ page: data.pagination.page - 1 })
                      }
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <ChevronLeftIcon className="w-3.5 h-3.5" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        data.pagination.page >= data.pagination.totalPages ||
                        isLoading
                      }
                      onClick={() =>
                        applyPatch({ page: data.pagination.page + 1 })
                      }
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 inline-flex items-center justify-center gap-1 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span>Next</span>
                      <ChevronRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        ) : (
          /* Categories Tab */
          <div className="rounded-b-[14px] md:rounded-b-[16px] overflow-hidden">
            {data.categories.length === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center justify-center">
                <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] flex items-center justify-center mb-3">
                  <LayersIcon className="w-5 h-5" />
                </div>
                <h2 className="dash-section-title">No categories yet</h2>
                <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-1 max-w-sm">
                  Group your storefront templates by industry or style (e.g.
                  Fashion, Electronics, Beauty).
                </p>
                <button
                  type="button"
                  onClick={() => setCategoryModalTarget({ mode: "create" })}
                  className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 mt-4 inline-flex items-center gap-1.5"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>New category</span>
                </button>
              </div>
            ) : (
              <>
                <div className="px-3.5 sm:px-5 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60 flex items-center justify-between gap-2">
                  <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                    {data.categories.length}{" "}
                    {data.categories.length === 1 ? "category" : "categories"}{" "}
                    organizing the seller template gallery
                  </p>
                  <button
                    type="button"
                    onClick={() => setCategoryModalTarget({ mode: "create" })}
                    className="hidden sm:inline-flex dash-btn-secondary shadow-none h-8 px-3 text-[12px] items-center gap-1.5 shrink-0"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                    <span>New category</span>
                  </button>
                </div>

                <div className="divide-y divide-[var(--dash-border)]">
                  {data.categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="p-3.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[var(--dash-surface-subtle)]/70 transition-colors duration-100"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-semibold text-[var(--dash-ink)] truncate">
                            {cat.name}
                          </span>
                          {cat.templatesCount > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                applyPatch({
                                  categoryId: cat.id,
                                  status: "all",
                                  tier: "all",
                                })
                              }
                              title={`View templates in ${cat.name}`}
                              className="px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] hover:bg-[var(--dash-brand-soft)] hover:text-[var(--dash-brand)] text-[var(--dash-ink-secondary)] text-[11px] font-medium tabular-nums shrink-0 transition-colors duration-150 cursor-pointer"
                            >
                              {cat.templatesCount}{" "}
                              {cat.templatesCount === 1
                                ? "template"
                                : "templates"}
                            </button>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] text-[11px] font-medium tabular-nums shrink-0">
                              0 templates
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] font-mono text-[var(--dash-ink-tertiary)] truncate">
                          {cat.slug}
                        </p>
                        {cat.description && (
                          <p className="text-[12.5px] text-[var(--dash-ink-secondary)] line-clamp-2">
                            {cat.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setCategoryModalTarget({
                              mode: "edit",
                              category: cat,
                            })
                          }
                          className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 text-[12px] inline-flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
                        >
                          <EditIcon className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget({ type: "category", item: cat });
                          }}
                          className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center text-[var(--dash-ink-secondary)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,border-color,color,transform] duration-150 cursor-pointer shrink-0"
                          aria-label={`Delete ${cat.name} category`}
                        >
                          <Trash2Icon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* Modals */}
      <TemplateModal
        target={templateModalTarget}
        categories={data.categories}
        catalogedSlugs={catalogedSlugs}
        onClose={() => setTemplateModalTarget(null)}
        onSaved={(mode, savedTemplate) => {
          setTemplateModalTarget(null);
          showToast(
            mode === "create" ? "Template added" : "Template updated",
            `"${savedTemplate.name}" has been saved to the catalog.`,
            "success",
          );
          void fetchTemplates(query, activeTab, false);
        }}
      />

      <TemplateCategoryModal
        target={categoryModalTarget}
        onClose={() => setCategoryModalTarget(null)}
        onSaved={(mode, savedCategory) => {
          setCategoryModalTarget(null);
          showToast(
            mode === "create" ? "Category created" : "Category updated",
            `"${savedCategory.name}" has been saved.`,
            "success",
          );
          void fetchTemplates(query, activeTab, false);
        }}
      />

      <DeleteConfirmDialog
        target={deleteTarget}
        isDeleting={isDeleting}
        error={deleteError}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

const subscribeHydration = () => () => {};

function DeleteConfirmDialog({
  target,
  isDeleting,
  error,
  onClose,
  onConfirm,
}: {
  target: DeleteTargetState;
  isDeleting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!target) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [target, isDeleting, onClose]);

  if (!isHydrated || !target) return null;

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!isDeleting) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-delete-confirm-title"
        className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] rounded-t-[20px] sm:rounded-[16px] border border-[var(--dash-border-strong)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 shadow-xl"
      >
        <div
          aria-hidden="true"
          className="sm:hidden w-9 h-1 rounded-full bg-[var(--dash-border-strong)] mx-auto mb-3.5"
        />

        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <Trash2Icon className="w-4 h-4" />
            </div>
            <h2
              id="admin-delete-confirm-title"
              className="dash-section-title truncate"
            >
              {target.type === "template"
                ? "Delete template?"
                : "Delete category?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close confirmation"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 -mr-2 -mt-2 sm:mr-0 sm:mt-0 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 shrink-0 cursor-pointer"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="mb-5 dash-body-sm text-[var(--dash-ink-secondary)]">
          {target.type === "template" ? (
            <>
              Permanently remove{" "}
              <strong className="font-semibold text-[var(--dash-ink)]">
                {target.item.name}
              </strong>{" "}
              from the catalog? This action cannot be undone.
            </>
          ) : (
            <>
              Delete{" "}
              <strong className="font-semibold text-[var(--dash-ink)]">
                {target.item.name}
              </strong>
              ? Any templates assigned to it will become Uncategorized.
            </>
          )}
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)]"
          >
            <p className="text-[12.5px] font-medium text-[var(--dash-ink)]">
              {error}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-[var(--dash-danger)] text-white text-[13px] font-medium hover:opacity-90 active:scale-[0.96] motion-reduce:active:scale-100 transition-[opacity,transform] duration-150 inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isDeleting && <Loader2Icon className="w-3.5 h-3.5 animate-spin" />}
            <span>
              {target.type === "template"
                ? "Delete template"
                : "Delete category"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
