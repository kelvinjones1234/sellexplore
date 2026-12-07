"use client";

import React, {
  useCallback,
  useEffect,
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
  BadgeCheckIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  LayersIcon,
  MoreHorizontalIcon,
  SearchIcon,
  StoreIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import { setStoreWholesalerStatusAction } from "@/src/actions/admin-wholesale.actions";
import type {
  AdminStoreListItem,
  ComputedStoreStatus,
  QueryAdminStoresResult,
} from "@/src/lib/admin/stores";
import { getStoreUrl } from "@/src/lib/site";
import SuspendStoreModal from "./suspend-store-modal";

const subscribeHydration = () => () => {};

interface InitialStoreQuery {
  q: string;
  status: string;
  plan: string;
  verified: string;
  page: number;
}

interface StoresDirectoryClientProps {
  initialData: QueryAdminStoresResult;
  initialQuery: InitialStoreQuery;
  canVerify: boolean;
}

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "live", label: "Live" },
  { value: "maintenance", label: "Maintenance" },
  { value: "suspended", label: "Suspended" },
];

const PLAN_OPTIONS = [
  { value: "all", label: "All plans" },
  { value: "free", label: "Free" },
  { value: "grow", label: "Grow" },
  { value: "pro", label: "Pro" },
];

const VERIFIED_OPTIONS = [
  { value: "all", label: "All verification" },
  { value: "verified", label: "Verified" },
  { value: "unverified", label: "Unverified" },
];

function getStatusBadge(status: ComputedStoreStatus): {
  label: string;
  classes: string;
} {
  if (status === "suspended") {
    return {
      label: "Suspended",
      classes: "bg-[var(--dash-danger)] text-white border-transparent",
    };
  }
  if (status === "maintenance") {
    return {
      label: "Maintenance",
      classes:
        "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
    };
  }
  return {
    label: "Live",
    classes: "bg-[var(--dash-success)] text-white border-transparent",
  };
}

