"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import PageLoader from "@/src/components/page-loader";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  UsersIcon,
} from "@/src/components/icons";
import AdminPageHeader from "./admin-page-header";
import AdPoolModal from "./ad-pool-modal";
import {
  formatAdPoolDate,
  formatNaira,
  getAdPoolStatusMeta,
  getFundingPercent,
  type AdminAdPoolListItem,
  type AdminNicheOption,
} from "@/src/lib/admin/ad-pools-shared";
import type { UserRole } from "@/src/lib/auth/roles";

export interface AdPoolsQueryState {
  q: string;
  status: string;
  nicheId: string;
}

interface AdPoolsClientProps {
  initialPools: AdminAdPoolListItem[];
  niches: AdminNicheOption[];
  initialQuery: AdPoolsQueryState;
  actorRole: UserRole;
}

function buildSearchParams(q: AdPoolsQueryState): string {
  const params = new URLSearchParams();
  if (q.q.trim()) params.set("q", q.q.trim());
  if (q.status && q.status !== "all") params.set("status", q.status);
  if (q.nicheId && q.nicheId !== "all") params.set("nicheId", q.nicheId);
  return params.toString();
}

export default function AdPoolsClient({
  initialPools,
  niches,
  initialQuery,
  actorRole,
}: AdPoolsClientProps) {
  const router = useRouter();
  const isSuperAdmin = actorRole === "SUPER_ADMIN";

  const [pools, setPools] = useState<AdminAdPoolListItem[]>(initialPools);
  const [nicheOptions, setNicheOptions] = useState<AdminNicheOption[]>(niches);
  const [query, setQuery] = useState<AdPoolsQueryState>(initialQuery);
  const [searchInput, setSearchInput] = useState<string>(initialQuery.q);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPool, setEditingPool] = useState<AdminAdPoolListItem | null>(
    null,
  );

  const activeController = useRef<AbortController | null>(null);

  const fetchPools = useCallback(async (nextQuery: AdPoolsQueryState) => {
    activeController.current?.abort();
    const controller = new AbortController();
    activeController.current = controller;

    setLoading(true);
    setFetchError(null);
    try {
      const qs = buildSearchParams(nextQuery);
      const res = await fetch(`/api/admin/ad-pools${qs ? `?${qs}` : ""}`, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error ?? `Request failed (${res.status})`);
      }
      const json = (await res.json()) as {
        items: AdminAdPoolListItem[];
        niches: AdminNicheOption[];
      };
      setPools(json.items);
      if (json.niches) setNicheOptions(json.niches);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setFetchError(
        err instanceof Error ? err.message : "Failed to load niche ad pools.",
      );
    } finally {
      if (activeController.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  const applyPatch = useCallback(
    (patch: Partial<AdPoolsQueryState>) => {
      const next: AdPoolsQueryState = { ...query, ...patch };
      setQuery(next);
      const qs = buildSearchParams(next);
      router.replace(`/admin/ad-pools${qs ? `?${qs}` : ""}`, {
        scroll: false,
      });
      void fetchPools(next);
    },
    [query, router, fetchPools],
  );

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === query.q.trim()) return;
    const handle = setTimeout(() => {
      applyPatch({ q: trimmed });
    }, 300);
    return () => clearTimeout(handle);
  }, [searchInput, query.q, applyPatch]);

  const totalCollected = pools.reduce((acc, p) => acc + p.collectedAmount, 0);
  const totalTarget = pools.reduce((acc, p) => acc + p.targetBudget, 0);
  const activeCount = pools.filter(
    (p) => p.status === "OPEN" || p.status === "RUNNING",
  ).length;
  const totalParticipants = pools.reduce(
    (acc, p) => acc + p.activeParticipantsCount,
    0,
  );

  const hasActiveFilters = Boolean(
    query.q.trim() ||
      (query.status && query.status !== "all") ||
      (query.nicheId && query.nicheId !== "all"),
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Niche Ad Pools"
        subtitle="Coordinate pooled marketing campaigns across stores in the same niche."
        actions={
          <div className="flex items-center gap-2">
            {!isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                <ShieldCheckIcon className="w-3.5 h-3.5" />
                Read-only (Moderator)
              </span>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingPool(null);
                  setModalOpen(true);
                }}
                className="dash-btn-primary h-10 px-4 text-[13px] inline-flex items-center gap-1.5"
              >
                <PlusIcon className="w-4 h-4" />
                Create Ad Pool
              </button>
            )}
          </div>
        }
        stackActionsOnMobile
      />

      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="dash-card p-3.5">
          <p className="dash-overline">Total Pools</p>
          <p className="dash-metric mt-1">{pools.length}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
            {activeCount} open or running
          </p>
        </div>
        <div className="dash-card p-3.5">
          <p className="dash-overline">Collected Funds</p>
          <p className="dash-metric mt-1">{formatNaira(totalCollected)}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1 tabular-nums">
            Target {formatNaira(totalTarget)}
          </p>
        </div>
        <div className="dash-card p-3.5">
          <p className="dash-overline">Overall Funding</p>
          <p className="dash-metric mt-1">
            {getFundingPercent(totalCollected, totalTarget)}%
          </p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
            Across visible pools
          </p>
        </div>
        <div className="dash-card p-3.5">
          <p className="dash-overline">Active Stores</p>
          <p className="dash-metric mt-1">{totalParticipants}</p>
          <p className="text-[11px] text-[var(--dash-ink-tertiary)] mt-1">
            Participating placements
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="dash-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <FloatingLabelInput
              name="ad-pools-search"
              placeholder="Search pool name or niche..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              icon={<SearchIcon className="w-4 h-4" />}
              margin="mb-0"
            />
          </div>

          <div className="md:col-span-3">
            <FloatingLabelSelect
              name="ad-pools-status"
              placeholder="Status"
              value={query.status}
              onChange={(val) => applyPatch({ status: String(val) })}
              margin="mb-0"
              options={[
                { value: "all", label: "All statuses" },
                { value: "DRAFT", label: "Draft" },
                { value: "OPEN", label: "Open" },
                { value: "RUNNING", label: "Running" },
                { value: "PAUSED", label: "Paused" },
                { value: "COMPLETED", label: "Completed" },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <FloatingLabelSelect
              name="ad-pools-niche"
              placeholder="Niche"
              value={query.nicheId}
              onChange={(val) => applyPatch({ nicheId: String(val) })}
              margin="mb-0"
              options={[
                { value: "all", label: "All niches" },
                ...nicheOptions.map((n) => ({
                  value: n.id,
                  label: n.name,
                })),
              ]}
            />
          </div>

          <div className="md:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  applyPatch({ q: "", status: "all", nicheId: "all" });
                }}
                className="text-[12px] font-medium text-[var(--dash-brand)] hover:underline py-2"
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

      {/* Pools List */}
      <section className="relative">
        {loading && (
          <div className="absolute inset-0 z-10 bg-white/60 backdrop-blur-[1px] flex items-center justify-center rounded-[12px]">
            <PageLoader
              message="Updating ad pools..."
              className="min-h-0 py-6"
            />
          </div>
        )}

        {pools.length === 0 ? (
          <div className="dash-card p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] mx-auto flex items-center justify-center">
              <TrendingUpIcon className="w-5 h-5 text-[var(--dash-ink-tertiary)]" />
            </div>
            <div>
              <p className="text-[14px] font-semibold text-[var(--dash-ink)]">
                {hasActiveFilters
                  ? "No ad pools match these filters"
                  : "No niche ad pools yet"}
              </p>
              <p className="text-[13px] text-[var(--dash-ink-tertiary)] mt-1">
                {hasActiveFilters
                  ? "Try adjusting your search or filter criteria."
                  : "Create your first niche group ad pool to coordinate vendor campaign budgets."}
              </p>
            </div>
            {isSuperAdmin && !hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setEditingPool(null);
                  setModalOpen(true);
                }}
                className="dash-btn-primary h-10 px-4 text-[13px] inline-flex items-center gap-1.5"
              >
                <PlusIcon className="w-4 h-4" />
                Create Ad Pool
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pools.map((pool) => {
              const statusMeta = getAdPoolStatusMeta(pool.status);
              const fundingPct = getFundingPercent(
                pool.collectedAmount,
                pool.targetBudget,
              );

              return (
                <article
                  key={pool.id}
                  className="dash-card p-5 flex flex-col justify-between gap-4 hover:border-[var(--dash-border-strong)] transition-[border-color] duration-150"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/admin/ad-pools/${pool.id}`}
                          className="text-[15px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-[color] duration-150 block truncate"
                        >
                          {pool.name}
                        </Link>
                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                            {pool.niche.name}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                            <UsersIcon className="w-3.5 h-3.5" />
                            {pool.activeParticipantsCount} active{" "}
                            {pool.activeParticipantsCount === 1
                              ? "store"
                              : "stores"}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border shrink-0 ${statusMeta.badgeClasses}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* Budget Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-[12.5px] tabular-nums">
                        <span className="font-semibold text-[var(--dash-ink)]">
                          {formatNaira(pool.collectedAmount)} collected
                        </span>
                        <span className="text-[var(--dash-ink-tertiary)]">
                          of {formatNaira(pool.targetBudget)} ({fundingPct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--dash-brand)] transition-[width] duration-200"
                          style={{ width: `${fundingPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                      <span>
                        Window:{" "}
                        {pool.startDate || pool.endDate
                          ? `${formatAdPoolDate(pool.startDate)} – ${formatAdPoolDate(pool.endDate)}`
                          : "Unscheduled"}
                      </span>
                      {pool.targetUrl && (
                        <span className="truncate max-w-[180px]">
                          {pool.targetUrl}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--dash-border)] flex items-center justify-between gap-2">
                    {isSuperAdmin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPool(pool);
                          setModalOpen(true);
                        }}
                        className="dash-btn-secondary h-9 px-3 text-[12.5px] inline-flex items-center gap-1.5"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                        Edit Details
                      </button>
                    ) : (
                      <span className="text-[12px] text-[var(--dash-ink-muted)]">
                        Updated {formatAdPoolDate(pool.updatedAt)}
                      </span>
                    )}

                    <Link
                      href={`/admin/ad-pools/${pool.id}`}
                      className="h-9 px-3.5 rounded-lg text-[12.5px] font-medium bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border border-[var(--dash-brand-border)] hover:opacity-90 inline-flex items-center gap-1.5"
                    >
                      Manage Pool
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AdPoolModal
        isOpen={modalOpen}
        pool={editingPool}
        niches={nicheOptions}
        onClose={() => {
          setModalOpen(false);
          setEditingPool(null);
        }}
        onSuccess={() => void fetchPools(query)}
      />
    </div>
  );
}
