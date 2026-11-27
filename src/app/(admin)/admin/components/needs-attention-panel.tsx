"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { syncConnectedStoreAction } from "@/src/actions/admin.actions";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CreditCardIcon,
  RefreshCwIcon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import type { NeedsAttentionData } from "@/src/lib/admin/overview";
import { getStoreUrl } from "@/src/lib/site";

interface NeedsAttentionPanelProps {
  data: NeedsAttentionData;
  canSyncBachs: boolean;
  onSynced?: () => void;
}

function statusPillClasses(status: string): string {
  if (status === "restricted") {
    return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border-[var(--dash-danger-border)]";
  }
  return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border-[var(--dash-border)]";
}

export default function NeedsAttentionPanel({
  data,
  canSyncBachs,
  onSynced,
}: NeedsAttentionPanelProps) {
  const { showToast } = useToast();
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSync = (storeId: string, storeName: string) => {
    setSyncingId(storeId);
    startTransition(async () => {
      try {
        await syncConnectedStoreAction(storeId);
        showToast(
          "Account synced",
          `Refreshed Bachs capability status for ${storeName}.`,
          "success",
        );
        onSynced?.();
      } catch (error) {
        showToast(
          "Sync failed",
          error instanceof Error
            ? error.message
            : "Unable to sync store from Bachs.",
          "error",
        );
      } finally {
        setSyncingId(null);
      }
    });
  };

  const {
    connectedAccounts,
    maintenanceStores,
    suspendedStores,
    payments,
    totalActionableCount,
  } = data;

  return (
    <div className="dash-card p-4 sm:p-5 flex flex-col justify-between h-full space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="dash-section-title">Needs Attention</h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums border ${
                totalActionableCount > 0
                  ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                  : "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
              }`}
            >
              {totalActionableCount > 0
                ? `${totalActionableCount} open`
                : "All clear"}
            </span>
          </div>
          <p className="dash-body-sm mt-0.5">
            Payment onboarding gaps, maintenance stores, and payout alerts.
          </p>
        </div>

        <Link
          href="/admin/stores"
          className="text-[12.5px] font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] transition-colors inline-flex items-center gap-1 shrink-0"
        >
          <span>Stores</span>
          <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
        </Link>
      </div>

      {/* Connected Accounts Health Summary */}
      <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
            <CreditCardIcon className="w-4 h-4" strokeWidth={1.6} />
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[var(--dash-ink)] truncate">
              Bachs Connect Health
            </p>
            <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
              {connectedAccounts.active} active of{" "}
              {connectedAccounts.totalConnected} connected
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-medium tabular-nums">
          {connectedAccounts.restricted > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
              {connectedAccounts.restricted} restricted
            </span>
          )}
          {connectedAccounts.pending > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border)]">
              {connectedAccounts.pending} pending
            </span>
          )}
        </div>
      </div>

      {/* Actionable Queue */}
      {totalActionableCount === 0 ? (
        <div className="flex-1 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-5 flex flex-col items-center justify-center text-center">
          <CheckCircle2Icon
            className="w-6 h-6 text-[var(--dash-success)] mb-2"
            strokeWidth={1.75}
          />
          <p className="dash-item-title">Everything looks healthy</p>
          <p className="dash-body-sm mt-1">
            No restricted Bachs accounts, maintenance stores, or failed payouts
            need review.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
          {/* Payment / Payout Alerts */}
          {(payments.failedOrDisputed > 0 || payments.failedPayouts > 0) && (
            <div className="p-3 rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangleIcon
                  className="w-4 h-4 text-[var(--dash-danger)] shrink-0"
                  strokeWidth={1.75}
                />
                <p className="text-[12.5px] font-medium text-[var(--dash-danger)] truncate tabular-nums">
                  {payments.failedOrDisputed > 0 &&
                    `${payments.failedOrDisputed} failed/disputed payment(s)`}
                  {payments.failedOrDisputed > 0 &&
                    payments.failedPayouts > 0 &&
                    " · "}
                  {payments.failedPayouts > 0 &&
                    `${payments.failedPayouts} failed payout(s)`}
                </p>
              </div>
              <Link
                href="/admin/stores"
                className="text-[12px] font-medium text-[var(--dash-danger)] hover:underline shrink-0"
              >
                Inspect
              </Link>
            </div>
          )}

          {/* Suspended Stores */}
          {suspendedStores.items.map((store) => (
            <div
              key={store.storeId}
              className="p-3 rounded-[10px] border border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                    {store.storeName}
                  </p>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-surface)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]">
                    Suspended
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--dash-ink-secondary)] truncate mt-0.5">
                  /{store.slug}
                  {store.suspendedReason ? ` · ${store.suspendedReason}` : ""}
                </p>
              </div>

              <Link
                href={`/admin/stores/${store.storeId}`}
                className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-2.5 text-[11.5px] shrink-0"
              >
                <span>Review</span>
              </Link>
            </div>
          ))}

          {/* Incomplete / Restricted Connected Accounts */}
          {connectedAccounts.items.map((account) => {
            const syncingThis = isPending && syncingId === account.storeId;
            return (
              <div
                key={account.storeId}
                className="p-3 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                      {account.storeName}
                    </p>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium capitalize border ${statusPillClasses(
                        account.onboardingStatus,
                      )}`}
                    >
                      {account.onboardingStatus.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                    /{account.slug} ·{" "}
                    {!account.chargesEnabled
                      ? "Charges off"
                      : !account.payoutsEnabled
                        ? "Payouts off"
                        : "Onboarding incomplete"}
                  </p>
                </div>

                {canSyncBachs ? (
                  <button
                    type="button"
                    disabled={syncingThis}
                    onClick={() =>
                      handleSync(account.storeId, account.storeName)
                    }
                    className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-2.5 text-[11.5px] shrink-0 disabled:opacity-60"
                  >
                    <RefreshCwIcon
                      className={`w-3 h-3 ${syncingThis ? "animate-spin" : ""}`}
                      strokeWidth={1.75}
                    />
                    <span>{syncingThis ? "Syncing" : "Sync"}</span>
                  </button>
                ) : (
                  <Link
                    href="/admin/stores"
                    className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-2.5 text-[11.5px] shrink-0"
                  >
                    <span>Inspect</span>
                  </Link>
                )}
              </div>
            );
          })}

          {/* Stores in Maintenance Mode */}
          {maintenanceStores.items.map((store) => (
            <div
              key={store.storeId}
              className="p-3 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                    {store.storeName}
                  </p>
                  <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]">
                    Maintenance
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                  /{store.slug} · {store.ownerEmail}
                </p>
              </div>

              <a
                href={getStoreUrl(store.slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-2.5 text-[11.5px] shrink-0"
              >
                <span>Open</span>
                <ArrowUpRightIcon className="w-3 h-3" strokeWidth={1.75} />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
