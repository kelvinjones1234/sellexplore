"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  LayersIcon,
  Loader2Icon,
  MessageCircleIcon,
  PackageIcon,
  PlusIcon,
  SearchIcon,
  StoreIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { dashCheckboxClass } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import { useToast } from "@/src/context/toast-context";
import {
  searchPromotableStoresAction,
  setStoreWholesalerStatusAction,
} from "@/src/actions/admin-wholesale.actions";
import type {
  AdminPromotableStoreRow,
  AdminWholesaleFilter,
  AdminWholesaleOverviewResult,
  AdminWholesalerSummaryRow,
} from "@/src/lib/admin/wholesale.queries";
import { formatNgn } from "@/src/lib/wholesale/format";
import AdminPageHeader from "../../components/admin-page-header";

interface AdminWholesaleHubClientProps {
  initialOverview: AdminWholesaleOverviewResult;
  initialPromotableStores: AdminPromotableStoreRow[];
}

const FILTER_OPTIONS: Array<{
  value: AdminWholesaleFilter;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "active", label: "Live Source" },
  { value: "paused", label: "Paused" },
  { value: "suspended", label: "Suspended" },
];

function getSourceBadge(row: AdminWholesalerSummaryRow): {
  label: string;
  classes: string;
} {
  if (row.isWholesaleSource) {
    return {
      label: "Live Source",
      classes: "bg-[var(--dash-success)] text-white border-transparent",
    };
  }
  return {
    label: "Paused",
    classes: "bg-[var(--dash-warning)] text-white border-transparent",
  };
}

function getPlanBadgeClasses(plan: string): string {
  if (plan === "PRO") {
    return "bg-[var(--dash-ink)] text-white border-transparent";
  }
  if (plan === "GROW") {
    return "bg-[var(--dash-success)] text-white border-transparent";
  }
  return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]";
}

function buildOverviewUrl(filter: AdminWholesaleFilter, q: string): string {
  const params = new URLSearchParams();
  if (filter && filter !== "all") params.set("filter", filter);
  if (q.trim()) params.set("q", q.trim());
  const qs = params.toString();
  return qs ? `/admin/wholesale?${qs}` : "/admin/wholesale";
}

