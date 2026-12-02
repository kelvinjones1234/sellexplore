import type {
  OS2PageTemplateJson,
  OS2SectionGroupJson,
  OS2SectionInstance,
} from "@/src/templates/os2.types";
import type {
  StandardPageKey,
  TemplateManifestV2,
} from "@/src/templates/template.types";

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

function mapOverlayToOS2Hero(raw: unknown): string | null {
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

/**
 * Returns true when `value` already conforms to an OS 2.0 `{ sections, order }` container.
 */
export function isValidOS2Container(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const rec = value as Record<string, unknown>;
  return Boolean(
    rec.sections &&
      typeof rec.sections === "object" &&
      !Array.isArray(rec.sections) &&
      Array.isArray(rec.order) &&
      rec.order.length > 0,
  );
}

/**
 * Adapts a stored page payload into a valid OS 2.0 `OS2PageTemplateJson`.
 * - If `rawLayout` is already valid OS 2.0 JSON, returns it as-is.
 * - Otherwise clones the target manifest's default page template and carries over
 *   authored Classic v1 content, imagery, visibility flags, and section order.
 */
export function adaptLegacyV1PageToOS2(
  rawLayout: unknown,
  pageKey: StandardPageKey | string,
  manifest: TemplateManifestV2,
): OS2PageTemplateJson {
  if (isValidOS2Container(rawLayout)) {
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
      const overlay = mapOverlayToOS2Hero(heroProps.overlayStyle);
      if (overlay && "overlayStyle" in heroSec.settings) {
        heroSec.settings.overlayStyle = overlay;
      }
      const opacity = clampInt(heroProps.overlayOpacity, 0, 90);
      if (opacity !== null) heroSec.settings.overlayOpacity = Math.round(opacity / 5) * 5;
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
      if (buttons[0]) {
        if (btn1Label) buttons[0].settings.label = btn1Label;
        if (btn1Href) buttons[0].settings.href = btn1Href;
      }

      const btn2Label = asString(content["hero-1-button-2"]);
      const btn2Href = asString(buttonLinks["hero-1-button-2"]);
      if (buttons[1]) {
        if (btn2Label) buttons[1].settings.label = btn2Label;
        if (btn2Href) buttons[1].settings.href = btn2Href;
      }
    }

    const bentoSec =
      template.sections["bento-1"] ??
      findFirstSectionByType(template.sections, template.order, "bento-showcase");
    const itemsGroupProps = asRecord(sectionProps["items-group"]);
    if (bentoSec) {
      if (asBool(itemsGroupProps.hidden) === true) bentoSec.disabled = true;
      const bentoMappings: [string, string][] = [
        ["bento-all", "items-group-all"],
        ["bento-featured", "items-group-featured"],
        ["bento-recent", "items-group-recent"],
      ];
      for (const [os2BlockId, legacyId] of bentoMappings) {
        const block = bentoSec.blocks?.[os2BlockId];
        if (!block) continue;
        const cardTitle = asString(content[`${legacyId}-title`]);
        if (cardTitle) block.settings.title = cardTitle;
        const cardCount = asString(content[`${legacyId}-count`]);
        if (cardCount) block.settings.subtitle = cardCount;
        const legacyCardProps = asRecord(sectionProps[legacyId]);
        const cardImg = firstImage(legacyCardProps);
        if (cardImg) block.settings.image = cardImg;
        const cardHref = asString(legacyCardProps.href);
        if (cardHref) block.settings.href = cardHref;
      }
    }

    const featuredSec =
      template.sections["featured-1"] ??
      findFirstSectionByType(template.sections, template.order, "featured-products");
    const featuredProps = asRecord(sectionProps["featured-1"]);
    if (featuredSec) {
      if (asBool(featuredProps.hidden) === true) featuredSec.disabled = true;
      const fTitle = asString(content["featured-1-title"]);
      if (fTitle) featuredSec.settings.heading = fTitle;
      const cols = clampInt(featuredProps.columns, 2, 5);
      if (cols !== null) featuredSec.settings.columns = cols;
      const showFilter = asBool(featuredProps.showCategoryFilter);
      if (showFilter !== null) featuredSec.settings.showCategoryFilter = showFilter;
    }

    const hotDealsSec = template.sections["hot-deals-1"];
    if (hotDealsSec) {
      if (
        asBool(featuredProps.hidden) === true ||
        asBool(featuredProps.showHotDeals) === false
      ) {
        hotDealsSec.disabled = true;
      }
      const hotTitle = asString(content["featured-1-hot-deals-title"]);
      if (hotTitle) hotDealsSec.settings.heading = hotTitle;
    }

    const catsSec =
      template.sections["categories-1"] ??
      findFirstSectionByType(template.sections, template.order, "categories-carousel");
    const catsProps = asRecord(sectionProps["categories-1"]);
    if (catsSec) {
      if (asBool(catsProps.hidden) === true) catsSec.disabled = true;
      const cTitle = asString(content["categories-1-title"]);
      if (cTitle) catsSec.settings.heading = cTitle;
    }

    const recentSec = template.sections["recent-1"];
    if (recentSec) {
      if (
        asBool(catsProps.hidden) === true ||
        asBool(catsProps.showRecentlyAdded) === false
      ) {
        recentSec.disabled = true;
      }
      const rTitle = asString(content["categories-1-recent-title"]);
      if (rTitle) recentSec.settings.heading = rTitle;
    }

    if (Array.isArray(pageSections.home) && pageSections.home.length > 0) {
      const legacyToOS2: Record<string, string[]> = {
        "hero-1": ["hero-1"],
        "items-group": ["bento-1"],
        "featured-1": ["featured-1", "hot-deals-1"],
        "categories-1": ["categories-1", "recent-1"],
      };
      const mappedOrder: string[] = [];
      for (const id of pageSections.home) {
        if (typeof id !== "string") continue;
        for (const nextId of legacyToOS2[id] ?? []) {
          if (template.sections[nextId] && !mappedOrder.includes(nextId)) {
            mappedOrder.push(nextId);
          }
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
    const galleryProps = asRecord(sectionProps["about-gallery"]);
    if (aboutSec) {
      if (asBool(aboutProps.hidden) === true) aboutSec.disabled = true;
      const heroBg = firstImage(aboutProps);
      if (heroBg) aboutSec.settings.heroImage = heroBg;
      if (asBool(galleryProps.hidden) === true) {
        aboutSec.settings.showGallery = false;
      }
      const cols = clampInt(galleryProps.columns, 2, 4);
      if (cols !== null) aboutSec.settings.galleryColumns = cols;

      const textMappings: [string, string][] = [
        ["about-1-title", "title"],
        ["about-1-intro", "intro"],
        ["about-1-challenge-label", "challengeLabel"],
        ["about-1-offer-title", "offerTitle"],
        ["about-1-offer-desc", "offerDesc"],
        ["about-1-offer-story", "offerStory"],
      ];
      for (const [legacyKey, targetKey] of textMappings) {
        const val = asString(content[legacyKey]);
        if (val) aboutSec.settings[targetKey] = val;
      }

      const galleryOrder = (aboutSec.blockOrder ?? []).filter(
        (id) => aboutSec.blocks?.[id]?.type === "gallery_image",
      );
      galleryOrder.forEach((blockId, idx) => {
        const cardImg = firstImage(asRecord(sectionProps[`about-gallery-${idx}`]));
        if (cardImg && aboutSec.blocks?.[blockId]) {
          aboutSec.blocks[blockId].settings.image = cardImg;
        }
      });
    }
  } else if (pageKey === "categories-index") {
    const sec = findFirstSectionByType(
      template.sections,
      template.order,
      "main-categories-index",
    );
    const props = asRecord(sectionProps["categories-page-1"]);
    if (sec) {
      if (asBool(props.hidden) === true) sec.disabled = true;
      const bg = firstImage(props);
      if (bg) sec.settings.heroImage = bg;
      const cols = clampInt(props.columns, 2, 5);
      if (cols !== null) sec.settings.columns = cols;
      const showSearch = asBool(props.showSearchBar);
      if (showSearch !== null) sec.settings.showSearchBar = showSearch;

      const title = asString(content["categories-page-1-title"]);
      if (title) sec.settings.title = title;
      const subtitle = asString(content["categories-page-1-subtitle"]);
      if (subtitle) sec.settings.subtitle = subtitle;
      const emptyLabel = asString(content["categories-page-1-empty"]);
      if (emptyLabel) sec.settings.emptyLabel = emptyLabel;
    }
  } else if (pageKey === "category-detail") {
    const sec = findFirstSectionByType(
      template.sections,
      template.order,
      "main-category",
    );
    const props = asRecord(sectionProps["category-detail-1"]);
    if (sec) {
      if (asBool(props.hidden) === true) sec.disabled = true;
      const cols = clampInt(props.columns, 2, 5);
      if (cols !== null) sec.settings.columns = cols;
      const showBreadcrumb = asBool(props.showBreadcrumb);
      if (showBreadcrumb !== null) sec.settings.showBreadcrumb = showBreadcrumb;
      const showItemCount = asBool(props.showItemCount);
      if (showItemCount !== null) sec.settings.showItemCount = showItemCount;
      const bg = firstImage(props);
      if (bg) sec.settings.fallbackImage = bg;
    }
  } else if (pageKey === "product-detail") {
    const sec = findFirstSectionByType(
      template.sections,
      template.order,
      "main-product",
    );
    const props = asRecord(sectionProps["product-detail-1"]);
    if (sec) {
      if (asBool(props.hidden) === true) sec.disabled = true;
      const showStock = asBool(props.showStockBadge);
      if (showStock !== null) sec.settings.showStockBadge = showStock;
      const showCat = asBool(props.showCategoryBadge);
      if (showCat !== null) sec.settings.showCategoryBadge = showCat;
      const showDesc = asBool(props.showDescription);
      if (showDesc !== null) sec.settings.showDescription = showDesc;
      const showRec = asBool(props.showRecommended);
      if (showRec !== null) sec.settings.showRecommended = showRec;
      const recCols = clampInt(props.recommendedColumns, 2, 5);
      if (recCols !== null) sec.settings.recommendedColumns = recCols;

      const cta = asString(content["product-detail-1-cta"]);
      if (cta) sec.settings.ctaLabel = cta;
      const recHeading = asString(content["product-detail-1-recommended-heading"]);
      if (recHeading) sec.settings.recommendedHeading = recHeading;
    }
  }

  return template;
}

/**
 * Adapts a stored footer group or falls back to extracting legacy v1 `footer-1`
 * customizations from `rawHomeLayout` onto `manifest.defaultFooterGroup`.
 */
export function adaptLegacyV1FooterGroupToOS2(
  rawFooterGroup: unknown,
  rawHomeLayout: unknown,
  manifest: TemplateManifestV2,
): OS2SectionGroupJson {
  if (isValidOS2Container(rawFooterGroup)) {
    return rawFooterGroup as OS2SectionGroupJson;
  }

  const group = cloneJson(manifest.defaultFooterGroup);
  const ftrSec =
    group.sections["ftr-main"] ??
    findFirstSectionByType(group.sections, group.order, "footer-columns");
  if (!ftrSec) return group;

  const homeRec = asRecord(rawHomeLayout);
  const content = asRecord(homeRec.content);
  const sectionProps = asRecord(homeRec.sectionProps);
  const ftrProps = asRecord(sectionProps["footer-1"]);

  const desc = asString(content["footer-1-desc"]);
  if (desc) ftrSec.settings.description = desc;

  const showContact = asBool(ftrProps.showContact);
  if (showContact !== null) ftrSec.settings.showContact = showContact;

  const showSocials = asBool(ftrProps.showSocials);
  if (showSocials !== null) ftrSec.settings.showSocials = showSocials;

  const copyright = asString(ftrProps.copyrightText);
  if (copyright) ftrSec.settings.copyrightText = copyright;

  if (asBool(ftrProps.hidden) === true) ftrSec.disabled = true;

  return group;
}
