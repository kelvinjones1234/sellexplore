"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { PackageOpenIcon } from "@/src/components/icons";
import { UIProduct } from "@/src/storefront-core/catalog";
import ProductCardUI from "../sections/product-card-ui";
import {
  gridColsClass,
  MobileLayoutStyles,
  resolveSpatialStyles,
  resolveTextStyles,
  resolveVerticalDisplacement,
} from "@/src/storefront-core/layout-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useMediaQuery,
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import { BUILDER_CANVAS_WIDTH, DESIGN_WIDTH } from "@/src/storefront-core/design-constants";
import {
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_PRODUCTS,
} from "@/src/templates/default-template/shared/category-detail-defaults";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";

interface CategoryDetailUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  storeData: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
  categoryDescription,
  categoryImage,
  products = [],
}: CategoryDetailUIProps) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const globalTemplate = (storeData?.configuration?.globalTemplate as any) || {};
  const primaryColor = globalTemplate.primaryColor || "#f97316";
  const accent = primaryColor;

  const sectionId = "category-detail-1";
  const resolveStoreHref = useStorefrontHref(storeSlug);
  const layout = customLayout;
  const secProps = layout?.sectionProps?.[sectionId] || {};

  const title = useResolvedContent(
    layout,
    `${sectionId}-title`,
    categoryName || DEFAULT_CATEGORY.name,
  );
  const description = useResolvedContent(
    layout,
    `${sectionId}-description`,
    categoryDescription || DEFAULT_CATEGORY.description,
  );

  const heroImage =
    categoryImage ||
    (Array.isArray(secProps.backgroundImages) && secProps.backgroundImages[0]) ||
    secProps.backgroundImage ||
    DEFAULT_CATEGORY.image;

  const gridProducts: UIProduct[] =
    products.length > 0 ? products : DEFAULT_CATEGORY_PRODUCTS;

  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const descPosY = layout?.positions?.[`${sectionId}-description`]?.desktop?.y;
  const descBoundsX =
    layout?.elementBounds?.[`${sectionId}-description`]?.desktop?.x;
  const descBoundsY =
    layout?.elementBounds?.[`${sectionId}-description`]?.desktop?.y;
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
    if (isMobile) return;
    if (descBoundsX == null || descBoundsY == null) return;
    const container = heroContentRef.current;
    const el = descNodeRef.current;
    if (!container || !el) return;

    const apply = () => {
      if (window.matchMedia("(max-width: 767.98px)").matches) return;
      const cr = container.getBoundingClientRect();
      const cs = window.getComputedStyle(container);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const contentLeft = cr.left + padL;
      const contentWidth = cr.width - padL - padR;
      if (contentWidth <= 0) return;

      const designContentLeft = (DESIGN_WIDTH - BUILDER_CANVAS_WIDTH) / 2;
      const targetX =
        contentLeft +
        (descBoundsX - designContentLeft) *
          (contentWidth / BUILDER_CANVAS_WIDTH);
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

  if (secProps.hidden) return null;

  const columns = Number(secProps.columns ?? 5);
  const showBreadcrumb = secProps.showBreadcrumb !== false;
  const showItemCount = secProps.showItemCount !== false;
  const activeOverlayStyle =
    (secProps.overlayStyle as string | undefined) || "classic-noir";
  const activeOverlayOpacity =
    typeof secProps.overlayOpacity === "number"
      ? secProps.overlayOpacity
      : undefined;

  return (
    <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem] @container">
      {/* Category header / banner */}
      <section className="relative w-full overflow-hidden">
        {heroImage && (
          <div className="absolute inset-0">
            <img
              src={heroImage}
              alt={categoryName || DEFAULT_CATEGORY.name}
              className="w-full h-full object-cover"
            />
            {renderOverlay(activeOverlayStyle, {
              accentGradient:
                "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
              opacity: activeOverlayOpacity,
            })}
          </div>
        )}
        <div
          ref={heroContentRef}
          className="relative z-20 max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-14 @sm:py-20"
          style={{
            color: heroImage ? "#ffffff" : "var(--color-text-primary)",
            backgroundColor: heroImage ? undefined : "#f8fbfd",
          }}
        >
          {showBreadcrumb && (
            <nav
              aria-label="Breadcrumb"
              className="text-xs mb-3 flex items-center gap-1"
              style={{
                color: heroImage
                  ? "rgba(255,255,255,0.8)"
                  : "var(--color-text-muted)",
              }}
            >
              <Link
                href={resolveStoreHref("/")}
                className="hover:opacity-80 transition-opacity"
              >
                Home
              </Link>
              <span aria-hidden>›</span>
              <Link
                href={resolveStoreHref("/categories")}
                className="hover:opacity-80 transition-opacity"
              >
                Categories
              </Link>
              <span aria-hidden>›</span>
              <span className="font-medium">
                {categoryName || DEFAULT_CATEGORY.name}
              </span>
            </nav>
          )}
          <DecoupledNode
            hidden={Boolean(layout?.isHidden?.[`${sectionId}-title`])}
            display="inline-block"
            wrapperClassName="mb-2 block @md:inline-block align-top"
            placeholder={
              <h1
                className="text-2xl @sm:text-4xl font-bold whitespace-nowrap"
                style={{
                  fontFamily: titleStyle.fontFamily,
                  fontWeight: titleStyle.fontWeight,
                  fontStyle: titleStyle.fontStyle,
                  textTransform: titleStyle.textTransform,
                  lineHeight: titleStyle.lineHeight,
                  letterSpacing: titleStyle.letterSpacing,
                  fontSize: titleStyle.fontSize,
                }}
              >
                {title || "\u00A0"}
              </h1>
            }
          >
            <h1
              data-layout-node={`${sectionId}-title`}
              ref={mergedTitleRef}
              className="text-2xl @sm:text-4xl font-bold"
              style={{
                ...titleStyle,
                position: "absolute",
                top: 0,
                left: 0,
                width: titleStyle.width ?? "100%",
                minHeight: titleStyle.height,
                margin: 0,
              }}
            >
              {title}
            </h1>
          </DecoupledNode>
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
          {showItemCount && (
            <p className="mt-2 text-sm tabular-nums" style={{ opacity: 0.85 }}>
              {gridProducts.length} {gridProducts.length === 1 ? "item" : "items"}
            </p>
          )}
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
              href={resolveStoreHref("/")}
              className="mt-4 text-sm font-semibold hover:opacity-80 transition-opacity"
              style={{ color: accent }}
            >
              Back to home
            </Link>
          </div>
        ) : (
          <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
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
