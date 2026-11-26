"use client";

import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { PackageOpenIcon } from "@/src/components/icons";
import { UIProduct } from "../../shared/catalog";
import ProductCardUI from "../sections/ProductCardUI";
import {
  resolveContent,
  resolveTextStyles,
  resolveSpatialStyles,
  resolveVerticalDisplacement,
  MobileLayoutStyles,
} from "../../shared/layoutUtils";
import { useScaledTextStyle, useMediaQuery } from "../../shared/useScaledTextStyle";
import { BUILDER_CANVAS_WIDTH, DESIGN_WIDTH } from "../../shared/designConstants";
import {
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_PRODUCTS,
} from "../../shared/categoryDetailDefaults";

interface CategoryDetailUIProps {
  storeData: any;
  customLayout?: any;
  storeSlug?: string;
  categoryName?: string;
  categoryDescription?: string | null;
  categoryImage?: string | null;
  products?: UIProduct[];
}

export default function CategoryDetailUI({
  storeData,
  customLayout,
  storeSlug = storeData?.slug || "store",
  categoryName,
  categoryImage,
  products = [],
}: CategoryDetailUIProps) {
  const globalTemplate = (storeData?.configuration?.globalTemplate as any) || {};
  const primaryColor = globalTemplate.primaryColor || "#f97316";

  const accent = primaryColor;

  // Mirrors the CategoryDetailCanvas editable nodes ("category-detail-1-*").
  const sectionId = "category-detail-1";
  const layout = customLayout;
  // Stored builder content wins; otherwise both canvas and storefront fall
  // back to the SAME shared placeholder (DEFAULT_CATEGORY) so the two always
  // render identical default text — the storefront deliberately does NOT fall
  // back to the real per-category data here.
  const title = resolveContent(
    layout,
    `${sectionId}-title`,
    DEFAULT_CATEGORY.name,
  );
  const description = resolveContent(
    layout,
    `${sectionId}-description`,
    DEFAULT_CATEGORY.description,
  );
  const heroImage = categoryImage || DEFAULT_CATEGORY.image;
  const gridProducts: UIProduct[] =
    products.length > 0 ? products : DEFAULT_CATEGORY_PRODUCTS;

  // Dragged nodes persist positions as a translate *delta from the node's
  // natural flow slot*. On the live page the real category title is
  // variable-width while the canvas authors against a fixed-width mock title,
  // so the authored translateX alone cannot reproduce the drop spot — it
  // drifts, overflows, or mirrors depending on the flow. elementBounds records
  // the absolute drop spot (the ground truth of intent), so the description is
  // re-anchored to it: measure its natural (untranslated) flow slot on THIS
  // page and compute the translate that lands it on the authored absolute X,
  // scaled to the live hero content box. The vertical displacement (translateY)
  // applies as authored — the flow-slot Y (the title line) matches the canvas.
  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const descPosY = layout?.positions?.[`${sectionId}-description`]?.desktop?.y;
  // elementBounds is the absolute drop position recorded when the node was
  // dragged; only the primitive values go into the effect deps below (the
  // object identity changes every render and would re-run the effect).
  const descBoundsX = layout?.elementBounds?.[`${sectionId}-description`]
    ?.desktop?.x;
  const descBoundsY = layout?.elementBounds?.[`${sectionId}-description`]
    ?.desktop?.y;
  const [descOffset, setDescOffset] = useState<{ x: number; y: number } | null>(
    null,
  );
  const descOffsetRef = useRef({ x: 0, y: 0 });
  const heroContentRef = useRef<HTMLDivElement | null>(null);
  const descNodeRef = useRef<HTMLParagraphElement | null>(null);
  const titleNodeRef = useRef<HTMLHeadingElement | null>(null);

  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-title`,
    {
      fontFamily: "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-title`),
      ...resolveSpatialStyles(layout, `${sectionId}-title`),
    },
  );
  const { ref: descriptionRef, style: descriptionStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-description`,
    {
      fontFamily: "var(--font-body, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-description`),
      ...(isMobile
        ? {}
        : resolveVerticalDisplacement(layout, `${sectionId}-description`)),
    },
  );

  const mergedTitleRef = useCallback(
    (el: HTMLHeadingElement | null) => {
      titleRef(el);
      titleNodeRef.current = el;
    },
    [titleRef],
  );
  const mergedDescriptionRef = useCallback(
    (el: HTMLParagraphElement | null) => {
      descriptionRef(el);
      descNodeRef.current = el;
    },
    [descriptionRef],
  );

  useLayoutEffect(() => {
    // useMediaQuery's server snapshot is false, so the first client render may
    // briefly take the desktop path on mobile — apply() re-checks the live
    // query, and the render-time `!isMobile` gate keeps mobile geometry out,
    // so nothing leaks down.
    if (isMobile) return;
    if (descBoundsX == null || descBoundsY == null) return;
    const container = heroContentRef.current;
    const el = descNodeRef.current;
    if (!container || !el) return;

    const apply = () => {
      // Live check: callbacks survive the effect cleanup (fonts.ready.then),
      // so a closure-captured isMobile would be stale after a resize to mobile.
      if (window.matchMedia("(max-width: 767.98px)").matches) return;
      const cr = container.getBoundingClientRect();
      const cs = window.getComputedStyle(container);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const contentLeft = cr.left + padL;
      const contentWidth = cr.width - padL - padR;
      if (contentWidth <= 0) return;

      // elementBounds is measured against the 1920px design frame, whose
      // content column is the 1200px builder canvas centered in it. Map that
      // column onto the storefront's live hero content box.
      const designContentLeft = (DESIGN_WIDTH - BUILDER_CANVAS_WIDTH) / 2;
      const targetX =
        contentLeft +
        (descBoundsX - designContentLeft) *
          (contentWidth / BUILDER_CANVAS_WIDTH);
      // Measure the element's UNTRANSLATED flow slot: the rect already
      // includes the offset we last applied, so subtract it back out. This
      // keeps re-runs (fonts.ready, ResizeObserver) idempotent — otherwise a
      // re-measure reads the translated position and locks the offset to ~0.
      const er = el.getBoundingClientRect();
      const rawLeft = er.left - descOffsetRef.current.x;
      const y = descPosY ?? 0;
      const next = { x: targetX - rawLeft, y };
      descOffsetRef.current = next;
      setDescOffset(next);
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(container);
    if (titleNodeRef.current) ro.observe(titleNodeRef.current);
    window.addEventListener("resize", apply);
    document.fonts?.ready?.then(apply).catch(() => {});
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", apply);
    };
  }, [isMobile, descBoundsX, descBoundsY, descPosY]);

  return (
    <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem] @container">
      {/* Category header / banner */}
      <section className="relative w-full overflow-hidden">
        {heroImage && (
          <div className="absolute inset-0">
            <img
              src={heroImage}
              alt={categoryName}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}
        <div
          ref={heroContentRef}
          className="relative max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-14 @sm:py-20"
          style={{
            color: heroImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: heroImage ? undefined : "#f8fbfd",
          }}
        >
          <nav
            aria-label="Breadcrumb"
            className="text-xs mb-3 flex items-center gap-1"
            style={{
              color: heroImage
                ? "rgba(255,255,255,0.8)"
                : "var(--color-text-muted)",
            }}
          >
            <Link href="/" className="hover:opacity-80 transition-opacity">
              Home
            </Link>
            <span aria-hidden>›</span>
            <Link href="/categories" className="hover:opacity-80 transition-opacity">
              Categories
            </Link>
            <span aria-hidden>›</span>
            <span className="font-medium">{DEFAULT_CATEGORY.name}</span>
          </nav>
          <h1
            data-layout-node={`${sectionId}-title`}
            ref={mergedTitleRef}
            className="text-2xl @sm:text-4xl font-bold mb-2 block @md:inline-block align-top"
            style={titleStyle}
          >
            {title}
          </h1>
          {description && (
            <p
              data-layout-node={`${sectionId}-description`}
              ref={mergedDescriptionRef}
              className="max-w-xl text-sm @sm:text-base opacity-90 block @md:inline-block align-top"
              style={{
                ...descriptionStyle,
                ...(!isMobile && descOffset
                  ? {
                      transform: `translate(${descOffset.x}px, ${descOffset.y}px)`,
                    }
                  : {}),
              }}
            >
              {description}
            </p>
          )}
          <p className="mt-2 text-sm" style={{ opacity: 0.85 }}>
            {gridProducts.length} {gridProducts.length === 1 ? "item" : "items"}
          </p>
        </div>
      </section>

      {/* Product grid */}
      <section className="max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-8">
        {gridProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
            <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
            <p className="text-[#4b5563] text-sm font-medium">
              No items in this category yet.
            </p>
            <Link
              href="/"
              className="mt-4 text-sm font-semibold hover:opacity-80 transition-opacity"
              style={{ color: accent }}
            >
              Back to home
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 @sm:grid-cols-2 @md:grid-cols-3 @lg:grid-cols-5 gap-4 @sm:gap-6">
            {gridProducts.map((product) => (
              <ProductCardUI
                key={product.id}
                product={product}
                storeSlug={storeSlug}
                accentColor={accent}
              />
            ))}
          </div>
        )}
      </section>
      <MobileLayoutStyles
        layout={layout}
        ids={[`${sectionId}-title`, `${sectionId}-description`]}
      />
    </div>
  );
}
