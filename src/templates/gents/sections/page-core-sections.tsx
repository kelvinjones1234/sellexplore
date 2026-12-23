"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MailIcon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  resolveCheckoutUnitPrice,
} from "@/src/lib/checkout/cart-engine";
import type { UIProduct } from "@/src/storefront-core/catalog";
import {
  catalogProductToDetailProduct,
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira, type Product } from "@/src/storefront-core/product";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2EditableImage,
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import { useResolvedContent } from "@/src/storefront-core/use-scaled-text-style";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";
import {
  GentsProductCard,
  type GentsProductCardOptions,
} from "./product-card";

function readGentsCorePaddingY(value: unknown, fallback = "py-12 @md:py-16"): string {
  if (value === "compact") return "py-7 @md:py-10";
  if (value === "spacious") return "py-16 @md:py-24";
  return fallback;
}

function readGentsCoreCardOptions(
  settings: Record<string, unknown>,
): GentsProductCardOptions {
  return {
    showQuickAdd: settings.showQuickAdd !== false,
    showBadges: settings.showBadges !== false,
    quickAddLabel:
      typeof settings.quickAddLabel === "string"
        ? settings.quickAddLabel
        : "Quick Add",
    selectOptionsLabel:
      typeof settings.selectOptionsLabel === "string"
        ? settings.selectOptionsLabel
        : "Select Options",
    soldOutLabel:
      typeof settings.soldOutLabel === "string"
        ? settings.soldOutLabel
        : "Sold Out",
    imageAspect:
      settings.cardImageAspect === "square" ||
      settings.cardImageAspect === "portrait"
        ? settings.cardImageAspect
        : "editorial",
  };
}

const SAMPLE_DETAIL_PRODUCT: Product = {
  id: "sample-gents-product",
  slug: "signature-structured-overshirt",
  name: "Signature Structured Overshirt",
  price: 48000,
  discount_price: 42000,
  quantity: 12,
  category: { name: "Essentials" },
  description:
    "Refined mid-weight twill tailored with reinforced seams, tonal buttons, and a relaxed architectural silhouette built for daily wear.",
  images: [
    {
      image: "/templates/gents/spotlight-lifestyle.jpg",
      is_thumbnail: true,
    },
    {
      image: "/templates/gents/about-curation.jpg",
      is_thumbnail: false,
    },
  ],
  options: [
    { id: "opt-s", name: "Small", price: 0 },
    { id: "opt-m", name: "Medium", price: 0 },
    { id: "opt-l", name: "Large", price: 50000 },
  ],
};

function detailProductToUIProduct(p: Product): UIProduct {
  const thumb =
    p.images?.find((img) => img.is_thumbnail)?.image ??
    p.images?.[0]?.image ??
    null;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    discount_price: p.discount_price,
    image: thumb,
    category: p.category?.name ?? null,
    categoryId: "",
    quantity: p.quantity,
    available: p.quantity > 0,
    incoming: "all",
    options: p.options ?? [],
  };
}

