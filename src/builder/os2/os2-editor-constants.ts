import type React from "react";
import {
  CaseSensitiveIcon,
  ExploreGridIcon,
  ImageIcon,
  LayersIcon,
  PaletteIcon,
  SettingsIcon,
} from "@/src/components/icons";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import type { StorefrontStoreData } from "@/src/templates/template.types";
import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
} from "@/src/templates/os2.types";
import {
  CANVAS_OVERLAY_KEYS,
  type OS2EditorPageState,
  type OS2NavItem,
} from "./os2-store-bridge";

export type AutosaveStatus = "idle" | "saving" | "saved" | "unsaved" | "error";

export type BuilderToolId =
  | "sections"
  | "elements"
  | "text"
  | "media"
  | "theme"
  | "settings";

export type MobileSheetTab = BuilderToolId | "inspector";

export const emptySubscribe = () => () => {};
export const MOBILE_VIEWPORT_QUERY = "(max-width: 767px)";
export const DESKTOP_PANEL_QUERY = "(min-width: 1024px)";

export const subscribeMobileViewport = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(MOBILE_VIEWPORT_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
};

export const getMobileViewportSnapshot = () =>
  typeof window !== "undefined"
    ? window.matchMedia(MOBILE_VIEWPORT_QUERY).matches
    : false;

export const getMobileViewportServerSnapshot = () => false;

export const subscribeDesktopPanelViewport = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(DESKTOP_PANEL_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
};

export const getDesktopPanelViewportSnapshot = () =>
  typeof window !== "undefined"
    ? window.matchMedia(DESKTOP_PANEL_QUERY).matches
    : false;

export const getDesktopPanelViewportServerSnapshot = () => false;

export const ZOOM_PRESETS = [25, 50, 75, 100, 125, 150];
export const DEBOUNCE_MS = 1500;
export const EMPTY_OS2_CONTAINER: OS2PageTemplateJson = {
  sections: {},
  order: [],
};

export const TOOL_RAIL_ITEMS: {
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

export const AUTOSAVE_COPY: Record<AutosaveStatus, string> = {
  idle: "Draft",
  saving: "Saving…",
  saved: "Saved",
  unsaved: "Unsaved",
  error: "Save error",
};

export const AUTOSAVE_DOT_COLOR: Record<AutosaveStatus, string> = {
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

export function toBuilderStoreInfo(data: StorefrontStoreData) {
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

export function hasPersistedOS2StateChanged(
  next: ReturnType<typeof useBuilderStore.getState>,
  prev: ReturnType<typeof useBuilderStore.getState>,
): boolean {
  if (
    next.os2SettingsData !== prev.os2SettingsData ||
    next.os2HeaderGroup !== prev.os2HeaderGroup ||
    next.os2FooterGroup !== prev.os2FooterGroup ||
    next.os2PagesByKey !== prev.os2PagesByKey ||
    next.globalBrand !== prev.globalBrand ||
    next.navigation !== prev.navigation ||
    next.pageSections !== prev.pageSections ||
    next.sectionProps !== prev.sectionProps
  ) {
    return true;
  }
  for (const key of CANVAS_OVERLAY_KEYS) {
    if (next[key] !== prev[key]) return true;
  }
  return false;
}

export function buildPersistedOS2Fingerprint(): string {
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
