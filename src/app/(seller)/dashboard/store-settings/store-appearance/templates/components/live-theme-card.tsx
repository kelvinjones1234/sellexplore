"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  LayoutTemplateIcon,
  LockIcon,
  PaletteIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "@/src/components/icons";
import type { StoreThemeSummaryDTO } from "@/src/actions/theme-library.actions";
import type { StoreDraftQuota } from "@/src/lib/template-access-shared";
import { getStoreUrl } from "@/src/lib/site";
import ThemeActionMenu, { type ThemeActionMenuItem } from "./theme-action-menu";

interface LiveThemeCardProps {
  theme: StoreThemeSummaryDTO;
  draftQuota: StoreDraftQuota;
  hasProAccess: boolean;
  showExpiredProBanner: boolean;
  storeSlug: string;
  isDuplicating: boolean;
  isBusy: boolean;
  onDuplicate: (theme: StoreThemeSummaryDTO) => void;
  onRename: (theme: StoreThemeSummaryDTO) => void;
  onOpenVersions: (theme: StoreThemeSummaryDTO) => void;
  formatDate: (iso: string | null) => string;
}

export default function LiveThemeCard({
  theme,
  draftQuota,
  hasProAccess,
  showExpiredProBanner,
  storeSlug,
  isDuplicating,
  isBusy,
  onDuplicate,
  onRename,
  onOpenVersions,
  formatDate,
}: LiveThemeCardProps) {
  const [imgError, setImgError] = useState(false);

  const editorHref = `/dashboard/themes/${encodeURIComponent(theme.id)}`;
  const publishedDate = formatDate(theme.publishedAt);
  const metaParts = [
    theme.templateName,
    publishedDate ? `Published ${publishedDate}` : null,
    `${theme.pagesCount} ${theme.pagesCount === 1 ? "page" : "pages"}`,
  ].filter(Boolean);

  const duplicateBlockedDescription =
    draftQuota.effectivePlan === "FREE"
      ? "Available exclusively on Grow & Pro plans"
      : draftQuota.effectivePlan === "GROW"
        ? "Draft limit reached — upgrade to Pro"
        : "Draft limit reached — delete a draft first";

  const menuItems: ThemeActionMenuItem[] = [
    {
      id: "duplicate",
      label: "Duplicate as draft",
      description: draftQuota.canCreateDraft
        ? "Make an editable copy in Saved Drafts"
        : duplicateBlockedDescription,
      icon: draftQuota.canCreateDraft ? <CopyIcon /> : <LockIcon />,
      onClick: () => onDuplicate(theme),
      disabled: isBusy || !draftQuota.canCreateDraft,
      loading: isDuplicating,
    },
    {
      id: "rename",
      label: "Rename theme",
      icon: <EditIcon />,
      onClick: () => onRename(theme),
      disabled: isBusy,
    },
    {
      id: "versions",
      label: `Version history (${theme.versionsCount})`,
      description: "Restore a previous published checkpoint",
      icon: <RefreshCwIcon />,
      onClick: () => onOpenVersions(theme),
      disabled: isBusy,
    },
  ];

  return (
    <section
      aria-label="Current live theme"
      className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px] p-3.5 sm:p-5"
    >
      <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 sm:gap-5 items-center">
        {/* Preview Thumbnail */}
        <Link
          href={editorHref}
          aria-label={`Customize ${theme.name}`}
          className="group relative aspect-[16/10] w-full rounded-[12px] overflow-hidden bg-[var(--dash-surface-subtle)] outline outline-1 outline-black/10 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2"
        >
          {theme.thumbnail && !imgError ? (
            <img
              src={theme.thumbnail}
              alt={`${theme.name} live theme preview`}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] motion-reduce:transform-none"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--dash-ink-muted)]">
              <LayoutTemplateIcon className="w-6 h-6" strokeWidth={1.5} />
              <span className="text-[11.5px] font-medium">Preview unavailable</span>
            </div>
          )}

          {/* Single Status Overlay Chip */}
          <span
            className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold leading-none shadow-sm ${
              showExpiredProBanner
                ? "bg-[var(--dash-ink)] text-white"
                : "bg-white/95 text-[var(--dash-ink)]"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                showExpiredProBanner
                  ? "bg-[var(--dash-warning)]"
                  : "bg-[var(--dash-success)]"
              }`}
            />
            <span>{showExpiredProBanner ? "Paused" : "Live"}</span>
          </span>
        </Link>

        {/* Details & Actions */}
        <div className="min-w-0 flex flex-col gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-[12px] font-medium ${
                  showExpiredProBanner
                    ? "text-[var(--dash-warning)]"
                    : "text-[var(--dash-success)]"
                }`}
              >
                {showExpiredProBanner
                  ? "Paused — Default Template showing"
                  : "Live on your store"}
              </span>
              {theme.isPro && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-ink)] text-white text-[10.5px] font-semibold tracking-[0.02em] leading-tight">
                  {!hasProAccess && <LockIcon className="w-2.5 h-2.5" />}
                  <span>Pro</span>
                </span>
              )}
            </div>

            <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-[-0.025em] text-[var(--dash-ink)] truncate">
              {theme.name}
            </h2>

            <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
              {metaParts.join(" · ")}
            </p>

            <p className="text-[12px] text-[var(--dash-ink-tertiary)] pt-0.5 flex items-center gap-1.5">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-[var(--dash-success)] shrink-0" />
              <span>
                Your products, logo, and brand colors stay intact if you switch
                themes.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <Link
              href={editorHref}
              className="dash-btn-primary shadow-none w-full sm:w-auto h-11 sm:h-9 px-4 sm:px-5 inline-flex items-center justify-center gap-1.5 text-[13.5px] sm:text-[13px] whitespace-nowrap"
            >
              <PaletteIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span>Customize</span>
            </Link>

            {storeSlug && (
              <Link
                href={getStoreUrl(storeSlug)}
                target="_blank"
                rel="noopener noreferrer"
                className="dash-btn-secondary flex-1 sm:flex-none h-11 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] whitespace-nowrap"
              >
                <ExternalLinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                <span>View store</span>
              </Link>
            )}

            <ThemeActionMenu
              title={theme.name}
              ariaLabel={`More actions for ${theme.name}`}
              items={menuItems}
              disabled={isBusy}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
