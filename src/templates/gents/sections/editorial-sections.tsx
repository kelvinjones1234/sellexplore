"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { resolveDynamicString } from "@/src/storefront-core/dynamic-sources";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasIcon,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import { OS2EditableImage } from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { StorefrontSocialLinks } from "@/src/storefront-core/os2/social-links";
import type {
  OS2ColorScheme,
  OS2SectionRenderProps,
} from "@/src/templates/os2.types";

function readEditorialPaddingY(value: unknown, fallback = "py-14 @md:py-20"): string {
  if (value === "compact") return "py-8 @md:py-12";
  if (value === "spacious") return "py-20 @md:py-28";
  return fallback;
}

function resolveScheme(
  schemeId: unknown,
  colorSchemes?: Record<string, OS2ColorScheme>,
): { background: string; surface: string; text: string; accent: string; isDark: boolean } {
  const key = typeof schemeId === "string" ? schemeId : "scheme-1";
  const matched = colorSchemes?.[key];
  if (matched) {
    return {
      background: matched.background,
      surface: matched.surface,
      text: matched.text,
      accent: matched.accent,
      isDark: key === "scheme-3",
    };
  }
  if (key === "scheme-3") {
    return {
      background: "#171717",
      surface: "#222222",
      text: "#FFFFFF",
      accent: "#FFFFFF",
      isDark: true,
    };
  }
  if (key === "scheme-2") {
    return {
      background: "#E6E4DF",
      surface: "#F5F5F5",
      text: "#171717",
      accent: "#171717",
      isDark: false,
    };
  }
  return {
    background: "var(--brand-bg, #FAFAFA)",
    surface: "var(--brand-surface, #FFFFFF)",
    text: "var(--brand-text, #171717)",
    accent: "var(--brand-primary, #171717)",
    isDark: false,
  };
}

export function EditorialSpotlightSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
  colorSchemes,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const scheme = resolveScheme(settings.colorScheme, colorSchemes);
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const textOverride =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "";
  const effectiveBg = bgOverride || scheme.background;
  const effectiveText = textOverride || scheme.text;
  const imageRight = settings.imagePosition === "right";
  const imageAspectClass =
    settings.imageAspect === "square"
      ? "aspect-square"
      : settings.imageAspect === "4/3"
        ? "aspect-[4/3]"
        : "aspect-[4/5]";
  const showCta = settings.showCta !== false;
  const imageUrl =
    typeof settings.imageUrl === "string" ? settings.imageUrl.trim() : "";

  const eyebrow = resolveDynamicString(
    typeof settings.eyebrow === "string" ? settings.eyebrow : "",
    ctx,
  );
  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "",
    ctx,
  );
  const body = resolveDynamicString(
    typeof settings.body === "string" ? settings.body : "",
    ctx,
  );
  const ctaLabel = resolveDynamicString(
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "",
    ctx,
  );
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  const eyebrowId = `${sectionId}-eyebrow`;
  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const markerId = `${sectionId}-cta-marker`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className="w-full border-b"
      style={{
        backgroundColor: effectiveBg,
        color: effectiveText,
        borderColor: scheme.isDark
          ? "rgba(255,255,255,0.14)"
          : "var(--brand-border, #E5E7EB)",
      }}
    >
      <div className="grid grid-cols-1 @md:grid-cols-2 items-center">
        {/* Editorial Image Half */}
        <OS2EditableImage
          scope={scope}
          sectionId={sectionId}
          settingKey="imageUrl"
          label="Editorial Image"
          defaultUrl="/templates/gents/spotlight-grooming.jpg"
          src={imageUrl}
          alt={heading || "Editorial feature"}
          loading="lazy"
          decoding="async"
          className={`${imageAspectClass} w-full overflow-hidden relative group ${
            imageRight ? "@md:order-2" : "@md:order-1"
          }`}
          imgClassName="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          style={{ backgroundColor: scheme.surface }}
        />

        {/* Copy Half */}
        <div
          className={`px-6 ${readEditorialPaddingY(settings.paddingY, "py-10 @md:py-16")} @md:px-12 @lg:px-16 space-y-5 @md:space-y-7 min-w-0 ${
            imageRight ? "@md:order-1" : "@md:order-2"
          }`}
        >
          {eyebrow ? (
            <OS2CanvasText
              id={eyebrowId}
              canvas={canvas}
              as="p"
              label="Eyebrow"
              defaultText={eyebrow}
              className="text-[10px] font-semibold uppercase tracking-[0.2em] opacity-65 block"
              style={{ color: effectiveText, fontWeight: "600" }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={100}
              maxWidth={420}
            />
          ) : null}

          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="uppercase italic font-medium leading-[0.94] tracking-tight whitespace-pre-line break-words text-3xl @sm:text-5xl @lg:text-6xl block"
            style={{
              color: effectiveText,
              fontFamily: "var(--font-heading, inherit)",
              fontStyle: "italic",
              fontWeight: "500",
            }}
            defaults={{ fontWeight: "500", fontStyle: "italic" }}
            resizable={true}
            minWidth={160}
            maxWidth={680}
          />

          {body ? (
            <OS2CanvasText
              id={bodyId}
              canvas={canvas}
              as="p"
              label="Description"
              defaultText={body}
              className="text-sm leading-relaxed max-w-md opacity-75 break-words block"
              style={{ color: effectiveText }}
              resizable={true}
              minWidth={160}
              maxWidth={560}
            />
          ) : null}

          {showCta && ctaLabel ? (
            <div className="pt-2">
              <span className="inline-flex items-center gap-3 group">
                <OS2CanvasIcon
                  id={markerId}
                  canvas={canvas}
                  label="Action Marker"
                  defaultIcon="square"
                  defaultSize={8}
                  defaultColor={effectiveText}
                  minWidth={4}
                  maxWidth={64}
                  resizable={true}
                  movable={true}
                  wrapperClassName="transition-transform duration-200 group-hover:scale-125"
                />
                <OS2CanvasButton
                  id={ctaId}
                  canvas={canvas}
                  label="Action Link"
                  defaultText={ctaLabel}
                  defaultHref={ctaHref}
                  storeSlug={storeSlug}
                  className="inline-flex items-center min-h-[40px] text-xs font-semibold uppercase tracking-[0.18em] border-b border-transparent hover:border-current transition-colors duration-200"
                  style={{ color: effectiveText, fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={360}
                />
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[eyebrowId, headingId, bodyId, markerId, ctaId]}
        />
      )}
    </section>
  );
}

