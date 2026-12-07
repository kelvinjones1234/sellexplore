"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  BadgeCheckIcon,
  CheckIcon,
  CircleOffIcon,
  ClockIcon,
  CopyIcon,
  ExternalLinkIcon,
  LinkIcon,
  Loader2Icon,
  MessageCircleIcon,
  PackageIcon,
  PlayIcon,
  RefreshCwIcon,
  UsersIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { DashSwitch } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import { useToast } from "@/src/context/toast-context";
import {
  adminForceSyncWholesalerAction,
  adminUpdateResellerLinkStatusAction,
  adminUpdateWholesalerSettingsAction,
  setStoreWholesalerStatusAction,
} from "@/src/actions/admin-wholesale.actions";
import type {
  AdminConnectedResellerRow,
  AdminWholesalerDetailResult,
} from "@/src/lib/admin/wholesale.queries";
import { formatNgn, formatRelativeSyncTime } from "@/src/lib/wholesale/format";
import type { WholesaleMarkupType, WholesaleRoundTo } from "@/src/lib/wholesale/pricing";
import type { WholesaleLinkStatusValue } from "@/src/lib/wholesale/validation";
import AdminPageHeader from "../../../components/admin-page-header";

interface AdminWholesalerDetailClientProps {
  detail: AdminWholesalerDetailResult;
}

type ResellerStatusFilter = "ALL" | WholesaleLinkStatusValue;
type CatalogPreviewFilter = "eligible" | "excluded";

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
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

function getPlanBadgeClasses(plan: string): string {
  if (plan === "PRO") {
    return "bg-[var(--dash-ink)] text-white border-transparent";
  }
  if (plan === "GROW") {
    return "bg-[var(--dash-success)] text-white border-transparent";
  }
  return "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]";
}

function getLinkStatusBadge(status: WholesaleLinkStatusValue): {
  label: string;
  classes: string;
} {
  if (status === "ACTIVE") {
    return {
      label: "ACTIVE",
      classes: "bg-[var(--dash-success)] text-white border-transparent",
    };
  }
  if (status === "PAUSED") {
    return {
      label: "PAUSED",
      classes: "bg-[var(--dash-warning)] text-white border-transparent",
    };
  }
  return {
    label: "REVOKED",
    classes: "bg-[var(--dash-danger)] text-white border-transparent",
  };
}

