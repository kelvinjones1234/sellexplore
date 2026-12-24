import { getTemplateManifest } from "@/src/templates/manifests";
import {
  buildDefaultSectionInstance,
  createOS2InstanceId,
  type OS2BaseSlot,
  type OS2BlockInstance,
  type OS2CanvasLayoutOverlay,
  type OS2PageTemplateJson,
  type OS2Scope,
  type OS2SectionGroupJson,
  type OS2SectionInstance,
  type OS2SectionSchema,
} from "@/src/templates/os2.types";
import type {
  GlobalBrandDefaults,
  SectionControlDef,
  SectionNodeDef,
  SectionSchema,
  SectionSubSectionDef,
  TemplateManifestV2,
} from "@/src/templates/template.types";

export interface OS2EditorPageState {
  pageKey: string;
  route: string;
  title: string;
  isCustom: boolean;
  isPublished: boolean;
  templateJson: OS2PageTemplateJson;
}

export interface OS2NavItem {
  id?: string;
  label: string;
  href: string;
  disabled?: boolean;
}

export interface OS2SelectedBlockTarget {
  scope: OS2Scope;
  sectionId: string;
  blockId: string;
}

export const CANVAS_OVERLAY_KEYS = [
  "content",
  "mobileContent",
  "fontFamily",
  "fontSize",
  "textTransform",
  "textAlign",
  "textFormats",
  "lineHeight",
  "letterSpacing",
  "textColor",
  "buttonBackgrounds",
  "buttonBorderWidths",
  "buttonBorderColors",
  "buttonRadii",
  "buttonLinks",
  "iconProps",
  "positions",
  "sizes",
  "baseSlots",
  "zIndex",
  "isHidden",
] as const satisfies readonly (keyof OS2CanvasLayoutOverlay)[];

export const GLOBAL_BRAND_KEYS = [
  "primaryColor",
  "secondaryColor",
  "backgroundColor",
  "textColor",
  "headingFont",
  "bodyFont",
  "borderRadius",
  "navbarHeight",
] as const satisfies readonly (keyof GlobalBrandDefaults)[];

const DEFAULT_PREFIX_BY_SECTION_TYPE: Record<string, string> = {
  "header-navbar": "navbar-1",
  "hero-banner": "hero-1",
  "items-group": "items-group",
  "featured-products": "featured-1",
  "categories-rail": "categories-1",
  footer: "footer-1",
  "about-hero": "about-1",
  "about-gallery": "about-gallery",
  "about-offer": "about-offer",
  "categories-page": "categories-page-1",
  "main-category": "category-detail-1",
  "main-product": "product-detail-1",
  "rich-text": "rich-text",
};

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === "object" && !Array.isArray(val));
}

function remapNodeId(
  nodeId: string,
  oldPrefix: string | undefined,
  newSectionId: string,
  sectionType: string,
): string {
  if (nodeId.startsWith("$section-")) {
    return `${newSectionId}-${nodeId.slice("$section-".length)}`;
  }
  if (sectionType === "about-offer") {
    if (newSectionId === "about-offer") return nodeId;
    if (nodeId.startsWith("about-1-")) {
      return `${newSectionId}-${nodeId.slice("about-1-".length)}`;
    }
    return nodeId;
  }
  if (!oldPrefix || newSectionId === oldPrefix) {
    return nodeId;
  }
  if (nodeId === oldPrefix) return newSectionId;
  if (nodeId.startsWith(`${oldPrefix}-`)) {
    return `${newSectionId}-${nodeId.slice(oldPrefix.length + 1)}`;
  }
  if (nodeId.startsWith(`${oldPrefix}_`)) {
    return `${newSectionId}_${nodeId.slice(oldPrefix.length + 1)}`;
  }
  return nodeId;
}

export interface OS2DynamicSectionSchema extends SectionSchema {
  type: string;
  duplicatable: boolean;
  os2Schema?: OS2SectionSchema;
}