export function MainAboutSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "heroImage",
      label: "About Hero Image",
      mode: "single",
      defaultUrl: "/templates/gents/hero.jpg",
    });
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const str = (key: string, fallback = "") =>
    resolveDynamicString(
      typeof settings[key] === "string" ? (settings[key] as string) : fallback,
      ctx,
    );

  const showHero = settings.showHero !== false;
  const showManifesto = settings.showManifesto !== false;
  const showPhilosophy = settings.showPhilosophy !== false;
  const showPillars = settings.showPillars !== false;
  const showConcierge = settings.showConcierge !== false;

  const heroImage =
    typeof settings.heroImage === "string"
      ? settings.heroImage.trim()
      : "/templates/gents/hero.jpg";
  const heroImageOpacity =
    typeof settings.heroImageOpacity === "number" &&
    Number.isFinite(settings.heroImageOpacity)
      ? Math.min(1, Math.max(0.1, settings.heroImageOpacity / 100))
      : 0.4;
  const heroOverlay = extractOverlayProps(settings, {
    defaultStyle: "solid",
    defaultOpacity: 35,
    defaultColor: "#000000",
  });
  const philosophyImage =
    typeof settings.philosophyImage === "string"
      ? settings.philosophyImage.trim()
      : "/templates/gents/about-curation.jpg";
  const philosophyCtaLabel = str("philosophyCtaLabel", "Explore The Collection");
  const philosophyCtaHref =
    typeof settings.philosophyCtaHref === "string" &&
    settings.philosophyCtaHref.trim()
      ? settings.philosophyCtaHref.trim()
      : "/categories";
  const journalHref =
    typeof settings.journalHref === "string" && settings.journalHref.trim()
      ? settings.journalHref.trim()
      : "/categories";
  const journalCtaLabel = str("journalCtaLabel", "Browse Collection");
  const contactEmail =
    typeof storeData.contactEmail === "string" ? storeData.contactEmail.trim() : "";
  const ctaButtonHref =
    typeof settings.ctaButtonHref === "string" && settings.ctaButtonHref.trim()
      ? settings.ctaButtonHref.trim()
      : contactEmail
        ? `mailto:${contactEmail}`
        : "/categories";
  const conciergeBgColor =
    typeof settings.conciergeBgColor === "string" &&
    settings.conciergeBgColor.trim()
      ? settings.conciergeBgColor.trim()
      : "#171717";
  const bandPaddingY = readGentsCorePaddingY(
    settings.paddingY,
    "py-16 @md:py-24",
  );

  const manifestoPrefix = str("manifestoPrefix");
  const manifestoHighlight1 = str("manifestoHighlight1");
  const manifestoMiddle = str("manifestoMiddle");
  const manifestoHighlight2 = str("manifestoHighlight2");
  const manifestoSuffix = str("manifestoSuffix");

  const manifestoStatement = [
    manifestoPrefix,
    manifestoHighlight1,
    manifestoMiddle,
    manifestoHighlight2,
    manifestoSuffix,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();

  const ids = {
    heroTitle: `${sectionId}-hero-title`,
    heroCta: `${sectionId}-hero-cta`,
    manifestoLabel: `${sectionId}-manifesto-label`,
    manifestoBody: `${sectionId}-manifesto-body`,
    philosophyEyebrow: `${sectionId}-philosophy-eyebrow`,
    philosophyHeading: `${sectionId}-philosophy-heading`,
    philosophyBody: `${sectionId}-philosophy-body`,
    philosophyMarker: `${sectionId}-philosophy-marker`,
    philosophyCta: `${sectionId}-philosophy-cta`,
    pillarsLabel: `${sectionId}-pillars-label`,
    pillarsStatement: `${sectionId}-pillars-statement`,
    pillar1Icon: `${sectionId}-pillar-1-icon`,
    pillar1Title: `${sectionId}-pillar-1-title`,
    pillar1Body: `${sectionId}-pillar-1-body`,
    pillar2Icon: `${sectionId}-pillar-2-icon`,
    pillar2Title: `${sectionId}-pillar-2-title`,
    pillar2Body: `${sectionId}-pillar-2-body`,
    pillar3Icon: `${sectionId}-pillar-3-icon`,
    pillar3Title: `${sectionId}-pillar-3-title`,
    pillar3Body: `${sectionId}-pillar-3-body`,
    ctaHeading: `${sectionId}-cta-heading`,
    ctaBody: `${sectionId}-cta-body`,
    conciergeCta: `${sectionId}-concierge-cta`,
    journalHeading: `${sectionId}-journal-heading`,
    journalBody: `${sectionId}-journal-body`,
    journalCta: `${sectionId}-journal-cta`,
  };

  const hasManifestoOverride = Boolean(
    typeof canvas?.content?.[ids.manifestoBody] === "string" &&
      canvas.content[ids.manifestoBody].trim().length > 0,
  );

  const composablePillarIds = blockOrder.filter(
    (id) => blocks[id] && !blocks[id].disabled && blocks[id].type === "pillar",
  );
  const useComposablePillars = composablePillarIds.length > 0;
  const mobileIds = [
    ...Object.values(ids),
    ...composablePillarIds.flatMap((bid) => [
      `${sectionId}-${bid}-icon`,
      `${sectionId}-${bid}-title`,
      `${sectionId}-${bid}-body`,
    ]),
  ];

  return (
    <div
      className="w-full bg-[var(--brand-bg,#FAFAFA)]"
      style={{ color: "var(--brand-text, #171717)" }}
    >
      {/* 1. Dramatic Hero */}
      {showHero ? (
        <section
          data-os2-image-trigger={isDesignMode ? "true" : undefined}
          onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
          className={`group/os2img relative w-full min-h-[420px] @md:min-h-[560px] bg-gradient-to-tr from-[#1A1C1C] via-[#2F3A39] to-[#4A4742] overflow-hidden flex items-center py-16 ${
            isDesignMode ? "cursor-pointer" : ""
          } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
        >
          {isDesignMode && (
            <OS2ImageEditBadge
              position="top-right"
              hasImage={Boolean(heroImage)}
              label={heroImage ? "Edit image" : "Add hero image"}
              isActive={isActiveImageTarget}
              invScale={invScale}
              onClick={(e) => openImageEditor(e, false)}
            />
          )}
          {heroImage ? (
            <img
              src={heroImage}
              alt={storeData.store_name || "About hero"}
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
              style={{ opacity: heroImageOpacity }}
            />
          ) : null}
          {renderOverlay(heroOverlay)}
          <div
            className="relative z-10 mx-auto w-full px-5 @md:px-10 space-y-8"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <OS2CanvasText
              id={ids.heroTitle}
              canvas={canvas}
              as="h1"
              label="Hero Title"
              defaultText={str("heroTitle", "/More Than\nA Store.\nA Standard.")}
              className="text-white uppercase font-semibold tracking-tight leading-[0.92] whitespace-pre-line break-words max-w-[16ch] block"
              style={{
                color: "#FFFFFF",
                fontFamily: "var(--font-heading, inherit)",
                fontSize: "clamp(2.5rem, 8vw, 6.25rem)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={200}
              maxWidth={960}
            />
            <OS2CanvasText
              id={ids.heroCta}
              canvas={canvas}
              as="p"
              label="Hero Label"
              defaultText={str("heroCtaLabel", "Discover Our Vision")}
              className="text-white/90 text-xs font-semibold uppercase tracking-[0.18em] block"
              style={{ color: "rgba(255,255,255,0.9)", fontWeight: "600" }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={120}
              maxWidth={420}
            />
          </div>
        </section>
      ) : null}

      {/* 2. The Manifesto */}
      {showManifesto ? (
        <section className={`${bandPaddingY} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]`}>
          <div
            className="mx-auto px-5 @md:px-10 flex flex-col @md:flex-row gap-6 @md:gap-16 @lg:gap-24"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <div className="@md:w-1/4 shrink-0">
              <OS2CanvasText
                id={ids.manifestoLabel}
                canvas={canvas}
                as="h2"
                label="Manifesto Label"
                defaultText={str("manifestoLabel", "The Manifesto")}
                className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] block"
                style={{ color: "var(--brand-text-muted, #787574)", fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={100}
                maxWidth={280}
              />
            </div>
            <div className="@md:w-3/4 max-w-5xl min-w-0">
              <OS2CanvasText
                id={ids.manifestoBody}
                canvas={canvas}
                as="h2"
                label="Manifesto Statement"
                defaultText={manifestoStatement}
                renderLiveContent={
                  hasManifestoOverride
                    ? undefined
                    : () => (
                        <>
                          {manifestoPrefix ? (
                            <span style={{ color: "var(--brand-text-muted, #787574)" }}>
                              {manifestoPrefix}{" "}
                            </span>
                          ) : null}
                          {manifestoHighlight1 ? (
                            <span style={{ color: "var(--brand-text, #171717)" }}>
                              {manifestoHighlight1}
                            </span>
                          ) : null}
                          {manifestoMiddle ? (
                            <span style={{ color: "var(--brand-text-muted, #787574)" }}>
                              {manifestoMiddle}{" "}
                            </span>
                          ) : null}
                          {manifestoHighlight2 ? (
                            <span style={{ color: "var(--brand-text, #171717)" }}>
                              {manifestoHighlight2}{" "}
                            </span>
                          ) : null}
                          {manifestoSuffix ? (
                            <span style={{ color: "var(--brand-text-muted, #787574)" }}>
                              {manifestoSuffix}
                            </span>
                          ) : null}
                        </>
                      )
                }
                className="text-xl @sm:text-2xl @md:text-4xl @lg:text-5xl font-medium leading-[1.16] uppercase tracking-tight break-words block"
                style={{
                  color: "var(--brand-text, #171717)",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={200}
                maxWidth={960}
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* 3. Our Philosophy 50/50 Split */}
      {showPhilosophy ? (
        <section className={`${readGentsCorePaddingY(settings.paddingY, "py-14 @md:py-20")} bg-[var(--brand-bg,#FAFAFA)] border-b border-[var(--brand-border,#E5E7EB)]`}>
          <div
            className="mx-auto px-5 @md:px-10 grid grid-cols-1 @md:grid-cols-2 gap-10 @lg:gap-20 items-center"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <div className="order-2 @md:order-1 space-y-5 @md:space-y-7 min-w-0">
              <OS2CanvasText
                id={ids.philosophyEyebrow}
                canvas={canvas}
                as="p"
                label="Philosophy Eyebrow"
                defaultText={str("philosophyEyebrow", "Our Philosophy")}
                className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] block"
                style={{ color: "var(--brand-text-muted, #787574)", fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={100}
                maxWidth={360}
              />
              <OS2CanvasText
                id={ids.philosophyHeading}
                canvas={canvas}
                as="h2"
                label="Philosophy Heading"
                defaultText={str("philosophyHeading", "INTENTIONAL\nLIVING")}
                className="text-4xl @sm:text-5xl @lg:text-6xl font-medium uppercase leading-[0.94] tracking-tight whitespace-pre-line break-words block"
                style={{
                  color: "var(--brand-text, #171717)",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={160}
                maxWidth={600}
              />
              <OS2CanvasText
                id={ids.philosophyBody}
                canvas={canvas}
                as="p"
                label="Philosophy Copy"
                defaultText={str("philosophyBody")}
                className="text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed max-w-md block"
                style={{ color: "var(--brand-text-muted, #787574)" }}
                resizable={true}
                minWidth={160}
                maxWidth={560}
              />
              {philosophyCtaLabel ? (
                <div className="pt-2">
                  <span className="inline-flex items-center gap-3 group">
                    <OS2CanvasIcon
                      id={ids.philosophyMarker}
                      canvas={canvas}
                      label="Philosophy Marker"
                      defaultIcon="square"
                      defaultSize={8}
                      defaultColor="var(--brand-text, #171717)"
                      minWidth={4}
                      maxWidth={64}
                      resizable={true}
                      movable={true}
                      wrapperClassName="transition-transform duration-200 group-hover:scale-125"
                    />
                    <OS2CanvasButton
                      id={ids.philosophyCta}
                      canvas={canvas}
                      label="Philosophy Link"
                      defaultText={philosophyCtaLabel}
                      defaultHref={philosophyCtaHref}
                      storeSlug={storeSlug}
                      className="inline-flex items-center min-h-[40px] text-xs font-semibold uppercase tracking-[0.18em] border-b border-transparent hover:border-current transition-colors"
                      style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
                      resizable={true}
                      minWidth={120}
                      maxWidth={340}
                    />
                  </span>
                </div>
              ) : null}
            </div>

            <OS2EditableImage
              scope={scope}
              sectionId={sectionId}
              settingKey="philosophyImage"
              label="Philosophy Image"
              defaultUrl="/templates/gents/about-curation.jpg"
              src={philosophyImage}
              alt="Philosophy curation"
              loading="lazy"
              decoding="async"
              className="order-1 @md:order-2 aspect-[4/5] w-full overflow-hidden bg-[var(--brand-surface-subtle,#E5E7EB)] outline outline-1 outline-black/10 group"
              imgClassName="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
          </div>
        </section>
      ) : null}

      {/* 4. Pillars of the Brand */}
      {showPillars ? (
        <section className={`${bandPaddingY} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]`}>
          <div
            className="mx-auto px-5 @md:px-10"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <div className="flex flex-col @md:flex-row justify-between items-start gap-6 mb-14 @md:mb-20">
              <OS2CanvasText
                id={ids.pillarsLabel}
                canvas={canvas}
                as="h2"
                label="Pillars Label"
                defaultText={str("pillarsLabel", "Pillars of the Brand")}
                className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] shrink-0 block"
                style={{ color: "var(--brand-text-muted, #787574)", fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={120}
                maxWidth={320}
              />
              <OS2CanvasText
                id={ids.pillarsStatement}
                canvas={canvas}
                as="h3"
                label="Pillars Statement"
                defaultText={str("pillarsStatement")}
                className="text-lg @md:text-2xl uppercase tracking-tight max-w-lg leading-snug block"
                style={{
                  color: "var(--brand-text, #171717)",
                  fontFamily: "var(--font-heading, inherit)",
                }}
                resizable={true}
                minWidth={180}
                maxWidth={640}
              />
            </div>

            <div className="grid grid-cols-1 @md:grid-cols-3 gap-10 @lg:gap-14">
              {useComposablePillars
                ? composablePillarIds.map((bid) => {
                    const block = blocks[bid];
                    if (!block) return null;
                    const bIcon =
                      typeof block.settings.icon === "string" && block.settings.icon
                        ? block.settings.icon
                        : "shield";
                    const bTitle =
                      typeof block.settings.title === "string"
                        ? block.settings.title
                        : "Pillar";
                    const bBody =
                      typeof block.settings.body === "string"
                        ? block.settings.body
                        : "";
                    return (
                      <div
                        key={bid}
                        className="flex flex-col items-start gap-5 border-t border-[var(--brand-border,#E5E7EB)] pt-7 min-w-0"
                      >
                        <RegistryIcon
                          name={bIcon}
                          fallback="shield"
                          className="w-6 h-6"
                          style={{ color: "var(--brand-text, #171717)" }}
                        />
                        <div className="space-y-2.5 w-full min-w-0">
                          <OS2CanvasText
                            id={`${sectionId}-${bid}-title`}
                            canvas={canvas}
                            as="h3"
                            label="Pillar Title"
                            defaultText={bTitle}
                            className="text-xs font-semibold uppercase tracking-[0.16em] block"
                            style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
                            defaults={{ fontWeight: "600" }}
                            resizable={true}
                            minWidth={100}
                            maxWidth={360}
                          />
                          <OS2CanvasText
                            id={`${sectionId}-${bid}-body`}
                            canvas={canvas}
                            as="p"
                            label="Pillar Copy"
                            defaultText={bBody}
                            className="text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed block"
                            style={{ color: "var(--brand-text-muted, #787574)" }}
                            resizable={true}
                            minWidth={140}
                            maxWidth={400}
                          />
                        </div>
                      </div>
                    );
                  })
                : [
                    {
                      iconId: ids.pillar1Icon,
                      iconLabel: "Pillar 1 Icon",
                      defaultIcon: "shield",
                      titleId: ids.pillar1Title,
                      bodyId: ids.pillar1Body,
                      title: str("pillar1Title", "Uncompromising Quality"),
                      body: str("pillar1Body"),
                    },
                    {
                      iconId: ids.pillar2Icon,
                      iconLabel: "Pillar 2 Icon",
                      defaultIcon: "layers",
                      titleId: ids.pillar2Title,
                      bodyId: ids.pillar2Body,
                      title: str("pillar2Title", "Purposeful Design"),
                      body: str("pillar2Body"),
                    },
                    {
                      iconId: ids.pillar3Icon,
                      iconLabel: "Pillar 3 Icon",
                      defaultIcon: "compass",
                      titleId: ids.pillar3Title,
                      bodyId: ids.pillar3Body,
                      title: str("pillar3Title", "Timeless Style"),
                      body: str("pillar3Body"),
                    },
                  ].map(({ iconId, iconLabel, defaultIcon, titleId, bodyId, title, body }) => (
                    <div
                      key={titleId}
                      className="flex flex-col items-start gap-5 border-t border-[var(--brand-border,#E5E7EB)] pt-7 min-w-0"
                    >
                      <OS2CanvasIcon
                        id={iconId}
                        canvas={canvas}
                        label={iconLabel}
                        defaultIcon={defaultIcon}
                        defaultSize={24}
                        defaultColor="var(--brand-text, #171717)"
                        minWidth={8}
                        maxWidth={72}
                        resizable={true}
                        movable={true}
                      />
                      <div className="space-y-2.5 w-full min-w-0">
                        <OS2CanvasText
                          id={titleId}
                          canvas={canvas}
                          as="h3"
                          label="Pillar Title"
                          defaultText={title}
                          className="text-xs font-semibold uppercase tracking-[0.16em] block"
                          style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
                          defaults={{ fontWeight: "600" }}
                          resizable={true}
                          minWidth={100}
                          maxWidth={360}
                        />
                        <OS2CanvasText
                          id={bodyId}
                          canvas={canvas}
                          as="p"
                          label="Pillar Copy"
                          defaultText={body}
                          className="text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed block"
                          style={{ color: "var(--brand-text-muted, #787574)" }}
                          resizable={true}
                          minWidth={140}
                          maxWidth={400}
                        />
                      </div>
                    </div>
                  ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* 5. Dark Concierge CTA & Editorial Card */}
      {showConcierge ? (
        <section
          className={`${bandPaddingY} text-white`}
          style={{ backgroundColor: conciergeBgColor }}
        >
          <div
            className="mx-auto px-5 @md:px-10 grid grid-cols-1 @md:grid-cols-2 gap-12 items-center"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <div className="space-y-6">
              <OS2CanvasText
                id={ids.ctaHeading}
                canvas={canvas}
                as="h2"
                label="Concierge Heading"
                defaultText={str("ctaHeading", "ELEVATE\nYOUR\nSTANDARD")}
                className="text-4xl @sm:text-5xl @lg:text-6xl font-medium tracking-tight uppercase leading-[0.94] whitespace-pre-line block"
                style={{
                  color: "#FFFFFF",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={160}
                maxWidth={560}
              />
              <OS2CanvasText
                id={ids.ctaBody}
                canvas={canvas}
                as="p"
                label="Concierge Copy"
                defaultText={str("ctaBody")}
                className="text-sm text-white/70 leading-relaxed max-w-md block"
                style={{ color: "rgba(255,255,255,0.7)" }}
                resizable={true}
                minWidth={160}
                maxWidth={480}
              />
              <OS2CanvasButton
                id={ids.conciergeCta}
                canvas={canvas}
                label="Concierge Button"
                defaultText={str("ctaButtonLabel", "Contact Concierge")}
                defaultHref={ctaButtonHref}
                storeSlug={storeSlug}
                icon={<MailIcon className="w-4 h-4 shrink-0" />}
                iconPosition="left"
                className="inline-flex items-center gap-3 min-h-[48px] px-8 bg-white text-[#171717] text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-white/90 active:scale-[0.96] transition-[background-color,transform] duration-200"
                style={{
                  backgroundColor: "#FFFFFF",
                  color: "#171717",
                  fontWeight: "600",
                }}
                resizable={true}
                minWidth={140}
                maxWidth={360}
              />
            </div>

            <div className="flex @md:justify-end">
              <div className="w-full max-w-md border border-white/20 p-7 @md:p-8 space-y-5">
                <OS2CanvasText
                  id={ids.journalHeading}
                  canvas={canvas}
                  as="h3"
                  label="Catalog Card Label"
                  defaultText={str("journalHeading", "Visit Our Catalog")}
                  className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/60 block"
                  style={{ color: "rgba(255,255,255,0.6)", fontWeight: "600" }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={360}
                />
                <OS2CanvasText
                  id={ids.journalBody}
                  canvas={canvas}
                  as="p"
                  label="Catalog Card Copy"
                  defaultText={str("journalBody")}
                  className="text-lg uppercase tracking-tight leading-snug block"
                  style={{
                    color: "#FFFFFF",
                    fontFamily: "var(--font-heading, inherit)",
                  }}
                  resizable={true}
                  minWidth={140}
                  maxWidth={400}
                />
                <OS2CanvasButton
                  id={ids.journalCta}
                  canvas={canvas}
                  label="Catalog Card Link"
                  defaultText={journalCtaLabel}
                  defaultHref={journalHref}
                  storeSlug={storeSlug}
                  icon={<ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />}
                  iconPosition="right"
                  className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] hover:text-white/70 transition-colors pt-2"
                  style={{ color: "#FFFFFF", fontWeight: "600" }}
                  resizable={true}
                  minWidth={120}
                  maxWidth={300}
                />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={mobileIds}
        />
      )}
    </div>
  );
}

export function MainCategoriesIndexSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();

  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Our Collections";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";
  const defaultView =
    settings.defaultView === "all-products" ? "all-products" : "collections";
  const columnsClass =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @sm:grid-cols-3 @lg:grid-cols-4";

  const [view, setView] = useState<"collections" | "all-products">(defaultView);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE =
    typeof settings.itemsPerPage === "number" && settings.itemsPerPage > 0
      ? Math.floor(settings.itemsPerPage)
      : 12;
  const showViewSwitcher = settings.showViewSwitcher !== false;
  const collectionsTabLabel =
    typeof settings.collectionsTabLabel === "string" &&
    settings.collectionsTabLabel.trim()
      ? settings.collectionsTabLabel.trim()
      : "Collections";
  const allProductsTabLabel =
    typeof settings.allProductsTabLabel === "string" &&
    settings.allProductsTabLabel.trim()
      ? settings.allProductsTabLabel.trim()
      : "All Products";
  const allProductsHeading =
    typeof settings.allProductsHeading === "string" &&
    settings.allProductsHeading.trim()
      ? settings.allProductsHeading.trim()
      : "All Products";
  const collectionsEyebrow =
    typeof settings.collectionsEyebrow === "string" &&
    settings.collectionsEyebrow.trim()
      ? settings.collectionsEyebrow.trim()
      : "Curated Index";
  const allProductsEyebrow =
    typeof settings.allProductsEyebrow === "string" &&
    settings.allProductsEyebrow.trim()
      ? settings.allProductsEyebrow.trim()
      : "Full Catalogue";
  const showSearchBar = settings.showSearchBar !== false;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : "SEARCH BY NAME OR CATEGORY...";
  const collectionCtaLabel =
    typeof settings.collectionCtaLabel === "string" &&
    settings.collectionCtaLabel.trim()
      ? settings.collectionCtaLabel.trim()
      : "Explore Collection";
  const emptyCollectionsTitle =
    typeof settings.emptyCollectionsTitle === "string" &&
    settings.emptyCollectionsTitle.trim()
      ? settings.emptyCollectionsTitle.trim()
      : "No Collections Found";
  const emptyCollectionsBody =
    typeof settings.emptyCollectionsBody === "string" &&
    settings.emptyCollectionsBody.trim()
      ? settings.emptyCollectionsBody.trim()
      : "We are currently updating our catalog. Please check back soon.";
  const emptyProductsText =
    typeof settings.emptyProductsText === "string" &&
    settings.emptyProductsText.trim()
      ? settings.emptyProductsText.trim()
      : "No products found.";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const cardOptions = readGentsCoreCardOptions(settings);

  const categories = useMemo(() => {
    const rawCats = resolveStoreCategories(catalog, isPreview || isDesignMode);
    const counts = new Map<string, number>();
    for (const p of catalog?.products ?? []) {
      if (p.categoryId) {
        counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
      }
    }
    const rawCountById = new Map(
      (catalog?.categories ?? []).map((c) => [c.id, c.productCount]),
    );
    return rawCats.map((cat) => ({
      ...cat,
      productCount: rawCountById.get(cat.id) ?? counts.get(cat.id) ?? 0,
    }));
  }, [catalog, isPreview, isDesignMode]);

  const allProducts = useMemo(
    () =>
      resolveCollectionSource("all", catalog, {
        usePreviewFallback: isPreview || isDesignMode,
      }),
    [catalog, isPreview, isDesignMode],
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allProducts;
    return allProducts.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q),
    );
  }, [allProducts, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const pageItems = filteredProducts.slice(
    startIndex,
    startIndex + ITEMS_PER_PAGE,
  );

  const eyebrowIconId = `${sectionId}-eyebrow-icon`;
  const eyebrowId = `${sectionId}-eyebrow`;
  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;

  return (
    <div
      className="w-full min-h-[60vh] bg-[var(--brand-bg,#FAFAFA)]"
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: "var(--brand-text, #171717)",
      }}
    >
      {/* Header */}
      <header className="border-b border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)]">
        <div
          className={`mx-auto px-5 @md:px-10 ${readGentsCorePaddingY(settings.paddingY, "py-12 @md:py-20")} flex flex-col items-center text-center space-y-5`}
          style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
        >
          <div className="inline-flex items-center gap-2 text-[var(--brand-text-muted,#787574)]">
            <OS2CanvasIcon
              id={eyebrowIconId}
              canvas={canvas}
              label="Eyebrow Icon"
              defaultIcon={view === "collections" ? "layers" : "explore-grid"}
              defaultSize={14}
              defaultColor="var(--brand-text-muted, #787574)"
              minWidth={6}
              maxWidth={48}
              resizable={true}
              movable={true}
            />
            <OS2CanvasText
              id={eyebrowId}
              canvas={canvas}
              as="span"
              label="Eyebrow Label"
              defaultText={
                view === "collections" ? collectionsEyebrow : allProductsEyebrow
              }
              display="inline-block"
              className="text-[9px] font-semibold uppercase tracking-[0.26em] whitespace-nowrap"
              style={{
                color: "var(--brand-text-muted, #787574)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={80}
              maxWidth={320}
            />
          </div>

          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h1"
            label="Page Heading"
            defaultText={view === "collections" ? heading : allProductsHeading}
            className="text-3xl @sm:text-5xl @lg:text-6xl font-medium tracking-tight uppercase leading-[0.95] block text-center w-full"
            style={{
              color: "var(--brand-text, #171717)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "500",
              textAlign: "center",
            }}
            defaults={{ fontWeight: "500" }}
            resizable={true}
            minWidth={180}
            maxWidth={760}
          />

          {subtitle && view === "collections" ? (
            <OS2CanvasText
              id={subtitleId}
              canvas={canvas}
              as="p"
              label="Page Subtitle"
              defaultText={subtitle}
              className="text-xs @sm:text-sm text-[var(--brand-text-muted,#787574)] max-w-lg leading-relaxed block text-center"
              style={{
                color: "var(--brand-text-muted, #787574)",
                textAlign: "center",
              }}
              resizable={true}
              minWidth={180}
              maxWidth={640}
            />
          ) : null}

          {/* Clean View Switcher */}
          {showViewSwitcher ? (
            <div className="inline-flex border border-[var(--brand-border-strong,#D1D1D1)] bg-[var(--brand-bg,#FAFAFA)] p-1 mt-2">
              <button
                type="button"
                onClick={() => setView("collections")}
                className={`min-h-[38px] px-5 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors duration-150 cursor-pointer ${
                  view === "collections"
                    ? "bg-[var(--brand-text,#171717)] text-[var(--brand-bg,#FFFFFF)]"
                    : "text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)]"
                }`}
              >
                {collectionsTabLabel}
              </button>
              <button
                type="button"
                onClick={() => setView("all-products")}
                className={`min-h-[38px] px-5 text-[10px] font-semibold uppercase tracking-[0.16em] transition-colors duration-150 cursor-pointer ${
                  view === "all-products"
                    ? "bg-[var(--brand-text,#171717)] text-[var(--brand-bg,#FFFFFF)]"
                    : "text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)]"
                }`}
              >
                {allProductsTabLabel}
              </button>
            </div>
          ) : null}

          {showSearchBar && view === "all-products" ? (
            <div className="relative w-full max-w-md pt-3">
              <SearchIcon className="absolute left-4 top-[calc(50%+6px)] -translate-y-1/2 w-4 h-4 text-[var(--brand-text-muted,#9CA3AF)] pointer-events-none" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Search all products"
                className="w-full min-h-[46px] bg-[var(--brand-bg,#FAFAFA)] border border-[var(--brand-border,#E5E7EB)] pl-11 pr-11 text-base @sm:text-[10px] font-semibold tracking-[0.14em] uppercase focus:outline-none focus:border-[var(--brand-text,#171717)] transition-colors placeholder:text-[var(--brand-text-muted,#9CA3AF)]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-[calc(50%+6px)] -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[var(--brand-text-muted,#9CA3AF)] hover:text-[var(--brand-text,#171717)] cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {/* Editorial Collections View */}
      {view === "collections" ? (
        <section className="flex flex-col">
          {categories.length === 0 ? (
            <div className="py-24 px-5 text-center space-y-5 bg-[var(--brand-bg,#FAFAFA)]">
              <h2
                className="text-xl uppercase tracking-[0.16em]"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {emptyCollectionsTitle}
              </h2>
              <p className="text-sm text-[var(--brand-text-muted,#787574)] max-w-md mx-auto">
                {emptyCollectionsBody}
              </p>
              <Link
                href={resolveHref("/")}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    onNavigateInEditor?.("/");
                  }
                }}
                className="inline-flex items-center justify-center min-h-[44px] px-8 bg-[var(--brand-text,#171717)] text-[var(--brand-bg,#FFFFFF)] text-[10px] font-semibold uppercase tracking-[0.18em]"
              >
                Return Home
              </Link>
            </div>
          ) : (
            categories.map((category, index) => {
              const isEven = index % 2 === 0;
              return (
                <article
                  key={category.id}
                  className={`flex flex-col @lg:flex-row w-full border-b border-[var(--brand-border,#E5E7EB)] group ${
                    isEven ? "" : "@lg:flex-row-reverse"
                  }`}
                >
                  {/* Image Half */}
                  <div className="w-full @lg:w-1/2 relative overflow-hidden bg-[var(--brand-surface-subtle,#EFEFEF)] aspect-[4/3] @lg:aspect-auto @lg:min-h-[460px]">
                    {category.image ? (
                      <img
                        src={category.image}
                        alt={category.name}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--brand-text-muted,#787574)]">
                        {category.name}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                  </div>

                  {/* Text Half */}
                  <div className="w-full @lg:w-1/2 flex flex-col justify-center items-start p-7 @md:p-12 @xl:p-20 bg-[var(--brand-surface,#FFFFFF)] relative">
                    <span className="hidden @sm:block absolute top-6 right-8 text-[10px] font-semibold text-[var(--brand-text-muted,#CCCCCC)] uppercase tracking-[0.18em] tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="max-w-md w-full space-y-5">
                      <div className="flex items-center gap-3">
                        <span className="h-[1px] w-7 bg-[var(--brand-text,#171717)] shrink-0" />
                        <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] tabular-nums">
                          {category.productCount}{" "}
                          {category.productCount === 1 ? "Piece" : "Pieces"}
                        </span>
                      </div>

                      <h2
                        className="text-2xl @sm:text-3xl @lg:text-4xl font-medium tracking-tight uppercase leading-[0.95]"
                        style={{ fontFamily: "var(--font-heading, inherit)" }}
                      >
                        {category.name}
                      </h2>

                      <p className="text-xs @sm:text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed">
                        {category.description ||
                          "Explore our latest curated additions to this collection — refined fits, durable materials, and timeless design."}
                      </p>

                      <Link
                        href={resolveHref(`/categories/${category.slug}`)}
                        onClick={(e) => {
                          if (isDesignMode) {
                            e.preventDefault();
                            onNavigateInEditor?.(`/categories/${category.slug}`);
                          }
                        }}
                        className="inline-flex items-center gap-3 min-h-[40px] text-[10px] font-semibold uppercase tracking-[0.2em] border-b border-[var(--brand-text,#171717)] pb-1.5 hover:opacity-65 transition-opacity duration-200"
                      >
                        <span>{collectionCtaLabel}</span>
                        <ArrowRightIcon className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : (
        <>
          <div
            className="mx-auto px-5 @md:px-10 py-12 @md:py-16"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            {pageItems.length === 0 ? (
              <div className="py-20 text-center uppercase text-[10px] font-semibold tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
                {emptyProductsText}
              </div>
            ) : (
              <div className={`grid ${columnsClass} gap-x-4 gap-y-12 @sm:gap-x-6 @sm:gap-y-16`}>
                {pageItems.map((product) => (
                  <GentsProductCard
                    key={product.id}
                    product={product}
                    storeSlug={storeSlug}
                    cardOptions={cardOptions}
                  />
                ))}
              </div>
            )}
          </div>

          {filteredProducts.length > 0 ? (
            <div className="border-t border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface-subtle,#FAFAFA)]">
              <div
                className="mx-auto px-5 @md:px-10 py-5 flex flex-col @sm:flex-row justify-between items-center gap-4"
                style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
              >
                <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] tabular-nums">
                  Showing {startIndex + 1}&ndash;
                  {Math.min(startIndex + ITEMS_PER_PAGE, filteredProducts.length)}{" "}
                  of {filteredProducts.length} Products
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      if (typeof window !== "undefined") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    className="min-h-[38px] px-4 border border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)] text-[9px] font-semibold uppercase tracking-[0.16em] disabled:opacity-35 hover:border-[var(--brand-text,#171717)] transition-colors cursor-pointer disabled:cursor-default"
                  >
                    Prev
                  </button>
                  <span className="px-3 text-[9px] font-semibold uppercase tracking-[0.16em] tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      if (typeof window !== "undefined") {
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    className="min-h-[38px] px-4 border border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)] text-[9px] font-semibold uppercase tracking-[0.16em] disabled:opacity-35 hover:border-[var(--brand-text,#171717)] transition-colors cursor-pointer disabled:cursor-default"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[eyebrowIconId, eyebrowId, headingId, subtitleId]}
        />
      )}
    </div>
  );
}

export function MainCategorySection({
  sectionId,
  settings,
  canvas,
  routeEntity,
  catalog,
  storeSlug,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const itemsPerPage =
    typeof settings.itemsPerPage === "number" && settings.itemsPerPage > 0
      ? settings.itemsPerPage
      : 8;
  const columnsClass =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @sm:grid-cols-3 @lg:grid-cols-4";
  const showBreadcrumb = settings.showBreadcrumb === true;
  const showDescription = settings.showDescription !== false;
  const showItemCount = settings.showItemCount !== false;
  const showBanner = settings.showBanner === true;
  const fallbackBannerImage =
    typeof settings.fallbackBannerImage === "string"
      ? settings.fallbackBannerImage.trim()
      : "";
  const showSearchBar = settings.showSearchBar !== false;
  const emptyText =
    typeof settings.emptyText === "string" && settings.emptyText.trim()
      ? settings.emptyText.trim()
      : "No products found in this collection.";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const cardOptions = readGentsCoreCardOptions(settings);

  const categoryName =
    routeEntity.kind === "category"
      ? routeEntity.category.name
      : resolveStoreCategories(catalog, isPreview || isDesignMode)[0]?.name ??
        "Collection";
  const categoryDescription =
    routeEntity.kind === "category" ? routeEntity.category.description : "";
  const categoryImage =
    routeEntity.kind === "category" ? routeEntity.category.image : null;
  const effectiveBanner = categoryImage || fallbackBannerImage;
  const searchPlaceholder =
    typeof settings.searchPlaceholder === "string" &&
    settings.searchPlaceholder.trim()
      ? settings.searchPlaceholder.trim()
      : `SEARCH ${categoryName.toUpperCase()}...`;

  const sourceProducts: UIProduct[] = useMemo(() => {
    if (routeEntity.kind === "category") return routeEntity.products;
    return resolveCollectionSource("all", catalog, {
      usePreviewFallback: isPreview || isDesignMode,
    });
  }, [routeEntity, catalog, isPreview, isDesignMode]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sourceProducts;
    return sourceProducts.filter((p) => p.name.toLowerCase().includes(q));
  }, [sourceProducts, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / itemsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const pageItems = filteredProducts.slice(startIndex, startIndex + itemsPerPage);

  const eyebrowIconId = `${sectionId}-eyebrow-icon`;
  const eyebrowId = `${sectionId}-eyebrow`;
  const titleId = `${sectionId}-title`;

  return (
    <div
      className="w-full min-h-[60vh] bg-[var(--brand-surface,#FFFFFF)] flex flex-col"
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: "var(--brand-text, #171717)",
      }}
    >
      {showBreadcrumb ? (
        <div className="border-b border-[var(--brand-border,#EBEBEB)] bg-[var(--brand-bg,#FAFAFA)]">
          <nav
            className="mx-auto px-5 @md:px-10 py-3 text-[9px] @sm:text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] flex items-center gap-2"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <Link
              href={resolveHref("/")}
              onClick={(e) => {
                if (isDesignMode) {
                  e.preventDefault();
                  onNavigateInEditor?.("/");
                }
              }}
              className="hover:text-[var(--brand-text,#171717)]"
            >
              Home
            </Link>
            <span>/</span>
            <Link
              href={resolveHref("/categories")}
              onClick={(e) => {
                if (isDesignMode) {
                  e.preventDefault();
                  onNavigateInEditor?.("/categories");
                }
              }}
              className="hover:text-[var(--brand-text,#171717)]"
            >
              Collections
            </Link>
            <span>/</span>
            <span className="text-[var(--brand-text,#171717)] truncate">
              {categoryName}
            </span>
          </nav>
        </div>
      ) : null}

      {showBanner && effectiveBanner ? (
        <div className="w-full aspect-[21/7] max-h-[320px] overflow-hidden bg-[var(--brand-surface-subtle,#EFEFEF)]">
          <img
            src={effectiveBanner}
            alt={categoryName}
            className="w-full h-full object-cover"
          />
        </div>
      ) : null}

      {/* Centered Collection Header */}
      <header className={`${readGentsCorePaddingY(settings.paddingY, "pt-14 @md:pt-20 pb-12 @md:pb-16")} border-b border-[var(--brand-border,#EBEBEB)]`}>
        <div
          className="mx-auto px-5 @md:px-10 text-center"
          style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
        >
          <div className="inline-flex items-center justify-center gap-2 text-[var(--brand-text-muted,#787574)] mb-4">
            <OS2CanvasIcon
              id={eyebrowIconId}
              canvas={canvas}
              label="Eyebrow Icon"
              defaultIcon="layers"
              defaultSize={14}
              defaultColor="var(--brand-text-muted, #787574)"
              minWidth={6}
              maxWidth={48}
              resizable={true}
              movable={true}
            />
            <OS2CanvasText
              id={eyebrowId}
              canvas={canvas}
              as="span"
              label="Eyebrow Label"
              defaultText="Collection"
              display="inline-block"
              className="text-[9px] font-semibold uppercase tracking-[0.26em] whitespace-nowrap"
              style={{
                color: "var(--brand-text-muted, #787574)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={80}
              maxWidth={320}
            />
          </div>

          <div className="mb-4 flex justify-center">
            <OS2CanvasText
              id={titleId}
              canvas={canvas}
              as="h1"
              label="Collection Title"
              readOnly={true}
              defaultText={categoryName}
              className="text-3xl @sm:text-5xl @lg:text-6xl font-medium uppercase tracking-tight break-words block text-center w-full"
              style={{
                color: "var(--brand-text, #171717)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "500",
                textAlign: "center",
              }}
              defaults={{ fontWeight: "500" }}
              resizable={true}
              minWidth={160}
              maxWidth={760}
            />
          </div>

          {showDescription && categoryDescription ? (
            <p className="text-xs @sm:text-sm text-[var(--brand-text-muted,#787574)] max-w-xl mx-auto mb-3 leading-relaxed">
              {categoryDescription}
            </p>
          ) : null}

          {showItemCount ? (
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] tabular-nums mb-6">
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "Piece" : "Pieces"}
            </p>
          ) : null}

          {showSearchBar ? (
            <div className="relative max-w-md mx-auto">
              <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--brand-text-muted,#9CA3AF)] pointer-events-none" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label={`Search ${categoryName}`}
                className="w-full min-h-[46px] bg-[var(--brand-bg,#FAFAFA)] border border-[var(--brand-border,#E5E7EB)] pl-11 pr-11 text-base @sm:text-[10px] font-semibold tracking-[0.14em] uppercase focus:outline-none focus:border-[var(--brand-text,#171717)] transition-colors placeholder:text-[var(--brand-text-muted,#9CA3AF)]"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-[var(--brand-text-muted,#9CA3AF)] hover:text-[var(--brand-text,#171717)] cursor-pointer"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {/* Product Grid */}
      <div
        className="flex-1 w-full mx-auto px-5 @md:px-10 py-12 @md:py-16"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        {pageItems.length === 0 ? (
          <div className="py-20 text-center uppercase text-[10px] font-semibold tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
            {emptyText}
          </div>
        ) : (
          <div className={`grid ${columnsClass} gap-x-4 gap-y-12 @sm:gap-x-6 @sm:gap-y-16`}>
            {pageItems.map((product) => (
              <GentsProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                cardOptions={cardOptions}
              />
            ))}
          </div>
        )}
      </div>

      {/* Pagination Footer */}
      {filteredProducts.length > 0 ? (
        <div className="border-t border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-bg,#FAFAFA)]">
          <div
            className="mx-auto px-5 @md:px-10 py-5 flex flex-col @sm:flex-row justify-between items-center gap-4"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] tabular-nums">
              Showing {startIndex + 1}&ndash;
              {Math.min(startIndex + itemsPerPage, filteredProducts.length)} of{" "}
              {filteredProducts.length} Products
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => {
                  setCurrentPage((p) => Math.max(1, p - 1));
                  if (typeof window !== "undefined") {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                className="min-h-[38px] px-4 border border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)] text-[9px] font-semibold uppercase tracking-[0.16em] disabled:opacity-35 hover:border-[var(--brand-text,#171717)] transition-colors cursor-pointer disabled:cursor-default"
              >
                Prev
              </button>
              <span className="px-3 text-[9px] font-semibold uppercase tracking-[0.16em] tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setCurrentPage((p) => Math.min(totalPages, p + 1));
                  if (typeof window !== "undefined") {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                className="min-h-[38px] px-4 border border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)] text-[9px] font-semibold uppercase tracking-[0.16em] disabled:opacity-35 hover:border-[var(--brand-text,#171717)] transition-colors cursor-pointer disabled:cursor-default"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[eyebrowIconId, eyebrowId, titleId]}
        />
      )}
    </div>
  );
}

export function MainProductSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  routeEntity,
  catalog,
  storeSlug,
  isPreview,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();
  const firstCatalogProduct = catalog?.products?.[0];

  const product: Product = useMemo(() => {
    if (routeEntity.kind === "product") return routeEntity.product;
    if (firstCatalogProduct) {
      return catalogProductToDetailProduct(firstCatalogProduct);
    }
    return SAMPLE_DETAIL_PRODUCT;
  }, [routeEntity, firstCatalogProduct]);

  const recommendedLimit =
    typeof settings.recommendedLimit === "number" &&
    Number.isFinite(settings.recommendedLimit)
      ? Math.max(1, Math.min(8, settings.recommendedLimit))
      : 4;
  const recommendedUI: UIProduct[] = useMemo(() => {
    if (routeEntity.kind === "product" && routeEntity.recommended.length > 0) {
      return routeEntity.recommended
        .slice(0, recommendedLimit)
        .map(detailProductToUIProduct);
    }
    if (isPreview || isDesignMode) {
      return PREVIEW_SAMPLE_PRODUCTS.slice(0, recommendedLimit);
    }
    return [];
  }, [routeEntity, recommendedLimit, isPreview, isDesignMode]);

  const [selectedOptionName, setSelectedOptionName] = useState(
    product.options[0]?.name ?? "",
  );
  const [qty, setQty] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<string | null>("shipping");
  const [copied, setCopied] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);

  const effectiveSelectedOption = product.options.some(
    (opt) => opt.name === selectedOptionName,
  )
    ? selectedOptionName
    : (product.options[0]?.name ?? "");
  const activeOption = product.options.find(
    (opt) => opt.name === effectiveSelectedOption,
  );
  const hasVariantOverride = Boolean(activeOption && activeOption.price > 0);
  const effectivePrice = resolveCheckoutUnitPrice(product, activeOption ?? null);
  const hasDiscount =
    !hasVariantOverride &&
    product.discount_price !== null &&
    product.discount_price > 0 &&
    product.discount_price < product.price;
  const isOutOfStock = product.quantity <= 0;

  const images = Array.isArray(product.images) ? product.images : [];
  const safeImageIdx =
    images.length > 0 ? Math.min(currentImageIndex, images.length - 1) : 0;

  const aspectClass =
    settings.galleryAspect === "square"
      ? "aspect-square"
      : "aspect-[4/5] @lg:aspect-[3/4]";
  const showRecommended = settings.showRecommended !== false;
  const recommendedEyebrow =
    typeof settings.recommendedEyebrow === "string" &&
    settings.recommendedEyebrow.trim()
      ? settings.recommendedEyebrow.trim()
      : "Complete The Look";
  const recommendedHeading =
    typeof settings.recommendedHeading === "string" &&
    settings.recommendedHeading.trim()
      ? settings.recommendedHeading.trim()
      : "You May Also Like";
  const showBreadcrumb = settings.showBreadcrumb !== false;
  const breadcrumbHomeLabel =
    typeof settings.breadcrumbHomeLabel === "string" &&
    settings.breadcrumbHomeLabel.trim()
      ? settings.breadcrumbHomeLabel.trim()
      : "Home";
  const showImageCounter = settings.showImageCounter !== false;
  const showStickyMobileBar = settings.showStickyMobileBar !== false;
  const showShipping = settings.showShipping !== false;
  const shippingTitle =
    typeof settings.shippingTitle === "string" && settings.shippingTitle.trim()
      ? settings.shippingTitle.trim()
      : "Shipping & Returns";
  const showWarranty = settings.showWarranty !== false;
  const warrantyTitle =
    typeof settings.warrantyTitle === "string" && settings.warrantyTitle.trim()
      ? settings.warrantyTitle.trim()
      : "Warranty";
  const shippingContent =
    typeof settings.shippingContent === "string" && settings.shippingContent
      ? settings.shippingContent
      : "Free shipping on qualifying orders. Delivery within 3-5 business days. 30-day return policy for unworn items with original tags attached.";
  const warrantyContent =
    typeof settings.warrantyContent === "string" && settings.warrantyContent
      ? settings.warrantyContent
      : "Backed by our 2-Year durability guarantee. We will repair or replace any manufacturing defects.";
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";

  const buyBlock = blockOrder
    .map((id) => blocks[id])
    .find((b) => b && !b.disabled && b.type === "buy_buttons");
  const buyAddLabelSetting =
    typeof buyBlock?.settings.ctaLabel === "string" &&
    buyBlock.settings.ctaLabel.trim()
      ? buyBlock.settings.ctaLabel.trim()
      : "Add to Cart";
  const buyAddedLabelSetting =
    typeof buyBlock?.settings.addedLabel === "string" &&
    buyBlock.settings.addedLabel.trim()
      ? buyBlock.settings.addedLabel.trim()
      : "Added to Bag";
  const buySoldOutLabelSetting =
    typeof buyBlock?.settings.soldOutLabel === "string" &&
    buyBlock.settings.soldOutLabel.trim()
      ? buyBlock.settings.soldOutLabel.trim()
      : "Out of Stock";
  const showBuyNowSetting = buyBlock?.settings.showBuyNow !== false;
  const buyNowLabelSetting =
    typeof buyBlock?.settings.buyNowLabel === "string" &&
    buyBlock.settings.buyNowLabel.trim()
      ? buyBlock.settings.buyNowLabel.trim()
      : "Buy It Now";

  const whatsappShareHref =
    typeof window !== "undefined"
      ? `https://wa.me/?text=${encodeURIComponent(`${product.name} — ${window.location.href}`)}`
      : `https://wa.me/?text=${encodeURIComponent(product.name)}`;

  const handleGalleryScroll = () => {
    const el = galleryRef.current;
    if (!el || el.offsetWidth === 0) return;
    setCurrentImageIndex(Math.round(el.scrollLeft / el.offsetWidth));
  };

  const scrollToSlide = (idx: number) => {
    const el = galleryRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.offsetWidth, behavior: "smooth" });
  };

  const handleAddToCart = () => {
    if (isDesignMode || !checkout || isOutOfStock) return;
    checkout.addItem(
      buildCartItemFromProduct(product, activeOption ?? null, qty),
    );
    checkout.openCart();
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  const handleBuyNow = () => {
    if (isDesignMode || !checkout || isOutOfStock) return;
    checkout.buyNow(product, activeOption ?? null, qty);
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const categoryLabel = product.category?.name || "Catalog";

  const productTitleId = `${sectionId}-product-title`;
  const productPriceId = `${sectionId}-product-price`;
  const productDescId = `${sectionId}-product-description`;
  const variantLabelId = `${sectionId}-variant-label`;
  const buyAddId = `${sectionId}-buy-add`;
  const buyNowId = `${sectionId}-buy-now`;
  const trust1IconId = `${sectionId}-trust-1-icon`;
  const trust1LabelId = `${sectionId}-trust-1-label`;
  const trust2IconId = `${sectionId}-trust-2-icon`;
  const trust2LabelId = `${sectionId}-trust-2-label`;
  const recEyebrowId = `${sectionId}-recommended-eyebrow`;
  const recHeadingId = `${sectionId}-recommended-heading`;
  const layoutShape = canvasToLayoutShape(canvas);
  const resolvedStickyAdd = useResolvedContent(
    layoutShape,
    buyAddId,
    buyAddLabelSetting,
  );
  const resolvedStickyBuyNow = useResolvedContent(
    layoutShape,
    buyNowId,
    buyNowLabelSetting,
  );

  return (
    <div
      className={`w-full bg-[var(--brand-bg,#FAFAFA)] ${
        isDesignMode || !showStickyMobileBar ? "pb-10" : "pb-24 @lg:pb-12"
      }`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        color: "var(--brand-text, #171717)",
      }}
    >
      {/* Breadcrumbs */}
      {showBreadcrumb ? (
        <div className="border-b border-[var(--brand-border,#E5E7EB)] bg-[var(--brand-surface,#FFFFFF)]">
          <div
            className="mx-auto px-5 @md:px-10 py-3.5 overflow-x-auto"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <nav className="text-[9px] @sm:text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] flex items-center gap-2 whitespace-nowrap min-w-max">
              <Link
                href={resolveHref("/")}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    onNavigateInEditor?.("/");
                  }
                }}
                className="hover:text-[var(--brand-text,#171717)] transition-colors"
              >
                {breadcrumbHomeLabel}
              </Link>
              <span>/</span>
              <Link
                href={resolveHref("/categories")}
                onClick={(e) => {
                  if (isDesignMode) {
                    e.preventDefault();
                    onNavigateInEditor?.("/categories");
                  }
                }}
                className="hover:text-[var(--brand-text,#171717)] transition-colors"
              >
                {categoryLabel}
              </Link>
              <span>/</span>
              <span className="text-[var(--brand-text,#171717)] truncate max-w-[200px]">
                {product.name}
              </span>
            </nav>
          </div>
        </div>
      ) : null}

      {/* Main 60/40 Product Split */}
      <section
        className={`mx-auto px-5 @md:px-10 ${readGentsCorePaddingY(settings.paddingY, "py-6 @md:py-12 @lg:py-16")}`}
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="flex flex-col @lg:flex-row gap-8 @md:gap-12 @lg:gap-16 items-start">
          {/* LEFT: Snap-Scroll Gallery */}
          <div className="w-full @lg:w-[58%] relative group">
            <div className="relative w-full overflow-hidden bg-[var(--brand-surface-subtle,#EFEFEF)] outline outline-1 outline-black/10">
              <div
                ref={galleryRef}
                onScroll={handleGalleryScroll}
                className="flex overflow-x-auto snap-x snap-mandatory w-full"
              >
                {images.length > 0 ? (
                  images.map((img, i) => (
                    <div
                      key={`${img.image}-${i}`}
                      className={`min-w-full w-full snap-center relative ${aspectClass}`}
                    >
                      <img
                        src={img.image}
                        alt={`${product.name} view ${i + 1}`}
                        className="w-full h-full object-cover absolute inset-0"
                      />
                    </div>
                  ))
                ) : (
                  <div
                    className={`min-w-full w-full snap-center relative ${aspectClass} flex items-center justify-center`}
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
                      No Image Available
                    </span>
                  </div>
                )}
              </div>

              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToSlide(Math.max(0, safeImageIdx - 1))}
                    disabled={safeImageIdx === 0}
                    aria-label="Previous image"
                    className="hidden @lg:flex absolute top-1/2 left-4 -translate-y-1/2 w-10 h-10 bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] items-center justify-center border border-[var(--brand-border,rgba(0,0,0,0.1))] opacity-0 group-hover:opacity-100 transition-opacity duration-200 disabled:opacity-0 cursor-pointer"
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      scrollToSlide(Math.min(images.length - 1, safeImageIdx + 1))
                    }
                    disabled={safeImageIdx === images.length - 1}
                    aria-label="Next image"
                    className="hidden @lg:flex absolute top-1/2 right-4 -translate-y-1/2 w-10 h-10 bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] items-center justify-center border border-[var(--brand-border,rgba(0,0,0,0.1))] opacity-0 group-hover:opacity-100 transition-opacity duration-200 disabled:opacity-0 cursor-pointer"
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 z-10">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => scrollToSlide(i)}
                        aria-label={`View image ${i + 1}`}
                        className={`h-1.5 rounded-full transition-colors duration-200 cursor-pointer ${
                          safeImageIdx === i
                            ? "w-5 bg-[var(--brand-text,#171717)]"
                            : "w-1.5 bg-[var(--brand-surface,#FFFFFF)]/80 hover:bg-[var(--brand-surface,#FFFFFF)]"
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : null}

              {showImageCounter && images.length > 0 ? (
                <div className="absolute top-4 right-4 bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] px-3 py-1 text-[10px] font-semibold tracking-[0.16em] tabular-nums border border-[var(--brand-border,rgba(0,0,0,0.1))]">
                  {safeImageIdx + 1} / {images.length}
                </div>
              ) : null}
            </div>
          </div>

          {/* RIGHT: Sticky Purchase Panel */}
          <div className="w-full @lg:w-[42%] @lg:sticky @lg:top-24 space-y-6">
            {blockOrder.map((blockId) => {
              const block = blocks[blockId];
              if (!block || block.disabled) return null;

              if (block.type === "title") {
                return (
                  <div key={blockId} className="space-y-3">
                    {isOutOfStock ? (
                      <span className="inline-block bg-[var(--brand-surface-subtle,#EFEFEF)] text-[var(--brand-text-muted,#787574)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] border border-[var(--brand-border,#E5E7EB)]">
                        Sold Out
                      </span>
                    ) : hasDiscount ? (
                      <span className="inline-block bg-[#DC2626] text-white px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em]">
                        Sale
                      </span>
                    ) : null}
                    <OS2CanvasText
                      id={productTitleId}
                      canvas={canvas}
                      as="h1"
                      label="Product Title"
                      readOnly={true}
                      defaultText={product.name}
                      className="text-2xl @sm:text-3xl @lg:text-4xl font-medium tracking-tight uppercase leading-[1.02] break-words block"
                      style={{
                        color: "var(--brand-text, #171717)",
                        fontFamily: "var(--font-heading, inherit)",
                        fontWeight: "500",
                      }}
                      defaults={{ fontWeight: "500" }}
                      resizable={true}
                      minWidth={160}
                      maxWidth={600}
                    />
                  </div>
                );
              }

              if (block.type === "price") {
                return (
                  <div key={blockId} className="flex flex-wrap items-baseline gap-3 tabular-nums">
                    <OS2CanvasText
                      id={productPriceId}
                      canvas={canvas}
                      as="span"
                      label="Product Price"
                      readOnly={true}
                      defaultText={formatNaira(effectivePrice)}
                      display="inline-block"
                      className="text-xl @sm:text-2xl font-medium whitespace-nowrap"
                      style={{
                        color: "var(--brand-text, #171717)",
                        fontWeight: "500",
                      }}
                      defaults={{ fontWeight: "500" }}
                      resizable={false}
                      movable={false}
                    />
                    {hasDiscount ? (
                      <span className="text-base text-[var(--brand-text-muted,#9CA3AF)] line-through">
                        {formatNaira(product.price)}
                      </span>
                    ) : null}
                  </div>
                );
              }

              if (block.type === "description") {
                if (!product.description) return null;
                return (
                  <OS2CanvasText
                    key={blockId}
                    id={productDescId}
                    canvas={canvas}
                    as="p"
                    label="Product Description"
                    readOnly={true}
                    defaultText={product.description}
                    className="text-xs @sm:text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed break-words block"
                    style={{ color: "var(--brand-text-muted, #787574)" }}
                    resizable={true}
                    minWidth={160}
                    maxWidth={600}
                  />
                );
              }

              if (block.type === "variant_picker") {
                if (product.options.length === 0) return null;
                const label =
                  typeof block.settings.label === "string" && block.settings.label
                    ? block.settings.label
                    : "Select Option";
                return (
                  <div key={blockId} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <OS2CanvasText
                        id={variantLabelId}
                        canvas={canvas}
                        as="span"
                        label="Options Label"
                        defaultText={label}
                        display="inline-block"
                        resizable={false}
                        movable={false}
                        className="text-[10px] font-semibold uppercase tracking-[0.16em] whitespace-nowrap"
                        style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
                        defaults={{ fontWeight: "600" }}
                      />
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--brand-text-muted,#787574)]">
                        {effectiveSelectedOption}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 @sm:grid-cols-4 gap-2">
                      {product.options.map((opt) => {
                        const isSelected = opt.name === effectiveSelectedOption;
                        return (
                          <button
                            key={opt.id || opt.name}
                            type="button"
                            onClick={() => setSelectedOptionName(opt.name)}
                            className={`min-h-[44px] px-2 text-[10px] font-semibold uppercase tracking-[0.14em] border transition-colors duration-150 cursor-pointer ${
                              isSelected
                                ? "bg-[var(--brand-text,#171717)] text-[var(--brand-bg,#FFFFFF)] border-[var(--brand-text,#171717)]"
                                : "bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#171717)] border-[var(--brand-border,#E5E7EB)] hover:border-[var(--brand-text,#171717)]"
                            }`}
                          >
                            {opt.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (block.type === "buy_buttons") {
                return (
                  <div key={blockId} className="space-y-3 pt-1">
                    <div className="flex gap-3 h-12 @sm:h-14">
                      <div className="flex items-center justify-between border border-[var(--brand-border-strong,#D1D1D1)] bg-[var(--brand-surface,#FFFFFF)] w-28 px-3 shrink-0">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                          className="min-w-[32px] min-h-[36px] inline-flex items-center justify-center hover:opacity-60 cursor-pointer"
                        >
                          <MinusIcon className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-semibold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() =>
                            setQty((prev) =>
                              Math.min(Math.max(1, product.quantity), prev + 1),
                            )
                          }
                          className="min-w-[32px] min-h-[36px] inline-flex items-center justify-center hover:opacity-60 cursor-pointer"
                        >
                          <PlusIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-0">
                        <OS2CanvasButton
                          id={buyAddId}
                          canvas={canvas}
                          label="Add to Cart Button"
                          defaultText={
                            isOutOfStock
                              ? buySoldOutLabelSetting
                              : justAdded
                                ? buyAddedLabelSetting
                                : buyAddLabelSetting
                          }
                          supportsLink={false}
                          disabled={isOutOfStock}
                          onLiveClick={handleAddToCart}
                          className="flex items-center justify-center h-12 @sm:h-14 w-full text-[10px] font-semibold uppercase tracking-[0.18em] transition-opacity duration-150 hover:opacity-90 active:scale-[0.96] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                          style={{
                            display: "block",
                            width: "100%",
                            backgroundColor: "var(--brand-text, #171717)",
                            color: "var(--brand-bg, #FFFFFF)",
                            fontWeight: "600",
                          }}
                          resizable={false}
                          movable={false}
                        />
                      </div>
                    </div>

                    {showBuyNowSetting ? (
                      <OS2CanvasButton
                        id={buyNowId}
                        canvas={canvas}
                        label="Buy Now Button"
                        defaultText={buyNowLabelSetting}
                        supportsLink={false}
                        disabled={isOutOfStock}
                        onLiveClick={handleBuyNow}
                        className="flex items-center justify-center w-full h-12 @sm:h-14 border border-[var(--brand-text,#171717)] text-[var(--brand-text,#171717)] text-[10px] font-semibold uppercase tracking-[0.18em] hover:bg-[var(--brand-text,#171717)] hover:text-[var(--brand-bg,#FFFFFF)] active:scale-[0.96] transition-[background-color,color,transform] duration-200 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                        style={{
                          display: "block",
                          width: "100%",
                          color: "var(--brand-text, #171717)",
                          borderColor: "var(--brand-text, #171717)",
                          borderWidth: "1px",
                          borderStyle: "solid",
                          fontWeight: "600",
                        }}
                        resizable={false}
                        movable={false}
                      />
                    ) : null}
                  </div>
                );
              }

              if (block.type === "trust_badges") {
                return (
                  <div
                    key={blockId}
                    className="grid grid-cols-1 @sm:grid-cols-2 gap-3 py-5 border-y border-[var(--brand-border,#E5E7EB)]"
                  >
                    <div className="flex items-center gap-3">
                      <OS2CanvasIcon
                        id={trust1IconId}
                        canvas={canvas}
                        label="Trust Badge 1 Icon"
                        defaultIcon="truck"
                        defaultSize={16}
                        defaultColor="var(--brand-text-muted, #787574)"
                        minWidth={8}
                        maxWidth={48}
                        resizable={true}
                        movable={true}
                      />
                      <OS2CanvasText
                        id={trust1LabelId}
                        canvas={canvas}
                        as="span"
                        label="Trust Badge 1 Label"
                        defaultText="Fast Nationwide Delivery"
                        display="inline-block"
                        className="text-[10px] font-semibold uppercase tracking-[0.15em]"
                        style={{
                          color: "var(--brand-text-muted, #787574)",
                          fontWeight: "600",
                        }}
                        defaults={{ fontWeight: "600" }}
                        resizable={true}
                        minWidth={80}
                        maxWidth={280}
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <OS2CanvasIcon
                        id={trust2IconId}
                        canvas={canvas}
                        label="Trust Badge 2 Icon"
                        defaultIcon="shield-check"
                        defaultSize={16}
                        defaultColor="var(--brand-text-muted, #787574)"
                        minWidth={8}
                        maxWidth={48}
                        resizable={true}
                        movable={true}
                      />
                      <OS2CanvasText
                        id={trust2LabelId}
                        canvas={canvas}
                        as="span"
                        label="Trust Badge 2 Label"
                        defaultText="2-Year Warranty"
                        display="inline-block"
                        className="text-[10px] font-semibold uppercase tracking-[0.15em]"
                        style={{
                          color: "var(--brand-text-muted, #787574)",
                          fontWeight: "600",
                        }}
                        defaults={{ fontWeight: "600" }}
                        resizable={true}
                        minWidth={80}
                        maxWidth={280}
                      />
                    </div>
                  </div>
                );
              }

              if (block.type === "accordions") {
                const items = [
                  ...(showShipping
                    ? [
                        {
                          id: "shipping",
                          title: shippingTitle,
                          content: shippingContent,
                        },
                      ]
                    : []),
                  ...(showWarranty
                    ? [
                        {
                          id: "warranty",
                          title: warrantyTitle,
                          content: warrantyContent,
                        },
                      ]
                    : []),
                ];
                if (items.length === 0) return null;
                return (
                  <div key={blockId}>
                    {items.map((item) => {
                      const isOpen = openAccordion === item.id;
                      return (
                        <div
                          key={item.id}
                          className="border-b border-[var(--brand-border,#E5E7EB)] py-3.5"
                        >
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() =>
                              setOpenAccordion(isOpen ? null : item.id)
                            }
                            className="w-full flex items-center justify-between text-left cursor-pointer"
                          >
                            <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                              {item.title}
                            </span>
                            <ChevronDownIcon
                              className={`w-4 h-4 text-[var(--brand-text-muted,#787574)] transition-transform duration-200 ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {isOpen ? (
                            <p className="text-xs text-[var(--brand-text-muted,#787574)] leading-relaxed pt-3">
                              {item.content}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              }

              if (block.type === "share") {
                const shareLabel =
                  typeof block.settings.label === "string" &&
                  block.settings.label.trim()
                    ? block.settings.label.trim()
                    : "Share Product";
                const copiedLabel =
                  typeof block.settings.copiedLabel === "string" &&
                  block.settings.copiedLabel.trim()
                    ? block.settings.copiedLabel.trim()
                    : "Link Copied";
                const showWhatsApp = block.settings.showWhatsApp !== false;
                const whatsappLabel =
                  typeof block.settings.whatsappLabel === "string" &&
                  block.settings.whatsappLabel.trim()
                    ? block.settings.whatsappLabel.trim()
                    : "Share on WhatsApp";
                return (
                  <div key={blockId} className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={handleShare}
                      className="inline-flex items-center gap-2 min-h-[40px] text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)] transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <CheckIcon className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <CopyIcon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{copied ? copiedLabel : shareLabel}</span>
                    </button>
                    {showWhatsApp ? (
                      <a
                        href={whatsappShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => {
                          if (isDesignMode) e.preventDefault();
                        }}
                        className="inline-flex items-center gap-2 min-h-[40px] text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)] transition-colors"
                      >
                        <MessageCircleIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{whatsappLabel}</span>
                      </a>
                    ) : null}
                  </div>
                );
              }

              return null;
            })}
          </div>
        </div>
      </section>

      {/* Related Products Rail */}
      {showRecommended && recommendedUI.length > 0 ? (
        <section className="py-12 @md:py-20 bg-[var(--brand-surface,#FFFFFF)] border-t border-[var(--brand-border,#E5E7EB)]">
          <div
            className="mx-auto px-5 @md:px-10"
            style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
          >
            <div className="mb-8 @md:mb-12 space-y-1.5">
              <OS2CanvasText
                id={recEyebrowId}
                canvas={canvas}
                as="p"
                label="Related Eyebrow"
                defaultText={recommendedEyebrow}
                className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] block"
                style={{ color: "var(--brand-text-muted, #787574)", fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={true}
                minWidth={100}
                maxWidth={360}
              />
              <OS2CanvasText
                id={recHeadingId}
                canvas={canvas}
                as="h2"
                label="Related Heading"
                defaultText={recommendedHeading}
                className="text-2xl @sm:text-3xl @md:text-4xl font-medium tracking-tight uppercase block"
                style={{
                  color: "var(--brand-text, #171717)",
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={160}
                maxWidth={600}
              />
            </div>

            <div className="flex overflow-x-auto gap-4 @md:gap-6 pb-4 snap-x snap-mandatory">
              {recommendedUI.map((item) => (
                <div
                  key={item.id}
                  className="w-[172px] @sm:w-[220px] @md:w-[260px] shrink-0 snap-start"
                >
                  <GentsProductCard product={item} storeSlug={storeSlug} />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* Sticky Mobile CTA Bar (Live storefront only) */}
      {!isDesignMode && showStickyMobileBar ? (
        <div
          className="fixed bottom-0 left-0 right-0 z-40 @lg:hidden border-t px-4 py-3 flex gap-2.5 shadow-lg"
          style={{
            backgroundColor: "var(--brand-surface, #FFFFFF)",
            borderColor: "var(--brand-border, #E5E7EB)",
            paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
          }}
        >
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className="flex-1 min-h-[46px] border border-[var(--brand-text,#171717)] text-[var(--brand-text,#171717)] text-[10px] font-semibold uppercase tracking-[0.16em] active:scale-[0.96] transition-transform disabled:opacity-45 cursor-pointer"
          >
            {isOutOfStock
              ? buySoldOutLabelSetting
              : justAdded
                ? buyAddedLabelSetting
                : resolvedStickyAdd}
          </button>
          {showBuyNowSetting ? (
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={isOutOfStock}
              className="flex-1 min-h-[46px] text-[10px] font-semibold uppercase tracking-[0.16em] active:scale-[0.96] transition-transform disabled:opacity-45 cursor-pointer"
              style={{
                backgroundColor: "var(--brand-text, #171717)",
                color: "var(--brand-bg, #FFFFFF)",
              }}
            >
              {resolvedStickyBuyNow}
            </button>
          ) : null}
        </div>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[
            productTitleId,
            productPriceId,
            productDescId,
            variantLabelId,
            buyAddId,
            buyNowId,
            trust1IconId,
            trust1LabelId,
            trust2IconId,
            trust2LabelId,
            recEyebrowId,
            recHeadingId,
          ]}
        />
      )}
    </div>
  );
}