export function BrandManifestoSection({
  sectionId,
  settings,
  canvas,
  storeData,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme =
    typeof settings.colorScheme === "string" && settings.colorScheme !== "scheme-1"
      ? resolveScheme(settings.colorScheme, colorSchemes)
      : undefined;
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const effectiveText = scheme?.text ?? "var(--brand-text, #171717)";
  const mutedText = scheme?.isDark
    ? "rgba(255,255,255,0.52)"
    : "var(--brand-text-muted, #787574)";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const label = typeof settings.label === "string" ? settings.label : "The Brand";
  const prefixText = resolveDynamicString(
    typeof settings.prefixText === "string" ? settings.prefixText : "",
    ctx,
  );
  const highlight1 = resolveDynamicString(
    typeof settings.highlight1 === "string" ? settings.highlight1 : "",
    ctx,
  );
  const middleText = resolveDynamicString(
    typeof settings.middleText === "string" ? settings.middleText : "",
    ctx,
  );
  const highlight2 = resolveDynamicString(
    typeof settings.highlight2 === "string" ? settings.highlight2 : "",
    ctx,
  );
  const suffixText = resolveDynamicString(
    typeof settings.suffixText === "string" ? settings.suffixText : "",
    ctx,
  );
  const highlight3 = resolveDynamicString(
    typeof settings.highlight3 === "string" ? settings.highlight3 : "",
    ctx,
  );

  const combinedStatement = [
    prefixText,
    highlight1 ? `${highlight1}${middleText}` : middleText,
    highlight2 ? `${highlight2}${suffixText}` : suffixText,
    highlight3 ? `${highlight3}.` : ".",
  ]
    .join(" ")
    .replace(/\s+\./g, ".")
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .trim();

  const labelId = `${sectionId}-label`;
  const statementId = `${sectionId}-statement`;
  const hasSingleOverride = Boolean(
    typeof canvas?.content?.[statementId] === "string" &&
      canvas.content[statementId].trim().length > 0,
  );

  return (
    <section
      className={`w-full ${readEditorialPaddingY(settings.paddingY)} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]`}
      style={{
        ...(bgOverride ? { backgroundColor: bgOverride } : {}),
        color: effectiveText,
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10 flex flex-col @md:flex-row gap-6 @md:gap-16 @lg:gap-24"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="@md:w-1/4 shrink-0">
          <OS2CanvasText
            id={labelId}
            canvas={canvas}
            as="h3"
            label="Side Label"
            defaultText={label}
            className="text-xs font-semibold uppercase tracking-[0.18em] block"
            style={{ color: effectiveText, fontWeight: "600" }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={80}
            maxWidth={260}
          />
        </div>

        <div className="@md:w-3/4 max-w-5xl min-w-0">
          <OS2CanvasText
            id={statementId}
            canvas={canvas}
            as="h2"
            label="Manifesto Statement"
            defaultText={combinedStatement}
            renderLiveContent={
              hasSingleOverride
                ? undefined
                : () => (
                    <>
                      {prefixText ? (
                        <span style={{ color: mutedText }}>{prefixText} </span>
                      ) : null}
                      {highlight1 ? (
                        <span style={{ color: effectiveText }}>{highlight1}</span>
                      ) : null}
                      {middleText ? (
                        <span style={{ color: mutedText }}>{middleText} </span>
                      ) : null}
                      {highlight2 ? (
                        <span style={{ color: effectiveText }}>{highlight2}</span>
                      ) : null}
                      {suffixText ? (
                        <span style={{ color: mutedText }}>{suffixText} </span>
                      ) : null}
                      {highlight3 ? (
                        <span style={{ color: effectiveText }}>{highlight3}.</span>
                      ) : null}
                    </>
                  )
            }
            className="text-xl @sm:text-2xl @md:text-4xl @lg:text-5xl font-medium leading-[1.22] uppercase tracking-tight break-words block"
            style={{
              color: effectiveText,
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

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[labelId, statementId]}
        />
      )}
    </section>
  );
}

export function DualLookbookSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
  colorSchemes,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const scheme = resolveScheme(settings.colorScheme ?? "scheme-2", colorSchemes);
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : "";
  const textOverride =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : "";
  const effectiveBg = bgOverride || scheme.background;
  const effectiveText = textOverride || scheme.text;
  const showSlashAccent = settings.showSlashAccent !== false;
  const showEditionTag = settings.showEditionTag !== false;
  const showCta = settings.showCta !== false;
  const galleryHeightClass =
    settings.imageHeight === "compact"
      ? "h-[200px] @sm:h-[270px] @md:h-[330px]"
      : settings.imageHeight === "tall"
        ? "h-[300px] @sm:h-[420px] @md:h-[520px]"
        : "h-[240px] @sm:h-[340px] @md:h-[420px]";
  const eyebrow = resolveDynamicString(
    typeof settings.eyebrow === "string" ? settings.eyebrow : "",
    ctx,
  );
  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "",
    ctx,
  );
  const editionTag =
    typeof settings.editionTag === "string" ? settings.editionTag : "";
  const body = resolveDynamicString(
    typeof settings.body === "string" ? settings.body : "",
    ctx,
  );
  const ctaLabel =
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "Shop Collection";
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";
  const image1Url =
    typeof settings.image1Url === "string" ? settings.image1Url.trim() : "";
  const image2Url =
    typeof settings.image2Url === "string" ? settings.image2Url.trim() : "";

  const eyebrowId = `${sectionId}-eyebrow`;
  const slashId = `${sectionId}-slash`;
  const headingId = `${sectionId}-heading`;
  const editionId = `${sectionId}-edition`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full ${readEditorialPaddingY(settings.paddingY)} border-b`}
      style={{
        backgroundColor: effectiveBg,
        color: effectiveText,
        borderColor: scheme.isDark
          ? "rgba(255,255,255,0.14)"
          : "var(--brand-border, #E5E7EB)",
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        {eyebrow ? (
          <div className="mb-10 @md:mb-16">
            <OS2CanvasText
              id={eyebrowId}
              canvas={canvas}
              as="h2"
              label="Top Label"
              defaultText={eyebrow}
              className="text-xs font-semibold uppercase tracking-[0.18em] block"
              style={{ color: effectiveText, fontWeight: "600" }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={120}
              maxWidth={480}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-10 @lg:gap-20 items-start">
          <div className="space-y-6 max-w-md min-w-0">
            <div className="flex items-start flex-wrap gap-1">
              {showSlashAccent ? (
                <OS2CanvasText
                  id={slashId}
                  canvas={canvas}
                  as="span"
                  label="Slash Accent"
                  defaultText="/"
                  display="inline-block"
                  className="text-2xl @md:text-4xl font-light opacity-50 leading-[1.05]"
                  style={{
                    color: effectiveText,
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "300",
                  }}
                  defaults={{ fontWeight: "300" }}
                  resizable={true}
                  movable={true}
                  minWidth={16}
                  maxWidth={120}
                />
              ) : null}
              <OS2CanvasText
                id={headingId}
                canvas={canvas}
                as="h3"
                label="Heading"
                defaultText={heading}
                display="inline-block"
                className="text-2xl @md:text-4xl font-medium uppercase leading-[1.05] tracking-tight break-words"
                style={{
                  color: effectiveText,
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={120}
                maxWidth={460}
              />
              {showEditionTag && editionTag ? (
                <OS2CanvasText
                  id={editionId}
                  canvas={canvas}
                  as="span"
                  label="Edition Tag"
                  defaultText={editionTag}
                  display="inline-block"
                  className="text-[11px] font-normal opacity-60 leading-none ml-1.5 mt-1 tracking-normal whitespace-nowrap"
                  style={{ color: effectiveText }}
                  resizable={true}
                  movable={true}
                  minWidth={28}
                  maxWidth={160}
                />
              ) : null}
            </div>

            {body ? (
              <OS2CanvasText
                id={bodyId}
                canvas={canvas}
                as="p"
                label="Description"
                defaultText={body}
                className="text-sm leading-relaxed opacity-75 break-words block"
                style={{ color: effectiveText }}
                resizable={true}
                minWidth={160}
                maxWidth={500}
              />
            ) : null}

            {showCta && ctaLabel ? (
              <div className="pt-2">
                <OS2CanvasButton
                  id={ctaId}
                  canvas={canvas}
                  label="Shop Button"
                  defaultText={ctaLabel}
                  defaultHref={ctaHref}
                  storeSlug={storeSlug}
                  className="inline-flex items-center justify-center min-h-[44px] px-8 border border-current text-[10px] font-semibold uppercase tracking-[0.18em] hover:opacity-75 active:scale-[0.96] transition-[opacity,transform] duration-200"
                  style={{
                    color: effectiveText,
                    borderColor: effectiveText,
                    borderWidth: "1px",
                    borderStyle: "solid",
                    fontWeight: "600",
                  }}
                  resizable={true}
                  minWidth={120}
                  maxWidth={340}
                />
              </div>
            ) : null}
          </div>

          <div className={`flex gap-3 @sm:gap-4 ${galleryHeightClass}`}>
            <OS2EditableImage
              scope={scope}
              sectionId={sectionId}
              settingKey="image1Url"
              label="Lookbook Photo 1"
              defaultUrl="https://images.unsplash.com/photo-1603487742131-4160ec999306?auto=format&fit=crop&q=80&w=800"
              src={image1Url}
              alt={heading || "Lookbook 1"}
              loading="lazy"
              decoding="async"
              className="flex-1 overflow-hidden outline outline-1 outline-black/10"
              imgClassName="w-full h-full object-cover hover:scale-105 transition-transform duration-700 ease-out"
              style={{ backgroundColor: scheme.surface }}
            />
            <OS2EditableImage
              scope={scope}
              sectionId={sectionId}
              settingKey="image2Url"
              label="Lookbook Photo 2"
              defaultUrl="https://images.unsplash.com/photo-1562183241-b937e95585b6?auto=format&fit=crop&q=80&w=800"
              src={image2Url}
              alt={heading || "Lookbook 2"}
              loading="lazy"
              decoding="async"
              className="flex-1 overflow-hidden outline outline-1 outline-black/10"
              imgClassName="w-full h-full object-cover hover:scale-105 transition-transform duration-700 ease-out"
              style={{ backgroundColor: scheme.surface }}
            />
          </div>
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[eyebrowId, slashId, headingId, editionId, bodyId, ctaId]}
        />
      )}
    </section>
  );
}

export function SocialStripSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme =
    typeof settings.colorScheme === "string" && settings.colorScheme !== "scheme-1"
      ? resolveScheme(settings.colorScheme, colorSchemes)
      : undefined;
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const effectiveText = scheme?.text ?? "var(--brand-text, #171717)";
  const showProfileLink = settings.showProfileLink !== false;
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const handle = resolveDynamicString(
    typeof settings.handle === "string" ? settings.handle : "@store",
    ctx,
  );
  const linkLabel =
    typeof settings.linkLabel === "string"
      ? settings.linkLabel
      : "Follow Us On Instagram";
  const profileHref =
    typeof settings.profileHref === "string" && settings.profileHref
      ? settings.profileHref
      : "https://instagram.com";

  const activeIds = blockOrder.filter(
    (id) => blocks[id] && !blocks[id].disabled,
  );

  const iconId = `${sectionId}-icon`;
  const handleId = `${sectionId}-handle`;
  const linkId = `${sectionId}-link`;
  const resolvedHoverIcon =
    canvas?.iconProps?.[iconId]?.name ||
    (typeof settings.hoverIcon === "string" && settings.hoverIcon.trim()
      ? settings.hoverIcon.trim()
      : "instagram");

  return (
    <section
      className={`w-full ${readEditorialPaddingY(settings.paddingY, "pt-12 @md:pt-16 pb-4")} bg-[var(--brand-surface,#FFFFFF)] overflow-hidden`}
      style={{
        ...(bgOverride ? { backgroundColor: bgOverride } : {}),
        color: effectiveText,
      }}
    >
      <div
        className="mx-auto px-5 @md:px-10 flex flex-col @sm:flex-row justify-between items-start @sm:items-center gap-3 mb-8"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.16em]">
          <OS2CanvasIcon
            id={iconId}
            canvas={canvas}
            label="Social Icon"
            defaultIcon={resolvedHoverIcon}
            defaultSize={16}
            defaultColor={effectiveText}
            minWidth={8}
            maxWidth={64}
            resizable={true}
            movable={true}
          />
          <OS2CanvasText
            id={handleId}
            canvas={canvas}
            as="span"
            label="Social Handle"
            defaultText={handle}
            display="inline-block"
            resizable={false}
            movable={false}
            className="text-xs font-semibold uppercase tracking-[0.16em] whitespace-nowrap"
            style={{ color: effectiveText, fontWeight: "600" }}
            defaults={{ fontWeight: "600" }}
          />
        </div>

        {showProfileLink ? (
          <OS2CanvasButton
            id={linkId}
            canvas={canvas}
            label="Profile Link"
            defaultText={linkLabel}
            defaultHref={profileHref}
            storeSlug={storeSlug}
            className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)] border-b border-transparent hover:border-current pb-0.5 transition-colors duration-200 inline-flex items-center"
            style={{ color: scheme?.isDark ? "rgba(255,255,255,0.75)" : "var(--brand-text-muted, #787574)", fontWeight: "600" }}
            resizable={false}
            movable={false}
          />
        ) : null}
      </div>

      {activeIds.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto snap-x snap-mandatory px-5 @md:px-10">
          {activeIds.map((blockId, idx) => {
            const block = blocks[blockId];
            if (!block) return null;
            const imageUrl =
              typeof block.settings.imageUrl === "string"
                ? block.settings.imageUrl.trim()
                : "";
            const href =
              typeof block.settings.href === "string" && block.settings.href
                ? block.settings.href
                : profileHref;
            const caption =
              typeof block.settings.caption === "string"
                ? block.settings.caption
                : handle;

            if (isDesignMode) {
              return (
                <OS2EditableImage
                  key={blockId}
                  scope={scope}
                  sectionId={sectionId}
                  blockId={blockId}
                  settingKey="imageUrl"
                  label={`Gallery Tile ${idx + 1}`}
                  defaultUrl="https://images.unsplash.com/photo-1503342394128-c104d54dba01?auto=format&fit=crop&q=80&w=600"
                  src={imageUrl}
                  alt={caption}
                  loading="lazy"
                  decoding="async"
                  className="block w-[170px] @sm:w-[220px] @md:w-[260px] aspect-square shrink-0 snap-start group relative overflow-hidden bg-[var(--brand-surface-subtle,#F2F4F5)] outline outline-1 outline-black/10"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              );
            }

            return (
              <a
                key={blockId}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-[170px] @sm:w-[220px] @md:w-[260px] aspect-square shrink-0 snap-start group relative overflow-hidden bg-[var(--brand-surface-subtle,#F2F4F5)] outline outline-1 outline-black/10"
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={caption}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : null}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors duration-300 flex items-center justify-center">
                  <RegistryIcon
                    name={resolvedHoverIcon}
                    fallback="instagram"
                    className="w-7 h-7 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  />
                </div>
              </a>
            );
          })}
        </div>
      ) : null}

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[iconId, handleId, linkId]}
        />
      )}
    </section>
  );
}

