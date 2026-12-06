"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BadgeCheckIcon,
  CheckCircle2Icon,
  CheckIcon,
  CopyIcon,
  CrownIcon,
  ExternalLinkIcon,
  LinkIcon,
  Loader2Icon,
  LockIcon,
  MapPinIcon,
  PackageIcon,
  RefreshCwIcon,
  SearchIcon,
  StoreIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import {
  WholesaleMarkupCalculator,
  type MarkupPreviewSample,
} from "@/src/components/wholesale/markup-calculator";
import {
  cloneWholesaleCatalogAction,
  unlockWholesaleCatalogAction,
} from "@/src/actions/wholesale.actions";
import { useToast } from "@/src/context/toast-context";
import type { CloneWholesaleCatalogResult } from "@/src/lib/wholesale/clone.service";
import { buildClonePageUrl, formatNgn } from "@/src/lib/wholesale/format";
import {
  computeResellerPrice,
  validateMarkupConfig,
  type WholesaleMarkupType,
  type WholesaleRoundTo,
} from "@/src/lib/wholesale/pricing";
import type {
  CloneViewerContext,
  PublicWholesalerPreview,
  WholesalePreviewProduct,
} from "@/src/lib/wholesale/public-catalog";

export interface WholesaleImportInitialState {
  mode: "all" | "pick";
  selectedIds: string[];
  markupType: WholesaleMarkupType;
  markupValue: string;
  roundTo: WholesaleRoundTo;
  code: string;
  autoSyncPrice: boolean;
}

export interface WholesaleImportClientProps {
  wholesaler: PublicWholesalerPreview;
  initialUnlocked: boolean;
  initialCodeError: string | null;
  initialProducts: WholesalePreviewProduct[];
  viewer: CloneViewerContext;
  initialState: WholesaleImportInitialState;
}

export type CloneWizardInitialState = WholesaleImportInitialState;
export type CloneWizardClientProps = WholesaleImportClientProps;

type CloneSuccessResult = Extract<
  CloneWholesaleCatalogResult,
  { success: true }
>;

