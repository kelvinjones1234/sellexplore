"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  ExternalLinkIcon,
  LayoutTemplateIcon,
  Loader2Icon,
  LockIcon,
  RocketIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import PageLoader from "@/src/components/page-loader";
import DashboardPageHeader from "@/src/app/(seller)/components/dashboard-page-header";
import { getActiveTemplatesAction } from "@/src/actions/templates.actions";
import {
  deleteDraftThemeAction,
  duplicateThemeAction,
  installThemeAction,
  listStoreThemesAction,
  listThemeVersionsAction,
  publishThemeAction,
  renameThemeAction,
  rollbackThemeVersionAction,
  type StoreThemeSummaryDTO,
  type StoreThemeVersionDTO,
} from "@/src/actions/theme-library.actions";
import { useToast } from "@/src/context/toast-context";
import { getStoreUrl } from "@/src/lib/site";
import {
  evaluateStoreDraftQuota,
  type StoreDraftQuota,
} from "@/src/lib/template-access-shared";
import { CatalogErrorState } from "@/src/app/(seller)/dashboard/product/components/catalog-primitives";
import LiveThemeCard from "./live-theme-card";
import DraftThemesSection from "./draft-themes-section";
import TemplateCatalogSection, {
  type Template,
} from "./template-catalog-section";
import ThemeSheetModal from "./theme-sheet-modal";

export type { Template };

interface Props {
  initialTemplates: Template[];
  initialError?: string | null;
  activeTemplateKey?: string | null;
  storeHasProAccess?: boolean;
  initialDraftQuota?: StoreDraftQuota | null;
  initialPublishedTheme?: StoreThemeSummaryDTO | null;
  initialPublishedThemeRequiresUpgrade?: boolean;
  initialDraftThemes?: StoreThemeSummaryDTO[];
  storeSlug?: string;
}

type UpgradeModalTarget =
  | {
      mode: "publish-pro";
      name: string;
    }
  | {
      mode: "free-drafts";
      name?: string;
    }
  | {
      mode: "grow-draft-limit";
      name?: string;
    }
  | null;

function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function InstallPreviewRow({ template }: { template: Template }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center gap-3.5 p-3 rounded-[14px] bg-[var(--dash-surface-subtle)]">
      <div className="w-16 aspect-[4/5] rounded-[10px] overflow-hidden bg-[var(--dash-surface-inset)] outline outline-1 outline-black/10 shrink-0">
        {template.thumbnail && !imgError ? (
          <img
            src={template.thumbnail}
            alt={`${template.name} preview`}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--dash-ink-muted)]">
            <LayoutTemplateIcon className="w-5 h-5" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <p className="text-[14.5px] font-semibold text-[var(--dash-ink)] truncate">
            {template.name}
          </p>
          {template.isPro && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--dash-ink)] text-white text-[10px] font-semibold leading-tight shrink-0">
              Pro
            </span>
          )}
        </div>
        <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] truncate">
          {template.category} · {template.isPro ? "Pro template" : "Free template"}
        </p>
      </div>
    </div>
  );
}

