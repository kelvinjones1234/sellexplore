"use client";

import React from "react";
import Link from "next/link";
import { PlusIcon } from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import {
  resolveCollectionSource,
  resolveDynamicString,
  resolveStoreCategories,
} from "@/src/storefront-core/dynamic-sources";
import {
  extractOverlayProps,
  renderOverlay,
} from "@/src/storefront-core/overlay-presets";
import type { UIProduct } from "@/src/storefront-core/catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { MobileLayoutStyles } from "@/src/storefront-core/layout-utils";
import {
  canvasToLayoutShape,
  OS2CanvasButton,
  OS2CanvasText,
} from "@/src/storefront-core/os2/canvas-primitives";
import {
  OS2ImageEditBadge,
  useOS2ImageEditTrigger,
} from "@/src/storefront-core/os2/editable-image";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import type { OS2SectionRenderProps } from "@/src/templates/os2.types";

function ProductCard({
  product,
  storeSlug,
}: {
  product: UIProduct;
  storeSlug: string;
}) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { isDesignMode, onNavigateInEditor } = useOS2Editor();
  const checkout = useOptionalStorefrontCheckout();
  const effectivePrice = product.discount_price ?? product.price;
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;
  const options = Array.isArray(product.options) ? product.options : [];
  const hasOptions = options.length > 0;
  const isSoldOut = !product.available || product.quantity <= 0;

  const checkoutProduct: CheckoutProductInput = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    price: product.price,
    discount_price: product.discount_price,
    quantity: product.quantity,
    image: product.image,
    options,
  };

  const inBagQty = (checkout?.items ?? [])
    .filter((item) => item.productId === product.id)
    .reduce((sum, item) => sum + item.quantity, 0);

  const handleQuickAction = () => {
    if (isDesignMode || !checkout || isSoldOut) return;
    if (hasOptions) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
    }
  };

  return (
    <article
      className="group flex flex-col p-1.5 @sm:p-2 bg-[var(--brand-surface,#ffffff)] border border-[var(--brand-border,#e5e7eb)] text-[var(--brand-text,#0f0e0d)] shadow-sm hover:shadow-md transition-shadow duration-150 min-w-0"
      style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
    >
      <Link
        href={resolveHref(`/p/${product.slug || product.id}`)}
        onClick={(e) => {
          if (isDesignMode) {
            e.preventDefault();
            onNavigateInEditor?.("/product/[id]");
          }
        }}
        className="block min-w-0"
      >
        <div
          className="aspect-[4/5] w-full bg-[var(--brand-surface-subtle,#f2f4f5)] overflow-hidden outline outline-1 outline-[var(--brand-border,#e5e7eb)] relative"
          style={{
            borderRadius: "calc(var(--brand-radius, 0.75rem) * 0.75)",
          }}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : null}
          {isSoldOut ? (
            <span className="absolute top-2 left-2 inline-flex items-center px-2 py-0.5 rounded-full bg-[#0F0E0D] text-white text-[10px] font-semibold tracking-wide">
              Sold out
            </span>
          ) : null}
        </div>
        <div className="px-1.5 pt-2.5 text-[var(--brand-text,#0f0e0d)] min-w-0">
          <p className="text-xs @sm:text-sm font-medium tracking-[-0.014em] line-clamp-1 break-words">
            {product.name}
          </p>
        </div>
      </Link>

      <div className="px-1.5 pt-1.5 pb-1 mt-auto flex flex-col @sm:flex-row @sm:items-center @sm:justify-between gap-2 min-w-0 text-[var(--brand-text,#0f0e0d)]">
        <div className="flex flex-col min-w-0 tabular-nums">
          <span
            className="text-xs @sm:text-sm font-semibold truncate"
            style={{ color: "var(--co-brand, var(--brand-primary, #bc5633))" }}
          >
            {formatNaira(effectivePrice)}
          </span>
          {hasDiscount ? (
            <span className="text-[11px] text-[var(--brand-text-muted,#787574)] line-through truncate">
              {formatNaira(product.price)}
            </span>
          ) : null}
        </div>

        {isSoldOut ? (
          <span className="inline-flex items-center justify-center min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 text-[11px] font-medium bg-[var(--brand-surface-subtle,#f2f4f5)] text-[var(--brand-text-muted,#787574)] border border-[var(--brand-border,#ebebeb)] rounded-full shrink-0">
            Sold out
          </span>
        ) : (
          <button
            type="button"
            onClick={handleQuickAction}
            aria-label={hasOptions ? `Select options for ${product.name}` : `Add ${product.name} to bag`}
            className="min-h-[44px] @sm:min-h-[36px] w-full @sm:w-auto px-2.5 inline-flex items-center justify-center gap-1 text-[11px] font-semibold tabular-nums shrink-0 active:scale-[0.96] transition-[background-color,opacity,transform] duration-150 hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: "var(--co-brand, var(--brand-primary, #bc5633))",
              color: "var(--co-brand-fg, var(--brand-on-primary, #ffffff))",
              borderRadius: "var(--co-radius, var(--brand-radius, 0.75rem))",
            }}
          >
            <PlusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              {hasOptions ? "Select" : inBagQty > 0 ? `Add (${inBagQty})` : "Add"}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}

export function HeroBannerSection({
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
  const { invScale, isActiveImageTarget, openImageEditor } =
    useOS2ImageEditTrigger({
      scope,
      sectionId,
      settingKey: "backgroundImage",
      label: "Hero Background",
      mode: "single",
    });
  const schemeKey =
    typeof settings.colorScheme === "string"
      ? settings.colorScheme
      : "scheme-1";
  const scheme = schemeKey === "scheme-1" ? undefined : colorSchemes?.[schemeKey];

  const bgImage =
    typeof settings.backgroundImage === "string"
      ? settings.backgroundImage.trim()
      : "";
  const heroOverlay = extractOverlayProps(settings, {
    defaultStyle: "solid",
    defaultOpacity: 35,
    defaultColor: "#000000",
  });
  const alignment = settings.alignment === "center" ? "center" : "left";
  const height =
    settings.height === "compact"
      ? "py-10 @sm:py-14"
      : settings.height === "tall"
        ? "py-16 @sm:py-28"
        : "py-12 @sm:py-20";

  const ctx = {
    storeName: storeData.store_name,
    storeDescription: storeData.description,
    product: routeEntity.kind === "product" ? routeEntity.product : null,
    categoryName:
      routeEntity.kind === "category" ? routeEntity.category.name : null,
  };

  const mobileIds: string[] = [];
  for (const blockId of blockOrder) {
    const block = blocks[blockId];
    if (!block || block.disabled) continue;
    if (block.type === "eyebrow" || block.type === "heading" || block.type === "text") {
      mobileIds.push(`${sectionId}-${blockId}-text`);
    } else if (block.type === "buttons") {
      mobileIds.push(`${sectionId}-${blockId}-primary`, `${sectionId}-${blockId}-secondary`);
    }
  }

  return (
    <section
      className="w-full px-3 @sm:px-6 pt-5 @sm:pt-7 pb-3 @sm:pb-4"
      style={{ fontFamily: "var(--font-body, inherit)" }}
    >
      <div
        data-os2-image-trigger={isDesignMode ? "true" : undefined}
        onClick={isDesignMode ? (e) => openImageEditor(e, true) : undefined}
        className={`group/os2img relative mx-auto overflow-hidden border border-[var(--brand-border,#e5e7eb)] px-4 @sm:px-12 ${height} ${
          isDesignMode ? "cursor-pointer" : ""
        } ${isActiveImageTarget ? "ring-2 ring-[#BC5633] ring-inset" : ""}`}
        style={{
          maxWidth: "var(--os2-container-max, 1200px)",
          borderRadius: "var(--brand-radius, 1rem)",
          backgroundColor: bgImage
            ? "#0F0E0D"
            : (scheme?.surface ?? "var(--brand-surface-subtle, #f2f4f5)"),
          color: bgImage
            ? "#FFFFFF"
            : (scheme?.text ?? "var(--brand-text, #0f0e0d)"),
        }}
      >
        {isDesignMode && (
          <OS2ImageEditBadge
            position="top-right"
            hasImage={Boolean(bgImage)}
            label={bgImage ? "Edit image" : "Add background"}
            isActive={isActiveImageTarget}
            invScale={invScale}
            onClick={(e) => openImageEditor(e, false)}
          />
        )}
        {bgImage ? (
          <>
            <img
              src={bgImage}
              alt=""
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover"
            />
            {renderOverlay(heroOverlay, {
              brandColor: "var(--brand-primary, #bc5633)",
            })}
          </>
        ) : null}

        <div
          className={`relative z-20 flex flex-col gap-3 @sm:gap-4 w-full min-w-0 break-words ${
            alignment === "center"
              ? "items-center text-center mx-auto max-w-2xl"
              : "items-start text-left max-w-2xl"
          }`}
        >
          {blockOrder.map((blockId) => {
            const block = blocks[blockId];
            if (!block || block.disabled) return null;

            if (block.type === "eyebrow") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Eyebrow Label"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-[11px] @sm:text-xs font-semibold uppercase tracking-[0.14em] break-words block"
                  style={{
                    color: bgImage
                      ? "#e5e7eb"
                      : "var(--brand-secondary, #787574)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={100}
                  maxWidth={480}
                />
              );
            }

            if (block.type === "heading") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="h1"
                  label="Heading"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-3xl @sm:text-5xl font-semibold tracking-[-0.04em] leading-[1.08] break-words block"
                  style={{
                    color: bgImage ? "#FFFFFF" : (scheme?.text ?? "var(--brand-text, #0f0e0d)"),
                    fontFamily: "var(--font-heading, inherit)",
                    fontWeight: "600",
                  }}
                  defaults={{ fontWeight: "600" }}
                  resizable={true}
                  minWidth={180}
                  maxWidth={760}
                />
              );
            }

            if (block.type === "text") {
              const rawText = typeof block.settings.text === "string" ? block.settings.text : "";
              return (
                <OS2CanvasText
                  key={blockId}
                  id={`${sectionId}-${blockId}-text`}
                  canvas={canvas}
                  as="p"
                  label="Body Text"
                  defaultText={resolveDynamicString(rawText, ctx)}
                  className="text-sm @sm:text-base opacity-80 leading-relaxed max-w-xl break-words block"
                  style={{
                    color: bgImage ? "#FFFFFF" : (scheme?.text ?? "var(--brand-text, #0f0e0d)"),
                  }}
                  resizable={true}
                  minWidth={160}
                  maxWidth={680}
                />
              );
            }

            if (block.type === "buttons") {
              const rawPLabel =
                typeof block.settings.primaryLabel === "string"
                  ? block.settings.primaryLabel
                  : "";
              const pLabel = resolveDynamicString(rawPLabel, ctx);
              const pHref =
                typeof block.settings.primaryHref === "string"
                  ? block.settings.primaryHref
                  : "/categories";
              const rawSLabel =
                typeof block.settings.secondaryLabel === "string"
                  ? block.settings.secondaryLabel
                  : "";
              const sLabel = resolveDynamicString(rawSLabel, ctx);
              const sHref =
                typeof block.settings.secondaryHref === "string"
                  ? block.settings.secondaryHref
                  : "/about";

              return (
                <div
                  key={blockId}
                  className={`pt-2 flex flex-wrap items-center gap-2.5 w-full ${
                    alignment === "center" ? "justify-center" : ""
                  }`}
                >
                  {pLabel ? (
                    <OS2CanvasButton
                      id={`${sectionId}-${blockId}-primary`}
                      canvas={canvas}
                      label="Primary Button"
                      defaultText={pLabel}
                      defaultHref={pHref}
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
                      maxWidth={360}
                    />
                  ) : null}
                  {sLabel ? (
                    <OS2CanvasButton
                      id={`${sectionId}-${blockId}-secondary`}
                      canvas={canvas}
                      label="Secondary Button"
                      defaultText={sLabel}
                      defaultHref={sHref}
                      storeSlug={storeSlug}
                      className={`inline-flex items-center justify-center gap-2 min-h-[44px] w-full @sm:w-auto px-5 text-sm font-medium border active:scale-[0.96] transition-[background-color,transform] duration-150 ${
                        bgImage
                          ? "border-white text-white hover:bg-[#262422]"
                          : "border-[var(--brand-border-strong,#d1d5db)] hover:bg-[var(--brand-surface-hover,#f2f4f5)]"
                      }`}
                      style={{
                        borderRadius: "var(--brand-radius, 0.75rem)",
                        borderWidth: "1px",
                        borderStyle: "solid",
                        borderColor: bgImage ? "#FFFFFF" : "var(--brand-border-strong, #d1d5db)",
                        color: bgImage ? "#FFFFFF" : (scheme?.text ?? "var(--brand-text, #0f0e0d)"),
                      }}
                      resizable={true}
                      minWidth={120}
                      maxWidth={360}
                    />
                  ) : null}
                </div>
              );
            }

            return null;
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

export function FeaturedCollectionSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Featured Collection";
  const subtitle =
    typeof settings.subtitle === "string" ? settings.subtitle : "";
  const source =
    typeof settings.collectionSource === "string"
      ? settings.collectionSource
      : "all";
  const limit = typeof settings.limit === "number" ? settings.limit : 8;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "3"
        ? "grid-cols-2 @md:grid-cols-3"
        : "grid-cols-2 @md:grid-cols-4";
  const showViewAll = settings.showViewAll !== false;
  const viewAllHref =
    typeof settings.viewAllHref === "string" && settings.viewAllHref
      ? settings.viewAllHref
      : "/categories";

  const products = resolveCollectionSource(source, catalog, {
    limit,
    usePreviewFallback: isPreview || isDesignMode,
  });

  const headingId = `${sectionId}-heading`;
  const subtitleId = `${sectionId}-subtitle`;
  const ctaId = `${sectionId}-cta`;

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-4 @sm:space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
        <div className="flex items-end justify-between gap-4 min-w-0">
          <div className="min-w-0 flex-1 space-y-0.5">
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
              maxWidth={560}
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
                maxWidth={560}
              />
            ) : null}
          </div>
          {showViewAll ? (
            <OS2CanvasButton
              id={ctaId}
              canvas={canvas}
              label="View All Link"
              defaultText="View all"
              defaultHref={viewAllHref}
              storeSlug={storeSlug}
              className="text-xs @sm:text-sm font-medium shrink-0 underline underline-offset-4 opacity-80 hover:opacity-100 inline-flex items-center"
              style={{ color: "var(--brand-text, #0f0e0d)" }}
              resizable={false}
              movable={false}
            />
          ) : null}
        </div>

        {products.length === 0 ? (
          <div
            className="py-10 px-4 text-center border border-dashed border-[var(--brand-border-strong,#d1d5db)] bg-[var(--brand-surface-subtle,#f2f4f5)] space-y-1"
            style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
          >
            <p className="text-sm font-semibold text-[var(--brand-text,#0f0e0d)]">
              {source === "all"
                ? "New arrivals coming soon"
                : "No items in this collection yet"}
            </p>
            <p className="text-xs text-[var(--brand-text-secondary,#6e6a68)] max-w-sm mx-auto">
              {source === "all"
                ? "Check back shortly — this store is currently stocking its catalog."
                : "Browse all categories or check back soon for new additions."}
            </p>
          </div>
        ) : (
          <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                storeSlug={storeSlug}
              />
            ))}
          </div>
        )}
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId, subtitleId, ctaId]}
        />
      )}
    </section>
  );
}

