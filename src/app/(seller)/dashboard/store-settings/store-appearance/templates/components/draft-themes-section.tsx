"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CopyIcon,
  EditIcon,
  EyeIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  LockIcon,
  PaletteIcon,
  Trash2Icon,
} from "@/src/components/icons";
import type { StoreThemeSummaryDTO } from "@/src/actions/theme-library.actions";
import ThemeActionMenu, { type ThemeActionMenuItem } from "./theme-action-menu";

interface DraftThemesSectionProps {
  draftThemes: StoreThemeSummaryDTO[];
  maxDrafts?: number;
  hasProAccess: boolean;
  storeSlug: string;
  busyActionId: string | null;
  onPublish: (theme: StoreThemeSummaryDTO) => void;
  onDuplicate: (theme: StoreThemeSummaryDTO) => void;
  onRename: (theme: StoreThemeSummaryDTO) => void;
  onDelete: (theme: StoreThemeSummaryDTO) => void;
  onDuplicateLive?: () => void;
  isDuplicatingLive?: boolean;
  formatDate: (iso: string | null) => string;
}

export default function DraftThemesSection({
  draftThemes,
  maxDrafts = 10,
  hasProAccess,
  storeSlug,
  busyActionId,
  onPublish,
  onDuplicate,
  onRename,
  onDelete,
  onDuplicateLive,
  isDuplicatingLive = false,
  formatDate,
}: DraftThemesSectionProps) {
  return (
    <section
      aria-label="Saved draft themes"
      className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px]"
    >
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--dash-border)] flex items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="dash-section-title">Saved Drafts</h2>
          <p className="dash-body-sm mt-0.5">
            Private copies only you can see. Edit and preview them with your
            real products before publishing.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[var(--dash-surface-inset)] text-[var(--dash-ink-secondary)] text-[11.5px] font-medium tabular-nums shrink-0">
          {draftThemes.length} / {maxDrafts}
        </span>
      </div>

      {draftThemes.length === 0 ? (
        <div className="p-4 sm:px-5 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] inline-flex items-center justify-center shrink-0">
              <LayoutTemplateIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-medium text-[var(--dash-ink)]">
                No drafts yet
              </p>
              <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] mt-0.5 leading-relaxed">
                Pick any template below to test a new layout safely, or
                duplicate your live theme to edit a copy first.
              </p>
            </div>
          </div>

          {onDuplicateLive && (
            <button
              type="button"
              disabled={Boolean(busyActionId)}
              onClick={onDuplicateLive}
              className="dash-btn-secondary h-10 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] shrink-0 whitespace-nowrap disabled:opacity-50"
            >
              {isDuplicatingLive ? (
                <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CopyIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
              )}
              <span>Duplicate live theme</span>
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-[var(--dash-border)]">
          {draftThemes.map((draft) => (
            <DraftThemeRow
              key={draft.id}
              draft={draft}
              hasProAccess={hasProAccess}
              storeSlug={storeSlug}
              busyActionId={busyActionId}
              onPublish={onPublish}
              onDuplicate={onDuplicate}
              onRename={onRename}
              onDelete={onDelete}
              formatDate={formatDate}
            />
          ))}
        </div>
      )}
    </section>
  );
}

interface DraftThemeRowProps {
  draft: StoreThemeSummaryDTO;
  hasProAccess: boolean;
  storeSlug: string;
  busyActionId: string | null;
  onPublish: (theme: StoreThemeSummaryDTO) => void;
  onDuplicate: (theme: StoreThemeSummaryDTO) => void;
  onRename: (theme: StoreThemeSummaryDTO) => void;
  onDelete: (theme: StoreThemeSummaryDTO) => void;
  formatDate: (iso: string | null) => string;
}

