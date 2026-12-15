import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import type {
  StandardPageKey,
  TemplateManifestV2,
} from "@/src/templates/template.types";

const CANVAS_OVERLAY_KEYS = [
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
  "zIndex",
  "isHidden",
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function asBool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function clampInt(value: unknown, min: number, max: number): number | null {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function firstImage(props: Record<string, unknown>): string | null {
  if (Array.isArray(props.backgroundImages)) {
    const first = asString(props.backgroundImages[0]);
    if (first) return first;
  }
  return asString(props.backgroundImage);
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function findFirstSectionByType(
  sections: Record<string, OS2SectionInstance>,
  order: string[],
  type: string,
): OS2SectionInstance | undefined {
  for (const id of order) {
    const sec = sections[id];
    if (sec?.type === type) return sec;
  }
  return undefined;
}

function mapOverlayToBlockTheme(raw: unknown): string | null {
  const val = asString(raw);
  if (!val) return null;
  if (val === "classic-noir") return "dark-vignette";
  if (val === "accent-glow") return "brand-wash";
  if (val === "warm-cinematic") return "subtle";
  if (
    val === "frosted-glass" ||
    val === "dark-vignette" ||
    val === "brand-wash" ||
    val === "subtle" ||
    val === "none"
  ) {
    return val;
  }
  return null;
}

function mapAlignment(raw: unknown): "left" | "center" | "right" | null {
  const candidate =
    typeof raw === "string"
      ? raw
      : raw && typeof raw === "object" && "desktop" in raw
        ? (raw as { desktop?: unknown }).desktop
        : null;
  if (candidate === "start" || candidate === "left") return "left";
  if (candidate === "center") return "center";
  if (candidate === "end" || candidate === "right") return "right";
  return null;
}

function copyLegacySectionProps(
  target: OS2SectionInstance,
  rawProps: Record<string, unknown>,
): void {
  if (Object.keys(rawProps).length === 0) return;
  if (rawProps.hidden === true) target.disabled = true;
  const { hidden: _hidden, ...rest } = rawProps;
  void _hidden;
  target.settings = { ...target.settings, ...rest };
}

function attachCanvasNodeToSection(
  section: OS2SectionInstance,
  mapKey: (typeof CANVAS_OVERLAY_KEYS)[number],
  nodeId: string,
  val: unknown,
): void {
  if (!section.canvas) section.canvas = {};
  const map = (section.canvas[mapKey] as Record<string, unknown> | undefined) ?? {};
  map[nodeId] = val;
  (section.canvas as Record<string, unknown>)[mapKey] = map;
}

function resolveDefaultTemplateOwner(
  pageKey: string,
  nodeId: string,
): string | null {
  if (nodeId.startsWith("footer-1-")) return null;
  if (pageKey === "home") {
    if (nodeId.startsWith("hero-1-")) return "hero-1";
    if (nodeId.startsWith("items-group-")) return "items-group";
    if (nodeId.startsWith("featured-1-")) return "featured-1";
    if (nodeId.startsWith("categories-1-")) return "categories-1";
    return null;
  }
  if (pageKey === "about") {
    if (nodeId === "about-1-title" || nodeId === "about-1-intro") {
      return "about-1";
    }
    if (
      nodeId === "about-1-challenge-label" ||
      nodeId.startsWith("about-1-offer-")
    ) {
      return "about-offer";
    }
    return null;
  }
  if (pageKey === "categories-index" && nodeId.startsWith("categories-page-1-")) {
    return "categories-page-1";
  }
  if (pageKey === "category-detail" && nodeId.startsWith("category-detail-1-")) {
    return "category-detail-1";
  }
  if (pageKey === "product-detail" && nodeId.startsWith("product-detail-1-")) {
    return "product-detail-1";
  }
  return null;
}

/**
 * Returns true when `value` conforms to an OS 2.0 `{ sections, order }` container
 * whose section types exist in `manifest.os2Sections` (when `manifest` is supplied).
 * Preserves intentionally emptied `{ sections: {}, order: [] }` containers while
 * rejecting uninitialized `{}` or legacy v1 payloads (which lack `sections`/`order`).
 */
export function isValidOS2Container(
  value: unknown,
  manifest?: TemplateManifestV2,
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const rec = value as Record<string, unknown>;
  if (
    !rec.sections ||
    typeof rec.sections !== "object" ||
    Array.isArray(rec.sections) ||
    !Array.isArray(rec.order)
  ) {
    return false;
  }
  if (rec.order.length === 0) {
    return true;
  }
  if (!manifest) return true;
  const sections = rec.sections as Record<string, OS2SectionInstance | undefined>;
  return rec.order.some((id) => {
    if (typeof id !== "string") return false;
    const sec = Object.prototype.hasOwnProperty.call(sections, id)
      ? sections[id]
      : undefined;
    return Boolean(
      sec?.type &&
        Object.prototype.hasOwnProperty.call(manifest.os2Sections, sec.type),
    );
  });
}

function adaptDefaultTemplatePage(
  rec: Record<string, unknown>,
  pageKey: string,
  template: OS2PageTemplateJson,
): OS2PageTemplateJson {
  const sectionProps = asRecord(rec.sectionProps);
  const pageSections = asRecord(rec.pageSections);

  if (pageKey === "home" && Array.isArray(pageSections.home)) {
    const nextOrder: string[] = [];
    for (const id of pageSections.home) {
      if (
        typeof id === "string" &&
        id !== "footer-1" &&
        template.sections[id] &&
        !nextOrder.includes(id)
      ) {
        nextOrder.push(id);
      }
    }
    if (nextOrder.length > 0) {
      template.order = nextOrder;
    }
  }

  for (const secId of Object.keys(template.sections)) {
    const sec = template.sections[secId];
    const props = asRecord(sectionProps[secId]);
    copyLegacySectionProps(sec, props);
  }

  if (pageKey === "home" && template.sections["items-group"]) {
    const subIds = [
      "items-group-all",
      "items-group-featured",
      "items-group-recent",
    ];
    for (const subId of subIds) {
      const subProps = asRecord(sectionProps[subId]);
      if (Object.keys(subProps).length === 0) continue;
      const itemsSec = template.sections["items-group"];
      if (!itemsSec.canvas) itemsSec.canvas = {};
      if (!itemsSec.canvas.subSections) itemsSec.canvas.subSections = {};
      itemsSec.canvas.subSections[subId] = subProps;
    }
  }

  if (pageKey === "about" && template.sections["about-gallery"]) {
    for (let i = 0; i < 6; i++) {
      const subId = `about-gallery-${i}`;
      const subProps = asRecord(sectionProps[subId]);
      if (Object.keys(subProps).length === 0) continue;
      const gallerySec = template.sections["about-gallery"];
      if (!gallerySec.canvas) gallerySec.canvas = {};
      if (!gallerySec.canvas.subSections) gallerySec.canvas.subSections = {};
      gallerySec.canvas.subSections[subId] = subProps;
    }
  }

  for (const mapKey of CANVAS_OVERLAY_KEYS) {
    const flatMap = asRecord(rec[mapKey]);
    for (const [nodeId, val] of Object.entries(flatMap)) {
      if (val === undefined) continue;
      const ownerId = resolveDefaultTemplateOwner(pageKey, nodeId);
      if (!ownerId) continue;
      const ownerSec = template.sections[ownerId];
      if (!ownerSec) continue;
      attachCanvasNodeToSection(ownerSec, mapKey, nodeId, val);
    }
  }

  return template;
}

/**
 * Adapts a stored page payload into a valid OS 2.0 `OS2PageTemplateJson`.
 * - If `rawLayout` already conforms to `manifest`, returns it as-is.
 * - Otherwise clones the target manifest's default page template and carries over
 *   authored Classic v1 content, imagery, visibility flags, styling, geometry,
 *   and section order.
 */
export function adaptLegacyV1PageToOS2(
  rawLayout: unknown,
  pageKey: StandardPageKey | string,
  manifest: TemplateManifestV2,
): OS2PageTemplateJson {
  if (isValidOS2Container(rawLayout, manifest)) {
    return rawLayout as OS2PageTemplateJson;
  }

  const fallbackTemplate =
    pageKey in manifest.defaultPageTemplates
      ? manifest.defaultPageTemplates[pageKey as StandardPageKey]
      : manifest.defaultCustomPageTemplate;
  const template = cloneJson(fallbackTemplate);

  const rec = asRecord(rawLayout);
  if (Object.keys(rec).length === 0) {
    return template;
  }

  if (manifest.id === "default-template") {
    return adaptDefaultTemplatePage(rec, pageKey, template);
  }

  // Carry-over adapter for block-driven OS 2.0 themes (e.g., atelier-dawn)
  const content = asRecord(rec.content);
  const sectionProps = asRecord(rec.sectionProps);
  const buttonLinks = asRecord(rec.buttonLinks);
  const pageSections = asRecord(rec.pageSections);

  if (pageKey === "home") {
    const heroSec =
      template.sections["hero-1"] ??
      findFirstSectionByType(template.sections, template.order, "hero-banner");
    const heroProps = asRecord(sectionProps["hero-1"]);
    if (heroSec) {
      if (asBool(heroProps.hidden) === true) heroSec.disabled = true;
      const heroBg = firstImage(heroProps);
      if (heroBg) heroSec.settings.backgroundImage = heroBg;
      const overlay = mapOverlayToBlockTheme(heroProps.overlayStyle);
      if (overlay && "overlayStyle" in heroSec.settings) {
        heroSec.settings.overlayStyle = overlay;
      }
      const opacity = clampInt(heroProps.overlayOpacity, 0, 90);
      if (opacity !== null) {
        heroSec.settings.overlayOpacity = Math.round(opacity / 5) * 5;
      }
      const align = mapAlignment(heroProps.position);
      if (align) heroSec.settings.alignment = align;

      const blockOrder = heroSec.blockOrder ?? Object.keys(heroSec.blocks ?? {});
      const blocks = heroSec.blocks ?? {};
      const buttons = blockOrder
        .map((id) => blocks[id])
        .filter((b) => b?.type === "button");

      const headingBlock = blockOrder
        .map((id) => blocks[id])
        .find((b) => b?.type === "heading");
      const headline = asString(content["hero-1-headline"]);
      if (headingBlock && headline) headingBlock.settings.text = headline;

      const subBlock = blockOrder
        .map((id) => blocks[id])
        .find((b) => b?.type === "text");
      const subheading = asString(content["hero-1-subheading"]);
      if (subBlock && subheading) subBlock.settings.text = subheading;

      const btn1Label = asString(content["hero-1-button-1"]);
      const btn1Href = asString(buttonLinks["hero-1-button-1"]);
      const btn2Label = asString(content["hero-1-button-2"]);
      const btn2Href = asString(buttonLinks["hero-1-button-2"]);
      const buttonsBlock = blockOrder
        .map((id) => blocks[id])
        .find((b) => b?.type === "buttons");

      if (buttonsBlock) {
        if (btn1Label) buttonsBlock.settings.primaryLabel = btn1Label;
        if (btn1Href) buttonsBlock.settings.primaryHref = btn1Href;
        if (btn2Label) buttonsBlock.settings.secondaryLabel = btn2Label;
        if (btn2Href) buttonsBlock.settings.secondaryHref = btn2Href;
      } else {
        if (buttons[0]) {
          if (btn1Label) buttons[0].settings.label = btn1Label;
          if (btn1Href) buttons[0].settings.href = btn1Href;
        }
        if (buttons[1]) {
          if (btn2Label) buttons[1].settings.label = btn2Label;
          if (btn2Href) buttons[1].settings.href = btn2Href;
        }
      }
    }

    const featuredSec =
      template.sections["featured-1"] ??
      findFirstSectionByType(template.sections, template.order, "featured-products") ??
      findFirstSectionByType(template.sections, template.order, "featured-collection");
    const featuredProps = asRecord(sectionProps["featured-1"]);
    if (featuredSec) {
      if (asBool(featuredProps.hidden) === true) featuredSec.disabled = true;
      const fTitle = asString(content["featured-1-title"]);
      if (fTitle) featuredSec.settings.heading = fTitle;
      const cols = clampInt(featuredProps.columns, 2, 5);
      if (cols !== null) {
        featuredSec.settings.columns =
          typeof featuredSec.settings.columns === "string" ? String(cols) : cols;
      }
    }

    if (Array.isArray(pageSections.home) && pageSections.home.length > 0) {
      const mappedOrder: string[] = [];
      for (const id of pageSections.home) {
        if (typeof id === "string" && template.sections[id] && !mappedOrder.includes(id)) {
          mappedOrder.push(id);
        }
      }
      for (const fallbackId of template.order) {
        if (!mappedOrder.includes(fallbackId)) mappedOrder.push(fallbackId);
      }
      if (mappedOrder.length > 0) template.order = mappedOrder;
    }
  } else if (pageKey === "about") {
    const aboutSec = findFirstSectionByType(
      template.sections,
      template.order,
      "main-about",
    );
    const aboutProps = asRecord(sectionProps["about-1"]);
    if (aboutSec) {
      if (asBool(aboutProps.hidden) === true) aboutSec.disabled = true;
      const heroBg = firstImage(aboutProps);
      if (heroBg) {
        if ("coverImage" in aboutSec.settings) aboutSec.settings.coverImage = heroBg;
        else aboutSec.settings.heroImage = heroBg;
      }
      const title = asString(content["about-1-title"]);
      if (title) {
        if ("heading" in aboutSec.settings) aboutSec.settings.heading = title;
        else aboutSec.settings.title = title;
      }
      const intro = asString(content["about-1-intro"]);
      if (intro) {
        if ("story" in aboutSec.settings) aboutSec.settings.story = intro;
        else aboutSec.settings.intro = intro;
      }
    }
  }

  return template;
}

/**
 * Adapts a stored header group or extracts legacy v1 `navbar-1` overrides and
 * canvas node maps from `rawHomeLayout` without mutating inputs.
 */
export function adaptLegacyV1HeaderGroupToOS2(
  rawHeaderGroup: unknown,
  rawHomeLayout: unknown,
  manifest: TemplateManifestV2,
): OS2SectionGroupJson {
  if (isValidOS2Container(rawHeaderGroup, manifest)) {
    return rawHeaderGroup as OS2SectionGroupJson;
  }

  const group = cloneJson(manifest.defaultHeaderGroup);
  const homeRec = asRecord(rawHomeLayout);
  if (Object.keys(homeRec).length === 0) {
    return group;
  }

  const content = asRecord(homeRec.content);
  const sectionProps = asRecord(homeRec.sectionProps);
  const buttonLinks = asRecord(homeRec.buttonLinks);
  const navProps = asRecord(sectionProps["navbar-1"]);

  if (manifest.id === "default-template" && group.sections["navbar-1"]) {
    const nav = group.sections["navbar-1"];
    copyLegacySectionProps(nav, navProps);

    for (const mapKey of CANVAS_OVERLAY_KEYS) {
      const flatMap = asRecord(homeRec[mapKey]);
      for (const [nodeId, val] of Object.entries(flatMap)) {
        if (val !== undefined && nodeId.startsWith("navbar-1-")) {
          attachCanvasNodeToSection(nav, mapKey, nodeId, val);
        }
      }
    }
    return group;
  }

  const navSec =
    group.sections["header-1"] ??
    findFirstSectionByType(group.sections, group.order, "header-navbar");
  if (!navSec) return group;

  const schemaFields = new Set(
    (manifest.os2Sections[navSec.type]?.settings ?? []).map((s) => s.id),
  );

  const bg = asString(navProps.backgroundColor);
  if (bg && schemaFields.has("backgroundColor")) navSec.settings.backgroundColor = bg;

  const txt = asString(navProps.textColor);
  if (txt && schemaFields.has("textColor")) navSec.settings.textColor = txt;

  const border = asString(navProps.borderColor);
  if (border && schemaFields.has("borderColor")) navSec.settings.borderColor = border;

  const navAlign = mapAlignment(navProps.navAlignment);
  if (navAlign && schemaFields.has("navAlignment")) {
    navSec.settings.navAlignment = navAlign;
  }

  const showCart = asBool(navProps.showCart);
  if (showCart !== null) {
    if (schemaFields.has("showCartButton")) navSec.settings.showCartButton = showCart;
    else if (schemaFields.has("showCart")) navSec.settings.showCart = showCart;
  }

  const brandText = asString(content["navbar-1-brand"]);
  if (brandText && schemaFields.has("brandText")) {
    navSec.settings.brandText = brandText;
  }

  const ctaLabel = asString(content["navbar-1-cta"]);
  if (ctaLabel && schemaFields.has("ctaLabel")) {
    navSec.settings.ctaLabel = ctaLabel;
  }

  const ctaHref = asString(buttonLinks["navbar-1-cta"]);
  if (ctaHref && schemaFields.has("ctaHref")) {
    navSec.settings.ctaHref = ctaHref;
  }

  if (asBool(navProps.hidden) === true) navSec.disabled = true;

  return group;
}

/**
 * Adapts a stored footer group or falls back to extracting legacy v1 `footer-1`
 * customizations + canvas visual maps from `rawHomeLayout`.
 */
export function adaptLegacyV1FooterGroupToOS2(
  rawFooterGroup: unknown,
  rawHomeLayout: unknown,
  manifest: TemplateManifestV2,
): OS2SectionGroupJson {
  if (isValidOS2Container(rawFooterGroup, manifest)) {
    return rawFooterGroup as OS2SectionGroupJson;
  }

  const group = cloneJson(manifest.defaultFooterGroup);
  const homeRec = asRecord(rawHomeLayout);
  const content = asRecord(homeRec.content);
  const sectionProps = asRecord(homeRec.sectionProps);
  const ftrProps = asRecord(sectionProps["footer-1"]);

  if (manifest.id === "default-template" && group.sections["footer-1"]) {
    const ftr = group.sections["footer-1"];
    copyLegacySectionProps(ftr, ftrProps);

    for (const mapKey of CANVAS_OVERLAY_KEYS) {
      const flatMap = asRecord(homeRec[mapKey]);
      for (const [nodeId, val] of Object.entries(flatMap)) {
        if (val !== undefined && nodeId.startsWith("footer-1-")) {
          attachCanvasNodeToSection(ftr, mapKey, nodeId, val);
        }
      }
    }
    return group;
  }

  const ftrSec =
    group.sections["ftr-main"] ??
    findFirstSectionByType(group.sections, group.order, "footer-columns");
  if (!ftrSec) return group;

  const schemaFields = new Set(
    (manifest.os2Sections[ftrSec.type]?.settings ?? []).map((s) => s.id),
  );

  const desc = asString(content["footer-1-desc"]);
  if (desc) {
    if (schemaFields.has("tagline")) ftrSec.settings.tagline = desc;
    else if (schemaFields.has("description")) ftrSec.settings.description = desc;
  }

  const showContact = asBool(ftrProps.showContact);
  if (showContact !== null && schemaFields.has("showContact")) {
    ftrSec.settings.showContact = showContact;
  }

  const showSocials = asBool(ftrProps.showSocials);
  if (showSocials !== null && schemaFields.has("showSocials")) {
    ftrSec.settings.showSocials = showSocials;
  }

  const copyright = asString(ftrProps.copyrightText);
  if (copyright && schemaFields.has("copyrightText")) {
    ftrSec.settings.copyrightText = copyright;
  }

  if (asBool(ftrProps.hidden) === true) ftrSec.disabled = true;

  return group;
}
