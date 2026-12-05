// src/lib/orders/notifications.ts
//
// Shared best-effort seller notification helpers for non-online order creation
// (POD / WhatsApp / manual transfer) and Bachs webhook payment confirmation.

import { after } from "next/server";
import { prisma } from "@/src/lib/prisma";
import {
  sendVendorOrderWhatsAppAlert,
  type OrderAlertItemInput,
} from "@/src/lib/whatsapp/cloud-order-alert";

function wantsNewOrderNotifications(notifications: unknown): boolean {
  if (typeof notifications !== "object" || notifications === null) return false;
  return (notifications as Record<string, unknown>)["new_order"] === true;
}

export function buildDeliveryAddressLine(
  customerAddress?: string | null,
  deliveryAreaLocation?: string | null,
): string | null {
  const address = (customerAddress ?? "").trim();
  const area = (deliveryAreaLocation ?? "").trim();

  if (address && area) {
    return address.toLowerCase().includes(area.toLowerCase())
      ? address
      : `${address} (${area})`;
  }
  return address || area || null;
}

/**
 * Schedules an async notification task via Next.js `after()` so WhatsApp API
 * latency or outages never block checkout or fail payment webhooks.
 */
export function scheduleOrderWhatsAppAlert(task: () => Promise<void>): void {
  const safeRun = async () => {
    try {
      await task();
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "whatsapp_order_alert_unhandled_error",
          errorMessage:
            error instanceof Error ? error.message : String(error),
        }),
      );
    }
  };

  try {
    after(safeRun);
  } catch {
    // Fallback if invoked outside a Next.js request scope (e.g. scripts/tests).
    void safeRun();
  }
}

export async function dispatchWhatsAppOrderAlert({
  store,
  order,
  customer,
  deliveryAreaLocation,
  orderItems,
  productMap,
}: {
  store: {
    id: string;
    store_name: string;
    phone: string | null;
    owner: { notifications: unknown; phone?: string | null };
  };
  order: {
    id: string;
    reference?: string | null;
    total: unknown;
    currency?: string | null;
    paymentStatus?: string | null;
    paymentMethod?: string | null;
  };
  customer: {
    name?: string | null;
    phone?: string | null;
    address?: string | null;
  };
  deliveryAreaLocation?: string | null;
  orderItems: ReadonlyArray<{
    productId: string;
    quantity: number;
    option?: string | null;
  }>;
  productMap: Map<string, { id: string; name: string }>;
}) {
  if (!wantsNewOrderNotifications(store.owner.notifications)) {
    console.info(
      JSON.stringify({
        event: "whatsapp_order_alert_skipped",
        reason: "vendor_notifications_disabled",
        orderId: order.id,
        storeId: store.id,
      }),
    );
    return;
  }

  const vendorPhone =
    store.phone?.trim() || store.owner.phone?.trim() || null;

  const items: OrderAlertItemInput[] = orderItems.map((item) => ({
    quantity: item.quantity,
    name: productMap.get(item.productId)?.name ?? "Item",
    option: item.option ?? null,
  }));

  await sendVendorOrderWhatsAppAlert({
    storeId: store.id,
    vendorPhone,
    orderId: order.id,
    orderReference: order.reference ?? null,
    storeName: store.store_name,
    totalAmount: String(order.total ?? "0"),
    currency: order.currency ?? "NGN",
    paymentStatus: order.paymentStatus ?? null,
    paymentMethod: order.paymentMethod ?? null,
    customerName: customer.name ?? null,
    customerPhone: customer.phone ?? null,
    items,
    deliveryAddress: buildDeliveryAddressLine(
      customer.address,
      deliveryAreaLocation,
    ),
  });
}

export async function dispatchWhatsAppOrderAlertByOrderId(
  orderId: string,
): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        reference: true,
        total: true,
        currency: true,
        paymentStatus: true,
        paymentMethod: true,
        store: {
          select: {
            id: true,
            store_name: true,
            phone: true,
            owner: { select: { notifications: true, phone: true } },
          },
        },
        customer: {
          select: {
            name: true,
            phone: true,
            address: true,
          },
        },
        deliveryArea: {
          select: { location: true },
        },
        items: {
          select: {
            productId: true,
            quantity: true,
            option: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!order) {
      console.info(
        JSON.stringify({
          event: "whatsapp_order_alert_skipped",
          reason: "order_not_found",
          orderId,
        }),
      );
      return;
    }

    const productMap = new Map(
      order.items.map((item) => [item.product.id, item.product]),
    );

    await dispatchWhatsAppOrderAlert({
      store: order.store,
      order,
      customer: order.customer,
      deliveryAreaLocation: order.deliveryArea?.location ?? null,
      orderItems: order.items,
      productMap,
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "whatsapp_order_alert_load_error",
        orderId,
        errorMessage: error instanceof Error ? error.message : String(error),
      }),
    );
  }
}
