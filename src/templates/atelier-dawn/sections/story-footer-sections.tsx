"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/src/components/icons";
import { RegistryIcon } from "@/src/builder/registry-icon";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { resolveDynamicString } from "@/src/storefront-core/dynamic-sources";
import {
  OS2EditableButton,
  OS2EditableText,
  resolveBlockStyleCss,
} from "@/src/storefront-core/os2/editable-primitives";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { BlockFrame } from "@/src/storefront-core/os2/section-frame";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

export function ImageWithTextSection({
  sectionId,
  scope,
  settings,
  storeData,
  routeEntity,
}: OS2SectionRenderProps) {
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

  const rawEyebrow = typeof settings.eyebrow === "string" ? settings.eyebrow : "";
  const rawHeading = typeof settings.heading === "string" ? settings.heading : "";
  const rawBody = typeof settings.body === "string" ? settings.body : "";
  const rawCtaLabel = typeof settings.ctaLabel === "string" ? settings.ctaLabel : "";

  const eyebrow = resolveDynamicString(rawEyebrow, ctx);
  const heading = resolveDynamicString(rawHeading, ctx);
  const body = resolveDynamicString(rawBody, ctx);
  const ctaLabel = resolveDynamicString(rawCtaLabel, ctx);
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/about";

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-2 gap-6 @sm:gap-10 items-center bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] p-4 @sm:p-8"
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1rem)",
        }}
      >
        <div
          className={`aspect-[4/3] w-full overflow-hidden bg-[var(--brand-surface-subtle,#f2f4f5)] outline outline-1 outline-[var(--brand-border,#e5e7eb)] ${
            imageRight ? "@md:order-2" : ""
          }`}
          style={{
            borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.8)",
          }}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={heading || "Feature media"}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : null}
        </div>

        <div className={`space-y-3 @sm:space-y-4 min-w-0 ${imageRight ? "@md:order-1" : ""}`}>
          {eyebrow ? (
            <OS2EditableText
              value={eyebrow}
              rawValue={rawEyebrow}
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="eyebrow"
              className="text-[11px] font-semibold uppercase tracking-[0.14em] break-words"
              style={{ color: "var(--brand-secondary, #787574)" }}
            />
          ) : null}
          <OS2EditableText
            value={heading}
            rawValue={rawHeading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] leading-[1.15] break-words"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
          {body ? (
            <OS2EditableText
              value={body}
              rawValue={rawBody}
              as="p"
              scope={scope}
              sectionId={sectionId}
              settingKey="body"
              multiline
              className="text-sm @sm:text-base opacity-75 leading-relaxed break-words"
            />
          ) : null}
          {ctaLabel ? (
            <div className="pt-1">
              <OS2EditableButton
                label={ctaLabel}
                href={ctaHref}
                scope={scope}
                sectionId={sectionId}
                labelSettingKey="ctaLabel"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
                style={{
                  backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                  color: "var(--co-brand-fg, #ffffff)",
                  borderRadius: "var(--brand-radius, 0.75rem)",
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function RichTextSection({
  sectionId,
  scope,
  settings,
  storeData,
  routeEntity,
}: OS2SectionRenderProps) {
  const centered = settings.alignment !== "left";
  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const rawHeading = typeof settings.heading === "string" ? settings.heading : "";
  const rawBody = typeof settings.body === "string" ? settings.body : "";
  const rawCtaLabel = typeof settings.ctaLabel === "string" ? settings.ctaLabel : "";

  const heading = resolveDynamicString(rawHeading, ctx);
  const body = resolveDynamicString(rawBody, ctx);
  const ctaLabel = resolveDynamicString(rawCtaLabel, ctx);
  const ctaHref =
    typeof settings.ctaHref === "string" && settings.ctaHref
      ? settings.ctaHref
      : "/categories";

  return (
    <section className="w-full px-3 @sm:px-6 py-8 @sm:py-14">
      <div
        className={`mx-auto max-w-3xl min-w-0 space-y-3 @sm:space-y-4 ${
          centered ? "text-center mx-auto" : "text-left"
        }`}
      >
        {heading ? (
          <OS2EditableText
            value={heading}
            rawValue={rawHeading}
            as="h2"
            scope={scope}
            sectionId={sectionId}
            settingKey="heading"
            className="text-2xl @sm:text-3xl font-semibold tracking-[-0.03em] break-words"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          />
        ) : null}
        {body ? (
          <OS2EditableText
            value={body}
            rawValue={rawBody}
            as="p"
            scope={scope}
            sectionId={sectionId}
            settingKey="body"
            multiline
            className="text-sm @sm:text-base opacity-75 leading-relaxed whitespace-pre-line break-words"
          />
        ) : null}
        {ctaLabel ? (
          <div className="pt-2">
            <OS2EditableButton
              label={ctaLabel}
              href={ctaHref}
              scope={scope}
              sectionId={sectionId}
              labelSettingKey="ctaLabel"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-semibold active:scale-[0.96] transition-[opacity,transform] duration-150 hover:opacity-90"
              style={{
                backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                color: "var(--co-brand-fg, #ffffff)",
                borderRadius: "var(--brand-radius, 0.75rem)",
              }}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function FaqAccordionSection({
  sectionId,
  scope,
  settings,
  blocks,
  blockOrder,
}: OS2SectionRenderProps) {
  const [openId, setOpenId] = useState<string | null>(blockOrder[0] ?? null);
  const heading =
    typeof settings.heading === "string" ? settings.heading : "FAQ";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div className="mx-auto max-w-3xl space-y-5 min-w-0">
        <div className="space-y-1 min-w-0">
          <h2
            className="text-lg @sm:text-2xl font-semibold tracking-[-0.03em] break-words"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            {heading}
          </h2>
          {subtitle ? (
            <p className="text-xs @sm:text-sm opacity-65 break-words">{subtitle}</p>
          ) : null}
        </div>

        <div className="divide-y divide-[var(--brand-border,#e5e7eb)] border-y border-[var(--brand-border,#e5e7eb)]">
          {blockOrder.map((blockId, idx) => {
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
              <BlockFrame
                key={blockId}
                scope={scope}
                sectionId={sectionId}
                blockId={blockId}
                blockType={block.type}
                label={q}
                index={idx}
                totalCount={blockOrder.length}
                draggableBlock
                className="py-1"
                style={resolveBlockStyleCss(block.style)}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : blockId)}
                  aria-expanded={isOpen}
                  className="w-full min-h-[44px] py-3.5 px-1 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm @sm:text-[15px] font-medium min-w-0 break-words">
                    {q}
                  </span>
                  <ChevronDownIcon
                    className={`w-4 h-4 opacity-60 shrink-0 transition-transform duration-150 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && a ? (
                  <p className="pb-4 px-1 text-xs @sm:text-sm opacity-75 leading-relaxed break-words">
                    {a}
                  </p>
                ) : null}
              </BlockFrame>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function TrustStripSection({
  sectionId,
  scope,
  blocks,
  blockOrder,
}: OS2SectionRenderProps) {
  const activeBlocks = blockOrder
    .map((id) => ({ id, block: blocks[id] }))
    .filter((entry) => entry.block && !entry.block.disabled);

  if (activeBlocks.length === 0) return null;

  return (
    <section className="w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-6 @sm:py-8">
      <div
        className="mx-auto grid grid-cols-1 @sm:grid-cols-3 gap-4 @sm:gap-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        {activeBlocks.map(({ id, block }, idx) => (
          <BlockFrame
            key={id}
            scope={scope}
            sectionId={sectionId}
            blockId={id}
            blockType={block.type}
            label="Value Pillar"
            index={idx}
            totalCount={activeBlocks.length}
            draggableBlock
            className="p-3 @sm:p-4 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] min-w-0"
            style={{
              borderRadius: "var(--brand-radius, 0.75rem)",
              ...resolveBlockStyleCss(block.style),
            }}
          >
            {block.style?.iconName ? (
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center mb-2"
                style={{
                  backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
                  color: "var(--co-brand-fg, #ffffff)",
                }}
              >
                <RegistryIcon name={block.style.iconName} className="w-3.5 h-3.5" strokeWidth={1.8} />
              </div>
            ) : null}
            <OS2EditableText
              value={
                typeof block.settings.title === "string"
                  ? block.settings.title
                  : "Value"
              }
              rawValue={
                typeof block.settings.title === "string"
                  ? block.settings.title
                  : "Value"
              }
              as="p"
              scope={scope}
              sectionId={sectionId}
              blockId={id}
              settingKey="title"
              blockStyle={block.style}
              className="text-xs @sm:text-sm font-semibold break-words"
            />
            {typeof block.settings.caption === "string" &&
            block.settings.caption ? (
              <OS2EditableText
                value={block.settings.caption}
                rawValue={block.settings.caption}
                as="p"
                scope={scope}
                sectionId={sectionId}
                blockId={id}
                settingKey="caption"
                className="text-xs opacity-65 mt-0.5 break-words"
              />
            ) : null}
          </BlockFrame>
        ))}
      </div>
    </section>
  );
}

export function FooterColumnsSection({
  sectionId,
  scope,
  settings,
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

  return (
    <footer className="w-full border-t border-[var(--brand-border,#e5e7eb)] px-3 @sm:px-6 py-10 @sm:py-12">
      <div
        className="mx-auto grid grid-cols-1 @md:grid-cols-3 gap-8"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="space-y-2 min-w-0">
          <p
            className="text-base font-semibold tracking-[-0.02em] break-words"
            style={{ fontFamily: "var(--font-heading, inherit)" }}
          >
            {storeName}
          </p>
          <OS2EditableText
            value={tagline}
            rawValue={
              typeof settings.tagline === "string" && settings.tagline.trim()
                ? settings.tagline
                : tagline
            }
            as="p"
            scope={scope}
            sectionId={sectionId}
            settingKey="tagline"
            multiline
            className="text-xs @sm:text-sm opacity-70 leading-relaxed max-w-xs break-words"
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
    </footer>
  );
}
