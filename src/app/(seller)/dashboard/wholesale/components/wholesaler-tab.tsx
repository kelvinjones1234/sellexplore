"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckIcon,
  CircleOffIcon,
  CopyIcon,
  ExternalLinkIcon,
  LayersIcon,
  LinkIcon,
  Loader2Icon,
  MessageCircleIcon,
  PackageIcon,
  PlayIcon,
  SearchIcon,
  StoreIcon,
  UsersIcon,
  XIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import {
  CatalogEmptyState,
  DashSwitch,
} from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import { useToast } from "@/src/context/toast-context";
import {
  updateProductWholesaleConfigAction,
  updateResellerLinkStatusAction,
  updateWholesalerSettingsAction,
} from "@/src/actions/wholesale.actions";
import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";
import {
  buildWholesalerCatalogShareMessage,
  formatNgn,
} from "@/src/lib/wholesale/format";
import type {
  ConnectedResellerRow,
  SellerWholesaleHubData,
  WholesalerProductRow,
} from "@/src/lib/wholesale/hub-data";
import type { WholesaleLinkStatusValue } from "@/src/lib/wholesale/validation";

interface WholesalerTabProps {
  store: SellerWholesaleHubData["store"];
  cloneUrl: string;
  clonePath: string;
  initialProducts: WholesalerProductRow[];
  initialResellers: ConnectedResellerRow[];
  onResellersCountChange?: (count: number) => void;
}

type ProductFilterKey = "all" | "eligible" | "excluded" | "custom";

const RESELLER_STATUS_META: Record<
  WholesaleLinkStatusValue,
  { label: string; badgeClass: string }
> = {
  ACTIVE: {
    label: "Active",
    badgeClass:
      "bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[var(--dash-success)]",
  },
  PAUSED: {
    label: "Paused",
    badgeClass:
      "bg-[var(--dash-warning-soft)] border border-transparent text-[var(--dash-warning)]",
  },
  REVOKED: {
    label: "Revoked",
    badgeClass:
      "bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] text-[var(--dash-danger)]",
  },
};

function sanitizePriceInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
}

function getWholesaleDeltaMeta(
  retailPrice: number,
  draftStr: string,
): { label: string; tone: "muted" | "success" | "warning" } {
  const trimmed = draftStr.trim();
  if (!trimmed) {
    return { label: "Uses retail", tone: "muted" };
  }

  const numeric = Number(trimmed);
  if (!Number.isFinite(numeric) || numeric < 0 || retailPrice <= 0) {
    return { label: "Custom price", tone: "muted" };
  }

  if (numeric < retailPrice) {
    const pct = Math.round(((retailPrice - numeric) / retailPrice) * 100);
    return {
      label: pct > 0 ? `${pct}% off retail` : "Below retail",
      tone: "success",
    };
  }

  if (numeric === retailPrice) {
    return { label: "Same as retail", tone: "muted" };
  }

  return { label: "Above retail", tone: "warning" };
}

const DELTA_TONE_CLASS: Record<"muted" | "success" | "warning", string> = {
  muted: "text-[var(--dash-ink-tertiary)]",
  success: "text-[var(--dash-success)] font-medium",
  warning: "text-[var(--dash-warning)] font-medium",
};