function getBachsStatusBadge(store: AdminStoreListItem): {
  label: string;
  classes: string;
} {
  if (!store.bachsAccountId) {
    return {
      label: "Not connected",
      classes:
        "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]",
    };
  }
  if (store.bachsOnboardingStatus === "active") {
    return {
      label: "Active",
      classes: "bg-[var(--dash-success)] text-white border-transparent",
    };
  }
  if (store.bachsOnboardingStatus === "restricted") {
    return {
      label: "Restricted",
      classes: "bg-[var(--dash-danger)] text-white border-transparent",
    };
  }
  return {
    label: store.bachsOnboardingStatus.replaceAll("_", " "),
    classes: "bg-[var(--dash-warning)] text-white border-transparent",
  };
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

function buildQueryString(q: InitialStoreQuery): string {
  const params = new URLSearchParams();
  if (q.q) params.set("q", q.q);
  if (q.status && q.status !== "all") params.set("status", q.status);
  if (q.plan && q.plan !== "all") params.set("plan", q.plan);
  if (q.verified && q.verified !== "all") params.set("verified", q.verified);
  if (q.page > 1) params.set("page", String(q.page));
  return params.toString();
}

export default function StoresDirectoryClient({
  initialData,
  initialQuery,
  canVerify,
}: StoresDirectoryClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [data, setData] = useState<QueryAdminStoresResult>(initialData);
  const [query, setQuery] = useState<InitialStoreQuery>(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery.q);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingActionId, setPendingActionId] = useState<string | null>(null);
  const [openMenu, setOpenMenu] = useState<{
    store: AdminStoreListItem;
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<{
    id: string;
    storeName: string;
    slug: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const isFirstRenderRef = useRef(true);

  const fetchStores = useCallback(
    async (nextQuery: InitialStoreQuery, syncUrl = true) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      const qs = buildQueryString(nextQuery);
      if (syncUrl) {
        router.replace(qs ? `/admin/stores?${qs}` : "/admin/stores", {
          scroll: false,
        });
      }

      try {
        const res = await fetch(
          qs ? `/api/admin/stores?${qs}` : "/api/admin/stores",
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
          throw new Error(payload?.error || "Failed to load stores.");
        }
        const result = (await res.json()) as QueryAdminStoresResult;
        setData(result);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load stores.");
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
        const next: InitialStoreQuery = { ...prev, q: trimmed, page: 1 };
        void fetchStores(next);
        return next;
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, fetchStores]);

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-store-action-menu]") ||
        target?.closest("[data-store-menu-trigger]")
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

  const toggleRowMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    store: AdminStoreListItem,
  ) => {
    if (openMenu?.store.id === store.id) {
      setOpenMenu(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 196;
    const estimatedHeight = canVerify ? 196 : 152;
    const openUpward =
      window.innerHeight - rect.bottom < estimatedHeight + 12 &&
      rect.top > estimatedHeight + 12;

    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12),
    );

    setOpenMenu({ store, top, left, openUpward });
  };

  const applyPatch = (patch: Partial<InitialStoreQuery>) => {
    const next: InitialStoreQuery = {
      ...query,
      ...patch,
      page: patch.page ?? 1,
    };
    setQuery(next);
    void fetchStores(next);
  };

  const resetFilters = () => {
    const cleared: InitialStoreQuery = {
      q: "",
      status: "all",
      plan: "all",
      verified: "all",
      page: 1,
    };
    setSearchInput("");
    setQuery(cleared);
    void fetchStores(cleared);
  };

  const handleUnsuspend = async (store: AdminStoreListItem) => {
    setPendingActionId(store.id);
    try {
      const res = await fetch(`/api/admin/stores/${store.id}/unsuspend`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to unsuspend store.");
      }
      showToast(
        "Store unsuspended",
        `${store.storeName} has been restored.`,
        "success",
      );
      void fetchStores(query, false);
    } catch (err) {
      showToast(
        "Unsuspend failed",
        err instanceof Error ? err.message : "Unable to unsuspend store.",
        "error",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const handleMakeWholesaler = async (store: AdminStoreListItem) => {
    if (store.status === "suspended" || pendingActionId) return;
    setPendingActionId(store.id);
    try {
      const res = await setStoreWholesalerStatusAction({
        storeId: store.id,
        approved: true,
        enableSourceImmediately: false,
      });
      if (!res.success) {
        throw new Error(res.error);
      }
      showToast(
        "Wholesaler approved",
        `${store.storeName} can now configure wholesale pricing and share its clone link.`,
        "success",
      );
      void fetchStores(query, false);
    } catch (err) {
      showToast(
        "Approval failed",
        err instanceof Error ? err.message : "Unable to approve wholesaler.",
        "error",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const handleToggleVerify = async (store: AdminStoreListItem) => {
    const nextVerified = !store.isVerified;
    setPendingActionId(store.id);
    try {
      const res = await fetch(`/api/admin/stores/${store.id}/verify`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ verified: nextVerified }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to update verification.");
      }
      showToast(
        nextVerified ? "Store verified" : "Verification removed",
        `${store.storeName} ${
          nextVerified ? "now displays a verified badge." : "is now unverified."
        }`,
        "success",
      );
      void fetchStores(query, false);
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update verification.",
        "error",
      );
    } finally {
      setPendingActionId(null);
    }
  };

  const hasActiveFilters = Boolean(
    query.q ||
      (query.status && query.status !== "all") ||
      (query.plan && query.plan !== "all") ||
      (query.verified && query.verified !== "all"),
  );

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="dash-card p-3 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <FloatingLabelInput
            name="q"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Store name, slug, or owner"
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
            name="plan"
            value={query.plan}
            onChange={(val) => applyPatch({ plan: String(val), page: 1 })}
            placeholder="Plan"
            options={PLAN_OPTIONS}
          />

          <FloatingLabelSelect
            name="verified"
            value={query.verified}
            onChange={(val) => applyPatch({ verified: String(val), page: 1 })}
            placeholder="Verification"
            options={VERIFIED_OPTIONS}
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="dash-caption tabular-nums">
            {data.pagination.total}{" "}
            {data.pagination.total === 1 ? "store" : "stores"}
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
            onClick={() => void fetchStores(query, false)}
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
            message="Loading stores directory..."
            className="min-h-[280px] bg-transparent"
          />
        </div>
      ) : data.items.length === 0 ? (
        <div className="dash-card p-8 sm:p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
            <StoreIcon className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <p className="dash-item-title">No stores found</p>
          <p className="dash-body-sm mt-1">
            {hasActiveFilters
              ? "Adjust your search or status, plan, and verification filters."
              : "Stores created on SellExplore will appear here."}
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
                    <th className="dash-overline px-4 py-3 font-medium">Store</th>
                    <th className="dash-overline px-4 py-3 font-medium">Owner</th>
                    <th className="dash-overline px-4 py-3 font-medium">Plan</th>
                    <th className="dash-overline px-4 py-3 font-medium">Status</th>
                    <th className="dash-overline px-4 py-3 font-medium text-right">
                      Products
                    </th>
                    <th className="dash-overline px-4 py-3 font-medium">
                      Connected Account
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
                  {data.items.map((store) => {
                    const statusBadge = getStatusBadge(store.status);
                    const bachsBadge = getBachsStatusBadge(store);
                    const isBusy = pendingActionId === store.id;

                    return (
                      <tr
                        key={store.id}
                        className="hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
                      >
                        <td className="px-4 py-3 align-top min-w-[200px]">
                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/admin/stores/${store.id}`}
                              className="text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                            >
                              {store.storeName}
                            </Link>
                            {store.isVerified && (
                              <span
                                title="Verified store"
                                className="inline-flex items-center text-[var(--dash-brand)] shrink-0"
                              >
                                <BadgeCheckIcon
                                  className="w-4 h-4"
                                  strokeWidth={1.75}
                                />
                              </span>
                            )}
                            {store.isApprovedWholesaler && (
                              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-brand)] text-white shrink-0">
                                Wholesaler
                              </span>
                            )}
                          </div>
                          <a
                            href={getStoreUrl(store.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] mt-0.5"
                          >
                            <span>/{store.slug}</span>
                            <ArrowUpRightIcon
                              className="w-3 h-3"
                              strokeWidth={1.75}
                            />
                          </a>
                        </td>

                        <td className="px-4 py-3 align-top min-w-[170px]">
                          <Link
                            href={`/admin/users/${store.owner.id}`}
                            className="block text-[13px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors truncate"
                          >
                            {store.owner.name}
                          </Link>
                          <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                            {store.owner.email}
                          </p>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
                            {store.plan}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadge.classes}`}
                          >
                            {statusBadge.label}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <span className="font-mono text-[12.5px] text-[var(--dash-ink)] tabular-nums">
                            {store.productsCount}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize border ${bachsBadge.classes}`}
                          >
                            {bachsBadge.label}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          <span className="font-mono text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                            {formatDate(store.createdAt)}
                          </span>
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            data-store-menu-trigger
                            disabled={isBusy}
                            aria-haspopup="menu"
                            aria-expanded={openMenu?.store.id === store.id}
                            aria-label={`Actions for ${store.storeName}`}
                            onClick={(e) => toggleRowMenu(e, store)}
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
            {data.items.map((store) => {
              const statusBadge = getStatusBadge(store.status);
              const bachsBadge = getBachsStatusBadge(store);
              const isBusy = pendingActionId === store.id;

              return (
                <div key={store.id} className="dash-card p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/admin/stores/${store.id}`}
                          className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate"
                        >
                          {store.storeName}
                        </Link>
                        {store.isVerified && (
                          <BadgeCheckIcon
                            className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                            strokeWidth={1.75}
                          />
                        )}
                        {store.isApprovedWholesaler && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-brand)] text-white shrink-0">
                            Wholesaler
                          </span>
                        )}
                      </div>
                      <a
                        href={getStoreUrl(store.slug)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-[var(--dash-brand)] mt-0.5"
                      >
                        <span>/{store.slug}</span>
                        <ArrowUpRightIcon
                          className="w-3 h-3"
                          strokeWidth={1.75}
                        />
                      </a>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${statusBadge.classes}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>

                  <div className="text-[12px] text-[var(--dash-ink-tertiary)] space-y-1">
                    <p className="truncate">
                      Owner:{" "}
                      <Link
                        href={`/admin/users/${store.owner.id}`}
                        className="text-[var(--dash-ink-secondary)] hover:text-[var(--dash-brand)] transition-colors font-medium"
                      >
                        {store.owner.name}
                      </Link>{" "}
                      ({store.owner.email})
                    </p>
                    <div className="flex items-center gap-2 flex-wrap tabular-nums">
                      <span>Plan: {store.plan}</span>
                      <span>·</span>
                      <span>{store.productsCount} products</span>
                      <span>·</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium capitalize border ${bachsBadge.classes}`}
                      >
                        Bachs: {bachsBadge.label}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--dash-border)]">
                    <Link
                      href={`/admin/stores/${store.id}`}
                      className="dash-btn-secondary inline-flex items-center h-9 px-3 text-[12px]"
                    >
                      View details
                    </Link>

                    {canVerify && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleVerify(store)}
                        className="dash-btn-secondary inline-flex items-center h-9 px-3 text-[12px] disabled:opacity-50"
                      >
                        {store.isVerified ? "Unverify" : "Verify"}
                      </button>
                    )}

                    {store.isApprovedWholesaler ? (
                      <Link
                        href={`/admin/wholesale/${store.id}`}
                        className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12px]"
                      >
                        <LayersIcon className="w-3.5 h-3.5 text-[var(--dash-brand)]" strokeWidth={1.75} />
                        <span>Wholesale</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy || store.status === "suspended"}
                        onClick={() => void handleMakeWholesaler(store)}
                        className="dash-btn-secondary inline-flex items-center gap-1 h-9 px-3 text-[12px] disabled:opacity-50"
                      >
                        <LayersIcon className="w-3.5 h-3.5 text-[var(--dash-brand)]" strokeWidth={1.75} />
                        <span>Make Wholesaler</span>
                      </button>
                    )}

                    {store.status === "suspended" ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleUnsuspend(store)}
                        className="inline-flex items-center justify-center h-9 px-3 rounded-full bg-[var(--dash-success)] hover:opacity-90 text-white text-[12px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 ml-auto cursor-pointer disabled:opacity-50"
                      >
                        Unsuspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setSuspendTarget({
                            id: store.id,
                            storeName: store.storeName,
                            slug: store.slug,
                          })
                        }
                        className="inline-flex items-center justify-center h-9 px-3 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[12px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 ml-auto cursor-pointer disabled:opacity-50"
                      >
                        Suspend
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

      {isHydrated &&
        openMenu &&
        createPortal(
          <div
            role="menu"
            aria-label={`Actions for ${openMenu.store.storeName}`}
            data-store-action-menu
            style={{
              position: "fixed",
              top: openMenu.top,
              left: openMenu.left,
              transform: openMenu.openUpward ? "translateY(-100%)" : undefined,
            }}
            className="z-[95] min-w-[188px] rounded-[12px] p-1.5 bg-[var(--dash-surface)] border border-[var(--dash-border)] shadow-[var(--shadow-lg)]"
          >
            <Link
              role="menuitem"
              href={`/admin/stores/${openMenu.store.id}`}
              onClick={() => setOpenMenu(null)}
              className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
            >
              <EyeIcon
                className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0"
                strokeWidth={1.75}
              />
              <span>View Details</span>
            </Link>

            {canVerify && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenu.store;
                  setOpenMenu(null);
                  void handleToggleVerify(target);
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 text-left cursor-pointer"
              >
                <BadgeCheckIcon
                  className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                  strokeWidth={1.75}
                />
                <span>{openMenu.store.isVerified ? "Unverify" : "Verify"}</span>
              </button>
            )}

            {openMenu.store.isApprovedWholesaler ? (
              <Link
                role="menuitem"
                href={`/admin/wholesale/${openMenu.store.id}`}
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
              >
                <LayersIcon
                  className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                  strokeWidth={1.75}
                />
                <span>Manage Wholesale</span>
              </Link>
            ) : (
              <button
                type="button"
                role="menuitem"
                disabled={openMenu.store.status === "suspended"}
                onClick={() => {
                  const target = openMenu.store;
                  setOpenMenu(null);
                  void handleMakeWholesaler(target);
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 text-left cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <LayersIcon
                  className="w-3.5 h-3.5 text-[var(--dash-brand)] shrink-0"
                  strokeWidth={1.75}
                />
                <span>Make Wholesaler</span>
              </button>
            )}

            <div className="my-1 border-t border-[var(--dash-border)]" />

            {openMenu.store.status === "suspended" ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenu.store;
                  setOpenMenu(null);
                  void handleUnsuspend(target);
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-success)] hover:bg-[var(--dash-success)] hover:text-white transition-colors duration-150 text-left cursor-pointer"
              >
                <CheckCircle2Icon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>Unsuspend</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const target = openMenu.store;
                  setOpenMenu(null);
                  setSuspendTarget({
                    id: target.id,
                    storeName: target.storeName,
                    slug: target.slug,
                  });
                }}
                className="flex items-center gap-2 w-full px-2.5 py-2 rounded-[8px] text-[12.5px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white transition-colors duration-150 text-left cursor-pointer"
              >
                <AlertTriangleIcon
                  className="w-3.5 h-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span>Suspend</span>
              </button>
            )}
          </div>,
          document.body,
        )}

      <SuspendStoreModal
        store={suspendTarget}
        onClose={() => setSuspendTarget(null)}
        onSuccess={() => {
          showToast(
            "Store suspended",
            "Storefront access and seller editing have been disabled.",
            "success",
          );
          void fetchStores(query, false);
        }}
      />
    </div>
  );
}