export function RichTextSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme =
    typeof settings.colorScheme === "string" && settings.colorScheme !== "scheme-1"
      ? resolveScheme(settings.colorScheme, colorSchemes)
      : undefined;
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const effectiveText = scheme?.text ?? "var(--brand-text, #171717)";
  const alignment =
    settings.alignment === "left"
      ? "left"
      : settings.alignment === "right"
        ? "right"
        : "center";
  const alignClass =
    alignment === "left"
      ? "items-start text-left"
      : alignment === "right"
        ? "items-end text-right"
        : "items-center text-center";
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const eyebrow = resolveDynamicString(
    typeof settings.eyebrow === "string" ? settings.eyebrow : "",
    ctx,
  );
  const heading = resolveDynamicString(
    typeof settings.heading === "string" ? settings.heading : "",
    ctx,
  );
  const body = resolveDynamicString(
    typeof settings.body === "string" ? settings.body : "",
    ctx,
  );
  const ctaLabel = resolveDynamicString(
    typeof settings.ctaLabel === "string" ? settings.ctaLabel : "",
    ctx,
  );
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  const eyebrowId = `${sectionId}-eyebrow`;
  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full px-5 @md:px-10 ${readEditorialPaddingY(settings.paddingY)} bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]`}
      style={{
        ...(bgOverride ? { backgroundColor: bgOverride } : {}),
        color: effectiveText,
      }}
    >
      <div className={`mx-auto max-w-3xl flex flex-col gap-4 ${alignClass}`}>
        {eyebrow ? (
          <OS2CanvasText
            id={eyebrowId}
            canvas={canvas}
            as="p"
            label="Eyebrow"
            defaultText={eyebrow}
            className="text-[10px] font-semibold uppercase tracking-[0.2em] opacity-65 block"
            style={{ color: effectiveText, fontWeight: "600" }}
            defaults={{ fontWeight: "600" }}
            resizable={false}
            movable={false}
          />
        ) : null}
        {heading ? (
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-2xl @md:text-4xl font-medium uppercase tracking-tight block w-full"
            style={{
              color: effectiveText,
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "500",
              textAlign: alignment,
            }}
            defaults={{ fontWeight: "500" }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        ) : null}
        {body ? (
          <OS2CanvasText
            id={bodyId}
            canvas={canvas}
            as="p"
            label="Body Copy"
            defaultText={body}
            className="text-sm leading-relaxed opacity-75 whitespace-pre-line block w-full"
            style={{ color: effectiveText, textAlign: alignment }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        ) : null}
        {ctaLabel ? (
          <div className="pt-2">
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="Action Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              className="inline-flex items-center justify-center min-h-[44px] px-8 border border-current text-[10px] font-semibold uppercase tracking-[0.18em] hover:opacity-75 transition-opacity"
              style={{
                color: effectiveText,
                borderColor: effectiveText,
                borderWidth: "1px",
                borderStyle: "solid",
                fontWeight: "600",
              }}
              resizable={true}
              minWidth={120}
              maxWidth={340}
            />
          </div>
        ) : null}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[eyebrowId, headingId, bodyId, ctaId]}
        />
      )}
    </section>
  );
}

export function FaqAccordionSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  colorSchemes,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const scheme =
    typeof settings.colorScheme === "string" && settings.colorScheme !== "scheme-1"
      ? resolveScheme(settings.colorScheme, colorSchemes)
      : undefined;
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const effectiveText = scheme?.text ?? "var(--brand-text, #171717)";
  const defaultOpenFirst = settings.defaultOpenFirst !== false;
  const [openId, setOpenId] = useState<string | null>(
    defaultOpenFirst ? (blockOrder[0] ?? null) : null,
  );
  const heading =
    typeof settings.heading === "string" ? settings.heading : "FAQ";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";

  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;
  const mobileIds = [headingId, subtitleId];
  for (const blockId of blockOrder) {
    const block = blocks[blockId];
    if (!block || block.disabled || block.type !== "question") continue;
    mobileIds.push(`${sectionId}-${blockId}-question`, `${sectionId}-${blockId}-answer`);
  }

  return (
    <section
      className={`w-full px-5 @md:px-10 ${readEditorialPaddingY(settings.paddingY)} bg-[var(--brand-bg,#FAFAFA)] border-b border-[var(--brand-border,#E5E7EB)]`}
      style={{
        ...(bgOverride ? { backgroundColor: bgOverride } : {}),
        color: effectiveText,
      }}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="space-y-1.5">
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-2xl @md:text-3xl font-medium uppercase tracking-tight block"
            style={{
              color: effectiveText,
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "500",
            }}
            defaults={{ fontWeight: "500" }}
            resizable={true}
            minWidth={140}
            maxWidth={640}
          />
          {subtitle ? (
            <OS2CanvasText
              id={subtitleId}
              canvas={canvas}
              as="p"
              label="Subtitle"
              defaultText={subtitle}
              className="text-xs opacity-65 block"
              style={{ color: effectiveText }}
              resizable={false}
              movable={false}
            />
          ) : null}
        </div>

        <div className="divide-y divide-[var(--brand-border,#E5E7EB)] border-y border-[var(--brand-border,#E5E7EB)]">
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled || block.type !== "question") return null;
            const isOpen = openId === blockId;
            const q =
              typeof block.settings.question === "string"
                ? block.settings.question
                : "Question";
            const a =
              typeof block.settings.answer === "string"
                ? block.settings.answer
                : "";

            return (
              <div key={blockId} className="py-1">
                <div className="w-full min-h-[44px] py-3.5 flex items-center justify-between gap-4">
                  <OS2CanvasText
                    id={`${sectionId}-${blockId}-question`}
                    canvas={canvas}
                    as="span"
                    label="Question"
                    defaultText={q}
                    display="inline-block"
                    resizable={false}
                    movable={false}
                    className="text-xs font-semibold uppercase tracking-[0.14em]"
                    style={{ color: effectiveText, fontWeight: "600" }}
                    defaults={{ fontWeight: "600" }}
                  />
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? `Collapse ${q}` : `Expand ${q}`}
                    onClick={() => setOpenId(isOpen ? null : blockId)}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center cursor-pointer"
                  >
                    <ChevronDownIcon
                      className={`w-4 h-4 opacity-60 transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>
                {isOpen && a ? (
                  <div className="pb-4">
                    <OS2CanvasText
                      id={`${sectionId}-${blockId}-answer`}
                      canvas={canvas}
                      as="p"
                      label="Answer"
                      defaultText={a}
                      className="text-xs leading-relaxed opacity-75 block"
                      style={{ color: effectiveText }}
                      resizable={false}
                      movable={false}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={mobileIds}
        />
      )}
    </section>
  );
}

export function FooterColumnsSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
  colorSchemes,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();

  const scheme =
    typeof settings.colorScheme === "string" && settings.colorScheme !== "scheme-1"
      ? resolveScheme(settings.colorScheme, colorSchemes)
      : undefined;
  const bgOverride =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const textOverride =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : scheme?.text;
  const borderOverride =
    typeof settings.borderColor === "string" && settings.borderColor.trim()
      ? settings.borderColor.trim()
      : undefined;
  const effectiveText = textOverride ?? "var(--brand-text, #171717)";

  const storeName =
    typeof storeData.store_name === "string" && storeData.store_name.trim()
      ? storeData.store_name.trim()
      : "Store";
  const showLogo = settings.showLogo === true;
  const customLogo =
    typeof settings.logoUrl === "string" ? settings.logoUrl.trim() : "";
  const storeLogo =
    typeof storeData.logo === "string" ? storeData.logo.trim() : "";
  const effectiveLogo = customLogo || storeLogo;

  const tagline =
    typeof settings.tagline === "string" && settings.tagline.trim()
      ? settings.tagline.trim()
      : typeof storeData.description === "string" && storeData.description.trim()
        ? storeData.description.trim()
        : "Curated essentials built for timeless utility and calm confidence.";
  const navHeading =
    typeof settings.navHeading === "string" && settings.navHeading.trim()
      ? settings.navHeading.trim()
      : "Explore";
  const showContact = settings.showContact !== false;
  const contactHeading =
    typeof settings.contactHeading === "string" &&
    settings.contactHeading.trim()
      ? settings.contactHeading.trim()
      : "Concierge";
  const showAddress = settings.showAddress !== false;
  const contactEmail =
    typeof storeData.contactEmail === "string" ? storeData.contactEmail : "";
  const phone = typeof storeData.phone === "string" ? storeData.phone : "";
  const address =
    showAddress && typeof storeData.address === "string"
      ? storeData.address
      : "";
  const copyrightDefault =
    typeof settings.copyrightText === "string" && settings.copyrightText.trim()
      ? settings.copyrightText.trim()
      : `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`;
  const showCurrency = settings.showCurrency !== false;
  const currencyLabel =
    typeof settings.currencyLabel === "string" && settings.currencyLabel.trim()
      ? settings.currencyLabel.trim()
      : "NGN";

  const links =
    Array.isArray(navigation) && navigation.length > 0
      ? navigation
      : [
          { label: "Shop", href: "/" },
          { label: "Collections", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const brandId = `${sectionId}-brand`;
  const taglineId = `${sectionId}-tagline`;
  const navHeadingId = `${sectionId}-nav-heading`;
  const contactHeadingId = `${sectionId}-contact-heading`;
  const copyrightId = `${sectionId}-copyright`;

  return (
    <footer
      className="w-full bg-[var(--brand-bg,#FAFAFA)] border-t border-[var(--brand-border,#E5E7EB)]"
      style={{
        ...(bgOverride ? { backgroundColor: bgOverride } : {}),
        color: effectiveText,
        ...(borderOverride ? { borderColor: borderOverride } : {}),
      }}
    >
      {/* Structured Editorial Footer Columns */}
      <div
        className={`mx-auto px-5 @md:px-10 ${readEditorialPaddingY(settings.paddingY, "py-12 @md:py-16")}`}
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div
          className={`grid grid-cols-1 ${showContact && (contactEmail || phone || address) ? "@md:grid-cols-3" : "@md:grid-cols-2"} gap-10 pb-10 border-b border-[var(--brand-border,#E5E7EB)]`}
          style={borderOverride ? { borderColor: borderOverride } : undefined}
        >
          <div className="space-y-3 min-w-0">
            {showLogo && effectiveLogo ? (
              <OS2EditableImage
                variant="logo"
                scope={scope}
                sectionId={sectionId}
                settingKey="logoUrl"
                label="Footer Logo"
                fallbackUrl={storeLogo}
                src={effectiveLogo}
                alt={storeName}
                imgClassName="h-8 w-auto max-w-[140px] object-contain"
              />
            ) : null}
            <OS2CanvasText
              id={brandId}
              canvas={canvas}
              as="p"
              label="Brand Name"
              defaultText={storeName}
              className="text-sm font-semibold uppercase tracking-[0.2em] block"
              style={{
                color: effectiveText,
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={true}
              minWidth={100}
              maxWidth={340}
            />
            <OS2CanvasText
              id={taglineId}
              canvas={canvas}
              as="p"
              label="Brand Tagline"
              defaultText={tagline}
              className="text-xs opacity-70 leading-relaxed max-w-xs break-words block"
              style={{ color: effectiveText }}
              resizable={true}
              minWidth={140}
              maxWidth={380}
            />
            <StorefrontSocialLinks
              settings={settings}
              storeData={storeData}
              isDesignMode={isDesignMode}
              className="flex flex-wrap items-center gap-1.5 pt-1"
            />
          </div>

          <div className="space-y-3">
            <OS2CanvasText
              id={navHeadingId}
              canvas={canvas}
              as="p"
              label="Navigation Heading"
              defaultText={navHeading}
              className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-65 block"
              style={{ color: effectiveText, fontWeight: "600" }}
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
            />
            <ul className="space-y-2">
              {links.map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link
                    href={resolveHref(item.href)}
                    onClick={(e) => {
                      if (isDesignMode) {
                        e.preventDefault();
                        onNavigateInEditor?.(item.href);
                      }
                    }}
                    className="text-xs uppercase tracking-[0.14em] hover:opacity-60 transition-opacity duration-150"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {showContact && (contactEmail || phone || address) ? (
            <div className="space-y-3 min-w-0">
              <OS2CanvasText
                id={contactHeadingId}
                canvas={canvas}
                as="p"
                label="Contact Heading"
                defaultText={contactHeading}
                className="text-[10px] font-semibold uppercase tracking-[0.18em] opacity-65 block"
                style={{ color: effectiveText, fontWeight: "600" }}
                defaults={{ fontWeight: "600" }}
                resizable={false}
                movable={false}
              />
              <div className="space-y-1.5 text-xs opacity-75 break-words">
                {contactEmail ? (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="block hover:opacity-100 transition-opacity"
                  >
                    {contactEmail}
                  </a>
                ) : null}
                {phone ? <p className="tabular-nums">{phone}</p> : null}
                {address ? <p className="break-words">{address}</p> : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="pt-6 flex flex-col @sm:flex-row items-center justify-between gap-3 text-[10px] font-medium uppercase tracking-[0.16em] opacity-70">
          <OS2CanvasText
            id={copyrightId}
            canvas={canvas}
            as="span"
            label="Copyright Line"
            defaultText={copyrightDefault}
            display="inline-block"
            resizable={false}
            movable={false}
            style={{ color: effectiveText }}
          />
          {showCurrency ? <span>{currencyLabel}</span> : null}
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[
            brandId,
            taglineId,
            navHeadingId,
            contactHeadingId,
            copyrightId,
          ]}
        />
      )}
    </footer>
  );
}
