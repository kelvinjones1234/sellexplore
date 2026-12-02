"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useStore } from "zustand";
import {
  ArrowLeftIcon,
  CaseSensitiveIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  ExploreGridIcon,
  ExternalLinkIcon,
  ImageIcon,
  LayersIcon,
  Loader2Icon,
  LockIcon,
  MinusIcon,
  MonitorIcon,
  MoveIcon,
  PaletteIcon,
  PlusIcon,
  RedoIcon,
  RocketIcon,
  SaveIcon,
  SettingsIcon,
  SmartphoneIcon,
  SquareDashedIcon,
  Trash2Icon,
  UndoIcon,
  XIcon,
} from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  createCustomThemePageAction,
  deleteCustomThemePageAction,
  publishThemeAction,
  rollbackThemeVersionAction,
  saveStoreThemeDraftAction,
  updateCustomThemePageAction,
} from "@/src/actions/theme-library.actions";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import { useToast } from "@/src/context/toast-context";
import { catalogProductToDetailProduct } from "@/src/storefront-core/dynamic-sources";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";
import {
  BUILDER_CANVAS_SCALE,
  BUILDER_CANVAS_WIDTH,
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import {
  resolveBorderRadius,
  resolveNavbarHeight,
} from "@/src/storefront-core/layout-utils";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import type { OS2SelectionTarget } from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import {
  buildGoogleFontsHref,
  collectOS2GoogleFonts,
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
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import EditableText from "@/src/builder/editable-text";
import EditableIcon from "@/src/builder/editable-icon";
import EditableButton from "@/src/builder/utils/editable-button";
import BrandSettings from "@/src/builder/utils/brand-settings";
import SnapLinesOverlay from "@/src/builder/utils/snap-lines-overlay";
import SectionsLayersPanel from "@/src/builder/panels/sections-layers-panel";
import ElementsPanel from "@/src/builder/panels/elements-panel";
import TextPanel from "@/src/builder/panels/text-panel";
import MediaPanel from "@/src/builder/panels/media-panel";
import PagesPanel from "@/src/builder/panels/pages-panel";
import InspectorPanel from "@/src/builder/panels/inspector-panel";
import FloatingQuickBar from "@/src/builder/floating-quick-bar";
import { useBuilderShortcuts } from "@/src/builder/use-builder-shortcuts";
import type { AutosaveStatus } from "@/src/builder/use-autosave";
import {
  CANVAS_OVERLAY_KEYS,
  packFlatSlicesIntoOS2Containers,
  type OS2EditorPageState,
  type OS2NavItem,
} from "./os2-store-bridge";
import OS2SectionPickerModal from "./os2-section-picker-modal";
import OS2ThemeSettingsPanel from "./os2-theme-settings-panel";

const emptySubscribe = () => () => {};
const ZOOM_PRESETS = [25, 50, 75, 100, 125, 150];
const DEBOUNCE_MS = 1500;
const EMPTY_OS2_CONTAINER: OS2PageTemplateJson = { sections: {}, order: [] };

type BuilderToolId =
  | "sections"
  | "elements"
  | "text"
  | "media"
  | "theme"
  | "settings";
type MobileSheetTab = BuilderToolId | "inspector";

const TOOL_RAIL_ITEMS: {
  id: BuilderToolId;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "sections",
    label: "Sections",
    title: "Page Sections",
    icon: LayersIcon,
  },
  {
    id: "elements",
    label: "Elements",
    title: "Page Elements",
    icon: ExploreGridIcon,
  },
  {
    id: "text",
    label: "Text",
    title: "Typography & Copy",
    icon: CaseSensitiveIcon,
  },
  {
    id: "media",
    label: "Media",
    title: "Media & Backgrounds",
    icon: ImageIcon,
  },
  {
    id: "theme",
    label: "Theme",
    title: "Brand & Theme",
    icon: PaletteIcon,
  },
  {
    id: "settings",
    label: "Settings",
    title: "Pages, View & Settings",
    icon: SettingsIcon,
  },
];

const AUTOSAVE_COPY: Record<AutosaveStatus, string> = {
  idle: "Draft",
  saving: "Saving…",
  saved: "Saved",
  unsaved: "Unsaved",
  error: "Save error",
};

const AUTOSAVE_DOT_COLOR: Record<AutosaveStatus, string> = {
  idle: "var(--dash-ink-tertiary)",
  saving: "var(--dash-brand)",
  saved: "#16794F",
  unsaved: "var(--dash-brand)",
  error: "var(--dash-danger)",
};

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

function toBuilderStoreInfo(data: StorefrontStoreData) {
  return {
    storeName:
      typeof data.storeName === "string"
        ? data.storeName
        : typeof data.store_name === "string"
          ? data.store_name
          : undefined,
    description:
      typeof data.description === "string" ? data.description : undefined,
    contactEmail:
      typeof data.contactEmail === "string" ? data.contactEmail : undefined,
    phone: typeof data.phone === "string" ? data.phone : undefined,
    address: typeof data.address === "string" ? data.address : undefined,
    logo: typeof data.logo === "string" ? data.logo : undefined,
    socialLinks:
      data.socialLinks &&
      typeof data.socialLinks === "object" &&
      !Array.isArray(data.socialLinks)
        ? (data.socialLinks as Record<string, string>)
        : undefined,
  };
}

function buildPersistedOS2Fingerprint(): string {
  const s = useBuilderStore.getState();
  const canvasData: Record<string, unknown> = {};
  for (const key of CANVAS_OVERLAY_KEYS) {
    canvasData[key] = s[key];
  }
  return JSON.stringify({
    os2SettingsData: s.os2SettingsData,
    os2HeaderGroup: s.os2HeaderGroup,
    os2FooterGroup: s.os2FooterGroup,
    os2PagesByKey: s.os2PagesByKey,
    globalBrand: s.globalBrand,
    navigation: s.navigation,
    pageSections: s.pageSections,
    sectionProps: s.sectionProps,
    ...canvasData,
  });
}

function AutosaveIndicator({ status }: { status: AutosaveStatus }) {
  const pulse = status === "saving" || status === "unsaved";

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
      <span
        className={`w-1.5 h-1.5 rounded-full inline-block ${pulse ? "animate-pulse" : ""}`}
        style={{ backgroundColor: AUTOSAVE_DOT_COLOR[status] }}
      />
      <span>{AUTOSAVE_COPY[status]}</span>
    </span>
  );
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

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [bundle, setBundle] = useState<TemplateOS2Bundle | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [activeTool, setActiveTool] = useState<BuilderToolId | null>("sections");
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(true);
  const [isPageMenuOpen, setIsPageMenuOpen] = useState(false);
  const [isZoomMenuOpen, setIsZoomMenuOpen] = useState(false);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [calculatedZoom, setCalculatedZoom] = useState<number>(100);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetTab | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);

  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");
  const [hoveredTargetState, setHoveredTargetState] =
    useState<OS2SelectionTarget | null>(null);
  const [insertTarget, setInsertTarget] = useState<{
    scope: OS2Scope;
    insertAfterIndex?: number;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [customPageModalOpen, setCustomPageModalOpen] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageSlug, setNewPageSlug] = useState("");
  const [creatingPage, setCreatingPage] = useState(false);

  // ── Unified Builder + OS 2.0 Store Selectors ──
  const currentStatus = useBuilderStore((s) => s.themeStatus);
  const os2SettingsData = useBuilderStore((s) => s.os2SettingsData);
  const os2HeaderGroup = useBuilderStore((s) => s.os2HeaderGroup);
  const os2FooterGroup = useBuilderStore((s) => s.os2FooterGroup);
  const os2PagesByKey = useBuilderStore((s) => s.os2PagesByKey);
  const activePageKey = useBuilderStore((s) => s.activePageKey);
  const navigation = useBuilderStore((s) => s.navigation);
  const sectionProps = useBuilderStore((s) => s.sectionProps);
  const globalBrand = useBuilderStore((s) => s.globalBrand);
  const fontFamily = useBuilderStore((s) => s.fontFamily);
  const selectedBlockId = useBuilderStore((s) => s.selectedBlockId);
  const selectedSectionId = useBuilderStore((s) => s.selectedSectionId);
  const selectedScope = useBuilderStore((s) => s.selectedScope);
  const selectedOS2Block = useBuilderStore((s) => s.selectedOS2Block);
  const previewDataMode = useBuilderStore((s) => s.previewDataMode);
  const showGrid = useBuilderStore((s) => s.showGrid);
  const snapEnabled = useBuilderStore((s) => s.snapEnabled);
  const gridSize = useBuilderStore((s) => s.gridSize);

  const hydrateOS2Theme = useBuilderStore((s) => s.hydrateOS2Theme);
  const switchOS2Page = useBuilderStore((s) => s.switchOS2Page);
  const setOS2ThemeStatus = useBuilderStore((s) => s.setOS2ThemeStatus);
  const setStoreInfo = useBuilderStore((s) => s.setStoreInfo);
  const setStoreCatalog = useBuilderStore((s) => s.setStoreCatalog);
  const setActiveBreakpoint = useBuilderStore((s) => s.setActiveBreakpoint);
  const setSelectedBlockId = useBuilderStore((s) => s.setSelectedBlockId);
  const setSelectedSectionId = useBuilderStore((s) => s.setSelectedSectionId);
  const setSelectedScope = useBuilderStore((s) => s.setSelectedScope);
  const setSelectedOS2Block = useBuilderStore((s) => s.setSelectedOS2Block);
  const setHoveredSectionId = useBuilderStore((s) => s.setHoveredSectionId);
  const setIsEditingText = useBuilderStore((s) => s.setIsEditingText);
  const setPreviewDataMode = useBuilderStore((s) => s.setPreviewDataMode);
  const setShowGrid = useBuilderStore((s) => s.setShowGrid);
  const setSnapEnabled = useBuilderStore((s) => s.setSnapEnabled);
  const setGridSize = useBuilderStore((s) => s.setGridSize);
  const setCanvasVisualScale = useBuilderStore((s) => s.setCanvasVisualScale);
  const addOS2Section = useBuilderStore((s) => s.addOS2Section);
  const moveOS2Section = useBuilderStore((s) => s.moveOS2Section);
  const duplicateOS2Section = useBuilderStore((s) => s.duplicateOS2Section);
  const toggleOS2SectionDisabled = useBuilderStore(
    (s) => s.toggleOS2SectionDisabled,
  );
  const removeOS2Section = useBuilderStore((s) => s.removeOS2Section);
  const moveOS2Block = useBuilderStore((s) => s.moveOS2Block);
  const duplicateOS2Block = useBuilderStore((s) => s.duplicateOS2Block);
  const toggleOS2BlockDisabled = useBuilderStore(
    (s) => s.toggleOS2BlockDisabled,
  );
  const removeOS2Block = useBuilderStore((s) => s.removeOS2Block);
  const updateOS2BlockSetting = useBuilderStore((s) => s.updateOS2BlockSetting);
  const updateOS2BlockStyle = useBuilderStore((s) => s.updateOS2BlockStyle);
  const updateSectionProp = useBuilderStore((s) => s.updateSectionProp);
  const addOS2CustomPage = useBuilderStore((s) => s.addOS2CustomPage);
  const updateOS2CustomPageMeta = useBuilderStore(
    (s) => s.updateOS2CustomPageMeta,
  );
  const removeOS2CustomPage = useBuilderStore((s) => s.removeOS2CustomPage);

  const {
    undo,
    redo,
    pastStates,
    futureStates,
    clear: clearHistory,
  } = useStore(useBuilderStore.temporal);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const pageMenuRef = useRef<HTMLDivElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  const scrollXRatioRef = useRef(0.5);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingChangeRef = useRef(false);
  const suppressNextChangeRef = useRef(false);
  const hydratedKeyRef = useRef<string | null>(null);

  const baseHeight = device === "desktop" ? 1800 : 812;
  const [contentHeight, setContentHeight] = useState(baseHeight);

  // Hydrate unified Zustand store from server OS 2.0 props
  useEffect(() => {
    const hydrateKey = `${storeThemeId}:${templateSlug}`;
    if (hydratedKeyRef.current === hydrateKey) return;
    hydratedKeyRef.current = hydrateKey;

    hydrateOS2Theme(
      {
        storeThemeId,
        themeName,
        themeStatus,
        templateSlug,
        settingsData: initialSettingsData,
        navigation: initialNavigation,
        headerGroup: initialHeaderGroup,
        footerGroup: initialFooterGroup,
        pages: initialPages,
      },
      manifest,
    );
    setStoreInfo(toBuilderStoreInfo(storeData));
    setStoreCatalog(catalog ?? null);
    clearHistory();
    const raf = requestAnimationFrame(() => setIsHydrated(true));
    return () => cancelAnimationFrame(raf);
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
    manifest,
    storeData,
    catalog,
    hydrateOS2Theme,
    setStoreInfo,
    setStoreCatalog,
    clearHistory,
  ]);

  // Keep storeInfo & storeCatalog synchronized if props change without storeThemeId changing
  useEffect(() => {
    setStoreInfo(toBuilderStoreInfo(storeData));
  }, [storeData, setStoreInfo]);

  useEffect(() => {
    setStoreCatalog(catalog ?? null);
  }, [catalog, setStoreCatalog]);

  // Load OS 2.0 React bundle lazily
  useEffect(() => {
    let active = true;
    loadOS2ThemeBundle(templateSlug).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [templateSlug]);

  // Initial mobile viewport detection (mount-only)
  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    const raf = requestAnimationFrame(() => {
      setDevice("mobile");
      setContentHeight(812);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    setActiveBreakpoint(device);
  }, [device, setActiveBreakpoint]);

  // Persist current OS 2.0 theme draft
  const saveNow = useCallback(
    async (silent = true): Promise<boolean> => {
      if (!isHydrated) return true;
      const state = useBuilderStore.getState();
      const packed = packFlatSlicesIntoOS2Containers(state, manifest);
      const activePageState = state.os2PagesByKey[state.activePageKey];
      const mergedPages = Object.values(state.os2PagesByKey).map((p) =>
        p.pageKey === state.activePageKey && activePageState
          ? { ...p, templateJson: packed.activePageTemplate }
          : p,
      );

      hasPendingChangeRef.current = false;
      setAutosaveStatus("saving");
      try {
        const res = await saveStoreThemeDraftAction(storeThemeId, {
          settingsData: packed.settingsData,
          navigation: packed.navigation,
          headerGroup: packed.headerGroup,
          footerGroup: packed.footerGroup,
          pages: mergedPages,
        });
        if (!res.success) {
          setAutosaveStatus("error");
          if (!silent) {
            showToast("Save failed", res.message, "error");
          }
          return false;
        }
        setAutosaveStatus("saved");
        if (!silent) {
          showToast("Draft saved", "All latest changes were saved.", "success");
        }
        return true;
      } catch {
        setAutosaveStatus("error");
        if (!silent) {
          showToast("Save failed", "Could not save draft right now.", "error");
        }
        return false;
      }
    },
    [isHydrated, manifest, showToast, storeThemeId],
  );

  const flushAutosave = useCallback(
    async (silent = true): Promise<boolean> => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return saveNow(silent);
    },
    [saveNow],
  );

  const flushIfPending = useCallback(async () => {
    if (!hasPendingChangeRef.current) return;
    await flushAutosave(true);
  }, [flushAutosave]);

  // 1500ms debounced OS 2.0 autosave listener on persisted slices
  useEffect(() => {
    if (!isHydrated) return;
    let prevFp = buildPersistedOS2Fingerprint();

    const unsubscribe = useBuilderStore.subscribe(() => {
      const nextFp = buildPersistedOS2Fingerprint();
      if (nextFp === prevFp) return;
      prevFp = nextFp;

      if (suppressNextChangeRef.current) {
        suppressNextChangeRef.current = false;
        return;
      }

      setAutosaveStatus("unsaved");
      hasPendingChangeRef.current = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void saveNow(true);
      }, DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isHydrated, saveNow]);

  const prevAutosaveStatusRef = useRef(autosaveStatus);
  useEffect(() => {
    if (
      autosaveStatus === "error" &&
      prevAutosaveStatusRef.current !== "error"
    ) {
      showToast(
        "Draft not saved",
        "Check your connection and make another edit to retry.",
        "error",
      );
    }
    prevAutosaveStatusRef.current = autosaveStatus;
  }, [autosaveStatus, showToast]);

  // Auto-open right Inspector on desktop when user picks a node/block/section
  const prevSelectionKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const selectionKey =
      selectedBlockId ??
      (selectedOS2Block
        ? `${selectedOS2Block.scope}:${selectedOS2Block.sectionId}:${selectedOS2Block.blockId}`
        : selectedSectionId ?? null);
    if (
      selectionKey &&
      selectionKey !== prevSelectionKeyRef.current &&
      typeof window !== "undefined" &&
      window.innerWidth >= 1024
    ) {
      const raf = requestAnimationFrame(() => setIsInspectorOpen(true));
      prevSelectionKeyRef.current = selectionKey;
      return () => cancelAnimationFrame(raf);
    }
    prevSelectionKeyRef.current = selectionKey;
  }, [selectedBlockId, selectedOS2Block, selectedSectionId]);

  // Dismiss dropdown menus on outside click or Escape
  useEffect(() => {
    if (!isPageMenuOpen && !isZoomMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        isPageMenuOpen &&
        pageMenuRef.current &&
        !pageMenuRef.current.contains(target)
      ) {
        setIsPageMenuOpen(false);
      }
      if (
        isZoomMenuOpen &&
        zoomMenuRef.current &&
        !zoomMenuRef.current.contains(target)
      ) {
        setIsZoomMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPageMenuOpen(false);
        setIsZoomMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPageMenuOpen, isZoomMenuOpen]);

  // Canvas Scaling & ResizeObserver
  const visualBaseWidth =
    device === "desktop" ? BUILDER_CANVAS_WIDTH : MOBILE_DESIGN_WIDTH;
  const logicalCanvasWidth =
    device === "desktop" ? DESIGN_WIDTH : MOBILE_DESIGN_WIDTH;
  const designToCanvasScale =
    device === "desktop" ? BUILDER_CANVAS_SCALE : 1;

  useEffect(() => {
    if (!canvasRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContentHeight(
          Math.max(600 / designToCanvasScale, entry.target.scrollHeight),
        );
      }
    });
    observer.observe(canvasRef.current);
    return () => observer.disconnect();
  }, [designToCanvasScale, activePageKey, device]);

  useEffect(() => {
    const handleResize = () => {
      if (!workspaceRef.current) return;
      const { clientWidth } = workspaceRef.current;
      const padding = clientWidth < 640 ? 24 : 56;
      const availWidth = Math.max(clientWidth - padding, 220);
      if (zoom === "fit") {
        const zoomW = (availWidth / visualBaseWidth) * 100;
        setCalculatedZoom(Math.max(25, Math.min(Math.floor(zoomW), 100)));
      } else {
        setCalculatedZoom(zoom);
      }
    };
    handleResize();
    const observer = new ResizeObserver(handleResize);
    if (workspaceRef.current) observer.observe(workspaceRef.current);
    return () => observer.disconnect();
  }, [zoom, device, visualBaseWidth]);

  const zoomRatio = calculatedZoom / 100;
  const totalVisualScale = designToCanvasScale * zoomRatio;

  const handleWorkspaceScroll = useCallback(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const maxL = el.scrollWidth - el.clientWidth;
    scrollXRatioRef.current = maxL > 2 ? el.scrollLeft / maxL : 0.5;
  }, []);

  useLayoutEffect(() => {
    const el = workspaceRef.current;
    if (!el) return;
    const maxL = el.scrollWidth - el.clientWidth;
    if (maxL > 0) {
      el.scrollLeft = Math.round(maxL * scrollXRatioRef.current);
    }
  }, [calculatedZoom, zoom, device, visualBaseWidth]);

  useEffect(() => {
    setCanvasVisualScale(totalVisualScale);
  }, [totalVisualScale, setCanvasVisualScale]);

  const handleDeviceChange = useCallback((nextDevice: "desktop" | "mobile") => {
    setDevice(nextDevice);
    setContentHeight(nextDevice === "desktop" ? 1800 : 812);
  }, []);

  const handleZoomOut = useCallback(() => {
    if (zoom === "fit") {
      const nearest =
        [...ZOOM_PRESETS].reverse().find((p) => p < calculatedZoom) || 25;
      setZoom(nearest);
    } else {
      const currentIndex = ZOOM_PRESETS.indexOf(zoom);
      if (currentIndex > 0) setZoom(ZOOM_PRESETS[currentIndex - 1]);
    }
  }, [zoom, calculatedZoom]);

  const handleZoomIn = useCallback(() => {
    if (zoom === "fit") {
      const nearest = ZOOM_PRESETS.find((p) => p > calculatedZoom) || 150;
      setZoom(nearest);
    } else {
      const currentIndex = ZOOM_PRESETS.indexOf(zoom);
      if (currentIndex < ZOOM_PRESETS.length - 1) {
        setZoom(ZOOM_PRESETS[currentIndex + 1]);
      }
    }
  }, [zoom, calculatedZoom]);

  const handleManualSave = useCallback(() => {
    void flushAutosave(false);
  }, [flushAutosave]);

  useBuilderShortcuts({
    onUndo: () => {
      if (pastStates.length > 0) undo();
    },
    onRedo: () => {
      if (futureStates.length > 0) redo();
    },
    onSave: handleManualSave,
    onZoomIn: handleZoomIn,
    onZoomOut: handleZoomOut,
    onZoomFit: () => setZoom("fit"),
  });

  const openInspector = useCallback(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setIsInspectorOpen(true);
    } else {
      setMobileSheet("inspector");
    }
  }, []);

  const openMobileSheet = useCallback((next: MobileSheetTab | null) => {
    setMobileSheet(next);
    if (!next) setMobileSheetExpanded(false);
  }, []);

  const handleToggleDesktopTool = (id: BuilderToolId) => {
    setActiveTool((prev) => (prev === id ? null : id));
  };

  // Switch between standard & custom OS 2.0 pages cleanly in-store
  const handleSelectPage = useCallback(
    (nextPageKey: string) => {
      if (nextPageKey === useBuilderStore.getState().activePageKey) {
        setIsPageMenuOpen(false);
        return;
      }
      if (!hasPendingChangeRef.current) {
        suppressNextChangeRef.current = true;
      }
      setContentHeight(device === "desktop" ? 1800 : 812);
      switchOS2Page(nextPageKey, manifest);
      setIsPageMenuOpen(false);
    },
    [device, manifest, switchOS2Page],
  );

  const handleNavigateInEditor = useCallback(
    (href: string) => {
      const normalized = href.split("?")[0].trim() || "/";
      if (normalized === "/") {
        handleSelectPage("home");
      } else if (normalized === "/about") {
        handleSelectPage("about");
      } else if (normalized === "/categories") {
        handleSelectPage("categories-index");
      } else if (normalized.startsWith("/categories/")) {
        handleSelectPage("category-detail");
      } else if (
        normalized.startsWith("/p/") ||
        normalized.startsWith("/product/")
      ) {
        handleSelectPage("product-detail");
      } else if (normalized.startsWith("/pages/")) {
        const slug = normalized.slice("/pages/".length).split("/")[0];
        const match = useBuilderStore.getState().os2PagesByKey[`page:${slug}`];
        if (match) handleSelectPage(match.pageKey);
      }
    },
    [handleSelectPage],
  );

  // Publishing, Rollback & Custom Pages
  const handlePublishClick = () => {
    if (isProTemplate && !hasProAccess) {
      setUpgradeModalOpen(true);
      return;
    }
    setPublishConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    setPublishing(true);
    try {
      const saved = await flushAutosave(true);
      if (!saved) {
        showToast(
          "Save before publish failed",
          "Could not persist latest draft changes before publishing.",
          "error",
        );
        return;
      }
      const res = await publishThemeAction(storeThemeId);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setPublishConfirmOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Publish failed", res.message, "error");
        return;
      }
      setOS2ThemeStatus("PUBLISHED");
      setPublishConfirmOpen(false);
      showToast(
        "Storefront published",
        "Your live store has been updated with a new snapshot.",
        "success",
      );
    } finally {
      setPublishing(false);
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
    showToast("Version restored", "Reloading studio state…", "success");
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleCreateCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPage(true);
    try {
      await flushIfPending();
      const res = await createCustomThemePageAction(storeThemeId, {
        title: newPageTitle,
        slug: newPageSlug,
      });
      if (!res.success) {
        showToast("Could not create page", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      addOS2CustomPage({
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
      setIsPageMenuOpen(false);
      showToast("Custom page created", res.page.route, "success");
    } finally {
      setCreatingPage(false);
    }
  };

  const handleToggleCustomPagePublished = async (
    pageKey: string,
    nextPublished: boolean,
  ) => {
    await flushIfPending();
    const res = await updateCustomThemePageAction(storeThemeId, pageKey, {
      isPublished: nextPublished,
    });
    if (!res.success) {
      showToast("Update failed", res.message, "error");
      return;
    }
    suppressNextChangeRef.current = true;
    updateOS2CustomPageMeta(pageKey, { isPublished: nextPublished });
    showToast(
      nextPublished ? "Page published" : "Page set to draft",
      undefined,
      "success",
    );
  };

  const handleDeleteCustomPage = async (pageKey: string) => {
    await flushIfPending();
    const res = await deleteCustomThemePageAction(storeThemeId, pageKey);
    if (!res.success) {
      showToast("Delete failed", res.message, "error");
      return;
    }
    suppressNextChangeRef.current = true;
    removeOS2CustomPage(pageKey);
    showToast("Page deleted", undefined, "success");
  };

  // Ordered Pages & Route Metadata
  const orderedPages = useMemo(() => {
    const list = Object.values(os2PagesByKey);
    const stdOrder = [
      "home",
      "about",
      "categories-index",
      "category-detail",
      "product-detail",
    ];
    return [...list].sort((a, b) => {
      const ia = stdOrder.indexOf(a.pageKey);
      const ib = stdOrder.indexOf(b.pageKey);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [os2PagesByKey]);

  const customPages = useMemo(
    () => orderedPages.filter((p) => p.isCustom),
    [orderedPages],
  );
  const customPageRoutes = useMemo(
    () => customPages.map((p) => ({ label: p.title, href: p.route })),
    [customPages],
  );

  const activePage = os2PagesByKey[activePageKey];
  const activePageIsCustom = activePage?.isCustom;
  const activePageTitle = activePage?.title;
  const activePageTemplate = activePage?.templateJson ?? EMPTY_OS2_CONTAINER;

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
          products:
            catProducts.length > 0 ? catProducts : PREVIEW_SAMPLE_PRODUCTS,
        };
      }
      return {
        kind: "category",
        category: {
          name: "Featured Collection",
          description: "Preview category items.",
        },
        products: PREVIEW_SAMPLE_PRODUCTS,
      };
    }

    if (activePageIsCustom) {
      return {
        kind: "custom-page",
        title: activePageTitle ?? "Custom Page",
        slug: activePageKey.replace(/^page:/, ""),
      };
    }

    return { kind: "none" };
  }, [activePageKey, activePageIsCustom, activePageTitle, catalog]);

  const mergedSettingsData: Record<string, unknown> = {
    ...os2SettingsData,
    ...globalBrand,
  };

  const extraFlatFonts = Object.values(fontFamily).filter(
    (f): f is string => typeof f === "string" && f.length > 0,
  );
  const builderFontsHref = buildGoogleFontsHref([
    ...collectOS2GoogleFonts(
      mergedSettingsData,
      [os2HeaderGroup, activePageTemplate, os2FooterGroup],
      manifest.googleFonts,
    ),
    ...extraFlatFonts,
  ]);

  const activeRoute = activePage?.route || "/";
  const cleanPreviewPath =
    activeRoute.includes("[") || activeRoute === "/" ? "" : activeRoute;
  const previewHref = storeSlug
    ? `/${encodeURIComponent(storeSlug)}${cleanPreviewPath}?previewThemeId=${encodeURIComponent(storeThemeId)}`
    : null;

  const resolveScopeForSection = (sectionId: string): OS2Scope => {
    if (os2HeaderGroup.sections[sectionId]) return "header";
    if (os2FooterGroup.sections[sectionId]) return "footer";
    return "page";
  };

  const selectedTarget: OS2SelectionTarget | null = selectedOS2Block
    ? {
        scope: selectedOS2Block.scope,
        sectionId: selectedOS2Block.sectionId,
        blockId: selectedOS2Block.blockId,
      }
    : selectedSectionId
      ? {
          scope: selectedScope ?? resolveScopeForSection(selectedSectionId),
          sectionId: selectedSectionId,
        }
      : null;

  const renderToolBody = (tool: BuilderToolId, isMobile: boolean) => {
    switch (tool) {
      case "sections":
        return (
          <div className="p-4">
            <SectionsLayersPanel
              activePage={activePageKey}
              onInspectSelection={openInspector}
              onOpenOS2InsertModal={(scope, idx) =>
                setInsertTarget({ scope, insertAfterIndex: idx })
              }
            />
          </div>
        );
      case "elements":
        return (
          <div className="p-4">
            <ElementsPanel
              activePage={activePageKey}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "text":
        return (
          <div className="p-4">
            <TextPanel
              activePage={activePageKey}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "media":
        return (
          <div className="p-4">
            <MediaPanel activePage={activePageKey} />
          </div>
        );
      case "theme":
        return (
          <div className="p-4 space-y-6">
            <BrandSettings />
            {(manifest.presets?.length ||
              manifest.settingsSchema.some((g) => g.settings.length > 0)) && (
              <div className="pt-4 border-t border-[var(--dash-border)]">
                <OS2ThemeSettingsPanel
                  manifest={manifest}
                  excludeBrandKeys={true}
                />
              </div>
            )}
          </div>
        );
      case "settings":
        return (
          <div className="p-4 space-y-6">
            <PagesPanel
              activePage={activePageKey}
              setActivePage={handleSelectPage}
              onAfterSelectPage={
                isMobile ? () => openMobileSheet(null) : undefined
              }
              customPages={customPages}
              onCreateCustomPage={() => setCustomPageModalOpen(true)}
              onToggleCustomPagePublished={handleToggleCustomPagePublished}
              onDeleteCustomPage={handleDeleteCustomPage}
              storeThemeId={storeThemeId}
              onOS2Rollback={handleRollback}
            />

            <div className="pt-4 border-t border-[var(--dash-border)] space-y-4">
              <p className="dash-overline">Canvas &amp; Precision</p>

              {/* Viewport Switcher */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                  Viewport Preview
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                  <button
                    type="button"
                    onClick={() => handleDeviceChange("mobile")}
                    className={`h-11 lg:h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-[12.5px] lg:text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                      device === "mobile"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                        : "text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    <SmartphoneIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                    <span>Mobile (375px)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeviceChange("desktop")}
                    className={`h-11 lg:h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-[12.5px] lg:text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                      device === "desktop"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                        : "text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    <MonitorIcon className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                    <span>Desktop</span>
                  </button>
                </div>
              </div>

              {/* Zoom Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                    Zoom Level
                  </span>
                  <span className="text-[11px] font-medium tabular-nums text-[var(--dash-ink-secondary)]">
                    {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${zoom}%`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {(["fit", 50, 75, 100, 125] as const).map((preset) => {
                    const active = zoom === preset;
                    return (
                      <button
                        key={String(preset)}
                        type="button"
                        onClick={() => setZoom(preset)}
                        className={`h-11 lg:h-8 rounded-lg border text-[12px] lg:text-[11px] font-medium tabular-nums active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                          active
                            ? "border-[var(--dash-brand)] bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                            : "border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)]"
                        }`}
                      >
                        {preset === "fit" ? "Fit" : `${preset}%`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Catalog Data Mode */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                  Catalog Preview Data
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                  {(
                    [
                      { id: "live", label: "Live Store" },
                      { id: "sample", label: "Sample Data" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreviewDataMode(opt.id)}
                      className={`h-11 lg:h-8 rounded-lg text-[12.5px] lg:text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                        previewDataMode === opt.id
                          ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                          : "text-[var(--dash-ink-secondary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Column Grid, Snap & Step */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowGrid(!showGrid)}
                  className="w-full h-11 lg:h-9 flex items-center justify-between px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[12.5px] lg:text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-transform"
                >
                  <span className="inline-flex items-center gap-2">
                    <SquareDashedIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    <span>Column Layout Grid</span>
                  </span>
                  <span
                    className={
                      showGrid
                        ? "text-[var(--dash-brand)]"
                        : "text-[var(--dash-ink-tertiary)]"
                    }
                  >
                    {showGrid ? "Visible" : "Hidden"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSnapEnabled(!snapEnabled)}
                  className="w-full h-11 lg:h-9 flex items-center justify-between px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] text-[12.5px] lg:text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-transform"
                >
                  <span className="inline-flex items-center gap-2">
                    <MoveIcon className="w-4 h-4 text-[var(--dash-ink-tertiary)]" />
                    <span>Magnetic Snapping</span>
                  </span>
                  <span
                    className={
                      snapEnabled
                        ? "text-[var(--dash-brand)]"
                        : "text-[var(--dash-ink-tertiary)]"
                    }
                  >
                    {snapEnabled ? "On" : "Off"}
                  </span>
                </button>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-medium text-[var(--dash-ink-tertiary)]">
                    Snap Grid Step
                  </span>
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
                    {([4, 8, 16] as const).map((step) => (
                      <button
                        key={step}
                        type="button"
                        onClick={() => setGridSize(step)}
                        className={`h-8 lg:h-6 px-2.5 lg:px-2 rounded-md text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                          gridSize === step
                            ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                            : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                        }`}
                      >
                        {step}px
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Draft Status, Save & Storefront Preview */}
              <div className="p-3.5 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <AutosaveIndicator status={autosaveStatus} />
                  <button
                    type="button"
                    onClick={handleManualSave}
                    className="h-10 lg:h-8 px-3 rounded-lg bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] text-[12px] font-medium text-[var(--dash-ink)] inline-flex items-center gap-1.5 active:scale-[0.96] transition-transform"
                  >
                    <SaveIcon className="w-3.5 h-3.5" />
                    <span>Save draft now</span>
                  </button>
                </div>

                {previewHref && (
                  <Link
                    href={previewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void flushIfPending();
                    }}
                    className="w-full h-11 lg:h-9 px-3 rounded-xl border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[12.5px] lg:text-[12px] font-medium text-[var(--dash-ink)] hover:border-[var(--dash-border-strong)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-[border-color,transform] duration-150"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                    <span>Open Storefront Preview</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
    }
  };

  const hasSelection = Boolean(
    selectedBlockId || selectedOS2Block || selectedSectionId,
  );
  const activeToolMeta = activeTool
    ? TOOL_RAIL_ITEMS.find((item) => item.id === activeTool)
    : null;
  const inspectorHeaderTitle =
    selectedBlockId || selectedOS2Block
      ? "Element Properties"
      : selectedSectionId
        ? "Section Settings"
        : "Inspector";
  const mobileSheetTitle =
    mobileSheet === "inspector"
      ? inspectorHeaderTitle
      : (TOOL_RAIL_ITEMS.find((item) => item.id === mobileSheet)?.title ??
        "Studio Tools");

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[var(--dash-canvas)] text-[var(--dash-ink)] font-sans">
      {builderFontsHref && (
        <link rel="stylesheet" href={builderFontsHref} precedence="default" />
      )}

      {/* ── COMPACT CANVA-INSPIRED TOP BAR ── */}
      <header className="flex-none h-14 sm:h-12 bg-[var(--dash-surface)] border-b border-[var(--dash-border)] flex items-center justify-between gap-2 px-2.5 sm:px-3.5 z-40">
        {/* Left: Exit + Page Selector + Theme Pill */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 md:flex-initial">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            title="Back to templates"
            aria-label="Back to templates"
            className="relative after:content-[''] after:absolute after:-inset-0.5 w-10 h-10 -ml-1 sm:ml-0 sm:w-auto sm:h-8 sm:px-2.5 rounded-full inline-flex items-center justify-center sm:justify-start gap-1.5 text-[12px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <ArrowLeftIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </Link>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border)] shrink-0" />

          {/* Page Dropdown */}
          <div ref={pageMenuRef} className="relative min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => {
                setIsPageMenuOpen((p) => !p);
                setIsZoomMenuOpen(false);
              }}
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 h-10 sm:h-8 max-w-full px-2.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-border-strong)] inline-flex items-center gap-1.5 text-[12.5px] sm:text-[12px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[border-color,transform] duration-150"
            >
              <span
                title={AUTOSAVE_COPY[autosaveStatus]}
                className={`xl:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  autosaveStatus === "saving" || autosaveStatus === "unsaved"
                    ? "animate-pulse"
                    : ""
                }`}
                style={{ backgroundColor: AUTOSAVE_DOT_COLOR[autosaveStatus] }}
              />
              <span className="truncate max-w-[92px] sm:max-w-[130px]">
                {activePageTitle ?? "Home"}
              </span>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
            </button>

            {isPageMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 max-w-[calc(100vw-20px)] p-1.5 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                {orderedPages.map((page) => {
                  const active = page.pageKey === activePageKey;
                  return (
                    <div
                      key={page.pageKey}
                      className={`flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 sm:py-1.5 transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-medium"
                          : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPage(page.pageKey)}
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-[12.5px] sm:text-[12px] truncate">
                          {page.title}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--dash-ink-tertiary)] shrink-0">
                          {page.route}
                        </span>
                      </button>
                      {page.isCustom ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomPage(page.pageKey)}
                          aria-label={`Delete ${page.title}`}
                          className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] shrink-0 cursor-pointer"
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
                      setIsPageMenuOpen(false);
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

          <div className="hidden xl:inline-flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[11px] text-[var(--dash-ink-tertiary)] truncate max-w-[140px]">
              {themeName || manifest.name}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold text-white shrink-0 ${
                currentStatus === "PUBLISHED" ? "bg-[#15803D]" : "bg-[#0F0E0D]"
              }`}
            >
              {currentStatus === "PUBLISHED" ? "Live" : "Draft"}
            </span>
          </div>
        </div>

        {/* Center: Breakpoint + Zoom + Precision Toggles */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          {/* Breakpoint switcher */}
          <div className="flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <button
              type="button"
              title="Desktop viewport (1920px)"
              onClick={() => handleDeviceChange("desktop")}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                device === "desktop"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <MonitorIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Desktop</span>
            </button>
            <button
              type="button"
              title="Mobile viewport (375px)"
              onClick={() => handleDeviceChange("mobile")}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                device === "mobile"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                  : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <SmartphoneIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Mobile</span>
            </button>
          </div>

          {/* Zoom Controls */}
          <div
            ref={zoomMenuRef}
            className="flex items-center h-8 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] px-1 relative"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-6 h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            >
              <MinusIcon className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsZoomMenuOpen((z) => !z);
                setIsPageMenuOpen(false);
              }}
              className="px-1.5 text-[11px] font-medium tabular-nums text-[var(--dash-ink)]"
            >
              {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${zoom}%`}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-6 h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
            >
              <PlusIcon className="w-3 h-3" />
            </button>

            {isZoomMenuOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-28 p-1 rounded-2xl bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom("fit");
                    setIsZoomMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-xl text-[11.5px] text-left ${
                    zoom === "fit"
                      ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-medium"
                      : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  Fit to screen
                </button>
                {ZOOM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setZoom(preset);
                      setIsZoomMenuOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-xl text-[11.5px] text-left tabular-nums ${
                      zoom === preset
                        ? "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] font-medium"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Precision Grid & Snap */}
          <div className="hidden lg:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowGrid(!showGrid)}
              title="Toggle column grid (G)"
              className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                showGrid
                  ? "text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                  : "text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <SquareDashedIcon className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Grid</span>
            </button>

            <button
              type="button"
              onClick={() => setSnapEnabled(!snapEnabled)}
              title="Toggle magnetic snapping"
              className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                snapEnabled
                  ? "text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                  : "text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <MoveIcon className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Snap</span>
            </button>
          </div>

          {/* Live / Sample Catalog Data */}
          <div
            className="hidden xl:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]"
            title="Switch between your live store products and sample preview items"
          >
            {(["live", "sample"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDataMode(mode)}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium capitalize transition-colors duration-150 ${
                  previewDataMode === mode
                    ? "bg-[var(--dash-surface)] text-[var(--dash-brand)] shadow-xs"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Autosave, Undo/Redo, Mobile Device Toggle, Preview, Inspect, Publish */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden xl:block mr-0.5">
            <AutosaveIndicator status={autosaveStatus} />
          </div>

          {/* Grouped Undo / Redo Pill */}
          <div className="inline-flex items-center h-10 sm:h-8 p-0.5 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)]">
            <button
              type="button"
              disabled={!mounted || pastStates.length === 0}
              onClick={() => undo()}
              title="Undo (Cmd/Ctrl + Z)"
              aria-label="Undo"
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 w-9 h-9 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <UndoIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
            <span
              className="w-px h-4 sm:h-3.5 bg-[var(--dash-border)]"
              aria-hidden="true"
            />
            <button
              type="button"
              disabled={!mounted || futureStates.length === 0}
              onClick={() => redo()}
              title="Redo (Cmd/Ctrl + Shift + Z)"
              aria-label="Redo"
              className="relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 w-9 h-9 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <RedoIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            </button>
          </div>

          {/* 1-tap Mobile/Tablet Viewport Toggle */}
          <button
            type="button"
            onClick={() =>
              handleDeviceChange(device === "mobile" ? "desktop" : "mobile")
            }
            aria-label={
              device === "mobile"
                ? "Switch to desktop preview"
                : "Switch to mobile preview"
            }
            title={
              device === "mobile"
                ? "Viewing Mobile (tap for Desktop)"
                : "Viewing Desktop (tap for Mobile)"
            }
            className={`md:hidden relative after:content-[''] after:absolute after:-inset-0.5 w-10 h-10 sm:w-8 sm:h-8 rounded-full border inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              device === "mobile"
                ? "bg-[var(--dash-surface-subtle)] border-[var(--dash-border)] text-[var(--dash-ink-secondary)]"
                : "bg-[var(--dash-brand-soft)] border-[var(--dash-brand-border)] text-[var(--dash-brand)]"
            }`}
          >
            {device === "mobile" ? (
              <SmartphoneIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            ) : (
              <MonitorIcon className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            )}
          </button>

          {previewHref && (
            <Link
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                void flushIfPending();
              }}
              aria-label="Preview live storefront draft"
              title="Preview live storefront draft in new tab"
              className="hidden sm:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:border-[var(--dash-border-strong)] items-center gap-1.5 text-[12px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              <span>Preview</span>
            </Link>
          )}

          {/* Desktop Inspector Collapse/Expand Toggle */}
          <button
            type="button"
            onClick={() => setIsInspectorOpen((v) => !v)}
            aria-label="Toggle inspector"
            aria-expanded={isInspectorOpen}
            title={
              isInspectorOpen
                ? "Hide property inspector"
                : "Show property inspector"
            }
            className={`relative hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[12px] font-medium active:scale-[0.96] transition-[color,border-color,transform] duration-150 ${
              isInspectorOpen
                ? "text-[var(--dash-brand)] border-[var(--dash-brand-border)]"
                : "text-[var(--dash-ink-secondary)] border-[var(--dash-border)] hover:text-[var(--dash-ink)]"
            }`}
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Inspect</span>
            {!isInspectorOpen && hasSelection && (
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--dash-brand)] shrink-0" />
            )}
          </button>

          {/* OS 2.0 Publish Button */}
          <button
            type="button"
            disabled={publishing}
            onClick={handlePublishClick}
            className="dash-btn-primary shadow-none relative after:content-[''] after:absolute after:-inset-y-0.5 after:inset-x-0 h-10 sm:h-8 px-3.5 rounded-full inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-55 disabled:cursor-not-allowed"
          >
            {publishing ? (
              <Loader2Icon
                className="w-3.5 h-3.5 animate-spin"
                strokeWidth={1.75}
              />
            ) : isProTemplate && !hasProAccess ? (
              <LockIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <SaveIcon
                className="hidden sm:block w-3.5 h-3.5"
                strokeWidth={1.75}
              />
            )}
            <span className="text-[12.5px] sm:text-[12px] font-medium">
              {publishing
                ? "Publishing…"
                : isProTemplate && !hasProAccess
                  ? "Upgrade"
                  : currentStatus === "PUBLISHED"
                    ? "Republish"
                    : "Publish"}
            </span>
          </button>
        </div>
      </header>

      {/* ── MAIN WORKBENCH ── */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Canva-Inspired Slim Icon Rail + Collapsible Tool Drawer */}
        <div className="hidden lg:flex shrink-0 min-h-0">
          <nav
            aria-label="Desktop studio tools"
            className="w-[68px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border)] py-2.5 px-1.5 flex flex-col items-center gap-1 overflow-y-auto"
          >
            {TOOL_RAIL_ITEMS.map(({ id, label, title, icon: Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  onClick={() => handleToggleDesktopTool(id)}
                  className={`relative w-[54px] h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                    active
                      ? "text-[var(--dash-brand)]"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[var(--dash-brand)]" />
                  )}
                  <Icon className="w-[18px] h-[18px]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <aside
            aria-hidden={!activeTool}
            className={`shrink-0 bg-[var(--dash-surface)] flex flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
              activeTool
                ? "w-[304px] border-r border-[var(--dash-border)]"
                : "w-0 border-r-0 pointer-events-none"
            }`}
          >
            {activeToolMeta && (
              <div className="w-[304px] h-full flex flex-col min-h-0">
                <div className="h-11 px-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0">
                  <span className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                    {activeToolMeta.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    aria-label="Collapse tool drawer"
                    title="Collapse tool drawer"
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {renderToolBody(activeTool!, false)}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Center Dot-Grid Precision Canvas */}
        <div className="flex-1 min-w-0 min-h-0 relative flex flex-col">
          <div className="pointer-events-none absolute top-2.5 sm:top-3 inset-x-0 z-[60] flex justify-center px-3">
            <FloatingQuickBar onOpenInspector={openInspector} />
          </div>

          <main
            ref={workspaceRef}
            onScroll={handleWorkspaceScroll}
            onClick={() => {
              setSelectedBlockId(null);
              setSelectedSectionId(null);
              setSelectedOS2Block(null);
              setSelectedScope(null);
              setIsEditingText(false);
            }}
            className="flex-1 min-w-0 min-h-0 overflow-auto relative bg-[var(--dash-canvas)]"
            style={{
              backgroundImage:
                "radial-gradient(var(--dash-border-strong) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <div
              className={`min-h-full min-w-full w-max flex items-start ${
                zoom === "fit"
                  ? "px-3 py-5 sm:px-7 sm:py-10"
                  : "px-16 py-14 sm:px-32 sm:py-24"
              }`}
            >
              <div
                className="relative mx-auto shrink-0 bg-white border border-[var(--dash-border-strong)] shadow-[0_18px_48px_-14px_rgba(15,14,13,0.16)] overflow-hidden"
                style={{
                  width: `${visualBaseWidth * zoomRatio}px`,
                  height: `${contentHeight * totalVisualScale}px`,
                  borderRadius: device === "mobile" ? "24px" : "8px",
                }}
              >
                <div
                  id="builder-canvas"
                  ref={canvasRef}
                  onClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onAuxClickCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onKeyDownCapture={(e) => {
                    if (e.key !== "Enter") return;
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    if (target.closest("a[href], area[href]")) {
                      e.preventDefault();
                    }
                  }}
                  onSubmitCapture={(e) => {
                    const target = e.target as HTMLElement | null;
                    if (!target || target.closest('[data-builder-ui="true"]')) {
                      return;
                    }
                    e.preventDefault();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.target === e.currentTarget) {
                      setSelectedBlockId(null);
                      setSelectedSectionId(null);
                      setSelectedOS2Block(null);
                      setSelectedScope(null);
                      setIsEditingText(false);
                    }
                  }}
                  className="relative origin-top-left bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] @container"
                  style={
                    {
                      width: `${logicalCanvasWidth}px`,
                      minHeight: `${baseHeight}px`,
                      transform: `scale(${totalVisualScale})`,
                      "--canvas-scale": String(totalVisualScale),
                      "--brand-primary": globalBrand.primaryColor,
                      "--brand-secondary": globalBrand.secondaryColor,
                      "--brand-bg": globalBrand.backgroundColor,
                      "--brand-text": globalBrand.textColor,
                      "--brand-radius": resolveBorderRadius(
                        globalBrand.borderRadius,
                      ),
                      "--primary-color": globalBrand.primaryColor,
                      "--color-brand-primary": globalBrand.primaryColor,
                      "--color-brand-secondary": globalBrand.secondaryColor,
                      "--color-bg-primary": globalBrand.backgroundColor,
                      "--color-text-primary": globalBrand.textColor,
                      "--font-heading": globalBrand.headingFont,
                      "--font-body": globalBrand.bodyFont,
                      "--radius-storefront": resolveBorderRadius(
                        globalBrand.borderRadius,
                      ),
                      "--navbar-height": resolveNavbarHeight(
                        globalBrand.navbarHeight,
                      ),
                      fontFamily: globalBrand.bodyFont,
                    } as React.CSSProperties
                  }
                >
                  <SnapLinesOverlay />

                  {!bundle || !activePage ? (
                    <div className="min-h-[520px] flex flex-col items-center justify-center gap-2.5 text-[var(--dash-ink-tertiary)]">
                      <Loader2Icon className="w-5 h-5 animate-spin text-[var(--dash-brand)]" />
                      <span className="text-[12px] font-medium">
                        Loading template canvas…
                      </span>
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
                        settingsData={mergedSettingsData}
                        headerGroup={os2HeaderGroup}
                        pageTemplate={activePageTemplate}
                        footerGroup={os2FooterGroup}
                        routeEntity={routeEntity}
                        isPreview={true}
                        editorContext={{
                          isDesignMode: true,
                          previewDataMode,
                          activeSectionProps: sectionProps,
                          selectedSubSectionId: selectedSectionId,
                          onSelectSubSection: (subId) => {
                            setSelectedSectionId(subId);
                          },
                          canvasVisualScale: totalVisualScale,
                          renderCanvasText: EditableText,
                          renderCanvasButton: EditableButton,
                          renderCanvasIcon: EditableIcon,
                          selectedTarget,
                          hoveredTarget: hoveredTargetState,
                          onSelectTarget: (target) => {
                            if (!target) {
                              setSelectedSectionId(null);
                              setSelectedBlockId(null);
                              setSelectedOS2Block(null);
                              setSelectedScope(null);
                              setIsEditingText(false);
                              return;
                            }
                            if (target.blockId) {
                              setSelectedOS2Block({
                                scope: target.scope,
                                sectionId: target.sectionId,
                                blockId: target.blockId,
                              });
                            } else {
                              setSelectedSectionId(target.sectionId);
                              setSelectedScope(target.scope);
                            }
                          },
                          onHoverTarget: (target) => {
                            setHoveredTargetState(target);
                            setHoveredSectionId(
                              target && !target.blockId
                                ? target.sectionId
                                : null,
                            );
                          },
                          onMoveSection: (scope, sectionId, dir) => {
                            const container =
                              scope === "header"
                                ? os2HeaderGroup
                                : scope === "footer"
                                  ? os2FooterGroup
                                  : activePageTemplate;
                            const idx = container.order.indexOf(sectionId);
                            if (idx !== -1) {
                              moveOS2Section(scope, idx, idx + dir);
                            }
                          },
                          onReorderSection: (scope, fromIndex, toIndex) => {
                            moveOS2Section(scope, fromIndex, toIndex);
                          },
                          onDuplicateSection: (scope, sectionId) => {
                            duplicateOS2Section(scope, sectionId, manifest);
                          },
                          onToggleSectionDisabled: (scope, sectionId) => {
                            toggleOS2SectionDisabled(scope, sectionId);
                          },
                          onDeleteSection: (scope, sectionId) => {
                            removeOS2Section(scope, sectionId);
                          },
                          onOpenInsertModal: (scope, insertAfterIndex) => {
                            setInsertTarget({ scope, insertAfterIndex });
                          },
                          onDropNewSection: (
                            scope,
                            sectionType,
                            insertAfterIndex,
                          ) => {
                            const schema = manifest.os2Sections[sectionType];
                            if (schema) {
                              addOS2Section(scope, schema, insertAfterIndex);
                            }
                          },
                          onUpdateSectionSetting: (
                            _scope,
                            sectionId,
                            key,
                            value,
                          ) => {
                            updateSectionProp(sectionId, key, value);
                          },
                          onReorderBlock: (
                            scope,
                            sectionId,
                            fromIndex,
                            toIndex,
                          ) => {
                            moveOS2Block(scope, sectionId, fromIndex, toIndex);
                          },
                          onDuplicateBlock: (scope, sectionId, blockId) => {
                            duplicateOS2Block(scope, sectionId, blockId);
                          },
                          onDeleteBlock: (scope, sectionId, blockId) => {
                            removeOS2Block(scope, sectionId, blockId);
                          },
                          onToggleBlockDisabled: (
                            scope,
                            sectionId,
                            blockId,
                          ) => {
                            toggleOS2BlockDisabled(scope, sectionId, blockId);
                          },
                          onUpdateBlockSetting: (
                            scope,
                            sectionId,
                            blockId,
                            key,
                            value,
                          ) => {
                            updateOS2BlockSetting(
                              scope,
                              sectionId,
                              blockId,
                              key,
                              value,
                            );
                          },
                          onUpdateBlockStyle: (
                            scope,
                            sectionId,
                            blockId,
                            patch,
                          ) => {
                            updateOS2BlockStyle(
                              scope,
                              sectionId,
                              blockId,
                              patch,
                            );
                          },
                          onNavigateInEditor: handleNavigateInEditor,
                        }}
                      />
                    </StorefrontRoutingProvider>
                  )}
                </div>
              </div>
            </div>
          </main>
        </div>

        {/* Right Collapsible Property Inspector (Desktop) */}
        <aside
          aria-hidden={!isInspectorOpen}
          className={`hidden lg:flex shrink-0 bg-[var(--dash-surface)] flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
            isInspectorOpen
              ? "w-[304px] border-l border-[var(--dash-border)]"
              : "w-0 border-l-0 pointer-events-none"
          }`}
        >
          <div className="w-[304px] h-full flex flex-col min-h-0">
            <div className="h-11 px-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0">
              <span className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                {inspectorHeaderTitle}
              </span>
              <button
                type="button"
                onClick={() => setIsInspectorOpen(false)}
                aria-label="Collapse inspector panel"
                title="Collapse inspector panel"
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <InspectorPanel
                activePage={activePageKey}
                catalog={catalog}
                customPageRoutes={customPageRoutes}
                onCollapse={() => setIsInspectorOpen(false)}
              />
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Up Bottom Sheet / Tablet Side Drawer */}
        {mobileSheet && (
          <div className="lg:hidden fixed inset-0 z-[65] flex flex-col justify-end md:flex-row md:justify-end">
            <div
              onClick={() => openMobileSheet(null)}
              className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            />
            <div
              className={`relative z-10 w-full md:w-[360px] bg-[var(--dash-surface)] border-t md:border-t-0 md:border-l border-[var(--dash-border-strong)] shadow-2xl flex flex-col rounded-t-[20px] md:rounded-none pb-[env(safe-area-inset-bottom)] transition-[height] duration-200 ease-out ${
                mobileSheetExpanded ? "h-[85dvh]" : "h-[52dvh]"
              } md:h-full`}
            >
              <button
                type="button"
                aria-label={
                  mobileSheetExpanded ? "Collapse panel" : "Expand panel"
                }
                onClick={() => setMobileSheetExpanded((v) => !v)}
                className="md:hidden flex justify-center pt-3 pb-1.5 w-full"
              >
                <span className="w-10 h-1 rounded-full bg-[var(--dash-border-strong)]" />
              </button>

              <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[var(--dash-border)] shrink-0">
                <span className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                  {mobileSheetTitle}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileSheetExpanded((v) => !v)}
                    className="md:hidden h-9 px-3 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-transform"
                  >
                    {mobileSheetExpanded ? "Compact" : "Expand"}
                  </button>
                  <button
                    type="button"
                    aria-label="Close panel"
                    onClick={() => openMobileSheet(null)}
                    className="w-11 h-11 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform]"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
                {mobileSheet === "inspector" ? (
                  <InspectorPanel
                    activePage={activePageKey}
                    catalog={catalog}
                    customPageRoutes={customPageRoutes}
                    onCollapse={() => openMobileSheet(null)}
                  />
                ) : (
                  renderToolBody(mobileSheet, true)
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── NATIVE MOBILE & TABLET MODULAR 6-TOOL DOCK ── */}
      <nav
        aria-label="Builder tools"
        className="lg:hidden flex-none shrink-0 bg-[var(--dash-surface)]/95 backdrop-blur-md border-t border-[var(--dash-border)] shadow-[0_-4px_16px_rgba(15,14,13,0.06)] pb-[env(safe-area-inset-bottom)] z-40"
      >
        <div className="grid grid-cols-6">
          {TOOL_RAIL_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = mobileSheet === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => openMobileSheet(active ? null : id)}
                className={`relative min-h-[56px] py-1.5 flex flex-col items-center justify-center gap-1 text-[10px] font-medium active:scale-[0.96] transition-[color,transform] duration-150 ${
                  active
                    ? "text-[var(--dash-brand)]"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-6 h-0.5 rounded-full bg-[var(--dash-brand)]" />
                )}
                <Icon className="w-[18px] h-[18px]" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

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
          className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4"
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
                  if (
                    !newPageSlug ||
                    newPageSlug ===
                      newPageTitle
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                  ) {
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
                  setNewPageSlug(
                    e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                  )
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

      {/* Publish Confirmation Modal */}
      <ConfirmationModal
        isOpen={publishConfirmOpen}
        onClose={() => {
          if (!publishing) setPublishConfirmOpen(false);
        }}
        onConfirm={handleConfirmPublish}
        title="Publish your storefront?"
        description="Your current draft becomes the live store. Visitors will see these changes immediately, and a new version snapshot is created so you can restore it later."
        confirmText={currentStatus === "PUBLISHED" ? "Republish" : "Publish"}
        cancelText="Not yet"
        confirmVariant="brand"
        isLoading={publishing}
        icon={<RocketIcon className="w-5 h-5" />}
      />

      {/* Pro Upgrade Required Modal */}
      {upgradeModalOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4"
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
                Your draft customizations are safely saved and previewable.
                Upgrade to a Grow or Pro plan to publish this Pro theme live.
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