export function CategoryGridSection({
  sectionId,
  settings,
  canvas,
  catalog,
  storeSlug,
  isPreview,
  isDesignMode,
}: OS2SectionRenderProps) {
  const resolveHref = useStorefrontHref(storeSlug);
  const { onNavigateInEditor } = useOS2Editor();
  const heading =
    typeof settings.heading === "string" && settings.heading
      ? settings.heading
      : "Shop by Category";
  const limit = typeof settings.limit === "number" ? settings.limit : 6;
  const cols =
    settings.columns === "2"
      ? "grid-cols-2"
      : settings.columns === "4"
        ? "grid-cols-2 @md:grid-cols-4"
        : "grid-cols-2 @md:grid-cols-3";

  const categories = resolveStoreCategories(
    catalog,
    isPreview || isDesignMode,
  ).slice(0, limit);

  const cardOverlay = extractOverlayProps(settings, {
    defaultStyle: "gradient",
    defaultOpacity: 65,
    defaultDirection: "to-t",
    defaultColor: "#000000",
    defaultHoverEffect: "lighten",
  });

  if (categories.length === 0) return null;

  const headingId = `${sectionId}-heading`;

  return (
    <section className="w-full px-3 @sm:px-6 py-7 @sm:py-12">
      <div
        className="mx-auto space-y-4 @sm:space-y-6"
        style={{ maxWidth: "var(--os2-container-max, 1200px)" }}
      >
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
          maxWidth={560}
        />
        <div className={`grid ${cols} gap-2.5 @sm:gap-4`}>
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={resolveHref(`/categories/${cat.slug}`)}
              onClick={(e) => {
                if (isDesignMode) {
                  e.preventDefault();
                  onNavigateInEditor?.("/categories/[slug]");
                }
              }}
              className="group relative aspect-[16/10] overflow-hidden border border-[var(--brand-border,#e5e7eb)] bg-[var(--brand-surface-subtle,#f2f4f5)] active:scale-[0.98] transition-transform duration-150 min-w-0"
              style={{ borderRadius: "var(--brand-radius, 0.75rem)" }}
            >
              {cat.image ? (
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : null}
              {renderOverlay(cardOverlay, {
                brandColor: "var(--brand-primary, #bc5633)",
              })}
              <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 min-w-0 text-white">
                <span className="text-sm font-semibold tracking-[-0.01em] truncate">
                  {cat.name}
                </span>
                <span className="text-xs opacity-80 shrink-0">→</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      {!isDesignMode && (
        <MobileLayoutStyles
          layout={canvasToLayoutShape(canvas)}
          ids={[headingId]}
        />
      )}
    </section>
  );
}