export function getOS2SectionDynamicSchema(
  sectionId: string,
  instance: OS2SectionInstance | undefined,
  manifest: TemplateManifestV2,
): OS2DynamicSectionSchema | null {
  if (!instance) return null;
  const os2Schema = manifest.os2Sections[instance.type];
  const legacyDirect = manifest.sectionSchemas?.[sectionId];
  const defaultPrefix = DEFAULT_PREFIX_BY_SECTION_TYPE[instance.type];

  const baseNodes: SectionNodeDef[] =
    os2Schema?.editableNodes ?? legacyDirect?.editableNodes ?? [];
  const editableNodes: SectionNodeDef[] = baseNodes.map((node) => ({
    ...node,
    id: remapNodeId(node.id, defaultPrefix, sectionId, instance.type),
  }));
  const seenNodeIds = new Set<string>(editableNodes.map((n) => n.id));
  const pushNode = (node: SectionNodeDef) => {
    if (seenNodeIds.has(node.id)) return;
    seenNodeIds.add(node.id);
    editableNodes.push(node);
  };

  if (
    instance.type === "product-rail" &&
    instance.settings?.showPulseDot === true
  ) {
    pushNode({
      id: `${sectionId}-pulse-dot`,
      label: "Status Indicator",
      kind: "icon",
      defaultIconName: "square",
    });
  }

  if (instance.blocks && instance.blockOrder && instance.blockOrder.length > 0) {
    for (const blockId of instance.blockOrder) {
      const block = instance.blocks[blockId];
      if (!block || block.disabled) continue;

      if (block.type === "eyebrow") {
        pushNode({
          id: `${sectionId}-${blockId}-text`,
          label: "Eyebrow Label",
          kind: "text",
        });
      } else if (block.type === "heading") {
        pushNode({
          id: `${sectionId}-${blockId}-text`,
          label: "Heading",
          kind: "heading",
        });
      } else if (block.type === "text") {
        pushNode({
          id: `${sectionId}-${blockId}-text`,
          label: "Body Text",
          kind: "text",
        });
      } else if (block.type === "buttons") {
        pushNode({
          id: `${sectionId}-${blockId}-primary`,
          label: "Primary Button",
          kind: "button",
        });
        const secLabel = block.settings?.secondaryLabel;
        if (typeof secLabel === "string" && secLabel.trim().length > 0) {
          pushNode({
            id: `${sectionId}-${blockId}-secondary`,
            label: "Secondary Button",
            kind: "button",
          });
        }
      } else if (block.type === "value" || block.type === "pillar") {
        if (
          block.type === "value" ||
          block.settings?.icon ||
          block.style?.iconName
        ) {
          pushNode({
            id: `${sectionId}-${blockId}-icon`,
            label: "Pillar Icon",
            kind: "icon",
            defaultIconName:
              (typeof block.settings?.icon === "string" &&
                block.settings.icon) ||
              (typeof block.style?.iconName === "string" &&
                block.style.iconName) ||
              "shield-check",
          });
        }
        pushNode({
          id: `${sectionId}-${blockId}-title`,
          label: "Pillar Title",
          kind: "heading",
        });
        pushNode({
          id: `${sectionId}-${blockId}-desc`,
          label: "Pillar Description",
          kind: "text",
        });
      } else if (block.type === "question") {
        pushNode({
          id: `${sectionId}-${blockId}-question`,
          label: "Question",
          kind: "heading",
        });
        pushNode({
          id: `${sectionId}-${blockId}-answer`,
          label: "Answer",
          kind: "text",
        });
      } else if (instance.type === "main-product") {
        if (block.type === "title") {
          pushNode({
            id: `${sectionId}-product-title`,
            label: "Product Title",
            kind: "heading",
            readOnly: true,
          });
        } else if (block.type === "price") {
          pushNode({
            id: `${sectionId}-product-price`,
            label: "Product Price",
            kind: "text",
            readOnly: true,
          });
        } else if (block.type === "description") {
          pushNode({
            id: `${sectionId}-product-description`,
            label: "Product Description",
            kind: "text",
            readOnly: true,
          });
        } else if (block.type === "variant_picker") {
          pushNode({
            id: `${sectionId}-variant-label`,
            label: "Options Label",
            kind: "text",
          });
        } else if (block.type === "buy_buttons") {
          pushNode({
            id: `${sectionId}-buy-add`,
            label: "Add to Cart Button",
            kind: "button",
          });
          pushNode({
            id: `${sectionId}-buy-now`,
            label: "Buy Now Button",
            kind: "button",
          });
        } else if (block.type === "trust_badges") {
          pushNode({
            id: `${sectionId}-trust-1-icon`,
            label: "Trust Badge 1 Icon",
            kind: "icon",
            defaultIconName: "truck",
          });
          pushNode({
            id: `${sectionId}-trust-1-label`,
            label: "Trust Badge 1 Label",
            kind: "text",
          });
          pushNode({
            id: `${sectionId}-trust-2-icon`,
            label: "Trust Badge 2 Icon",
            kind: "icon",
            defaultIconName: "shield-check",
          });
          pushNode({
            id: `${sectionId}-trust-2-label`,
            label: "Trust Badge 2 Label",
            kind: "text",
          });
        }
      }
    }
  }

  const baseSubSections: SectionSubSectionDef[] | undefined =
    os2Schema?.subSections ?? legacyDirect?.subSections;
  const subSections = baseSubSections?.map((sub) => ({
    ...sub,
    id: remapNodeId(sub.id, defaultPrefix, sectionId, instance.type),
  }));

  const controls: SectionControlDef[] =
    os2Schema?.legacyControls ?? legacyDirect?.controls ?? [];

  const isHeaderOrFooter =
    os2Schema?.enabledOn?.groups?.includes("header") ||
    os2Schema?.enabledOn?.groups?.includes("footer");

  return {
    id: sectionId,
    type: instance.type,
    label: os2Schema?.name ?? legacyDirect?.label ?? sectionId,
    description: os2Schema?.description ?? legacyDirect?.description ?? "",
    pageId: legacyDirect?.pageId ?? "page",
    removable: (os2Schema?.limit ?? 99) > 1 || os2Schema?.limit === undefined,
    reorderable: !isHeaderOrFooter,
    duplicatable: (os2Schema?.limit ?? 99) > 1,
    editableNodes,
    subSections,
    controls,
    os2Schema,
  };
}

