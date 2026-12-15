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
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Trash2Icon,
  XIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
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

function getTemplateSyncState(tpl: AdminTemplateDTO): {
  label: string;
  className: string;
} {
  if (!tpl.isRegisteredInCode) {
    return {
      label: "Orphaned in DB",
      className: "bg-[var(--dash-danger)] text-white",
    };
  }
  if (tpl.isActive) {
    return {
      label: "Published",
      className: "bg-[var(--dash-success)] text-white",
    };
  }
  return {
    label: "Draft",
    className:
      "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]",
  };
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
        "Tier updated",
        `"${tpl.name}" is now on the ${payload.template.isPro ? "Pro" : "Free"} tier.`,
        "success",
      );
      await fetchTemplates(query, activeTab, false);
    } catch (err) {
      showToast(
        "Tier update failed",
        err instanceof Error ? err.message : "Unable to update tier.",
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
        throw new Error(payload?.error || "Unable to publish code manifest.");
      }

      showToast(
        "Template published",
        `"${payload.template.name}" is now Published in the seller gallery.`,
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
      label: "Total Templates",
      value: data.summary.total,
      subtitle: `${data.summary.storesUsingTemplates} stores using templates`,
      active:
        activeTab === "templates" &&
        query.status === "all" &&
        query.tier === "all",
      action: { kind: "filter" as const, status: "all", tier: "all" },
    },
    {
      key: "active",
      label: "Published",
      value: data.summary.active,
      subtitle:
        data.summary.orphanedCount > 0
          ? `${data.summary.inactive} draft · ${data.summary.orphanedCount} orphaned`
          : `${data.summary.inactive} draft`,
      active:
        activeTab === "templates" &&
        query.status === "active" &&
        query.tier === "all",
      action: { kind: "filter" as const, status: "active", tier: "all" },
    },
    {
      key: "pro",
      label: "Pro Tier",
      value: data.summary.pro,
      subtitle: "Requires Grow or Pro plan",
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
      subtitle: "Catalog collections",
      active: activeTab === "categories",
      action: { kind: "tab" as const, tab: "categories" as const },
    },
  ];

  const categoryFilterOptions = [
    { value: "all", label: "All categories" },
    { value: "uncategorized", label: "Uncategorized" },
    ...data.categories.map((cat) => ({ value: cat.id, label: cat.name })),
  ];

  const unlinkedSlugSet = new Set(
    data.unlinkedManifests.map((manifest) => manifest.slug),
  );
  const catalogedSlugs = getRegisteredCodeManifests()
    .map((manifest) => manifest.slug)
    .filter((slug) => !unlinkedSlugSet.has(slug));

  return (
    <div className="space-y-4 overflow-x-clip">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="dash-title truncate">Templates</h1>
          <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-0.5">
            Curate code-driven storefront bundles, categories, thumbnails, and
            Pro access tiers.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCategoryModalTarget({ mode: "create" })}
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 inline-flex items-center gap-1.5"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New category</span>
          </button>
          <button
            type="button"
            disabled={data.unlinkedManifests.length === 0}
            title={
              data.unlinkedManifests.length === 0
                ? "All registered code manifests are already in the catalog"
                : "Register a code manifest in the catalog"
            }
            onClick={() =>
              setTemplateModalTarget({
                mode: "create",
                prefill: data.unlinkedManifests[0],
              })
            }
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-9 px-4 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Add template</span>
          </button>
        </div>
      </div>

      {/* 4-Card Interactive KPI Summary Strip */}
      <section
        aria-label="Template catalog breakdown"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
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
            className={`dash-card p-3.5 sm:p-4 text-left transition-[border-color,background-color,transform] duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
              card.active
                ? "bg-[var(--dash-ink)] border-[var(--dash-ink)]"
                : "hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
            }`}
          >
            <p
              className={`dash-overline ${
                card.active ? "!text-[var(--color-cool-stone)]" : ""
              }`}
            >
              {card.label}
            </p>
            <p
              className={`dash-metric tabular-nums mt-1 ${card.active ? "!text-white" : ""}`}
            >
              {card.value}
            </p>
            <p
              className={`text-[11px] mt-1 truncate tabular-nums ${
                card.active
                  ? "text-[var(--dash-ink-muted)]"
                  : "text-[var(--dash-ink-tertiary)]"
              }`}
            >
              {card.subtitle}
            </p>
          </button>
        ))}
      </section>

      {/* Auto-detected Unlinked Code Manifests Banner */}
      {data.unlinkedManifests.length > 0 && (
        <section
          aria-label="Unlinked code manifests"
          className="dash-card border-l-4 border-l-[var(--dash-brand)] p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[var(--dash-brand)] text-white inline-flex items-center justify-center shrink-0">
                <SparklesIcon className="w-3.5 h-3.5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                    Unlinked Code Manifests
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--dash-brand)] text-white text-[11px] font-medium tabular-nums">
                    {data.unlinkedManifests.length}
                  </span>
                </div>
                <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                  These code bundles are registered in{" "}
                  <span className="font-mono">TEMPLATE_MANIFESTS</span> and
                  ready to publish to sellers with 1 click.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[var(--dash-border)] rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
            {data.unlinkedManifests.map((manifest) => {
              const isPublishingThis = publishingSlug === manifest.slug;
              return (
                <div
                  key={manifest.slug}
                  className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                        {manifest.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-[5px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] font-mono text-[11px] text-[var(--dash-ink-secondary)]">
                        {manifest.slug}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-brand)] text-[var(--dash-brand)] text-[10.5px] font-semibold">
                        Code Registered — Ready to Publish
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-[5px] text-[10px] font-semibold uppercase tracking-[0.04em] ${
                          manifest.engineVersion === 2
                            ? "bg-[var(--dash-brand)] text-white"
                            : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                        }`}
                      >
                        {manifest.engineVersion === 2 ? "OS 2.0" : "Classic"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] text-[10.5px] font-medium">
                        {manifest.accessTier === "pro" ? "Pro" : "Free"}
                      </span>
                      <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                        v{manifest.version} · {manifest.sectionsCount} sections
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--dash-ink-secondary)] line-clamp-1">
                      {manifest.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(publishingSlug)}
                      onClick={() =>
                        setTemplateModalTarget({
                          mode: "create",
                          prefill: manifest,
                        })
                      }
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 text-[12px] inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <EditIcon className="w-3.5 h-3.5" />
                      <span>Configure</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(publishingSlug)}
                      onClick={() => void handleQuickPublishManifest(manifest)}
                      className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 text-[12px] inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {isPublishingThis ? (
                        <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <PlusIcon className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isPublishingThis ? "Publishing…" : "Publish now"}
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
          aria-label="Orphaned template records"
          className="dash-card border-l-4 border-l-[var(--dash-danger)] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-danger)] text-white inline-flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-[13.5px] font-semibold text-[var(--dash-ink)]">
                  Orphaned Database Records
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[var(--dash-danger)] text-white text-[11px] font-medium tabular-nums">
                  {data.summary.orphanedCount}
                </span>
              </div>
              <p className="text-[12px] text-[var(--dash-ink-secondary)]">
                These catalog rows no longer match a registered code bundle. Affected storefronts safely fall back to Default Template until cleaned up.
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
            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 text-[12px] shrink-0"
          >
            {query.status === "orphaned"
              ? "Show all templates"
              : `Filter orphaned (${data.summary.orphanedCount})`}
          </button>
        </section>
      )}

      {/* Main Workbench Card */}
      <section className="dash-card overflow-hidden">
        {/* Tabs Strip */}
        <div
          role="tablist"
          aria-label="Template catalog views"
          className="flex items-center gap-1 px-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface)]"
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
                className={`relative min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-3 py-3 text-[13px] font-medium border-b-2 transition-colors duration-150 cursor-pointer ${
                  selected
                    ? "border-[var(--dash-brand)] text-[var(--dash-ink)]"
                    : "border-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                <span>{tabItem.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums leading-none ${
                    selected
                      ? "bg-[var(--dash-brand)] text-white"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                  }`}
                >
                  {tabItem.count}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === "templates" ? (
          <>
            {/* Search & Filter Toolbar */}
            <div className="p-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface)] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-5 relative">
                  <FloatingLabelInput
                    type="search"
                    name="admin-template-search"
                    placeholder="Search template name, slug, or category..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    icon={<SearchIcon className="w-4 h-4" />}
                    className="pr-8 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      aria-label="Clear search"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] absolute right-2 top-1/2 -translate-y-1/2"
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="md:col-span-3">
                  <FloatingLabelSelect
                    name="admin-template-category-filter"
                    placeholder="Category"
                    value={query.categoryId}
                    onChange={(val) => applyPatch({ categoryId: String(val) })}
                    options={categoryFilterOptions}
                  />
                </div>

                <div className="md:col-span-2">
                  <FloatingLabelSelect
                    name="admin-template-tier-filter"
                    placeholder="Tier"
                    value={query.tier}
                    onChange={(val) => applyPatch({ tier: String(val) })}
                    options={[
                      { value: "all", label: "All tiers" },
                      { value: "free", label: "Free" },
                      { value: "pro", label: "Pro" },
                    ]}
                  />
                </div>

                <div className="md:col-span-2">
                  <FloatingLabelSelect
                    name="admin-template-status-filter"
                    placeholder="Status"
                    value={query.status}
                    onChange={(val) => applyPatch({ status: String(val) })}
                    options={[
                      { value: "all", label: "All statuses" },
                      { value: "active", label: "Published" },
                      { value: "inactive", label: "Draft" },
                      { value: "orphaned", label: "Orphaned in DB" },
                    ]}
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--dash-ink-tertiary)]">
                  <span className="tabular-nums">
                    Showing {data.pagination.total}{" "}
                    {data.pagination.total === 1 ? "template" : "templates"}
                  </span>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-[12px] font-medium text-[var(--dash-brand)] hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            {error && (
              <div className="p-4 border-b border-[var(--dash-border)]">
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)] flex items-center justify-between gap-3"
                >
                  <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => void fetchTemplates(query, activeTab, false)}
                    className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] shrink-0"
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
                    ? "Try adjusting or clearing your filters to view other templates."
                    : "Scaffold a code template with npm run new:template <slug>, then add it to the catalog."}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="dash-btn-secondary shadow-none h-9 px-4 mt-4"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div
                  className={`hidden md:block overflow-x-auto transition-opacity duration-150 ${
                    isLoading ? "opacity-60" : "opacity-100"
                  }`}
                >
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
                        <th className="py-2.5 px-4 dash-overline font-semibold">
                          Template
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Category
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Code Bundle
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Tier
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Status
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Stores
                        </th>
                        <th className="py-2.5 px-3 dash-overline font-semibold">
                          Updated
                        </th>
                        <th className="py-2.5 px-4 dash-overline font-semibold text-right">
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
                        const toggleActiveDisabled =
                          isToggling ||
                          isCore ||
                          (!tpl.isRegisteredInCode && !tpl.isActive);
                        const syncState = getTemplateSyncState(tpl);

                        return (
                          <tr
                            key={tpl.id}
                            className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-100"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 aspect-[4/5] rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] overflow-hidden shrink-0 flex items-center justify-center">
                                  {tpl.thumbnail ? (
                                    <img
                                      src={tpl.thumbnail}
                                      alt={tpl.name}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <LayoutTemplateIcon className="w-4 h-4 text-[var(--dash-ink-muted)]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-medium text-[var(--dash-ink)] truncate">
                                      {tpl.name}
                                    </span>
                                    {tpl.isNew && (
                                      <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-brand)] text-white text-[10px] font-semibold uppercase tracking-wide shrink-0">
                                        New
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11.5px] font-mono text-[var(--dash-ink-tertiary)] truncate">
                                    {tpl.slug}
                                  </p>
                                  {isCore && (
                                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--dash-ink-tertiary)]">
                                      <ShieldCheckIcon className="w-3 h-3 shrink-0 text-[var(--dash-success)]" />
                                      <span>Protected fallback — stays Published &amp; Free</span>
                                    </p>
                                  )}
                                  {!tpl.isRegisteredInCode && (
                                    <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--dash-danger)]">
                                      <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                                      <span>
                                        {tpl.storesCount > 0
                                          ? "Code bundle missing — stores use Default fallback"
                                          : "Code bundle missing — safe to remove"}
                                      </span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-[var(--dash-ink-secondary)] whitespace-nowrap">
                              {tpl.categoryName || "Uncategorized"}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-[5px] text-[10px] font-semibold uppercase tracking-[0.04em] ${
                                    tpl.engineVersion === 2
                                      ? "bg-[var(--dash-brand)] text-white"
                                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                                  }`}
                                >
                                  {tpl.engineVersion === 2
                                    ? "OS 2.0"
                                    : "Classic"}
                                </span>
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular-nums ${
                                    tpl.isRegisteredInCode
                                      ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)]"
                                      : "bg-[var(--dash-danger)] text-white"
                                  }`}
                                >
                                  {tpl.isRegisteredInCode
                                    ? `v${tpl.manifestVersion}`
                                    : "Missing bundle"}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={tpl.isPro}
                                disabled={isCore || isTogglingTier}
                                onClick={() => void handleToggleTier(tpl)}
                                title={
                                  isCore
                                    ? "Protected fallback template must remain Free"
                                    : `Switch to ${tpl.isPro ? "Free" : "Pro"} tier`
                                }
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                                  tpl.isPro
                                    ? "bg-[var(--dash-ink)] text-white hover:opacity-90"
                                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
                                }`}
                              >
                                {isTogglingTier && (
                                  <Loader2Icon className="w-3 h-3 animate-spin" />
                                )}
                                <span>{tpl.isPro ? "Pro" : "Free"}</span>
                              </button>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium ${syncState.className}`}
                              >
                                {syncState.label}
                              </span>
                            </td>

                            <td className="py-3 px-3 tabular-nums text-[var(--dash-ink)] whitespace-nowrap">
                              {tpl.storesCount}
                            </td>

                            <td className="py-3 px-3 tabular-nums text-[12px] text-[var(--dash-ink-tertiary)] whitespace-nowrap">
                              {formatAdminTemplateDate(tpl.updatedAt)}
                            </td>

                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTemplateModalTarget({
                                      mode: "edit",
                                      template: tpl,
                                    })
                                  }
                                  title="Edit template"
                                  aria-label={`Edit ${tpl.name}`}
                                  className="w-8 h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                                >
                                  <EditIcon className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  disabled={toggleActiveDisabled}
                                  onClick={() => void handleToggleActive(tpl)}
                                  title={
                                    isCore
                                      ? "Protected fallback template cannot be unpublished"
                                      : !tpl.isRegisteredInCode && !tpl.isActive
                                        ? "Orphaned record cannot be published without a registered code bundle"
                                        : tpl.isActive
                                          ? "Move to Draft (hide from seller gallery)"
                                          : "Publish to seller gallery"
                                  }
                                  aria-label={
                                    tpl.isActive
                                      ? `Unpublish ${tpl.name}`
                                      : `Publish ${tpl.name}`
                                  }
                                  className="w-8 h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center justify-center text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                                >
                                  {tpl.isActive ? (
                                    <EyeOffIcon className="w-3.5 h-3.5" />
                                  ) : (
                                    <EyeIcon className="w-3.5 h-3.5" />
                                  )}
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
                                      ? "Protected fallback template cannot be deleted"
                                      : tpl.storesCount > 0
                                        ? "Used by stores — move to Draft instead"
                                        : "Delete template"
                                  }
                                  aria-label={`Delete ${tpl.name}`}
                                  className="w-8 h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center text-[var(--dash-ink-secondary)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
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

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[var(--dash-border)]">
                  {data.items.map((tpl) => {
                    const isCore = tpl.slug === DEFAULT_TEMPLATE_ID;
                    const deleteDisabled = isCore || tpl.storesCount > 0;
                    const isToggling = togglingId === tpl.id;
                    const isTogglingTier = togglingTierId === tpl.id;
                    const toggleActiveDisabled =
                      isToggling ||
                      isCore ||
                      (!tpl.isRegisteredInCode && !tpl.isActive);
                    const syncState = getTemplateSyncState(tpl);

                    return (
                      <div key={tpl.id} className="p-4 space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="w-12 aspect-[4/5] rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] overflow-hidden shrink-0 flex items-center justify-center">
                            {tpl.thumbnail ? (
                              <img
                                src={tpl.thumbnail}
                                alt={tpl.name}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <LayoutTemplateIcon className="w-5 h-5 text-[var(--dash-ink-muted)]" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[13.5px] font-medium text-[var(--dash-ink)]">
                                {tpl.name}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded-[5px] text-[10px] font-semibold uppercase tracking-[0.04em] ${
                                  tpl.engineVersion === 2
                                    ? "bg-[var(--dash-brand)] text-white"
                                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)]"
                                }`}
                              >
                                {tpl.engineVersion === 2 ? "OS 2.0" : "Classic"}
                              </span>
                              {tpl.isNew && (
                                <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--dash-brand)] text-white text-[10px] font-semibold uppercase">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] font-mono text-[var(--dash-ink-tertiary)] truncate">
                              {tpl.slug} · {tpl.categoryName || "Uncategorized"}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium ${syncState.className}`}
                              >
                                {syncState.label}
                              </span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={tpl.isPro}
                                disabled={isCore || isTogglingTier}
                                onClick={() => void handleToggleTier(tpl)}
                                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1 disabled:opacity-65 ${
                                  tpl.isPro
                                    ? "bg-[var(--dash-ink)] text-white"
                                    : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] border border-[var(--dash-border-strong)]"
                                }`}
                              >
                                {isTogglingTier && (
                                  <Loader2Icon className="w-2.5 h-2.5 animate-spin" />
                                )}
                                <span>{tpl.isPro ? "Pro" : "Free"}</span>
                              </button>
                              <span className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums">
                                {tpl.storesCount}{" "}
                                {tpl.storesCount === 1 ? "store" : "stores"}
                              </span>
                            </div>

                            {isCore && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-ink-tertiary)]">
                                <ShieldCheckIcon className="w-3 h-3 shrink-0 text-[var(--dash-success)]" />
                                <span>Protected fallback — stays Published &amp; Free</span>
                              </p>
                            )}
                            {!tpl.isRegisteredInCode && (
                              <p className="pt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--dash-danger)]">
                                <AlertTriangleIcon className="w-3 h-3 shrink-0" />
                                <span>
                                  {tpl.storesCount > 0
                                    ? "Code bundle missing — stores use Default fallback"
                                    : "Code bundle missing — safe to remove"}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setTemplateModalTarget({
                                mode: "edit",
                                template: tpl,
                              })
                            }
                            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 text-[12px] inline-flex items-center gap-1.5"
                          >
                            <EditIcon className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={toggleActiveDisabled}
                            onClick={() => void handleToggleActive(tpl)}
                            className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 text-[12px] disabled:opacity-45"
                          >
                            {tpl.isActive ? "Unpublish" : "Publish"}
                          </button>
                          {!deleteDisabled && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget({
                                  type: "template",
                                  item: tpl,
                                });
                              }}
                              className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 rounded-full bg-[var(--dash-danger)] text-white text-[12px] font-medium active:scale-[0.96] transition-transform"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                <div className="px-4 py-3 border-t border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-[12px] text-[var(--dash-ink-tertiary)]">
                  <span className="tabular-nums">
                    Page {data.pagination.page} of {data.pagination.totalPages}{" "}
                    · {data.pagination.total}{" "}
                    {data.pagination.total === 1 ? "template" : "templates"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={data.pagination.page <= 1 || isLoading}
                      onClick={() =>
                        applyPatch({ page: data.pagination.page - 1 })
                      }
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 inline-flex items-center gap-1 disabled:opacity-45"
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
                      className="dash-btn-secondary shadow-none min-h-[44px] sm:min-h-0 sm:h-8 px-3 inline-flex items-center gap-1 disabled:opacity-45"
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
          <div>
            {data.categories.length === 0 ? (
              <div className="py-14 px-4 text-center flex flex-col items-center justify-center">
                <h2 className="dash-section-title">
                  No template categories yet
                </h2>
                <p className="dash-body-sm text-[var(--dash-ink-tertiary)] mt-1 max-w-sm">
                  Group your storefront templates by industry or style (e.g.
                  Fashion, Electronics, Beauty).
                </p>
                <button
                  type="button"
                  onClick={() => setCategoryModalTarget({ mode: "create" })}
                  className="dash-btn-primary shadow-none h-9 px-4 mt-4 inline-flex items-center gap-1.5"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>New category</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)]">
                {data.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-100"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-medium text-[var(--dash-ink)] truncate">
                          {cat.name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] text-[11px] font-medium tabular-nums shrink-0">
                          {cat.templatesCount}{" "}
                          {cat.templatesCount === 1 ? "template" : "templates"}
                        </span>
                      </div>
                      <p className="text-[11.5px] font-mono text-[var(--dash-ink-tertiary)] truncate">
                        {cat.slug}
                        {cat.description ? ` · ${cat.description}` : ""}
                      </p>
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
                        className="dash-btn-secondary shadow-none h-8 px-3 text-[12px] inline-flex items-center gap-1.5"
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
                        className="w-8 h-8 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white inline-flex items-center justify-center text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-150 cursor-pointer"
                        aria-label={`Delete ${cat.name} category`}
                      >
                        <Trash2Icon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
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
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0F0E0D] opacity-55"
        onClick={() => {
          if (!isDeleting) onClose();
        }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-delete-confirm-title"
        className="relative z-10 w-full max-w-md bg-[var(--dash-surface)] rounded-[16px] border border-[var(--dash-border-strong)] p-5 sm:p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger)] text-white flex items-center justify-center shrink-0">
              <Trash2Icon className="w-4 h-4" />
            </div>
            <h2
              id="admin-delete-confirm-title"
              className="dash-section-title truncate"
            >
              {target.type === "template"
                ? "Delete template?"
                : "Delete template category?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close confirmation"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <p className="mb-5 dash-body-sm text-[var(--dash-ink-secondary)]">
          {target.type === "template" ? (
            <>
              Are you sure you want to permanently remove{" "}
              <strong className="font-medium text-[var(--dash-ink)]">
                {target.item.name}
              </strong>
              ? This action cannot be undone.
            </>
          ) : (
            <>
              Are you sure you want to delete{" "}
              <strong className="font-medium text-[var(--dash-ink)]">
                {target.item.name}
              </strong>
              ? Any assigned templates will become Uncategorized.
            </>
          )}
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)]"
          >
            <p className="text-[12.5px] font-medium text-[var(--dash-ink)]">
              {error}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-1">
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
            className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-[var(--dash-danger)] text-white text-[13px] font-medium hover:opacity-90 active:scale-[0.96] transition-[opacity,transform] duration-150 inline-flex items-center gap-2 disabled:opacity-50"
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