export default function WholesaleImportClient({
  wholesaler,
  initialUnlocked,
  initialCodeError,
  initialProducts,
  viewer,
  initialState,
}: WholesaleImportClientProps) {
  const { showToast } = useToast();

  const [isUnlocked, setIsUnlocked] = useState(initialUnlocked);
  const [products, setProducts] =
    useState<WholesalePreviewProduct[]>(initialProducts);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [activeCode, setActiveCode] = useState(initialState.code);
  const [codeInput, setCodeInput] = useState(initialState.code);
  const [codeError, setCodeError] = useState<string | null>(initialCodeError);
  const [isUnlocking, setIsUnlocking] = useState(false);

  const [mode, setMode] = useState<"all" | "pick">(initialState.mode);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const validSet = new Set(initialProducts.map((p) => p.id));
    return initialState.selectedIds.filter((id) => validSet.has(id));
  });
  const [markupType, setMarkupType] = useState<WholesaleMarkupType>(
    initialState.markupType,
  );
  const [markupValue, setMarkupValue] = useState(initialState.markupValue);
  const [roundTo, setRoundTo] = useState<WholesaleRoundTo>(
    initialState.roundTo,
  );
  const [autoSyncPrice, setAutoSyncPrice] = useState(
    initialState.autoSyncPrice,
  );

  const [isCloning, setIsCloning] = useState(false);
  const [cloneError, setCloneError] = useState<{
    message: string;
    requiresUpgrade?: boolean;
    upgradeUrl?: string;
  } | null>(null);
  const [cloneResult, setCloneResult] = useState<CloneSuccessResult | null>(
    null,
  );
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);
  const [copiedCloneUrl, setCopiedCloneUrl] = useState(false);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const currentCloneUrl = useMemo(
    () =>
      buildClonePageUrl(wholesaler.slug, {
        mode,
        productIds: selectedIds,
        markupType,
        markupValue,
        roundTo,
        code: activeCode,
        autoSyncPrice,
      }),
    [
      wholesaler.slug,
      mode,
      selectedIds,
      markupType,
      markupValue,
      roundTo,
      activeCode,
      autoSyncPrice,
    ],
  );

  const targetProducts = useMemo(() => {
    if (mode === "all") return products;
    return products.filter((p) => selectedIdSet.has(p.id));
  }, [mode, products, selectedIdSet]);

  const filteredProducts = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, catalogQuery]);

  const sampleProducts: MarkupPreviewSample[] = useMemo(() => {
    const source = targetProducts.length > 0 ? targetProducts : products;
    return source.slice(0, 2).map((p) => ({
      id: p.id,
      name: p.name,
      wholesalePrice: p.wholesalePrice,
      thumbnailUrl: p.thumbnailUrl,
    }));
  }, [targetProducts, products]);

  const markupCheck = useMemo(() => {
    const trimmed = markupValue.trim();
    if (!trimmed) {
      return {
        valid: false as const,
        reason: "Enter a markup value before importing.",
      };
    }
    return validateMarkupConfig({
      markupType,
      markupValue: trimmed,
      roundTo,
    });
  }, [markupType, markupValue, roundTo]);

  const newTargetsCount = useMemo(
    () => targetProducts.filter((p) => !p.alreadyCloned).length,
    [targetProducts],
  );
  const existingTargetsCount = targetProducts.length - newTargetsCount;

  const isFreeViewer =
    viewer.authState === "has_store" &&
    viewer.access.maxClonedProducts !== null;
  const remainingSlots =
    viewer.authState === "has_store"
      ? viewer.access.remainingClonedSlots
      : null;

  const isLinkBlocked =
    viewer.authState === "has_store" &&
    (viewer.existingLinkStatus === "PAUSED" ||
      viewer.existingLinkStatus === "REVOKED");

  const canResellerClone =
    viewer.authState === "has_store" &&
    !viewer.isSelfClone &&
    !viewer.isSuspended &&
    !isLinkBlocked;

  const handleToggleProduct = (productId: string) => {
    setCloneError(null);
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleSelectAll = () => {
    setCloneError(null);
    setSelectedIds(products.map((p) => p.id));
  };

  const handleClearSelection = () => {
    setCloneError(null);
    setSelectedIds([]);
  };

  const handleUnlockCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = codeInput.trim();
    if (!trimmed) {
      setCodeError("Enter the invite code from this supplier.");
      return;
    }

    setCodeError(null);
    setIsUnlocking(true);

    try {
      const result = await unlockWholesaleCatalogAction({
        wholesalerStoreSlug: wholesaler.slug,
        wholesaleCode: trimmed,
      });

      if (!result.success) {
        setCodeError(result.error);
        return;
      }

      setProducts(result.products);
      setActiveCode(trimmed);
      setIsUnlocked(true);
      setCodeError(null);

      const validIds = new Set(result.products.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));

      if (typeof window !== "undefined") {
        const nextUrl = buildClonePageUrl(wholesaler.slug, {
          mode,
          productIds: selectedIds,
          markupType,
          markupValue,
          roundTo,
          code: trimmed,
          autoSyncPrice,
        });
        window.history.replaceState(null, "", nextUrl);
      }
      showToast(
        "Catalog Unlocked",
        "Wholesale prices are now visible.",
        "success",
      );
    } catch {
      setCodeError("Could not verify invite code. Please try again.");
    } finally {
      setIsUnlocking(false);
    }
  };

  const handleCloneNow = async () => {
    if (!canResellerClone) return;

    if (!markupCheck.valid) {
      setCloneError({ message: markupCheck.reason });
      return;
    }

    if (mode === "pick" && selectedIds.length === 0) {
      setCloneError({ message: "Pick at least one product to import." });
      return;
    }

    setCloneError(null);
    setIsCloning(true);

    try {
      const result = await cloneWholesaleCatalogAction({
        wholesalerStoreSlug: wholesaler.slug,
        wholesaleCode: activeCode || undefined,
        productIds: mode === "pick" ? selectedIds : undefined,
        markupType: markupCheck.markupType,
        markupValue: markupCheck.markupValue,
        roundTo: markupCheck.roundTo,
        autoSyncStock: viewer.access.canAutoSync,
        autoSyncPrice: viewer.access.canAutoSync ? autoSyncPrice : false,
      });

      if (!result.success) {
        if (result.code === "INVALID_WHOLESALE_CODE") {
          setIsUnlocked(false);
          setProducts([]);
          setCodeError(result.error);
        }
        setCloneError({
          message: result.error,
          requiresUpgrade: result.requiresUpgrade,
          upgradeUrl: result.upgradeUrl,
        });
        showToast("Import Stopped", result.error, "error");
        return;
      }

      const importedSet = new Set(targetProducts.map((p) => p.id));
      setProducts((prev) =>
        prev.map((item) =>
          importedSet.has(item.id) ? { ...item, alreadyCloned: true } : item,
        ),
      );
      setCloneResult(result);
      showToast(
        "Catalog Imported",
        result.clonedCount > 0
          ? `${result.clonedCount} product${result.clonedCount === 1 ? "" : "s"} added to your store.`
          : "Your store catalog is already up to date.",
        "success",
      );
    } catch {
      const message = "Something went wrong while importing. Please try again.";
      setCloneError({ message });
      showToast("Import Failed", message, "error");
    } finally {
      setIsCloning(false);
    }
  };

  const handleCopyText = async (
    value: string,
    kind: "store" | "clone",
    toastTitle: string,
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      if (kind === "store") {
        setCopiedStoreUrl(true);
        window.setTimeout(() => setCopiedStoreUrl(false), 2500);
      } else {
        setCopiedCloneUrl(true);
        window.setTimeout(() => setCopiedCloneUrl(false), 2500);
      }
      showToast(toastTitle, value, "success");
    } catch {
      showToast("Copy Failed", "Please copy the link manually.", "error");
    }
  };

  const cloneShareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/wholesale/${encodeURIComponent(wholesaler.slug)}`
      : `/wholesale/${encodeURIComponent(wholesaler.slug)}`;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 pt-4 sm:pt-7 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-12 space-y-5 sm:space-y-6 min-w-0">
      {/* ─── 1. SUPPLIER HEADER CARD ─── */}
      <section className="dash-card !shadow-none overflow-hidden min-w-0">
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4 sm:gap-6 min-w-0">
          <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-1.5 overflow-hidden shrink-0 flex items-center justify-center">
              {wholesaler.logo ? (
                <img
                  src={wholesaler.logo}
                  alt={wholesaler.storeName}
                  className="w-full h-full object-contain rounded-full"
                />
              ) : (
                <StoreIcon
                  className="w-6 h-6 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="text-[20px] sm:text-[24px] font-semibold tracking-[-0.035em] leading-[1.15] text-[var(--dash-ink)] truncate">
                  {wholesaler.storeName}
                </h1>
                {wholesaler.isVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[11px] font-medium text-[var(--dash-success)] shrink-0">
                    <BadgeCheckIcon
                      className="w-3.5 h-3.5"
                      aria-hidden="true"
                    />
                    <span>Verified</span>
                  </span>
                )}
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[11px] font-medium text-[var(--dash-ink-tertiary)] shrink-0">
                  Wholesale
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12.5px] sm:text-[13px] text-[var(--dash-ink-tertiary)]">
                {wholesaler.location && (
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <MapPinIcon
                      className="w-3.5 h-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{wholesaler.location}</span>
                  </span>
                )}
                {wholesaler.location && wholesaler.nicheName && (
                  <span aria-hidden="true">·</span>
                )}
                {wholesaler.nicheName && (
                  <span className="truncate">{wholesaler.nicheName}</span>
                )}
                {(wholesaler.location || wholesaler.nicheName) && (
                  <span aria-hidden="true" className="sm:hidden">
                    ·
                  </span>
                )}
                <span className="sm:hidden tabular-nums font-medium text-[var(--dash-ink-secondary)]">
                  {wholesaler.eligibleProductCount}{" "}
                  {wholesaler.eligibleProductCount === 1
                    ? "product"
                    : "products"}
                </span>
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-4 shrink-0 pl-5 border-l border-[var(--dash-border)]">
            <div className="text-right tabular-nums">
              <p className="text-[22px] font-semibold tracking-[-0.03em] leading-none text-[var(--dash-ink)]">
                {wholesaler.eligibleProductCount}
              </p>
              <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] mt-1">
                Wholesale{" "}
                {wholesaler.eligibleProductCount === 1 ? "product" : "products"}
              </p>
            </div>
          </div>
        </div>

        {wholesaler.wholesaleNote && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/50 text-[13px] leading-[1.5] text-[var(--dash-ink-secondary)]">
            <span className="font-medium text-[var(--dash-ink)] mr-1.5">
              Supplier note:
            </span>
            <span>{wholesaler.wholesaleNote}</span>
          </div>
        )}

        {viewer.authState === "has_store" && viewer.isSelfClone && (
          <div className="border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/70 px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[13px] font-medium text-[var(--dash-ink)]">
                  Previewing your own wholesale link
                </p>
                <p className="text-[12.5px] text-[var(--dash-ink-tertiary)]">
                  Share with resellers so they can import your catalog.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopyText(cloneShareUrl, "clone", "Wholesale Link Copied")
              }
              className="dash-btn-secondary w-full sm:w-auto h-9 px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {copiedCloneUrl ? (
                <CheckIcon
                  className="w-3.5 h-3.5 text-[var(--dash-success)]"
                  aria-hidden="true"
                />
              ) : (
                <CopyIcon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedCloneUrl ? "Copied" : "Copy Wholesale Link"}</span>
            </button>
          </div>
        )}

        {viewer.authState === "has_store" && viewer.isSuspended && (
          <div
            role="alert"
            className="border-t border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] px-5 sm:px-6 py-3.5 flex items-start gap-2 text-[13px] font-medium text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              Your store is currently suspended and cannot import wholesale
              catalogs.
            </span>
          </div>
        )}

        {isLinkBlocked && (
          <div
            role="alert"
            className="border-t border-[var(--dash-danger-border)] bg-[var(--dash-danger-soft)] px-5 sm:px-6 py-3.5 flex items-start gap-2 text-[13px] font-medium text-[var(--dash-danger)]"
          >
            <AlertCircleIcon
              className="w-4 h-4 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              {viewer.existingLinkStatus === "REVOKED"
                ? "Your reseller access to this supplier has been revoked."
                : "Your reseller access to this supplier is currently paused by the wholesaler."}
            </span>
          </div>
        )}

        {viewer.authState === "admin" && (
          <div className="border-t border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] px-5 sm:px-6 py-3.5 text-[13px] text-[var(--dash-ink-secondary)]">
            Signed in with an admin account. Sign in with a seller account to
            import products into a storefront.
          </div>
        )}
      </section>

      {/* ─── 2. PRIVATE INVITE CODE GATE ─── */}
      {wholesaler.requiresInviteCode && !isUnlocked ? (
        <section className="dash-card !shadow-none max-w-[480px] mx-auto p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[var(--dash-brand-soft)] border border-[var(--dash-brand-border)] flex items-center justify-center text-[var(--dash-brand)] shrink-0">
              <LockIcon
                className="w-5 h-5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
            <div className="space-y-1 min-w-0">
              <h2 className="dash-section-title">Invite code required</h2>
              <p className="dash-body-sm">
                {wholesaler.storeName} keeps wholesale prices private. Enter the
                supplier&apos;s invite code to view and import this catalog.
              </p>
            </div>
          </div>

          <form onSubmit={handleUnlockCatalog} className="space-y-4">
            <FloatingLabelInput
              id="wholesale-invite-code"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              disabled={isUnlocking}
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                if (codeError) setCodeError(null);
              }}
              placeholder="Wholesale invite code"
              error={codeError ?? undefined}
              className="text-base sm:text-sm font-medium"
            />

            <button
              type="submit"
              disabled={isUnlocking}
              className="dash-btn-primary !shadow-none w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2 disabled:opacity-65"
            >
              {isUnlocking ? (
                <>
                  <Loader2Icon
                    className="w-4 h-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Verifying code...</span>
                </>
              ) : (
                <>
                  <span>Unlock catalog</span>
                  <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </section>
      ) : products.length === 0 ? (
        /* ─── 3. EMPTY CATALOG STATE ─── */
        <section className="dash-card !shadow-none max-w-[480px] mx-auto p-6 sm:p-8 text-center space-y-2.5">
          <div className="w-11 h-11 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] mx-auto flex items-center justify-center text-[var(--dash-ink-tertiary)]">
            <PackageIcon
              className="w-5 h-5"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <h2 className="dash-section-title">
            No wholesale products ready yet
          </h2>
          <p className="dash-body-sm max-w-[360px] mx-auto">
            {wholesaler.storeName} has wholesale mode enabled, but hasn&apos;t
            marked any products for reseller import yet.
          </p>
        </section>
      ) : (
        /* ─── 4. ASYMMETRIC 2-COLUMN WORKBENCH ─── */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start min-w-0">
          {/* Control Panel (Top on mobile, Sticky Right Sidebar on desktop) */}
          <aside className="order-1 lg:order-2 lg:col-span-5 xl:col-span-4 lg:sticky lg:top-6 min-w-0">
            {cloneResult && viewer.authState === "has_store" ? (
              /* A. Import Result Confirmation Card */
              <section className="dash-card !shadow-none overflow-hidden">
                <div className="p-5 sm:p-6 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] text-[var(--dash-success)] flex items-center justify-center shrink-0">
                    <CheckCircle2Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h2 className="dash-section-title">
                      {cloneResult.clonedCount > 0
                        ? `${cloneResult.clonedCount} product${cloneResult.clonedCount === 1 ? "" : "s"} imported to ${viewer.storeName}`
                        : "Catalog already synced to your store"}
                    </h2>
                    <p className="dash-body-sm">
                      {cloneResult.clonedCount > 0
                        ? "Your markup prices and product photos are live in your storefront."
                        : "All selected items were already present in your store."}
                    </p>
                  </div>
                </div>

                {/* 3-Cell Hairline-Divided Stat Strip */}
                <div className="grid grid-cols-3 divide-x divide-[var(--dash-border)] border-t border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60">
                  <div className="p-3.5 text-center">
                    <p className="text-[18px] font-semibold text-[var(--dash-ink)] tabular-nums">
                      {cloneResult.clonedCount}
                    </p>
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                      Imported
                    </p>
                  </div>
                  <div className="p-3.5 text-center">
                    <p className="text-[18px] font-semibold text-[var(--dash-ink)] tabular-nums">
                      {cloneResult.skippedExistingCount}
                    </p>
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                      In store
                    </p>
                  </div>
                  <div className="p-3.5 text-center">
                    <p className="text-[18px] font-semibold text-[var(--dash-ink)] tabular-nums">
                      {cloneResult.skippedPlanLimitCount > 0
                        ? cloneResult.skippedPlanLimitCount
                        : cloneResult.createdCategoryCount}
                    </p>
                    <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                      {cloneResult.skippedPlanLimitCount > 0
                        ? "Skipped (cap)"
                        : "Categories"}
                    </p>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  {(cloneResult.access.planTier === "FREE" ||
                    cloneResult.limitReached ||
                    cloneResult.skippedPlanLimitCount > 0) && (
                    <div className="rounded-[10px] bg-[var(--dash-warning-soft)] p-3.5 space-y-2.5">
                      <div className="flex items-start gap-2.5">
                        <CrownIcon
                          className="w-4 h-4 text-[var(--dash-warning)] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="space-y-0.5 min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--dash-ink)]">
                            {cloneResult.limitReached ||
                            cloneResult.skippedPlanLimitCount > 0
                              ? "Free plan 5-product import limit reached"
                              : "Free plan snapshot active"}
                          </p>
                          <p className="text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                            {cloneResult.access.currentClonedCount} of{" "}
                            {cloneResult.access.maxClonedProducts ?? 5} Free
                            slots used. Upgrade to Grow or Pro for unlimited
                            wholesale imports and automatic live stock sync.
                          </p>
                        </div>
                      </div>
                      <Link
                        href={cloneResult.access.upgradeUrl}
                        className="dash-btn-secondary h-9 px-3.5 text-[12px] inline-flex items-center justify-center gap-1.5"
                      >
                        <span>Upgrade to Grow or Pro</span>
                        <ArrowRightIcon
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <a
                      href={viewer.liveStoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dash-btn-primary !shadow-none w-full min-h-[44px] px-4 inline-flex items-center justify-center gap-2"
                    >
                      <span>View live store</span>
                      <ExternalLinkIcon
                        className="w-4 h-4"
                        aria-hidden="true"
                      />
                    </a>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          viewer.liveStoreUrl,
                          "store",
                          "Store Link Copied",
                        )
                      }
                      className="dash-btn-secondary w-full min-h-[42px] px-4 inline-flex items-center justify-center gap-2"
                    >
                      {copiedStoreUrl ? (
                        <CheckIcon
                          className="w-4 h-4 text-[var(--dash-success)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <LinkIcon className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {copiedStoreUrl
                          ? "Store link copied"
                          : "Copy store link"}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--dash-border)] text-[12.5px]">
                    <Link
                      href="/dashboard/product"
                      className="font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                    >
                      Manage in dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={() => setCloneResult(null)}
                      className="font-medium text-[var(--dash-brand)] hover:text-[var(--dash-brand-hover)] cursor-pointer"
                    >
                      Adjust &amp; import again
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              /* B. Import & Pricing Rules Panel */
              <section className="dash-card !shadow-none overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2">
                  <h2 className="dash-section-title">Import &amp; Pricing</h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[11.5px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
                    {mode === "all" ? products.length : selectedIds.length}{" "}
                    selected
                  </span>
                </div>

                {/* Integrated Plan / Quota Strip */}
                {viewer.authState === "has_store" ? (
                  isFreeViewer ? (
                    <div className="px-5 sm:px-6 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-warning-soft)]/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CrownIcon
                          className="w-3.5 h-3.5 text-[var(--dash-warning)] shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums">
                          Free · {viewer.access.currentClonedCount}/
                          {viewer.access.maxClonedProducts} imports used ·{" "}
                          <span className="text-[var(--dash-ink)] font-semibold">
                            {remainingSlots} left
                          </span>
                        </p>
                      </div>
                      <Link
                        href={viewer.access.upgradeUrl}
                        className="text-[12px] font-semibold text-[var(--dash-brand)] hover:underline shrink-0"
                      >
                        Upgrade
                      </Link>
                    </div>
                  ) : (
                    <div className="px-5 sm:px-6 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-success-soft)]/80 flex items-center gap-2">
                      <RefreshCwIcon
                        className="w-3.5 h-3.5 text-[var(--dash-success)] shrink-0"
                        aria-hidden="true"
                      />
                      <p className="text-[12px] font-medium text-[var(--dash-success)]">
                        {viewer.access.planTier} plan · Unlimited imports &amp;
                        live stock sync
                      </p>
                    </div>
                  )
                ) : (
                  <div className="px-5 sm:px-6 py-3 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]">
                    <p className="text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                      Free stores include up to{" "}
                      <span className="font-semibold text-[var(--dash-ink)]">
                        5 imported products
                      </span>
                      . Grow &amp; Pro unlock unlimited + live stock sync.
                    </p>
                  </div>
                )}

                <div className="p-5 sm:p-6 space-y-5">
                  {/* Product Selection Mode */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                        Products to import
                      </span>
                      <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums">
                        {mode === "all"
                          ? `${products.length} eligible`
                          : `${selectedIds.length} of ${products.length} picked`}
                      </span>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Product selection mode"
                      className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[var(--dash-surface-inset)] border-0"
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={mode === "all"}
                        onClick={() => {
                          setMode("all");
                          setCloneError(null);
                        }}
                        className={`min-h-[40px] sm:min-h-[36px] px-2.5 rounded-full text-[12.5px] font-medium tabular-nums transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                          mode === "all"
                            ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                            : "bg-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        Import All ({products.length})
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={mode === "pick"}
                        onClick={() => {
                          setMode("pick");
                          setCloneError(null);
                        }}
                        className={`min-h-[40px] sm:min-h-[36px] px-2.5 rounded-full text-[12.5px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.96] cursor-pointer truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] ${
                          mode === "pick"
                            ? "bg-[var(--dash-surface)] text-[var(--dash-ink)]"
                            : "bg-transparent text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        Pick Items
                      </button>
                    </div>

                    {mode === "pick" && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
                          Tap products to include or exclude.
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleSelectAll}
                            className="dash-btn-secondary h-8 px-3 text-[12px]"
                          >
                            Select all
                          </button>
                          <button
                            type="button"
                            onClick={handleClearSelection}
                            className="h-8 px-3 rounded-full text-[12px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    )}

                    {isFreeViewer &&
                      remainingSlots !== null &&
                      newTargetsCount > remainingSlots && (
                        <div className="rounded-[10px] bg-[var(--dash-warning-soft)] px-3.5 py-2.5 text-[12px] text-[var(--dash-ink-secondary)] tabular-nums">
                          {remainingSlots === 0
                            ? "You have used all 5 Free import slots. Upgrade to Grow or Pro to import more items."
                            : `Your Free plan has ${remainingSlots} slot${remainingSlots === 1 ? "" : "s"} left — the first ${remainingSlots} new item${remainingSlots === 1 ? "" : "s"} will be imported unless you pick specific ones or upgrade.`}
                        </div>
                      )}
                  </div>

                  {/* Markup Calculator + Live 2-Item Preview */}
                  <WholesaleMarkupCalculator
                    markupType={markupType}
                    markupValue={markupValue}
                    roundTo={roundTo}
                    onMarkupTypeChange={setMarkupType}
                    onMarkupValueChange={setMarkupValue}
                    onRoundToChange={setRoundTo}
                    sampleProducts={sampleProducts}
                    disabled={isCloning}
                  />

                  {/* GROW / PRO Auto-Sync Price Option */}
                  {viewer.authState === "has_store" &&
                    viewer.access.canAutoSync && (
                      <label className="min-h-[44px] flex items-center justify-between gap-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-3.5 py-2.5 cursor-pointer">
                        <span className="text-[12.5px] font-medium text-[var(--dash-ink)]">
                          Auto-recalculate retail prices when supplier updates
                          cost
                        </span>
                        <input
                          type="checkbox"
                          checked={autoSyncPrice}
                          onChange={(e) => setAutoSyncPrice(e.target.checked)}
                          className="w-4 h-4 rounded-[4px] border border-[var(--dash-border-strong)] accent-[var(--dash-brand)] shrink-0 cursor-pointer"
                        />
                      </label>
                    )}

                  {/* Import Error Banner */}
                  {cloneError && (
                    <div
                      role="alert"
                      className="rounded-[10px] bg-[var(--dash-danger-soft)] border border-[var(--dash-danger-border)] p-3.5 space-y-2"
                    >
                      <div className="flex items-start gap-2 text-[12.5px] font-medium text-[var(--dash-danger)]">
                        <AlertCircleIcon
                          className="w-4 h-4 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{cloneError.message}</span>
                      </div>
                      {cloneError.requiresUpgrade && (
                        <Link
                          href={
                            cloneError.upgradeUrl || "/dashboard/subscription"
                          }
                          className="dash-btn-secondary h-9 px-3.5 text-[12px] inline-flex items-center gap-1.5"
                        >
                          <span>Upgrade Plan</span>
                          <ArrowRightIcon
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      )}
                    </div>
                  )}

                  {/* Primary Auth Handoff or One-Tap Import CTA */}
                  {viewer.authState === "signed_out" ? (
                    <div className="space-y-2.5 pt-1">
                      <Link
                        href={`/signup?callbackUrl=${encodeURIComponent(currentCloneUrl)}`}
                        className="dash-btn-primary !shadow-none w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2"
                      >
                        <span>Create Free Store &amp; Import</span>
                        <ArrowRightIcon
                          className="w-4 h-4"
                          aria-hidden="true"
                        />
                      </Link>
                      <Link
                        href={`/signin?callbackUrl=${encodeURIComponent(currentCloneUrl)}`}
                        className="dash-btn-secondary w-full min-h-[42px] px-4 inline-flex items-center justify-center text-center"
                      >
                        Already have a store? Sign in to import
                      </Link>
                    </div>
                  ) : viewer.authState === "no_store" ? (
                    <Link
                      href={`/onboarding?callbackUrl=${encodeURIComponent(currentCloneUrl)}`}
                      className="dash-btn-primary !shadow-none w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2"
                    >
                      <span>Set Up Your Store &amp; Import</span>
                      <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  ) : canResellerClone ? (
                    isFreeViewer &&
                    remainingSlots === 0 &&
                    newTargetsCount > 0 ? (
                      <Link
                        href={viewer.access.upgradeUrl}
                        className="dash-btn-primary !shadow-none w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2"
                      >
                        <CrownIcon className="w-4 h-4" aria-hidden="true" />
                        <span>Upgrade to Import More Products</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          isCloning ||
                          !markupCheck.valid ||
                          (mode === "pick" && selectedIds.length === 0)
                        }
                        onClick={handleCloneNow}
                        className="dash-btn-primary !shadow-none w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2 disabled:opacity-55 disabled:cursor-not-allowed"
                      >
                        {isCloning ? (
                          <>
                            <Loader2Icon
                              className="w-4 h-4 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Importing products...</span>
                          </>
                        ) : (
                          <>
                            <span className="tabular-nums truncate">
                              {newTargetsCount > 0
                                ? `Import ${newTargetsCount} Product${newTargetsCount === 1 ? "" : "s"} to ${viewer.storeName}`
                                : existingTargetsCount > 0
                                  ? "All Selected Products Already in Store"
                                  : "Select Products to Import"}
                            </span>
                            <ArrowRightIcon
                              className="w-4 h-4 shrink-0"
                              aria-hidden="true"
                            />
                          </>
                        )}
                      </button>
                    )
                  ) : null}
                </div>
              </section>
            )}
          </aside>

          {/* Catalog Grid Column */}
          <section className="order-2 lg:order-1 lg:col-span-7 xl:col-span-8 space-y-4 min-w-0">
            {/* Catalog Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="dash-section-title truncate">
                  Wholesale Catalog
                </h2>
                <span className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums shrink-0">
                  {mode === "pick"
                    ? `${selectedIds.length} picked`
                    : `${filteredProducts.length} ${filteredProducts.length === 1 ? "item" : "items"}`}
                </span>
              </div>

              <div className="relative w-full sm:w-64 shrink-0">
                <FloatingLabelInput
                  id="wholesale-catalog-search"
                  type="search"
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="Search catalog"
                  aria-label="Search wholesale catalog"
                  icon={<SearchIcon className="w-4 h-4" aria-hidden="true" />}
                  className={`text-base sm:text-sm ${catalogQuery ? "pr-9" : ""}`}
                />
                {catalogQuery && (
                  <button
                    type="button"
                    onClick={() => setCatalogQuery("")}
                    aria-label="Clear catalog search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] transition-colors duration-150"
                  >
                    <XIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="dash-card !shadow-none p-6 sm:p-8 text-center space-y-3">
                <p className="text-[14px] font-medium text-[var(--dash-ink)]">
                  No products matched &ldquo;{catalogQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setCatalogQuery("")}
                  className="dash-btn-secondary h-9 px-4"
                >
                  Reset search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
                {filteredProducts.map((item) => {
                  const isSelected =
                    mode === "all" || selectedIdSet.has(item.id);
                  let computedRetail: number | null = null;
                  let computedProfit: number | null = null;

                  if (markupCheck.valid) {
                    try {
                      computedRetail = computeResellerPrice(
                        item.wholesalePrice,
                        markupCheck.markupType,
                        markupCheck.markupValue,
                        markupCheck.roundTo,
                      );
                      computedProfit = computedRetail - item.wholesalePrice;
                    } catch {
                      computedRetail = null;
                      computedProfit = null;
                    }
                  }

                  const cardBody = (
                    <>
                      <div className="relative aspect-square w-full rounded-[10px] bg-[var(--dash-surface-subtle)] overflow-hidden flex items-center justify-center">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <PackageIcon
                            className="w-7 h-7 text-[var(--dash-ink-tertiary)]"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        )}

                        {mode === "pick" && (
                          <span
                            aria-hidden="true"
                            className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-full flex items-center justify-center transition-colors duration-150 ${
                              isSelected
                                ? "bg-[var(--dash-brand)] text-white"
                                : "bg-white/90 border border-[var(--dash-border-strong)] text-transparent"
                            }`}
                          >
                            <CheckIcon className="w-3.5 h-3.5" />
                          </span>
                        )}

                        {item.alreadyCloned ? (
                          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[var(--dash-surface)]/95 border border-[var(--dash-success-border)] text-[10px] font-medium text-[var(--dash-success)]">
                            In store
                          </span>
                        ) : !item.availability ? (
                          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[var(--dash-surface)]/95 border border-[var(--dash-danger-border)] text-[10px] font-medium text-[var(--dash-danger)]">
                            Out of stock
                          </span>
                        ) : null}
                      </div>

                      <div className="px-1 pt-2.5 pb-1 space-y-2 min-w-0 text-left w-full">
                        <p className="text-[12.5px] sm:text-[13px] font-medium tracking-[-0.014em] leading-[1.35] text-[var(--dash-ink)] line-clamp-2 min-h-[35px]">
                          {item.name}
                        </p>

                        <div className="flex items-baseline justify-between gap-1.5 min-w-0">
                          <span className="text-[11px] text-[var(--dash-ink-tertiary)] truncate">
                            Wholesale
                          </span>
                          <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)] tabular-nums shrink-0">
                            {formatNgn(item.wholesalePrice)}
                          </span>
                        </div>

                        {computedRetail !== null && computedProfit !== null && (
                          <div className="flex items-baseline justify-between gap-1.5 min-w-0 pt-1.5 border-t border-[var(--dash-border)]">
                            <span className="text-[11px] font-medium text-[var(--dash-success)] tabular-nums truncate">
                              +{formatNgn(computedProfit)}
                            </span>
                            <span className="text-[13px] font-semibold text-[var(--dash-ink)] tabular-nums shrink-0">
                              {formatNgn(computedRetail)}
                            </span>
                          </div>
                        )}
                      </div>
                    </>
                  );

                  if (mode === "pick") {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => handleToggleProduct(item.id)}
                        className={`min-w-0 rounded-[16px] p-2.5 border-0 shadow-none outline-none focus:outline-none ring-0 focus:ring-0 focus-visible:ring-0 cursor-pointer flex flex-col transition-[background-color,transform] duration-150 active:scale-[0.98] ${
                          isSelected
                            ? "bg-[#fcf5f2]"
                            : "bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)]"
                        }`}
                      >
                        {cardBody}
                      </button>
                    );
                  }

                  return (
                    <article
                      key={item.id}
                      className="min-w-0 rounded-[16px] bg-[var(--dash-surface)] p-2.5 border-0 shadow-none flex flex-col"
                    >
                      {cardBody}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