function DraftThemeRow({
  draft,
  hasProAccess,
  storeSlug,
  busyActionId,
  onPublish,
  onDuplicate,
  onRename,
  onDelete,
  formatDate,
}: DraftThemeRowProps) {
  const [imgError, setImgError] = useState(false);

  const isPublishing = busyActionId === `pub:${draft.id}`;
  const isDuplicating = busyActionId === `dup:${draft.id}`;
  const isAnyBusy = Boolean(busyActionId);
  const publishLocked = Boolean(draft.isPro && !hasProAccess);
  const editorHref = `/dashboard/themes/${encodeURIComponent(draft.id)}`;
  const previewHref = storeSlug
    ? `/${encodeURIComponent(storeSlug)}?previewThemeId=${encodeURIComponent(draft.id)}`
    : null;

  const updatedDate = formatDate(draft.updatedAt);
  const metaParts = [
    `Based on ${draft.templateName}`,
    updatedDate ? `Updated ${updatedDate}` : null,
    `${draft.pagesCount} ${draft.pagesCount === 1 ? "page" : "pages"}`,
  ].filter(Boolean);

  const menuItems: ThemeActionMenuItem[] = [
    ...(previewHref
      ? [
          {
            id: "preview",
            label: "Preview draft",
            description: "View privately with your live products",
            icon: <EyeIcon />,
            href: previewHref,
            external: true,
          },
        ]
      : []),
    {
      id: "duplicate",
      label: "Duplicate",
      icon: <CopyIcon />,
      onClick: () => onDuplicate(draft),
      disabled: isAnyBusy,
      loading: isDuplicating,
    },
    {
      id: "rename",
      label: "Rename",
      icon: <EditIcon />,
      onClick: () => onRename(draft),
      disabled: isAnyBusy,
    },
    {
      id: "delete",
      label: "Delete draft",
      description: "Remove this copy permanently",
      icon: <Trash2Icon />,
      onClick: () => onDelete(draft),
      disabled: isAnyBusy,
      variant: "danger",
    },
  ];

  return (
    <div className="p-3.5 sm:px-5 sm:py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
      {/* Left Preview + Info */}
      <div className="flex items-center gap-3.5 min-w-0">
        <Link
          href={editorHref}
          aria-label={`Customize ${draft.name}`}
          className="w-20 sm:w-24 aspect-[16/10] rounded-[10px] overflow-hidden bg-[var(--dash-surface-subtle)] outline outline-1 outline-black/10 shrink-0 block"
        >
          {draft.thumbnail && !imgError ? (
            <img
              src={draft.thumbnail}
              alt={`${draft.name} draft preview`}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[var(--dash-ink-muted)]">
              <LayoutTemplateIcon className="w-4 h-4" />
            </div>
          )}
        </Link>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)] truncate max-w-[220px] sm:max-w-[300px]">
              {draft.name}
            </span>
            {draft.isPro && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--dash-ink)] text-white text-[10px] font-semibold tracking-[0.02em] leading-tight">
                {publishLocked && <LockIcon className="w-2.5 h-2.5" />}
                <span>Pro</span>
              </span>
            )}
          </div>
          <p className="text-[12px] text-[var(--dash-ink-tertiary)] tabular-nums truncate">
            {metaParts.join(" · ")}
          </p>
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2 md:shrink-0">
        <Link
          href={editorHref}
          className="dash-btn-secondary flex-1 md:flex-none h-10 sm:h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[13px] sm:text-[12.5px] whitespace-nowrap"
        >
          <PaletteIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
          <span>Customize</span>
        </Link>

        {previewHref && (
          <Link
            href={previewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:inline-flex dash-btn-secondary h-9 px-3 items-center justify-center gap-1.5 text-[12.5px] whitespace-nowrap"
          >
            <EyeIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
            <span>Preview</span>
          </Link>
        )}

        <button
          type="button"
          disabled={isAnyBusy}
          onClick={() => onPublish(draft)}
          className={`flex-1 md:flex-none h-10 sm:h-9 px-3.5 rounded-full text-[13px] sm:text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[background-color,opacity,transform] duration-150 cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 ${
            publishLocked
              ? "bg-[var(--dash-ink)] text-white hover:opacity-90"
              : "bg-[var(--dash-brand)] text-white hover:bg-[var(--dash-brand-hover)]"
          }`}
        >
          {isPublishing ? (
            <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
          ) : publishLocked ? (
            <LockIcon className="w-3.5 h-3.5" />
          ) : null}
          <span>
            {isPublishing
              ? "Publishing…"
              : publishLocked
                ? "Upgrade to publish"
                : "Publish"}
          </span>
        </button>

        <ThemeActionMenu
          title={draft.name}
          ariaLabel={`More actions for ${draft.name}`}
          items={menuItems}
          disabled={isAnyBusy}
          triggerClassName="w-10 h-10 sm:w-9 sm:h-9 after:content-[''] after:absolute after:-inset-0.5 sm:after:inset-0"
        />
      </div>
    </div>
  );
}
