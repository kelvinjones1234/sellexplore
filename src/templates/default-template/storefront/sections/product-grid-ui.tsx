"use client";

import React from "react";
import { PackageOpenIcon } from "@/src/components/icons";
import { UIProduct } from "@/src/storefront-core/catalog";
import {
  gridColsClass,
  paddingYClass,
  resolveSpatialStyles,
  resolveTextStyles,
  MobileLayoutStyles,
} from "@/src/storefront-core/layout-utils";
import { DecoupledNode } from "@/src/storefront-core/decoupled-node";
import {
  useResolvedContent,
  useScaledTextStyle,
} from "@/src/storefront-core/use-scaled-text-style";
import ProductCardUI from "./product-card-ui";

interface ProductGridUIProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  layout?: any;
  titleNodeId?: string;
  title: string;
  storeSlug: string;
  products?: UIProduct[];
  columns?: number;
  paddingY?: string;
  backgroundColor?: string;
  accentColor?: string;
  titleTextColor?: string;
  emptyText?: string;
}

export default function ProductGridUI({
  layout,
  titleNodeId,
  title,
  storeSlug,
  products = [],
  columns = 5,
  paddingY = "normal",
  backgroundColor = "#ffffff",
  accentColor,
  titleTextColor,
  emptyText = "No items available yet.",
}: ProductGridUIProps) {
  const sectionAccent = accentColor || "var(--primary-color, #f97316)";
  const resolvedTitle = useResolvedContent(
    layout,
    titleNodeId || "__unused_grid_title__",
    title,
  );
  const { ref: titleRef, style: titleStyle } = useScaledTextStyle(
    layout,
    titleNodeId || "__unused_grid_title__",
    {
      color: titleTextColor || "var(--accent-color)",
      fontFamily: "var(--font-heading, inherit)",
      fontWeight: 600,
      ...(titleNodeId
        ? resolveTextStyles(layout, titleNodeId, undefined, { fontWeight: "600" })
        : {}),
      ...(titleNodeId ? resolveSpatialStyles(layout, titleNodeId) : {}),
    },
  );

  return (
    <section
      className={`w-full max-w-[1200px] mx-auto px-4 ${paddingYClass(paddingY)} relative`}
      style={
        {
          fontFamily: "var(--font-body, inherit)",
          backgroundColor,
          "--accent-color": sectionAccent,
        } as React.CSSProperties
      }
    >
      {titleNodeId ? (
        <DecoupledNode
          hidden={Boolean(layout?.isHidden?.[titleNodeId])}
          display="inline-block"
          wrapperClassName="mb-6"
          placeholder={
            <h2
              className="text-sm @md:text-lg whitespace-nowrap"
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
              {resolvedTitle || "\u00A0"}
            </h2>
          }
        >
          <h2
            data-layout-node={titleNodeId}
            ref={titleRef}
            className="text-sm @md:text-lg"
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
            {resolvedTitle}
          </h2>
        </DecoupledNode>
      ) : (
        <h2 className="text-sm @md:text-lg mb-6" style={titleStyle}>
          {title}
        </h2>
      )}

      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 bg-[#f8fbfd] rounded-lg border border-[#e5e7eb]">
          <PackageOpenIcon className="w-12 h-12 text-[#9ca3af] mb-3" />
          <p className="text-[#4b5563] text-sm font-medium">{emptyText}</p>
        </div>
      ) : (
        <div className={`grid ${gridColsClass(columns)} gap-4 @sm:gap-6`}>
          {products.map((product) => (
            <ProductCardUI
              key={product.id}
              product={product}
              storeSlug={storeSlug}
              accentColor={accentColor}
            />
          ))}
        </div>
      )}
      {titleNodeId && <MobileLayoutStyles layout={layout} ids={[titleNodeId]} />}
    </section>
  );
}