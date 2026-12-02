"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "zustand";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  FileTextIcon,
  LayersIcon,
  Loader2Icon,
  LockIcon,
  MonitorIcon,
  PaletteIcon,
  PlusIcon,
  RedoIcon,
  RefreshCwIcon,
  SaveIcon,
  SmartphoneIcon,
  Trash2Icon,
  UndoIcon,
  XIcon,
} from "@/src/components/icons";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  createCustomThemePageAction,
  deleteCustomThemePageAction,
  listThemeVersionsAction,
  publishThemeAction,
  rollbackThemeVersionAction,
  saveStoreThemeDraftAction,
  type StoreThemeVersionDTO,
} from "@/src/actions/theme-library.actions";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import { useToast } from "@/src/context/toast-context";
import { catalogProductToDetailProduct } from "@/src/storefront-core/dynamic-sources";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import {
  buildGoogleFontsHref,
  deriveGoogleFontsFromBrand,
  getTemplateManifest,
  loadOS2ThemeBundle,
} from "@/src/templates/registry";
import type {
  OS2PageTemplateJson,
  OS2RouteEntity,
  OS2Scope,
  OS2SectionGroupJson,
  TemplateOS2Bundle,
} from "@/src/templates/os2.types";
import type {
  StorefrontStoreData,
  TemplateManifestV2,
} from "@/src/templates/template.types";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import {
  useOS2EditorStore,
  type OS2EditorPageState,
  type OS2NavItem,
} from "./use-os2-editor-store";
import OS2SectionsTree from "./os2-sections-tree";
import OS2SectionPickerModal from "./os2-section-picker-modal";
import OS2SchemaInspector from "./os2-schema-inspector";
import OS2ThemeSettingsPanel from "./os2-theme-settings-panel";

export interface OS2ThemeEditorProps {
  storeThemeId: string;
  themeName: string;
  themeStatus: "PUBLISHED" | "DRAFT" | "ARCHIVED";
  templateSlug: string;
  isProTemplate: boolean;
  hasProAccess: boolean;
  storeSlug: string;
  storeData: StorefrontStoreData;
  catalog: StoreCatalogData | null;
  initialSettingsData: Record<string, unknown>;
  initialNavigation: OS2NavItem[];
  initialHeaderGroup: OS2SectionGroupJson;
  initialFooterGroup: OS2SectionGroupJson;
  initialPages: OS2EditorPageState[];
}