export default function WholesalerTab({
  store,
  cloneUrl,
  clonePath,
  initialProducts,
  initialResellers,
  onResellersCountChange,
}: WholesalerTabProps) {
  const { showToast } = useToast();
  const router = useRouter();

  const [isWholesaleSource, setIsWholesaleSource] = useState(
    store.isWholesaleSource,
  );
  const [wholesaleCode, setWholesaleCode] = useState(store.wholesaleCode ?? "");
  const [wholesaleNote, setWholesaleNote] = useState(store.wholesaleNote ?? "");
  const [savedCode, setSavedCode] = useState(store.wholesaleCode ?? "");
  const [savedNote, setSavedNote] = useState(store.wholesaleNote ?? "");
  const [isTogglingSource, setIsTogglingSource] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [products, setProducts] = useState<WholesalerProductRow[]>(initialProducts);
  const [productQuery, setProductQuery] = useState("");
  const [productFilter, setProductFilter] = useState<ProductFilterKey>("all");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of initialProducts) {
      initial[item.id] =
        item.wholesalePrice != null ? String(item.wholesalePrice) : "";
    }
    return initial;
  });
  const [savingProductIds, setSavingProductIds] = useState<Record<string, boolean>>({});
  const [productErrors, setProductErrors] = useState<Record<string, string>>({});

  const [resellers, setResellers] =
    useState<ConnectedResellerRow[]>(initialResellers);
  const [updatingLinkId, setUpdatingLinkId] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ConnectedResellerRow | null>(
    null,
  );

  const eligibleCount = useMemo(
    () =>
      products.filter((p) => p.allowResellerClone && !p.adminUnlistedAt).length,
    [products],
  );

  const excludedCount = useMemo(
    () =>
      products.filter((p) => !p.allowResellerClone || Boolean(p.adminUnlistedAt))
        .length,
    [products],
  );

  const customPricedCount = useMemo(
    () => products.filter((p) => p.wholesalePrice != null).length,
    [products],
  );

  const activeResellersCount = useMemo(
    () => resellers.filter((r) => r.status === "ACTIVE").length,
    [resellers],
  );

  const totalClones = useMemo(
    () => products.reduce((sum, p) => sum + p.cloneCount, 0),
    [products],
  );

  const isSettingsDirty =
    wholesaleCode !== savedCode || wholesaleNote !== savedNote;

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (productFilter === "eligible" && (!p.allowResellerClone || p.adminUnlistedAt)) {
        return false;
      }
      if (productFilter === "excluded" && p.allowResellerClone && !p.adminUnlistedAt) {
        return false;
      }
      if (productFilter === "custom" && p.wholesalePrice == null) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        Boolean(p.categoryName && p.categoryName.toLowerCase().includes(q))
      );
    });
  }, [products, productQuery, productFilter]);

  const filterOptions: Array<{
    key: ProductFilterKey;
    label: string;
    count: number;
  }> = [
    { key: "all", label: "All", count: products.length },
    { key: "eligible", label: "Eligible", count: eligibleCount },
    { key: "excluded", label: "Excluded", count: excludedCount },
    { key: "custom", label: "Custom Price", count: customPricedCount },
  ];

  const shareUrlWithCode = useMemo(() => {
    const trimmedCode = savedCode.trim();
    if (!trimmedCode) return cloneUrl;
    return `${cloneUrl}?code=${encodeURIComponent(trimmedCode)}`;
  }, [cloneUrl, savedCode]);

  const whatsappGroupHref = useMemo(
    () =>
      buildWhatsAppShareUrl(
        "",
        buildWholesalerCatalogShareMessage({
          storeName: store.storeName,
          cloneUrl: shareUrlWithCode,
          wholesaleCode: savedCode || null,
          wholesaleNote: savedNote || null,
        }),
      ),
    [store.storeName, shareUrlWithCode, savedCode, savedNote],
  );

  const handleToggleWholesaleSource = async () => {
    if (store.isSuspended || isTogglingSource) return;
    const nextValue = !isWholesaleSource;
    setSettingsError(null);
    setIsTogglingSource(true);

    try {
      const res = await updateWholesalerSettingsAction({
        isWholesaleSource: nextValue,
      });
      if (!res.success) {
        setSettingsError(res.error);
        showToast("Could not update wholesale status", res.error, "error");
        return;
      }
      setIsWholesaleSource(res.isWholesaleSource);
      showToast(
        res.isWholesaleSource
          ? "Wholesale Supply Enabled"
          : "Wholesale Supply Paused",
        res.isWholesaleSource
          ? "Resellers can now preview and clone your eligible products."
          : "Your public clone link is now inactive.",
        "success",
      );
      router.refresh();
    } catch {
      setSettingsError("Could not update wholesale status. Please try again.");
    } finally {
      setIsTogglingSource(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (store.isSuspended || isSavingSettings || !isSettingsDirty) return;
    setSettingsError(null);
    setIsSavingSettings(true);

    try {
      const res = await updateWholesalerSettingsAction({
        wholesaleCode: wholesaleCode.trim() || null,
        wholesaleNote: wholesaleNote.trim() || null,
      });
      if (!res.success) {
        setSettingsError(res.error);
        return;
      }
      const nextCode = res.wholesaleCode ?? "";
      const nextNote = res.wholesaleNote ?? "";
      setWholesaleCode(nextCode);
      setWholesaleNote(nextNote);
      setSavedCode(nextCode);
      setSavedNote(nextNote);
      showToast(
        "Wholesale Settings Saved",
        nextCode
          ? `Invite code "${nextCode}" is active on your clone link.`
          : "Your wholesale catalog settings have been updated.",
        "success",
      );
      router.refresh();
    } catch {
      setSettingsError("Failed to save wholesale settings. Please try again.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrlWithCode);
      setCopiedLink(true);
      showToast(
        "Clone Link Copied",
        "Share it with your resellers on WhatsApp.",
        "success",
      );
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast("Copy Failed", "Select and copy the link manually.", "error");
    }
  };

  const handleToggleProductClone = async (product: WholesalerProductRow) => {
    if (
      store.isSuspended ||
      product.adminUnlistedAt ||
      savingProductIds[product.id]
    ) {
      return;
    }

    const nextAllow = !product.allowResellerClone;
    setSavingProductIds((prev) => ({ ...prev, [product.id]: true }));
    setProductErrors((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });

    try {
      const res = await updateProductWholesaleConfigAction({
        productId: product.id,
        allowResellerClone: nextAllow,
      });
      if (!res.success) {
        setProductErrors((prev) => ({ ...prev, [product.id]: res.error }));
        return;
      }
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id
            ? { ...item, allowResellerClone: res.allowResellerClone }
            : item,
        ),
      );
      showToast(
        res.allowResellerClone ? "Open for Cloning" : "Excluded from Wholesale",
        product.name,
        "success",
      );
    } catch {
      setProductErrors((prev) => ({
        ...prev,
        [product.id]: "Could not update product setting.",
      }));
    } finally {
      setSavingProductIds((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const handleSaveProductPrice = async (product: WholesalerProductRow) => {
    if (store.isSuspended || savingProductIds[product.id]) return;

    const draft = (priceDrafts[product.id] ?? "").trim();
    const currentSaved =
      product.wholesalePrice != null ? String(product.wholesalePrice) : "";
    if (draft === currentSaved) return;

    setSavingProductIds((prev) => ({ ...prev, [product.id]: true }));
    setProductErrors((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });

    try {
      const res = await updateProductWholesaleConfigAction({
        productId: product.id,
        wholesalePrice: draft === "" ? null : draft,
      });
      if (!res.success) {
        setProductErrors((prev) => ({ ...prev, [product.id]: res.error }));
        return;
      }

      const nextNum =
        res.wholesalePrice != null ? Number(res.wholesalePrice) : null;
      setProducts((prev) =>
        prev.map((item) =>
          item.id === product.id ? { ...item, wholesalePrice: nextNum } : item,
        ),
      );
      setPriceDrafts((prev) => ({
        ...prev,
        [product.id]: nextNum != null ? String(nextNum) : "",
      }));
      showToast(
        "Wholesale Price Updated",
        nextNum != null
          ? `${product.name}: ${formatNgn(nextNum)}`
          : `${product.name}: using retail price`,
        "success",
      );
    } catch {
      setProductErrors((prev) => ({
        ...prev,
        [product.id]: "Could not save wholesale price.",
      }));
    } finally {
      setSavingProductIds((prev) => ({ ...prev, [product.id]: false }));
    }
  };

  const handleUpdateResellerStatus = async (
    link: ConnectedResellerRow,
    nextStatus: WholesaleLinkStatusValue,
  ) => {
    if (store.isSuspended || updatingLinkId) return;
    setUpdatingLinkId(link.linkId);

    try {
      const res = await updateResellerLinkStatusAction({
        linkId: link.linkId,
        status: nextStatus,
      });
      if (!res.success) {
        showToast("Action Failed", res.error, "error");
        return;
      }
      setResellers((prev) => {
        const updated = prev.map((item) =>
          item.linkId === link.linkId ? { ...item, status: res.status } : item,
        );
        onResellersCountChange?.(updated.length);
        return updated;
      });
      const label =
        nextStatus === "ACTIVE"
          ? "Reseller Resumed"
          : nextStatus === "PAUSED"
            ? "Reseller Paused"
            : "Reseller Revoked";
      showToast(label, link.resellerStoreName, "success");
      setRevokeTarget(null);
      router.refresh();
    } catch {
      showToast("Action Failed", "Could not update reseller access.", "error");
    } finally {
      setUpdatingLinkId(null);
    }
  };

  return (
    <div className="space-y-4 md:space-y-5 min-w-0">
      {/* 1. Compact 4-KPI Summary Strip */}
      <section
        aria-label="Wholesale supply summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3"
      >
        {/* Supply Status */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Supply Status</span>
            <StoreIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <p className="text-[19px] sm:text-[22px] font-semibold leading-[1.15] tracking-[-0.03em] text-[var(--dash-ink)] truncate">
              {isWholesaleSource ? "Live" : "Off"}
            </p>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 border ${
                isWholesaleSource
                  ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)] border-[var(--dash-success-border)]"
                  : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border-[var(--dash-border)]"
              }`}
            >
              {isWholesaleSource ? "Active" : "Paused"}
            </span>
          </div>

          <div className="pt-2 border-t border-[var(--dash-border)] text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
            {savedCode.trim() ? "Invite code active" : "Open invite link"}
          </div>
        </div>

        {/* Eligible Catalog */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Eligible Catalog</span>
            <PackageIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-baseline gap-1 min-w-0 tabular-nums">
            <p className="text-[19px] sm:text-[22px] font-semibold leading-[1.15] tracking-[-0.03em] text-[var(--dash-ink)]">
              {eligibleCount}
            </p>
            <span className="text-[13px] font-medium text-[var(--dash-ink-tertiary)]">
              / {products.length}
            </span>
          </div>

          <div className="pt-2 border-t border-[var(--dash-border)] text-[11.5px] tabular-nums text-[var(--dash-ink-tertiary)] truncate">
            {customPricedCount} custom wholesale{" "}
            {customPricedCount === 1 ? "price" : "prices"}
          </div>
        </div>

        {/* Resellers */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Resellers</span>
            <UsersIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0 tabular-nums">
            <p className="text-[19px] sm:text-[22px] font-semibold leading-[1.15] tracking-[-0.03em] text-[var(--dash-ink)]">
              {resellers.length}
            </p>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border)]">
              {activeResellersCount} active
            </span>
          </div>

          <div className="pt-2 border-t border-[var(--dash-border)] text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
            {resellers.length === 0
              ? "Share link to invite"
              : `${resellers.length - activeResellersCount} paused or revoked`}
          </div>
        </div>

        {/* Cloned Items */}
        <div className="dash-card shadow-none p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="dash-overline truncate">Cloned Items</span>
            <LayersIcon
              className="w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-baseline justify-between gap-2 min-w-0 tabular-nums">
            <p className="text-[19px] sm:text-[22px] font-semibold leading-[1.15] tracking-[-0.03em] text-[var(--dash-ink)]">
              {totalClones}
            </p>
          </div>

          <div className="pt-2 border-t border-[var(--dash-border)] text-[11.5px] text-[var(--dash-ink-tertiary)] truncate">
            Across connected stores
          </div>
        </div>
      </section>

      {/* 2. Unified Wholesale Channel & Access Card */}
      <section className="dash-card shadow-none overflow-hidden min-w-0">
        {/* Card Header */}
        <div className="p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 border-b border-[var(--dash-border)] min-w-0">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="dash-section-title">Wholesale Supply Channel</h2>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  isWholesaleSource
                    ? "bg-[var(--dash-success-soft)] border-[var(--dash-success-border)] text-[var(--dash-success)]"
                    : "bg-[var(--dash-surface-inset)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                }`}
              >
                {isWholesaleSource ? "Live" : "Paused"}
              </span>
            </div>
            <p className="dash-body-sm">
              Allow verified SellExplore stores to clone eligible products and receive live stock updates.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isTogglingSource && (
              <Loader2Icon
                className="w-4 h-4 animate-spin text-[var(--dash-brand)]"
                aria-hidden="true"
              />
            )}
            <div className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-1.5">
              <DashSwitch
                checked={isWholesaleSource}
                onChange={handleToggleWholesaleSource}
                ariaLabel="Enable wholesale supply for resellers"
                disabled={store.isSuspended || isTogglingSource}
              />
            </div>
          </div>
        </div>

        {/* Two-Pane Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--dash-border)] min-w-0">
          {/* Left Pane: Share Clone Link */}
          <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <h3 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)]">
                  Share Clone Link
                </h3>
                <Link
                  href={clonePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] transition-colors duration-150 shrink-0"
                >
                  <span>Preview catalog</span>
                  <ExternalLinkIcon className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              <p className="dash-body-sm">
                Share this link in your WhatsApp reseller group so sellers can import your catalog in seconds.
              </p>

              {!isWholesaleSource && (
                <div className="rounded-[10px] bg-[var(--dash-warning-soft)] px-3 py-2.5 text-[12px] text-[var(--dash-warning)] flex items-start gap-2">
                  <AlertCircleIcon
                    className="w-4 h-4 shrink-0 mt-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Wholesale supply is off. Enable the channel toggle above so resellers can open this link.
                  </span>
                </div>
              )}

              <div className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-3 py-2.5 space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <LinkIcon
                    className="w-4 h-4 text-[var(--dash-brand)] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-[12.5px] font-medium text-[var(--dash-ink)] truncate min-w-0">
                    {shareUrlWithCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                  <span>
                    {eligibleCount} eligible{" "}
                    {eligibleCount === 1 ? "product" : "products"}
                  </span>
                  {savedCode.trim() && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] font-medium">
                      Code: {savedCode.trim()}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyLink}
                className="dash-btn-primary min-h-[42px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-2"
              >
                {copiedLink ? (
                  <>
                    <CheckIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Copied link</span>
                  </>
                ) : (
                  <>
                    <CopyIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Copy Clone Link</span>
                  </>
                )}
              </button>

              <a
                href={whatsappGroupHref}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary min-h-[42px] sm:min-h-[38px] px-4 inline-flex items-center justify-center gap-2"
              >
                <MessageCircleIcon
                  className="w-4 h-4 text-[var(--dash-success)] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Share to WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Right Pane: Access & Terms */}
          <div className="lg:col-span-5 p-4 sm:p-5 min-w-0">
            <form onSubmit={handleSaveSettings} className="space-y-3.5">
              <h3 className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)]">
                Access &amp; Terms
              </h3>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wholesale-invite-code"
                    className="text-[12px] font-medium text-[var(--dash-ink-secondary)]"
                  >
                    Invite code
                  </label>
                  <span className="text-[11px] text-[var(--dash-ink-muted)]">
                    Optional
                  </span>
                </div>
                <input
                  id="wholesale-invite-code"
                  type="text"
                  maxLength={32}
                  disabled={store.isSuspended || isSavingSettings}
                  value={wholesaleCode}
                  onChange={(e) => {
                    setSettingsError(null);
                    setWholesaleCode(e.target.value);
                  }}
                  placeholder="e.g. VIP2026"
                  className="w-full min-h-[42px] sm:min-h-[38px] rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] px-3 text-[16px] sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:bg-[var(--dash-surface)] focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150 disabled:opacity-60"
                />
                <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
                  3–32 characters. Leave blank for an open link.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wholesale-note"
                    className="text-[12px] font-medium text-[var(--dash-ink-secondary)]"
                  >
                    Wholesaler note
                  </label>
                  <span className="text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                    {wholesaleNote.length}/500
                  </span>
                </div>
                <textarea
                  id="wholesale-note"
                  rows={2}
                  maxLength={500}
                  disabled={store.isSuspended || isSavingSettings}
                  value={wholesaleNote}
                  onChange={(e) => {
                    setSettingsError(null);
                    setWholesaleNote(e.target.value);
                  }}
                  placeholder="e.g. Minimum 3 pieces per order. Same-day Lagos dispatch before 3pm."
                  className="w-full rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] px-3 py-2 text-[16px] sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:bg-[var(--dash-surface)] focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150 disabled:opacity-60 resize-none"
                />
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

              <button
                type="submit"
                disabled={
                  store.isSuspended || isSavingSettings || !isSettingsDirty
                }
                className={`w-full sm:w-auto min-h-[42px] sm:min-h-[36px] px-4 rounded-full text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 ${
                  isSettingsDirty
                    ? "bg-[var(--dash-ink)] hover:bg-[var(--dash-ink-secondary)] text-white"
                    : "dash-btn-secondary"
                }`}
              >
                {isSavingSettings ? (
                  <>
                    <Loader2Icon
                      className="w-3.5 h-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>{isSettingsDirty ? "Save changes" : "Saved"}</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 3. Wholesale Product Pricing Ledger */}
      <section className="dash-card shadow-none overflow-hidden min-w-0">
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] space-y-3 min-w-0">
          <div className="min-w-0">
            <h2 className="dash-section-title">Wholesale Product Pricing</h2>
            <p className="dash-body-sm mt-0.5 tabular-nums">
              {eligibleCount} of {products.length} original products open to resellers. Leave price blank to use retail.
            </p>
          </div>

          {products.length > 0 && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 min-w-0">
              <div
                role="group"
                aria-label="Filter wholesale catalog"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5"
              >
                {filterOptions.map((opt) => {
                  const active = productFilter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setProductFilter(opt.key)}
                      className={`h-8 px-3 rounded-full text-[12px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                        active
                          ? "bg-[var(--dash-ink)] text-white"
                          : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] border border-[var(--dash-border)]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`text-[11px] tabular-nums ${
                          active
                            ? "text-white/75"
                            : "text-[var(--dash-ink-tertiary)]"
                        }`}
                      >
                        {opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <SearchIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search products..."
                  aria-label="Filter wholesale products"
                  className="w-full h-10 sm:h-9 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] pl-9 pr-8 text-[16px] sm:text-[13px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] focus:outline-none focus:bg-[var(--dash-surface)] focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150"
                />
                {productQuery && (
                  <button
                    type="button"
                    onClick={() => setProductQuery("")}
                    aria-label="Clear product search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors duration-150"
                  >
                    <XIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {products.length === 0 ? (
          <CatalogEmptyState
            icon={<PackageIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />}
            title="No original products to wholesale yet"
            description="Add your own products first. Cloned products from other suppliers cannot be re-cloned."
            action={
              <Link
                href="/dashboard/product/add-product"
                className="dash-btn-primary h-10 px-5 inline-flex items-center justify-center"
              >
                Add product
              </Link>
            }
          />
        ) : filteredProducts.length === 0 ? (
          <CatalogEmptyState
            icon={<SearchIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />}
            title="No matching products"
            description={
              productQuery
                ? `No products matched "${productQuery}".`
                : "No products match the selected filter."
            }
            action={
              <button
                type="button"
                onClick={() => {
                  setProductQuery("");
                  setProductFilter("all");
                }}
                className="dash-btn-secondary h-9 px-4"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <>
            {/* Mobile Ledger Rows (flat list directly on white surface) */}
            <div className="md:hidden divide-y divide-[var(--dash-border)]">
              {filteredProducts.map((product) => {
                const draft = priceDrafts[product.id] ?? "";
                const savedStr =
                  product.wholesalePrice != null
                    ? String(product.wholesalePrice)
                    : "";
                const isDirty = draft.trim() !== savedStr;
                const isSaving = Boolean(savingProductIds[product.id]);
                const rowError = productErrors[product.id];
                const delta = getWholesaleDeltaMeta(product.price, draft);

                return (
                  <article key={product.id} className="p-3.5 sm:p-4 space-y-2.5 min-w-0">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 overflow-hidden shrink-0 flex items-center justify-center">
                        {product.thumbnailUrl ? (
                          <img
                            src={product.thumbnailUrl}
                            alt={product.name}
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

                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-medium text-[var(--dash-ink)] truncate">
                          {product.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                          <span>Retail {formatNgn(product.price)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {product.availability
                              ? `Qty ${product.quantity}`
                              : "Out of stock"}
                          </span>
                          {product.cloneCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[var(--dash-success)] font-medium">
                                {product.cloneCount} cloned
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-1.5 -mt-1 shrink-0">
                        <DashSwitch
                          checked={product.allowResellerClone}
                          onChange={() => handleToggleProductClone(product)}
                          ariaLabel={`Allow clone for ${product.name}`}
                          disabled={
                            store.isSuspended ||
                            Boolean(product.adminUnlistedAt) ||
                            isSaving
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex-1 min-w-0 flex items-center min-h-[42px] rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] px-3 gap-1.5 focus-within:bg-[var(--dash-surface)] focus-within:border-[var(--dash-brand)] focus-within:ring-2 focus-within:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150">
                        <span className="text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                          ₦
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          disabled={store.isSuspended || isSaving}
                          value={draft}
                          onChange={(e) => {
                            const cleaned = sanitizePriceInput(e.target.value);
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [product.id]: cleaned,
                            }));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveProductPrice(product);
                            }
                          }}
                          placeholder={`Retail (${formatNgn(product.price)})`}
                          aria-label={`Wholesale price for ${product.name}`}
                          className="w-full min-w-0 bg-transparent text-[16px] text-[var(--dash-ink)] tabular-nums placeholder:text-[var(--dash-ink-muted)] focus:outline-none py-1.5"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={!isDirty || store.isSuspended || isSaving}
                        onClick={() => handleSaveProductPrice(product)}
                        className={`min-h-[42px] px-3.5 rounded-[10px] text-[12.5px] font-medium shrink-0 transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          isDirty
                            ? "bg-[var(--dash-ink)] text-white hover:bg-[var(--dash-ink-secondary)]"
                            : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                        }`}
                      >
                        {isSaving ? "Saving..." : "Save"}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
                      <span className={DELTA_TONE_CLASS[delta.tone]}>
                        {delta.label}
                      </span>
                      {product.adminUnlistedAt && (
                        <span className="text-[var(--dash-danger)] font-medium">
                          Unlisted by Admin — cannot be cloned
                        </span>
                      )}
                    </div>

                    {rowError && (
                      <p
                        role="alert"
                        className="text-[11.5px] font-medium text-[var(--dash-danger)]"
                      >
                        {rowError}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Desktop Product Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] text-left">
                    <th className="py-2.5 px-4 dash-overline">Product</th>
                    <th className="py-2.5 px-4 dash-overline">Retail</th>
                    <th className="py-2.5 px-4 dash-overline">Stock</th>
                    <th className="py-2.5 px-4 dash-overline">Wholesale Price</th>
                    <th className="py-2.5 px-4 text-right dash-overline">
                      Allow Clone
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {filteredProducts.map((product) => {
                    const draft = priceDrafts[product.id] ?? "";
                    const savedStr =
                      product.wholesalePrice != null
                        ? String(product.wholesalePrice)
                        : "";
                    const isDirty = draft.trim() !== savedStr;
                    const isSaving = Boolean(savingProductIds[product.id]);
                    const rowError = productErrors[product.id];
                    const delta = getWholesaleDeltaMeta(product.price, draft);

                    return (
                      <tr
                        key={product.id}
                        className="hover:bg-[var(--dash-surface-subtle)]/60 transition-colors duration-150"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 overflow-hidden shrink-0 flex items-center justify-center">
                              {product.thumbnailUrl ? (
                                <img
                                  src={product.thumbnailUrl}
                                  alt={product.name}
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
                            <div className="min-w-0">
                              <p className="text-[13.5px] font-medium text-[var(--dash-ink)] truncate max-w-[240px]">
                                {product.name}
                              </p>
                              <div className="flex items-center gap-2 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                                {product.categoryName && (
                                  <span className="truncate max-w-[150px]">
                                    {product.categoryName}
                                  </span>
                                )}
                                {product.cloneCount > 0 && (
                                  <span className="text-[var(--dash-success)] font-medium">
                                    {product.cloneCount} cloned
                                  </span>
                                )}
                                {product.adminUnlistedAt && (
                                  <span className="text-[var(--dash-danger)] font-medium">
                                    Unlisted
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-4 text-[13.5px] font-medium text-[var(--dash-ink)] tabular-nums">
                          {formatNgn(product.price)}
                        </td>

                        <td className="py-3 px-4 text-[13px] tabular-nums">
                          {product.availability ? (
                            <span className="text-[var(--dash-ink-secondary)]">
                              {product.quantity}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--dash-surface-inset)] text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                              Off
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <div className="w-36 flex items-center h-9 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border-strong)] px-2.5 gap-1 focus-within:bg-[var(--dash-surface)] focus-within:border-[var(--dash-brand)] focus-within:ring-2 focus-within:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150">
                                <span className="text-[12px] text-[var(--dash-ink-tertiary)]">
                                  ₦
                                </span>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  disabled={store.isSuspended || isSaving}
                                  value={draft}
                                  onChange={(e) => {
                                    const cleaned = sanitizePriceInput(
                                      e.target.value,
                                    );
                                    setPriceDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: cleaned,
                                    }));
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleSaveProductPrice(product);
                                    }
                                  }}
                                  placeholder={String(product.price)}
                                  aria-label={`Wholesale price for ${product.name}`}
                                  className="w-full min-w-0 bg-transparent text-[13.5px] text-[var(--dash-ink)] tabular-nums placeholder:text-[var(--dash-ink-muted)] focus:outline-none"
                                />
                              </div>

                              <button
                                type="button"
                                disabled={!isDirty || store.isSuspended || isSaving}
                                onClick={() => handleSaveProductPrice(product)}
                                className={`h-9 px-3 rounded-[10px] text-[12.5px] font-medium transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                  isDirty
                                    ? "bg-[var(--dash-ink)] text-white hover:bg-[var(--dash-ink-secondary)]"
                                    : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-tertiary)] border border-[var(--dash-border)]"
                                }`}
                              >
                                {isSaving ? "..." : "Save"}
                              </button>
                            </div>
                            {rowError ? (
                              <p
                                role="alert"
                                className="text-[11px] font-medium text-[var(--dash-danger)]"
                              >
                                {rowError}
                              </p>
                            ) : (
                              <p
                                className={`text-[11px] tabular-nums ${
                                  DELTA_TONE_CLASS[delta.tone]
                                }`}
                              >
                                {delta.label}
                              </p>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div
                            className={`inline-flex items-center justify-end transition-opacity duration-150 ${
                              isSaving ? "opacity-60" : "opacity-100"
                            }`}
                          >
                            <DashSwitch
                              checked={product.allowResellerClone}
                              onChange={() => handleToggleProductClone(product)}
                              ariaLabel={`Allow clone for ${product.name}`}
                              disabled={
                                store.isSuspended ||
                                Boolean(product.adminUnlistedAt) ||
                                isSaving
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* 4. Connected Resellers */}
      <section className="dash-card shadow-none overflow-hidden min-w-0">
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h2 className="dash-section-title">Connected Resellers</h2>
            <p className="dash-body-sm mt-0.5">
              Pause or revoke reseller sync access at any time.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
            <UsersIcon
              className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]"
              aria-hidden="true"
            />
            <span>{resellers.length}</span>
          </span>
        </div>

        {resellers.length === 0 ? (
          <CatalogEmptyState
            icon={<UsersIcon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />}
            title="No resellers connected yet"
            description="Share your invite link above so resellers can import your eligible products."
          />
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {resellers.map((reseller) => {
              const meta = RESELLER_STATUS_META[reseller.status];
              const isBusy = updatingLinkId === reseller.linkId;

              return (
                <article
                  key={reseller.linkId}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--dash-surface-subtle)]/50 transition-colors duration-150 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-[10px] bg-[var(--dash-surface-subtle)] ring-1 ring-inset ring-black/10 overflow-hidden shrink-0 flex items-center justify-center text-[13px] font-semibold text-[var(--dash-ink-secondary)]">
                      {reseller.resellerStoreLogo ? (
                        <img
                          src={reseller.resellerStoreLogo}
                          alt={reseller.resellerStoreName}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        reseller.resellerStoreName.slice(0, 1).toUpperCase()
                      )}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <p className="dash-item-title truncate">
                          {reseller.resellerStoreName}
                        </p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
                        @{reseller.resellerStoreSlug} · {reseller.clonedCount}{" "}
                        {reseller.clonedCount === 1
                          ? "cloned item"
                          : "cloned items"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {reseller.status === "ACTIVE" ? (
                      <button
                        type="button"
                        disabled={store.isSuspended || isBusy}
                        onClick={() =>
                          handleUpdateResellerStatus(reseller, "PAUSED")
                        }
                        className="dash-btn-secondary h-9 px-3.5 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2Icon
                            className="w-3.5 h-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <span>Pause</span>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={store.isSuspended || isBusy}
                        onClick={() =>
                          handleUpdateResellerStatus(reseller, "ACTIVE")
                        }
                        className="h-9 px-3.5 rounded-full bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[12.5px] font-medium text-[var(--dash-success)] inline-flex items-center gap-1.5 transition-[background-color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-success)]"
                      >
                        <PlayIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Resume</span>
                      </button>
                    )}

                    {reseller.status !== "REVOKED" && (
                      <button
                        type="button"
                        disabled={store.isSuspended || isBusy}
                        onClick={() => setRevokeTarget(reseller)}
                        className="h-9 px-3 rounded-full text-[12.5px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] inline-flex items-center gap-1.5 transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-danger)]"
                      >
                        <CircleOffIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmationModal
        isOpen={Boolean(revokeTarget)}
        onClose={() => {
          if (!updatingLinkId) setRevokeTarget(null);
        }}
        onConfirm={() => {
          if (revokeTarget) {
            return handleUpdateResellerStatus(revokeTarget, "REVOKED");
          }
        }}
        title="Revoke reseller access?"
        description={
          revokeTarget ? (
            <>
              <span className="font-semibold text-[var(--dash-ink)]">
                {revokeTarget.resellerStoreName}
              </span>{" "}
              will no longer receive automatic stock updates or be able to clone new items from your catalog. You can resume access later if needed.
            </>
          ) : null
        }
        confirmText="Revoke access"
        cancelText="Cancel"
        isLoading={Boolean(updatingLinkId)}
        icon={<CircleOffIcon className="w-4 h-4" aria-hidden="true" />}
      />
    </div>
  );
}
