"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  EditIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UsersIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import { useToast } from "@/src/context/toast-context";
import AdminPageHeader from "./admin-page-header";
import AdPoolModal from "./ad-pool-modal";
import {
  AD_POOL_STATUSES,
  formatAdPoolDate,
  formatNaira,
  getAdPoolStatusMeta,
  getFundingPercent,
  type AdPoolStatusValue,
  type AdminAdPoolDetailDTO,
  type AdminNicheOption,
} from "@/src/lib/admin/ad-pools-shared";
import {
  formatPlanTierLabel,
  getPlanTierBadgeClasses,
} from "@/src/lib/admin/subscriptions-shared";
import type { UserRole } from "@/src/lib/auth/roles";

interface AdPoolDetailClientProps {
  initialDetail: AdminAdPoolDetailDTO;
  niches: AdminNicheOption[];
  actorRole: UserRole;
}

export default function AdPoolDetailClient({
  initialDetail,
  niches,
  actorRole,
}: AdPoolDetailClientProps) {
  const { showToast } = useToast();
  const isSuperAdmin = actorRole === "SUPER_ADMIN";

  const [detail, setDetail] = useState<AdminAdPoolDetailDTO>(initialDetail);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const [statusLoading, setStatusLoading] = useState<AdPoolStatusValue | null>(
    null,
  );
  const [storeSearch, setStoreSearch] = useState("");
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    initialDetail.eligibleStores[0]?.id ?? "",
  );
  const [contributionInput, setContributionInput] = useState<string>("5000");
  const [addingStore, setAddingStore] = useState(false);
  const [removingParticipantId, setRemovingParticipantId] = useState<
    string | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reloadDetail = useCallback(async () => {
    const res = await fetch(
      `/api/admin/ad-pools/${encodeURIComponent(detail.pool.id)}`,
      { method: "GET", cache: "no-store" },
    );
    if (!res.ok) return;
    const json = (await res.json()) as AdminAdPoolDetailDTO;
    setDetail(json);
    setSelectedStoreId((prev) => {
      if (prev && json.eligibleStores.some((s) => s.id === prev)) return prev;
      return json.eligibleStores[0]?.id ?? "";
    });
  }, [detail.pool.id]);

  const filteredCandidates = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    if (!q) return detail.eligibleStores;
    return detail.eligibleStores.filter(
      (s) =>
        s.storeName.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.nicheName.toLowerCase().includes(q),
    );
  }, [detail.eligibleStores, storeSearch]);

  const activeCandidateId = useMemo(() => {
    if (
      selectedStoreId &&
      filteredCandidates.some((s) => s.id === selectedStoreId)
    ) {
      return selectedStoreId;
    }
    return filteredCandidates[0]?.id ?? "";
  }, [selectedStoreId, filteredCandidates]);

  const handleStatusChange = async (nextStatus: AdPoolStatusValue) => {
    if (nextStatus === detail.pool.status || !isSuperAdmin) return;
    setStatusLoading(nextStatus);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/admin/ad-pools/${encodeURIComponent(detail.pool.id)}/status`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data?.error ?? "Failed to update pool status.");
        return;
      }
      showToast(
        "Status Updated",
        `Pool moved to ${getAdPoolStatusMeta(nextStatus).label}.`,
        "success",
      );
      await reloadDetail();
    } catch {
      setActionError("Network error while changing status.");
    } finally {
      setStatusLoading(null);
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCandidateId) {
      setActionError("Select an eligible store first.");
      return;
    }
    const amount = Number(contributionInput || 0);
    if (!Number.isFinite(amount) || amount < 0) {
      setActionError("Contribution amount must be 0 or greater.");
      return;
    }

    setAddingStore(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/admin/ad-pools/${encodeURIComponent(detail.pool.id)}/participants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeId: activeCandidateId,
            contributionAmount: amount,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data?.error ?? "Failed to add participating store.");
        return;
      }
      showToast(
        "Participant Added",
        `Collected pool total is now ${formatNaira(data.collectedAmount ?? 0)}.`,
        "success",
      );
      await reloadDetail();
    } catch {
      setActionError("Network error while adding participant.");
    } finally {
      setAddingStore(false);
    }
  };

  const handleRemoveParticipant = async (
    participantId: string,
    storeName: string,
  ) => {
    setRemovingParticipantId(participantId);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/admin/ad-pools/${encodeURIComponent(detail.pool.id)}/participants/${encodeURIComponent(participantId)}`,
        { method: "DELETE" },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data?.error ?? "Failed to remove participant.");
        return;
      }
      showToast(
        "Participant Removed",
        `${storeName} removed from pool. Collected total recalculated.`,
        "success",
      );
      await reloadDetail();
    } catch {
      setActionError("Network error while removing participant.");
    } finally {
      setRemovingParticipantId(null);
    }
  };

  const statusMeta = getAdPoolStatusMeta(detail.pool.status);
  const fundingPct = getFundingPercent(
    detail.pool.collectedAmount,
    detail.pool.targetBudget,
  );
  const remainingBudget = Math.max(
    0,
    detail.pool.targetBudget - detail.pool.collectedAmount,
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={detail.pool.name}
        subtitle={`${detail.pool.niche.name} · ${statusMeta.label}`}
        backHref="/admin/ad-pools"
        backLabel="Back to Ad Pools"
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
                onClick={() => setEditModalOpen(true)}
                className="dash-btn-secondary h-9 px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
              >
                <EditIcon className="w-3.5 h-3.5" />
                Edit Details
              </button>
            )}
          </div>
        }
        stackActionsOnMobile
      />

      {actionError && (
        <div className="dash-card p-3.5 border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] text-[13px] flex items-center gap-2">
          <AlertCircleIcon className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* KPI & Status Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 dash-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                Niche: {detail.pool.niche.name}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${statusMeta.badgeClasses}`}
              >
                {statusMeta.label}
              </span>
            </div>
            <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
              {detail.pool.startDate || detail.pool.endDate
                ? `${formatAdPoolDate(detail.pool.startDate)} – ${formatAdPoolDate(detail.pool.endDate)}`
                : "No schedule dates set"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <p className="dash-overline">Target Budget</p>
              <p className="dash-metric text-[18px] mt-1">
                {formatNaira(detail.pool.targetBudget)}
              </p>
            </div>
            <div>
              <p className="dash-overline">Collected</p>
              <p className="dash-metric text-[18px] mt-1 text-[var(--dash-brand)]">
                {formatNaira(detail.pool.collectedAmount)}
              </p>
            </div>
            <div>
              <p className="dash-overline">Remaining</p>
              <p className="dash-metric text-[18px] mt-1">
                {formatNaira(remainingBudget)}
              </p>
            </div>
            <div>
              <p className="dash-overline">Active Stores</p>
              <p className="dash-metric text-[18px] mt-1">
                {detail.pool.activeParticipantsCount}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
              <span>Budget Funding Progress</span>
              <span className="font-semibold">{fundingPct}% funded</span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--dash-surface-inset)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--dash-brand)] transition-[width] duration-200"
                style={{ width: `${fundingPct}%` }}
              />
            </div>
          </div>

          {(detail.pool.targetUrl || detail.pool.notes) && (
            <div className="pt-3 border-t border-[var(--dash-border)] grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--dash-ink-tertiary)]">
                  Target URL
                </p>
                <p className="text-[var(--dash-ink)] mt-0.5 break-all">
                  {detail.pool.targetUrl ?? "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--dash-ink-tertiary)]">
                  Campaign Notes
                </p>
                <p className="text-[var(--dash-ink-secondary)] mt-0.5 whitespace-pre-wrap">
                  {detail.pool.notes ?? "—"}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Status Transition Card */}
        <div className="lg:col-span-4 dash-card p-5 flex flex-col justify-between gap-4">
          <div>
            <p className="dash-overline">Pool Lifecycle</p>
            <h2 className="text-[14px] font-semibold text-[var(--dash-ink)] mt-1">
              Quick Status Transition
            </h2>
            <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-1">
              Move this pool between stages as vendor contributions and ad
              delivery progress.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {AD_POOL_STATUSES.map((st) => {
              const meta = getAdPoolStatusMeta(st);
              const isCurrent = detail.pool.status === st;
              const isBusy = statusLoading === st;
              return (
                <button
                  key={st}
                  type="button"
                  disabled={!isSuperAdmin || isCurrent || statusLoading !== null}
                  onClick={() => void handleStatusChange(st)}
                  className={`h-10 px-3 rounded-lg text-[12.5px] font-medium border transition-[background-color,border-color,color,opacity] duration-150 ${
                    isCurrent
                      ? "bg-[var(--dash-brand-soft)] border-[var(--dash-brand)] text-[var(--dash-brand)] cursor-default"
                      : "bg-[var(--dash-surface)] border-[var(--dash-border-strong)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-50"
                  }`}
                >
                  {isBusy ? "Updating..." : meta.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Add Participant Form (SUPER_ADMIN) */}
      {isSuperAdmin && (
        <section className="dash-card p-5 space-y-4">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[var(--dash-ink)]">
              Add Participating Store
            </h2>
            <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] mt-0.5">
              Same-niche and paid (Grow / Pro) stores are ranked first. Adding
              or removing stores automatically recalculates Collected Amount.
            </p>
          </div>

          <form
            onSubmit={handleAddParticipant}
            className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-4">
              <FloatingLabelInput
                name="participant-store-filter"
                placeholder="Filter eligible stores..."
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                icon={<SearchIcon className="w-4 h-4" />}
                margin="mb-0"
              />
            </div>

            <div className="lg:col-span-4">
              <label
                htmlFor="participant-store-select"
                className="block text-[11.5px] font-medium text-[var(--dash-ink-secondary)] mb-1"
              >
                Eligible Store ({filteredCandidates.length})
              </label>
              <select
                id="participant-store-select"
                value={activeCandidateId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                disabled={filteredCandidates.length === 0 || addingStore}
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] focus:outline-none focus:border-[var(--dash-brand)]"
              >
                {filteredCandidates.length === 0 ? (
                  <option value="">No eligible stores available</option>
                ) : (
                  filteredCandidates.map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.storeName} (/{store.slug}) ·{" "}
                      {formatPlanTierLabel(store.plan)}
                      {store.isSameNiche
                        ? " ★ Same Niche"
                        : ` · ${store.nicheName}`}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="participant-contribution"
                className="block text-[11.5px] font-medium text-[var(--dash-ink-secondary)] mb-1"
              >
                Contribution (₦)
              </label>
              <input
                id="participant-contribution"
                type="number"
                min={0}
                step="0.01"
                value={contributionInput}
                onChange={(e) => setContributionInput(e.target.value)}
                disabled={addingStore}
                className="w-full h-11 px-3 rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[13px] text-[var(--dash-ink)] tabular-nums focus:outline-none focus:border-[var(--dash-brand)]"
              />
            </div>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={addingStore || !activeCandidateId}
                className="dash-btn-primary w-full h-11 px-4 text-[13px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <PlusIcon className="w-4 h-4" />
                {addingStore ? "Adding..." : "Add Store"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Participating Stores List */}
      <section className="dash-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UsersIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
            <h2 className="text-[14.5px] font-semibold text-[var(--dash-ink)]">
              Participating Stores
            </h2>
          </div>
          <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
            {detail.participants.length} total records
          </span>
        </div>

        {detail.participants.length === 0 ? (
          <div className="p-8 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
            No stores have been added to this ad pool yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--dash-ink-tertiary)]">
                  <th className="py-3 px-4">Store</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Store Niche</th>
                  <th className="py-3 px-4">Contribution</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Joined</th>
                  {isSuperAdmin && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--dash-border)] text-[13px]">
                {detail.participants.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--dash-surface-subtle)]/70"
                  >
                    <td className="py-3.5 px-4">
                      <Link
                        href={`/admin/stores/${p.storeId}`}
                        className="font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)]"
                      >
                        {p.storeName}
                      </Link>
                      <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                        /{p.storeSlug}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getPlanTierBadgeClasses(p.storePlan)}`}
                      >
                        {formatPlanTierLabel(p.storePlan)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[var(--dash-ink-secondary)]">
                      {p.storeNicheName}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[var(--dash-ink)] tabular-nums">
                      {formatNaira(p.contributionAmount)}
                    </td>
                    <td className="py-3.5 px-4">
                      {p.status === "ACTIVE" ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]">
                          Removed
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                      {formatAdPoolDate(p.joinedAt)}
                    </td>
                    {isSuperAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {p.status === "ACTIVE" ? (
                          <button
                            type="button"
                            disabled={removingParticipantId === p.id}
                            onClick={() =>
                              void handleRemoveParticipant(p.id, p.storeName)
                            }
                            className="h-9 px-3 rounded-lg text-[12px] font-medium text-[var(--dash-danger)] border border-[var(--dash-danger-border)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <Trash2Icon className="w-3.5 h-3.5" />
                            {removingParticipantId === p.id
                              ? "Removing..."
                              : "Remove"}
                          </button>
                        ) : (
                          <span className="text-[11.5px] text-[var(--dash-ink-muted)]">
                            —
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Audit Logs */}
      <section className="dash-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--dash-border)]">
          <h2 className="text-[14.5px] font-semibold text-[var(--dash-ink)]">
            Pool Audit History
          </h2>
        </div>

        {detail.auditLogs.length === 0 ? (
          <div className="p-6 text-[13px] text-[var(--dash-ink-tertiary)]">
            No audit events recorded for this ad pool yet.
          </div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {detail.auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink)]">
                      {log.action}
                    </span>
                    <span className="font-medium text-[var(--dash-ink)]">
                      {log.actor.name}
                    </span>
                    <span className="text-[var(--dash-ink-tertiary)]">
                      ({log.actor.email})
                    </span>
                  </div>
                  {log.metadata && (
                    <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                      {JSON.stringify(log.metadata)}
                    </p>
                  )}
                </div>
                <span className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                  {new Date(log.createdAt).toLocaleString("en-NG", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <AdPoolModal
        isOpen={editModalOpen}
        pool={detail.pool}
        niches={niches}
        onClose={() => setEditModalOpen(false)}
        onSuccess={() => void reloadDetail()}
      />
    </div>
  );
}
