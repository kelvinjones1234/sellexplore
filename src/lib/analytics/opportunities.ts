// Pure, dependency-free product opportunity flag classifier with minimum
// sample thresholds so 1–2 stray views or clicks never trigger false alerts.

export const PRODUCT_OPPORTUNITY_FLAGS = [
  "LOW_STOCK_WINNER",
  "HIGH_CLICKS_LOW_ORDERS",
  "HIGH_VIEWS_LOW_CLICKS",
  "TOP_CONVERTER",
] as const;

export type ProductOpportunitySignal =
  (typeof PRODUCT_OPPORTUNITY_FLAGS)[number];

export const PRODUCT_OPPORTUNITY_THRESHOLDS = {
  lowStockMaxQuantity: 3,
  lowStockMinViews: 20,
  lowStockMinUnitsSold: 3,
  highClicksMinClicks: 5,
  highClicksMaxOrderRate: 0.15,
  highViewsZeroIntentMinViews: 25,
  highViewsLowIntentMinViews: 30,
  highViewsMaxIntentRate: 0.02,
  topConverterMinViews: 20,
  topConverterMinUnitsSold: 3,
  topConverterMinOrderRate: 0.1,
} as const;

export interface ProductOpportunityInput {
  views: number;
  whatsappClicks: number;
  cartAdds?: number;
  unitsSold: number;
  stockQuantity: number;
  availability: boolean;
}

export interface ProductOpportunityMeta {
  flag: ProductOpportunitySignal;
  label: string;
  hint: string;
  tone: "urgent" | "warning" | "positive";
}

/**
 * Classifies a product into its highest-priority actionable opportunity flag,
 * or returns `null` when metrics are healthy or below minimum sample thresholds.
 */
export function classifyProductOpportunity(
  input: ProductOpportunityInput,
): ProductOpportunitySignal | null {
  const views = Math.max(0, Number.isFinite(input.views) ? input.views : 0);
  const whatsappClicks = Math.max(
    0,
    Number.isFinite(input.whatsappClicks) ? input.whatsappClicks : 0,
  );
  const unitsSold = Math.max(
    0,
    Number.isFinite(input.unitsSold) ? input.unitsSold : 0,
  );
  const stockQuantity = Number.isFinite(input.stockQuantity)
    ? input.stockQuantity
    : 0;
  const T = PRODUCT_OPPORTUNITY_THRESHOLDS;

  // 1. Hot product running low on stock (only when listed as available)
  if (
    input.availability &&
    stockQuantity >= 0 &&
    stockQuantity <= T.lowStockMaxQuantity &&
    (views >= T.lowStockMinViews || unitsSold >= T.lowStockMinUnitsSold)
  ) {
    return "LOW_STOCK_WINNER";
  }

  // 2. Strong WhatsApp intent failing to close into confirmed orders
  if (
    whatsappClicks >= T.highClicksMinClicks &&
    unitsSold / whatsappClicks < T.highClicksMaxOrderRate
  ) {
    return "HIGH_CLICKS_LOW_ORDERS";
  }

  // 3. Strong product traffic failing to generate clicks or purchases
  const intentCount = whatsappClicks + unitsSold;
  if (
    (views >= T.highViewsZeroIntentMinViews && intentCount === 0) ||
    (views >= T.highViewsLowIntentMinViews &&
      intentCount / views < T.highViewsMaxIntentRate)
  ) {
    return "HIGH_VIEWS_LOW_CLICKS";
  }

  // 4. Proven top converter with sufficient sample size
  if (
    views >= T.topConverterMinViews &&
    unitsSold >= T.topConverterMinUnitsSold &&
    unitsSold / views >= T.topConverterMinOrderRate
  ) {
    return "TOP_CONVERTER";
  }

  return null;
}

/** Returns vendor-facing label, hint, and severity tone for an opportunity flag. */
export function getProductOpportunityMeta(
  flag: ProductOpportunitySignal,
): ProductOpportunityMeta {
  switch (flag) {
    case "LOW_STOCK_WINNER":
      return {
        flag,
        label: "Low stock winner",
        hint: "High demand with 3 or fewer units left — restock before buyers bounce.",
        tone: "urgent",
      };
    case "HIGH_CLICKS_LOW_ORDERS":
      return {
        flag,
        label: "Close gap",
        hint: "Many WhatsApp clicks but few confirmed orders — reply faster or send instant payment links.",
        tone: "warning",
      };
    case "HIGH_VIEWS_LOW_CLICKS":
      return {
        flag,
        label: "Low clicks",
        hint: "Strong views with few clicks — review pricing, cover photos, or description.",
        tone: "warning",
      };
    case "TOP_CONVERTER":
      return {
        flag,
        label: "Top converter",
        hint: "Converts views into orders strongly — feature it and share more links.",
        tone: "positive",
      };
  }
}
