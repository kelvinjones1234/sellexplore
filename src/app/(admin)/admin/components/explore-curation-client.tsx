"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfirmationModal from "@/src/components/confirmation-modal";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import {
  ArrowUpRightIcon,
  ChevronDownIcon,
  EditIcon,
  ExploreGridIcon,
  EyeIcon,
  EyeOffIcon,
  PackageIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  StoreIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type {
  AdminExploreBannerDTO,
  AdminExploreCategoryDTO,
  AdminSpotlightData,
  ExploreConfigDTO,
} from "@/src/lib/admin/explore-shared";
import type { UserRole } from "@/src/lib/auth/roles";
import { getProductUrl, getStoreUrl } from "@/src/lib/site";
import ExploreCategoryModal, {
  type ExploreCategoryModalTarget,
} from "./explore-category-modal";
import ExploreLayoutTab from "./explore-layout-tab";
import ExploreBannersTab from "./explore-banners-tab";
import ExploreSeoTab from "./explore-seo-tab";

export type ExploreAdminTab =
  | "layout"
  | "categories"
  | "spotlight"
  | "banners"
  | "seo";

interface ExploreCurationClientProps {
  initialTab: ExploreAdminTab;
  initialConfig: ExploreConfigDTO;
  initialCategories: AdminExploreCategoryDTO[];
  initialSpotlight: AdminSpotlightData;
  initialBanners: AdminExploreBannerDTO[];
  actorRole: UserRole;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function formatPrice(value: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₦0";
  return `₦${num.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

export default function ExploreCurationClient({
  initialTab,
  initialConfig,
  initialCategories,
  initialSpotlight,
  initialBanners,
  actorRole,
}: ExploreCurationClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isSuperAdmin = actorRole === "SUPER_ADMIN";

  const [activeTab, setActiveTab] = useState<ExploreAdminTab>(initialTab);
  const [config, setConfig] = useState<ExploreConfigDTO>(initialConfig);
  const [categories, setCategories] =
    useState<AdminExploreCategoryDTO[]>(initialCategories);
  const [spotlight, setSpotlight] =
    useState<AdminSpotlightData>(initialSpotlight);

  const [categoryModalTarget, setCategoryModalTarget] =
    useState<ExploreCategoryModalTarget>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminExploreCategoryDTO | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [productSearch, setProductSearch] = useState("");
  const [storeSearch, setStoreSearch] = useState("");
  const [pinProductId, setPinProductId] = useState("");
  const [pinStoreId, setPinStoreId] = useState("");
  const [productUntilDrafts, setProductUntilDrafts] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      initialSpotlight.products.map((p) => [
        p.id,
        toDateInputValue(p.featuredUntil),
      ]),
    ),
  );
  const [storeUntilDrafts, setStoreUntilDrafts] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      initialSpotlight.stores.map((s) => [
        s.id,
        toDateInputValue(s.featuredUntil),
      ]),
    ),
  );

  const filteredEligibleProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return spotlight.eligibleProducts;
    return spotlight.eligibleProducts.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.secondary.toLowerCase().includes(q),
    );
  }, [spotlight.eligibleProducts, productSearch]);

  const filteredEligibleStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    if (!q) return spotlight.eligibleStores;
    return spotlight.eligibleStores.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.secondary.toLowerCase().includes(q),
    );
  }, [spotlight.eligibleStores, storeSearch]);

  const switchTab = (nextTab: ExploreAdminTab) => {
    setActiveTab(nextTab);
    router.replace(`/admin/explore?tab=${nextTab}`, { scroll: false });
  };

  const refreshSpotlight = async () => {
    const res = await fetch("/api/admin/explore/spotlight", {
      cache: "no-store",
    });
    if (!res.ok) return;
    const next = (await res.json()) as AdminSpotlightData;
    setSpotlight(next);
    setProductUntilDrafts(
      Object.fromEntries(
        next.products.map((p) => [p.id, toDateInputValue(p.featuredUntil)]),
      ),
    );
    setStoreUntilDrafts(
      Object.fromEntries(
        next.stores.map((s) => [s.id, toDateInputValue(s.featuredUntil)]),
      ),
    );
  };

  const handleToggleCategoryActive = async (cat: AdminExploreCategoryDTO) => {
    if (!isSuperAdmin) return;
    setBusyKey(`cat-${cat.id}`);
    try {
      const res = await fetch(`/api/admin/explore/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !cat.isActive }),
      });
      const payload = (await res.json().catch(() => null)) as {
        category?: AdminExploreCategoryDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.category) {
        throw new Error(payload?.error || "Unable to update category.");
      }
      setCategories((prev) =>
        prev.map((item) => (item.id === cat.id ? payload.category! : item)),
      );
      showToast(
        payload.category.isActive ? "Category visible" : "Category hidden",
        `${cat.name} has been updated on Explore.`,
        "success",
      );
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update category.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    if (!isSuperAdmin) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;

    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updatedList = reordered.map((c, idx) => ({ ...c, sortOrder: idx }));
    const previous = categories;

    setCategories(updatedList);
    setBusyKey("cat-reorder");

    try {
      const res = await fetch("/api/admin/explore/categories/reorder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderedIds: updatedList.map((c) => c.id) }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to reorder categories.");
      }
      showToast("Order saved", "Explore category order updated.", "success");
    } catch (err) {
      setCategories(previous);
      showToast(
        "Reorder failed",
        err instanceof Error ? err.message : "Unable to reorder categories.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(
        `/api/admin/explore/categories/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to delete category.");
      }
      setCategories((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      showToast(
        "Category deleted",
        `${deleteTarget.name} was removed from Explore.`,
        "success",
      );
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete category.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleMoveSpotlight = async (
    entity: "product" | "store",
    index: number,
    direction: -1 | 1,
  ) => {
    if (!isSuperAdmin) return;
    const list = entity === "product" ? spotlight.products : spotlight.stores;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const reordered = [...list];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setBusyKey(`reorder-${entity}`);
    try {
      const res = await fetch("/api/admin/explore/spotlight", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          target: "reorder",
          entity,
          orderedIds: reordered.map((item) => item.id),
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to reorder Spotlight.");
      }
      await refreshSpotlight();
      showToast(
        "Spotlight order saved",
        `Updated ${entity} Spotlight placement order.`,
        "success",
      );
    } catch (err) {
      showToast(
        "Reorder failed",
        err instanceof Error ? err.message : "Unable to reorder Spotlight.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSpotlightMutation = async (
    target: "product" | "store",
    id: string,
    body: {
      isFeatured: boolean;
      featuredOrder?: number | null;
      featuredUntil?: string | null;
    },
    successTitle: string,
  ) => {
    if (!isSuperAdmin) return;
    setBusyKey(`${target}-${id}`);
    try {
      const res = await fetch("/api/admin/explore/spotlight", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target, id, ...body }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to update Spotlight.");
      }
      await refreshSpotlight();
      showToast(successTitle, "Explore Spotlight updated.", "success");
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update Spotlight.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const liveProductsCount = spotlight.products.filter(
    (p) => !p.isExpired && !p.store.suspendedAt,
  ).length;
  const expiredProductsCount = spotlight.products.filter(
    (p) => p.isExpired,
  ).length;
  const liveStoresCount = spotlight.stores.filter(
    (s) => !s.isExpired && !s.suspendedAt && !s.maintenanceMode,
  ).length;
  const hiddenStoresCount = spotlight.stores.filter(
    (s) => s.suspendedAt || s.maintenanceMode || s.isExpired,
  ).length;

  const tabs: { id: ExploreAdminTab; label: string }[] = [
    { id: "layout", label: "Hero & Layout" },
    { id: "categories", label: `Categories (${categories.length})` },
    {
      id: "spotlight",
      label: `Spotlight (${spotlight.products.length + spotlight.stores.length})`,
    },
    { id: "banners", label: `Banners (${initialBanners.length})` },
    { id: "seo", label: "SEO & Settings" },
  ];

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label="Explore console sections"
          className="inline-flex items-center flex-wrap gap-1 p-1 rounded-[16px] sm:rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--dash-shadow-card)]"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => switchTab(tab.id)}
              className={`h-9 px-3.5 rounded-full text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[var(--dash-brand)] text-[var(--dash-on-brand)] shadow-[var(--dash-shadow-brand)]"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "categories" && isSuperAdmin && (
          <button
            type="button"
            onClick={() => setCategoryModalTarget({ mode: "create" })}
            className="dash-btn-primary inline-flex items-center gap-1.5 h-9 px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>New category</span>
          </button>
        )}
      </div>

      {/* Hero & Layout Tab */}
      {activeTab === "layout" && (
        <ExploreLayoutTab
          key={config.updatedAt ?? "layout"}
          config={config}
          categories={categories}
          isSuperAdmin={isSuperAdmin}
          onSaved={setConfig}
        />
      )}

      {/* Categories Tab */}
      {activeTab === "categories" && (
        <div className="dash-card overflow-hidden">
          {categories.length === 0 ? (
            <div className="p-8 sm:p-10 text-center">
              <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
                <ExploreGridIcon className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <p className="dash-item-title">No Explore categories yet</p>
              <p className="dash-body-sm mt-1">
                Create curated categories to organize pills on the public
                Explore page.
              </p>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setCategoryModalTarget({ mode: "create" })}
                  className="dash-btn-primary mt-4 h-9 px-4 text-[13px]"
                >
                  Create first category
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-[var(--dash-border)]">
              {categories.map((cat, idx) => {
                const isBusy =
                  busyKey === `cat-${cat.id}` || busyKey === "cat-reorder";

                return (
                  <div
                    key={cat.id}
                    className="p-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-[background-color] duration-150"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      {isSuperAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || isBusy}
                            onClick={() => void handleMoveCategory(idx, -1)}
                            aria-label={`Move ${cat.name} up`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4 rotate-180"
                              strokeWidth={1.75}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={idx === categories.length - 1 || isBusy}
                            onClick={() => void handleMoveCategory(idx, 1)}
                            aria-label={`Move ${cat.name} down`}
                            className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ChevronDownIcon
                              className="w-4 h-4"
                              strokeWidth={1.75}
                            />
                          </button>
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                            #{idx + 1}
                          </span>
                          <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                            {cat.name}
                          </p>
                          <span className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)]">
                            /{cat.slug}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                              cat.isActive
                                ? "text-[var(--dash-success)] border-[var(--dash-success-border)]"
                                : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]"
                            }`}
                          >
                            {cat.isActive ? "Active" : "Hidden"}
                          </span>
                        </div>
                        {cat.description && (
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:shrink-0">
                      <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums mr-1">
                        {cat.productsCount} mapped
                      </span>

                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleCategoryActive(cat)}
                            className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12px] disabled:opacity-50"
                          >
                            {cat.isActive ? (
                              <>
                                <EyeOffIcon
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.6}
                                />
                                <span>Hide</span>
                              </>
                            ) : (
                              <>
                                <EyeIcon
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.6}
                                />
                                <span>Show</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              setCategoryModalTarget({
                                mode: "edit",
                                category: cat,
                              })
                            }
                            className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-3 text-[12px] disabled:opacity-50"
                          >
                            <EditIcon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.6}
                            />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(cat);
                            }}
                            aria-label={`Delete ${cat.name}`}
                            className="dash-btn-secondary inline-flex items-center justify-center w-8 h-8 p-0 text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                          >
                            <Trash2Icon
                              className="w-3.5 h-3.5"
                              strokeWidth={1.6}
                            />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Spotlight Placements Tab */}
      {activeTab === "spotlight" && (
        <div className="space-y-5">
          {/* Preview Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="dash-card p-3.5">
              <p className="dash-overline">Live Products</p>
              <p className="dash-metric mt-1">{liveProductsCount}</p>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 tabular-nums">
                {expiredProductsCount} expired / {config.maxSpotlightProducts}{" "}
                max shown
              </p>
            </div>
            <div className="dash-card p-3.5">
              <p className="dash-overline">Live Stores</p>
              <p className="dash-metric mt-1">{liveStoresCount}</p>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 tabular-nums">
                {hiddenStoresCount} paused/expired / {config.maxFeaturedStores}{" "}
                max shown
              </p>
            </div>
            <div className="dash-card p-3.5">
              <p className="dash-overline">Auto-Backfill</p>
              <p className="text-[14px] font-semibold text-[var(--dash-ink)] mt-1.5">
                Stores: {config.autoBackfillStores ? "On" : "Off"} · Products:{" "}
                {config.autoBackfillProducts ? "On" : "Off"}
              </p>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
                Configurable in Hero &amp; Layout tab
              </p>
            </div>
            <div className="dash-card p-3.5">
              <p className="dash-overline">Moderation Guardrail</p>
              <p className="text-[13px] font-semibold text-[var(--dash-success)] mt-1.5">
                Suspended &amp; Unlisted Excluded
              </p>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
                Maintenance stores excluded live
              </p>
            </div>
          </div>

          {/* Pinned Products */}
          <section className="dash-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="dash-section-title flex items-center gap-2">
                  <SparklesIcon
                    className="w-4 h-4 text-[var(--dash-brand)]"
                    strokeWidth={1.75}
                  />
                  <span>Spotlight Products ({spotlight.products.length})</span>
                </h2>
                <p className="dash-body-sm mt-0.5">
                  Pinned live products displayed in the Explore hero
                  constellation and Spotlight grid.
                </p>
              </div>

              {isSuperAdmin && spotlight.eligibleProducts.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="w-full sm:w-44">
                    <FloatingLabelInput
                      name="spotlightProductFilter"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Filter live items..."
                      icon={<SearchIcon className="w-3.5 h-3.5" />}
                      margin="mb-0"
                    />
                  </div>
                  <div className="w-full sm:w-64">
                    <FloatingLabelSelect
                      name="pinProductId"
                      value={pinProductId}
                      onChange={(val) => setPinProductId(String(val))}
                      placeholder="Select live product to pin"
                      margin="mb-0"
                      options={[
                        {
                          value: "",
                          label: `Select product (${filteredEligibleProducts.length})...`,
                        },
                        ...filteredEligibleProducts.map((p) => ({
                          value: p.id,
                          label: `${p.label} — ${p.secondary}`,
                        })),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!pinProductId || busyKey !== null}
                    onClick={() => {
                      const targetId = pinProductId;
                      setPinProductId("");
                      void handleSpotlightMutation(
                        "product",
                        targetId,
                        {
                          isFeatured: true,
                          featuredOrder: spotlight.products.length,
                        },
                        "Product pinned",
                      );
                    }}
                    className="dash-btn-primary h-10 px-4 text-[12.5px] shrink-0 disabled:opacity-50"
                  >
                    Pin
                  </button>
                </div>
              )}
            </div>

            {spotlight.products.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-center dash-body-sm">
                No products are currently pinned to Explore Spotlight.
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)] border border-[var(--dash-border)] rounded-[12px] overflow-hidden">
                {spotlight.products.map((product, idx) => {
                  const isBusy =
                    busyKey === `product-${product.id}` ||
                    busyKey === "reorder-product";
                  const draftUntil = productUntilDrafts[product.id] ?? "";

                  return (
                    <div
                      key={product.id}
                      className="p-3.5 bg-[var(--dash-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isSuperAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0 || isBusy}
                              onClick={() =>
                                void handleMoveSpotlight("product", idx, -1)
                              }
                              aria-label={`Move ${product.name} up`}
                              className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronDownIcon
                                className="w-4 h-4 rotate-180"
                                strokeWidth={1.75}
                              />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === spotlight.products.length - 1 || isBusy
                              }
                              onClick={() =>
                                void handleMoveSpotlight("product", idx, 1)
                              }
                              aria-label={`Move ${product.name} down`}
                              className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronDownIcon
                                className="w-4 h-4"
                                strokeWidth={1.75}
                              />
                            </button>
                          </div>
                        )}

                        <div className="w-10 h-10 rounded-[8px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 shrink-0 overflow-hidden flex items-center justify-center">
                          {product.thumbnail ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.thumbnail}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <PackageIcon
                              className="w-4 h-4 text-[var(--dash-ink-muted)]"
                              strokeWidth={1.6}
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                              #{idx + 1}
                            </span>
                            <a
                              href={getProductUrl(
                                product.store.slug,
                                product.slug,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[13px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] inline-flex items-center gap-1 truncate"
                            >
                              <span className="truncate">{product.name}</span>
                              <ArrowUpRightIcon className="w-3 h-3 shrink-0" />
                            </a>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                product.store.suspendedAt
                                  ? "text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                                  : product.isExpired
                                    ? "text-[var(--dash-warning)] border-[var(--dash-border)]"
                                    : "text-[var(--dash-success)] border-[var(--dash-success-border)]"
                              }`}
                            >
                              {product.store.suspendedAt
                                ? "Store Suspended"
                                : product.isExpired
                                  ? "Expired"
                                  : "Live"}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate tabular-nums">
                            <Link
                              href={`/admin/stores/${product.store.id}`}
                              className="hover:underline"
                            >
                              {product.store.storeName}
                            </Link>{" "}
                            · {formatPrice(product.price)}
                            {product.exploreCategory
                              ? ` · ${product.exploreCategory.name}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      {isSuperAdmin && (
                        <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                          <input
                            type="date"
                            aria-label={`Spotlight expiry for ${product.name}`}
                            value={draftUntil}
                            disabled={isBusy}
                            onChange={(e) =>
                              setProductUntilDrafts((prev) => ({
                                ...prev,
                                [product.id]: e.target.value,
                              }))
                            }
                            className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-2.5 text-[12px] tabular-nums text-[var(--dash-ink)]"
                          />

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleSpotlightMutation(
                                "product",
                                product.id,
                                {
                                  isFeatured: true,
                                  featuredOrder: product.featuredOrder ?? idx,
                                  featuredUntil: draftUntil || null,
                                },
                                "Expiry saved",
                              )
                            }
                            className="dash-btn-secondary h-9 px-3 text-[12px] disabled:opacity-50"
                          >
                            Save date
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleSpotlightMutation(
                                "product",
                                product.id,
                                { isFeatured: false },
                                "Product unpinned",
                              )
                            }
                            className="dash-btn-secondary h-9 px-3 text-[12px] text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                          >
                            Unpin
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pinned Stores */}
          <section className="dash-card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="dash-section-title flex items-center gap-2">
                  <StoreIcon
                    className="w-4 h-4 text-[var(--dash-brand)]"
                    strokeWidth={1.75}
                  />
                  <span>Spotlight Stores ({spotlight.stores.length})</span>
                </h2>
                <p className="dash-body-sm mt-0.5">
                  Featured stores displayed in the Explore Featured Stores rail
                  and directory.
                </p>
              </div>

              {isSuperAdmin && spotlight.eligibleStores.length > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="w-full sm:w-44">
                    <FloatingLabelInput
                      name="spotlightStoreFilter"
                      value={storeSearch}
                      onChange={(e) => setStoreSearch(e.target.value)}
                      placeholder="Filter active stores..."
                      icon={<SearchIcon className="w-3.5 h-3.5" />}
                      margin="mb-0"
                    />
                  </div>
                  <div className="w-full sm:w-64">
                    <FloatingLabelSelect
                      name="pinStoreId"
                      value={pinStoreId}
                      onChange={(val) => setPinStoreId(String(val))}
                      placeholder="Select store to feature"
                      margin="mb-0"
                      options={[
                        {
                          value: "",
                          label: `Select store (${filteredEligibleStores.length})...`,
                        },
                        ...filteredEligibleStores.map((s) => ({
                          value: s.id,
                          label: `${s.label} (${s.secondary})`,
                        })),
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={!pinStoreId || busyKey !== null}
                    onClick={() => {
                      const targetId = pinStoreId;
                      setPinStoreId("");
                      void handleSpotlightMutation(
                        "store",
                        targetId,
                        {
                          isFeatured: true,
                          featuredOrder: spotlight.stores.length,
                        },
                        "Store pinned",
                      );
                    }}
                    className="dash-btn-primary h-10 px-4 text-[12.5px] shrink-0 disabled:opacity-50"
                  >
                    Pin
                  </button>
                </div>
              )}
            </div>

            {spotlight.stores.length === 0 ? (
              <div className="p-6 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-center dash-body-sm">
                No stores are currently featured in Explore Spotlight.
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)] border border-[var(--dash-border)] rounded-[12px] overflow-hidden">
                {spotlight.stores.map((store, idx) => {
                  const isBusy =
                    busyKey === `store-${store.id}` ||
                    busyKey === "reorder-store";
                  const draftUntil = storeUntilDrafts[store.id] ?? "";

                  return (
                    <div
                      key={store.id}
                      className="p-3.5 bg-[var(--dash-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isSuperAdmin && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0 || isBusy}
                              onClick={() =>
                                void handleMoveSpotlight("store", idx, -1)
                              }
                              aria-label={`Move ${store.storeName} up`}
                              className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronDownIcon
                                className="w-4 h-4 rotate-180"
                                strokeWidth={1.75}
                              />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === spotlight.stores.length - 1 || isBusy
                              }
                              onClick={() =>
                                void handleMoveSpotlight("store", idx, 1)
                              }
                              aria-label={`Move ${store.storeName} down`}
                              className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ChevronDownIcon
                                className="w-4 h-4"
                                strokeWidth={1.75}
                              />
                            </button>
                          </div>
                        )}

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                              #{idx + 1}
                            </span>
                            <Link
                              href={`/admin/stores/${store.id}`}
                              className="text-[13px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate"
                            >
                              {store.storeName}
                            </Link>
                            <a
                              href={getStoreUrl(store.slug)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)]"
                            >
                              <span>/{store.slug}</span>
                              <ArrowUpRightIcon className="w-3 h-3" />
                            </a>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                store.suspendedAt
                                  ? "text-[var(--dash-danger)] border-[var(--dash-danger-border)]"
                                  : store.maintenanceMode
                                    ? "text-[var(--dash-warning)] border-[var(--dash-border)]"
                                    : store.isExpired
                                      ? "text-[var(--dash-warning)] border-[var(--dash-border)]"
                                      : "text-[var(--dash-success)] border-[var(--dash-success-border)]"
                              }`}
                            >
                              {store.suspendedAt
                                ? "Suspended"
                                : store.maintenanceMode
                                  ? "Maintenance"
                                  : store.isExpired
                                    ? "Expired"
                                    : "Live"}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                            {store.nicheName} · {store.productsCount} live
                            products
                          </p>
                        </div>
                      </div>

                      {isSuperAdmin && (
                        <div className="flex items-center gap-2 flex-wrap lg:shrink-0">
                          <input
                            type="date"
                            aria-label={`Spotlight expiry for ${store.storeName}`}
                            value={draftUntil}
                            disabled={isBusy}
                            onChange={(e) =>
                              setStoreUntilDrafts((prev) => ({
                                ...prev,
                                [store.id]: e.target.value,
                              }))
                            }
                            className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-2.5 text-[12px] tabular-nums text-[var(--dash-ink)]"
                          />

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleSpotlightMutation(
                                "store",
                                store.id,
                                {
                                  isFeatured: true,
                                  featuredOrder: store.featuredOrder ?? idx,
                                  featuredUntil: draftUntil || null,
                                },
                                "Expiry saved",
                              )
                            }
                            className="dash-btn-secondary h-9 px-3 text-[12px] disabled:opacity-50"
                          >
                            Save date
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleSpotlightMutation(
                                "store",
                                store.id,
                                { isFeatured: false },
                                "Store unpinned",
                              )
                            }
                            className="dash-btn-secondary h-9 px-3 text-[12px] text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                          >
                            Unpin
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Banners Tab */}
      {activeTab === "banners" && (
        <ExploreBannersTab
          initialBanners={initialBanners}
          isSuperAdmin={isSuperAdmin}
        />
      )}

      {/* SEO & Settings Tab */}
      {activeTab === "seo" && (
        <ExploreSeoTab
          key={`seo-${config.updatedAt ?? "default"}`}
          config={config}
          isSuperAdmin={isSuperAdmin}
          onSaved={setConfig}
        />
      )}

      <ExploreCategoryModal
        target={categoryModalTarget}
        onClose={() => setCategoryModalTarget(null)}
        onSaved={(mode, saved) => {
          setCategories((prev) =>
            mode === "create"
              ? [...prev, saved]
              : prev.map((c) => (c.id === saved.id ? saved : c)),
          );
          showToast(
            mode === "create" ? "Category created" : "Category updated",
            `${saved.name} is saved.`,
            "success",
          );
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDeleteCategory()}
        title="Delete Explore category"
        description={
          deleteTarget ? (
            <>
              Delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.name}
              </span>
              ? Products mapped to it will revert to their store&apos;s default
              niche.
            </>
          ) : (
            ""
          )
        }
        confirmText="Delete category"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </div>
  );
}
