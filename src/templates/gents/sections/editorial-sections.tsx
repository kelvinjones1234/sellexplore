"use client";

import React, { useState } from "react";
import Link from "next/link";
import { InstagramIcon } from "@/src/components/icons";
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
import type {
  OS2ColorScheme,
  OS2SectionRenderProps,
} from "@/src/templates/os2.types";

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
  const imageRight = settings.imagePosition === "right";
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
        backgroundColor: scheme.background,
        color: scheme.text,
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
          className={`aspect-[4/5] w-full overflow-hidden relative group ${
            imageRight ? "@md:order-2" : "@md:order-1"
          }`}
          imgClassName="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          style={{ backgroundColor: scheme.surface }}
        />

        {/* Copy Half */}
        <div
          className={`px-6 py-10 @md:px-12 @lg:px-16 @md:py-16 space-y-5 @md:space-y-7 min-w-0 ${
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
              style={{ color: scheme.text, fontWeight: "600" }}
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
              color: scheme.text,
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
              style={{ color: scheme.text }}
              resizable={true}
              minWidth={160}
              maxWidth={560}
            />
          ) : null}

          {ctaLabel ? (
            <div className="pt-2">
              <span className="inline-flex items-center gap-3 group">
                <OS2CanvasIcon
                  id={markerId}
                  canvas={canvas}
                  label="Action Marker"
                  defaultIcon="square"
                  defaultSize={8}
                  defaultColor={scheme.text}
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
                  style={{ color: scheme.text, fontWeight: "600" }}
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
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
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

  return (
    <section
      className="w-full py-14 @md:py-20 bg-[var(--brand-surface,#FFFFFF)] border-b border-[var(--brand-border,#E5E7EB)]"
      style={{ color: "var(--brand-text, #171717)" }}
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
            style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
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
            className="text-xl @sm:text-2xl @md:text-4xl @lg:text-5xl font-medium leading-[1.22] uppercase tracking-tight break-words block"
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
      className="w-full py-14 @md:py-20 border-b"
      style={{
        backgroundColor: scheme.background,
        color: scheme.text,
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
              style={{ color: scheme.text, fontWeight: "600" }}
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
              <OS2CanvasText
                id={slashId}
                canvas={canvas}
                as="span"
                label="Slash Accent"
                defaultText="/"
                display="inline-block"
                className="text-2xl @md:text-4xl font-light opacity-50 leading-[1.05]"
                style={{
                  color: scheme.text,
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "300",
                }}
                defaults={{ fontWeight: "300" }}
                resizable={true}
                movable={true}
                minWidth={16}
                maxWidth={120}
              />
              <OS2CanvasText
                id={headingId}
                canvas={canvas}
                as="h3"
                label="Heading"
                defaultText={heading}
                display="inline-block"
                className="text-2xl @md:text-4xl font-medium uppercase leading-[1.05] tracking-tight break-words"
                style={{
                  color: scheme.text,
                  fontFamily: "var(--font-heading, inherit)",
                  fontWeight: "500",
                }}
                defaults={{ fontWeight: "500" }}
                resizable={true}
                minWidth={120}
                maxWidth={460}
              />
              {editionTag ? (
                <OS2CanvasText
                  id={editionId}
                  canvas={canvas}
                  as="span"
                  label="Edition Tag"
                  defaultText={editionTag}
                  display="inline-block"
                  className="text-[11px] font-normal opacity-60 leading-none ml-1.5 mt-1 tracking-normal whitespace-nowrap"
                  style={{ color: scheme.text }}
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
                style={{ color: scheme.text }}
                resizable={true}
                minWidth={160}
                maxWidth={500}
              />
            ) : null}

            {ctaLabel ? (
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
                    color: scheme.text,
                    borderColor: scheme.text,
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

          <div className="flex gap-3 @sm:gap-4 h-[240px] @sm:h-[340px] @md:h-[420px]">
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
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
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

  return (
    <section
      className="w-full pt-12 @md:pt-16 pb-4 bg-[var(--brand-surface,#FFFFFF)] overflow-hidden"
      style={{ color: "var(--brand-text, #171717)" }}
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
            defaultIcon="instagram"
            defaultSize={16}
            defaultColor="var(--brand-text, #171717)"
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
            style={{ color: "var(--brand-text, #171717)", fontWeight: "600" }}
            defaults={{ fontWeight: "600" }}
          />
        </div>

        <OS2CanvasButton
          id={linkId}
          canvas={canvas}
          label="Profile Link"
          defaultText={linkLabel}
          defaultHref={profileHref}
          storeSlug={storeSlug}
          className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)] hover:text-[var(--brand-text,#171717)] border-b border-transparent hover:border-current pb-0.5 transition-colors duration-200 inline-flex items-center"
          style={{ color: "var(--brand-text-muted, #787574)", fontWeight: "600" }}
          resizable={false}
          movable={false}
        />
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
                  <InstagramIcon className="w-7 h-7 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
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

export function FooterColumnsSection({
  sectionId,
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const showNewsletter = settings.showNewsletter !== false;
  const newsletterHeading =
    typeof settings.newsletterHeading === "string" && settings.newsletterHeading
      ? settings.newsletterHeading
      : "Join the Journey";
  const newsletterBody =
    typeof settings.newsletterBody === "string"
      ? settings.newsletterBody
      : "";
  const newsletterButtonLabel =
    typeof settings.newsletterButtonLabel === "string" &&
    settings.newsletterButtonLabel
      ? settings.newsletterButtonLabel
      : "Subscribe";

  const storeName =
    typeof storeData.store_name === "string" && storeData.store_name.trim()
      ? storeData.store_name.trim()
      : "Store";
  const tagline =
    typeof settings.tagline === "string" && settings.tagline.trim()
      ? settings.tagline.trim()
      : typeof storeData.description === "string" && storeData.description.trim()
        ? storeData.description.trim()
        : "Curated essentials built for timeless utility and calm confidence.";
  const showContact = settings.showContact !== false;
  const contactEmail =
    typeof storeData.contactEmail === "string" ? storeData.contactEmail : "";
  const phone = typeof storeData.phone === "string" ? storeData.phone : "";

  const links =
    Array.isArray(navigation) && navigation.length > 0
      ? navigation
      : [
          { label: "Shop", href: "/" },
          { label: "Collections", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const handleSubscribe = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  const nlHeadingId = `${sectionId}-newsletter-heading`;
  const nlBodyId = `${sectionId}-newsletter-body`;
  const brandId = `${sectionId}-brand`;
  const taglineId = `${sectionId}-tagline`;

  return (
    <footer
      className="w-full bg-[var(--brand-bg,#FAFAFA)] border-t border-[var(--brand-border,#E5E7EB)]"
      style={{ color: "var(--brand-text, #171717)" }}
    >
      {showNewsletter ? (
        <div className="py-16 @md:py-24 px-5 @md:px-10 border-b border-[var(--brand-border,#E5E7EB)]">
          <div className="mx-auto max-w-2xl text-center space-y-6 flex flex-col items-center">
            <OS2CanvasText
              id={nlHeadingId}
              canvas={canvas}
              as="h2"
              label="Newsletter Heading"
              defaultText={newsletterHeading}
              className="text-3xl @md:text-5xl font-medium tracking-tight uppercase block w-full text-center"
              style={{
                color: "var(--brand-text, #171717)",
                fontFamily: "var(--font-heading, inherit)",
                fontWeight: "500",
                textAlign: "center",
              }}
              defaults={{ fontWeight: "500" }}
              resizable={true}
              minWidth={180}
              maxWidth={680}
            />
            {newsletterBody ? (
              <OS2CanvasText
                id={nlBodyId}
                canvas={canvas}
                as="p"
                label="Newsletter Description"
                defaultText={newsletterBody}
                className="text-sm text-[var(--brand-text-muted,#787574)] leading-relaxed max-w-md mx-auto block text-center"
                style={{
                  color: "var(--brand-text-muted, #787574)",
                  textAlign: "center",
                }}
                resizable={true}
                minWidth={180}
                maxWidth={560}
              />
            ) : null}

            {subscribed ? (
              <p className="py-4 px-6 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--brand-text,#171717)] border border-[var(--brand-border-strong,#D1D1D1)] bg-[var(--brand-surface,#FFFFFF)] max-w-md mx-auto">
                Thank you for subscribing to {storeName}.
              </p>
            ) : (
              <form
                onSubmit={handleSubscribe}
                className="flex flex-col @sm:flex-row gap-3 max-w-md mx-auto w-full pt-2"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="YOUR EMAIL ADDRESS"
                  aria-label="Email address"
                  className="flex-1 min-h-[48px] px-5 bg-[var(--brand-surface,#FFFFFF)] border border-[var(--brand-border-strong,#CCCCCC)] text-[11px] font-semibold tracking-[0.14em] uppercase focus:outline-none focus:border-[var(--brand-text,#171717)] transition-colors placeholder:text-[var(--brand-text-muted,#9CA3AF)]"
                />
                <button
                  type="submit"
                  className="min-h-[48px] px-8 border border-[var(--brand-text,#171717)] text-[10px] font-semibold uppercase tracking-[0.18em] hover:opacity-85 active:scale-[0.96] transition-[opacity,transform] duration-200 whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: "var(--brand-text, #171717)",
                    color: "var(--brand-bg, #FFFFFF)",
                  }}
                >
                  {newsletterButtonLabel}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}

      {/* Structured Editorial Footer Columns */}
      <div
        className="mx-auto px-5 @md:px-10 py-12 @md:py-16"
        style={{ maxWidth: "var(--os2-container-max, 1280px)" }}
      >
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-10 pb-10 border-b border-[var(--brand-border,#E5E7EB)]">
          <div className="space-y-3 min-w-0">
            <OS2CanvasText
              id={brandId}
              canvas={canvas}
              as="p"
              label="Brand Name"
              defaultText={storeName}
              className="text-sm font-semibold uppercase tracking-[0.2em] block"
              style={{
                color: "var(--brand-text, #171717)",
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
              className="text-xs text-[var(--brand-text-muted,#787574)] leading-relaxed max-w-xs break-words block"
              style={{ color: "var(--brand-text-muted, #787574)" }}
              resizable={true}
              minWidth={140}
              maxWidth={380}
            />
          </div>

          <div className="space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
              Explore
            </p>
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

          {showContact && (contactEmail || phone) ? (
            <div className="space-y-3 min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-text-muted,#787574)]">
                Concierge
              </p>
              <div className="space-y-1.5 text-xs text-[var(--brand-text-muted,#787574)] break-words">
                {contactEmail ? (
                  <a
                    href={`mailto:${contactEmail}`}
                    className="block hover:text-[var(--brand-text,#171717)] transition-colors"
                  >
                    {contactEmail}
                  </a>
                ) : null}
                {phone ? <p className="tabular-nums">{phone}</p> : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="pt-6 flex flex-col @sm:flex-row items-center justify-between gap-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--brand-text-muted,#787574)]">
          <span>
            &copy; {new Date().getFullYear()} {storeName}. All rights reserved.
          </span>
          <span>NGN</span>
        </div>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[nlHeadingId, nlBodyId, brandId, taglineId]}
        />
      )}
    </footer>
  );
}
