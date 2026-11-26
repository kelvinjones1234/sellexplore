// src/lib/orders/notifications.ts
//
// Shared best-effort seller notification helpers for order creation (POD) and
// Bachs webhook payment confirmation (online).

import { sendWhatsAppOrderNotification } from "@/src/lib/whatsapp";
import { signScopedToken } from "@/src/lib/auth/tokens";
import { buildOrderPaymentUrl } from "@/src/lib/site";

function wantsNewOrderNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return false;
  return (notifications as Record<string, boolean>)["new_order"] === true;
}

export async function dispatchWhatsAppOrderAlert({
  store,
  order,
  orderItems,
  productMap,
}: {
  store: {
    slug: string;
    store_name: string;
    phone: string | null;
    logo: string | null;
    owner: { notifications: unknown };
  };
  order: { id: string; total: unknown; paymentStatus?: string; paymentMethod?: string };
  orderItems: { productId: string; quantity: number }[];
  productMap: Map<string, { id: string; name: string }>;
}) {
  if (!store.phone) return;
  if (!wantsNewOrderNotifications(store.owner.notifications)) return;

  const itemsSummary = orderItems
    .map((item) => {
      const product = productMap.get(item.productId);
      return `${item.quantity}x ${product?.name ?? "Item"}`;
    })
    .join(", ");

  const totalAmount = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(Number(order.total));

  const paymentUrl =
    order.paymentMethod !== "cash_on_delivery" && order.paymentStatus !== "paid"
      ? buildOrderPaymentUrl(
          store.slug,
          order.id,
          signScopedToken("order-pay", order.id),
        )
      : undefined;

  await sendWhatsAppOrderNotification({
    sellerPhone: store.phone,
    orderId: order.id,
    storeName: store.store_name,
    itemsSummary,
    totalAmount,
    headerImageUrl: store.logo ?? undefined,
    paymentUrl,
  });
}
