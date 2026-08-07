export const NOTIFICATION_KEYS = [
  {
    key: "new_order",
    label: "New orders",
    description: "Get notified when a customer places an order in your store.",
  },
  {
    key: "order_update",
    label: "Order updates",
    description: "Order status changes, cancellations and delivery updates.",
  },
  {
    key: "low_stock",
    label: "Low stock alerts",
    description: "Warn me when a product is running low on inventory.",
  },
  {
    key: "new_review",
    label: "New reviews",
    description: "Let me know when customers leave reviews on my products.",
  },
  {
    key: "newsletter",
    label: "Product news & tips",
    description: "Occasional updates, product news and seller tips.",
  },
] as const;

export type NotificationKey = (typeof NOTIFICATION_KEYS)[number]["key"];
