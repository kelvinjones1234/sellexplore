"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/src/components/icons";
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
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

export function ImageWithTextSection({
  sectionId,
  scope,
  settings,
  canvas,
  storeData,
  storeSlug,
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const imageUrl =
    typeof settings.imageUrl === "string" ? settings.imageUrl.trim() : "";
  const imageRight = settings.imagePosition === "right";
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
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-2 gap-6 @sm:gap-10 items-center bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] p-4 @sm:p-8"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1rem)",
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
          className={`aspect-[4/3] w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] outline outline-1 outline-[var(--brand-border,#e5e7eb)] ${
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
          {ctaLabel ? (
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
  routeEntity,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const centered = settings.alignment !== "left";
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
    <section className="w-full px-3 @sm:px-6 py-8 @sm:py-14">
      <div
        className={`mx-auto max-w-3xl min-w-0 space-y-3 @sm:space-y-4 flex flex-col ${
          centered ? "items-center text-center" : "items-start text-left"
        }`}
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
              color: "var(--brand-text, #0f0e0d)",
              fontFamily: "var(--font-heading, inherit)",
              fontWeight: "600",
              textAlign: centered ? "center" : "left",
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
              color: "var(--brand-text, #0f0e0d)",
              textAlign: centered ? "center" : "left",
            }}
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
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const [openId, setOpenId] = useState<string | null>(blockOrder[0] ?? null);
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
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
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
  blocks,
  blockOrder,
  canvas,
}: OS2SectionRenderProps) {
  const { isDesignMode } = useOS2Editor();
  const activeBlocks = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  if (activeBlocks.length === 0) return null;

  const mobileIds = activeBlocks.flatMap(({ id }) => [
    `${sectionId}-${id}-title`,
    `${sectionId}-${id}-desc`,
  ]);

  return (
    <section className="w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-6 @sm:py-8">
      <div
        className="mx-auto grid grid-cols-1 @sm:grid-cols-3 gap-4 @sm:gap-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {activeBlocks.map(({ id, block }) => (
          <div
            key={id}
            className="p-3 @sm:p-4 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] min-w-0 space-y-1"
            style={{
              borderRadius: "var(--brand-radius, 0.75rem)",
            }}
          >
            {block.style?.iconName ? (
              <div className="mb-2">
                <OS2CanvasIcon
                  id={`${sectionId}-${id}-icon`}
                  canvas={canvas}
                  label="Pillar Icon"
                  defaultIcon={block.style.iconName}
                  defaultSize={18}
                  defaultColor="var(--co-brand, var(--brand-primary, #bc5633))"
                  resizable={false}
                  movable={false}
                />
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
                color: "var(--brand-text, #0f0e0d)",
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
                style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
                resizable={true}
                minWidth={120}
                maxWidth={360}
              />
            ) : null}
          </div>
        ))}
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
  settings,
  canvas,
  storeData,
  storeSlug,
  navigation,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const storeName = storeData.store_name || "My Store";
  const tagline =
    (typeof settings.tagline === "string" && settings.tagline.trim()) ||
    storeData.description ||
    "Curated products crafted for thoughtful living.";
  const showContact = settings.showContact !== false;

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

  return (
    <footer className="w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-10 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-3 gap-8"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="space-y-2 min-w-0">
          <OS2CanvasText
            id={brandId}
            canvas={canvas}
            as="p"
            label="Brand Name"
            defaultText={storeName}
            className="text-base font-semibold tracking-[-0.02em] break-words block"
            style={{
              color: "var(--brand-text, #0f0e0d)",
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
            style={{ color: "var(--brand-text-secondary, #6e6a68)" }}
            resizable={true}
            minWidth={140}
            maxWidth={380}
          />
        </div>

        <div className="space-y-2 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-55">
            Explore
          </p>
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
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] opacity-55">
              Contact
            </p>
            {storeData.contactEmail ? (
              <p className="break-all">{storeData.contactEmail}</p>
            ) : null}
            {storeData.phone ? (
              <p className="break-words tabular-nums">{storeData.phone}</p>
            ) : null}
            {typeof storeData.address === "string" && storeData.address ? (
              <p className="break-words">{storeData.address}</p>
            ) : null}
          </div>
        ) : (
          <div />
        )}
      </div>

      <div
        className="mx-auto mt-8 pt-6 border-t border-[var(--brand-border,#e5e7eb)] flex flex-col @sm:flex-row items-start @sm:items-center justify-between gap-2 text-[11px] text-[var(--brand-text-muted,#787574)] min-w-0"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <span className="break-words">
          © {new Date().getFullYear()} {storeName}. All rights reserved.
        </span>
        <span className="shrink-0">Powered by Riff</span>
      </div>

      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[brandId, taglineId]}
        />
      )}
    </footer>
  );
}
