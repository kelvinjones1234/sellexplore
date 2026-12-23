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
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

function readPaddingY(value: unknown, fallback = "py-7 @sm:py-12"): string {
  if (value === "compact") return "py-4 @sm:py-7";
  if (value === "spacious") return "py-10 @sm:py-16";
  return fallback;
}

export function ImageWithTextSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  colorSchemes,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const imageUrl =
    typeof settings.imageUrl === "string" ? settings.imageUrl.trim() : "";
  const imageRight = settings.imagePosition === "right";
  const imageAspectClass =
    settings.imageAspect === "square"
      ? "aspect-square"
      : settings.imageAspect === "portrait"
        ? "aspect-[4/5]"
        : "aspect-[4/3]";
  const showCta = settings.showCta !== false;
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
      : "/about";

  const eyebrowId = `${sectionId}-eyebrow`;
  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
    >
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-2 gap-6 @sm:gap-10 items-center border border-[var(--brand-border,#e5e7eb)] p-4 @sm:p-8"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1rem)",
          backgroundColor: scheme?.surface ?? "var(--brand-surface, #ffffff)",
          color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
        }}
      >
        <OS2EditableImage
          scope={scope}
          sectionId={sectionId}
          settingKey="imageUrl"
          label="Feature Image"
          defaultUrl="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80"
          src={imageUrl}
          alt={heading || "Feature media"}
          loading="lazy"
          decoding="async"
          className={`${imageAspectClass} w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] outline outline-1 outline-[var(--brand-border,#e5e7eb)] ${
            imageRight ? "@md:order-2" : ""
          }`}
          imgClassName="w-full h-full object-cover"
          style={{
            borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.8)",
          }}
        />

        <div className={`space-y-3 @sm:space-y-4 min-w-0 ${imageRight ? "@md:order-1" : ""}`}>
          {eyebrow ? (
            <OS2CanvasText
              id={eyebrowId}
              canvas={canvas}
              as="p"
              label="Eyebrow"
              defaultText={eyebrow}
              className="text-[11px] font-semibold uppercase tracking-[0.14em] break-words block"
              style={{ color: "var(--brand-secondary, #787574)", fontWeight: "600" }}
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
            className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] leading-[1.15] break-words block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={160}
            maxWidth={560}
          />
          {body ? (
            <OS2CanvasText
              id={bodyId}
              canvas={canvas}
              as="p"
              label="Body Copy"
              defaultText={body}
              className="text-sm @sm:text-base opacity-75 leading-relaxed break-words block"
              style={{ color: "var(--brand-text, #0f0e0d)" }}
              resizable={true}
              minWidth={160}
              maxWidth={560}
            />
          ) : null}
          {showCta && ctaLabel ? (
            <div className="pt-1">
              <OS2CanvasButton
                id={ctaId}
                canvas={canvas}
                label="Action Button"
                defaultText={ctaLabel}
                defaultHref={ctaHref}
                storeSlug={storeSlug}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                style={{
                  backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                  color: "var(--co-brand-fg, #ffffff)",
                  borderRadius: "var(--brand-radius, 0.75rem)",
                  fontWeight: "600",
                }}
                resizable={true}
                minWidth={120}
                maxWidth={340}
              />
            </div>
          ) : null}
        </div>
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
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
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
  const showCta = settings.showCta !== false;
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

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

  const headingId = `${sectionId}-heading`;
  const bodyId = `${sectionId}-body`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY, "py-8 @sm:py-14")}`}
      style={bgColor ? { backgroundColor: bgColor } : undefined}
    >
      <div
        className={`mx-auto max-w-3xl min-w-0 space-y-3 @sm:space-y-4 flex flex-col ${alignClass}`}
      >
        {heading ? (
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Heading"
            defaultText={heading}
            className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] break-words block w-full"
            style={{
              color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
              textAlign: alignment,
            }}
            defaults={{ fontWeight: "600" }}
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
            className="text-sm @sm:text-base opacity-75 leading-relaxed whitespace-pre-line break-words block w-full"
            style={{
              color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
              textAlign: alignment,
            }}
            resizable={true}
            minWidth={160}
            maxWidth={720}
          />
        ) : null}
        {showCta && ctaLabel ? (
          <div className="pt-2">
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="Action Button"
              defaultText={ctaLabel}
              defaultHref={ctaHref}
              storeSlug={storeSlug}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, #ffffff)",
                borderRadius: "var(--brand-radius, 0.75rem)",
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
          ids={[headingId, bodyId, ctaId]}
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
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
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
      className={`w-full px-3 @sm:px-6 ${readPaddingY(settings.paddingY)}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(scheme?.text ? { color: scheme.text } : {}),
      }}
    >
      <div className="mx-auto max-w-3xl space-y-5 min-w-0">
        <div className="space-y-1 min-w-0">
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Section Heading"
            defaultText={heading}
            className="text-lg @sm:text-2xl font-semibold tracking-[-0.03em] break-words block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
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
              className="text-xs @sm:text-sm opacity-65 break-words block"
              style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
              resizable={true}
              minWidth={140}
              maxWidth={640}
            />
          ) : null}
        </div>

        <div className="divide-y divide-[var(--brand-border,#e5e7eb)] border-y border-[var(--brand-border,#e5e7eb)]">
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
                <div className="w-full min-h-[44px] py-3 px-1 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <OS2CanvasText
                      id={`${sectionId}-${blockId}-question`}
                      canvas={canvas}
                      as="span"
                      label="Question"
                      defaultText={q}
                      display="inline-block"
                      resizable={false}
                      movable={false}
                      className="text-sm @sm:text-[15px] font-medium break-words"
                      style={{
                        color: "var(--brand-text, #0f0e0d)",
                        fontWeight: "500",
                      }}
                      defaults={{ fontWeight: "500" }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : blockId)}
                    aria-expanded={isOpen}
                    aria-label={isOpen ? `Collapse ${q}` : `Expand ${q}`}
                    className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <ChevronDownIcon
                      className={`w-4 h-4 opacity-60 transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>
                {isOpen && a ? (
                  <div className="pb-4 px-1">
                    <OS2CanvasText
                      id={`${sectionId}-${blockId}-answer`}
                      canvas={canvas}
                      as="p"
                      label="Answer"
                      defaultText={a}
                      className="text-xs @sm:text-sm opacity-75 leading-relaxed break-words block"
                      style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                      resizable={true}
                      minWidth={160}
                      maxWidth={680}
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

export function TrustStripSection({
  sectionId,
  settings,
  blocks,
  blockOrder,
  canvas,
  colorSchemes,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const heading =
    typeof settings.heading === "string" ? settings.heading.trim() : "";
  const colsClass =
    settings.columns === "2"
      ? "grid-cols-1 @sm:grid-cols-2"
      : settings.columns === "4"
        ? "grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-4"
        : "grid-cols-1 @sm:grid-cols-3";
  const activeBlocks = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  if (activeBlocks.length === 0) return null;

  const headingId = `${sectionId}-heading`;
  const mobileIds = [
    ...(heading ? [headingId] : []),
    ...activeBlocks.flatMap(({ id }) => [
      `${sectionId}-${id}-title`,
      `${sectionId}-${id}-desc`,
    ]),
  ];

  return (
    <section
      className={`w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 ${readPaddingY(settings.paddingY, "py-6 @sm:py-8")}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(scheme?.text ? { color: scheme.text } : {}),
      }}
    >
      <div
        className="mx-auto space-y-4"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {heading ? (
          <OS2CanvasText
            id={headingId}
            canvas={canvas}
            as="h2"
            label="Section Heading"
            defaultText={heading}
            className="text-lg @sm:text-xl font-semibold tracking-[-0.02em] block"
            style={{
              color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={true}
            minWidth={140}
            maxWidth={560}
          />
        ) : null}

        <div className={`grid ${colsClass} gap-4 @sm:gap-6`}>
          {activeBlocks.map(({ id, block }) => {
            const settingIcon =
              typeof block.settings.icon === "string" &&
              block.settings.icon &&
              block.settings.icon !== "none"
                ? block.settings.icon
                : "";
            const iconName = block.style?.iconName || settingIcon;

            return (
              <div
                key={id}
                className="p-3 @sm:p-4 border border-[var(--brand-border,#e5e7eb)] min-w-0 space-y-1"
                style={{
                  borderRadius: "var(--brand-radius, 0.75rem)",
                  backgroundColor:
                    scheme?.surface ?? "var(--brand-surface, #ffffff)",
                  color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
                }}
              >
                {iconName ? (
                  <div className="mb-2">
                    {block.style?.iconName ? (
                      <OS2CanvasIcon
                        id={`${sectionId}-${id}-icon`}
                        canvas={canvas}
                        label="Pillar Icon"
                        defaultIcon={iconName}
                        defaultSize={18}
                        defaultColor="var(--co-brand, var(--brand-primary, #bc5633))"
                        resizable={false}
                        movable={false}
                      />
                    ) : (
                      <RegistryIcon
                        name={iconName}
                        fallback="shield-check"
                        className="w-[18px] h-[18px]"
                        style={{
                          color:
                            "var(--co-brand, var(--brand-primary, #bc5633))",
                        }}
                      />
                    )}
                  </div>
                ) : null}
                <OS2CanvasText
                  id={`${sectionId}-${id}-title`}
                  canvas={canvas}
                  as="p"
                  label="Pillar Title"
                  defaultText={
                    typeof block.settings.title === "string"
                      ? block.settings.title
                      : "Value"
                  }
                  className="text-xs @sm:text-sm font-semibold break-words block"
                  style={{
                    color: scheme?.text ?? "var(--brand-text, #0f0e0d)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={360}
                />
                {typeof block.settings.caption === "string" &&
                block.settings.caption ? (
                  <OS2CanvasText
                    id={`${sectionId}-${id}-desc`}
                    canvas={canvas}
                    as="p"
                    label="Pillar Description"
                    defaultText={block.settings.caption}
                    className="text-xs opacity-65 break-words block"
                    style={{
                      color:
                        scheme?.text ?? "var(--brand-text-secondary, #6e6a68)",
                    }}
                    resizable={true}
                    minWidth={120}
                    maxWidth={360}
                  />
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
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];
  const bgColor =
    typeof settings.backgroundColor === "string" && settings.backgroundColor.trim()
      ? settings.backgroundColor.trim()
      : scheme?.background;
  const textColor =
    typeof settings.textColor === "string" && settings.textColor.trim()
      ? settings.textColor.trim()
      : scheme?.text;
  const borderColor =
    typeof settings.borderColor === "string" && settings.borderColor.trim()
      ? settings.borderColor.trim()
      : undefined;

  const storeName = storeData.store_name || "My Store";
  const showLogo = settings.showLogo === true;
  const customLogo =
    typeof settings.logoUrl === "string" ? settings.logoUrl.trim() : "";
  const storeLogo =
    typeof storeData.logo === "string" ? storeData.logo.trim() : "";
  const effectiveLogo = customLogo || storeLogo;

  const tagline =
    (typeof settings.tagline === "string" && settings.tagline.trim()) ||
    storeData.description ||
    "Curated products crafted for thoughtful living.";
  const navHeading =
    typeof settings.navHeading === "string" && settings.navHeading.trim()
      ? settings.navHeading.trim()
      : "Explore";
  const contactHeading =
    typeof settings.contactHeading === "string" &&
    settings.contactHeading.trim()
      ? settings.contactHeading.trim()
      : "Contact";
  const showContact = settings.showContact !== false;
  const emailValue =
    (typeof settings.emailOverride === "string" &&
      settings.emailOverride.trim()) ||
    storeData.contactEmail ||
    "";
  const phoneValue =
    (typeof settings.phoneOverride === "string" &&
      settings.phoneOverride.trim()) ||
    storeData.phone ||
    "";
  const addressValue =
    (typeof settings.addressOverride === "string" &&
      settings.addressOverride.trim()) ||
    (typeof storeData.address === "string" ? storeData.address : "");
  const copyrightDefault =
    typeof settings.copyrightText === "string" && settings.copyrightText.trim()
      ? settings.copyrightText.trim()
      : `© ${new Date().getFullYear()} ${storeName}. All rights reserved.`;
  const showPoweredBy = settings.showPoweredBy !== false;
  const poweredByText =
    typeof settings.poweredByText === "string" && settings.poweredByText.trim()
      ? settings.poweredByText.trim()
      : "Powered by Riff";

  const navItems =
    navigation.length > 0
      ? navigation
      : [
          { label: "Home", href: "/" },
          { label: "Categories", href: "/categories" },
          { label: "About", href: "/about" },
        ];

  const brandId = `${sectionId}-brand`;
  const taglineId = `${sectionId}-tagline`;
  const navHeadingId = `${sectionId}-nav-heading`;
  const contactHeadingId = `${sectionId}-contact-heading`;
  const copyrightId = `${sectionId}-copyright`;

  return (
    <footer
      className={`w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 ${readPaddingY(settings.paddingY, "py-10 @sm:py-12")}`}
      style={{
        ...(bgColor ? { backgroundColor: bgColor } : {}),
        ...(textColor ? { color: textColor } : {}),
        ...(borderColor ? { borderColor } : {}),
      }}
    >
      <div
        className={`mx-auto grid grid-cols-1 ${showContact ? "@md:grid-cols-3" : "@md:grid-cols-2"} gap-8`}
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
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
            className="text-base font-semibold tracking-[-0.02em] break-words block"
            style={{
              color: textColor ?? "var(--brand-text, #0f0e0d)",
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
            className="text-xs @sm:text-sm opacity-70 leading-relaxed max-w-xs break-words block"
            style={{
              color: textColor ?? "var(--brand-text-secondary, #6e6a68)",
            }}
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

        <div className="space-y-2 min-w-0">
          <OS2CanvasText
            id={navHeadingId}
            canvas={canvas}
            as="p"
            label="Navigation Heading"
            defaultText={navHeading}
            className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-55 block"
            style={{
              color: textColor ?? "var(--brand-text, #0f0e0d)",
              fontWeight: "600",
            }}
            defaults={{ fontWeight: "600" }}
            resizable={false}
            movable={false}
          />
          <ul className="space-y-1">
            {navItems.map((item, idx) => (
              <li key={`ftr-${item.label}-${item.href}-${idx}`}>
                <Link
                  href={resolveHref(item.href)}
                  onClick={(e) => {
                    if (isDesignMode) {
                      e.preventDefault();
                      onNavigateInEditor?.(item.href);
                    }
                  }}
                  className="inline-flex items-center min-h-[36px] text-xs @sm:text-sm opacity-75 hover:opacity-100 transition-opacity break-words"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {showContact ? (
          <div className="space-y-2 text-xs @sm:text-sm opacity-75 min-w-0">
            <OS2CanvasText
              id={contactHeadingId}
              canvas={canvas}
              as="p"
              label="Contact Heading"
              defaultText={contactHeading}
              className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-75 block"
              style={{
                color: textColor ?? "var(--brand-text, #0f0e0d)",
                fontWeight: "600",
              }}
              defaults={{ fontWeight: "600" }}
              resizable={false}
              movable={false}
            />
            {emailValue ? <p className="break-all">{emailValue}</p> : null}
            {phoneValue ? (
              <p className="break-words tabular-nums">{phoneValue}</p>
            ) : null}
            {addressValue ? (
              <p className="break-words">{addressValue}</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div
        className="mx-auto mt-8 pt-6 border-t border-[var(--brand-border,#e5e7eb)] flex flex-col @sm:flex-row items-start @sm:items-center justify-between gap-2 text-[11px] opacity-75 min-w-0"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          ...(borderColor ? { borderColor } : {}),
        }}
      >
        <OS2CanvasText
          id={copyrightId}
          canvas={canvas}
          as="span"
          label="Copyright Line"
          defaultText={copyrightDefault}
          display="inline-block"
          resizable={false}
          movable={false}
          className="break-words"
          style={{
            color: textColor ?? "var(--brand-text-muted, #787574)",
          }}
        />
        {showPoweredBy ? <span className="shrink-0">{poweredByText}</span> : null}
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
