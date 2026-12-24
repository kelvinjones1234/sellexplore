import type React from "react";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import type { UIProduct } from "@/src/storefront-core/catalog";
import type { Product } from "@/src/storefront-core/product";
import type {
  SectionControlDef,
  SectionNodeDef,
  SectionSubSectionDef,
  StorefrontStoreData,
} from "@/src/templates/template.types";

export type OS2SettingType =
  | "text"
  | "textarea"
  | "richtext"
  | "color"
  | "color_scheme"
  | "image_picker"
  | "image_list"
  | "alignment"
  | "url"
  | "select"
  | "range"
  | "checkbox"
  | "category_picker"
  | "product_picker"
  | "collection_source"
  | "icon_picker"
  | "font_picker";

export interface OS2SettingOption {
  value: string;
  label: string;
}

export interface OS2SettingSchema {
  id: string;
  type: OS2SettingType;
  label: string;
  default?: unknown;
  info?: string;
  placeholder?: string;
  options?: OS2SettingOption[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface OS2BlockSchema {
  type: string;
  name: string;
  limit?: number;
  settings: OS2SettingSchema[];
}

export type OS2SectionCategory =
  | "Hero"
  | "Merchandising"
  | "Story"
  | "Trust"
  | "Layout"
  | "Page Core";

export interface OS2SectionPreset {
  name: string;
  settings?: Record<string, unknown>;
  blocks?: { type: string; settings?: Record<string, unknown> }[];
}

export interface OS2SectionSchema {
  type: string;
  name: string;
  category: OS2SectionCategory;
  description?: string;
  limit?: number;
  maxBlocks?: number;
  enabledOn?: {
    templates?: string[];
    groups?: ("header" | "footer")[];
  };
  settings: OS2SettingSchema[];
  blocks?: OS2BlockSchema[];
  presets?: OS2SectionPreset[];
  editableNodes?: SectionNodeDef[];
  subSections?: SectionSubSectionDef[];
  legacyControls?: SectionControlDef[];
  floatingOverlay?: boolean;
}

export interface OS2IconNodeStyle {
  name?: string;
  color?: string;
  size?: { desktop?: number; mobile?: number };
  backgroundColor?: string;
  borderWidth?: string;
  borderColor?: string;
  borderRadius?: string;
  padding?: number;
  rotation?: number;
  opacity?: number;
  position?: "left" | "right";
}

export interface OS2BaseSlot {
  width: number;
  height: number;
}

export interface OS2CanvasLayoutOverlay {
  content?: Record<string, string>;
  mobileContent?: Record<string, string>;
  fontFamily?: Record<string, string>;
  fontSize?: Record<string, { desktop?: number; mobile?: number }>;
  textTransform?: Record<
    string,
    {
      desktop?: "none" | "uppercase" | "lowercase" | "capitalize";
      mobile?: "none" | "uppercase" | "lowercase" | "capitalize";
    }
  >;
  textAlign?: Record<
    string,
    {
      desktop?: "left" | "center" | "right" | "justify";
      mobile?: "left" | "center" | "right" | "justify";
    }
  >;
  textFormats?: Record<string, string[]>;
  lineHeight?: Record<string, { desktop?: number; mobile?: number }>;
  letterSpacing?: Record<string, { desktop?: number; mobile?: number }>;
  textColor?: Record<string, string>;
  buttonBackgrounds?: Record<string, string>;
  buttonBorderWidths?: Record<string, string>;
  buttonBorderColors?: Record<string, string>;
  buttonRadii?: Record<string, string>;
  buttonLinks?: Record<string, string>;
  iconProps?: Record<string, OS2IconNodeStyle>;
  positions?: Record<
    string,
    {
      desktop?: { x: number; y: number };
      mobile?: { x: number; y: number };
    }
  >;
  sizes?: Record<
    string,
    {
      desktop?: { width?: number; height?: number; fontScale: number };
      mobile?: { width?: number; height?: number; fontScale: number };
    }
  >;
  baseSlots?: Record<
    string,
    {
      desktop?: OS2BaseSlot;
      mobile?: OS2BaseSlot;
    }
  >;
  zIndex?: Record<string, number>;
  isHidden?: Record<string, boolean>;
  subSections?: Record<string, Record<string, unknown>>;
}

export interface OS2BlockStyle {
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: string;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
  fontWeight?: "400" | "500" | "600" | "700";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline";
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  textAlign?: "left" | "center" | "right";
  borderRadius?: string;
  iconName?: string;
  iconPosition?: "left" | "right";
  iconSize?: number;
  iconColor?: string;
  iconRotation?: number;
}

export interface OS2BlockInstance {
  type: string;
  disabled?: boolean;
  settings: Record<string, unknown>;
  style?: OS2BlockStyle;
}

export interface OS2SectionInstance {
  type: string;
  disabled?: boolean;
  settings: Record<string, unknown>;
  blocks?: Record<string, OS2BlockInstance>;
  blockOrder?: string[];
  canvas?: OS2CanvasLayoutOverlay;
}

export interface OS2PageTemplateJson {
  sections: Record<string, OS2SectionInstance>;
  order: string[];
}

export interface OS2SectionGroupJson {
  sections: Record<string, OS2SectionInstance>;
  order: string[];
}

export interface OS2ThemeSettingsGroup {
  name: string;
  settings: OS2SettingSchema[];
}

export interface OS2ColorScheme {
  id: string;
  label: string;
  background: string;
  surface: string;
  text: string;
  accent: string;
}

export interface OS2ThemePreset {
  id: string;
  name: string;
  description?: string;
  settingsData: Record<string, unknown>;
}

export type OS2Scope = "header" | "page" | "footer";

export type OS2RouteEntity =
  | { kind: "none" }
  | {
      kind: "product";
      product: Product;
      recommended: Product[];
    }
  | {
      kind: "category";
      category: {
        id?: string;
        name: string;
        slug?: string;
        description?: string | null;
        image?: string | null;
      };
      products: UIProduct[];
    }
  | {
      kind: "custom-page";
      title: string;
      slug: string;
    };

export interface OS2SectionRenderProps {
  sectionId: string;
  scope: OS2Scope;
  settings: Record<string, unknown>;
  blocks: Record<string, OS2BlockInstance>;
  blockOrder: string[];
  canvas?: OS2CanvasLayoutOverlay;
  storeData: StorefrontStoreData;
  catalog?: StoreCatalogData | null;
  storeSlug: string;
  navigation: { label: string; href: string }[];
  settingsData: Record<string, unknown>;
  colorSchemes?: Record<string, OS2ColorScheme>;
  routeEntity: OS2RouteEntity;
  isPreview: boolean;
  isDesignMode: boolean;
}

export type OS2SectionComponent = React.ComponentType<OS2SectionRenderProps>;

export interface TemplateOS2Bundle {
  id: string;
  sections: Readonly<Record<string, OS2SectionComponent | undefined>>;
}

/**
 * Strongly typed bundle factory ensuring every section key declared in a
 * manifest's `os2Sections` maps to a concrete React section component at
 * compile time without `any` casts.
 */
export function createOS2ThemeBundle<TSectionType extends string>(
  id: string,
  sections: Record<TSectionType, OS2SectionComponent>,
): TemplateOS2Bundle {
  return { id, sections };
}

export function createOS2InstanceId(prefix: string): string {
  const clean = prefix.replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${clean}_${suffix}`;
}

export function buildDefaultSectionInstance(
  schema: OS2SectionSchema,
  presetIndex = 0,
): OS2SectionInstance {
  const preset = schema.presets?.[presetIndex];
  const settings: Record<string, unknown> = {};

  for (const field of schema.settings) {
    if (field.default !== undefined) {
      settings[field.id] = field.default;
    }
  }
  if (preset?.settings) {
    Object.assign(settings, preset.settings);
  }

  const blocks: Record<string, OS2BlockInstance> = {};
  const blockOrder: string[] = [];

  if (preset?.blocks && schema.blocks) {
    for (const presetBlock of preset.blocks) {
      const blockSchema = schema.blocks.find((b) => b.type === presetBlock.type);
      if (!blockSchema) continue;
      const blockSettings: Record<string, unknown> = {};
      for (const field of blockSchema.settings) {
        if (field.default !== undefined) {
          blockSettings[field.id] = field.default;
        }
      }
      if (presetBlock.settings) {
        Object.assign(blockSettings, presetBlock.settings);
      }
      const blockId = createOS2InstanceId(presetBlock.type);
      blocks[blockId] = {
        type: presetBlock.type,
        settings: blockSettings,
      };
      blockOrder.push(blockId);
    }
  }

  return {
    type: schema.type,
    settings,
    ...(schema.blocks && schema.blocks.length > 0
      ? { blocks, blockOrder }
      : {}),
  };
}

export function buildDefaultBlockInstance(
  blockSchema: OS2BlockSchema,
): OS2BlockInstance {
  const settings: Record<string, unknown> = {};
  for (const field of blockSchema.settings) {
    if (field.default !== undefined) {
      settings[field.id] = field.default;
    }
  }
  return {
    type: blockSchema.type,
    settings,
  };
}

export function isSectionAllowedInTarget(
  schema: OS2SectionSchema,
  target: { scope: OS2Scope; pageKey: string; isCustomPage?: boolean },
  currentOrder: string[],
  currentSections: Record<string, OS2SectionInstance>,
): boolean {
  if (schema.limit !== undefined) {
    const count = currentOrder.filter(
      (id) => currentSections[id]?.type === schema.type,
    ).length;
    if (count >= schema.limit) return false;
  }

  const enabledOn = schema.enabledOn;
  if (!enabledOn) {
    // Sections without explicit `enabledOn` are reusable everywhere on pages (not header/footer groups unless specified)
    return target.scope === "page";
  }

  if (target.scope === "header" || target.scope === "footer") {
    return Boolean(enabledOn.groups?.includes(target.scope));
  }

  if (enabledOn.templates && enabledOn.templates.length > 0) {
    if (enabledOn.templates.includes("*")) return true;
    const matchKey = target.isCustomPage ? "custom-page" : target.pageKey;
    return enabledOn.templates.includes(matchKey);
  }

  return false;
}
