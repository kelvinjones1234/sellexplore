"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import PageLoader from "@/src/components/page-loader";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreHorizontalIcon,
  PackageIcon,
  SearchIcon,
  SparklesIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type {
  AdminProductFilterOptions,
  AdminProductListItem,
  ComputedProductStatus,
  QueryAdminProductsResult,
} from "@/src/lib/admin/products";
import { getProductUrl } from "@/src/lib/site";
import UnlistProductModal from "./unlist-product-modal";
import FeatureProductModal, {
  type FeatureProductTarget,
} from "./feature-product-modal";

const subscribeHydration = () => () => {};

interface InitialProductQuery {
  q: string;
  status: string;
  featured: string;
  category: string;
  store: string;
  page: number;
}

interface ProductsModerationClientProps {
  initialData: QueryAdminProductsResult;
  filterOptions: AdminProductFilterOptions;
  initialQuery: InitialProductQuery;
  canCurate: boolean;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "listed", label: "Listed" },
  { value: "draft", label: "Draft" },
  { value: "admin_unlisted", label: "Admin Unlisted" },
];

const FEATURED_OPTIONS = [
  { value: "all", label: "All placements" },
  { value: "featured", label: "Featured" },
  { value: "not_featured", label: "Not Featured" },
];

function getStatusBadge(status: ComputedProductStatus): {
  label: string;
  classes: string;
} {
  if (status === "admin_unlisted") {
    return {
      label: "Admin Unlisted",
      classes: "bg-[var(--dash-danger)] text-white border-transparent",
    };
  }
  if (status === "draft") {
    return {
      label: "Draft",
      classes:
        "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
    };
  }
  return {
    label: "Listed",
    classes: "bg-[var(--dash-success)] text-white border-transparent",
  };
}

