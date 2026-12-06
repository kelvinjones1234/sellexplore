"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BadgeCheckIcon,
  CheckCircle2Icon,
  ClockIcon,
  CrownIcon,
  EditIcon,
  Loader2Icon,
  LockIcon,
  RefreshCwIcon,
  StoreIcon,
  Trash2Icon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import {
  CatalogEmptyState,
  dashCheckboxClass,
} from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import { WholesaleMarkupCalculator } from "@/src/components/wholesale/markup-calculator";
import { useToast } from "@/src/context/toast-context";
import {
  disconnectWholesaleLinkAction,
  recalculateResellerLinkPricesAction,
  syncResellerLinkNowAction,
} from "@/src/actions/wholesale.actions";
import type { WholesaleResellerAccess } from "@/src/lib/wholesale/access";
import { formatNgn, formatRelativeSyncTime } from "@/src/lib/wholesale/format";
import type { ConnectedWholesalerRow } from "@/src/lib/wholesale/hub-data";
import {
  validateMarkupConfig,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";

interface ResellerTabProps {
  isSuspended: boolean;
  initialAccess: WholesaleResellerAccess;
  initialWholesalers: ConnectedWholesalerRow[];
  serverNowMs: number;
  onClonedCountChange?: (count: number) => void;
}

interface MarkupDraft {
  markupType: WholesaleMarkupType;
  markupValue: string;
  roundTo: WholesaleRoundTo;
  autoSyncStock: boolean;
  autoSyncPrice: boolean;
  overridePerProductOverrides: boolean;
}

function getSupplierStatusMeta(link: ConnectedWholesalerRow): {
  label: string;
  badgeClass: string;
  canSync: boolean;
} {
  if (link.status === "REVOKED") {
    return {
      label: "Revoked",
      badgeClass:
        "bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)]",
      canSync: false,
    };
  }
  if (link.status === "PAUSED") {
    return {
      label: "Paused by Supplier",
      badgeClass:
        "bg-[var(--dash-warning-soft)] border border-transparent text-[var(--dash-warning)]",
      canSync: false,
    };
  }
  if (!link.wholesalerIsActive) {
    return {
      label: "Supplier Offline",
      badgeClass:
        "bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]",
      canSync: false,
    };
  }
  return {
    label: "Active",
    badgeClass:
      "bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[var(--dash-success)]",
    canSync: true,
  };
}

function formatMarkupSummary(
  markupType: WholesaleMarkupType,
  markupValue: number,
  roundTo: WholesaleRoundTo,
): string {
  const base =
    markupType === "FIXED"
      ? `+${formatNgn(markupValue)}`
      : `+${markupValue}%`;
  return roundTo > 0 ? `${base} · Nearest ${formatNgn(roundTo)}` : base;
}

export default function ResellerTab({
  isSuspended,
  initialAccess,
  initialWholesalers,
  serverNowMs,
  onClonedCountChange,
}: ResellerTabProps) {
  const { showToast } = useToast();
  const router = useRouter();

  const [access, setAccess] = useState<WholesaleResellerAccess>(initialAccess);
  const [wholesalers, setWholesalers] =
    useState<ConnectedWholesalerRow[]>(initialWholesalers);
  const [clockNowMs, setClockNowMs] = useState<number>(serverNowMs);

  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, MarkupDraft>>({});
  const [recalcError, setRecalcError] = useState<string | null>(null);
  const [isRecalculatingId, setIsRecalculatingId] = useState<string | null>(
    null,
  );

  const [syncingLinkId, setSyncingLinkId] = useState<string | null>(null);
  const [syncNotices, setSyncNotices] = useState<
    Record<string, { message: string; requiresUpgrade?: boolean }>
  >({});

  const [disconnectTarget, setDisconnectTarget] =
    useState<ConnectedWholesalerRow | null>(null);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const isFreePlan = access.maxClonedProducts !== null;
  const maxFree = access.maxClonedProducts ?? 5;
  const freeProgressPercent = isFreePlan
    ? Math.min(100, Math.round((access.currentClonedCount / maxFree) * 100))
    : 100;
  const isFreeLimitReached = isFreePlan && access.remainingClonedSlots === 0;

  const openEditor = (link: ConnectedWholesalerRow) => {
    setRecalcError(null);
    if (editingLinkId === link.linkId) {
      setEditingLinkId(null);
      return;
    }
    setDrafts((prev) => ({
      ...prev,
      [link.linkId]: {
        markupType: link.markupType,
        markupValue: String(link.markupValue),
        roundTo: link.roundTo,
        autoSyncStock: access.canAutoSync ? link.autoSyncStock : false,
        autoSyncPrice: access.canAutoSync ? link.autoSyncPrice : false,
        overridePerProductOverrides: false,
      },
    }));
    setEditingLinkId(link.linkId);
  };

  const updateDraft = (linkId: string, patch: Partial<MarkupDraft>) => {
    setRecalcError(null);
    setDrafts((prev) => {
      const current = prev[linkId];
      if (!current) return prev;
      return { ...prev, [linkId]: { ...current, ...patch } };
    });
  };

  const handleSaveMarkup = async (link: ConnectedWholesalerRow) => {
    const draft = drafts[link.linkId];
    if (!draft || isSuspended || isRecalculatingId) return;

    const trimmed = draft.markupValue.trim();
    const check = trimmed
      ? validateMarkupConfig({
          markupType: draft.markupType,
          markupValue: trimmed,
          roundTo: draft.roundTo,
        })
      : {
          valid: false as const,
          reason: "Enter a markup amount to recalculate prices.",
        };

    if (!check.valid) {
      setRecalcError(check.reason);
      return;
    }

    setRecalcError(null);
    setIsRecalculatingId(link.linkId);

    try {
      const res = await recalculateResellerLinkPricesAction({
        linkId: link.linkId,
        markupType: check.markupType,
        markupValue: check.markupValue,
        roundTo: check.roundTo,
        autoSyncStock: draft.autoSyncStock,
        autoSyncPrice: draft.autoSyncPrice,
        overridePerProductOverrides: draft.overridePerProductOverrides,
      });

      if (!res.success) {
        setRecalcError(res.error);
        return;
      }

      const now = new Date();
      const nowIso = now.toISOString();
      setClockNowMs(now.getTime());
      setAccess(res.access);
      onClonedCountChange?.(res.access.currentClonedCount);
      setWholesalers((prev) =>
        prev.map((item) =>
          item.linkId === link.linkId
            ? {
                ...item,
                markupType: res.markupType,
                markupValue: res.markupValue,
                roundTo: res.roundTo,
                autoSyncStock: res.autoSyncStock,
                autoSyncPrice: res.autoSyncPrice,
                lastSyncedAt: nowIso,
              }
            : item,
        ),
      );
      setEditingLinkId(null);
      showToast(
        "Markup Updated",
        `Recalculated prices on ${res.updatedCount} ${
          res.updatedCount === 1 ? "product" : "products"
        }.`,
        "success",
      );
      router.refresh();
    } catch {
      setRecalcError("Failed to recalculate prices. Please try again.");
    } finally {
      setIsRecalculatingId(null);
    }
  };

  const handleSyncNewProducts = async (link: ConnectedWholesalerRow) => {
    if (isSuspended || syncingLinkId) return;
    setSyncingLinkId(link.linkId);
    setSyncNotices((prev) => {
      const next = { ...prev };
      delete next[link.linkId];
      return next;
    });

    try {
      const res = await syncResellerLinkNowAction({ linkId: link.linkId });
      if (!res.success) {
        setSyncNotices((prev) => ({
          ...prev,
          [link.linkId]: {
            message: res.error,
            requiresUpgrade: res.requiresUpgrade,
          },
        }));
        showToast("Sync Blocked", res.error, "error");
        return;
      }

      const now = new Date();
      const nowIso = now.toISOString();
      setClockNowMs(now.getTime());
      setAccess(res.access);
      onClonedCountChange?.(res.access.currentClonedCount);
      setWholesalers((prev) =>
        prev.map((item) =>
          item.linkId === link.linkId
            ? {
                ...item,
                clonedCount: item.clonedCount + res.pulledNewCount,
                lastSyncedAt: nowIso,
              }
            : item,
        ),
      );

      if (res.limitReached && res.skippedPlanLimitCount > 0) {
        setSyncNotices((prev) => ({
          ...prev,
          [link.linkId]: {
            message: `Synced ${res.syncedExistingCount} existing items, but skipped ${res.skippedPlanLimitCount} new ${
              res.skippedPlanLimitCount === 1 ? "product" : "products"
            } because you reached the 5-product Free limit.`,
            requiresUpgrade: true,
          },
        }));
      }

      showToast(
        "Catalog Synced",
        `Refreshed ${res.syncedExistingCount} existing, added ${res.pulledNewCount} new.`,
        "success",
      );
      router.refresh();
    } catch {
      showToast("Sync Failed", "Could not sync catalog right now.", "error");
    } finally {
      setSyncingLinkId(null);
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!disconnectTarget || isSuspended || isDisconnecting) return;
    setIsDisconnecting(true);

    try {
      const res = await disconnectWholesaleLinkAction({
        linkId: disconnectTarget.linkId,
      });
      if (!res.success) {
        showToast("Could not disconnect", res.error, "error");
        return;
      }

      setWholesalers((prev) =>
        prev.filter((item) => item.linkId !== disconnectTarget.linkId),
      );
      showToast(
        "Supplier Disconnected",
        `${disconnectTarget.wholesalerStoreName} sync stopped. Your existing products and order history stay intact.`,
        "success",
      );
      setDisconnectTarget(null);
      router.refresh();
    } catch {
      showToast("Could not disconnect", "Please try again.", "error");
    } finally {
      setIsDisconnecting(false);
    }
  };

  return (
    <div className="space-y-5 md:space-y-6 min-w-0">
      {/* 1. Plan & Sync Quota Banner */}
      {isFreePlan ? (
        <section className="dash-card !shadow-none p-5 sm:p-6 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
            <div className="flex-1 min-w-0 space-y-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="dash-overline">Reseller Quota</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[11px] font-medium text-[var(--dash-ink-secondary)]">
                    <LockIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Manual snapshot only</span>
                  </span>
                </div>

                <p className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--dash-ink)] tabular-nums">
                  {access.currentClonedCount} / {maxFree} free imported products
                </p>

                <p className="dash-body-sm">
                  Upgrade to GROW or PRO for unlimited imported products and live supplier stock &amp; price sync.
                </p>
              </div>

              <div
                role="progressbar"
                aria-valuenow={access.currentClonedCount}
                aria-valuemin={0}
                aria-valuemax={maxFree}
                aria-label="Free imported product quota"
                className="h-1.5 w-full rounded-full bg-[var(--dash-surface-inset)] overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${
                    isFreeLimitReached
                      ? "bg-[var(--dash-danger)]"
                      : "bg-[var(--dash-brand)]"
                  }`}
                  style={{ width: `${freeProgressPercent}%` }}
                />
              </div>
            </div>

            <Link
              href={access.upgradeUrl}
              className="dash-btn-primary !shadow-none min-h-[42px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <CrownIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Upgrade plan</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="dash-card !shadow-none p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] flex items-center justify-center text-[var(--dash-success)] shrink-0">
              <CheckCircle2Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[11px] font-semibold text-[var(--dash-success)]">
                  Live Stock Sync Active
                </span>
                <span className="text-[12px] font-medium text-[var(--dash-ink-tertiary)]">
                  {access.planTier} Plan
                </span>
              </div>
              <p className="dash-body-sm text-[var(--dash-ink-secondary)] tabular-nums">
                {access.currentClonedCount} unlimited imported{" "}
                {access.currentClonedCount === 1 ? "product" : "products"} linked with automatic supplier sync.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2. Connected Wholesalers List */}
      {wholesalers.length === 0 ? (
        <section className="dash-card !shadow-none overflow-hidden">
          <CatalogEmptyState
            icon={<StoreIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />}
            title="No imported catalogs yet"
            description="Open a wholesaler's /wholesale link to preview wholesale prices, set your profit markup, and import products into your store in 1 click."
            action={
              <Link
                href="/explore/stores"
                className="dash-btn-primary !shadow-none h-10 px-5 inline-flex items-center gap-2"
              >
                <span>Browse stores</span>
                <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
              </Link>
            }
          />
        </section>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          {wholesalers.map((link) => {
            const statusMeta = getSupplierStatusMeta(link);
            const isEditing = editingLinkId === link.linkId;
            const draft = drafts[link.linkId];
            const isSyncing = syncingLinkId === link.linkId;
            const isRecalculating = isRecalculatingId === link.linkId;
            const notice = syncNotices[link.linkId];
            const isAutoSyncOn = access.canAutoSync && link.autoSyncStock;

            return (
              <article
                key={link.linkId}
                className="dash-card !shadow-none overflow-hidden min-w-0"
              >
                {/* Supplier Header */}
                <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[10px] bg-[var(--dash-surface-subtle)] overflow-hidden shrink-0 flex items-center justify-center text-[14px] font-semibold text-[var(--dash-ink-secondary)]">
                      {link.wholesalerStoreLogo ? (
                        <img
                          src={link.wholesalerStoreLogo}
                          alt={link.wholesalerStoreName}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        link.wholesalerStoreName.slice(0, 1).toUpperCase()
                      )}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <h3 className="dash-section-title truncate">
                          {link.wholesalerStoreName}
                        </h3>
                        {link.wholesalerIsVerified && (
                          <BadgeCheckIcon
                            className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                            aria-label="Verified wholesaler"
                          />
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                        @{link.wholesalerStoreSlug} · {link.wholesalerLocation}
                      </p>
                    </div>
                  </div>

                  {/* Quiet Freshness Readout */}
                  <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0 self-start sm:self-center">
                    <ClockIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {formatRelativeSyncTime(link.lastSyncedAt, clockNowMs)}
                    </span>
                  </span>
                </div>

                {/* Structured 3-Cell Spec Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60">
                  <div className="px-4 sm:px-5 py-3 border-r border-[var(--dash-border)] min-w-0">
                    <span className="dash-overline block truncate">
                      Imported Items
                    </span>
                    <p className="text-[13.5px] font-semibold tabular-nums text-[var(--dash-ink)] mt-0.5 truncate">
                      {link.clonedCount}{" "}
                      {link.clonedCount === 1 ? "product" : "products"}
                    </p>
                  </div>

                  <div className="px-4 sm:px-5 py-3 sm:border-r border-[var(--dash-border)] min-w-0">
                    <span className="dash-overline block truncate">
                      Sync Mode
                    </span>
                    <p
                      className={`text-[13px] font-medium mt-0.5 inline-flex items-center gap-1.5 truncate ${
                        isAutoSyncOn
                          ? "text-[var(--dash-success)]"
                          : "text-[var(--dash-ink-secondary)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isAutoSyncOn
                            ? "bg-[var(--dash-success)]"
                            : "bg-[var(--dash-ink-muted)]"
                        }`}
                      />
                      <span className="truncate">
                        {isAutoSyncOn ? "Auto-Sync Active" : "Manual Snapshot"}
                      </span>
                    </p>
                  </div>

                  <div className="col-span-2 sm:col-span-1 px-4 sm:px-5 py-3 border-t sm:border-t-0 border-[var(--dash-border)] min-w-0">
                    <span className="dash-overline block truncate">
                      Markup Rule
                    </span>
                    <p className="text-[13px] font-medium tabular-nums text-[var(--dash-ink)] mt-0.5 truncate">
                      {formatMarkupSummary(
                        link.markupType,
                        link.markupValue,
                        link.roundTo,
                      )}
                    </p>
                  </div>
                </div>

                {/* Sync Notice */}
                {notice && (
                  <div className="border-t border-[var(--dash-border)] bg-[var(--dash-warning-soft)] px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-[var(--dash-warning)]">
                    <span>{notice.message}</span>
                    {notice.requiresUpgrade && (
                      <Link
                        href={access.upgradeUrl}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--dash-brand)] hover:underline shrink-0"
                      >
                        <span>Upgrade Plan</span>
                        <ArrowRightIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}

                {/* Action Footer */}
                <div className="px-4 sm:px-5 py-3 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSuspended || !statusMeta.canSync || isSyncing}
                      onClick={() => handleSyncNewProducts(link)}
                      className="min-h-[40px] sm:min-h-[36px] px-3.5 rounded-full bg-[var(--dash-ink)] hover:bg-[var(--dash-ink-secondary)] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2"
                    >
                      {isSyncing ? (
                        <>
                          <Loader2Icon
                            className="w-3.5 h-3.5 animate-spin shrink-0"
                            aria-hidden="true"
                          />
                          <span>Syncing...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCwIcon
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Sync catalog</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isSuspended}
                      onClick={() => openEditor(link)}
                      className={`dash-btn-secondary min-h-[40px] sm:min-h-[36px] px-3.5 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-50 ${
                        isEditing
                          ? "!border-[var(--dash-brand)] !text-[var(--dash-brand)] !bg-[var(--dash-brand-soft)]"
                          : ""
                      }`}
                    >
                      <EditIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isEditing ? "Close editor" : "Edit markup"}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isSuspended}
                    onClick={() => setDisconnectTarget(link)}
                    className="min-h-[40px] sm:min-h-[36px] px-3 rounded-full text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
                  >
                    <Trash2Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Disconnect</span>
                  </button>
                </div>

                {/* Inline Edit Markup Panel */}
                {isEditing && draft && (
                  <div className="border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] p-5 sm:p-6 space-y-5 min-w-0">
                    <div className="space-y-0.5">
                      <h4 className="dash-section-title">
                        Recalculate Markup &amp; Sync Rules
                      </h4>
                      <p className="dash-body-sm">
                        Updates your default rule and recalculates selling prices across products imported from {link.wholesalerStoreName}.
                      </p>
                    </div>

                    <WholesaleMarkupCalculator
                      markupType={draft.markupType}
                      markupValue={draft.markupValue}
                      roundTo={draft.roundTo}
                      onMarkupTypeChange={(nextType) =>
                        updateDraft(link.linkId, { markupType: nextType })
                      }
                      onMarkupValueChange={(nextValue) =>
                        updateDraft(link.linkId, { markupValue: nextValue })
                      }
                      onRoundToChange={(nextRoundTo) =>
                        updateDraft(link.linkId, { roundTo: nextRoundTo })
                      }
                      sampleProducts={link.sampleProducts}
                      disabled={isRecalculating}
                    />

                    {/* Auto-Sync Toggles (GROW/PRO) or Upgrade Hint (FREE) */}
                    {access.canAutoSync ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <label className="flex items-center gap-2.5 min-h-[44px] rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] px-3.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.autoSyncStock}
                            disabled={isRecalculating}
                            onChange={(e) =>
                              updateDraft(link.linkId, {
                                autoSyncStock: e.target.checked,
                              })
                            }
                            className={dashCheckboxClass}
                          />
                          <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                            Auto-sync supplier stock
                          </span>
                        </label>

                        <label className="flex items-center gap-2.5 min-h-[44px] rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] px-3.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.autoSyncPrice}
                            disabled={isRecalculating}
                            onChange={(e) =>
                              updateDraft(link.linkId, {
                                autoSyncPrice: e.target.checked,
                              })
                            }
                            className={dashCheckboxClass}
                          />
                          <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                            Auto-sync supplier price changes
                          </span>
                        </label>
                      </div>
                    ) : (
                      <div className="rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12px] text-[var(--dash-ink-tertiary)]">
                        <span>
                          Automatic stock &amp; price sync requires a GROW or PRO plan.
                        </span>
                        <Link
                          href={access.upgradeUrl}
                          className="font-semibold text-[var(--dash-brand)] hover:underline shrink-0"
                        >
                          Upgrade Plan
                        </Link>
                      </div>
                    )}

                    <label className="flex items-start gap-2.5 min-h-[44px] rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-border)] px-3.5 py-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.overridePerProductOverrides}
                        disabled={isRecalculating}
                        onChange={(e) =>
                          updateDraft(link.linkId, {
                            overridePerProductOverrides: e.target.checked,
                          })
                        }
                        className={`${dashCheckboxClass} mt-0.5 shrink-0`}
                      />
                      <span className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-[1.4]">
                        Overwrite custom per-product markups with this rule
                      </span>
                    </label>

                    {recalcError && (
                      <p
                        role="alert"
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-danger)]"
                      >
                        <AlertCircleIcon
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{recalcError}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isRecalculating || isSuspended}
                        onClick={() => handleSaveMarkup(link)}
                        className="dash-btn-primary !shadow-none min-h-[42px] sm:min-h-[38px] px-5 inline-flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        {isRecalculating ? (
                          <>
                            <Loader2Icon
                              className="w-4 h-4 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Recalculating...</span>
                          </>
                        ) : (
                          <span>Save &amp; recalculate</span>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isRecalculating}
                        onClick={() => setEditingLinkId(null)}
                        className="dash-btn-secondary min-h-[42px] sm:min-h-[38px] px-4 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmationModal
        isOpen={Boolean(disconnectTarget)}
        onClose={() => {
          if (!isDisconnecting) setDisconnectTarget(null);
        }}
        onConfirm={handleConfirmDisconnect}
        title="Disconnect wholesaler?"
        description={
          disconnectTarget ? (
            <>
              Stop automatic sync from{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {disconnectTarget.wholesalerStoreName}
              </span>
              ? Your existing imported products and past order history will remain in your store.
            </>
          ) : null
        }
        confirmText="Disconnect"
        cancelText="Keep connected"
        isLoading={isDisconnecting}
        icon={<Trash2Icon className="w-4 h-4" aria-hidden="true" />}
      />
    </div>
  );
}