export default function OS2ThemeEditor({
  storeThemeId,
  themeName,
  themeStatus,
  templateSlug,
  isProTemplate,
  hasProAccess,
  storeSlug,
  storeData,
  catalog,
  initialSettingsData,
  initialNavigation,
  initialHeaderGroup,
  initialFooterGroup,
  initialPages,
}: OS2ThemeEditorProps) {
  const { showToast } = useToast();
  const manifest = getTemplateManifest(templateSlug) as TemplateManifestV2;

  const hydrate = useOS2EditorStore((s) => s.hydrate);
  const currentStatus = useOS2EditorStore((s) => s.themeStatus);
  const setThemeStatus = useOS2EditorStore((s) => s.setThemeStatus);
  const settingsData = useOS2EditorStore((s) => s.settingsData);
  const navigation = useOS2EditorStore((s) => s.navigation);
  const headerGroup = useOS2EditorStore((s) => s.headerGroup);
  const footerGroup = useOS2EditorStore((s) => s.footerGroup);
  const pagesByKey = useOS2EditorStore((s) => s.pagesByKey);
  const activePageKey = useOS2EditorStore((s) => s.activePageKey);
  const setActivePageKey = useOS2EditorStore((s) => s.setActivePageKey);
  const viewport = useOS2EditorStore((s) => s.viewport);
  const setViewport = useOS2EditorStore((s) => s.setViewport);
  const selectedTarget = useOS2EditorStore((s) => s.selectedTarget);
  const setSelectedTarget = useOS2EditorStore((s) => s.setSelectedTarget);
  const hoveredTarget = useOS2EditorStore((s) => s.hoveredTarget);
  const setHoveredTarget = useOS2EditorStore((s) => s.setHoveredTarget);
  const isDirty = useOS2EditorStore((s) => s.isDirty);
  const markSaved = useOS2EditorStore((s) => s.markSaved);
  const moveSection = useOS2EditorStore((s) => s.moveSection);
  const toggleSectionDisabled = useOS2EditorStore(
    (s) => s.toggleSectionDisabled,
  );
  const removeSection = useOS2EditorStore((s) => s.removeSection);
  const addCustomPage = useOS2EditorStore((s) => s.addCustomPage);
  const removeCustomPage = useOS2EditorStore((s) => s.removeCustomPage);

  const { undo, redo, pastStates, futureStates } = useStore(
    useOS2EditorStore.temporal,
  );

  const [bundle, setBundle] = useState<TemplateOS2Bundle | null>(null);
  const [leftTab, setLeftTab] = useState<"sections" | "theme">("sections");
  const [mobileSheet, setMobileSheet] = useState<
    "sections" | "inspector" | "theme" | null
  >(null);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const [insertTarget, setInsertTarget] = useState<{
    scope: OS2Scope;
    insertAfterIndex?: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [customPageModalOpen, setCustomPageModalOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [creatingPage, setCreatingPage] = useState(false);
  const [versionsModalOpen, setVersionsModalOpen] = useState(false);
  const [versions, setVersions] = useState<StoreThemeVersionDTO[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    const pagesMap: Record<string, OS2EditorPageState> = {};
    for (const p of initialPages) {
      pagesMap[p.pageKey] = p;
    }
    hydrate({
      storeThemeId,
      themeName,
      themeStatus,
      templateSlug,
      settingsData: initialSettingsData,
      navigation: initialNavigation,
      headerGroup: initialHeaderGroup,
      footerGroup: initialFooterGroup,
      pagesByKey: pagesMap,
      activePageKey: "home",
    });
    hydratedRef.current = true;
  }, [
    storeThemeId,
    themeName,
    themeStatus,
    templateSlug,
    initialSettingsData,
    initialNavigation,
    initialHeaderGroup,
    initialFooterGroup,
    initialPages,
    hydrate,
  ]);

  useEffect(() => {
    let active = true;
    loadOS2ThemeBundle(templateSlug).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [templateSlug]);

  const handleSave = async (silent = false): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await saveStoreThemeDraftAction(storeThemeId, {
        settingsData,
        navigation,
        headerGroup,
        footerGroup,
        pages: Object.values(pagesByKey),
      });
      if (!res.success) {
        if (!silent) {
          showToast("Save failed", res.message, "error");
        }
        return false;
      }
      markSaved();
      if (!silent) {
        showToast("Changes saved", undefined, "success");
      }
      return true;
    } finally {
      setSaving(false);
    }
  };

  // Gentle debounced autosave (2s) while editing
  useEffect(() => {
    if (!hydratedRef.current || !isDirty) return;
    const timer = setTimeout(() => {
      void handleSave(true);
    }, 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDirty, settingsData, navigation, headerGroup, footerGroup, pagesByKey]);

  const handlePublish = async () => {
    if (isProTemplate && !hasProAccess) {
      setUpgradeModalOpen(true);
      return;
    }
    if (isDirty) {
      const ok = await handleSave(true);
      if (!ok) return;
    }
    setPublishing(true);
    try {
      const res = await publishThemeAction(storeThemeId);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Publish failed", res.message, "error");
        return;
      }
      setThemeStatus("PUBLISHED");
      showToast("Theme published", "Your storefront is now live.", "success");
    } finally {
      setPublishing(false);
    }
  };

  const handlePreviewTab = async () => {
    if (isDirty) {
      await handleSave(true);
    }
    if (typeof window !== "undefined") {
      const activeRoute = pagesByKey[activePageKey]?.route || "/";
      const cleanRoute =
        activeRoute.includes("[") || activeRoute === "/" ? "" : activeRoute;
      window.open(
        `/${encodeURIComponent(storeSlug)}${cleanRoute}?previewThemeId=${encodeURIComponent(storeThemeId)}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
  };

  const handleOpenVersions = async () => {
    setVersionsModalOpen(true);
    setLoadingVersions(true);
    try {
      const res = await listThemeVersionsAction(storeThemeId);
      if (res.success) {
        setVersions(res.versions);
      }
    } finally {
      setLoadingVersions(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    const res = await rollbackThemeVersionAction(storeThemeId, versionId);
    if (!res.success) {
      if ("requiresUpgrade" in res && res.requiresUpgrade) {
        setUpgradeModalOpen(true);
        return;
      }
      showToast("Rollback failed", res.message, "error");
      return;
    }
    showToast("Version restored", "Reloading editor state…", "success");
    setVersionsModalOpen(false);
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleCreateCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPage(true);
    try {
      const res = await createCustomThemePageAction(storeThemeId, {
        title: newPageTitle,
        slug: newPageSlug,
      });
      if (!res.success) {
        showToast("Could not create page", res.message, "error");
        return;
      }
      addCustomPage({
        pageKey: res.page.pageKey,
        route: res.page.route,
        title: res.page.title,
        isCustom: true,
        isPublished: res.page.isPublished,
        templateJson: res.page.templateJson as unknown as OS2PageTemplateJson,
      });
      setNewPageTitle("");
      setNewPageSlug("");
      setCustomPageModalOpen(false);
      setPageMenuOpen(false);
      showToast("Custom page created", res.page.route, "success");
    } finally {
      setCreatingPage(false);
    }
  };

  const handleDeleteCustomPage = async (pageKey: string) => {
    const res = await deleteCustomThemePageAction(storeThemeId, pageKey);
    if (!res.success) {
      showToast("Delete failed", res.message, "error");
      return;
    }
    removeCustomPage(pageKey);
    showToast("Page deleted", undefined, "success");
  };

  const handleNavigateInEditor = (href: string) => {
    const normalized = href.split("?")[0].trim() || "/";
    if (normalized === "/") {
      setActivePageKey("home");
    } else if (normalized === "/about") {
      setActivePageKey("about");
    } else if (normalized === "/categories") {
      setActivePageKey("categories-index");
    } else if (normalized.startsWith("/categories/")) {
      setActivePageKey("category-detail");
    } else if (
      normalized.startsWith("/p/") ||
      normalized.startsWith("/product/")
    ) {
      setActivePageKey("product-detail");
    } else if (normalized.startsWith("/pages/")) {
      const slug = normalized.slice("/pages/".length).split("/")[0];
      const match = pagesByKey[`page:${slug}`];
      if (match) setActivePageKey(match.pageKey);
    }
  };

  const activePage = pagesByKey[activePageKey];
  const orderedPages = useMemo(() => {
    const list = Object.values(pagesByKey);
    const stdOrder = [
      "home",
      "about",
      "categories-index",
      "category-detail",
      "product-detail",
    ];
    return list.sort((a, b) => {
      const ia = stdOrder.indexOf(a.pageKey);
      const ib = stdOrder.indexOf(b.pageKey);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [pagesByKey]);

  const routeEntity: OS2RouteEntity = useMemo(() => {
    if (activePageKey === "product-detail") {
      const first = catalog?.products?.[0];
      if (first) {
        return {
          kind: "product",
          product: catalogProductToDetailProduct(first),
          recommended: (catalog?.products ?? [])
            .slice(1, 5)
            .map(catalogProductToDetailProduct),
        };
      }
      return { kind: "none" };
    }

    if (activePageKey === "category-detail") {
      const firstCat = catalog?.categories?.[0];
      if (firstCat) {
        const uiCat = mapCategory(firstCat);
        const catProducts = (catalog?.products ?? [])
          .filter((p) => p.categoryId === firstCat.id)
          .map(mapProduct);
        return {
          kind: "category",
          category: uiCat,
          products: catProducts.length > 0 ? catProducts : PREVIEW_SAMPLE_PRODUCTS,
        };
      }
      return {
        kind: "category",
        category: { name: "Featured Collection", description: "Preview category items." },
        products: PREVIEW_SAMPLE_PRODUCTS,
      };
    }

    if (activePage?.isCustom) {
      return {
        kind: "custom-page",
        title: activePage.title,
        slug: activePage.pageKey.replace(/^page:/, ""),
      };
    }

    return { kind: "none" };
  }, [activePageKey, activePage, catalog]);

  const fontsHref = buildGoogleFontsHref(
    deriveGoogleFontsFromBrand(settingsData, manifest.googleFonts),
  );

  const editorContainerForMove = (scope: OS2Scope) => {
    if (scope === "header") return headerGroup;
    if (scope === "footer") return footerGroup;
    return activePage?.templateJson ?? { sections: {}, order: [] };
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--dash-canvas)] text-[var(--dash-ink)] overflow-hidden font-sans">
      {fontsHref && <link rel="stylesheet" href={fontsHref} />}

      {/* Top Workbench Bar */}
      <header className="h-14 px-3 sm:px-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            className="h-9 px-2.5 rounded-full border border-[var(--dash-border)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-ink-secondary)] shrink-0"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Themes</span>
          </Link>

          <div className="min-w-0 hidden md:flex items-center gap-2">
            <span className="text-[13px] font-semibold truncate max-w-[180px]">
              {themeName}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold text-white shrink-0 ${
                currentStatus === "PUBLISHED"
                  ? "bg-[#15803D]"
                  : "bg-[#0F0E0D]"
              }`}
            >
              {currentStatus === "PUBLISHED" ? "Live" : "Draft"}
            </span>
          </div>

          {/* Page Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPageMenuOpen((o) => !o)}
              className="h-9 px-3 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface)] inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer"
            >
              <FileTextIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
              <span className="max-w-[120px] truncate">
                {activePage?.title ?? "Home"}
              </span>
              <ChevronDownIcon className="w-3.5 h-3.5 opacity-60" />
            </button>

            {pageMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 p-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-1">
                {orderedPages.map((p) => {
                  const active = p.pageKey === activePageKey;
                  return (
                    <div
                      key={p.pageKey}
                      className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-1.5 ${
                        active
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                          : "hover:bg-[var(--dash-surface-subtle)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePageKey(p.pageKey);
                          setPageMenuOpen(false);
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-[12.5px] font-medium truncate">
                          {p.title}
                        </p>
                        <p className="text-[10.5px] font-mono opacity-65 truncate">
                          {p.route}
                        </p>
                      </button>
                      {p.isCustom ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomPage(p.pageKey)}
                          aria-label={`Delete ${p.title}`}
                          className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] cursor-pointer"
                        >
                          <Trash2Icon className="w-3 h-3" />
                        </button>
                      ) : active ? (
                        <CheckIcon className="w-3.5 h-3.5 shrink-0" />
                      ) : null}
                    </div>
                  );
                })}
                <div className="pt-1 border-t border-[var(--dash-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomPageModalOpen(true);
                      setPageMenuOpen(false);
                    }}
                    className="w-full h-8 px-2.5 rounded-xl inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)]/50 cursor-pointer"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                    <span>Create custom page</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center Viewport Toggle */}
        <div className="hidden md:flex items-center h-9 p-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
              viewport === "desktop"
                ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                : "text-[var(--dash-ink-tertiary)]"
            }`}
          >
            <MonitorIcon className="w-3.5 h-3.5" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer ${
              viewport === "mobile"
                ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                : "text-[var(--dash-ink-tertiary)]"
            }`}
          >
            <SmartphoneIcon className="w-3.5 h-3.5" />
            <span>Mobile</span>
          </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:inline-flex items-center h-9 p-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <button
              type="button"
              disabled={pastStates.length === 0}
              onClick={() => undo()}
              aria-label="Undo"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center disabled:opacity-30 hover:bg-[var(--dash-surface)] cursor-pointer"
            >
              <UndoIcon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={futureStates.length === 0}
              onClick={() => redo()}
              aria-label="Redo"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center disabled:opacity-30 hover:bg-[var(--dash-surface)] cursor-pointer"
            >
              <RedoIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenVersions}
            title="Version history"
            aria-label="Version history"
            className="hidden lg:inline-flex w-9 h-9 rounded-full border border-[var(--dash-border)] items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handlePreviewTab}
            className="h-9 px-3 rounded-full border border-[var(--dash-border)] hover:bg-[var(--dash-surface-subtle)] inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer"
          >
            <ExternalLinkIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            type="button"
            disabled={saving || !isDirty}
            onClick={() => handleSave(false)}
            className="h-9 px-3 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] disabled:opacity-50 inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer"
          >
            {saving ? (
              <Loader2Icon className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <SaveIcon className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {saving ? "Saving…" : isDirty ? "Save" : "Saved"}
            </span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className="h-9 px-3.5 rounded-full bg-[var(--dash-brand)] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 active:scale-[0.96] transition-transform hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {isProTemplate && !hasProAccess ? (
              <LockIcon className="w-3.5 h-3.5" />
            ) : null}
            <span>
              {publishing
                ? "Publishing…"
                : currentStatus === "PUBLISHED"
                  ? "Republish"
                  : isProTemplate && !hasProAccess
                    ? "Upgrade to Publish"
                    : "Publish"}
            </span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workbench */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex w-[280px] shrink-0 flex-col border-r border-[var(--dash-border)] bg-[var(--dash-surface)]">
          <div className="p-2 border-b border-[var(--dash-border)] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setLeftTab("sections")}
              className={`h-8 rounded-lg text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                leftTab === "sections"
                  ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                  : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <LayersIcon className="w-3.5 h-3.5" />
              <span>Sections</span>
            </button>
            <button
              type="button"
              onClick={() => setLeftTab("theme")}
              className={`h-8 rounded-lg text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                leftTab === "theme"
                  ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                  : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
              }`}
            >
              <PaletteIcon className="w-3.5 h-3.5" />
              <span>Theme</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3.5">
            {leftTab === "sections" ? (
              <OS2SectionsTree
                manifest={manifest}
                onOpenAddSection={(scope) => setInsertTarget({ scope })}
              />
            ) : (
              <OS2ThemeSettingsPanel manifest={manifest} />
            )}
          </div>
        </aside>

        {/* Center Live Unified Preview */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[var(--dash-canvas)] p-3 sm:p-6 flex justify-center">
          <div
            className={`w-full transition-[max-width] duration-200 bg-white border border-[var(--dash-border-strong)] shadow-sm overflow-hidden self-start min-h-full ${
              viewport === "mobile"
                ? "max-w-[390px] rounded-[24px]"
                : "max-w-full rounded-[14px]"
            }`}
          >
            {!bundle || !activePage ? (
              <div className="min-h-[60vh] flex items-center justify-center text-[var(--dash-ink-tertiary)] gap-2 text-sm">
                <Loader2Icon className="w-4 h-4 animate-spin" />
                <span>Loading OS 2.0 theme bundle…</span>
              </div>
            ) : (
              <StorefrontRoutingProvider
                storeSlug={storeSlug}
                basePath={`/${storeSlug}`}
              >
                <OS2ThemeRenderer
                  bundle={bundle}
                  manifest={manifest}
                  storeData={storeData}
                  catalog={catalog}
                  storeSlug={storeSlug}
                  navigation={navigation}
                  settingsData={settingsData}
                  headerGroup={headerGroup}
                  pageTemplate={activePage.templateJson}
                  footerGroup={footerGroup}
                  routeEntity={routeEntity}
                  isPreview={true}
                  editorContext={{
                    isDesignMode: true,
                    selectedTarget,
                    hoveredTarget,
                    onSelectTarget: setSelectedTarget,
                    onHoverTarget: setHoveredTarget,
                    onMoveSection: (scope, sectionId, dir) => {
                      const container = editorContainerForMove(scope);
                      const idx = container.order.indexOf(sectionId);
                      if (idx !== -1) moveSection(scope, idx, idx + dir);
                    },
                    onToggleSectionDisabled: toggleSectionDisabled,
                    onDeleteSection: removeSection,
                    onOpenInsertModal: (scope, insertAfterIndex) =>
                      setInsertTarget({ scope, insertAfterIndex }),
                    onNavigateInEditor: handleNavigateInEditor,
                  }}
                />
              </StorefrontRoutingProvider>
            )}
          </div>
        </main>

        {/* Right Schema Inspector (Desktop) */}
        <aside className="hidden lg:flex w-[320px] shrink-0 flex-col border-l border-[var(--dash-border)] bg-[var(--dash-surface)] overflow-y-auto">
          <OS2SchemaInspector manifest={manifest} catalog={catalog} />
        </aside>
      </div>

      {/* Mobile Bottom Sheet Trigger Bar */}
      <nav className="lg:hidden h-14 border-t border-[var(--dash-border)] bg-[var(--dash-surface)] px-3 grid grid-cols-3 gap-2 items-center shrink-0">
        <button
          type="button"
          onClick={() => setMobileSheet("sections")}
          className="h-10 rounded-xl border border-[var(--dash-border)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5"
        >
          <LayersIcon className="w-4 h-4" />
          <span>Sections</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("inspector")}
          className="h-10 rounded-xl border border-[var(--dash-border)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5"
        >
          <span>Edit Selected</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSheet("theme")}
          className="h-10 rounded-xl border border-[var(--dash-border)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5"
        >
          <PaletteIcon className="w-4 h-4" />
          <span>Theme</span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileSheet && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 flex flex-col justify-end"
          onClick={() => setMobileSheet(null)}
        >
          <div
            className="bg-[var(--dash-surface)] rounded-t-2xl max-h-[80vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[var(--dash-border)] flex items-center justify-between">
              <span className="text-[13px] font-semibold capitalize">
                {mobileSheet}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {mobileSheet === "sections" ? (
                <OS2SectionsTree
                  manifest={manifest}
                  onOpenAddSection={(scope) => {
                    setMobileSheet(null);
                    setInsertTarget({ scope });
                  }}
                  onInspectMobile={() => setMobileSheet("inspector")}
                />
              ) : mobileSheet === "inspector" ? (
                <OS2SchemaInspector manifest={manifest} catalog={catalog} />
              ) : (
                <OS2ThemeSettingsPanel manifest={manifest} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Section Modal */}
      {insertTarget && (
        <OS2SectionPickerModal
          manifest={manifest}
          scope={insertTarget.scope}
          insertAfterIndex={insertTarget.insertAfterIndex}
          onClose={() => setInsertTarget(null)}
        />
      )}

      {/* Create Custom Page Modal */}
      {customPageModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setCustomPageModalOpen(false)}
        >
          <form
            onSubmit={handleCreateCustomPage}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold">Create Custom Page</h3>
              <button
                type="button"
                onClick={() => setCustomPageModalOpen(false)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                Page Title
              </span>
              <input
                type="text"
                required
                value={newPageTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewPageTitle(val);
                  if (!newPageSlug || newPageSlug === newPageTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")) {
                    setNewPageSlug(
                      val
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, "")
                        .slice(0, 64),
                    );
                  }
                }}
                placeholder="Lookbook"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[13px] outline-none focus:border-[var(--dash-brand)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[12px] font-medium text-[var(--dash-ink-secondary)]">
                URL Slug (/pages/...)
              </span>
              <input
                type="text"
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                value={newPageSlug}
                onChange={(e) =>
                  setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                }
                placeholder="lookbook"
                className="w-full h-10 px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[13px] font-mono outline-none focus:border-[var(--dash-brand)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCustomPageModalOpen(false)}
                className="h-9 px-4 rounded-full border border-[var(--dash-border)] text-[12.5px] font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPage}
                className="h-9 px-4 rounded-full bg-[var(--dash-brand)] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {creatingPage ? "Creating…" : "Create Page"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Version History Modal */}
      {versionsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setVersionsModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-semibold">Theme Version History</h3>
              <button
                type="button"
                onClick={() => setVersionsModalOpen(false)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            {loadingVersions ? (
              <div className="py-8 flex justify-center">
                <Loader2Icon className="w-5 h-5 animate-spin" />
              </div>
            ) : versions.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-[var(--dash-ink-tertiary)]">
                No published snapshots yet. Publishing creates an automatic rollback checkpoint.
              </p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {versions.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--dash-border)]"
                  >
                    <div>
                      <p className="text-[13px] font-medium">{v.label}</p>
                      <p className="text-[11px] text-[var(--dash-ink-tertiary)]">
                        {new Date(v.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRollback(v.id)}
                      className="h-8 px-3 rounded-full border border-[var(--dash-border-strong)] text-[11.5px] font-medium hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pro Upgrade Required Modal */}
      {upgradeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => setUpgradeModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border)] p-6 space-y-4 text-center shadow-xl"
          >
            <div className="w-11 h-11 mx-auto rounded-full bg-[#0F0E0D] text-white flex items-center justify-center">
              <LockIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="dash-overline">Pro Theme</p>
              <h3 className="text-[17px] font-semibold">
                Upgrade to publish {themeName}
              </h3>
              <p className="text-[13px] text-[var(--dash-ink-secondary)] leading-relaxed">
                Your draft customizations are safely saved and previewable. Upgrade
                to a Grow or Pro plan to publish this Pro theme live.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <Link
                href="/dashboard/subscription"
                className="h-10 px-5 rounded-full bg-[var(--dash-brand)] text-white text-[13px] font-semibold inline-flex items-center justify-center"
              >
                View Plans &amp; Upgrade
              </Link>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(false)}
                className="h-10 px-5 rounded-full border border-[var(--dash-border)] text-[13px] font-medium cursor-pointer"
              >
                Keep Editing Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