export default function AdminWholesalerDetailClient({
  detail,
}: AdminWholesalerDetailClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const { wholesaler, counts } = detail;

  const [clockNowMs, setClockNowMs] = useState<number>(() => {
    const parsed = Date.parse(detail.generatedAt);
    return Number.isFinite(parsed) ? parsed : 0;
  });

  const [isApprovedWholesaler, setIsApprovedWholesaler] = useState(
    wholesaler.isApprovedWholesaler,
  );
  const [isWholesaleSource, setIsWholesaleSource] = useState(
    wholesaler.isWholesaleSource,
  );
  const [codeDraft, setCodeDraft] = useState(wholesaler.wholesaleCode ?? "");
  const [noteDraft, setNoteDraft] = useState(wholesaler.wholesaleNote ?? "");
  const [savedCode, setSavedCode] = useState(wholesaler.wholesaleCode ?? "");
  const [savedNote, setSavedNote] = useState(wholesaler.wholesaleNote ?? "");
  const [copiedCloneLink, setCopiedCloneLink] = useState(false);

  const [isTogglingSource, setIsTogglingSource] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [isForceSyncing, setIsForceSyncing] = useState(false);
  const [isApprovingOrRevoking, setIsApprovingOrRevoking] = useState(false);
  const [showRevokeModal, setShowRevokeModal] = useState(false);

  const [resellers, setResellers] = useState<AdminConnectedResellerRow[]>(
    detail.resellers,
  );
  const [resellerFilter, setResellerFilter] =
    useState<ResellerStatusFilter>("ALL");
  const [updatingLinkId, setUpdatingLinkId] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] =
    useState<CatalogPreviewFilter>("eligible");

  const isSettingsDirty = codeDraft !== savedCode || noteDraft !== savedNote;

  const filteredResellers = useMemo(() => {
    if (resellerFilter === "ALL") return resellers;
    return resellers.filter((r) => r.status === resellerFilter);
  }, [resellers, resellerFilter]);

  const previewProducts =
    catalogFilter === "eligible"
      ? detail.eligibleProducts
      : detail.excludedProducts;

  const cloneShareUrl = useMemo(() => {
    const trimmed = savedCode.trim();
    if (!trimmed) return wholesaler.cloneUrl;
    return `${wholesaler.cloneUrl}?code=${encodeURIComponent(trimmed)}`;
  }, [wholesaler.cloneUrl, savedCode]);

  const handleCopyCloneLink = async () => {
    try {
      await navigator.clipboard.writeText(cloneShareUrl);
      setCopiedCloneLink(true);
      showToast(
        "Clone link copied",
        `${wholesaler.clonePath} copied to clipboard.`,
        "success",
      );
      window.setTimeout(() => setCopiedCloneLink(false), 2000);
    } catch {
      showToast("Copy failed", "Select and copy the URL manually.", "error");
    }
  };

  const handleToggleSource = async () => {
    if (
      !isApprovedWholesaler ||
      wholesaler.isSuspended ||
      isTogglingSource
    ) {
      return;
    }
    const nextValue = !isWholesaleSource;
    setIsTogglingSource(true);
    setSettingsError(null);

    try {
      const res = await adminUpdateWholesalerSettingsAction({
        storeId: wholesaler.storeId,
        isWholesaleSource: nextValue,
      });
      if (!res.success) {
        setSettingsError(res.error);
        showToast("Update failed", res.error, "error");
        return;
      }
      setIsWholesaleSource(res.isWholesaleSource);
      showToast(
        res.isWholesaleSource
          ? "Wholesale source live"
          : "Wholesale source paused",
        wholesaler.storeName,
        "success",
      );
      router.refresh();
    } catch {
      setSettingsError("Could not update wholesale source status.");
    } finally {
      setIsTogglingSource(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isApprovedWholesaler || isSavingSettings || !isSettingsDirty) return;
    setIsSavingSettings(true);
    setSettingsError(null);

    try {
      const res = await adminUpdateWholesalerSettingsAction({
        storeId: wholesaler.storeId,
        wholesaleCode: codeDraft.trim() || null,
        wholesaleNote: noteDraft.trim() || null,
      });
      if (!res.success) {
        setSettingsError(res.error);
        showToast("Could not save settings", res.error, "error");
        return;
      }
      const nextCode = res.wholesaleCode ?? "";
      const nextNote = res.wholesaleNote ?? "";
      setCodeDraft(nextCode);
      setNoteDraft(nextNote);
      setSavedCode(nextCode);
      setSavedNote(nextNote);
      showToast(
        "Wholesale settings updated",
        "Invite code and wholesale note saved.",
        "success",
      );
      router.refresh();
    } catch {
      setSettingsError("Could not save wholesaler settings.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleForceSync = async () => {
    if (!isApprovedWholesaler || wholesaler.isSuspended || isForceSyncing) {
      return;
    }
    setIsForceSyncing(true);

    try {
      const res = await adminForceSyncWholesalerAction(wholesaler.storeId);
      if (!res.success) {
        showToast("Force sync failed", res.error, "error");
        return;
      }
      const syncedAtMs = Date.parse(res.syncedAt);
      setClockNowMs(Number.isFinite(syncedAtMs) ? syncedAtMs : Date.now());
      setResellers((prev) =>
        prev.map((r) =>
          r.status === "ACTIVE" ? { ...r, lastSyncedAt: res.syncedAt } : r,
        ),
      );
      showToast(
        "Catalog force synced",
        `Updated ${res.syncedCount} cloned items across ${res.sourceProductCount} source products.`,
        "success",
      );
      router.refresh();
    } catch {
      showToast("Force sync failed", "Please try again.", "error");
    } finally {
      setIsForceSyncing(false);
    }
  };

  const handleApproveStore = async () => {
    if (wholesaler.isSuspended || isApprovingOrRevoking) return;
    setIsApprovingOrRevoking(true);

    try {
      const res = await setStoreWholesalerStatusAction({
        storeId: wholesaler.storeId,
        approved: true,
        enableSourceImmediately: false,
      });
      if (!res.success) {
        showToast("Approval failed", res.error, "error");
        return;
      }
      setIsApprovedWholesaler(res.isApprovedWholesaler);
      setIsWholesaleSource(res.isWholesaleSource);
      showToast(
        "Wholesaler approved",
        `${wholesaler.storeName} now has wholesaler access.`,
        "success",
      );
      router.refresh();
    } catch {
      showToast("Approval failed", "Could not approve wholesaler.", "error");
    } finally {
      setIsApprovingOrRevoking(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (isApprovingOrRevoking) return;
    setIsApprovingOrRevoking(true);

    try {
      const res = await setStoreWholesalerStatusAction({
        storeId: wholesaler.storeId,
        approved: false,
      });
      if (!res.success) {
        showToast("Revoke failed", res.error, "error");
        return;
      }
      setIsApprovedWholesaler(false);
      setIsWholesaleSource(false);
      setResellers((prev) =>
        prev.map((r) =>
          r.status === "ACTIVE" ? { ...r, status: "PAUSED" } : r,
        ),
      );
      setShowRevokeModal(false);
      showToast(
        "Wholesaler access revoked",
        `Paused ${res.pausedLinksCount} active reseller ${
          res.pausedLinksCount === 1 ? "link" : "links"
        }. Past orders remain intact.`,
        "success",
      );
      router.refresh();
    } catch {
      showToast("Revoke failed", "Could not revoke wholesaler access.", "error");
    } finally {
      setIsApprovingOrRevoking(false);
    }
  };

  const handleUpdateLinkStatus = async (
    link: AdminConnectedResellerRow,
    nextStatus: WholesaleLinkStatusValue,
  ) => {
    if (updatingLinkId) return;
    setUpdatingLinkId(link.linkId);

    try {
      const res = await adminUpdateResellerLinkStatusAction({
        linkId: link.linkId,
        status: nextStatus,
      });
      if (!res.success) {
        showToast("Update failed", res.error, "error");
        return;
      }
      setResellers((prev) =>
        prev.map((r) =>
          r.linkId === link.linkId ? { ...r, status: res.status } : r,
        ),
      );
      const label =
        res.status === "ACTIVE"
          ? "Reseller resumed"
          : res.status === "PAUSED"
            ? "Reseller paused"
            : "Reseller revoked";
      showToast(label, link.resellerStoreName, "success");
      router.refresh();
    } catch {
      showToast("Update failed", "Could not update reseller link.", "error");
    } finally {
      setUpdatingLinkId(null);
    }
  };

  return (
    <div className="space-y-4 md:space-y-5 pb-[calc(24px+env(safe-area-inset-bottom))] min-w-0">
      <AdminPageHeader
        title={wholesaler.storeName}
        subtitle={`/${wholesaler.slug} · ${wholesaler.location}`}
        backHref="/admin/wholesale"
        backLabel="Back to Wholesale"
        stackActionsOnMobile
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href={`/admin/stores/${wholesaler.storeId}`}
              className="dash-btn-secondary min-h-[40px] sm:min-h-[36px] px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
            >
              <span>Store Profile</span>
              <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>

            {wholesaler.owner.whatsappUrl && (
              <a
                href={wholesaler.owner.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary min-h-[44px] sm:min-h-[36px] px-3.5 text-[12.5px] inline-flex items-center gap-1.5"
              >
                <MessageCircleIcon
                  className="w-4 h-4 text-[var(--dash-success)] shrink-0"
                  aria-hidden="true"
                />
                <span>WhatsApp Owner</span>
              </a>
            )}
          </div>
        }
      />

      {/* Unapproved Callout */}
      {!isApprovedWholesaler && (
        <div
          role="status"
          className="dash-card shadow-none p-4 bg-[var(--dash-surface-subtle)] border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-warning)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertTriangleIcon
              className="w-4 h-4 text-[var(--dash-warning)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--dash-ink)]">
                Wholesaler access is not active
              </p>
              <p className="dash-body-sm mt-0.5">
                This store cannot supply resellers or serve its /clone link until wholesaler approval is granted.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={wholesaler.isSuspended || isApprovingOrRevoking}
            onClick={() => void handleApproveStore()}
            className="dash-btn-primary shadow-none min-h-[44px] sm:min-h-[38px] px-4 shrink-0 inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
          >
            <BadgeCheckIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isApprovingOrRevoking
                ? "Approving..."
                : "Approve as Wholesaler"}
            </span>
          </button>
        </div>
      )}

      {/* 1. Wholesaler Control Card */}
      <section
        aria-label="Wholesaler controls"
        className="dash-card shadow-none overflow-hidden min-w-0"
      >
        {/* Store Identity & Badges */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] overflow-hidden shrink-0 flex items-center justify-center text-[14px] font-semibold text-[var(--dash-ink-secondary)]">
              {wholesaler.logo ? (
                <img
                  src={wholesaler.logo}
                  alt={wholesaler.storeName}
                  className="w-full h-full object-cover"
                />
              ) : (
                wholesaler.storeName.slice(0, 1).toUpperCase()
              )}
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <h2 className="dash-section-title truncate">
                  {wholesaler.storeName}
                </h2>
                {isApprovedWholesaler && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-brand)] text-white">
                    <BadgeCheckIcon className="w-3 h-3" aria-hidden="true" />
                    <span>Wholesaler</span>
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    isWholesaleSource
                      ? "bg-[var(--dash-success)] text-white"
                      : "bg-[var(--dash-warning)] text-white"
                  }`}
                >
                  {isWholesaleSource ? "Live Source" : "Paused"}
                </span>
                {wholesaler.isSuspended && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-danger)] text-white">
                    Suspended
                  </span>
                )}
              </div>
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                Owner: {wholesaler.owner.name} ({wholesaler.owner.email})
                {wholesaler.owner.phone ? ` · ${wholesaler.owner.phone}` : ""}
              </p>
              {wholesaler.wholesaleApprovedAt && (
                <p className="text-[11px] text-[var(--dash-ink-muted)] tabular-nums truncate">
                  Approved {formatDateTime(wholesaler.wholesaleApprovedAt)}
                  {wholesaler.approvedByAdmin
                    ? ` by ${wholesaler.approvedByAdmin.name}`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <span
            className={`self-start sm:self-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${getPlanBadgeClasses(
              wholesaler.plan,
            )}`}
          >
            {wholesaler.plan} Plan
          </span>
        </div>

        {/* 4-Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-y border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] divide-x divide-y sm:divide-y-0 divide-[var(--dash-border)] tabular-nums min-w-0">
          <div className="p-3.5 sm:px-5 min-w-0">
            <span className="dash-overline block truncate">Eligible Items</span>
            <p className="text-[16px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
              {counts.eligibleProductsCount.toLocaleString("en-NG")}
              <span className="text-[12px] font-normal text-[var(--dash-ink-tertiary)]">
                {" "}
                / {counts.totalOriginalProductsCount.toLocaleString("en-NG")}
              </span>
            </p>
          </div>

          <div className="p-3.5 sm:px-5 min-w-0">
            <span className="dash-overline block truncate">Reseller Links</span>
            <p className="text-[16px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
              {counts.activeResellersCount.toLocaleString("en-NG")} active
              <span className="text-[12px] font-normal text-[var(--dash-ink-tertiary)]">
                {" "}
                ({counts.totalResellersCount})
              </span>
            </p>
          </div>

          <div className="p-3.5 sm:px-5 min-w-0">
            <span className="dash-overline block truncate">Cloned Items</span>
            <p className="text-[16px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
              {counts.totalClonedProductsCount.toLocaleString("en-NG")}
            </p>
          </div>

          <div className="p-3.5 sm:px-5 min-w-0">
            <span className="dash-overline block truncate">Cloned GMV</span>
            <p className="text-[16px] font-semibold text-[var(--dash-ink)] mt-0.5 truncate">
              {formatNgn(counts.totalClonedOrdersGmv)}
            </p>
          </div>
        </div>

        {/* Clone Link, Live Toggle & Force Sync */}
        <div className="p-4 sm:p-5 space-y-4 min-w-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch min-w-0">
            {/* Copyable /clone/[storeSlug] Box */}
            <div className="lg:col-span-7 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="dash-overline">Shareable Clone Link</span>
                  <span className="font-mono text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                    {wholesaler.clonePath}
                  </span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <LinkIcon
                    className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                    aria-hidden="true"
                  />
                  <p className="font-mono text-[12.5px] font-medium text-[var(--dash-ink)] truncate min-w-0">
                    {cloneShareUrl}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyCloneLink()}
                  className="dash-btn-secondary min-h-[44px] sm:min-h-[36px] px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                >
                  {copiedCloneLink ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 text-[var(--dash-success)]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy /clone Link</span>
                    </>
                  )}
                </button>

                <a
                  href={wholesaler.clonePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="dash-btn-secondary min-h-[44px] sm:min-h-[36px] px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                >
                  <span>Open Preview</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Live Toggle & Force Sync */}
            <div className="lg:col-span-5 rounded-[12px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex flex-col justify-between gap-3 min-w-0">
              <div className="flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                    Wholesale Source Live
                  </p>
                  <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
                    Allow resellers to preview &amp; sync
                  </p>
                </div>

                <div className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] shrink-0">
                  <DashSwitch
                    checked={isWholesaleSource}
                    onChange={() => void handleToggleSource()}
                    ariaLabel="Toggle wholesale source live status"
                    disabled={
                      !isApprovedWholesaler ||
                      wholesaler.isSuspended ||
                      isTogglingSource
                    }
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={
                  !isApprovedWholesaler ||
                  wholesaler.isSuspended ||
                  isForceSyncing
                }
                onClick={() => void handleForceSync()}
                className="w-full min-h-[44px] sm:min-h-[38px] px-4 rounded-full bg-[var(--dash-ink)] hover:bg-[var(--dash-ink-secondary)] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isForceSyncing ? (
                  <>
                    <Loader2Icon
                      className="w-4 h-4 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Syncing catalog...</span>
                  </>
                ) : (
                  <>
                    <RefreshCwIcon
                      className="w-4 h-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Force Sync Now</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Edit / Clear wholesaleCode & wholesaleNote */}
          <form
            onSubmit={handleSaveSettings}
            className="pt-2 border-t border-[var(--dash-border)] space-y-3 min-w-0"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 min-w-0">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-start gap-2 min-w-0">
                  <FloatingLabelInput
                    id="admin-wholesale-code"
                    name="wholesaleCode"
                    type="text"
                    maxLength={32}
                    disabled={!isApprovedWholesaler || isSavingSettings}
                    value={codeDraft}
                    onChange={(e) => {
                      setSettingsError(null);
                      setCodeDraft(e.target.value);
                    }}
                    placeholder="Invite code (optional)"
                    margin="flex-1 min-w-0"
                    className="text-base sm:text-sm"
                  />
                  {codeDraft && (
                    <button
                      type="button"
                      disabled={!isApprovedWholesaler || isSavingSettings}
                      onClick={() => {
                        setSettingsError(null);
                        setCodeDraft("");
                      }}
                      className="dash-btn-secondary h-12 px-3.5 text-[12px] shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] px-0.5">
                  3–32 characters (letters, numbers, hyphens, underscores). Clear and save for an open link.
                </p>
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-start gap-2 min-w-0">
                  <div className="flex-1 min-w-0">
                    <FloatingLabelTextarea
                      id="admin-wholesale-note"
                      name="wholesaleNote"
                      rows={2}
                      maxLength={500}
                      disabled={!isApprovedWholesaler || isSavingSettings}
                      value={noteDraft}
                      onChange={(e) => {
                        setSettingsError(null);
                        setNoteDraft(e.target.value);
                      }}
                      placeholder="Wholesale terms / note (optional)"
                      className="text-base sm:text-sm"
                    />
                  </div>
                  {noteDraft && (
                    <button
                      type="button"
                      disabled={!isApprovedWholesaler || isSavingSettings}
                      onClick={() => {
                        setSettingsError(null);
                        setNoteDraft("");
                      }}
                      className="dash-btn-secondary min-h-[44px] px-3.5 text-[12px] shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                  <span>Shown to resellers on /clone/{wholesaler.slug}</span>
                  <span>{noteDraft.length}/500</span>
                </div>
              </div>
            </div>

            {settingsError && (
              <p
                role="alert"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-danger)]"
              >
                <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{settingsError}</span>
              </p>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={
                  !isApprovedWholesaler || isSavingSettings || !isSettingsDirty
                }
                className={`w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-5 rounded-full text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isSettingsDirty
                    ? "dash-btn-primary shadow-none"
                    : "dash-btn-secondary"
                }`}
              >
                {isSavingSettings ? (
                  <>
                    <Loader2Icon
                      className="w-3.5 h-3.5 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>{isSettingsDirty ? "Save Code & Note" : "Saved"}</span>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Clearly Separated Revoke Wholesaler Access Section */}
        {isApprovedWholesaler && (
          <div className="border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--dash-danger)]">
                Revoke Wholesaler Access
              </p>
              <p className="dash-body-sm mt-0.5">
                Disables wholesale supply and pauses active reseller links while preserving all past orders and existing cloned products.
              </p>
            </div>

            <button
              type="button"
              disabled={isApprovingOrRevoking}
              onClick={() => setShowRevokeModal(true)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 rounded-full bg-[var(--dash-danger)] hover:opacity-90 text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-50"
            >
              <CircleOffIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Revoke Wholesaler Access</span>
            </button>
          </div>
        )}
      </section>

      {/* 2. Connected Resellers List */}
      <section
        aria-label="Connected resellers"
        className="dash-card shadow-none overflow-hidden min-w-0"
      >
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="dash-section-title">Connected Resellers</h2>
            <p className="dash-body-sm mt-0.5 tabular-nums">
              {counts.activeResellersCount} active · {counts.pausedResellersCount}{" "}
              paused · {counts.revokedResellersCount} revoked
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter connected resellers"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5"
          >
            {(
              [
                { value: "ALL", label: "All" },
                { value: "ACTIVE", label: "Active" },
                { value: "PAUSED", label: "Paused" },
                { value: "REVOKED", label: "Revoked" },
              ] as const
            ).map((opt) => {
              const active = resellerFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setResellerFilter(opt.value)}
                  className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                    active
                      ? "bg-[var(--dash-ink)] text-white border border-transparent"
                      : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredResellers.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-2.5 text-[var(--dash-ink-tertiary)]">
              <UsersIcon className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <p className="dash-item-title">
              {resellers.length === 0
                ? "No resellers connected yet"
                : "No resellers match this status"}
            </p>
            <p className="dash-body-sm mt-1">
              {resellers.length === 0
                ? "Reseller stores that clone from this wholesaler will appear here."
                : "Try selecting another link status filter."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {filteredResellers.map((r) => {
              const statusBadge = getLinkStatusBadge(r.status);
              const isBusy = updatingLinkId === r.linkId;

              return (
                <article
                  key={r.linkId}
                  className="p-4 sm:px-5 space-y-3 min-w-0"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 min-w-0">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <Link
                          href={`/admin/stores/${r.resellerStoreId}`}
                          className="text-[14px] font-semibold text-[var(--dash-ink)] hover:text-[var(--dash-brand)] truncate"
                        >
                          {r.resellerStoreName}
                        </Link>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${getPlanBadgeClasses(
                            r.planTier,
                          )}`}
                        >
                          {r.planTier}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border shrink-0 ${statusBadge.classes}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate">
                        <span className="font-mono">/{r.resellerStoreSlug}</span>{" "}
                        · {r.ownerName} ({r.ownerEmail})
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                      <ClockIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {formatRelativeSyncTime(r.lastSyncedAt, clockNowMs)}
                      </span>
                    </span>
                  </div>

                  {/* Specs */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-2.5 tabular-nums min-w-0">
                    <div className="min-w-0">
                      <span className="dash-overline block truncate">
                        Cloned Products
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {r.clonedProductsCount.toLocaleString("en-NG")}{" "}
                        {r.clonedProductsCount === 1 ? "item" : "items"}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <span className="dash-overline block truncate">
                        Markup Rule
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {formatMarkupSummary(
                          r.markupType,
                          r.markupValue,
                          r.roundTo,
                        )}
                      </p>
                    </div>

                    <div className="col-span-2 sm:col-span-1 min-w-0">
                      <span className="dash-overline block truncate">
                        Cloned Orders
                      </span>
                      <p className="text-[13px] font-semibold text-[var(--dash-ink)] truncate">
                        {r.clonedOrdersCount.toLocaleString("en-NG")} ·{" "}
                        {formatNgn(r.clonedOrdersGmv)}
                      </p>
                    </div>
                  </div>

                  {/* 1-tap Controls + 44px WhatsApp */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {r.status === "ACTIVE" ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateLinkStatus(r, "PAUSED")
                          }
                          className="dash-btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2Icon
                              className="w-3.5 h-3.5 animate-spin shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>Pause</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateLinkStatus(r, "ACTIVE")
                          }
                          className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[var(--dash-success)] hover:opacity-90 text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[opacity,transform] duration-150 cursor-pointer disabled:opacity-50"
                        >
                          <PlayIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Resume</span>
                        </button>
                      )}

                      {r.status !== "REVOKED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void handleUpdateLinkStatus(r, "REVOKED")
                          }
                          className="min-h-[44px] sm:min-h-[38px] px-3.5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50"
                        >
                          <CircleOffIcon
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Revoke</span>
                        </button>
                      )}
                    </div>

                    {r.ownerWhatsappUrl ? (
                      <a
                        href={r.ownerWhatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dash-btn-secondary min-h-[44px] min-w-[44px] px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 shrink-0"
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
                        className="dash-btn-secondary min-h-[44px] min-w-[44px] px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 shrink-0 opacity-45 cursor-not-allowed"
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
        )}
      </section>

      {/* 3. Wholesaler Catalog Preview (Read-Only) */}
      <section
        aria-label="Wholesaler catalog preview"
        className="dash-card shadow-none overflow-hidden min-w-0"
      >
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="dash-section-title">Wholesaler Catalog Preview</h2>
            <p className="dash-body-sm mt-0.5 tabular-nums">
              {counts.eligibleProductsCount.toLocaleString("en-NG")} eligible ·{" "}
              {counts.excludedProductsCount.toLocaleString("en-NG")} excluded
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter catalog preview"
            className="flex items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={catalogFilter === "eligible"}
              onClick={() => setCatalogFilter("eligible")}
              className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-full text-[12px] font-medium tabular-nums transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                catalogFilter === "eligible"
                  ? "bg-[var(--dash-ink)] text-white border border-transparent"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]"
              }`}
            >
              Eligible ({counts.eligibleProductsCount})
            </button>
            <button
              type="button"
              aria-pressed={catalogFilter === "excluded"}
              onClick={() => setCatalogFilter("excluded")}
              className={`min-h-[40px] sm:min-h-[34px] px-3 rounded-full text-[12px] font-medium tabular-nums transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer ${
                catalogFilter === "excluded"
                  ? "bg-[var(--dash-ink)] text-white border border-transparent"
                  : "bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)]"
              }`}
            >
              Excluded ({counts.excludedProductsCount})
            </button>
          </div>
        </div>

        {previewProducts.length === 0 ? (
          <div className="p-8 text-center">
            <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto mb-2.5 text-[var(--dash-ink-tertiary)]">
              <PackageIcon className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <p className="dash-item-title">
              {catalogFilter === "eligible"
                ? "No eligible wholesale products yet"
                : "No excluded original products"}
            </p>
            <p className="dash-body-sm mt-1">
              {catalogFilter === "eligible"
                ? "This store has not enabled any original products for reseller cloning yet."
                : "All original products are currently enabled for reseller cloning."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {previewProducts.map((item) => (
              <div
                key={item.id}
                className="p-3.5 sm:px-5 flex items-center justify-between gap-3 min-w-0"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] overflow-hidden shrink-0 flex items-center justify-center">
                    {item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <PackageIcon
                        className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                      <span>
                        Wholesale:{" "}
                        <strong className="font-semibold text-[var(--dash-ink)]">
                          {formatNgn(item.effectiveWholesalePrice)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Retail: {formatNgn(item.retailPrice)}
                        {item.wholesalePrice === null ? " (same)" : ""}
                      </span>
                      {item.categoryName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[140px]">
                            {item.categoryName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 space-y-0.5 tabular-nums">
                  <p className="text-[12px] font-medium text-[var(--dash-ink)]">
                    {item.availability
                      ? `${item.stock.toLocaleString("en-NG")} in stock`
                      : "Out of stock"}
                  </p>
                  <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                    {item.clonedByResellersCount.toLocaleString("en-NG")}{" "}
                    {item.clonedByResellersCount === 1
                      ? "reseller"
                      : "resellers"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmationModal
        isOpen={showRevokeModal}
        onClose={() => {
          if (!isApprovingOrRevoking) setShowRevokeModal(false);
        }}
        onConfirm={() => void handleConfirmRevoke()}
        title="Revoke wholesaler access?"
        description={
          <>
            Revoking wholesaler approval for{" "}
            <span className="font-semibold text-[var(--dash-ink)]">
              {wholesaler.storeName}
            </span>{" "}
            will immediately turn off their{" "}
            <span className="font-mono">{wholesaler.clonePath}</span> link and
            pause{" "}
            <span className="font-semibold text-[var(--dash-ink)] tabular-nums">
              {counts.activeResellersCount}
            </span>{" "}
            active reseller{" "}
            {counts.activeResellersCount === 1 ? "link" : "links"}. All past
            orders and existing cloned products in reseller stores will be
            preserved.
          </>
        }
        confirmText="Revoke access"
        cancelText="Keep approved"
        isLoading={isApprovingOrRevoking}
        icon={<CircleOffIcon className="w-4 h-4" aria-hidden="true" />}
      />
    </div>
  );
}
