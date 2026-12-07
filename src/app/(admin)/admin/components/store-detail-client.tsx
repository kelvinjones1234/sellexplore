"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { syncConnectedStoreAction } from "@/src/actions/admin.actions";
import { setStoreWholesalerStatusAction } from "@/src/actions/admin-wholesale.actions";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BadgeCheckIcon,
  LayersIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { AdminStoreDetailDTO } from "@/src/lib/admin/stores";
import { getStoreUrl } from "@/src/lib/site";
import AdminPageHeader from "./admin-page-header";
import SuspendStoreModal from "./suspend-store-modal";

interface StoreDetailClientProps {
  store: AdminStoreDetailDTO;
  canVerify: boolean;
  canSyncBachs: boolean;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default function StoreDetailClient({
  store,
  canVerify,
  canSyncBachs,
}: StoreDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [isMutating, setIsMutating] = useState(false);
  const [isSyncPending, startSyncTransition] = useTransition();
  const [showSuspendModal, setShowSuspendModal] = useState(false);

  const handleUnsuspend = async () => {
    setIsMutating(true);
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
        `${store.storeName} is active again.`,
        "success",
      );
      router.refresh();
    } catch (err) {
      showToast(
        "Unsuspend failed",
        err instanceof Error ? err.message : "Unable to unsuspend store.",
        "error",
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleMakeWholesaler = async () => {
    if (store.status === "suspended" || isMutating) return;
    setIsMutating(true);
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
        `${store.storeName} is now an approved wholesaler.`,
        "success",
      );
      router.refresh();
    } catch (err) {
      showToast(
        "Approval failed",
        err instanceof Error ? err.message : "Unable to approve wholesaler.",
        "error",
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleToggleVerify = async () => {
    const nextVerified = !store.isVerified;
    setIsMutating(true);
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
          nextVerified ? "now carries a verified badge." : "is now unverified."
        }`,
        "success",
      );
      router.refresh();
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update verification.",
        "error",
      );
    } finally {
      setIsMutating(false);
    }
  };

  const handleSyncBachs = () => {
    startSyncTransition(async () => {
      try {
        await syncConnectedStoreAction(store.id);
        showToast(
          "Account synced",
          `Updated Bachs capability status for ${store.storeName}.`,
          "success",
        );
        router.refresh();
      } catch (err) {
        showToast(
          "Sync failed",
          err instanceof Error ? err.message : "Unable to sync Bachs account.",
          "error",
        );
      }
    });
  };

  return (
    <div className="space-y-4 md:space-y-5">
      <AdminPageHeader
        title={store.storeName}
        subtitle={`/${store.slug} · ${store.niche.name}`}
        backHref="/admin/stores"
        backLabel="Back to stores"
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={getStoreUrl(store.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px]"
            >
              <span>Inspect storefront</span>
              <ArrowUpRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            </a>

            {canVerify && (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleToggleVerify()}
                className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px] disabled:opacity-50"
              >
                <BadgeCheckIcon className="w-4 h-4" strokeWidth={1.75} />
                <span>{store.isVerified ? "Unverify" : "Verify store"}</span>
              </button>
            )}

            {store.isApprovedWholesaler ? (
              <Link
                href={`/admin/wholesale/${store.id}`}
                className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px]"
              >
                <LayersIcon className="w-4 h-4 text-[var(--dash-brand)]" strokeWidth={1.75} />
                <span>Manage Wholesale</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={isMutating || store.status === "suspended"}
                onClick={() => void handleMakeWholesaler()}
                className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px] disabled:opacity-50"
              >
                <LayersIcon className="w-4 h-4 text-[var(--dash-brand)]" strokeWidth={1.75} />
                <span>Make Wholesaler</span>
              </button>
            )}

            {store.status === "suspended" ? (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleUnsuspend()}
                className="dash-btn-primary h-9 px-4 text-[12.5px] disabled:opacity-50"
              >
                Unsuspend store
              </button>
            ) : (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setShowSuspendModal(true)}
                className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[12.5px] font-medium active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-50"
              >
                Suspend store
              </button>
            )}
          </div>
        }
      />

      {/* Suspension Alert */}
      {store.suspendedAt && (
        <div
          role="alert"
          className="dash-card p-4 bg-[var(--dash-surface)] border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-danger)] flex items-start gap-3"
        >
          <AlertTriangleIcon
            className="w-4 h-4 text-[var(--dash-danger)] shrink-0 mt-0.5"
            strokeWidth={1.75}
          />
          <div className="min-w-0 text-[13px] leading-[1.45] text-[var(--dash-ink-secondary)]">
            <p className="font-semibold text-[var(--dash-danger)]">
              Store suspended on {formatDateTime(store.suspendedAt)}
              {store.suspendedBy
                ? ` by ${store.suspendedBy.name} (${store.suspendedBy.email})`
                : ""}
            </p>
            <p className="mt-1">
              Reason: {store.suspendedReason || "No reason recorded."}
            </p>
          </div>
        </div>
      )}

      {/* Stat Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="dash-card p-4">
          <p className="dash-overline">Status</p>
          <div className="mt-2 flex items-center gap-2 flex-wrap">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium border capitalize ${
                store.status === "suspended"
                  ? "bg-[var(--dash-danger)] text-white border-transparent"
                  : store.status === "maintenance"
                    ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                    : "bg-[var(--dash-success)] text-white border-transparent"
              }`}
            >
              {store.status}
            </span>
            {store.isVerified && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-brand)] text-white border border-transparent">
                <BadgeCheckIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                Verified
              </span>
            )}
            {store.isApprovedWholesaler && (
              <Link
                href={`/admin/wholesale/${store.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[var(--dash-brand)] text-white border border-transparent"
              >
                <LayersIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                Wholesaler
              </Link>
            )}
          </div>
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Products</p>
          <p className="dash-metric mt-1.5">{store.productsCount}</p>
          <p className="dash-caption mt-1">
            {store.categoriesCount} categories
          </p>
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Orders</p>
          <p className="dash-metric mt-1.5">{store.ordersCount}</p>
          <p className="dash-caption mt-1">{store.customersCount} customers</p>
        </div>

        <div className="dash-card p-4">
          <p className="dash-overline">Plan</p>
          <p className="dash-metric mt-1.5">{store.plan}</p>
          <p className="dash-caption mt-1">Current tier</p>
        </div>
      </section>

      {/* Store Metadata & Connected Account */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="dash-card p-4 sm:p-5 space-y-3">
          <h2 className="dash-section-title">Store &amp; Owner Profile</h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <div>
              <dt className="dash-overline">Owner</dt>
              <dd className="mt-1 font-medium text-[var(--dash-ink)]">
                <Link
                  href={`/admin/users/${store.owner.id}`}
                  className="hover:text-[var(--dash-brand)] transition-colors"
                >
                  {store.owner.name}
                </Link>
              </dd>
              <dd className="text-[12px] text-[var(--dash-ink-tertiary)] break-all">
                {store.owner.email}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Contact</dt>
              <dd className="mt-1 text-[var(--dash-ink-secondary)] break-all">
                {store.contactEmail || "—"}
              </dd>
              <dd className="font-mono text-[12px] text-[var(--dash-ink-tertiary)]">
                {store.phone || "—"}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Location &amp; Niche</dt>
              <dd className="mt-1 text-[var(--dash-ink-secondary)]">
                {store.location} · {store.niche.name}
              </dd>
            </div>

            <div>
              <dt className="dash-overline">Created</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                {formatDateTime(store.createdAt)}
              </dd>
            </div>

            <div className="sm:col-span-2">
              <dt className="dash-overline">Store ID</dt>
              <dd className="mt-1 font-mono text-[12px] text-[var(--dash-ink-tertiary)] break-all">
                {store.id}
              </dd>
            </div>
          </dl>
        </div>

        <div className="dash-card p-4 sm:p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="dash-section-title">Bachs Connected Account</h2>

              {canSyncBachs && store.bachsAccountId && (
                <button
                  type="button"
                  disabled={isSyncPending}
                  onClick={handleSyncBachs}
                  className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12px] disabled:opacity-60"
                >
                  <RefreshCwIcon
                    className={`w-3.5 h-3.5 ${
                      isSyncPending ? "animate-spin" : ""
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{isSyncPending ? "Syncing..." : "Sync from Bachs"}</span>
                </button>
              )}
            </div>

            {!store.bachsAccountId ? (
              <p className="dash-body-sm">
                This store has not initiated Bachs Connect onboarding yet.
              </p>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="dash-overline">Account ID</p>
                  <p className="mt-1 font-mono text-[12.5px] text-[var(--dash-ink)] break-all">
                    {store.bachsAccountId}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]">
                    Status: {store.bachsOnboardingStatus.replaceAll("_", " ")}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      store.bachsChargesEnabled
                        ? "bg-[var(--dash-success)] text-white border-transparent"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                    }`}
                  >
                    {store.bachsChargesEnabled
                      ? "Charges enabled"
                      : "Charges off"}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                      store.bachsPayoutsEnabled
                        ? "bg-[var(--dash-success)] text-white border-transparent"
                        : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                    }`}
                  >
                    {store.bachsPayoutsEnabled
                      ? "Payouts enabled"
                      : "Payouts off"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {store.verifiedAt && (
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] pt-3 border-t border-[var(--dash-border)] tabular-nums">
              Verified on {formatDateTime(store.verifiedAt)}
            </p>
          )}
        </div>
      </section>

      {/* Store Audit Trail */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="dash-section-title">Store Audit Trail</h2>
          <Link
            href="/admin/audit-logs?targetType=STORE"
            className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1"
          >
            <span>All store logs</span>
            <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
          </Link>
        </div>

        <div className="dash-card overflow-hidden">
          {store.auditLogs.length === 0 ? (
            <div className="p-6 text-center dash-body-sm">
              No governance actions have been logged for this store yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--dash-border)]">
              {store.auditLogs.map((entry) => (
                <div key={entry.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)] font-mono text-[11px] font-medium">
                        {entry.action}
                      </span>
                      <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                        {entry.actor.name}
                      </span>
                      <span className="text-[12px] text-[var(--dash-ink-tertiary)]">
                        ({entry.actor.email})
                      </span>
                    </div>

                    <span className="font-mono text-[11.5px] text-[var(--dash-ink-muted)] tabular-nums">
                      {formatDateTime(entry.createdAt)}
                      {entry.ipAddress ? ` · ${entry.ipAddress}` : ""}
                    </span>
                  </div>

                  <pre className="p-2.5 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] font-mono text-[11.5px] text-[var(--dash-ink-secondary)] overflow-x-auto">
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <SuspendStoreModal
        store={
          showSuspendModal
            ? {
                id: store.id,
                storeName: store.storeName,
                slug: store.slug,
              }
            : null
        }
        onClose={() => setShowSuspendModal(false)}
        onSuccess={() => {
          showToast(
            "Store suspended",
            `${store.storeName} has been suspended.`,
            "success",
          );
          router.refresh();
        }}
      />
    </div>
  );
}