export function resolveOS2SubSectionSchema(
  subSectionId: string,
  manifest: TemplateManifestV2,
  activeContainers?: {
    headerGroup?: OS2SectionGroupJson | null;
    pageTemplate?: OS2PageTemplateJson | null;
    footerGroup?: OS2SectionGroupJson | null;
  },
): SectionSchema | null {
  if (manifest.sectionSchemas?.[subSectionId]) {
    return manifest.sectionSchemas[subSectionId];
  }

  const allContainers = [
    activeContainers?.headerGroup,
    activeContainers?.pageTemplate,
    activeContainers?.footerGroup,
  ];
  for (const container of allContainers) {
    if (!container) continue;
    for (const secId of container.order) {
      const sec = container.sections[secId];
      if (!sec) continue;
      const dyn = getOS2SectionDynamicSchema(secId, sec, manifest);
      const matchedSub = dyn?.subSections?.find((s) => s.id === subSectionId);
      if (!matchedSub) continue;

      const templateSubKey = matchedSub.id.startsWith(`${secId}-`)
        ? `${DEFAULT_PREFIX_BY_SECTION_TYPE[sec.type] ?? secId}-${matchedSub.id.slice(secId.length + 1)}`
        : matchedSub.id;
      const templateSchema = manifest.sectionSchemas?.[templateSubKey];
      if (templateSchema) {
        return {
          ...templateSchema,
          id: subSectionId,
          editableNodes: templateSchema.editableNodes.map((n) => ({
            ...n,
            id: n.id.startsWith(`${templateSubKey}-`)
              ? `${subSectionId}-${n.id.slice(templateSubKey.length + 1)}`
              : n.id,
          })),
        };
      }
      return {
        id: subSectionId,
        label: matchedSub.shortLabel,
        description: dyn?.description ?? "",
        pageId: "page",
        editableNodes: [],
        controls: [
          {
            type: "backgroundMedia",
            label: "Card Media",
            maxImages: 3,
            allowAnimation: true,
          },
          { type: "overlay", label: "Card Overlay", allowOpacity: true },
        ],
      };
    }
  }
  return null;
}