export default function TemplateGallery({
  initialTemplates,
  initialError = null,
  activeTemplateKey = null,
  storeHasProAccess = false,
  initialDraftQuota = null,
  initialPublishedTheme = null,
  initialPublishedThemeRequiresUpgrade = false,
  initialDraftThemes = [],
  storeSlug = "",
}: Props) {
  const router = useRouter();
  const { showToast } = useToast();

  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [publishedTheme, setPublishedTheme] =
    useState<StoreThemeSummaryDTO | null>(initialPublishedTheme);
  const [publishedThemeRequiresUpgrade, setPublishedThemeRequiresUpgrade] =
    useState(initialPublishedThemeRequiresUpgrade);
  const [draftThemes, setDraftThemes] =
    useState<StoreThemeSummaryDTO[]>(initialDraftThemes);
  const [hasProAccess, setHasProAccess] = useState(storeHasProAccess);
  const [draftQuota, setDraftQuota] = useState<StoreDraftQuota>(() =>
    initialDraftQuota ??
    evaluateStoreDraftQuota(
      { plan: "FREE", planStatus: "ACTIVE", planExpiresAt: null },
      initialDraftThemes.length,
    ),
  );
  const [resolvedStoreSlug, setResolvedStoreSlug] = useState(storeSlug);

  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);
  const [navigatingId, setNavigatingId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const [renameTarget, setRenameTarget] = useState<StoreThemeSummaryDTO | null>(
    null,
  );
  const [renameValue, setRenameValue] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StoreThemeSummaryDTO | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const [versionsTarget, setVersionsTarget] =
    useState<StoreThemeSummaryDTO | null>(null);
  const [versionsList, setVersionsList] = useState<StoreThemeVersionDTO[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(
    null,
  );

  const [upgradeTarget, setUpgradeTarget] = useState<UpgradeModalTarget>(null);
  const [publishTarget, setPublishTarget] =
    useState<StoreThemeSummaryDTO | null>(null);
  const [installTarget, setInstallTarget] = useState<Template | null>(null);

  const currentLiveSlug =
    publishedTheme?.templateSlug ?? activeTemplateKey ?? null;
  const showExpiredProBanner = Boolean(
    publishedThemeRequiresUpgrade || (publishedTheme?.isPro && !hasProAccess),
  );

  const refreshLibrary = useCallback(async () => {
    const res = await listStoreThemesAction();
    if (res.success) {
      setPublishedTheme(res.data.publishedTheme);
      setPublishedThemeRequiresUpgrade(
        Boolean(res.data.publishedThemeRequiresUpgrade),
      );
      setDraftThemes(res.data.draftThemes);
      setHasProAccess(res.data.hasProAccess);
      setDraftQuota(res.data.draftQuota);
      if (res.data.storeSlug) {
        setResolvedStoreSlug(res.data.storeSlug);
      }
    }
  }, []);

  const isTemplateActive = useCallback(
    (template: Template) =>
      Boolean(
        currentLiveSlug &&
          (template.slug === currentLiveSlug || template.id === currentLiveSlug),
      ),
    [currentLiveSlug],
  );

  const handleRetry = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      const [result] = await Promise.all([
        getActiveTemplatesAction(),
        refreshLibrary(),
      ]);
      if (result.success) {
        setTemplates(result.data);
        setLoadError(null);
      } else {
        setLoadError(result.error || "Failed to load templates.");
      }
    } catch {
      setLoadError("Failed to load templates.");
    } finally {
      setRetrying(false);
    }
  };

  const proceedInstallOrOpenTemplate = async (target: Template) => {
    if (navigatingId || busyActionId) return;
    const targetSlug = target.slug || target.id;

    setNavigatingId(target.id);
    try {
      const res = await installThemeAction(targetSlug);
      if (!res.success) {
        if ("draftQuota" in res && res.draftQuota) {
          setDraftQuota(res.draftQuota);
        }
        const code = "code" in res ? res.code : undefined;
        if (code === "PAID_PLAN_REQUIRED_FOR_DRAFTS") {
          setInstallTarget(null);
          setUpgradeTarget({ mode: "free-drafts", name: target.name });
          void refreshLibrary();
          setNavigatingId(null);
          return;
        }
        if (code === "DRAFT_LIMIT_REACHED") {
          setInstallTarget(null);
          if ("requiresUpgrade" in res && res.requiresUpgrade) {
            setUpgradeTarget({ mode: "grow-draft-limit", name: target.name });
          } else {
            showToast("Draft limit reached", res.message, "error");
          }
          void refreshLibrary();
          setNavigatingId(null);
          return;
        }
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setInstallTarget(null);
          setUpgradeTarget({
            mode: "publish-pro",
            name: target.name,
          });
          setNavigatingId(null);
          return;
        }
        showToast("Could not add theme", res.message, "error");
        setNavigatingId(null);
        return;
      }
      setInstallTarget(null);
      setUpgradeTarget(null);
      showToast(
        "Draft created",
        `"${target.name}" was added to Saved Drafts with your branding and products intact.`,
        "success",
      );
      await refreshLibrary();
      router.push(`/dashboard/themes/${encodeURIComponent(res.data.id)}`);
    } catch {
      showToast("Could not add theme", "Please try again.", "error");
      setNavigatingId(null);
    }
  };

  const handleSelectCatalogTemplate = (templateId: string) => {
    if (navigatingId || busyActionId) return;
    const target = templates.find((t) => t.id === templateId);
    if (!target) return;

    if (!draftQuota.canCreateDraft) {
      if (draftQuota.effectivePlan === "FREE") {
        setUpgradeTarget({ mode: "free-drafts", name: target.name });
        return;
      }
      if (draftQuota.effectivePlan === "GROW") {
        setUpgradeTarget({ mode: "grow-draft-limit", name: target.name });
        return;
      }
      showToast(
        "Draft limit reached",
        `You have reached your Pro plan limit of ${draftQuota.maxDrafts} draft themes. Delete an unused draft to add a new template.`,
        "error",
      );
      return;
    }

    if (target.isPro && !hasProAccess) {
      setUpgradeTarget({
        mode: "publish-pro",
        name: target.name,
      });
      return;
    }

    setInstallTarget(target);
  };

  const handleDuplicate = async (theme: StoreThemeSummaryDTO) => {
    if (busyActionId) return;

    if (!draftQuota.canCreateDraft) {
      if (draftQuota.effectivePlan === "FREE") {
        setUpgradeTarget({ mode: "free-drafts", name: theme.name });
        return;
      }
      if (draftQuota.effectivePlan === "GROW") {
        setUpgradeTarget({ mode: "grow-draft-limit", name: theme.name });
        return;
      }
      showToast(
        "Draft limit reached",
        `You have reached your Pro plan limit of ${draftQuota.maxDrafts} draft themes. Delete an unused draft to duplicate.`,
        "error",
      );
      return;
    }

    setBusyActionId(`dup:${theme.id}`);
    try {
      const res = await duplicateThemeAction(theme.id);
      if (!res.success) {
        if ("draftQuota" in res && res.draftQuota) {
          setDraftQuota(res.draftQuota);
        }
        const code = "code" in res ? res.code : undefined;
        if (code === "PAID_PLAN_REQUIRED_FOR_DRAFTS") {
          setUpgradeTarget({ mode: "free-drafts", name: theme.name });
          void refreshLibrary();
          return;
        }
        if (code === "DRAFT_LIMIT_REACHED") {
          if ("requiresUpgrade" in res && res.requiresUpgrade) {
            setUpgradeTarget({ mode: "grow-draft-limit", name: theme.name });
          } else {
            showToast("Draft limit reached", res.message, "error");
          }
          void refreshLibrary();
          return;
        }
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeTarget({
            mode: "publish-pro",
            name: theme.name,
          });
          return;
        }
        showToast("Duplicate failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      showToast(
        "Draft copy created",
        `"${res.data.name}" saved to Saved Drafts.`,
        "success",
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handlePublishDraft = (theme: StoreThemeSummaryDTO) => {
    if (busyActionId) return;
    if (theme.isPro && !hasProAccess) {
      setUpgradeTarget({
        mode: "publish-pro",
        name: theme.name,
      });
      return;
    }
    setPublishTarget(theme);
  };

  const handleConfirmPublishDraft = async () => {
    if (!publishTarget || busyActionId) return;
    const target = publishTarget;
    setBusyActionId(`pub:${target.id}`);
    try {
      const res = await publishThemeAction(target.id);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setPublishTarget(null);
          setUpgradeTarget({
            mode: "publish-pro",
            name: target.name,
          });
          return;
        }
        showToast("Publish failed", res.message, "error");
        return;
      }
      setPublishTarget(null);
      await refreshLibrary();
      showToast(
        "Theme is now live",
        `"${target.name}" is live on your store. Your previous theme moved to Saved Drafts.`,
        "success",
      );
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSubmitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || renaming) return;
    const trimmed = renameValue.trim();
    if (!trimmed) return;

    setRenaming(true);
    try {
      const res = await renameThemeAction(renameTarget.id, trimmed);
      if (!res.success) {
        showToast("Rename failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      setRenameTarget(null);
      showToast("Theme renamed", `Updated name to "${res.name}".`, "success");
    } finally {
      setRenaming(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await deleteDraftThemeAction(deleteTarget.id);
      if (!res.success) {
        showToast("Delete failed", res.message, "error");
        return;
      }
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      await refreshLibrary();
      showToast(
        "Draft deleted",
        `"${deletedName}" was removed from Saved Drafts.`,
        "success",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenVersions = async (theme: StoreThemeSummaryDTO) => {
    setVersionsTarget(theme);
    setVersionsList([]);
    setLoadingVersions(true);
    try {
      const res = await listThemeVersionsAction(theme.id);
      if (res.success) {
        setVersionsList(res.versions);
      } else {
        showToast("Could not load versions", res.message, "error");
      }
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!versionsTarget || restoringVersionId) return;
    setRestoringVersionId(versionId);
    try {
      const res = await rollbackThemeVersionAction(versionsTarget.id, versionId);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setVersionsTarget(null);
          setUpgradeTarget({
            mode: "publish-pro",
            name: versionsTarget.name,
          });
          return;
        }
        showToast("Restore failed", res.message, "error");
        return;
      }
      await refreshLibrary();
      setVersionsTarget(null);
      showToast(
        "Theme restored",
        "Restored the selected published checkpoint.",
        "success",
      );
    } finally {
      setRestoringVersionId(null);
    }
  };

  if (retrying) {
    return <PageLoader message="Loading templates..." />;
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
        <div className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px] overflow-hidden">
          <CatalogErrorState
            title="Could not load templates"
            message={loadError}
            onRetry={handleRetry}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 sm:space-y-6 overflow-x-clip">
      <DashboardPageHeader
        title="Storefront Design"
        subtitle="Customize your live store or test new templates privately as drafts."
        backHref="/dashboard/store-settings"
        backLabel="Back to store settings"
        mobileInlineActions={true}
        actions={
          resolvedStoreSlug ? (
            <Link
              href={getStoreUrl(resolvedStoreSlug)}
              target="_blank"
              rel="noopener noreferrer"
              className="dash-btn-secondary h-9 px-3.5 inline-flex items-center justify-center gap-1.5 text-[12.5px] whitespace-nowrap"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
              <span>View store</span>
            </Link>
          ) : undefined
        }
      />

      {showExpiredProBanner && (
        <section
          role="status"
          aria-label="Pro plan inactive notice"
          className="rounded-[16px] sm:rounded-[18px] bg-[var(--dash-brand-soft)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[var(--dash-brand)] text-white inline-flex items-center justify-center shrink-0">
              <AlertTriangleIcon className="w-4 h-4" />
            </span>
            <div className="min-w-0 space-y-0.5">
              <h2 className="text-[14px] font-semibold text-[var(--dash-ink)]">
                Pro theme paused — Default Template is live
              </h2>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
                Your Grow or Pro plan is inactive, so shoppers see Default
                Template while your saved customizations for{" "}
                <strong className="font-medium text-[var(--dash-ink)]">
                  {publishedTheme?.name ?? "your Pro theme"}
                </strong>{" "}
                stay safe. Upgrade to restore it or publish a Free draft below.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/subscription"
            className="dash-btn-primary shadow-none h-10 sm:h-9 px-4 inline-flex items-center justify-center shrink-0 whitespace-nowrap"
          >
            Upgrade plan
          </Link>
        </section>
      )}

      {/* 1. Current Live Theme */}
      {publishedTheme && (
        <LiveThemeCard
          theme={publishedTheme}
          draftQuota={draftQuota}
          hasProAccess={hasProAccess}
          showExpiredProBanner={showExpiredProBanner}
          storeSlug={resolvedStoreSlug}
          isDuplicating={busyActionId === `dup:${publishedTheme.id}`}
          isBusy={Boolean(busyActionId)}
          onDuplicate={handleDuplicate}
          onRename={(theme) => {
            setRenameTarget(theme);
            setRenameValue(theme.name);
          }}
          onOpenVersions={handleOpenVersions}
          formatDate={formatShortDate}
        />
      )}

      {/* 2. Saved Drafts */}
      <DraftThemesSection
        draftThemes={draftThemes}
        draftQuota={draftQuota}
        hasProAccess={hasProAccess}
        storeSlug={resolvedStoreSlug}
        busyActionId={busyActionId}
        onPublish={handlePublishDraft}
        onDuplicate={handleDuplicate}
        onRename={(theme) => {
          setRenameTarget(theme);
          setRenameValue(theme.name);
        }}
        onDelete={setDeleteTarget}
        onDuplicateLive={
          publishedTheme ? () => void handleDuplicate(publishedTheme) : undefined
        }
        isDuplicatingLive={Boolean(
          publishedTheme && busyActionId === `dup:${publishedTheme.id}`,
        )}
        formatDate={formatShortDate}
      />

      {/* 3. Explore Templates */}
      <TemplateCatalogSection
        templates={templates}
        draftQuota={draftQuota}
        hasProAccess={hasProAccess}
        isTemplateActive={isTemplateActive}
        navigatingId={navigatingId}
        onSelectTemplate={handleSelectCatalogTemplate}
      />

      {/* Install Template Preview Modal */}
      <ThemeSheetModal
        isOpen={Boolean(installTarget)}
        onClose={() => {
          if (!navigatingId) setInstallTarget(null);
        }}
        preventClose={Boolean(navigatingId)}
        title="Add template as draft?"
        subtitle="Preview and customize safely before going live."
        footer={
          <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
            <button
              type="button"
              disabled={Boolean(navigatingId)}
              onClick={() => setInstallTarget(null)}
              className="dash-btn-secondary h-11 sm:h-9 px-4 text-[13px] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                Boolean(navigatingId) ||
                !installTarget ||
                !draftQuota.canCreateDraft
              }
              onClick={() => {
                if (installTarget) void proceedInstallOrOpenTemplate(installTarget);
              }}
              className="dash-btn-primary shadow-none h-11 sm:h-9 px-4 text-[13px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {installTarget && navigatingId === installTarget.id && (
                <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>
                {installTarget && navigatingId === installTarget.id
                  ? "Installing…"
                  : "Install as draft"}
              </span>
            </button>
          </div>
        }
      >
        {installTarget && (
          <div className="space-y-4">
            <InstallPreviewRow template={installTarget} />

            <ul className="space-y-2.5 text-[13px] text-[var(--dash-ink-secondary)]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2Icon className="w-4 h-4 text-[var(--dash-success)] shrink-0 mt-0.5" />
                <span>
                  Installs as a private draft — your live storefront stays
                  untouched until you publish.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheckIcon className="w-4 h-4 text-[var(--dash-success)] shrink-0 mt-0.5" />
                <span>
                  Your products, logo, brand colors, and menu carry over
                  automatically.
                </span>
              </li>
            </ul>
          </div>
        )}
      </ThemeSheetModal>

      {/* Upgrade Modal (Free Drafts / Grow Draft Limit / Pro Publish) */}
      <ThemeSheetModal
        isOpen={Boolean(upgradeTarget)}
        onClose={() => {
          if (!navigatingId) setUpgradeTarget(null);
        }}
        preventClose={Boolean(navigatingId)}
        title={
          upgradeTarget?.mode === "free-drafts"
            ? "Upgrade to create draft themes"
            : upgradeTarget?.mode === "grow-draft-limit"
              ? "Draft theme limit reached"
              : upgradeTarget
                ? `Unlock ${upgradeTarget.name}`
                : "Upgrade to Pro"
        }
        subtitle={
          upgradeTarget?.mode === "free-drafts"
            ? "Paid plan required"
            : upgradeTarget?.mode === "grow-draft-limit"
              ? `${draftQuota.draftCount} / ${draftQuota.maxDrafts} Draft Themes Used`
              : "Pro template"
        }
        icon={<LockIcon className="w-4 h-4" />}
      >
        {upgradeTarget && (
          <div className="space-y-4">
            <p className="text-[13.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
              {upgradeTarget.mode === "free-drafts" ? (
                <>
                  Draft themes are available exclusively on paid plans. Upgrade
                  to{" "}
                  <strong className="font-medium text-[var(--dash-ink)]">
                    Grow
                  </strong>{" "}
                  for up to 2 draft themes or{" "}
                  <strong className="font-medium text-[var(--dash-ink)]">
                    Pro
                  </strong>{" "}
                  for up to 6 draft themes
                  {upgradeTarget.name
                    ? ` to install or duplicate "${upgradeTarget.name}" as a private draft.`
                    : " to install and duplicate themes privately before publishing."}
                </>
              ) : upgradeTarget.mode === "grow-draft-limit" ? (
                <>
                  Your Grow plan includes up to{" "}
                  <strong className="font-medium text-[var(--dash-ink)] tabular-nums">
                    {draftQuota.maxDrafts}
                  </strong>{" "}
                  draft themes, and you currently have{" "}
                  <strong className="font-medium text-[var(--dash-ink)] tabular-nums">
                    {draftQuota.draftCount}
                  </strong>
                  . Upgrade to{" "}
                  <strong className="font-medium text-[var(--dash-ink)]">
                    Pro
                  </strong>{" "}
                  to unlock up to 6 draft slots, or delete an unused draft.
                </>
              ) : (
                "Publishing Pro templates requires an active Grow or Pro plan. Your products, logo, and brand colors stay intact when you upgrade."
              )}
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <Link
                href="/dashboard/subscription"
                className="dash-btn-primary shadow-none h-11 sm:h-10 px-5 inline-flex items-center justify-center text-[13.5px]"
              >
                {upgradeTarget.mode === "grow-draft-limit"
                  ? "Upgrade to Pro"
                  : "View Plans & Upgrade"}
              </Link>

              <button
                type="button"
                disabled={Boolean(navigatingId)}
                onClick={() => setUpgradeTarget(null)}
                className="h-10 px-4 rounded-full text-[13px] font-medium text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </ThemeSheetModal>

      {/* Switch Live Theme Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(publishTarget)}
        onClose={() => {
          if (!busyActionId) setPublishTarget(null);
        }}
        onConfirm={handleConfirmPublishDraft}
        title={
          publishTarget
            ? `Publish "${publishTarget.name}"?`
            : "Switch live theme?"
        }
        confirmText="Publish live"
        cancelText="Cancel"
        confirmVariant="brand"
        isLoading={Boolean(
          publishTarget && busyActionId === `pub:${publishTarget.id}`,
        )}
        icon={<RocketIcon className="w-4 h-4" />}
      >
        {publishTarget && (
          <ul className="space-y-2.5 text-[13px] text-[var(--dash-ink-secondary)] leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2Icon className="w-4 h-4 text-[var(--dash-success)] shrink-0 mt-0.5" />
              <span>
                Shoppers will see{" "}
                <strong className="font-medium text-[var(--dash-ink)]">
                  {publishTarget.name}
                </strong>
                . Your previous live theme moves safely to Saved Drafts.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheckIcon className="w-4 h-4 text-[var(--dash-success)] shrink-0 mt-0.5" />
              <span>
                Your products, logo, brand colors, and orders stay completely
                unchanged.
              </span>
            </li>
          </ul>
        )}
      </ConfirmationModal>

      {/* Delete Draft Confirmation Modal */}
      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete draft?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" from Saved Drafts? This removes all draft sections and custom pages on this copy and cannot be undone.`
            : undefined
        }
        confirmText="Delete draft"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={deleting}
        icon={<Trash2Icon className="w-4 h-4" />}
      />

      {/* Rename Theme Modal */}
      <ThemeSheetModal
        isOpen={Boolean(renameTarget)}
        onClose={() => {
          if (!renaming) setRenameTarget(null);
        }}
        preventClose={renaming}
        title="Rename theme"
        subtitle="Only visible to you in Storefront Design."
        footer={
          <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
            <button
              type="button"
              disabled={renaming}
              onClick={() => setRenameTarget(null)}
              className="dash-btn-secondary h-11 sm:h-9 px-4 text-[13px] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="rename-theme-form"
              disabled={renaming || !renameValue.trim()}
              className="dash-btn-primary shadow-none h-11 sm:h-9 px-4 text-[13px] disabled:opacity-50"
            >
              {renaming ? "Saving…" : "Save name"}
            </button>
          </div>
        }
      >
        <form id="rename-theme-form" onSubmit={handleSubmitRename}>
          <label htmlFor="rename-theme-input" className="block space-y-1.5">
            <span className="text-[12.5px] font-medium text-[var(--dash-ink-secondary)]">
              Theme name
            </span>
            <input
              id="rename-theme-input"
              type="text"
              required
              maxLength={80}
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="e.g. Holiday Storefront"
              className="w-full h-11 sm:h-10 px-3.5 rounded-[12px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] focus:bg-[var(--dash-surface)] text-base sm:text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none focus:border-[var(--dash-brand)] focus:ring-2 focus:ring-[var(--dash-brand)]/15 transition-[background-color,border-color,box-shadow] duration-150"
            />
          </label>
        </form>
      </ThemeSheetModal>

      {/* Version History Modal */}
      <ThemeSheetModal
        isOpen={Boolean(versionsTarget)}
        onClose={() => {
          if (!restoringVersionId) setVersionsTarget(null);
        }}
        preventClose={Boolean(restoringVersionId)}
        title="Version history"
        subtitle={
          versionsTarget
            ? `Restore a saved checkpoint for ${versionsTarget.name}.`
            : undefined
        }
        icon={<ClockIcon className="w-4 h-4" />}
      >
        {loadingVersions ? (
          <div className="py-10 flex justify-center text-[var(--dash-ink-tertiary)]">
            <Loader2Icon className="w-5 h-5 animate-spin" />
          </div>
        ) : versionsList.length === 0 ? (
          <div className="py-8 text-center space-y-1">
            <p className="text-[13.5px] font-medium text-[var(--dash-ink)]">
              No saved versions yet
            </p>
            <p className="text-[12.5px] text-[var(--dash-ink-tertiary)] max-w-xs mx-auto">
              Each time you publish this theme, an automatic checkpoint is saved
              here so you can roll back anytime.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {versionsList.map((version) => (
              <div
                key={version.id}
                className="flex items-center justify-between gap-3 p-3 rounded-[12px] bg-[var(--dash-surface-subtle)]"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                    {version.label}
                  </p>
                  <p className="text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums mt-0.5">
                    {new Date(version.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(restoringVersionId)}
                  onClick={() => handleRestoreVersion(version.id)}
                  className="min-h-[40px] sm:min-h-0 sm:h-8 px-3.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {restoringVersionId === version.id ? "Restoring…" : "Restore"}
                </button>
              </div>
            ))}
          </div>
        )}
      </ThemeSheetModal>
    </div>
  );
}
