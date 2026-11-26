"use client";

import { useState } from "react";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
} from "@/src/components/icons";
import { useCart } from "@/src/context/cart-context";
import { getProductUrl } from "@/src/lib/site";
import { buildProductWhatsAppShareUrl } from "@/src/lib/whatsapp";
import { formatNaira, Product } from "@/src/storefront-core/product";
import {
  gridColsClass,
  LayoutShape,
  MobileLayoutStyles,
  paddingYClass,
  resolveSpatialStyles,
  resolveTextStyles,
} from "@/src/storefront-core/layout-utils";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import { renderButtonIcon } from "@/src/storefront-core/storefront-icon";
import {
  useMediaQuery,
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import ProductCardUI from "../sections/product-card-ui";
import OptionModal from "@/src/storefront-core/option-modal";

interface ProductDetailUIProps {
  storeData?: { slug?: string; store_name?: string };
  customLayout?: unknown;
  storeSlug?: string;
  productData?: Product;
  recommendedData?: Product[];
}

export default function ProductDetailUI({
  storeData = {},
  customLayout,
  storeSlug,
  productData: product,
  recommendedData: recommended = [],
}: ProductDetailUIProps) {
  const { cart, addToCart, updateQuantity } = useCart();

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [isOptionModalOpen, setIsOptionModalOpen] = useState(false);
  const [optionModalProduct, setOptionModalProduct] = useState<Product | null>(
    null,
  );

  const sectionId = "product-detail-1";
  const layout = (customLayout as LayoutShape) || {};
  const secProps = layout.sectionProps?.[sectionId] || {};

  const hasOptions = (product?.options?.length ?? 0) > 0;
  const defaultCtaLabel = hasOptions ? "Select Options" : "Add To Cart";
  const isMobile = useMediaQuery("(max-width: 767.98px)");
  const ctaIcon = renderButtonIcon(
    layout,
    `${sectionId}-cta`,
    "shopping-cart",
    "left",
    20,
    isMobile ? "mobile" : "desktop",
  );

  const descHeading = useResolvedContent(
    layout,
    `${sectionId}-desc-heading`,
    "Description",
  );
  const optionsHeading = useResolvedContent(
    layout,
    `${sectionId}-options-heading`,
    "Options",
  );
  const ctaLabel = useResolvedContent(
    layout,
    `${sectionId}-cta`,
    defaultCtaLabel,
  );
  const recommendedHeading = useResolvedContent(
    layout,
    `${sectionId}-recommended-heading`,
    "Recommended Items",
  );

  const { ref: descHeadingRef, style: descHeadingStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-desc-heading`,
    {
      fontFamily: "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-desc-heading`),
      ...resolveSpatialStyles(layout, `${sectionId}-desc-heading`),
    },
  );
  const { ref: optionsHeadingRef, style: optionsHeadingStyle } =
    useScaledTextStyle(layout, `${sectionId}-options-heading`, {
      fontFamily: "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-options-heading`),
      ...resolveSpatialStyles(layout, `${sectionId}-options-heading`),
    });

  const ctaBg = layout.buttonBackgrounds?.[`${sectionId}-cta`];
  const ctaBorderWidth = layout.buttonBorderWidths?.[`${sectionId}-cta`];
  const ctaBorderColor = layout.buttonBorderColors?.[`${sectionId}-cta`];
  const ctaRadius = layout.buttonRadii?.[`${sectionId}-cta`];

  const { ref: ctaRef, style: ctaStyle } = useScaledTextStyle(
    layout,
    `${sectionId}-cta`,
    {
      fontFamily: "var(--font-body, inherit)",
      ...(ctaBg ? { backgroundColor: ctaBg } : {}),
      ...(ctaBorderWidth
        ? {
            borderWidth: ctaBorderWidth,
            borderStyle: ctaBorderWidth !== "0px" ? "solid" : "none",
          }
        : {}),
      ...(ctaBorderColor ? { borderColor: ctaBorderColor } : {}),
      ...(ctaRadius ? { borderRadius: ctaRadius } : {}),
      ...resolveTextStyles(layout, `${sectionId}-cta`),
      ...resolveSpatialStyles(layout, `${sectionId}-cta`),
    },
  );
  const { ref: recommendedHeadingRef, style: recommendedHeadingStyle } =
    useScaledTextStyle(layout, `${sectionId}-recommended-heading`, {
      fontFamily: "var(--font-heading, inherit)",
      ...resolveTextStyles(layout, `${sectionId}-recommended-heading`),
      ...resolveSpatialStyles(layout, `${sectionId}-recommended-heading`),
    });

  if (!product || secProps.hidden) return null;

  const slug = storeSlug || storeData?.slug || "store";
  const images =
    product.images.length > 0
      ? product.images
      : [{ image: "/placeholder.png", is_thumbnail: true }];

  const price = product.price || 0;
  const discountPrice = product.discount_price ?? null;
  const effectivePrice = discountPrice ?? price;
  const discountPercent =
    price > 0 && discountPrice !== null && discountPrice < price
      ? Math.round(((price - discountPrice) / price) * 100)
      : null;

  const totalQuantity = cart
    .filter((item) => item.id === product.id)
    .reduce((total, item) => total + item.quantity, 0);

  const cartItem = hasOptions
    ? cart.find((item) => item.id === product.id)
    : cart.find(
        (item) => item.id === product.id && item.selectedOption === "default",
      );

  const nextImage = () => {
    setCurrentImageIndex((i) => (i === images.length - 1 ? 0 : i + 1));
  };
  const prevImage = () => {
    setCurrentImageIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  };

  const openOptionModal = (p: Product) => {
    setOptionModalProduct(p);
    setIsOptionModalOpen(true);
  };
  const closeOptionModal = () => {
    setOptionModalProduct(null);
    setIsOptionModalOpen(false);
  };

  const handleAddToCart = (p: Product) => {
    if (p.options.length > 0) {
      openOptionModal(p);
      return;
    }
    if (p.price <= 0) return;
    addToCart({
      id: p.id,
      name: p.name,
      price: p.price,
      discount_price: p.discount_price,
      selectedOption: "default",
      quantity: 1,
      image:
        p.images.find((img) => img.is_thumbnail)?.image ||
        p.images[0]?.image ||
        "/placeholder.png",
    });
  };

  const handleIncrement = () => {
    if (cartItem && !hasOptions) {
      updateQuantity(cartItem.cartItemId, cartItem.quantity + 1);
    } else if (hasOptions) {
      openOptionModal(product);
    } else {
      handleAddToCart(product);
    }
  };
  const handleDecrement = () => {
    if (cartItem && !hasOptions) {
      updateQuantity(cartItem.cartItemId, cartItem.quantity - 1);
    } else if (hasOptions) {
      openOptionModal(product);
    }
  };

  const optionModalPrice = (() => {
    if (!optionModalProduct) return effectivePrice;
    return (
      Number(optionModalProduct.discount_price ?? optionModalProduct.price) ||
      effectivePrice
    );
  })();

  const canonicalShareUrl = product.slug
    ? getProductUrl(slug, product.slug)
    : null;
  const whatsappShareHref = canonicalShareUrl
    ? buildProductWhatsAppShareUrl({
        productName: product.name,
        storeName: storeData?.store_name || slug,
        productUrl: canonicalShareUrl,
        priceFormatted: formatNaira(effectivePrice),
      })
    : null;

  const handleCopyShareLink = async () => {
    if (!canonicalShareUrl) return;
    try {
      await navigator.clipboard.writeText(canonicalShareUrl);
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2000);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  const mainImage = images[currentImageIndex]?.image || "/placeholder.png";

  const galleryLayout = (secProps.galleryLayout as string) || "split-50";
  const recommendedColumns = Number(secProps.recommendedColumns ?? 4);
  const paddingY = (secProps.paddingY as string | undefined) || "normal";
  const showStockBadge = secProps.showStockBadge !== false;
  const showCategoryBadge = secProps.showCategoryBadge !== false;
  const showDescription = secProps.showDescription !== false;
  const showRecommended = secProps.showRecommended !== false;
  const bgColor =
    (secProps.backgroundColor as string | undefined) ||
    "var(--color-bg-primary)";

  const leftColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[60%]" : "flex-1 @lg:w-1/2";
  const rightColClass =
    galleryLayout === "wide-60" ? "flex-1 @lg:w-[40%]" : "flex-1 @lg:w-1/2";

  return (
    <div
      className={`min-h-screen pt-[8rem] pb-16 @container ${paddingYClass(paddingY)}`}
      style={{
        backgroundColor: bgColor,
        fontFamily: "var(--font-body, inherit)",
      }}
    >
      {/* ────── MAIN PRODUCT ────── */}
      <div className="w-full px-4">
        <div className="max-w-[1200px] mx-auto w-full flex flex-col @lg:flex-row gap-8 @lg:gap-12">
          {/* LEFT – IMAGES */}
          <div
            className={`relative bg-[var(--color-bg-surface)] py-6 px-4 @lg:px-6 rounded-[var(--radius-storefront,16px)] ${leftColClass}`}
          >
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label="Previous image"
                  className="absolute left-6 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-primary)]/90 backdrop-blur-sm p-3 rounded-full shadow-lg transition-colors"
                >
                  <ChevronLeftIcon className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label="Next image"
                  className="absolute right-6 top-1/2 -translate-y-1/2 z-10 bg-[var(--color-bg-primary)]/90 backdrop-blur-sm p-3 rounded-full shadow-lg transition-colors"
                >
                  <ChevronRightIcon className="w-5 h-5 text-[var(--color-text-primary)]" />
                </button>
              </>
            )}

            <div className="rounded-[var(--radius-storefront,16px)] overflow-hidden shadow-sm bg-[#f1f5f9] border border-[var(--color-border-default)]">
              <img
                src={mainImage}
                alt={product.name}
                className="w-full h-[350px] @lg:h-[500px] object-cover"
              />
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 mt-4 justify-start overflow-x-auto">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 transition-[border-color,opacity] duration-150 shrink-0 ${
                      idx === currentImageIndex
                        ? "border-[var(--color-brand-primary)]"
                        : "border-[var(--color-border-default)] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.image}
                      alt={`Thumbnail ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT – DETAILS */}
          <div className={`py-2 @lg:py-6 space-y-6 ${rightColClass} flex flex-col`}>
            <div className="space-y-1 @lg:space-y-2 text-[var(--color-text-primary)]">
              <h1
                className="text-2xl @lg:text-3xl font-bold capitalize text-[var(--color-text-primary)] tracking-tight"
                style={{ fontFamily: "var(--font-heading, inherit)" }}
              >
                {product.name}
              </h1>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-2xl font-bold tabular-nums text-[var(--color-brand-primary)]">
                  {formatNaira(effectivePrice)}
                </span>
                {discountPrice !== null && (
                  <>
                    <span className="text-sm text-[var(--color-text-muted)] line-through tabular-nums">
                      {formatNaira(price)}
                    </span>
                    <span className="bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-[10px] font-bold px-2 py-1 rounded-md uppercase tracking-wider tabular-nums">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>
            </div>

            {(product.colors?.length || product.length) && (
              <div className="space-y-3 pt-4 border-t border-[var(--color-border-default)]">
                {product.colors && product.colors.length > 0 && (
                  <div className="text-sm font-medium text-[var(--color-text-primary)]">
                    Color —{" "}
                    <span className="text-[var(--color-text-secondary)]">
                      {product.colors.join(", ")}
                    </span>
                  </div>
                )}
                {product.length && (
                  <div className="text-sm font-medium text-[var(--color-text-primary)]">
                    Length —{" "}
                    <span className="text-[var(--color-text-secondary)]">
                      {product.length}
                    </span>
                  </div>
                )}
              </div>
            )}

            {(showStockBadge || showCategoryBadge) && (
              <div className="flex flex-wrap gap-3">
                {showStockBadge && (
                  <span className="bg-green-100 text-green-800 text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full tabular-nums">
                    {product.quantity ?? 0} IN STOCK
                  </span>
                )}
                {showCategoryBadge && (
                  <span className="bg-blue-100 text-blue-800 capitalize text-[10px] uppercase tracking-wider font-bold px-3 py-1.5 rounded-full">
                    {product.category?.name ?? "—"}
                  </span>
                )}
              </div>
            )}

            {showDescription && product.description && (
              <div className="space-y-2 pt-4">
                <DecoupledNode
                  hidden={Boolean(layout?.isHidden?.[`${sectionId}-desc-heading`])}
                  display="block"
                  placeholder={
                    <h3
                      className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider"
                      style={{
                        fontFamily: descHeadingStyle.fontFamily,
                        fontWeight: descHeadingStyle.fontWeight,
                        fontStyle: descHeadingStyle.fontStyle,
                        textTransform: descHeadingStyle.textTransform,
                        lineHeight: descHeadingStyle.lineHeight,
                        letterSpacing: descHeadingStyle.letterSpacing,
                        fontSize: descHeadingStyle.fontSize,
                      }}
                    >
                      {descHeading || "\u00A0"}
                    </h3>
                  }
                >
                  <h3
                    data-layout-node={`${sectionId}-desc-heading`}
                    ref={descHeadingRef}
                    className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider"
                    style={{
                      ...descHeadingStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: descHeadingStyle.width ?? "100%",
                      minHeight: descHeadingStyle.height,
                      margin: 0,
                    }}
                  >
                    {descHeading}
                  </h3>
                </DecoupledNode>
                <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                  {product.description}
                </p>
              </div>
            )}

            {/* Options preview */}
            <div className="space-y-3 pt-4">
              <div className="flex items-center justify-between">
                <DecoupledNode
                  hidden={Boolean(
                    layout?.isHidden?.[`${sectionId}-options-heading`],
                  )}
                  display="inline-block"
                  placeholder={
                    <h3
                      className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider whitespace-nowrap"
                      style={{
                        fontFamily: optionsHeadingStyle.fontFamily,
                        fontWeight: optionsHeadingStyle.fontWeight,
                        fontStyle: optionsHeadingStyle.fontStyle,
                        textTransform: optionsHeadingStyle.textTransform,
                        lineHeight: optionsHeadingStyle.lineHeight,
                        letterSpacing: optionsHeadingStyle.letterSpacing,
                        fontSize: optionsHeadingStyle.fontSize,
                      }}
                    >
                      {optionsHeading || "\u00A0"}
                    </h3>
                  }
                >
                  <h3
                    data-layout-node={`${sectionId}-options-heading`}
                    ref={optionsHeadingRef}
                    className="text-sm font-bold text-[var(--color-text-primary)] uppercase tracking-wider"
                    style={{
                      ...optionsHeadingStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: optionsHeadingStyle.width ?? "100%",
                      minHeight: optionsHeadingStyle.height,
                      margin: 0,
                    }}
                  >
                    {optionsHeading}
                  </h3>
                </DecoupledNode>
                {hasOptions && (
                  <button
                    type="button"
                    onClick={() => openOptionModal(product)}
                    className="text-[var(--color-brand-primary)] text-xs font-bold hover:text-[var(--color-brand-hover)] transition-colors"
                  >
                    See Options
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between p-4 bg-[var(--color-bg-surface)] border border-[var(--color-border-strong)] rounded-[var(--radius-storefront,12px)]">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 grid grid-cols-2 gap-0.5">
                    <div className="bg-slate-300 rounded-sm"></div>
                    <div className="bg-slate-400 rounded-sm"></div>
                    <div className="bg-slate-500 rounded-sm"></div>
                    <div className="bg-slate-600 rounded-sm"></div>
                  </div>
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    {hasOptions ? "Select Variant" : "No Options"}
                  </span>
                </div>
                {hasOptions && (
                  <span className="text-xs font-medium text-[var(--color-text-muted)] bg-[var(--color-bg-secondary)] px-2 py-1 rounded-md tabular-nums">
                    {product.options.length} Available
                  </span>
                )}
              </div>
            </div>

            {/* Desktop CTA */}
            <div className="hidden lg:block pt-8 mt-auto">
              {totalQuantity > 0 && !hasOptions ? (
                <div className="w-full flex justify-center">
                  <div className="inline-flex items-center border border-[var(--color-border-strong)] rounded-full justify-center">
                    <button
                      type="button"
                      onClick={handleDecrement}
                      className="p-3 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-l-full transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-4 h-4" />
                    </button>
                    <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold tabular-nums">
                      {totalQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={handleIncrement}
                      className="p-3 text-[var(--color-text-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-r-full transition-colors"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <DecoupledNode
                  hidden={Boolean(layout?.isHidden?.[`${sectionId}-cta`])}
                  display="block"
                  placeholder={
                    <span
                      className="w-full py-4 rounded-[var(--radius-storefront,12px)] text-sm font-semibold flex items-center justify-center gap-3"
                      style={{
                        fontFamily: ctaStyle.fontFamily,
                        fontWeight: ctaStyle.fontWeight,
                        fontStyle: ctaStyle.fontStyle,
                        textTransform: ctaStyle.textTransform,
                        letterSpacing: ctaStyle.letterSpacing,
                        fontSize: ctaStyle.fontSize,
                        borderWidth: ctaStyle.borderWidth,
                        borderStyle: ctaStyle.borderStyle,
                      }}
                    >
                      {ctaIcon.position === "left" && ctaIcon.node}
                      <span>{ctaLabel || "\u00A0"}</span>
                      {ctaIcon.position === "right" && ctaIcon.node}
                    </span>
                  }
                >
                  <button
                    type="button"
                    data-layout-node={`${sectionId}-cta`}
                    ref={ctaRef}
                    onClick={() => handleAddToCart(product)}
                    className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] py-4 rounded-[var(--radius-storefront,12px)] text-sm font-semibold transition-[opacity,background-color,transform] duration-150 flex items-center justify-center gap-3 shadow-sm"
                    style={{
                      ...ctaStyle,
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: ctaStyle.width ?? "100%",
                      minHeight: ctaStyle.height,
                      margin: 0,
                    }}
                  >
                    {ctaIcon.position === "left" && ctaIcon.node}
                    <span>{ctaLabel}</span>
                    {ctaIcon.position === "right" && ctaIcon.node}
                  </button>
                </DecoupledNode>
              )}
            </div>

            {/* Share actions */}
            {canonicalShareUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  aria-label="Copy product link"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                >
                  {copiedShareLink ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 text-[var(--color-brand-primary)]" strokeWidth={1.75} />
                      <span>Link copied</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span>Copy link</span>
                    </>
                  )}
                </button>
                {whatsappShareHref && (
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Share product on WhatsApp"
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-secondary)] active:scale-[0.96] transition-[background-color,transform] duration-150"
                  >
                    <MessageCircleIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>Share on WhatsApp</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ────── MOBILE STICKY CTA ────── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--color-border-default)] bg-[var(--color-bg-primary)]/95 backdrop-blur-md">
        <div className="p-4">
          {totalQuantity > 0 && !hasOptions ? (
            <div className="flex justify-center w-full">
              <div className="flex items-center border border-[var(--color-brand-primary)] rounded-full justify-center">
                <button
                  type="button"
                  onClick={handleDecrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-l-full transition-colors"
                  aria-label="Decrease quantity"
                >
                  <MinusIcon className="w-4 h-4" />
                </button>
                <span className="px-4 py-2 text-sm text-[var(--color-brand-primary)] font-semibold tabular-nums">
                  {totalQuantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  className="p-3 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)] hover:text-[var(--color-on-brand)] rounded-r-full transition-colors"
                  aria-label="Increase quantity"
                >
                  <PlusIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-layout-node={`${sectionId}-cta`}
              onClick={() => handleAddToCart(product)}
              className="w-full bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-[var(--color-on-brand)] py-4 rounded-[var(--radius-storefront,12px)] text-sm font-semibold transition-[opacity,background-color,transform] duration-150 flex items-center justify-center gap-3"
              style={ctaStyle}
            >
              {ctaIcon.position === "left" && ctaIcon.node}
              <span>{ctaLabel}</span>
              {ctaIcon.position === "right" && ctaIcon.node}
            </button>
          )}
        </div>
      </div>

      {/* ────── RECOMMENDED PRODUCTS ────── */}
      {showRecommended && recommended.length > 0 && (
        <div className="max-w-[1200px] mx-auto mt-16 @lg:mt-24 mb-8 px-4 border-t border-[var(--color-border-default)] pt-10 @container">
          <DecoupledNode
            hidden={Boolean(
              layout?.isHidden?.[`${sectionId}-recommended-heading`],
            )}
            display="block"
            wrapperClassName="mb-6"
            placeholder={
              <h2
                className="text-lg font-bold text-[var(--color-text-primary)]"
                style={{
                  fontFamily: recommendedHeadingStyle.fontFamily,
                  fontWeight: recommendedHeadingStyle.fontWeight,
                  fontStyle: recommendedHeadingStyle.fontStyle,
                  textTransform: recommendedHeadingStyle.textTransform,
                  lineHeight: recommendedHeadingStyle.lineHeight,
                  letterSpacing: recommendedHeadingStyle.letterSpacing,
                  fontSize: recommendedHeadingStyle.fontSize,
                }}
              >
                {recommendedHeading || "\u00A0"}
              </h2>
            }
          >
            <h2
              data-layout-node={`${sectionId}-recommended-heading`}
              ref={recommendedHeadingRef}
              className="text-lg font-bold text-[var(--color-text-primary)]"
              style={{
                ...recommendedHeadingStyle,
                position: "absolute",
                top: 0,
                left: 0,
                width: recommendedHeadingStyle.width ?? "100%",
                minHeight: recommendedHeadingStyle.height,
                margin: 0,
              }}
            >
              {recommendedHeading}
            </h2>
          </DecoupledNode>
          <div
            className={`grid ${gridColsClass(recommendedColumns)} gap-4 @sm:gap-6`}
          >
            {recommended.map((rec) => (
              <ProductCardUI
                key={rec.id}
                product={rec}
                storeSlug={slug}
                onOpenOptions={openOptionModal}
              />
            ))}
          </div>
        </div>
      )}

      {/* ────── MODALS ────── */}
      {isOptionModalOpen && optionModalProduct && (
        <OptionModal
          onClose={closeOptionModal}
          options={optionModalProduct.options}
          basePrice={optionModalPrice}
          product={optionModalProduct}
        />
      )}

      <MobileLayoutStyles
        layout={layout}
        ids={[
          `${sectionId}-desc-heading`,
          `${sectionId}-options-heading`,
          `${sectionId}-cta`,
          `${sectionId}-recommended-heading`,
        ]}
      />
    </div>
  );
}