export function getOS2ActiveMediaSectionIds(
  headerGroup: OS2SectionGroupJson,
  pageTemplate: OS2PageTemplateJson,
  footerGroup: OS2SectionGroupJson,
  manifest: TemplateManifestV2,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  const containers = [headerGroup, pageTemplate, footerGroup];

  for (const container of containers) {
    for (const secId of container.order) {
      const inst = container.sections[secId];
      if (!inst) continue;
      const dyn = getOS2SectionDynamicSchema(secId, inst, manifest);
      if (dyn?.subSections?.length) {
        for (const sub of dyn.subSections) {
          const subSchema = resolveOS2SubSectionSchema(sub.id, manifest, {
            headerGroup,
            pageTemplate,
            footerGroup,
          });
          const hasMedia =
            subSchema?.controls.some((c) => c.type === "backgroundMedia") ?? true;
          if (hasMedia && !seen.has(sub.id)) {
            seen.add(sub.id);
            result.push(sub.id);
          }
        }
      } else {
        const hasLegacyMedia = Boolean(
          dyn?.controls.some((c) => c.type === "backgroundMedia"),
        );
        const hasOS2ImageSetting = Boolean(
          dyn?.os2Schema?.settings.some(
            (s) => s.type === "image_picker" || s.type === "image_list",
          ),
        );
        if ((hasLegacyMedia || hasOS2ImageSetting) && !seen.has(secId)) {
          seen.add(secId);
          result.push(secId);
        }
      }
    }
  }
  return result;
}