export default function AdminWholesaleHubClient({
  initialOverview,
  initialPromotableStores,
}: AdminWholesaleHubClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [searchInput, setSearchInput] = useState(initialOverview.search);
  const [activeFilter, setActiveFilter] = useState<AdminWholesaleFilter>(
    initialOverview.filter,
  );
  const isFirstRenderRef = useRef(true);

  const [promoteQuery, setPromoteQuery] = useState("");
  const [isPromoteExpanded, setIsPromoteExpanded] = useState(false);
  const [enableImmediately, setEnableImmediately] = useState(false);
  const [searchedPromotableStores, setSearchedPromotableStores] = useState<
    AdminPromotableStoreRow[] | null
  >(null);
  const [approvedStoreIds, setApprovedStoreIds] = useState<string[]>([]);
  const [isSearchingPromotable, setIsSearchingPromotable] = useState(false);
  const [promoteError, setPromoteError] = useState<string | null>(null);
  const [approvingStoreId, setApprovingStoreId] = useState<string | null>(null);
  const promoteTimerRef = useRef<number | null>(null);
  const promoteSeqRef = useRef(0);

  // Debounce directory search to URL
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const nextUrl = buildOverviewUrl(activeFilter, searchInput);
      router.replace(nextUrl, { scroll: false });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, activeFilter, router]);

  useEffect(() => {
    return () => {
      if (promoteTimerRef.current !== null) {
        window.clearTimeout(promoteTimerRef.current);
      }
    };
  }, []);

  const handlePromoteQueryChange = (nextQuery: string) => {
    setPromoteQuery(nextQuery);
    setIsPromoteExpanded(true);
    setPromoteError(null);

    if (promoteTimerRef.current !== null) {
      window.clearTimeout(promoteTimerRef.current);
      promoteTimerRef.current = null;
    }

    const trimmed = nextQuery.trim();
    if (!trimmed) {
      promoteSeqRef.current += 1;
      setSearchedPromotableStores(null);
      setIsSearchingPromotable(false);
      return;
    }

    const requestSeq = ++promoteSeqRef.current;
    setIsSearchingPromotable(true);

    promoteTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await searchPromotableStoresAction(trimmed);
        if (promoteSeqRef.current !== requestSeq) return;
        if (!res.success) {
          setPromoteError(res.error);
          return;
        }
        setSearchedPromotableStores(res.stores);
      } catch {
        if (promoteSeqRef.current === requestSeq) {
          setPromoteError("Could not search stores right now.");
        }
      } finally {
        if (promoteSeqRef.current === requestSeq) {
          setIsSearchingPromotable(false);
        }
      }
    }, 250);
  };

  const promotableStores = (
    promoteQuery.trim() && searchedPromotableStores !== null
      ? searchedPromotableStores
      : initialPromotableStores
  ).filter((item) => !approvedStoreIds.includes(item.storeId));

  const handleFilterChange = (nextFilter: AdminWholesaleFilter) => {
    setActiveFilter(nextFilter);
    router.replace(buildOverviewUrl(nextFilter, searchInput), { scroll: false });
  };

  const handleApproveStore = async (store: AdminPromotableStoreRow) => {
    if (store.isSuspended || approvingStoreId) return;
    setApprovingStoreId(store.storeId);
    setPromoteError(null);

    try {
      const res = await setStoreWholesalerStatusAction({
        storeId: store.storeId,
        approved: true,
        enableSourceImmediately: enableImmediately,
      });
      if (!res.success) {
        setPromoteError(res.error);
        showToast("Approval failed", res.error, "error");
        return;
      }

      setApprovedStoreIds((prev) =>
        prev.includes(store.storeId) ? prev : [...prev, store.storeId],
      );
      showToast(
        "Wholesaler approved",
        res.isWholesaleSource
          ? `${store.storeName} is now approved and live for resellers.`
          : `${store.storeName} is approved. They can now turn on wholesale supply.`,
        "success",
      );
      router.refresh();
    } catch {
      setPromoteError("Could not approve store. Please try again.");
      showToast("Approval failed", "Could not approve store.", "error");
    } finally {
      setApprovingStoreId(null);
    }
  };

  const { kpis, wholesalers } = initialOverview;
  const showPromoteResults =
    isPromoteExpanded || promoteQuery.trim().length > 0;
  const hasDirectoryFilters =
    activeFilter !== "all" || searchInput.trim().length > 0;

  return (
    <div className="space-y-4 md:space-y-5 pb-[calc(20px+env(safe-area-inset-bottom))] min-w-0">
      <AdminPageHeader
        title="Wholesale"
        subtitle="Approve wholesalers, monitor reseller links, and track cloned catalog volume."
      />

      {/* 1. Top KPI Strip (360px 2-col grid -> 4-col on lg) */}
      <section
        aria-label="Platform wholesale metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 min-w-0"
      >
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="dash-caption truncate">Approved Wholesalers</span>
            <StoreIcon
              className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <p className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
            {kpis.approvedWholesalersCount.toLocaleString("en-NG")}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {kpis.activeWholesaleSourcesCount.toLocaleString("en-NG")} live{" "}
            {kpis.activeWholesaleSourcesCount === 1 ? "source" : "sources"}
          </p>
        </div>

        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="dash-caption truncate">Active Links</span>
            <UsersIcon
              className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <p className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
            {kpis.totalActiveResellerLinksCount.toLocaleString("en-NG")}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
            Connected resellers
          </p>
        </div>

        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="dash-caption truncate">Cloned Products</span>
            <LayersIcon
              className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <p className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
            {kpis.totalClonedProductsCount.toLocaleString("en-NG")}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
            Across reseller stores
          </p>
        </div>

        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2 min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="dash-caption truncate">Cloned GMV</span>
            <BanknoteIcon
              className="w-3.5 h-3.5 text-[var(--dash-ink-muted)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <p className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--dash-ink)] tabular-nums truncate">
            {formatNgn(kpis.clonedOrdersGmv)}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {kpis.clonedOrdersCount.toLocaleString("en-NG")} orders ·{" "}
            {kpis.clonedItemsSoldCount.toLocaleString("en-NG")} items
          </p>
        </div>
      </section>

      {/* 2. Promote Store to Wholesaler Bar */}
      <section
        aria-label="Promote store to wholesaler"
        className="dash-card shadow-none p-4 sm:p-5 space-y-3 min-w-0"
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <h2 className="dash-section-title truncate">
              Promote Store to Wholesaler
            </h2>
            <p className="dash-body-sm truncate">
              Search any registered store by name or slug to grant wholesaler access.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsPromoteExpanded((prev) => !prev)}
            className="dash-btn-secondary min-h-[40px] sm:min-h-[34px] px-3 text-[12px] shrink-0"
          >
            {showPromoteResults ? "Hide list" : "Browse stores"}
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-2.5 min-w-0">
          <div className="relative flex-1 min-w-0">
            <FloatingLabelInput
              id="promote-wholesaler-search"
              name="promoteSearch"
              type="text"
              value={promoteQuery}
              onFocus={() => setIsPromoteExpanded(true)}
              onChange={(e) => handlePromoteQueryChange(e.target.value)}
              placeholder="Search store name or slug"
              icon={<SearchIcon strokeWidth={1.6} />}
              className={`text-base sm:text-sm ${promoteQuery ? "pr-10" : ""}`}
            />
            {promoteQuery && (
              <button
                type="button"
                onClick={() => handlePromoteQueryChange("")}
                aria-label="Clear store search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors duration-150 cursor-pointer"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>

          <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={enableImmediately}
              onChange={(e) => setEnableImmediately(e.target.checked)}
              className={dashCheckboxClass}
            />
            <span className="text-[12.5px] font-medium text-[var(--dash-ink)]">
              Enable Wholesale Source immediately
            </span>
          </label>
        </div>

        {promoteError && (
          <div
            role="alert"
            className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)] px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[var(--dash-danger)]"
          >
            <AlertCircleIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{promoteError}</span>
          </div>
        )}

        {showPromoteResults && (
          <div className="rounded-[12px] border border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-hidden min-w-0">
            {isSearchingPromotable ? (
              <div className="p-4 flex items-center gap-2 text-[12.5px] text-[var(--dash-ink-tertiary)]">
                <Loader2Icon
                  className="w-4 h-4 animate-spin text-[var(--dash-brand)] shrink-0"
                  aria-hidden="true"
                />
                <span>Searching stores...</span>
              </div>
            ) : promotableStores.length === 0 ? (
              <div className="p-4 text-[12.5px] text-[var(--dash-ink-tertiary)]">
                {promoteQuery.trim()
                  ? `No non-wholesaler stores matched "${promoteQuery.trim()}".`
                  : "All matching stores are already approved wholesalers."}
              </div>
            ) : (
              <div className="divide-y divide-[var(--dash-border)]">
                {promotableStores.map((store) => {
                  const isApproving = approvingStoreId === store.storeId;

                  return (
                    <div
                      key={store.storeId}
                      className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 min-w-0"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <Link
                            href={`/admin/stores/${store.storeId}`}
                            className="text-[13.5px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate"
                          >
                            {store.storeName}
                          </Link>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${getPlanBadgeClasses(
                              store.plan,
                            )}`}
                          >
                            {store.plan}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${
                              store.isSuspended
                                ? "bg-[var(--dash-danger)] text-white border-transparent"
                                : "bg-[var(--dash-success)] text-white border-transparent"
                            }`}
                          >
                            {store.isSuspended ? "Suspended" : "Active"}
                          </span>
                        </div>
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
                          <span className="font-mono">/{store.slug}</span> ·{" "}
                          {store.productsCount.toLocaleString("en-NG")}{" "}
                          {store.productsCount === 1 ? "product" : "products"} ·{" "}
                          {store.ownerName}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={store.isSuspended || Boolean(approvingStoreId)}
                          onClick={() => void handleApproveStore(store)}
                          className="dash-btn-primary shadow-none w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {isApproving ? (
                            <>
                              <Loader2Icon
                                className="w-3.5 h-3.5 animate-spin shrink-0"
                                aria-hidden="true"
                              />
                              <span>Approving...</span>
                            </>
                          ) : (
                            <>
                              <PlusIcon
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {store.isSuspended
                                  ? "Suspended"
                                  : "Approve as Wholesaler"}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. Directory Filter & Search Bar */}
      <section className="dash-card shadow-none p-3 sm:p-4 space-y-3 min-w-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 min-w-0">
          <div
            role="group"
            aria-label="Filter approved wholesalers"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = activeFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleFilterChange(opt.value)}
                  className={`min-h-[40px] sm:min-h-[34px] px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap inline-flex items-center transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                    active
                      ? "bg-[var(--dash-ink)] text-white border border-transparent"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] border border-[var(--dash-border-strong)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <FloatingLabelInput
              id="admin-wholesalers-search"
              name="q"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Filter wholesalers by name or slug"
              icon={<SearchIcon strokeWidth={1.6} />}
              className={`text-base sm:text-sm ${searchInput ? "pr-10" : ""}`}
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear wholesaler search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors duration-150 cursor-pointer"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="dash-caption tabular-nums">
            {wholesalers.length}{" "}
            {wholesalers.length === 1 ? "wholesaler" : "wholesalers"}
            {hasDirectoryFilters ? " matching filters" : " approved"}
          </p>
          {hasDirectoryFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setActiveFilter("all");
                router.replace("/admin/wholesale", { scroll: false });
              }}
              className="dash-btn-secondary min-h-[36px] px-3 text-[12px]"
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {/* 4. Approved Wholesalers Directory */}
      {wholesalers.length === 0 ? (
        <div className="dash-card shadow-none p-8 sm:p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
            <PackageIcon className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <p className="dash-item-title">
            {hasDirectoryFilters
              ? "No wholesalers match your filters"
              : "No approved wholesalers yet"}
          </p>
          <p className="dash-body-sm mt-1">
            {hasDirectoryFilters
              ? "Try a different search term or status filter."
              : "Use the Promote Store bar above to approve your first wholesaler."}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Cards (< lg) */}
          <div className="lg:hidden space-y-2.5">
            {wholesalers.map((w) => {
              const sourceBadge = getSourceBadge(w);

              return (
                <article
                  key={w.storeId}
                  className="dash-card shadow-none p-3.5 space-y-3 min-w-0"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/wholesale/${w.storeId}`}
                        className="text-[14px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate block"
                      >
                        {w.storeName}
                      </Link>
                      <p className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                        /{w.slug}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${sourceBadge.classes}`}
                      >
                        {sourceBadge.label}
                      </span>
                      {w.isSuspended && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-danger)] text-white border border-transparent">
                          Suspended
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-2.5 tabular-nums min-w-0">
                    <div className="min-w-0">
                      <span className="dash-overline block truncate">
                        Eligible
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {w.eligibleProductsCount.toLocaleString("en-NG")}
                        <span className="text-[11px] font-normal text-[var(--dash-ink-tertiary)]">
                          /{w.totalOriginalProductsCount}
                        </span>
                      </p>
                    </div>

                    <div className="min-w-0">
                      <span className="dash-overline block truncate">
                        Resellers
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {w.activeResellersCount.toLocaleString("en-NG")}
                        <span className="text-[11px] font-normal text-[var(--dash-ink-tertiary)]">
                          /{w.totalResellersCount}
                        </span>
                      </p>
                    </div>

                    <div className="min-w-0">
                      <span className="dash-overline block truncate">
                        Cloned
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {w.totalClonedProductsCount.toLocaleString("en-NG")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--dash-border)]">
                    <Link
                      href={`/admin/wholesale/${w.storeId}`}
                      className="dash-btn-primary shadow-none flex-1 min-h-[44px] px-4 inline-flex items-center justify-center gap-1.5"
                    >
                      <span>Manage</span>
                      <ArrowRightIcon
                        className="w-3.5 h-3.5 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </Link>

                    {w.ownerWhatsappUrl ? (
                      <a
                        href={w.ownerWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dash-btn-secondary min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <MessageCircleIcon
                          className="w-4 h-4 text-[var(--dash-success)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>WhatsApp</span>
                      </a>
                    ) : (
                      <span
                        title="No WhatsApp phone on file"
                        className="dash-btn-secondary min-h-[44px] px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0 opacity-45 cursor-not-allowed"
                      >
                        <MessageCircleIcon
                          className="w-4 h-4 text-[var(--dash-ink-muted)] shrink-0"
                          aria-hidden="true"
                        />
                        <span>No phone</span>
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= lg) */}
          <div className="hidden lg:block dash-card shadow-none overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)]">
                  <tr>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Wholesaler
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Status
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Eligible
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Resellers
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Cloned Items
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {wholesalers.map((w) => {
                    const sourceBadge = getSourceBadge(w);

                    return (
                      <tr
                        key={w.storeId}
                        className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                      >
                        <td className="px-4 py-3.5 align-top min-w-[220px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <Link
                              href={`/admin/wholesale/${w.storeId}`}
                              className="text-[13.5px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                            >
                              {w.storeName}
                            </Link>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${getPlanBadgeClasses(
                                w.plan,
                              )}`}
                            >
                              {w.plan}
                            </span>
                          </div>
                          <p className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
                            /{w.slug} · {w.ownerName}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${sourceBadge.classes}`}
                            >
                              {sourceBadge.label}
                            </span>
                            {w.isSuspended && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-danger)] text-white border border-transparent">
                                Suspended
                              </span>
                            )}
                            {w.hasWholesaleCode && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
                                <CheckCircle2Icon
                                  className="w-3 h-3 text-[var(--dash-brand)]"
                                  aria-hidden="true"
                                />
                                <span>Code</span>
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap tabular-nums">
                          <span className="text-[13px] font-semibold text-[var(--dash-ink)]">
                            {w.eligibleProductsCount.toLocaleString("en-NG")}
                          </span>
                          <span className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                            {" "}
                            / {w.totalOriginalProductsCount.toLocaleString("en-NG")}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap tabular-nums">
                          <span className="text-[13px] font-semibold text-[var(--dash-ink)]">
                            {w.activeResellersCount.toLocaleString("en-NG")}
                          </span>
                          <span className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                            {" "}
                            / {w.totalResellersCount.toLocaleString("en-NG")}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap tabular-nums">
                          <span className="text-[13px] font-semibold text-[var(--dash-ink)]">
                            {w.totalClonedProductsCount.toLocaleString("en-NG")}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            {w.ownerWhatsappUrl && (
                              <a
                                href={w.ownerWhatsappUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="dash-btn-secondary min-h-[36px] px-3 text-[12px] inline-flex items-center gap-1.5"
                              >
                                <MessageCircleIcon
                                  className="w-3.5 h-3.5 text-[var(--dash-success)] shrink-0"
                                  aria-hidden="true"
                                />
                                <span>WhatsApp</span>
                              </a>
                            )}

                            <Link
                              href={`/admin/wholesale/${w.storeId}`}
                              className="dash-btn-primary shadow-none min-h-[36px] px-3.5 text-[12px] inline-flex items-center gap-1.5"
                            >
                              <span>Manage</span>
                              <ArrowRightIcon
                                className="w-3.5 h-3.5 shrink-0"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
