"use client";

import { PackageOpenIcon } from "@/src/components/icons";
import ProductCardCanvas, {
  CanvasCardProduct,
} from "../sections/product-card-canvas";
import EditableText from "@/src/builder/editable-text";
import CanvasSectionWrapper from "@/src/builder/canvas-section-wrapper";
import { useBuilderStore } from "@/src/builder/store/use-builder-store";
import {
  DEFAULT_CATEGORY,
  DEFAULT_CATEGORY_PRODUCTS,
} from "@/src/templates/default-template/shared/category-detail-defaults";
import { gridColsClass } from "@/src/storefront-core/layout-utils";
import { renderOverlay } from "@/src/storefront-core/overlay-presets";
import { mapProduct } from "@/src/storefront-core/catalog";

const EMPTY_PROPS: Record<string, unknown> = {};

export default function CategoryDetailCanvas({
  category = DEFAULT_CATEGORY,
  products = DEFAULT_CATEGORY_PRODUCTS,
}: {
  category?: { name: string; description: string; image: string | null };
  products?: CanvasCardProduct[];
}) {
  const sectionId = "category-detail-1";

  const props = useBuilderStore(
    (state) => state.sectionProps[sectionId] || EMPTY_PROPS,
  );
  const storeCatalog = useBuilderStore((state) => state.storeCatalog);
  const previewDataMode = useBuilderStore((state) => state.previewDataMode);

  const isLive =
    previewDataMode === "live" && Boolean(storeCatalog?.categories?.length);

  const firstLiveCat = isLive ? storeCatalog!.categories[0] : null;
  const resolvedCategory = firstLiveCat
    ? {
        name: firstLiveCat.name,
        description: category.description,
        image: firstLiveCat.image,
      }
    : category;

  const liveCategoryProducts: CanvasCardProduct[] = firstLiveCat
    ? (storeCatalog!.products.filter((p) => p.categoryId === firstLiveCat.id)
        .length > 0
        ? storeCatalog!.products.filter((p) => p.categoryId === firstLiveCat.id)
        : storeCatalog!.products.slice(0, 5)
      )
        .map(mapProduct)
        .map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          discount_price: p.discount_price,
          image: p.image,
          category: p.category,
        }))
    : products;

  const columns = Number(props.columns ?? 5);
  const showBreadcrumb = props.showBreadcrumb !== false;
  const showItemCount = props.showItemCount !== false;

  const activeImage =
    (Array.isArray(props.backgroundImages) &&
      (props.backgroundImages[0] as string)) ||
    (props.backgroundImage as string) ||
    resolvedCategory.image ||
    null;

  const activeOverlayStyle =
    (props.overlayStyle as string | undefined) || "classic-noir";
  const activeOverlayOpacity =
    typeof props.overlayOpacity === "number" ? props.overlayOpacity : undefined;

  return (
    <CanvasSectionWrapper sectionId={sectionId} pageId="category-detail">
      <div className="w-full min-h-[60vh] bg-[var(--color-bg-primary)] pt-[8rem] @container">
        {/* Category header / banner */}
        <div className="relative w-full overflow-hidden">
          {activeImage && (
            <div className="absolute inset-0">
              <img
                src={activeImage}
                alt={resolvedCategory.name}
                className="w-full h-full object-cover pointer-events-none"
              />
              {renderOverlay(activeOverlayStyle, {
                accentGradient:
                  "from-[var(--color-brand-primary)] to-[var(--color-brand-dark)]",
                opacity: activeOverlayOpacity,
              })}
            </div>
          )}
          <div
            className="relative z-20 max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-14 @sm:py-20"
            style={{
              color: activeImage ? "#ffffff" : "var(--color-text-primary)",
              backgroundColor: activeImage ? undefined : "#f8fbfd",
            }}
          >
            {showBreadcrumb && (
              <nav
                aria-label="Breadcrumb"
                className="text-xs mb-3 flex items-center gap-1"
                style={{
                  color: activeImage
                    ? "rgba(255,255,255,0.8)"
                    : "var(--color-text-muted)",
                }}
              >
                <span>Home</span>
                <span aria-hidden>›</span>
                <span>Categories</span>
                <span aria-hidden>›</span>
                <span className="font-medium">{resolvedCategory.name}</span>
              </nav>
            )}
            <EditableText
              id={`${sectionId}-title`}
              as="h1"
              defaultText={resolvedCategory.name}
              className="text-2xl @sm:text-4xl font-bold mb-2 block"
              resizable={true}
              minWidth={150}
              maxWidth={600}
            />
            <EditableText
              id={`${sectionId}-description`}
              as="p"
              defaultText={resolvedCategory.description}
              className="max-w-xl text-sm @sm:text-base opacity-90 block"
              resizable={true}
              minWidth={150}
              maxWidth={700}
            />
            {showItemCount && (
              <p className="mt-2 text-sm tabular-nums" style={{ opacity: 0.85 }}>
                {liveCategoryProducts.length}{" "}
                {liveCategoryProducts.length === 1 ? "item" : "items"}
              </p>
            )}
          </div>
        </div>

        {/* Product grid */}
        <div className="max-w-[var(--layout-frame-width)] mx-auto px-4 @sm:px-6 py-8">
          {liveCategoryProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
              <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
              <p className="text-[#4b5563] text-sm font-medium">
                No items in this category yet.
              </p>
            </div>
          ) : (
            <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
              {liveCategoryProducts.map((product) => (
                <ProductCardCanvas key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </CanvasSectionWrapper>
  );
}
