import type { OS2ThemeSettingsGroup } from "@/src/templates/os2.types";

export interface StorefrontSurfaceCopy {
  // Cart Drawer
  cartHeading: string;
  cartEmptyTitle: string;
  cartEmptyBody: string;
  cartEmptyCta: string;
  cartDeliveryNote: string;
  cartCheckoutCta: string;
  cartContinueLabel: string;
  // Quick Variant Modal
  variantOptionLabel: string;
  variantQuantityLabel: string;
  variantAddCta: string;
  variantBuyNowCta: string;
  variantSoldOutLabel: string;
  // Checkout & Order Confirmation
  checkoutAnnouncement: string;
  checkoutShowDeliveryNote: boolean;
  checkoutPlaceOrderLabel: string;
  orderThankYouNote: string;
  orderSupportLabel: string;
  // Status Pages
  maintenanceHeading: string;
  maintenanceStatusBadge: string;
  maintenanceContactPrefix: string;
  unavailableHeading: string;
  unavailableBody: string;
}

export const DEFAULT_STOREFRONT_SURFACE_COPY: StorefrontSurfaceCopy = {
  cartHeading: "Shopping Bag",
  cartEmptyTitle: "Your bag is empty",
  cartEmptyBody: "Browse the store and add items to get started.",
  cartEmptyCta: "Continue Shopping",
  cartDeliveryNote: "Delivery calculated at checkout",
  cartCheckoutCta: "Proceed to Checkout",
  cartContinueLabel: "Continue shopping",
  variantOptionLabel: "Select Option",
  variantQuantityLabel: "Quantity",
  variantAddCta: "Add to Bag",
  variantBuyNowCta: "Buy Now",
  variantSoldOutLabel: "Sold Out",
  checkoutAnnouncement: "",
  checkoutShowDeliveryNote: true,
  checkoutPlaceOrderLabel: "",
  orderThankYouNote: "",
  orderSupportLabel: "",
  maintenanceHeading: "We'll be right back",
  maintenanceStatusBadge: "Under maintenance",
  maintenanceContactPrefix: "Questions? Reach us at",
  unavailableHeading: "Product Unavailable",
  unavailableBody: "",
};

export function buildStorefrontSurfaceSettingsGroups(): OS2ThemeSettingsGroup[] {
  return [
    {
      name: "Cart & Checkout",
      settings: [
        {
          id: "cartHeading",
          type: "text",
          label: "Cart drawer title",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartHeading,
        },
        {
          id: "cartEmptyTitle",
          type: "text",
          label: "Empty cart heading",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartEmptyTitle,
        },
        {
          id: "cartEmptyBody",
          type: "text",
          label: "Empty cart description",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartEmptyBody,
        },
        {
          id: "cartEmptyCta",
          type: "text",
          label: "Empty cart button label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartEmptyCta,
        },
        {
          id: "cartDeliveryNote",
          type: "text",
          label: "Cart delivery note",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartDeliveryNote,
        },
        {
          id: "cartCheckoutCta",
          type: "text",
          label: "Checkout button label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartCheckoutCta,
        },
        {
          id: "cartContinueLabel",
          type: "text",
          label: "Continue shopping label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.cartContinueLabel,
        },
        {
          id: "variantOptionLabel",
          type: "text",
          label: "Quick variant option label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.variantOptionLabel,
        },
        {
          id: "variantQuantityLabel",
          type: "text",
          label: "Quick variant quantity label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.variantQuantityLabel,
        },
        {
          id: "variantAddCta",
          type: "text",
          label: "Quick variant add label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.variantAddCta,
        },
        {
          id: "variantBuyNowCta",
          type: "text",
          label: "Quick variant buy now label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.variantBuyNowCta,
        },
        {
          id: "variantSoldOutLabel",
          type: "text",
          label: "Quick variant sold out label",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.variantSoldOutLabel,
        },
        {
          id: "checkoutAnnouncement",
          type: "text",
          label: "Checkout announcement banner",
          placeholder: "Optional notice above checkout form",
          default: "",
        },
        {
          id: "checkoutShowDeliveryNote",
          type: "checkbox",
          label: "Show delivery instructions field",
          default: true,
        },
        {
          id: "checkoutPlaceOrderLabel",
          type: "text",
          label: "Checkout submit button override",
          placeholder: "Leave blank for default button copy",
          default: "",
        },
        {
          id: "orderThankYouNote",
          type: "textarea",
          label: "Order confirmation thank-you note",
          placeholder: "Optional note shown after order confirmation",
          default: "",
        },
        {
          id: "orderSupportLabel",
          type: "text",
          label: "Order support button override",
          placeholder: "Leave blank for default WhatsApp button copy",
          default: "",
        },
      ],
    },
    {
      name: "Status Pages",
      settings: [
        {
          id: "maintenanceHeading",
          type: "text",
          label: "Maintenance page heading",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.maintenanceHeading,
        },
        {
          id: "maintenanceStatusBadge",
          type: "text",
          label: "Maintenance status badge",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.maintenanceStatusBadge,
        },
        {
          id: "maintenanceContactPrefix",
          type: "text",
          label: "Maintenance contact prefix",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.maintenanceContactPrefix,
        },
        {
          id: "unavailableHeading",
          type: "text",
          label: "Product unavailable heading",
          default: DEFAULT_STOREFRONT_SURFACE_COPY.unavailableHeading,
        },
        {
          id: "unavailableBody",
          type: "textarea",
          label: "Product unavailable message",
          placeholder: "Leave blank for default unavailable notice",
          default: "",
        },
      ],
    },
  ];
}

