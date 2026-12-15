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
import { useRouter } from "next/navigation";
import { useStore } from "zustand";
import {
  AlertTriangleIcon,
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
  MoreHorizontalIcon,
  MoveIcon,
  PaletteIcon,
  PlusIcon,
  RedoIcon,
  RefreshCwIcon,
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
  resetStoreThemePageToDefaultsAction,
  rollbackThemeVersionAction,
  saveStoreThemeDraftAction,
  updateCustomThemePageAction,
} from "@/src/actions/theme-library.actions";
import { StorefrontRoutingProvider } from "@/src/context/storefront-routing-context";
import { useToast } from "@/src/context/toast-context";
import { catalogProductToDetailProduct } from "@/src/storefront-core/dynamic-sources";
import { mapCategory, mapProduct } from "@/src/storefront-core/catalog";
import { buildCheckoutThemeTokens } from "@/src/lib/checkout/theme-tokens";
import {
  BUILDER_CANVAS_SCALE,
  BUILDER_CANVAS_WIDTH,
  DESIGN_WIDTH,
  MOBILE_DESIGN_WIDTH,
} from "@/src/storefront-core/design-constants";
import { OS2ThemeRenderer } from "@/src/storefront-core/os2/theme-renderer";
import type { OS2SelectionTarget } from "@/src/storefront-core/os2/editor-context";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import {
  buildGoogleFontsHref,
  buildStorefrontThemeTokens,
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
import {
  CANVAS_OVERLAY_KEYS,
  packFlatSlicesIntoOS2Containers,
  type OS2EditorPageState,
  type OS2NavItem,
} from "./os2-store-bridge";
import OS2SectionPickerModal from "./os2-section-picker-modal";
import OS2ThemeSettingsPanel from "./os2-theme-settings-panel";

type AutosaveStatus = "idle" | "saving" | "saved" | "unsaved" | "error";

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

function AutosaveIndicator({
  status,
  isLocked = false,
}: {
  status: AutosaveStatus;
  isLocked?: boolean;
}) {
  const pulse = !isLocked && (status === "saving" || status === "unsaved");
  const label =
    isLocked && status === "unsaved"
      ? "Upgrade to save"
      : AUTOSAVE_COPY[status];

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--dash-ink-secondary)] whitespace-nowrap">
      <span
        className={`w-2 h-2 rounded-full inline-block shrink-0 ${pulse ? "animate-pulse" : ""}`}
        style={{ backgroundColor: AUTOSAVE_DOT_COLOR[status] }}
      />
      <span>{label}</span>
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
  const router = useRouter();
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
  const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState(false);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [calculatedZoom, setCalculatedZoom] = useState<number>(100);
  const [mobileSheet, setMobileSheet] = useState<MobileSheetTab | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(false);
  const [mobileStructureTab, setMobileStructureTab] = useState<
    "sections" | "elements" | "text"
  >("sections");

  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");
  const [hoveredTargetState, setHoveredTargetState] =
    useState<OS2SelectionTarget | null>(null);
  const [insertTarget, setInsertTarget] = useState<{
    scope: OS2Scope;
    insertAfterIndex?: number;
  } | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [exitingWithSave, setExitingWithSave] = useState(false);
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
  const updateNavItem = useBuilderStore((s) => s.updateNavItem);
  const requestOpenIconPicker = useBuilderStore((s) => s.requestOpenIconPicker);
  const addOS2CustomPage = useBuilderStore((s) => s.addOS2CustomPage);
  const updateOS2CustomPageMeta = useBuilderStore(
    (s) => s.updateOS2CustomPageMeta,
  );
  const removeOS2CustomPage = useBuilderStore((s) => s.removeOS2CustomPage);
  const resetOS2ActivePage = useBuilderStore((s) => s.resetOS2ActivePage);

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
  const overflowMenuRef = useRef<HTMLDivElement>(null);
  const scrollXRatioRef = useRef(0.5);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingChangeRef = useRef(false);
  const suppressNextChangeRef = useRef(false);
  const hydratedKeyRef = useRef<string | null>(null);
  const isHydratedRef = useRef(false);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);
  const busyPageActionRef = useRef<string | null>(null);
  const isPublishedProLocked =
    isProTemplate && !hasProAccess && currentStatus === "PUBLISHED";
  const isPublishedProLockedRef = useRef(isPublishedProLocked);
  useEffect(() => {
    isPublishedProLockedRef.current = isPublishedProLocked;
  }, [isPublishedProLocked]);

  const baseHeight = device === "desktop" ? 1800 : 812;
  const [contentHeight, setContentHeight] = useState(baseHeight);

  // Hydrate unified Zustand store from server OS 2.0 props
  useEffect(() => {
    const hydrateKey = `${storeThemeId}:${templateSlug}`;
    if (hydratedKeyRef.current !== hydrateKey) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      hasPendingChangeRef.current = false;
      hydratedKeyRef.current = hydrateKey;
      isHydratedRef.current = true;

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
    }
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
    loadOS2ThemeBundle(manifest.id).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [manifest.id]);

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
      if (!isHydratedRef.current) return false;
      if (inFlightSaveRef.current) {
        if (!hasPendingChangeRef.current) {
          return inFlightSaveRef.current;
        }
        await inFlightSaveRef.current;
      }

      const runSaveLoop = async (): Promise<boolean> => {
        let allSaved = true;
        do {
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
              hasPendingChangeRef.current = true;
              if ("requiresUpgrade" in res && res.requiresUpgrade) {
                setAutosaveStatus("unsaved");
                if (!silent) {
                  setUpgradeModalOpen(true);
                }
              } else {
                setAutosaveStatus("error");
                if (!silent) {
                  showToast("Save failed", res.message, "error");
                }
              }
              allSaved = false;
              break;
            }
          } catch {
            hasPendingChangeRef.current = true;
            setAutosaveStatus("error");
            if (!silent) {
              showToast("Save failed", "Could not save draft right now.", "error");
            }
            allSaved = false;
            break;
          }
        } while (hasPendingChangeRef.current);

        if (allSaved && !hasPendingChangeRef.current) {
          setAutosaveStatus("saved");
          if (!silent) {
            showToast("Draft saved", "All latest changes were saved.", "success");
          }
        }
        return allSaved;
      };

      const promise = runSaveLoop();
      inFlightSaveRef.current = promise;
      try {
        return await promise;
      } finally {
        if (inFlightSaveRef.current === promise) {
          inFlightSaveRef.current = null;
        }
      }
    },
    [manifest, showToast, storeThemeId],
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
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }
    if (hasPendingChangeRef.current) {
      await saveNow(true);
    }
  }, [saveNow]);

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
      if (isPublishedProLockedRef.current) {
        return;
      }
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

  // Protect against accidental browser navigation with unsaved edits
  useEffect(() => {
    if (
      autosaveStatus !== "unsaved" &&
      autosaveStatus !== "saving" &&
      autosaveStatus !== "error"
    ) {
      return;
    }
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [autosaveStatus]);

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
    if (!isPageMenuOpen && !isZoomMenuOpen && !isOverflowMenuOpen) return;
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
      if (
        isOverflowMenuOpen &&
        overflowMenuRef.current &&
        !overflowMenuRef.current.contains(target)
      ) {
        setIsOverflowMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsPageMenuOpen(false);
        setIsZoomMenuOpen(false);
        setIsOverflowMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPageMenuOpen, isZoomMenuOpen, isOverflowMenuOpen]);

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
    if (isPublishedProLockedRef.current) {
      setUpgradeModalOpen(true);
      return;
    }
    if (inFlightSaveRef.current && !hasPendingChangeRef.current) return;
    void flushAutosave(false);
  }, [flushAutosave]);

  const handleExitClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const hasDirtyState =
        hasPendingChangeRef.current ||
        Boolean(inFlightSaveRef.current) ||
        Boolean(timerRef.current) ||
        autosaveStatus === "unsaved" ||
        autosaveStatus === "saving" ||
        autosaveStatus === "error";
      if (hasDirtyState) {
        e.preventDefault();
        setExitConfirmOpen(true);
      }
    },
    [autosaveStatus],
  );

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
      const shouldSuppress = !hasPendingChangeRef.current;
      if (shouldSuppress) {
        suppressNextChangeRef.current = true;
      }
      try {
        setContentHeight(device === "desktop" ? 1800 : 812);
        switchOS2Page(nextPageKey, manifest);
      } finally {
        if (shouldSuppress) {
          suppressNextChangeRef.current = false;
        }
      }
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
    if (publishing) return;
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

  const handleConfirmReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await flushIfPending();
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      hasPendingChangeRef.current = false;

      const storeSnapshot = useBuilderStore.getState();
      const targetPageKey = storeSnapshot.activePageKey;
      const targetPageTitle =
        storeSnapshot.os2PagesByKey[targetPageKey]?.title ?? "this page";

      const res = await resetStoreThemePageToDefaultsAction(
        storeThemeId,
        targetPageKey,
      );
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setResetConfirmOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Reset failed", res.message, "error");
        return;
      }

      suppressNextChangeRef.current = true;
      try {
        resetOS2ActivePage(
          targetPageKey,
          res.data.templateJson as OS2PageTemplateJson,
          manifest,
        );
      } finally {
        suppressNextChangeRef.current = false;
      }
      clearHistory();
      setContentHeight(device === "desktop" ? 1800 : 812);
      setAutosaveStatus("saved");
      setResetConfirmOpen(false);
      setIsOverflowMenuOpen(false);
      openMobileSheet(null);
      showToast(
        "Page reset",
        `Restored "${targetPageTitle}" to default sections and styles. A backup snapshot was saved in Version History.`,
        "success",
      );
    } finally {
      setResetting(false);
    }
  };

  const handleCreateCustomPage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingPage) return;
    setCreatingPage(true);
    try {
      await flushIfPending();
      const res = await createCustomThemePageAction(storeThemeId, {
        title: newPageTitle,
        slug: newPageSlug,
      });
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setCustomPageModalOpen(false);
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Could not create page", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        addOS2CustomPage({
          pageKey: res.page.pageKey,
          route: res.page.route,
          title: res.page.title,
          isCustom: true,
          isPublished: res.page.isPublished,
          templateJson: res.page.templateJson as unknown as OS2PageTemplateJson,
        });
      } finally {
        suppressNextChangeRef.current = false;
      }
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
    if (busyPageActionRef.current) return;
    busyPageActionRef.current = `toggle:${pageKey}`;
    try {
      await flushIfPending();
      const res = await updateCustomThemePageAction(storeThemeId, pageKey, {
        isPublished: nextPublished,
      });
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Update failed", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        updateOS2CustomPageMeta(pageKey, { isPublished: nextPublished });
      } finally {
        suppressNextChangeRef.current = false;
      }
      showToast(
        nextPublished ? "Page published" : "Page set to draft",
        undefined,
        "success",
      );
    } finally {
      busyPageActionRef.current = null;
    }
  };

  const handleDeleteCustomPage = async (pageKey: string) => {
    if (busyPageActionRef.current) return;
    busyPageActionRef.current = `delete:${pageKey}`;
    try {
      await flushIfPending();
      const res = await deleteCustomThemePageAction(storeThemeId, pageKey);
      if (!res.success) {
        if ("requiresUpgrade" in res && res.requiresUpgrade) {
          setUpgradeModalOpen(true);
          return;
        }
        showToast("Delete failed", res.message, "error");
        return;
      }
      suppressNextChangeRef.current = true;
      try {
        removeOS2CustomPage(pageKey);
      } finally {
        suppressNextChangeRef.current = false;
      }
      showToast("Page deleted", undefined, "success");
    } finally {
      busyPageActionRef.current = null;
    }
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

  const mergedSettingsData: Record<string, unknown> = useMemo(
    () => ({
      ...os2SettingsData,
      ...globalBrand,
    }),
    [os2SettingsData, globalBrand],
  );

  const { cssVars: storefrontCssVars, resolved: resolvedTokens } = useMemo(
    () =>
      buildStorefrontThemeTokens({
        settingsData: mergedSettingsData,
        brandDefaults: manifest.brandDefaults,
        storeLogo: typeof storeData.logo === "string" ? storeData.logo : null,
      }),
    [mergedSettingsData, manifest.brandDefaults, storeData.logo],
  );

  const checkoutCssVars = useMemo(
    () =>
      buildCheckoutThemeTokens({
        primaryColor: resolvedTokens.primaryColor,
        accentColor: resolvedTokens.secondaryColor,
        borderRadius: resolvedTokens.borderRadiusKey,
      }),
    [
      resolvedTokens.primaryColor,
      resolvedTokens.secondaryColor,
      resolvedTokens.borderRadiusKey,
    ],
  );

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
  const cleanPreviewPath = (() => {
    if (activeRoute === "/") return "";
    if (activeRoute === "/categories/[slug]") {
      const firstCatSlug = catalog?.categories?.[0]?.slug;
      return firstCatSlug
        ? `/categories/${encodeURIComponent(firstCatSlug)}`
        : "/categories";
    }
    if (activeRoute === "/product/[id]") {
      const firstProductSlug = catalog?.products?.[0]?.slug;
      return firstProductSlug ? `/p/${encodeURIComponent(firstProductSlug)}` : "";
    }
    return activeRoute.includes("[") ? "" : activeRoute;
  })();
  const previewHref = storeSlug
    ? `/${encodeURIComponent(storeSlug)}${cleanPreviewPath}?previewThemeId=${encodeURIComponent(storeThemeId)}`
    : null;

  const handleOpenPreview = useCallback(
    async (
      e: React.MouseEvent<HTMLAnchorElement>,
      afterClick?: () => void,
    ) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        !previewHref
      ) {
        afterClick?.();
        return;
      }
      const needsFlush =
        hasPendingChangeRef.current ||
        Boolean(inFlightSaveRef.current) ||
        Boolean(timerRef.current) ||
        autosaveStatus === "unsaved" ||
        autosaveStatus === "saving";
      if (!needsFlush) {
        afterClick?.();
        return;
      }

      e.preventDefault();
      afterClick?.();
      const previewWindow = window.open("about:blank", "_blank");
      const saved = await flushAutosave(true);
      if (!saved) {
        if (previewWindow && !previewWindow.closed) {
          previewWindow.close();
        }
        showToast(
          "Preview unavailable",
          "Could not save your latest changes before opening preview.",
          "error",
        );
        return;
      }
      if (previewWindow && !previewWindow.closed) {
        previewWindow.location.href = previewHref;
      } else {
        window.open(previewHref, "_blank", "noopener,noreferrer");
      }
    },
    [autosaveStatus, flushAutosave, previewHref, showToast],
  );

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
          <div className="p-3 space-y-3">
            {isMobile && (
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[9px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                {(
                  [
                    { id: "sections", label: "Sections" },
                    { id: "elements", label: "Elements" },
                    { id: "text", label: "Text" },
                  ] as const
                ).map((sub) => {
                  const active = mobileStructureTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setMobileStructureTab(sub.id)}
                      className={`h-8 rounded-[7px] text-[11px] font-medium transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}

            {isMobile && mobileStructureTab === "elements" ? (
              <ElementsPanel
                activePage={activePageKey}
                onInspectSelection={openInspector}
              />
            ) : isMobile && mobileStructureTab === "text" ? (
              <TextPanel
                activePage={activePageKey}
                onInspectSelection={openInspector}
              />
            ) : (
              <SectionsLayersPanel
                activePage={activePageKey}
                onInspectSelection={openInspector}
                onOpenOS2InsertModal={(scope, idx) =>
                  setInsertTarget({ scope, insertAfterIndex: idx })
                }
              />
            )}
          </div>
        );
      case "elements":
        return (
          <div className="p-3">
            <ElementsPanel
              activePage={activePageKey}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "text":
        return (
          <div className="p-3">
            <TextPanel
              activePage={activePageKey}
              onInspectSelection={openInspector}
            />
          </div>
        );
      case "media":
        return (
          <div className="p-3">
            <MediaPanel activePage={activePageKey} />
          </div>
        );
      case "theme":
        return (
          <div className="p-3 space-y-5">
            <BrandSettings />
            {(manifest.presets?.length ||
              manifest.settingsSchema.some((g) => g.settings.length > 0)) && (
              <div className="pt-3.5 border-t border-[var(--dash-border)]">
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
          <div className="p-3 space-y-4">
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

            <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="dash-overline">Snap Grid Step</span>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                  {([4, 8, 16] as const).map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => setGridSize(step)}
                      className={`h-7 px-2.5 rounded-[6px] text-[10.5px] font-medium tabular-nums transition-colors duration-150 ${
                        gridSize === step
                          ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                          : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      {step}px
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3.5 border-t border-[var(--dash-border)] space-y-2">
              <p className="dash-overline">Reset active page</p>
              <p className="text-[11px] text-[var(--dash-ink-tertiary)] leading-snug">
                Restore default sections, copy, and styles for{" "}
                <span className="font-medium text-[var(--dash-ink-secondary)]">
                  {activePageTitle ?? "this page"}
                </span>{" "}
                while keeping other pages and theme settings intact. A backup
                snapshot is saved automatically.
              </p>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="w-full h-9 lg:h-8 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white text-[11.5px] font-medium text-[var(--dash-danger)] inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
              >
                <RefreshCwIcon className="w-3.5 h-3.5" />
                <span>Reset page to defaults</span>
              </button>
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
      : mobileSheet === "sections"
        ? mobileStructureTab === "elements"
          ? "Page Elements"
          : mobileStructureTab === "text"
            ? "Typography & Copy"
            : "Page Sections"
        : (TOOL_RAIL_ITEMS.find((item) => item.id === mobileSheet)?.title ??
          "Studio Tools");

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[var(--dash-canvas)] text-[var(--dash-ink)] font-sans">
      {builderFontsHref && (
        <link rel="stylesheet" href={builderFontsHref} precedence="default" />
      )}

      {/* ── STUDIO TOP BAR ── */}
      <header className="flex-none min-h-[52px] sm:h-12 bg-[var(--dash-surface)] border-b border-[var(--dash-border-strong)] flex items-center justify-between gap-1 sm:gap-2 px-2 sm:px-3.5 z-40">
        {/* Left: Exit + Page Context + Theme Status */}
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink">
          <Link
            href="/dashboard/store-settings/store-appearance/templates"
            title="Back to templates"
            aria-label="Back to templates"
            onClick={handleExitClick}
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-auto sm:h-8 sm:px-2.5 rounded-full border border-[var(--dash-border-strong)] sm:border-[var(--dash-surface)] bg-[var(--dash-surface-subtle)] sm:bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-inset)] inline-flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 shrink-0"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </Link>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

          {/* Page Dropdown */}
          <div ref={pageMenuRef} className="relative min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => {
                setIsPageMenuOpen((p) => !p);
                setIsZoomMenuOpen(false);
                setIsOverflowMenuOpen(false);
              }}
              className="min-h-[44px] sm:min-h-0 sm:h-8 max-w-full px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] inline-flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,border-color,transform] duration-150"
            >
              <span
                title={
                  isPublishedProLocked && autosaveStatus === "unsaved"
                    ? "Upgrade to save"
                    : AUTOSAVE_COPY[autosaveStatus]
                }
                className={`sm:hidden w-1.5 h-1.5 rounded-full shrink-0 ${
                  !isPublishedProLocked &&
                  (autosaveStatus === "saving" || autosaveStatus === "unsaved")
                    ? "animate-pulse"
                    : ""
                }`}
                style={{ backgroundColor: AUTOSAVE_DOT_COLOR[autosaveStatus] }}
              />
              <span className="truncate max-w-[54px] min-[400px]:max-w-[82px] sm:max-w-[140px]">
                {activePageTitle ?? "Home"}
              </span>
              <ChevronDownIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[var(--dash-ink-tertiary)] shrink-0" />
            </button>

            {isPageMenuOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-64 max-w-[calc(100vw-20px)] p-1.5 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                {orderedPages.map((page) => {
                  const active = page.pageKey === activePageKey;
                  return (
                    <div
                      key={page.pageKey}
                      className={`flex items-center justify-between gap-1 rounded-[9px] px-2.5 py-2 sm:py-1.5 transition-colors duration-150 ${
                        active
                          ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                          : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)] hover:text-[var(--dash-ink)]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectPage(page.pageKey)}
                        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <span className="text-[12px] truncate">
                          {page.title}
                        </span>
                        <span className="text-[10px] font-mono shrink-0 text-[var(--dash-ink-tertiary)]">
                          {page.route}
                        </span>
                      </button>
                      {page.isCustom ? (
                        <button
                          type="button"
                          onClick={() => void handleDeleteCustomPage(page.pageKey)}
                          aria-label={`Delete ${page.title}`}
                          className="w-6 h-6 rounded-md inline-flex items-center justify-center text-[var(--dash-danger)] hover:bg-[var(--dash-danger)] hover:text-white shrink-0 cursor-pointer transition-colors"
                        >
                          <Trash2Icon className="w-3 h-3" />
                        </button>
                      ) : active ? (
                        <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[var(--dash-brand)]" />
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
                    className="w-full h-8 px-2.5 rounded-[9px] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-brand)] hover:bg-[var(--dash-surface-subtle)] cursor-pointer"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />
                    <span>Create custom page</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="hidden xl:inline-flex items-center gap-1.5 min-w-0">
            <span className="h-4 w-px bg-[var(--dash-border-strong)] mr-0.5 shrink-0" />
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[11px] font-medium text-[var(--dash-ink-secondary)] truncate max-w-[140px]">
              {themeName || manifest.name}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold text-white shrink-0 ${
                currentStatus === "PUBLISHED" ? "bg-[#15803D]" : "bg-[#332F2D]"
              }`}
            >
              {currentStatus === "PUBLISHED" ? "Live" : "Draft"}
            </span>
          </div>
        </div>

        {/* Center: Viewport Switcher (md+) | Zoom (all viewports) | Undo/Redo | Grid & Snap */}
        <div className="flex items-center gap-1 md:gap-1.5 shrink-0">
          {/* Breakpoint switcher */}
          <div className="hidden md:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            <button
              type="button"
              title="Desktop viewport (1920px)"
              onClick={() => handleDeviceChange("desktop")}
              className={`h-7 px-2.5 rounded-full inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                device === "desktop"
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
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
                  ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                  : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <SmartphoneIcon className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Mobile</span>
            </button>
          </div>

          <div className="hidden md:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

          {/* Zoom Controls (Visible on mobile & desktop) */}
          <div
            ref={zoomMenuRef}
            className="flex items-center min-h-[44px] sm:min-h-0 sm:h-8 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] px-0.5 sm:px-1 relative"
          >
            <button
              type="button"
              onClick={handleZoomOut}
              title="Zoom out"
              aria-label="Zoom out"
              className="w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] cursor-pointer"
            >
              <MinusIcon className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsZoomMenuOpen((z) => !z);
                setIsPageMenuOpen(false);
                setIsOverflowMenuOpen(false);
              }}
              aria-label="Choose zoom level"
              className="min-h-[36px] sm:min-h-0 px-1 sm:px-1.5 text-[10.5px] sm:text-[11px] font-medium tabular-nums text-[var(--dash-ink)] whitespace-nowrap cursor-pointer"
            >
              <span className="sm:hidden">
                {zoom === "fit" ? `Fit ${calculatedZoom}%` : `${zoom}%`}
              </span>
              <span className="hidden sm:inline">
                {zoom === "fit" ? `Fit (${calculatedZoom}%)` : `${zoom}%`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              title="Zoom in"
              aria-label="Zoom in"
              className="w-9 h-9 sm:w-6 sm:h-6 flex items-center justify-center rounded-full text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] cursor-pointer"
            >
              <PlusIcon className="w-3 h-3" />
            </button>

            {isZoomMenuOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-32 max-w-[calc(100vw-16px)] p-1 rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setZoom("fit");
                    setIsZoomMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[8px] text-[11px] text-left ${
                    zoom === "fit"
                      ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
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
                    className={`w-full px-2.5 py-1.5 rounded-[8px] text-[11px] text-left tabular-nums ${
                      zoom === preset
                        ? "bg-[var(--dash-surface-inset)] text-[var(--dash-ink)] font-semibold"
                        : "text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface-subtle)]"
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="hidden md:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

          {/* Desktop Undo / Redo Pill */}
          <div className="hidden md:inline-flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
            <button
              type="button"
              disabled={!mounted || pastStates.length === 0}
              onClick={() => undo()}
              title="Undo (Cmd/Ctrl + Z)"
              aria-label="Undo"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <UndoIcon className="w-3.5 h-3.5" />
            </button>
            <span
              className="w-px h-3.5 bg-[var(--dash-border-strong)]"
              aria-hidden="true"
            />
            <button
              type="button"
              disabled={!mounted || futureStates.length === 0}
              onClick={() => redo()}
              title="Redo (Cmd/Ctrl + Shift + Z)"
              aria-label="Redo"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--dash-ink-secondary)] hover:bg-[var(--dash-surface)] hover:text-[var(--dash-ink)] disabled:opacity-35 disabled:pointer-events-none active:scale-[0.96] transition-[background-color,color,transform] duration-150"
            >
              <RedoIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Precision Grid & Snap */}
          <div className="hidden lg:flex items-center gap-1 pl-0.5">
            <button
              type="button"
              onClick={() => setShowGrid(!showGrid)}
              title="Toggle column grid (G)"
              className={`h-8 px-2.5 rounded-full border inline-flex items-center gap-1 text-[11px] font-medium transition-colors duration-150 ${
                showGrid
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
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
                  ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
              }`}
            >
              <MoveIcon className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Snap</span>
            </button>
          </div>

          {/* Live / Sample Catalog Data */}
          <div
            className="hidden xl:flex items-center h-8 p-0.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]"
            title="Switch between your live store products and sample preview items"
          >
            {(["live", "sample"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPreviewDataMode(mode)}
                className={`h-7 px-2.5 rounded-full text-[11px] font-medium capitalize transition-colors duration-150 ${
                  previewDataMode === mode
                    ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                    : "text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Save Status, Reset, Preview, Inspect, Publish & Mobile Overflow */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            disabled={autosaveStatus === "saving"}
            onClick={handleManualSave}
            title={
              isPublishedProLocked
                ? "Upgrade to save changes to this Pro theme"
                : "Click to save draft now (Cmd/Ctrl + S)"
            }
            className="hidden sm:inline-flex items-center h-8 px-2.5 rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <AutosaveIndicator
              status={autosaveStatus}
              isLocked={isPublishedProLocked}
            />
          </button>

          <div className="hidden sm:block h-4 w-px bg-[var(--dash-border-strong)] shrink-0" />

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            title={`Reset ${activePageTitle ?? "active page"} to default sections and styles`}
            aria-label={`Reset ${activePageTitle ?? "active page"} to defaults`}
            className="hidden lg:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] hover:border-[var(--dash-danger)] hover:text-[var(--dash-danger)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink-secondary)] active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 cursor-pointer"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Reset</span>
          </button>

          {previewHref && (
            <Link
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                void handleOpenPreview(e);
              }}
              aria-label="Preview live storefront draft"
              title="Preview live storefront draft in new tab"
              className="hidden sm:inline-flex h-8 px-2.5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] items-center gap-1.5 text-[11.5px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,transform] duration-150"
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
            className={`relative hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[11.5px] font-medium active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
              isInspectorOpen
                ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
                : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)] hover:text-[var(--dash-ink)]"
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
            className="min-h-[44px] sm:min-h-0 sm:h-8 px-3 sm:px-3.5 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white inline-flex items-center gap-1.5 shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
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
            <span className="text-[11px] sm:text-[11.5px] font-semibold">
              {publishing
                ? "Publishing…"
                : isProTemplate && !hasProAccess
                  ? "Upgrade"
                  : currentStatus === "PUBLISHED"
                    ? "Republish"
                    : "Publish"}
            </span>
          </button>

          {/* Mobile Overflow Menu Trigger (Viewport, Undo/Redo, Preview, Pages, Grid/Snap, Reset) */}
          <div ref={overflowMenuRef} className="md:hidden relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsOverflowMenuOpen((o) => !o);
                setIsPageMenuOpen(false);
                setIsZoomMenuOpen(false);
              }}
              aria-label="More studio actions"
              aria-expanded={isOverflowMenuOpen}
              className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border inline-flex items-center justify-center active:scale-[0.96] transition-[background-color,color,border-color,transform] duration-150 ${
                isOverflowMenuOpen
                  ? "bg-[var(--dash-surface-inset)] text-[var(--dash-brand)] border-[var(--dash-brand)]"
                  : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink)] border-[var(--dash-border-strong)]"
              }`}
            >
              <MoreHorizontalIcon className="w-4 h-4" />
            </button>

            {isOverflowMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 max-w-[calc(100vw-16px)] p-2.5 rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] shadow-xl z-50 space-y-2.5">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--dash-border)]">
                  <AutosaveIndicator
                    status={autosaveStatus}
                    isLocked={isPublishedProLocked}
                  />
                  <button
                    type="button"
                    disabled={autosaveStatus === "saving"}
                    onClick={() => {
                      handleManualSave();
                      setIsOverflowMenuOpen(false);
                    }}
                    className="min-h-[36px] px-2.5 rounded-[7px] bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors disabled:opacity-55"
                  >
                    <SaveIcon className="w-3 h-3" />
                    <span>{isPublishedProLocked ? "Upgrade" : "Save draft"}</span>
                  </button>
                </div>

                {/* Viewport Preview Toggle on Mobile */}
                <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[9px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                  <button
                    type="button"
                    onClick={() => handleDeviceChange("desktop")}
                    className={`min-h-[36px] rounded-[7px] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                      device === "desktop"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    <MonitorIcon className="w-3.5 h-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeviceChange("mobile")}
                    className={`min-h-[36px] rounded-[7px] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                      device === "mobile"
                        ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                        : "text-[var(--dash-ink-secondary)]"
                    }`}
                  >
                    <SmartphoneIcon className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!mounted || pastStates.length === 0}
                    onClick={() => undo()}
                    className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[11.5px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:pointer-events-none"
                  >
                    <UndoIcon className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    disabled={!mounted || futureStates.length === 0}
                    onClick={() => redo()}
                    className="h-9 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] text-[11.5px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:pointer-events-none"
                  >
                    <RedoIcon className="w-3.5 h-3.5" />
                    <span>Redo</span>
                  </button>
                </div>

                <div className="space-y-1">
                  {previewHref && (
                    <Link
                      href={previewHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        void handleOpenPreview(e, () =>
                          setIsOverflowMenuOpen(false),
                        );
                      }}
                      className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[12px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-between gap-2"
                    >
                      <span>Preview Storefront</span>
                      <ExternalLinkIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      openMobileSheet("settings");
                      setIsOverflowMenuOpen(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] hover:bg-[var(--dash-surface-subtle)] text-[12px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-between gap-2"
                  >
                    <span>Pages &amp; History</span>
                    <SettingsIcon className="w-3.5 h-3.5 text-[var(--dash-ink-tertiary)]" />
                  </button>
                </div>

                <div className="pt-2 border-t border-[var(--dash-border)] space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowGrid(!showGrid)}
                      className={`h-8 px-2 rounded-[7px] border text-[11px] font-medium inline-flex items-center justify-center gap-1 ${
                        showGrid
                          ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                      }`}
                    >
                      <SquareDashedIcon className="w-3 h-3" />
                      <span>Grid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSnapEnabled(!snapEnabled)}
                      className={`h-8 px-2 rounded-[7px] border text-[11px] font-medium inline-flex items-center justify-center gap-1 ${
                        snapEnabled
                          ? "bg-[var(--dash-brand)] text-white border-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-subtle)] text-[var(--dash-ink-secondary)] border-[var(--dash-border-strong)]"
                      }`}
                    >
                      <MoveIcon className="w-3 h-3" />
                      <span>Snap</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)]">
                    {(
                      [
                        { id: "live", label: "Live Store" },
                        { id: "sample", label: "Sample" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreviewDataMode(opt.id)}
                        className={`h-7 rounded-[6px] text-[10.5px] font-medium capitalize transition-colors ${
                          previewDataMode === opt.id
                            ? "bg-[var(--dash-surface)] text-[var(--dash-ink)] font-semibold shadow-xs"
                            : "text-[var(--dash-ink-secondary)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--dash-border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOverflowMenuOpen(false);
                      setResetConfirmOpen(true);
                    }}
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] hover:bg-[var(--dash-danger)] hover:border-[var(--dash-danger)] hover:text-white text-[12px] font-medium text-[var(--dash-danger)] inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span>Reset this page</span>
                    <RefreshCwIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {isPublishedProLocked && (
        <div
          role="status"
          className="flex-none bg-[var(--dash-surface)] border-b border-[var(--dash-border-strong)] border-l-4 border-l-[var(--dash-brand)] px-3 sm:px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 z-30"
        >
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <AlertTriangleIcon className="w-4 h-4 text-[var(--dash-brand)] shrink-0 mt-0.5 sm:mt-0" />
            <p className="text-[11.5px] sm:text-[12px] text-[var(--dash-ink-secondary)] leading-snug">
              <strong className="font-semibold text-[var(--dash-ink)]">
                Pro plan inactive:
              </strong>{" "}
              Live shoppers see Default Template while your saved Pro theme stays safe. Upgrade to save &amp; republish, or switch to a Free theme.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard/store-settings/store-appearance/templates"
              onClick={handleExitClick}
              className="min-h-[36px] sm:min-h-0 sm:h-7 px-3 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] text-[11px] font-medium text-[var(--dash-ink)] inline-flex items-center justify-center whitespace-nowrap"
            >
              Switch theme
            </Link>
            <Link
              href="/dashboard/subscription"
              className="min-h-[36px] sm:min-h-0 sm:h-7 px-3 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[11px] font-semibold inline-flex items-center justify-center whitespace-nowrap"
            >
              Upgrade plan
            </Link>
          </div>
        </div>
      )}

      {/* ── MAIN WORKBENCH ── */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Desktop Canva-Inspired Slim Icon Rail + Collapsible Tool Drawer */}
        <div className="hidden lg:flex shrink-0 min-h-0">
          <nav
            aria-label="Desktop studio tools"
            className="w-[62px] shrink-0 bg-[var(--dash-surface)] border-r border-[var(--dash-border-strong)] py-2 px-1.5 flex flex-col items-center gap-1 overflow-y-auto"
          >
            {TOOL_RAIL_ITEMS.map(({ id, label, title, icon: Icon }) => {
              const active = activeTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  onClick={() => handleToggleDesktopTool(id)}
                  className={`relative w-[48px] h-[46px] rounded-[10px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium active:scale-[0.96] transition-[background-color,color,transform] duration-150 ${
                    active
                      ? "bg-[var(--dash-surface)] text-[var(--dash-brand)]"
                      : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-2.5 bottom-2.5 w-[2.5px] rounded-r-full bg-[var(--dash-brand)]" />
                  )}
                  <Icon className="w-[17px] h-[17px]" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <aside
            aria-hidden={!activeTool}
            className={`shrink-0 bg-[var(--dash-surface)] flex flex-col min-h-0 overflow-hidden transition-[width] duration-200 ease-out ${
              activeTool
                ? "w-[300px] border-r border-[var(--dash-border-strong)]"
                : "w-0 border-r-0 pointer-events-none"
            }`}
          >
            {activeToolMeta && (
              <div className="w-[300px] h-full flex flex-col min-h-0">
                <div className="h-10 px-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--dash-surface)]">
                  <span className="text-[12px] font-semibold text-[var(--dash-ink)] truncate">
                    {activeToolMeta.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTool(null)}
                    aria-label="Collapse tool drawer"
                    title="Collapse tool drawer"
                    className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
                  >
                    <ChevronLeftIcon className="w-3.5 h-3.5" />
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
                  className="template-light relative origin-top-left overflow-x-clip bg-[var(--color-bg-primary)] text-[var(--color-text-primary)] font-sans antialiased @container"
                  style={
                    {
                      ...storefrontCssVars,
                      ...checkoutCssVars,
                      width: `${logicalCanvasWidth}px`,
                      minHeight: `${baseHeight}px`,
                      transform: `scale(${totalVisualScale})`,
                      "--canvas-scale": String(totalVisualScale),
                      "--preview-banner-height": "0px",
                      fontFamily: resolvedTokens.bodyFont,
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
                        templateId={manifest.id}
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
                          onUpdateNavItem: (idx, patch) => {
                            updateNavItem(idx, patch);
                          },
                          onRequestOpenIconPicker: (targetKey) => {
                            requestOpenIconPicker(targetKey);
                          },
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
              ? "w-[300px] border-l border-[var(--dash-border-strong)]"
              : "w-0 border-l-0 pointer-events-none"
          }`}
        >
          <div className="w-[300px] h-full flex flex-col min-h-0">
            <div className="h-10 px-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--dash-surface)]">
              <span className="text-[12px] font-semibold text-[var(--dash-ink)] truncate">
                {inspectorHeaderTitle}
              </span>
              <button
                type="button"
                onClick={() => setIsInspectorOpen(false)}
                aria-label="Collapse inspector panel"
                title="Collapse inspector panel"
                className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-inset)] active:scale-[0.96] transition-[background-color,color,transform] duration-150"
              >
                <ChevronRightIcon className="w-3.5 h-3.5" />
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

        {/* Solid Mobile Slide-Up Bottom Sheet / Tablet Side Drawer */}
        {mobileSheet && (
          <div className="lg:hidden fixed inset-0 z-[65] flex flex-col justify-end md:flex-row md:justify-end">
            <div
              onClick={() => openMobileSheet(null)}
              className="fixed inset-0"
            />
            <div
              className={`relative z-10 w-full md:w-[360px] bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] md:border-t-0 md:border-l md:border-[var(--dash-border-strong)] shadow-[0_-12px_32px_rgba(15,14,13,0.18)] flex flex-col rounded-t-[18px] md:rounded-none pb-[env(safe-area-inset-bottom)] transition-[height] duration-200 ease-out ${
                mobileSheetExpanded ? "h-[85dvh]" : "h-[54dvh]"
              } md:h-full`}
            >
              <button
                type="button"
                aria-label={
                  mobileSheetExpanded ? "Collapse panel" : "Expand panel"
                }
                onClick={() => setMobileSheetExpanded((v) => !v)}
                className="md:hidden flex justify-center pt-2.5 pb-1 w-full"
              >
                <span className="w-10 h-1 rounded-full bg-[var(--dash-border-strong)]" />
              </button>

              <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--dash-border)] shrink-0 bg-[var(--dash-surface)]">
                <span className="text-[12.5px] font-semibold text-[var(--dash-ink)] truncate">
                  {mobileSheetTitle}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileSheetExpanded((v) => !v)}
                    className="md:hidden h-8 px-2.5 rounded-full bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)] text-[11px] font-medium text-[var(--dash-ink)] active:scale-[0.96] transition-transform"
                  >
                    {mobileSheetExpanded ? "Compact" : "Expand"}
                  </button>
                  <button
                    type="button"
                    aria-label="Close panel"
                    onClick={() => openMobileSheet(null)}
                    className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] active:scale-[0.96] transition-[background-color,color,transform]"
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

      {/* ── SOLID MOBILE & TABLET 5-TAB THUMB DOCK ── */}
      <nav
        aria-label="Builder tools"
        className="lg:hidden flex-none shrink-0 bg-[var(--dash-surface)] border-t border-[var(--dash-border-strong)] pb-[env(safe-area-inset-bottom)] z-40"
      >
        <div className="grid grid-cols-5">
          {(
            [
              {
                id: "sections",
                label: "Sections",
                icon: LayersIcon,
                active:
                  mobileSheet === "sections" ||
                  mobileSheet === "elements" ||
                  mobileSheet === "text",
                onClick: () =>
                  openMobileSheet(mobileSheet === "sections" ? null : "sections"),
              },
              {
                id: "inspector",
                label: "Edit",
                icon: EditIcon,
                active: mobileSheet === "inspector",
                badge: hasSelection,
                onClick: () =>
                  openMobileSheet(
                    mobileSheet === "inspector" ? null : "inspector",
                  ),
              },
              {
                id: "add",
                label: "Add",
                icon: PlusIcon,
                active: insertTarget !== null,
                accent: true,
                onClick: () => {
                  openMobileSheet(null);
                  setInsertTarget({ scope: "page" });
                },
              },
              {
                id: "media",
                label: "Media",
                icon: ImageIcon,
                active: mobileSheet === "media",
                onClick: () =>
                  openMobileSheet(mobileSheet === "media" ? null : "media"),
              },
              {
                id: "theme",
                label: "Theme",
                icon: PaletteIcon,
                active: mobileSheet === "theme",
                onClick: () =>
                  openMobileSheet(mobileSheet === "theme" ? null : "theme"),
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className={`relative min-h-[54px] py-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium active:scale-[0.96] transition-[color,transform] duration-150 ${
                  item.active
                    ? "text-[var(--dash-brand)] font-semibold"
                    : "text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)]"
                }`}
              >
                {item.active && (
                  <span className="absolute top-0 w-7 h-[2.5px] rounded-b-full bg-[var(--dash-brand)]" />
                )}
                <span
                  className={`relative w-10 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
                    "accent" in item && item.accent
                      ? "bg-[var(--dash-brand)] text-white"
                      : "text-current"
                  }`}
                >
                  <Icon className="w-[16px] h-[16px]" />
                  {"badge" in item && item.badge && !item.active && (
                    <span className="absolute top-0.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--dash-brand)]" />
                  )}
                </span>
                <span>{item.label}</span>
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
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => setCustomPageModalOpen(false)}
          />
          <form
            onSubmit={handleCreateCustomPage}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-t-[18px] sm:rounded-[14px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[var(--dash-ink)]">
                Create Custom Page
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCustomPageModalOpen(false)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)]"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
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
                className="w-full h-10 sm:h-9 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[12.5px] text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[var(--dash-ink-secondary)]">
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
                className="w-full h-10 sm:h-9 px-3 rounded-[9px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[16px] sm:text-[12.5px] font-mono text-[var(--dash-ink)] outline-none focus:border-[var(--dash-brand)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCustomPageModalOpen(false)}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12px] font-medium text-[var(--dash-ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPage}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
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

      {/* Reset Active Page to Factory Defaults Confirmation Modal */}
      <ConfirmationModal
        isOpen={resetConfirmOpen}
        onClose={() => {
          if (!resetting) setResetConfirmOpen(false);
        }}
        onConfirm={handleConfirmReset}
        title={`Reset ${activePageTitle ?? "this page"} to defaults?`}
        description={`This restores the sections, text, media, and styling on ${activePageTitle ?? "this page"} back to the template's factory defaults. Other pages, header, footer, navigation, and brand settings remain unchanged, and a backup snapshot is saved in Version History.`}
        confirmText="Reset page"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={resetting}
        icon={<RefreshCwIcon className="w-5 h-5" />}
      />

      {/* Unsaved Changes Navigation Confirmation Modal */}
      <ConfirmationModal
        isOpen={exitConfirmOpen}
        onClose={() => {
          if (!exitingWithSave) setExitConfirmOpen(false);
        }}
        onConfirm={async () => {
          if (isPublishedProLocked) {
            if (timerRef.current) {
              clearTimeout(timerRef.current);
              timerRef.current = null;
            }
            hasPendingChangeRef.current = false;
            setAutosaveStatus("idle");
            setExitConfirmOpen(false);
            router.push("/dashboard/store-settings/store-appearance/templates");
            return;
          }
          setExitingWithSave(true);
          const saved = await flushAutosave(false);
          setExitingWithSave(false);
          if (saved) {
            setExitConfirmOpen(false);
            router.push("/dashboard/store-settings/store-appearance/templates");
          }
        }}
        title="Leave with unsaved changes?"
        description={
          isPublishedProLocked
            ? "Your Pro plan is inactive, so changes to this published Pro theme cannot be saved until you upgrade. Discard your edits and return to Themes?"
            : "You have unsaved section edits in your draft. Save before leaving so nothing is lost."
        }
        confirmText={isPublishedProLocked ? "Discard & exit" : "Save & exit"}
        cancelText="Keep editing"
        confirmVariant={isPublishedProLocked ? "danger" : "brand"}
        isLoading={exitingWithSave}
        icon={<AlertTriangleIcon className="w-5 h-5" />}
      >
        {!isPublishedProLocked && (
          <div className="mt-3">
            <button
              type="button"
              disabled={exitingWithSave}
              onClick={() => {
                if (timerRef.current) {
                  clearTimeout(timerRef.current);
                  timerRef.current = null;
                }
                hasPendingChangeRef.current = false;
                setAutosaveStatus("idle");
                setExitConfirmOpen(false);
                router.push(
                  "/dashboard/store-settings/store-appearance/templates",
                );
              }}
              className="text-[12px] font-medium text-[var(--dash-danger)] hover:underline cursor-pointer disabled:opacity-50"
            >
              Discard changes &amp; leave anyway
            </button>
          </div>
        )}
      </ConfirmationModal>

      {/* Pro Upgrade Required Modal */}
      {upgradeModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0F0E0D] opacity-55"
            onClick={() => setUpgradeModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border-strong)] p-5 sm:p-6 space-y-4 text-center shadow-xl"
          >
            <div className="w-11 h-11 mx-auto rounded-full bg-[var(--dash-brand)] text-white flex items-center justify-center">
              <LockIcon className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <p className="dash-overline">Pro Theme</p>
              <h3 className="text-[16px] font-semibold text-[var(--dash-ink)]">
                {isPublishedProLocked
                  ? `Upgrade to edit & republish ${themeName}`
                  : `Upgrade to publish ${themeName}`}
              </h3>
              <p className="text-[12.5px] text-[var(--dash-ink-secondary)] leading-relaxed">
                {isPublishedProLocked
                  ? "Your Grow or Pro plan expired. Live shoppers currently see Default Template while your Pro theme customizations stay preserved. Upgrade to resume saving and publishing."
                  : "Your draft customizations are safely saved and previewable. Upgrade to a Grow or Pro plan to publish this Pro theme live."}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <Link
                href="/dashboard/subscription"
                className="min-h-[44px] sm:min-h-0 sm:h-10 px-5 rounded-full bg-[var(--dash-brand)] hover:bg-[var(--dash-brand-hover)] text-white text-[12.5px] font-semibold inline-flex items-center justify-center"
              >
                View Plans &amp; Upgrade
              </Link>
              <button
                type="button"
                onClick={() => setUpgradeModalOpen(false)}
                className="min-h-[44px] sm:min-h-0 sm:h-10 px-5 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[12.5px] font-medium text-[var(--dash-ink)] cursor-pointer"
              >
                {isPublishedProLocked ? "Close" : "Keep Editing Draft"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