function formatPrice(value: string): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "₦0";
  return `₦${num.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);
}

function buildQueryString(q: InitialProductQuery): string {
  const params = new URLSearchParams();
  if (q.q) params.set("q", q.q);
  if (q.status && q.status !== "all") params.set("status", q.status);
  if (q.featured && q.featured !== "all") params.set("featured", q.featured);
  if (q.category && q.category !== "all") params.set("category", q.category);
  if (q.store && q.store !== "all") params.set("store", q.store);
  if (q.page > 1) params.set("page", String(q.page));
  return params.toString();
}

export default function ProductsModerationClient({
  initialData,
  filterOptions,
  initialQuery,
  canCurate,
}: ProductsModerationClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [data, setData] = useState<QueryAdminProductsResult>(initialData);
  const [query, setQuery] = useState<InitialProductQuery>(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery.q);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{
    product: AdminProductListItem;
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);
  const [unlistTarget, setUnlistTarget] = useState<{
    id: string;
    name: string;
    slug: string;
    storeName: string;
  } | null>(null);
  const [featureTarget, setFeatureTarget] =
    useState<FeatureProductTarget | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isFirstRenderRef = useRef(true);

  const categoryOptions = useMemo(
    () => [
      { value: "all", label: "All categories" },
      ...filterOptions.categories.map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ],
    [filterOptions.categories],
  );

  const storeOptions = useMemo(
    () => [
      { value: "all", label: "All stores" },
      ...filterOptions.stores.map((s) => ({
        value: s.id,
        label: `${s.storeName} (/${s.slug})`,
      })),
    ],
    [filterOptions.stores],
  );

  const fetchProducts = useCallback(
    async (nextQuery: InitialProductQuery, syncUrl = true) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      const qs = buildQueryString(nextQuery);
      if (syncUrl) {
        router.replace(qs ? `/admin/products?${qs}` : "/admin/products", {
          scroll: false,
        });
      }

      try {
        const res = await fetch(
          qs ? `/api/admin/products?${qs}` : "/api/admin/products",
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          const payload = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "Failed to load products.");
        }
        const result = (await res.json()) as QueryAdminProductsResult;
        setData(result);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Failed to load products.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [router],
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      setQuery((prev) => {
        if (prev.q === trimmed) return prev;
        const next: InitialProductQuery = { ...prev, q: trimmed, page: 1 };
        void fetchProducts(next);
        return next;
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, fetchProducts]);

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-product-action-menu]") ||
        target?.closest("[data-product-menu-trigger]")
      ) {
        return;
      }
      setOpenMenu(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    const handleReposition = () => {
      setOpenMenu(null);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [openMenu]);

  const applyPatch = (patch: Partial<InitialProductQuery>) => {
    const next: InitialProductQuery = {
      ...query,
      ...patch,
      page: patch.page ?? 1,
    };
    setQuery(next);
    void fetchProducts(next);
  };

  const resetFilters = () => {
    const cleared: InitialProductQuery = {
      q: "",
      status: "all",
      featured: "all",
      category: "all",
      store: "all",
      page: 1,
    };
    setSearchInput("");
    setQuery(cleared);
    void fetchProducts(cleared);
  };

  const handleRelist = async (product: AdminProductListItem) => {
    setPendingActionId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${product.id}/relist`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to relist product.");
      }
      showToast(
        "Product relisted",
        `${product.name} is no longer admin-unlisted.`,
        "success",
      );
      void fetchProducts(query, false);
    } catch (err) {
      showToast(
        "Relist failed",
        err instanceof Error ? err.message : "Unable to relist product.",
        "error",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const handleQuickUnpin = async (product: AdminProductListItem) => {
    setPendingActionId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${product.id}/feature`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isFeatured: false }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to unpin product.");
      }
      showToast(
        "Removed from Spotlight",
        `${product.name} was unpinned from Explore Spotlight.`,
        "success",
      );
      void fetchProducts(query, false);
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to unpin product.",
        "error",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const openFeatureModal = (product: AdminProductListItem) => {
    setFeatureTarget({
      id: product.id,
      name: product.name,
      storeName: product.store.storeName,
      isFeatured: product.isFeatured,
      featuredOrder: product.featuredOrder,
      featuredUntil: product.featuredUntil,
      exploreCategoryId: product.exploreCategory?.id ?? null,
    });
  };

  const toggleRowMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    product: AdminProductListItem,
  ) => {
    if (openMenu?.product.id === product.id) {
      setOpenMenu(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 200;
    const estimatedHeight = canCurate ? 176 : 112;
    const openUpward =
      window.innerHeight - rect.bottom < estimatedHeight + 12 &&
      rect.top > estimatedHeight + 12;

    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12),
    );

    setOpenMenu({ product, top, left, openUpward });
  };

  const hasActiveFilters = Boolean(
    query.q ||
      (query.status && query.status !== "all") ||
      (query.featured && query.featured !== "all") ||
      (query.category && query.category !== "all") ||
      (query.store && query.store !== "all"),
  );

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="dash-card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <FloatingLabelInput
            name="q"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Title, slug, ID, or store"
            icon={<SearchIcon strokeWidth={1.6} />}
          />

          <FloatingLabelSelect
            name="status"
            value={query.status}
            onChange={(val) => applyPatch({ status: String(val), page: 1 })}
            placeholder="Status"
            options={STATUS_OPTIONS}
          />

          <FloatingLabelSelect
            name="featured"
            value={query.featured}
            onChange={(val) => applyPatch({ featured: String(val), page: 1 })}
            placeholder="Spotlight"
            options={FEATURED_OPTIONS}
          />

          <FloatingLabelSelect
            name="category"
            value={query.category}
            onChange={(val) => applyPatch({ category: String(val), page: 1 })}
            placeholder="Category"
            options={categoryOptions}
          />

          <FloatingLabelSelect
            name="store"
            value={query.store}
            onChange={(val) => applyPatch({ store: String(val), page: 1 })}
            placeholder="Store"
            options={storeOptions}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="dash-caption tabular-nums">
            {data.pagination.total}{" "}
            {data.pagination.total === 1 ? "product" : "products"}
            {hasActiveFilters ? " matching filters" : " total"}
          </p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="dash-btn-secondary h-8 px-3 text-[12px]"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="dash-card p-4 bg-[var(--dash-surface)] border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--dash-danger)]">
            <AlertCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void fetchProducts(query, false)}
            className="dash-btn-secondary h-8 px-3 text-[12px] shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading / Empty / Data */}
      {isLoading ? (
        <div className="dash-card overflow-hidden">
          <PageLoader
            message="Loading products directory..."
            className="min-h-[280px] bg-transparent"
          />
        </div>
      ) : data.items.length === 0 ? (
        <div className="dash-card p-8 sm:p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
            <PackageIcon className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <p className="dash-item-title">No products found</p>
          <p className="dash-body-sm mt-1">
            {hasActiveFilters
              ? "Adjust your search or status, Spotlight, category, and store filters."
              : "Vendor catalog items will appear here once created."}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="dash-btn-secondary mt-4 h-9 px-4 text-[12.5px]"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block dash-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                  <tr>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Product
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Store
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Category &amp; Price
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Status
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Created
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {data.items.map((product) => {
                    const statusBadge = getStatusBadge(product.status);
                    const isBusy = pendingActionId === product.id;
                    const effectivePrice =
                      product.discountPrice &&
                      Number(product.discountPrice) > 0 &&
                      Number(product.discountPrice) < Number(product.price)
                        ? product.discountPrice
                        : product.price;
                    const liveUrl = getProductUrl(
                      product.store.slug,
                      product.slug,
                    );

                    return (
                      <tr
                        key={product.id}
                        className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                      >
                        <td className="px-4 py-3 align-top min-w-[240px]">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] shrink-0 overflow-hidden flex items-center justify-center">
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
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[13px] font-medium text-[var(--dash-ink)] truncate max-w-[210px]">
                                  {product.name}
                                </span>
                                {product.isFeatured && (
                                  <span
                                    title={
                                      product.isSpotlightActive
                                        ? "Active Spotlight placement"
                                        : "Spotlight placement expired"
                                    }
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
                                      product.isSpotlightActive
                                        ? "bg-[var(--dash-brand)] text-white border-transparent"
                                        : "bg-[var(--dash-warning)] text-white border-transparent"
                                    }`}
                                  >
                                    <SparklesIcon
                                      className="w-3 h-3"
                                      strokeWidth={1.75}
                                    />
                                    <span>
                                      {product.isSpotlightActive
                                        ? "Featured"
                                        : "Expired"}
                                    </span>
                                  </span>
                                )}
                              </div>

                              <a
                                href={liveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] mt-0.5"
                              >
                                <span className="truncate max-w-[210px]">
                                  /{product.store.slug}/p/{product.slug}
                                </span>
                                <ArrowUpRightIcon
                                  className="w-3 h-3 shrink-0"
                                  strokeWidth={1.75}
                                />
                              </a>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top min-w-[160px]">
                          <Link
                            href={`/admin/stores/${product.store.id}`}
                            className="text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors block truncate max-w-[180px]"
                          >
                            {product.store.storeName}
                          </Link>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)]">
                              /{product.store.slug}
                            </span>
                            {product.store.suspendedAt && (
                              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[var(--dash-danger)] text-white border border-transparent">
                                Suspended
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <p className="text-[13px] font-semibold text-[var(--dash-ink)] tabular-nums">
                            {formatPrice(effectivePrice)}
                          </p>
                          <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate max-w-[160px] mt-0.5">
                            {product.exploreCategory?.name ||
                              product.category.name}
                          </p>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <span
                            title={product.adminUnlistedReason || undefined}
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${statusBadge.classes}`}
                          >
                            {statusBadge.label}
                          </span>
                          {product.adminUnlistedAt &&
                            product.adminUnlistedReason && (
                              <p className="text-[11px] text-[var(--dash-danger)] truncate max-w-[160px] mt-1">
                                {product.adminUnlistedReason}
                              </p>
                            )}
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                            {formatDate(product.createdAt)}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            data-product-menu-trigger
                            disabled={isBusy}
                            aria-haspopup="menu"
                            aria-expanded={openMenu?.product.id === product.id}
                            aria-label={`Actions for ${product.name}`}
                            onClick={(e) => toggleRowMenu(e, product)}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
                          >
                            <MoreHorizontalIcon
                              className="w-4 h-4"
                              strokeWidth={1.75}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile / Tablet Card List */}
          <div className="lg:hidden space-y-2.5">
            {data.items.map((product) => {
              const statusBadge = getStatusBadge(product.status);
              const isBusy = pendingActionId === product.id;
              const liveUrl = getProductUrl(product.store.slug, product.slug);

              return (
                <div key={product.id} className="dash-card p-3.5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] shrink-0 overflow-hidden flex items-center justify-center">
                      {product.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.thumbnail}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PackageIcon
                          className="w-5 h-5 text-[var(--dash-ink-muted)]"
                          strokeWidth={1.6}
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                          {product.name}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${statusBadge.classes}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mt-0.5 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums flex-wrap">
                        <span className="font-semibold text-[var(--dash-ink)]">
                          {formatPrice(product.discountPrice ?? product.price)}
                        </span>
                        <span>·</span>
                        <Link
                          href={`/admin/stores/${product.store.id}`}
                          className="text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                        >
                          {product.store.storeName}
                        </Link>
                        {product.isFeatured && (
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              product.isSpotlightActive
                                ? "bg-[var(--dash-brand)] text-white border-transparent"
                                : "bg-[var(--dash-warning)] text-white border-transparent"
                            }`}
                          >
                            <SparklesIcon className="w-2.5 h-2.5" />
                            {product.isSpotlightActive ? "Featured" : "Expired"}
                          </span>
                        )}
                      </div>

                      {product.adminUnlistedAt &&
                        product.adminUnlistedReason && (
                          <p className="text-[11.5px] text-[var(--dash-danger)] mt-1">
                            Reason: {product.adminUnlistedReason}
                          </p>
                        )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)]">
                    <a
                      href={liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12px]"
                    >
                      <span>View Live</span>
                      <ArrowUpRightIcon
                        className="w-3 h-3"
                        strokeWidth={1.75}
                      />
                    </a>

                    {canCurate && product.status !== "admin_unlisted" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openFeatureModal(product)}
                        className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12px] disabled:opacity-50"
                      >
                        <SparklesIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>
                          {product.isFeatured ? "Spotlight" : "Pin"}
                        </span>
                      </button>
                    )}

                    {product.status === "admin_unlisted" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleRelist(product)}
                        className="inline-flex items-center justify-center h-9 px-3 rounded-full bg-[var(--dash-success)] hover:opacity-90 text-white text-[12px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 ml-auto cursor-pointer disabled:opacity-50"
                      >
                        Relist
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setUnlistTarget({
                            id: product.id,
                            name: product.name,
                            slug: product.slug,
                            storeName: product.store.storeName,
                          })
                        }
                        className="inline-flex items-center justify-center h-9 px-3 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[12px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 ml-auto cursor-pointer disabled:opacity-50"
                      >
                        Unlist
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="dash-card px-4 py-3 flex items-center justify-between gap-3">
            <p className="dash-caption tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1 || isLoading}
                onClick={() =>
                  applyPatch({ page: Math.max(1, data.pagination.page - 1) })
                }
                className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12.5px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ChevronLeftIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>Previous</span>
              </button>

              <button
                type="button"
                disabled={
                  data.pagination.page >= data.pagination.totalPages ||
                  isLoading
                }
                onClick={() =>
                  applyPatch({
                    page: Math.min(
                      data.pagination.totalPages,
                      data.pagination.page + 1,
                    ),
                  })
                }
                className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12.5px] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Desktop Portal Row Action Menu */}
      {isHydrated &&
        openMenu &&
        createPortal(
          <div
            role="menu"
            aria-label={`Actions for ${openMenu.product.name}`}
            data-product-action-menu
            style={{
              position: "fixed",
              top: openMenu.top,
              left: openMenu.left,
              transform: openMenu.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[95] min-w-[200px] rounded-[12px] p-1.5 bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--shadow-lg)]"
          >
            <a
              role="menuitem"
              href={getProductUrl(
                openMenu.product.store.slug,
                openMenu.product.slug,
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenMenu(null)}
              className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
            >
              <ArrowUpRightIcon
                className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                strokeWidth={1.75}
              />
              <span>View Live</span>
            </a>

            {canCurate && openMenu.product.status !== "admin_unlisted" && (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const target = openMenu.product;
                    setOpenMenu(null);
                    openFeatureModal(target);
                  }}
                  className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 text-left cursor-pointer"
                >
                  <SparklesIcon
                    className="w-3.5 h-3.5 text-[var(--dash-ink-secondary)] shrink-0"
                    strokeWidth={1.75}
                  />
                  <span>
                    {openMenu.product.isFeatured
                      ? "Edit Spotlight"
                      : "Pin to Spotlight"}
                  </span>
                </button>

                {openMenu.product.isFeatured && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = openMenu.product;
                      setOpenMenu(null);
                      void handleQuickUnpin(target);
                    }}
                    className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 text-left cursor-pointer"
                  >
                    <SparklesIcon
                      className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
                      strokeWidth={1.75}
                    />
                    <span>Unpin</span>
                  </button>
                )}
              </>
            )}

            <div className="my-1 border-t border-[var(--dash-border)]" />

            {openMenu.product.status === "admin_unlisted" ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenu.product;
                  setOpenMenu(null);
                  void handleRelist(target);
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-success)] hover:bg-[var(--dash-success)] hover:text-white transition-colors duration-150 text-left cursor-pointer"
              >
                <CheckCircle2Icon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>Relist</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenu.product;
                  setOpenMenu(null);
                  setUnlistTarget({
                    id: target.id,
                    name: target.name,
                    slug: target.slug,
                    storeName: target.store.storeName,
                  });
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white transition-colors duration-150 text-left cursor-pointer"
              >
                <AlertTriangleIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>Unlist</span>
              </button>
            )}
          </div>,
          document.body,
        )}

      <UnlistProductModal
        product={unlistTarget}
        onClose={() => setUnlistTarget(null)}
        onSuccess={() => {
          showToast(
            "Product unlisted",
            "The product has been removed from public storefronts and Explore.",
            "success",
          );
          void fetchProducts(query, false);
        }}
      />

      <FeatureProductModal
        product={featureTarget}
        categories={filterOptions.categories}
        onClose={() => setFeatureTarget(null)}
        onSuccess={(featured) => {
          showToast(
            featured ? "Spotlight updated" : "Removed from Spotlight",
            featured
              ? "Product Spotlight placement has been saved."
              : "Product has been unpinned from Explore Spotlight.",
            "success",
          );
          void fetchProducts(query, false);
        }}
      />
    </div>
  );
}