function readOptionalString(
  source: Record<string, unknown> | null | undefined,
  key: keyof StorefrontSurfaceCopy,
  fallback: string,
  allowEmpty = false,
): string {
  const val = source?.[key];
  if (typeof val !== "string") return fallback;
  const trimmed = val.trim();
  if (!trimmed) return allowEmpty ? "" : fallback;
  return trimmed.slice(0, 500);
}

export function extractStorefrontSurfaceCopy(
  settingsData?: Record<string, unknown> | null,
): StorefrontSurfaceCopy {
  const src =
    settingsData && typeof settingsData === "object" ? settingsData : {};
  const d = DEFAULT_STOREFRONT_SURFACE_COPY;

  return {
    cartHeading: readOptionalString(src, "cartHeading", d.cartHeading),
    cartEmptyTitle: readOptionalString(src, "cartEmptyTitle", d.cartEmptyTitle),
    cartEmptyBody: readOptionalString(src, "cartEmptyBody", d.cartEmptyBody),
    cartEmptyCta: readOptionalString(src, "cartEmptyCta", d.cartEmptyCta),
    cartDeliveryNote: readOptionalString(
      src,
      "cartDeliveryNote",
      d.cartDeliveryNote,
    ),
    cartCheckoutCta: readOptionalString(
      src,
      "cartCheckoutCta",
      d.cartCheckoutCta,
    ),
    cartContinueLabel: readOptionalString(
      src,
      "cartContinueLabel",
      d.cartContinueLabel,
    ),
    variantOptionLabel: readOptionalString(
      src,
      "variantOptionLabel",
      d.variantOptionLabel,
    ),
    variantQuantityLabel: readOptionalString(
      src,
      "variantQuantityLabel",
      d.variantQuantityLabel,
    ),
    variantAddCta: readOptionalString(src, "variantAddCta", d.variantAddCta),
    variantBuyNowCta: readOptionalString(
      src,
      "variantBuyNowCta",
      d.variantBuyNowCta,
    ),
    variantSoldOutLabel: readOptionalString(
      src,
      "variantSoldOutLabel",
      d.variantSoldOutLabel,
    ),
    checkoutAnnouncement: readOptionalString(
      src,
      "checkoutAnnouncement",
      d.checkoutAnnouncement,
      true,
    ),
    checkoutShowDeliveryNote:
      typeof src.checkoutShowDeliveryNote === "boolean"
        ? src.checkoutShowDeliveryNote
        : d.checkoutShowDeliveryNote,
    checkoutPlaceOrderLabel: readOptionalString(
      src,
      "checkoutPlaceOrderLabel",
      d.checkoutPlaceOrderLabel,
      true,
    ),
    orderThankYouNote: readOptionalString(
      src,
      "orderThankYouNote",
      d.orderThankYouNote,
      true,
    ),
    orderSupportLabel: readOptionalString(
      src,
      "orderSupportLabel",
      d.orderSupportLabel,
      true,
    ),
    maintenanceHeading: readOptionalString(
      src,
      "maintenanceHeading",
      d.maintenanceHeading,
    ),
    maintenanceStatusBadge: readOptionalString(
      src,
      "maintenanceStatusBadge",
      d.maintenanceStatusBadge,
    ),
    maintenanceContactPrefix: readOptionalString(
      src,
      "maintenanceContactPrefix",
      d.maintenanceContactPrefix,
    ),
    unavailableHeading: readOptionalString(
      src,
      "unavailableHeading",
      d.unavailableHeading,
    ),
    unavailableBody: readOptionalString(
      src,
      "unavailableBody",
      d.unavailableBody,
      true,
    ),
  };
}
