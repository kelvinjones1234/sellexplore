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
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from "@/src/components/icons";
import AdminPageHeader from "./admin-page-header";
import OverrideSubscriptionModal from "./override-subscription-modal";
import ExtendSubscriptionModal from "./extend-subscription-modal";
import RevokeSubscriptionModal from "./revoke-subscription-modal";
import {
  daysUntilExpiry,
  formatPlanTierLabel,
  formatSubscriptionDate,
  getPlanTierBadgeClasses,
  getSubscriptionStatusMeta,
  type AdminSubscriptionItem,
  type QueryAdminSubscriptionsResult,
} from "@/src/lib/admin/subscriptions-shared";
import type { UserRole } from "@/src/lib/auth/roles";

export interface SubscriptionsQueryState {
  page: number;
  pageSize: number;
  q: string;
  plan: string;
  status: string;
}

interface SubscriptionsClientProps {
  initialData: QueryAdminSubscriptionsResult;
  initialQuery: SubscriptionsQueryState;
  actorRole: UserRole;
}

const emptySubscribe = () => () => {};

function buildSearchParams(q: SubscriptionsQueryState): string {
  const params = new URLSearchParams();
  if (q.page > 1) params.set("page", String(q.page));
  if (q.pageSize !== 20) params.set("pageSize", String(q.pageSize));
  if (q.q.trim()) params.set("q", q.q.trim());
  if (q.plan && q.plan !== "all") params.set("plan", q.plan);
  if (q.status && q.status !== "all") params.set("status", q.status);
  return params.toString();
}