export interface ProjectedFlatSlices {
  pageSections: Record<string, string[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  content: Record<string, string>;
  mobileContent: Record<string, string>;
  fontFamily: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fontSize: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  textTransform: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  textAlign: Record<string, any>;
  textFormats: Record<string, string[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lineHeight: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  letterSpacing: Record<string, any>;
  textColor: Record<string, string>;
  buttonBackgrounds: Record<string, string>;
  buttonBorderWidths: Record<string, string>;
  buttonBorderColors: Record<string, string>;
  buttonRadii: Record<string, string>;
  buttonLinks: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  iconProps: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  positions: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sizes: Record<string, any>;
  baseSlots: Record<string, Partial<Record<"desktop" | "mobile", OS2BaseSlot>>>;
  zIndex: Record<string, number>;
  isHidden: Record<string, boolean>;
}

export function createEmptyFlatSlices(
  activePageKey: string,
  pageOrder: string[],
): ProjectedFlatSlices {
  return {
    pageSections: { [activePageKey]: [...pageOrder] },
    sectionProps: {},
    content: {},
    mobileContent: {},
    fontFamily: {},
    fontSize: {},
    textTransform: {},
    textAlign: {},
    textFormats: {},
    lineHeight: {},
    letterSpacing: {},
    textColor: {},
    buttonBackgrounds: {},
    buttonBorderWidths: {},
    buttonBorderColors: {},
    buttonRadii: {},
    buttonLinks: {},
    iconProps: {},
    positions: {},
    sizes: {},
    baseSlots: {},
    zIndex: {},
    isHidden: {},
  };
}

export function projectOS2PageIntoFlatSlices(
  headerGroup: OS2SectionGroupJson,
  pageTemplate: OS2PageTemplateJson,
  footerGroup: OS2SectionGroupJson,
  activePageKey: string,
): ProjectedFlatSlices {
  const flat = createEmptyFlatSlices(activePageKey, pageTemplate.order ?? []);

  for (const container of [headerGroup, pageTemplate, footerGroup]) {
    if (!container?.sections) continue;
    for (const secId of container.order ?? Object.keys(container.sections)) {
      const inst = container.sections[secId];
      if (!inst) continue;

      flat.sectionProps[secId] = {
        ...(isPlainRecord(inst.settings) ? inst.settings : {}),
        ...(inst.disabled ? { hidden: true } : {}),
      };

      const canvas = inst.canvas;
      if (!canvas) continue;

      if (isPlainRecord(canvas.subSections)) {
        for (const [subId, subProps] of Object.entries(canvas.subSections)) {
          if (isPlainRecord(subProps)) {
            flat.sectionProps[subId] = { ...subProps };
          }
        }
      }

      for (const mapKey of CANVAS_OVERLAY_KEYS) {
        const srcMap = canvas[mapKey];
        if (!isPlainRecord(srcMap)) continue;
        const targetMap = flat[mapKey] as Record<string, unknown>;
        for (const [nodeId, val] of Object.entries(srcMap)) {
          targetMap[nodeId] = val;
        }
      }
    }
  }

  return flat;
}

export interface PackableBuilderState {
  activeTemplateId: string;
  activePageKey: string;
  globalBrand: GlobalBrandDefaults;
  navigation: OS2NavItem[];
  os2SettingsData: Record<string, unknown>;
  os2HeaderGroup: OS2SectionGroupJson;
  os2FooterGroup: OS2SectionGroupJson;
  os2PagesByKey: Record<string, OS2EditorPageState>;
  pageSections: Record<string, string[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sectionProps: Record<string, Record<string, any>>;
  content: Record<string, string>;
  mobileContent: Record<string, string>;
  fontFamily: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fontSize: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  textTransform: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  textAlign: Record<string, any>;
  textFormats: Record<string, string[]>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lineHeight: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  letterSpacing: Record<string, any>;
  textColor: Record<string, string>;
  buttonBackgrounds: Record<string, string>;
  buttonBorderWidths: Record<string, string>;
  buttonBorderColors: Record<string, string>;
  buttonRadii: Record<string, string>;
  buttonLinks: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  iconProps: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  positions: Record<string, any>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sizes: Record<string, any>;
  baseSlots?: Record<string, Partial<Record<"desktop" | "mobile", OS2BaseSlot>>>;
  zIndex: Record<string, number>;
  isHidden: Record<string, boolean>;
}

export function packFlatSlicesIntoOS2Containers(
  state: PackableBuilderState,
  manifestOverride?: TemplateManifestV2,
): {
  headerGroup: OS2SectionGroupJson;
  activePageTemplate: OS2PageTemplateJson;
  footerGroup: OS2SectionGroupJson;
  settingsData: Record<string, unknown>;
  navigation: { label: string; href: string }[];
} {
  const rawManifest =
    manifestOverride ?? getTemplateManifest(state.activeTemplateId);
  const manifest = rawManifest as TemplateManifestV2;

  const activePage = state.os2PagesByKey[state.activePageKey];
  const basePageTemplate: OS2PageTemplateJson = activePage?.templateJson ?? {
    sections: {},
    order: [],
  };

  const activePageOrder =
    state.pageSections[state.activePageKey] &&
    state.pageSections[state.activePageKey].length > 0
      ? state.pageSections[state.activePageKey]
      : basePageTemplate.order;

  type OwnerSlot = {
    sectionId: string;
    instance: OS2SectionInstance;
    nodeIds: Set<string>;
    subSectionIds: Set<string>;
    canvas: OS2CanvasLayoutOverlay;
  };

  const slotsBySectionId = new Map<string, OwnerSlot>();
  const subSectionToSectionId = new Map<string, string>();
  const orderedSectionIds: string[] = [];

  const cloneContainerClean = (
    container: OS2SectionGroupJson | OS2PageTemplateJson,
    orderOverride?: string[],
  ) => {
    const order = (orderOverride ?? container.order ?? []).filter(
      (id) => Boolean(container.sections?.[id]),
    );
    const sections: Record<string, OS2SectionInstance> = {};

    for (const secId of order) {
      const orig = container.sections[secId];
      if (!orig) continue;

      const flatSecProps = state.sectionProps[secId];
      let nextSettings = isPlainRecord(orig.settings) ? { ...orig.settings } : {};
      let disabled = orig.disabled;

      if (flatSecProps) {
        const { hidden, ...restProps } = flatSecProps;
        nextSettings = restProps;
        disabled = typeof hidden === "boolean" ? hidden : orig.disabled;
      }

      const nextInst: OS2SectionInstance = {
        type: orig.type,
        ...(disabled ? { disabled: true } : {}),
        settings: nextSettings,
        ...(orig.blocks ? { blocks: orig.blocks } : {}),
        ...(orig.blockOrder ? { blockOrder: [...orig.blockOrder] } : {}),
      };
      sections[secId] = nextInst;

      const dyn = getOS2SectionDynamicSchema(secId, nextInst, manifest);
      const nodeIds = new Set<string>(
        (dyn?.editableNodes ?? []).map((n) => n.id),
      );
      const subSectionIds = new Set<string>(
        (dyn?.subSections ?? []).map((s) => s.id),
      );
      for (const subId of subSectionIds) {
        subSectionToSectionId.set(subId, secId);
      }

      slotsBySectionId.set(secId, {
        sectionId: secId,
        instance: nextInst,
        nodeIds,
        subSectionIds,
        canvas: {},
      });
      orderedSectionIds.push(secId);
    }

    return { sections, order };
  };

  const headerGroup = cloneContainerClean(state.os2HeaderGroup);
  const activePageTemplate = cloneContainerClean(
    basePageTemplate,
    activePageOrder,
  );
  const footerGroup = cloneContainerClean(state.os2FooterGroup);

  const longestFirstIds = [...orderedSectionIds].sort(
    (a, b) => b.length - a.length,
  );

  const resolveOwnerSection = (nodeOrSubId: string): OwnerSlot | undefined => {
    for (const secId of orderedSectionIds) {
      const slot = slotsBySectionId.get(secId);
      if (slot?.nodeIds.has(nodeOrSubId)) return slot;
    }
    const directSubOwner = subSectionToSectionId.get(nodeOrSubId);
    if (directSubOwner) return slotsBySectionId.get(directSubOwner);

    for (const secId of longestFirstIds) {
      if (
        nodeOrSubId === secId ||
        nodeOrSubId.startsWith(`${secId}-`) ||
        nodeOrSubId.startsWith(`${secId}_`)
      ) {
        return slotsBySectionId.get(secId);
      }
    }
    const fallbackId = activePageTemplate.order[0] ?? orderedSectionIds[0];
    return fallbackId ? slotsBySectionId.get(fallbackId) : undefined;
  };

  for (const [subId, ownerSecId] of subSectionToSectionId.entries()) {
    const flatSubProps = state.sectionProps[subId];
    if (!flatSubProps || Object.keys(flatSubProps).length === 0) continue;
    const slot = slotsBySectionId.get(ownerSecId);
    if (!slot) continue;
    if (!slot.canvas.subSections) slot.canvas.subSections = {};
    slot.canvas.subSections[subId] = { ...flatSubProps };
  }

  for (const mapKey of CANVAS_OVERLAY_KEYS) {
    const flatMap = state[mapKey] as Record<string, unknown> | undefined;
    if (!flatMap || typeof flatMap !== "object") continue;

    for (const [nodeId, val] of Object.entries(flatMap)) {
      if (val === undefined) continue;
      const slot = resolveOwnerSection(nodeId);
      if (!slot) continue;
      if (!slot.canvas[mapKey]) {
        (slot.canvas as Record<string, unknown>)[mapKey] = {};
      }
      (slot.canvas[mapKey] as Record<string, unknown>)[nodeId] = val;
    }
  }

  for (const slot of slotsBySectionId.values()) {
    if (Object.keys(slot.canvas).length > 0) {
      slot.instance.canvas = slot.canvas;
    }
  }

  const nextSettingsData: Record<string, unknown> = {
    ...state.os2SettingsData,
  };
  for (const brandKey of GLOBAL_BRAND_KEYS) {
    const val = state.globalBrand[brandKey];
    if (typeof val === "string" && val.length > 0) {
      nextSettingsData[brandKey] = val;
    }
  }

  const nextNavigation = state.navigation
    .map((item) => ({
      label: typeof item.label === "string" ? item.label.trim() : "",
      href: typeof item.href === "string" ? item.href.trim() : "/",
    }))
    .filter((item) => item.label.length > 0 || item.href.length > 0);

  return {
    headerGroup,
    activePageTemplate,
    footerGroup,
    settingsData: nextSettingsData,
    navigation: nextNavigation,
  };
}

export function cloneOS2SectionWithNewId(
  source: OS2SectionInstance,
  oldId: string,
  newId: string,
): OS2SectionInstance {
  const cloned = JSON.parse(JSON.stringify(source)) as OS2SectionInstance;

  const blockIdMap = new Map<string, string>();
  if (cloned.blocks && cloned.blockOrder) {
    const nextBlocks: Record<string, OS2BlockInstance> = {};
    const nextOrder: string[] = [];
    for (const bId of cloned.blockOrder) {
      const b = cloned.blocks[bId];
      if (!b) continue;
      const newBlockId = createOS2InstanceId(b.type);
      blockIdMap.set(bId, newBlockId);
      nextBlocks[newBlockId] = b;
      nextOrder.push(newBlockId);
    }
    cloned.blocks = nextBlocks;
    cloned.blockOrder = nextOrder;
  }

  if (cloned.canvas) {
    const oldPrefix =
      source.type === "about-offer" && oldId === "about-offer"
        ? "about-1"
        : DEFAULT_PREFIX_BY_SECTION_TYPE[source.type] === oldId
          ? oldId
          : source.type in DEFAULT_PREFIX_BY_SECTION_TYPE
            ? DEFAULT_PREFIX_BY_SECTION_TYPE[source.type]
            : oldId;

    const remapKey = (k: string) => {
      let next = k;
      if (next.startsWith(`${oldId}-`)) {
        next = `${newId}-${next.slice(oldId.length + 1)}`;
      } else if (next.startsWith(`${oldId}_`)) {
        next = `${newId}_${next.slice(oldId.length + 1)}`;
      } else if (oldPrefix !== oldId && next.startsWith(`${oldPrefix}-`)) {
        next = `${newId}-${next.slice(oldPrefix.length + 1)}`;
      }
      for (const [oldBlockId, newBlockId] of blockIdMap.entries()) {
        if (next.includes(`-${oldBlockId}-`)) {
          next = next.replace(`-${oldBlockId}-`, `-${newBlockId}-`);
          break;
        }
        if (next.endsWith(`-${oldBlockId}`)) {
          next = `${next.slice(0, -oldBlockId.length)}${newBlockId}`;
          break;
        }
      }
      return next;
    };

    const nextCanvas: OS2CanvasLayoutOverlay = {};
    if (cloned.canvas.subSections) {
      nextCanvas.subSections = {};
      for (const [subKey, subVal] of Object.entries(cloned.canvas.subSections)) {
        nextCanvas.subSections[remapKey(subKey)] = subVal;
      }
    }
    for (const mapKey of CANVAS_OVERLAY_KEYS) {
      const m = cloned.canvas[mapKey];
      if (!isPlainRecord(m)) continue;
      const outMap: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(m)) {
        outMap[remapKey(k)] = v;
      }
      (nextCanvas as Record<string, unknown>)[mapKey] = outMap;
    }
    cloned.canvas = nextCanvas;
  }

  return cloned;
}

export function createOS2SectionForStore(
  schema: OS2SectionSchema,
): OS2SectionInstance {
  return buildDefaultSectionInstance(schema, 0);
}
