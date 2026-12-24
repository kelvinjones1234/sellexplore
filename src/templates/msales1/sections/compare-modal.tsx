"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { XIcon } from "@/src/components/icons";
import { useOptionalStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import type { StoreCatalogData } from "@/src/actions/store-catalog.actions";
import {
  buildCartItemFromProduct,
  type CheckoutProductInput,
} from "@/src/lib/checkout/cart-engine";
import { mapProduct, type UIProduct } from "@/src/storefront-core/catalog";
import { PREVIEW_SAMPLE_PRODUCTS } from "@/src/storefront-core/preview-sample-catalog";
import { formatNaira } from "@/src/storefront-core/product";
import { useOS2Editor } from "@/src/storefront-core/os2/editor-context";
import { subscribeMSales1Compare } from "./compare-events";
import { pickMSales1FallbackImage } from "./studio-styles";

interface ComparableProduct extends UIProduct {
  description: string | null;
}

export interface MSales1CompareModalProps {
  storeSlug: string;
  catalog?: StoreCatalogData | null;
  isPreview?: boolean;
  eyebrowLabel?: string;
  outOfStockLabel?: string;
  selectOptionsLabel?: string;
  addToBagLabel?: string;
  viewDetailsLabel?: string;
}

export function MSales1CompareModal({
  storeSlug,
  catalog,
  isPreview = false,
  eyebrowLabel = "Side-by-Side Overview",
  outOfStockLabel = "Out of Stock",
  selectOptionsLabel = "Select Options",
  addToBagLabel = "Add to Bag",
  viewDetailsLabel = "View Details",
}: MSales1CompareModalProps) {
  const { isDesignMode, linksDisabled = true, onNavigateInEditor } = useOS2Editor();
  const isEditMode = isDesignMode && linksDisabled;
  const checkout = useOptionalStorefrontCheckout();
  const resolveHref = useStorefrontHref(storeSlug);

  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("Compare Products");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const products: ComparableProduct[] = useMemo(() => {
    const raw = catalog?.products ?? [];
    if (raw.length > 0) {
      return raw.map((item) => ({
        ...mapProduct(item),
        description: item.description ?? null,
      }));
    }
    if (isPreview) {
      return PREVIEW_SAMPLE_PRODUCTS.map((item, idx) => ({
        ...item,
        image: pickMSales1FallbackImage(idx),
        description: "Sample preview item — add products to compare live catalog specs.",
      }));
    }
    return [];
  }, [catalog, isPreview]);

  useEffect(() => {
    if (isEditMode) return undefined;
    return subscribeMSales1Compare(storeSlug, (payload) => {
      if (products.length === 0) return;
      const requested = (payload.productIds ?? []).filter((id) =>
        products.some((p) => p.id === id),
      );
      const fallbackIds = products.slice(0, Math.min(3, products.length)).map((p) => p.id);
      const merged = [...requested];
      for (const id of fallbackIds) {
        if (merged.length >= Math.min(3, products.length)) break;
        if (!merged.includes(id)) merged.push(id);
      }
      setTitle(payload.title?.trim() || "Compare Products");
      setSelectedIds(merged.slice(0, 3));
      setIsOpen(true);
    });
  }, [isEditMode, storeSlug, products]);

  useEffect(() => {
    if (!isOpen || isEditMode) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, isEditMode]);

  if (!isOpen || isEditMode || products.length === 0) return null;

  const columnIds = selectedIds.length > 0
    ? selectedIds
    : products.slice(0, Math.min(3, products.length)).map((p) => p.id);

  const handleSelectChange = (colIdx: number, nextId: string) => {
    setSelectedIds((prev) => {
      const base = prev.length > 0 ? prev : columnIds;
      return base.map((id, i) => (i === colIdx ? nextId : id));
    });
  };

  const handleAction = (product: ComparableProduct) => {
    const isSoldOut = !product.available || product.quantity <= 0;
    if (isSoldOut || !checkout) return;
    const options = Array.isArray(product.options) ? product.options : [];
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
    setIsOpen(false);
    if (options.length > 0) {
      checkout.openQuickVariant(checkoutProduct, "add_to_cart");
    } else {
      checkout.addItem(buildCartItemFromProduct(checkoutProduct, null, 1));
      checkout.openCart();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[72] flex items-center justify-center p-3 @sm:p-5"
    >
      <div
        className="absolute inset-0 bg-black/60"
        onClick={() => setIsOpen(false)}
      />
      <div className="relative z-10 max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-[4px] bg-[var(--brand-surface,#FFFFFF)] text-[var(--brand-text,#000000)] p-5 @sm:p-8 shadow-[0_16px_32px_rgba(0,0,0,0.18)]">
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-[var(--brand-border,#EDEDED)] pb-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--brand-text-muted,#6C7073)]">
              {eyebrowLabel}
            </p>
            <h2 className="mt-0.5 text-[22px] @sm:text-[24px] font-semibold tracking-[-0.02em] leading-tight">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close comparison"
            className="min-h-[44px] min-w-[44px] shrink-0 inline-flex items-center justify-center rounded-full text-[var(--brand-text,#000000)] hover:bg-[var(--brand-surface-subtle,#EDEDED)] active:scale-[0.96] transition-[background-color,transform] duration-150 cursor-pointer"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`grid grid-cols-1 gap-4 @md:gap-6 ${
            columnIds.length === 1
              ? "@md:grid-cols-1 max-w-sm mx-auto"
              : columnIds.length === 2
                ? "@md:grid-cols-2"
                : "@md:grid-cols-3"
          }`}
        >
          {columnIds.map((id, colIdx) => {
            const product = products.find((p) => p.id === id) ?? products[colIdx];
            if (!product) return null;
            const isSoldOut = !product.available || product.quantity <= 0;
            const hasDiscount =
              product.discount_price !== null &&
              product.discount_price > 0 &&
              product.discount_price < product.price;
            const effectivePrice = hasDiscount
              ? product.discount_price!
              : product.price;
            const savings = hasDiscount ? product.price - effectivePrice : 0;
            const options = Array.isArray(product.options) ? product.options : [];
            const imageSrc = product.image || pickMSales1FallbackImage(colIdx);

            return (
              <div
                key={`${colIdx}-${product.id}`}
                className="flex flex-col rounded-[4px] bg-[var(--brand-surface-subtle,#F5F6F7)] p-4 @sm:p-5 border border-[var(--brand-border,#EDEDED)]"
              >
                <label className="sr-only" htmlFor={`msales1-compare-select-${colIdx}`}>
                  Select product {colIdx + 1}
                </label>
                <select
                  id={`msales1-compare-select-${colIdx}`}
                  value={product.id}
                  onChange={(e) => handleSelectChange(colIdx, e.target.value)}
                  className="mb-4 min-h-[42px] w-full rounded-[4px] border border-[var(--brand-border-strong,#CCCCCC)] bg-[var(--brand-surface,#FFFFFF)] px-3 py-2 text-[13px] font-semibold text-[var(--brand-text,#000000)] focus:border-[var(--brand-primary,#0070D5)] focus:outline-none"
                >
                  {products.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {candidate.name}
                    </option>
                  ))}
                </select>

                <div className="mb-4 aspect-[4/3] w-full overflow-hidden rounded-[4px] bg-[var(--brand-surface,#FFFFFF)] outline outline-1 outline-black/10">
                  <img
                    src={imageSrc}
                    alt={product.name}
                    loading="lazy"
                    decoding="async"
                    className={`h-full w-full object-cover ${isSoldOut ? "opacity-55 grayscale" : ""}`}
                  />
                </div>

                <div className="mb-4 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                    <span className="text-[20px] font-semibold tracking-[-0.02em]">
                      {formatNaira(effectivePrice)}
                    </span>
                    {hasDiscount ? (
                      <span className="text-[12px] text-[var(--brand-text-muted,#6C7073)] line-through">
                        {formatNaira(product.price)}
                      </span>
                    ) : null}
                  </div>
                  {savings > 0 ? (
                    <p className="text-[12px] font-medium text-[#DC2626] tabular-nums">
                      Save {formatNaira(savings)}
                    </p>
                  ) : null}
                </div>

                <div className="mb-5 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={isSoldOut || !checkout}
                    onClick={() => handleAction(product)}
                    className="min-h-[42px] w-full rounded-full px-4 py-2 text-[13px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.96] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    style={{
                      backgroundColor: "var(--brand-primary, #0070D5)",
                      color: "var(--brand-on-primary, #FFFFFF)",
                    }}
                  >
                    {isSoldOut
                      ? outOfStockLabel
                      : options.length > 0
                        ? selectOptionsLabel
                        : addToBagLabel}
                  </button>
                  <Link
                    href={resolveHref(`/p/${product.slug || product.id}`)}
                    onClick={(e) => {
                      setIsOpen(false);
                      if (isDesignMode) {
                        e.preventDefault();
                        if (!linksDisabled) onNavigateInEditor?.("/product/[id]");
                      }
                    }}
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 text-[13px] font-medium text-[var(--brand-primary,#0070D5)] hover:opacity-80 transition-opacity duration-150"
                  >
                    <span>{viewDetailsLabel}</span>
                    <span aria-hidden="true">&rsaquo;</span>
                  </Link>
                </div>

                <dl className="mt-auto space-y-3 border-t border-[var(--brand-border-strong,#DDDDDD)] pt-4 text-[13px]">
                  <div>
                    <dt className="text-[11px] font-medium text-[var(--brand-text-muted,#6C7073)]">
                      Category
                    </dt>
                    <dd className="mt-0.5 font-medium">
                      {product.category || "General"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-[var(--brand-text-muted,#6C7073)]">
                      Availability
                    </dt>
                    <dd className="mt-0.5 font-medium">
                      {isSoldOut ? (
                        <span className="text-[#DC2626]">Out of stock</span>
                      ) : product.quantity <= 5 ? (
                        <span className="tabular-nums">
                          Low stock ({product.quantity} left)
                        </span>
                      ) : (
                        <span>In stock</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-[var(--brand-text-muted,#6C7073)]">
                      Options / Variants
                    </dt>
                    <dd className="mt-0.5 font-medium">
                      {options.length > 0
                        ? options.map((o) => o.name).slice(0, 4).join(", ") +
                          (options.length > 4 ? ` +${options.length - 4}` : "")
                        : "Standard"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-medium text-[var(--brand-text-muted,#6C7073)]">
                      Pricing
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                      {hasDiscount
                        ? `${formatNaira(effectivePrice)} (was ${formatNaira(product.price)})`
                        : formatNaira(product.price)}
                    </dd>
                  </div>
                  {product.description ? (
                    <div>
                      <dt className="text-[11px] font-medium text-[var(--brand-text-muted,#6C7073)]">
                        Description
                      </dt>
                      <dd className="mt-0.5 text-[12px] leading-[1.55] text-[var(--brand-text-secondary,#595959)] line-clamp-3">
                        {product.description}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
