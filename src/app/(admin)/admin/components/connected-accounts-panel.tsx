"use client";

import React, { useTransition } from "react";
import {
  syncConnectedStoreAction,
  type ConnectedStoreAccountDTO,
} from "@/src/actions/admin.actions";
import { RefreshCwIcon, StoreIcon } from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";

interface ConnectedAccountsPanelProps {
  stores: ConnectedStoreAccountDTO[];
  canSync: boolean;
}

function getStatusPillStyle(status: string): string {
  if (status === "active") {
    return "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border border-[var(--dash-success-border)]";
  }
  if (status === "restricted") {
    return "bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] border border-[var(--dash-danger-border)]";
  }
  return "bg-[var(--dash-warning-soft)] text-[var(--dash-warning)] border border-[var(--dash-border)]";
}

function SyncStoreButton({
  storeId,
  storeName,
}: {
  storeId: string;
  storeName: string;
}) {
  const [isPending, startTransition] = useTransition();
  const { showToast } = useToast();

  const handleSync = () => {
    startTransition(async () => {
      try {
        await syncConnectedStoreAction(storeId);
        showToast(
          "Account synced",
          `Updated Bachs capability status for ${storeName}.`,
          "success",
        );
      } catch (error) {
        showToast(
          "Sync failed",
          error instanceof Error
            ? error.message
            : "Unable to sync store from Bachs.",
          "error",
        );
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleSync}
      disabled={isPending}
      className="dash-btn-secondary inline-flex items-center gap-1.5 h-9 px-3.5 text-[12.5px] shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <RefreshCwIcon
        className={`w-3.5 h-3.5 ${isPending ? "animate-spin" : ""}`}
        strokeWidth={1.75}
      />
      <span>{isPending ? "Syncing..." : "Sync from Bachs"}</span>
    </button>
  );
}

export default function ConnectedAccountsPanel({
  stores,
  canSync,
}: ConnectedAccountsPanelProps) {
  if (stores.length === 0) {
    return (
      <div className="dash-card p-8 text-center">
        <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-3 text-[var(--dash-ink-tertiary)]">
          <StoreIcon className="w-5 h-5" strokeWidth={1.6} />
        </div>
        <p className="dash-item-title">No connected payment accounts</p>
        <p className="dash-body-sm mt-1">
          Stores that connect Bachs Connect onboarding will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="dash-card overflow-hidden">
      <div className="divide-y divide-[var(--dash-border)]">
        {stores.map((store) => (
          <div
            key={store.storeId}
            className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="dash-item-title truncate">{store.storeName}</p>
                <span className="font-mono text-[11px] text-[var(--dash-ink-tertiary)]">
                  /{store.slug}
                </span>
              </div>

              <p className="dash-body-sm mt-0.5 truncate">
                {store.contactEmail || "No contact email"}
                {store.bachsAccountId ? (
                  <span className="font-mono text-[11.5px] text-[var(--dash-ink-tertiary)]">
                    {" "}
                    · {store.bachsAccountId}
                  </span>
                ) : null}
              </p>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${getStatusPillStyle(
                    store.bachsOnboardingStatus,
                  )}`}
                >
                  {store.bachsOnboardingStatus.replaceAll("_", " ")}
                </span>

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                    store.bachsChargesEnabled
                      ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]"
                  }`}
                >
                  {store.bachsChargesEnabled ? "Charges enabled" : "Charges off"}
                </span>

                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                    store.bachsPayoutsEnabled
                      ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                      : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]"
                  }`}
                >
                  {store.bachsPayoutsEnabled ? "Payouts enabled" : "Payouts off"}
                </span>
              </div>
            </div>

            {canSync && (
              <SyncStoreButton
                storeId={store.storeId}
                storeName={store.storeName}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