export default function SubscriptionsClient({
  initialData,
  initialQuery,
  actorRole,
}: SubscriptionsClientProps) {
  const router = useRouter();
  const isSuperAdmin = actorRole === "SUPER_ADMIN";
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [data, setData] = useState<QueryAdminSubscriptionsResult>(initialData);
  const [query, setQuery] = useState<SubscriptionsQueryState>(initialQuery);
  const [searchInput, setSearchInput] = useState<string>(initialQuery.q);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [overrideTarget, setOverrideTarget] =
    useState<AdminSubscriptionItem | null>(null);
  const [extendTarget, setExtendTarget] =
    useState<AdminSubscriptionItem | null>(null);
  const [revokeTarget, setRevokeTarget] =
    useState<AdminSubscriptionItem | null>(null);

  const [openMenu, setOpenMenu] = useState<{
    item: AdminSubscriptionItem;
    top: number;
    left: number;
  } | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeFetchController = useRef<AbortController | null>(null);

  const fetchSubscriptions = useCallback(
    async (nextQuery: SubscriptionsQueryState) => {
      activeFetchController.current?.abort();
      const controller = new AbortController();
      activeFetchController.current = controller;

      setLoading(true);
      setFetchError(null);
      try {
        const qs = buildSearchParams(nextQuery);
        const res = await fetch(
          `/api/admin/subscriptions${qs ? `?${qs}` : ""}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body?.error ?? `Request failed (${res.status})`);
        }
        const json = (await res.json()) as QueryAdminSubscriptionsResult;
        setData(json);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setFetchError(
          err instanceof Error
            ? err.message
            : "Failed to load vendor subscriptions.",
        );
      } finally {
        if (activeFetchController.current === controller) {
          setLoading(false);
        }
      }
    },
    [],
  );

  const applyPatch = useCallback(
    (patch: Partial<SubscriptionsQueryState>) => {
      const next: SubscriptionsQueryState = {
        ...query,
        ...patch,
      };
      setQuery(next);
      const qs = buildSearchParams(next);
      router.replace(`/admin/subscriptions${qs ? `?${qs}` : ""}`, {
        scroll: false,
      });
      void fetchSubscriptions(next);
    },
    [query, router, fetchSubscriptions],
  );

  useEffect(() => {
    const trimmedInput = searchInput.trim();
    if (trimmedInput === query.q.trim()) return;
    const handle = setTimeout(() => {
      applyPatch({ q: trimmedInput, page: 1 });
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput, query.q, applyPatch]);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      setOpenMenu(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const handleScroll = () => setOpenMenu(null);

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [openMenu]);

  const handleOpenMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    item: AdminSubscriptionItem,
  ) => {
    e.stopPropagation();
    if (openMenu?.item.storeId === item.storeId) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 216;
    const estimatedHeight = isSuperAdmin ? 200 : 80;
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12),
    );
    const fitsBelow =
      rect.bottom + 6 + estimatedHeight <= window.innerHeight - 12;
    const top = fitsBelow
      ? rect.bottom + 6
      : Math.max(12, rect.top - estimatedHeight - 6);

    setOpenMenu({ item, top, left });
  };

  const hasActiveFilters = Boolean(
    query.q.trim() ||
      (query.plan && query.plan !== "all") ||
      (query.status && query.status !== "all"),
  );

  const handleClearFilters = () => {
    setSearchInput("");
    applyPatch({ q: "", plan: "all", status: "all", page: 1 });
  };

  const renderExpiryCell = (item: AdminSubscriptionItem) => {
    if (item.plan === "FREE" && !item.planExpiresAt) {
      return (
        <span className="text-[12.5px] text-[var(--dash-ink-muted)]">
          No expiry
        </span>
      );
    }
    const days = daysUntilExpiry(item.planExpiresAt, data.serverNowMs);
    return (
      <div className="tabular-nums">
        <p className="text-[13px] font-medium text-[var(--dash-ink)]">
          {formatSubscriptionDate(item.planExpiresAt)}
        </p>
        {days !== null && (
          <p
            className={`text-[11px] ${
              days <= 0
                ? "text-[var(--dash-danger)]"
                : days <= 7
                  ? "text-[var(--dash-warning)]"
                  : "text-[var(--dash-ink-tertiary)]"
            }`}
          >
            {days <= 0 ? `Expired ${Math.abs(days)}d ago` : `${days}d remaining`}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Subscriptions"
        subtitle="Manage store plan tiers, expiry extensions, and manual overrides across all vendors."
        actions={
          <div className="flex items-center gap-2">
            {!isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                Read-only (Moderator)
              </span>
            )}
            <Link
              href="/admin/ad-pools"
              className="dash-btn-secondary h-9 px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
            >
              Ad Pools
            </Link>
          </div>
        }
        stackActionsOnMobile
      />

      {/* 5-Metric Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => applyPatch({ plan: "free", page: 1 })}
          className="dash-card p-3.5 text-left hover:border-[var(--dash-border-strong)] transition-[border-color,background-color] duration-150"
        >
          <p className="dash-overline">Free Tier</p>
          <p className="dash-metric mt-1">{data.summary.free}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 truncate">
            Standard stores
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyPatch({ plan: "grow", page: 1 })}
          className="dash-card p-3.5 text-left hover:border-[var(--dash-border-strong)] transition-[border-color,background-color] duration-150"
        >
          <p className="dash-overline">Grow Tier</p>
          <p className="dash-metric mt-1">{data.summary.grow}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 truncate">
            ₦2,500 / mo
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyPatch({ plan: "pro", page: 1 })}
          className="dash-card p-3.5 text-left hover:border-[var(--dash-border-strong)] transition-[border-color,background-color] duration-150"
        >
          <p className="dash-overline">Pro Tier</p>
          <p className="dash-metric mt-1">{data.summary.pro}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 truncate">
            ₦5,000 / mo
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyPatch({ status: "expiring_soon", page: 1 })}
          className="dash-card p-3.5 text-left hover:border-[var(--dash-border-strong)] transition-[border-color,background-color] duration-150"
        >
          <p className="dash-overline">Expiring (7d)</p>
          <p
            className={`dash-metric mt-1 ${
              data.summary.expiringSoon > 0 ? "text-[var(--dash-warning)]" : ""
            }`}
          >
            {data.summary.expiringSoon}
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 truncate">
            Needs renewal follow-up
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyPatch({ status: "manual_override", page: 1 })}
          className="dash-card p-3.5 text-left hover:border-[var(--dash-border-strong)] transition-[border-color,background-color] duration-150"
        >
          <p className="dash-overline">Manual Overrides</p>
          <p className="dash-metric mt-1">{data.summary.manualOverrides}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 truncate">
            Admin-granted plans
          </p>
        </button>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="dash-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <FloatingLabelInput
              name="subscriptions-search"
              placeholder="Search store name, slug, or owner email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              icon={<SearchIcon className="w-4 h-4" />}
              margin="mb-0"
            />
          </div>

          <div className="md:col-span-3">
            <FloatingLabelSelect
              name="subscriptions-plan-filter"
              placeholder="Plan"
              value={query.plan}
              onChange={(val) => applyPatch({ plan: String(val), page: 1 })}
              margin="mb-0"
              options={[
                { value: "all", label: "All plans" },
                { value: "free", label: "Free" },
                { value: "grow", label: "Grow" },
                { value: "pro", label: "Pro" },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <FloatingLabelSelect
              name="subscriptions-status-filter"
              placeholder="Status"
              value={query.status}
              onChange={(val) => applyPatch({ status: String(val), page: 1 })}
              margin="mb-0"
              options={[
                { value: "all", label: "All statuses" },
                { value: "active", label: "Active" },
                { value: "expiring_soon", label: "Expiring Soon (7d)" },
                { value: "expired", label: "Expired / Past Due" },
                { value: "manual_override", label: "Manual Override" },
              ]}
            />
          </div>

          <div className="md:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-[12px] font-medium text-[var(--dash-brand)] hover:underline whitespace-nowrap py-2"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </section>

      {fetchError && (
        <div className="dash-card p-4 border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] text-[13px] flex items-center gap-2">
          <AlertCircleIcon className="w-4 h-4 shrink-0" />
          <span>{fetchError}</span>
        </div>
      )}

      {/* Results Table (Desktop) & Cards (Mobile) */}
      <section className="relative">
        {loading && (
          <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center rounded-[12px]">
            <PageLoader
              message="Updating subscriptions..."
              className="min-h-0 py-6"
            />
          </div>
        )}

        {data.items.length === 0 ? (
          <div className="dash-card p-10 text-center space-y-2">
            <p className="text-[14px] font-semibold text-[var(--dash-ink)]">
              No matching store subscriptions
            </p>
            <p className="text-[13px] text-[var(--dash-ink-tertiary)]">
              {hasActiveFilters
                ? "Try clearing your search or status filters."
                : "No stores have been onboarded yet."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block dash-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--dash-ink-tertiary)]">
                      <th className="py-3 px-4">Store</th>
                      <th className="py-3 px-4">Owner</th>
                      <th className="py-3 px-4">Current Plan</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Renewal / Expiry</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--dash-border)] text-[13px]">
                    {data.items.map((item) => {
                      const statusMeta = getSubscriptionStatusMeta(
                        item.computedStatus,
                      );
                      return (
                        <tr
                          key={item.storeId}
                          className="hover:bg-[var(--dash-surface-subtle)]/70 transition-[background-color] duration-150"
                        >
                          <td className="py-3.5 px-4">
                            <div className="min-w-0">
                              <Link
                                href={`/admin/stores/${item.storeId}`}
                                className="font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-[color] duration-150"
                              >
                                {item.storeName}
                              </Link>
                              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--dash-ink-tertiary)]">
                                <span>/{item.slug}</span>
                                <span>·</span>
                                <span>{item.nicheName}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[var(--dash-ink)]">
                              {item.owner.name}
                            </p>
                            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                              {item.owner.email}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${getPlanTierBadgeClasses(item.plan)}`}
                            >
                              {formatPlanTierLabel(item.plan)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${statusMeta.badgeClasses}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {renderExpiryCell(item)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => handleOpenMenu(e, item)}
                              aria-label={`Actions for ${item.storeName}`}
                              className="w-9 h-9 rounded-lg inline-flex items-center justify-center border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                            >
                              <MoreHorizontalIcon className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {data.items.map((item) => {
                const statusMeta = getSubscriptionStatusMeta(
                  item.computedStatus,
                );
                return (
                  <div key={item.storeId} className="dash-card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/stores/${item.storeId}`}
                          className="text-[14px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate block"
                        >
                          {item.storeName}
                        </Link>
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                          {item.owner.name} · {item.owner.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleOpenMenu(e, item)}
                        aria-label={`Actions for ${item.storeName}`}
                        className="w-11 h-11 rounded-lg inline-flex items-center justify-center border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] shrink-0"
                      >
                        <MoreHorizontalIcon className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${getPlanTierBadgeClasses(item.plan)}`}
                      >
                        {formatPlanTierLabel(item.plan)}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${statusMeta.badgeClasses}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-[var(--dash-border)] flex items-center justify-between text-[12px]">
                      <span className="text-[var(--dash-ink-tertiary)]">
                        Expiry
                      </span>
                      {renderExpiryCell(item)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Pagination */}
      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 dash-card px-4 py-3 text-[12.5px]">
          <p className="text-[var(--dash-ink-tertiary)] tabular-nums">
            Page {data.pagination.page} of {data.pagination.totalPages} (
            {data.pagination.total} stores)
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={data.pagination.page <= 1}
              onClick={() => applyPatch({ page: data.pagination.page - 1 })}
              className="dash-btn-secondary h-9 px-3 inline-flex items-center gap-1 disabled:opacity-40"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              Prev
            </button>
            <button
              type="button"
              disabled={data.pagination.page >= data.pagination.totalPages}
              onClick={() => applyPatch({ page: data.pagination.page + 1 })}
              className="dash-btn-secondary h-9 px-3 inline-flex items-center gap-1 disabled:opacity-40"
            >
              Next
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Portal Action Menu */}
      {isHydrated &&
        openMenu &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: openMenu.top,
              left: openMenu.left,
              width: 216,
            }}
            className="z-50 dash-card p-1.5 shadow-xl border border-[var(--dash-border-strong)]"
            role="menu"
          >
            <Link
              href={`/admin/stores/${openMenu.item.storeId}`}
              onClick={() => setOpenMenu(null)}
              className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] flex items-center gap-2"
              role="menuitem"
            >
              <EyeIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
              View Store Details
            </Link>

            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const target = openMenu.item;
                    setOpenMenu(null);
                    setOverrideTarget(target);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] flex items-center gap-2 text-left"
                  role="menuitem"
                >
                  <RefreshCwIcon className="w-4 h-4 text-[var(--dash-brand)]" />
                  Grant / Override Plan
                </button>

                {openMenu.item.plan !== "FREE" && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = openMenu.item;
                      setOpenMenu(null);
                      setExtendTarget(target);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] flex items-center gap-2 text-left"
                    role="menuitem"
                  >
                    <CalendarIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    Extend Expiry
                  </button>
                )}

                {(openMenu.item.plan !== "FREE" ||
                  openMenu.item.planStatus !== "ACTIVE" ||
                  openMenu.item.planExpiresAt !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = openMenu.item;
                      setOpenMenu(null);
                      setRevokeTarget(target);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] flex items-center gap-2 text-left"
                    role="menuitem"
                  >
                    <XCircleIcon className="w-4 h-4" />
                    Revoke to Free
                  </button>
                )}
              </>
            )}
          </div>,
          document.body,
        )}

      {/* Modals */}
      <OverrideSubscriptionModal
        isOpen={Boolean(overrideTarget)}
        item={overrideTarget}
        onClose={() => setOverrideTarget(null)}
        onSuccess={() => void fetchSubscriptions(query)}
      />
      <ExtendSubscriptionModal
        isOpen={Boolean(extendTarget)}
        item={extendTarget}
        onClose={() => setExtendTarget(null)}
        onSuccess={() => void fetchSubscriptions(query)}
      />
      <RevokeSubscriptionModal
        isOpen={Boolean(revokeTarget)}
        item={revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onSuccess={() => void fetchSubscriptions(query)}
      />
    </div>
  );
}
