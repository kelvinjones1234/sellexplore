"use server";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { findOrCreateCustomer } from "@/src/lib/customers";
import {
  invalidateProduct,
  invalidateVendorAnalytics,
} from "@/src/lib/cache/invalidate";
import { errorMessage } from "@/src/lib/error-message";
import { createInvoiceForOrder } from "@/src/lib/invoices/invoice.service";
import { buildBuyerInvoiceUrl } from "@/src/lib/invoices/auth";
import { signScopedToken, verifyScopedToken } from "@/src/lib/auth/tokens";
import {
  buildOrderStatusUrl,
  getStoreUrl,
} from "@/src/lib/site";
import { getPlatformSettings } from "@/src/lib/platform-settings";
import { decimalToMinorUnits, minorUnitsToDecimal } from "@/src/lib/bachs/money";
import {
  createPaystackOrderCheckout,
  PaystackOrderError,
} from "@/src/lib/payments/paystack/orders.service";
import {
  dispatchWhatsAppOrderAlert,
  scheduleOrderWhatsAppAlert,
} from "@/src/lib/orders/notifications";
import { scheduleWholesaleOrderStockSync } from "@/src/lib/wholesale/sync-scheduler";
import { formatPhoneNumberForWhatsApp } from "@/src/lib/whatsapp";
import type {
  CouponData,
  OrderItemInput,
  OrderResult,
} from "@/src/storefront-core/checkout/checkout.types";

async function getStoreForCheckout(storeSlug: string) {
  const store = await prisma.store.findUnique({
    where: { slug: storeSlug },
    select: {
      id: true,
      slug: true,
      store_name: true,
      phone: true,
      socialLinks: true,
      logo: true,
      contactEmail: true,
      suspendedAt: true,
      bachsAccountId: true,
      bachsChargesEnabled: true,
      bachsOnboardingStatus: true,
      paystackSubaccount: {
        select: {
          subaccountCode: true,
          percentageCharge: true,
          isActive: true,
          isVerified: true,
        },
      },
      owner: { select: { notifications: true, phone: true } },
    },
  });

  if (!store) throw new Error("Store not found.");
  if (store.suspendedAt) {
    throw new Error("This store is currently unavailable.");
  }
  return store;
}

function generateOrderReference(): string {
  return `SEX${Date.now()}_${Math.floor(100000 + Math.random() * 900000)}`;
}

async function prepareValidatedOrderData(params: {
  storeId: string;
  items: OrderItemInput[];
  customerId: string;
  deliveryAreaId?: string;
  couponId?: string;
}) {
  const { storeId, items, customerId, deliveryAreaId, couponId } = params;

  if (!items?.length || !customerId) {
    throw new Error("items and customerId are required.");
  }
  if (items.length > 100) {
    throw new Error("Too many items in a single order.");
  }
  for (const item of items) {
    if (!item?.id || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error("Each order item must have a valid positive quantity.");
    }
  }

  const customer = await prisma.customer.findFirst({
    where: { id: customerId, storeId },
    select: { id: true, email: true, name: true, phone: true, address: true },
  });
  if (!customer) {
    throw new Error("Customer not found for this store.");
  }

  const uniqueProductIds = [...new Set(items.map((i) => i.id))];
  const products = await prisma.product.findMany({
    where: {
      id: { in: uniqueProductIds },
      storeId,
      availability: true,
      adminUnlistedAt: null,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      discountPrice: true,
      quantity: true,
    },
  });
  if (products.length !== uniqueProductIds.length) {
    throw new Error("One or more products are not available from this store.");
  }
  const productMap = new Map(products.map((p) => [p.id, p]));

  const requestedQtyByProduct = new Map<string, number>();
  for (const item of items) {
    requestedQtyByProduct.set(
      item.id,
      (requestedQtyByProduct.get(item.id) ?? 0) + item.quantity,
    );
  }

  let subtotalMinor = 0;
  const orderItems = items.map((item) => {
    const product = productMap.get(item.id);
    if (!product) throw new Error(`Product ${item.id} not found`);
    const totalRequested = requestedQtyByProduct.get(item.id) ?? item.quantity;
    if (product.quantity < totalRequested) {
      throw new Error(`Insufficient stock for ${product.name}`);
    }

    const effectiveDecimal = product.discountPrice
      ? product.discountPrice.toString()
      : product.price.toString();
    const unitMinor = decimalToMinorUnits(effectiveDecimal);
    subtotalMinor += unitMinor * item.quantity;

    return {
      productId: product.id,
      option: item.option || null,
      quantity: item.quantity,
      price: product.price,
      discountPrice: product.discountPrice,
    };
  });

  let discountMinor = 0;
  let appliedCouponId: string | null = null;
  let couponUsageLimit: number | null = null;
  if (couponId) {
    const now = new Date();
    const coupon = await prisma.coupon.findFirst({
      where: {
        id: couponId,
        storeId,
        is_active: true,
        valid_from: { lte: now },
        valid_until: { gte: now },
      },
    });
    if (coupon) {
      if (
        coupon.usageLimit != null &&
        coupon.usageCount >= coupon.usageLimit
      ) {
        throw new Error("This coupon has reached its usage limit.");
      }
      if (coupon.discount_amount) {
        discountMinor = decimalToMinorUnits(coupon.discount_amount.toString());
      } else if (coupon.discount_percentage) {
        const pctBps = Math.round(Number(coupon.discount_percentage) * 100);
        discountMinor = Math.floor((subtotalMinor * pctBps + 5000) / 10000);
      }
      if (discountMinor > subtotalMinor) {
        discountMinor = subtotalMinor;
      }
      appliedCouponId = coupon.id;
      couponUsageLimit = coupon.usageLimit;
    }
  }

  let verifiedDeliveryAreaId: string | null = null;
  let deliveryFeeMinor = 0;
  if (deliveryAreaId) {
    const area = await prisma.deliveryArea.findFirst({
      where: { id: deliveryAreaId, storeId, isActive: true },
      select: { id: true, deliveryFee: true },
    });
    if (!area) {
      throw new Error("Selected delivery area is not available.");
    }
    verifiedDeliveryAreaId = area.id;
    deliveryFeeMinor = decimalToMinorUnits(area.deliveryFee.toString());
  }

  const netSubtotalMinor =
    subtotalMinor > discountMinor ? subtotalMinor - discountMinor : 0;
  const totalMinor = netSubtotalMinor + deliveryFeeMinor;

  return {
    customer,
    productMap,
    orderItems,
    appliedCouponId,
    couponUsageLimit,
    verifiedDeliveryAreaId,
    subtotal: minorUnitsToDecimal(subtotalMinor),
    discount: minorUnitsToDecimal(discountMinor),
    deliveryFee: minorUnitsToDecimal(deliveryFeeMinor),
    total: minorUnitsToDecimal(totalMinor),
    totalMinor,
  };
}

export async function applyCouponAction(
  storeSlug: string,
  code: string,
): Promise<CouponData> {
  try {
    const store = await getStoreForCheckout(storeSlug);
    const storeId = store.id;

    if (!code) throw new Error("Coupon code is invalid.");

    const now = new Date();
    const coupon = await prisma.coupon.findUnique({
      where: { storeId_code: { storeId, code: code.toUpperCase() } },
    });

    if (!coupon) throw new Error("Coupon code is invalid.");
    if (!coupon.is_active || now < coupon.valid_from || now > coupon.valid_until) {
      throw new Error("This coupon has expired or is inactive.");
    }
    if (coupon.usageLimit != null && coupon.usageCount >= coupon.usageLimit) {
      throw new Error("This coupon has reached its usage limit.");
    }

    return {
      id: coupon.id,
      code: coupon.code,
      discount_amount: coupon.discount_amount
        ? Number(coupon.discount_amount)
        : null,
      discount_percentage: coupon.discount_percentage
        ? Number(coupon.discount_percentage)
        : null,
      usage_limit: coupon.usageLimit ?? null,
      usage_count: coupon.usageCount,
    };
  } catch (error) {
    console.error("applyCoupon", error);
    throw new Error(errorMessage(error, "Failed to apply coupon."));
  }
}

export async function createCheckoutCustomerAction(payload: {
  storeSlug: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
}): Promise<{ customer: { id: string } }> {
  try {
    const { storeSlug, name, phone, email, address } = payload;

    if (!storeSlug || !name || !phone || !address) {
      throw new Error("storeSlug, name, phone and address are required.");
    }

    const store = await getStoreForCheckout(storeSlug);
    const storeId = store.id;

    const customer = await findOrCreateCustomer({
      storeId,
      name,
      phone,
      email,
      address,
    });

    return { customer: { id: customer.id } };
  } catch (error) {
    console.error("createCustomer", error);
    throw new Error(errorMessage(error, "Could not save your info."));
  }
}

/**
 * Places a Cash-on-Delivery (POD) order. Online card/transfer payments use
 * `createBachsCheckoutAction` instead so Bachs Connect Direct Charges remain
 * the single source of truth for payment confirmation.
 */
export async function createOrderAction(payload: {
  storeSlug: string;
  items: OrderItemInput[];
  customerId: string;
  deliveryAreaId?: string;
  couponId?: string;
  recipientType?: string;
  orderNotes?: string;
  reference?: string;
  paymentMethod?: "cash_on_delivery";
}): Promise<OrderResult> {
  try {
    const {
      storeSlug,
      items,
      customerId,
      deliveryAreaId,
      couponId,
      recipientType,
      orderNotes,
      reference,
    } = payload;

    if (!storeSlug || !items?.length || !customerId) {
      throw new Error("storeSlug, items and customerId are required.");
    }

    const store = await getStoreForCheckout(storeSlug);
    const storeId = store.id;

    if (reference) {
      const existing = await prisma.order.findFirst({
        where: { reference, storeId },
      });
      if (existing) {
        return {
          id: existing.id,
          reference: existing.reference,
          status: existing.status,
          paymentStatus: existing.paymentStatus,
          paymentMethod: existing.paymentMethod,
          subtotal: String(existing.subtotal),
          discount: String(existing.discount),
          deliveryFee: String(existing.deliveryFee),
          total: String(existing.total),
          statusToken: signScopedToken("order-status", existing.id),
        };
      }
    }

    const prepared = await prepareValidatedOrderData({
      storeId,
      items,
      customerId,
      deliveryAreaId,
      couponId,
    });

    const now = new Date();
    const order = await prisma.$transaction(async (tx) => {
      for (const item of prepared.orderItems) {
        const decremented = await tx.product.updateMany({
          where: {
            id: item.productId,
            storeId,
            quantity: { gte: item.quantity },
          },
          data: { quantity: { decrement: item.quantity } },
        });
        if (decremented.count === 0) {
          throw new Error(`Insufficient stock for ${item.productId}`);
        }
      }

      const created = await tx.order.create({
        data: {
          reference: reference || generateOrderReference(),
          status: "processing",
          paymentMethod: "cash_on_delivery",
          paymentProvider: "cash_on_delivery",
          paymentStatus: "pending",
          currency: "NGN",
          recipientType: recipientType || "home",
          orderNotes: orderNotes || null,
          subtotal: prepared.subtotal,
          discount: prepared.discount,
          deliveryFee: prepared.deliveryFee,
          total: prepared.total,
          stockDeductedAt: now,
          storeId,
          customerId: prepared.customer.id,
          deliveryAreaId: prepared.verifiedDeliveryAreaId,
          couponId: prepared.appliedCouponId,
          items: { create: prepared.orderItems },
        },
        include: {
          items: true,
          deliveryArea: { select: { location: true } },
        },
      });

      if (prepared.appliedCouponId) {
        const consumed = await tx.coupon.updateMany({
          where: {
            id: prepared.appliedCouponId,
            storeId,
            is_active: true,
            ...(prepared.couponUsageLimit != null
              ? { usageCount: { lt: prepared.couponUsageLimit } }
              : {}),
          },
          data: { usageCount: { increment: 1 } },
        });
        if (consumed.count === 0) {
          throw new Error("This coupon has reached its usage limit.");
        }
      }

      await createInvoiceForOrder(tx, {
        orderId: created.id,
        storeId,
        customerId: prepared.customer.id,
        subtotal: prepared.subtotal,
        discount: prepared.discount,
        deliveryFee: prepared.deliveryFee,
        total: prepared.total,
        notes: orderNotes || null,
      });

      return created;
    });

    const orderedProductSlugs = [
      ...new Set(
        prepared.orderItems
          .map((item) => prepared.productMap.get(item.productId)?.slug)
          .filter((slug): slug is string => Boolean(slug)),
      ),
    ];

    const orderedProductIds = [
      ...new Set(prepared.orderItems.map((item) => item.productId)),
    ];

    invalidateProduct(storeId, {
      productSlugs: orderedProductSlugs,
      source: "action",
    });
    invalidateVendorAnalytics(storeId, { source: "action" });
    scheduleWholesaleOrderStockSync(storeId, orderedProductIds);

    const invoice = await prisma.invoice.findUnique({
      where: { orderId: order.id },
      select: { id: true },
    });

    scheduleOrderWhatsAppAlert(() =>
      dispatchWhatsAppOrderAlert({
        store,
        order,
        customer: prepared.customer,
        deliveryAreaLocation: order.deliveryArea?.location ?? null,
        orderItems: prepared.orderItems,
        productMap: prepared.productMap,
      }),
    );

    return {
      id: order.id,
      reference: order.reference,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      subtotal: String(order.subtotal),
      discount: String(order.discount),
      deliveryFee: String(order.deliveryFee),
      total: String(order.total),
      invoiceId: invoice?.id ?? null,
      invoiceUrl: invoice
        ? buildBuyerInvoiceUrl(invoice.id, getStoreUrl(store.slug))
        : null,
      statusToken: signScopedToken("order-status", order.id),
    };
  } catch (error) {
    console.error("createOrder", error);
    throw new Error(errorMessage(error, "Could not place your order."));
  }
}

/**
 * Paystack Split Order Checkout:
 * Verifies the vendor has an active `StorePaystackSubaccount`, persists the
 * pending Order, initializes a Paystack split transaction via
 * `createPaystackOrderCheckout`, and returns the hosted authorization URL.
 */
export async function createPaystackCheckoutAction(payload: {
  storeSlug: string;
  items: OrderItemInput[];
  customerId: string;
  deliveryAreaId?: string;
  couponId?: string;
  recipientType?: string;
  orderNotes?: string;
}): Promise<
  | {
      success: true;
      orderId: string;
      checkoutUrl: string;
      statusUrl: string;
      reference: string;
      accessCode: string;
    }
  | { success: false; error: string; code?: string }
> {
  try {
    const [store, platformSettings] = await Promise.all([
      getStoreForCheckout(payload.storeSlug),
      getPlatformSettings(),
    ]);
    if (!platformSettings.enablePaystackCheckout) {
      return {
        success: false,
        code: "PAYSTACK_CHECKOUT_DISABLED",
        error:
          "Online payments are temporarily unavailable. Please choose Pay on delivery or WhatsApp checkout.",
      };
    }
    if (!store.paystackSubaccount?.isActive || !store.paystackSubaccount.subaccountCode) {
      return {
        success: false,
        code: "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED",
        error:
          "Online payments are not active for this store yet. Please choose Pay on delivery or WhatsApp checkout.",
      };
    }

    const prepared = await prepareValidatedOrderData({
      storeId: store.id,
      items: payload.items,
      customerId: payload.customerId,
      deliveryAreaId: payload.deliveryAreaId,
      couponId: payload.couponId,
    });

    if (prepared.totalMinor <= 0) {
      return {
        success: false,
        code: "INVALID_ORDER_AMOUNT",
        error: "Order total must be greater than zero for online payment.",
      };
    }

    const rawFeeKobo = Math.floor(
      (prepared.totalMinor * platformSettings.platformFeeBps + 5_000) / 10_000,
    );
    const effectiveFeeKobo =
      platformSettings.platformFeeCapKobo > 0
        ? Math.min(rawFeeKobo, platformSettings.platformFeeCapKobo)
        : rawFeeKobo;
    const platformFeeDecimal = minorUnitsToDecimal(effectiveFeeKobo);
    const reference = generateOrderReference();

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          reference,
          status: "pending",
          paymentStatus: "pending",
          paymentProvider: "paystack",
          paymentMethod: "online",
          currency: "NGN",
          recipientType: payload.recipientType || "home",
          orderNotes: payload.orderNotes || null,
          subtotal: prepared.subtotal,
          discount: prepared.discount,
          deliveryFee: prepared.deliveryFee,
          total: prepared.total,
          stockDeductedAt: null,
          storeId: store.id,
          customerId: prepared.customer.id,
          deliveryAreaId: prepared.verifiedDeliveryAreaId,
          couponId: prepared.appliedCouponId,
          items: { create: prepared.orderItems },
        },
        select: { id: true },
      });

      await tx.payment.create({
        data: {
          orderId: created.id,
          storeId: store.id,
          paymentStatus: "pending",
          currency: "NGN",
          amount: prepared.total,
          platformFeeAmount: platformFeeDecimal,
        },
      });

      return created;
    });
    invalidateVendorAnalytics(store.id, { source: "action" });

    const statusToken = signScopedToken("order-status", order.id);
    const statusUrl = buildOrderStatusUrl(store.slug, order.id, statusToken);

    const splitInit = await createPaystackOrderCheckout({
      orderId: order.id,
      callbackUrl: statusUrl,
      platformFeeBps: platformSettings.platformFeeBps,
      platformFeeCapKobo: platformSettings.platformFeeCapKobo,
    });

    return {
      success: true,
      orderId: order.id,
      checkoutUrl: splitInit.authorizationUrl,
      statusUrl,
      reference: splitInit.reference,
      accessCode: splitInit.accessCode,
    };
  } catch (error) {
    console.error("createPaystackCheckoutAction", error);
    if (error instanceof PaystackOrderError) {
      return {
        success: false,
        code: error.code,
        error: error.message,
      };
    }
    return {
      success: false,
      error: errorMessage(error, "Could not start online checkout."),
    };
  }
}

/**
 * Backward-compatible alias preserving existing storefront imports while routing
 * online order checkout through Paystack Subaccounts.
 */
export async function createBachsCheckoutAction(payload: {
  storeSlug: string;
  items: OrderItemInput[];
  customerId: string;
  deliveryAreaId?: string;
  couponId?: string;
  recipientType?: string;
  orderNotes?: string;
}): Promise<
  | {
      success: true;
      orderId: string;
      checkoutUrl: string;
      statusUrl: string;
    }
  | { success: false; error: string; code?: string }
> {
  return createPaystackCheckoutAction(payload);
}

/**
 * Generates a fresh Paystack split checkout session for an existing unpaid
 * online order (used by WhatsApp payment links and retry buttons).
 */
export async function retryOrderCheckoutAction(
  storeSlug: string,
  orderId: string,
  token: string,
): Promise<
  | { success: true; checkoutUrl: string; reference?: string }
  | { success: false; error: string; code?: string }
> {
  try {
    const validToken =
      verifyScopedToken("order-status", orderId, token) ||
      verifyScopedToken("order-pay", orderId, token);
    if (!validToken) {
      return { success: false, error: "Invalid payment link." };
    }

    const [order, platformSettings] = await Promise.all([
      prisma.order.findFirst({
        where: { id: orderId, store: { slug: storeSlug } },
        include: {
          items: {
            select: {
              product: { select: { adminUnlistedAt: true } },
            },
          },
          store: {
            select: {
              id: true,
              slug: true,
              suspendedAt: true,
              paystackSubaccount: {
                select: {
                  subaccountCode: true,
                  isActive: true,
                },
              },
            },
          },
        },
      }),
      getPlatformSettings(),
    ]);

    if (!platformSettings.enablePaystackCheckout) {
      return {
        success: false,
        code: "PAYSTACK_CHECKOUT_DISABLED",
        error: "Online payments are temporarily unavailable.",
      };
    }

    if (!order) return { success: false, error: "Order not found." };
    if (order.store.suspendedAt) {
      return { success: false, error: "This store is currently unavailable." };
    }
    if (order.items.some((item) => item.product.adminUnlistedAt)) {
      return {
        success: false,
        error: "One or more items in this order are no longer available.",
      };
    }
    if (order.paymentStatus === "paid") {
      return { success: false, error: "This order has already been paid." };
    }
    if (order.status === "cancelled" || order.status === "abandoned") {
      return { success: false, error: "This order is no longer active." };
    }
    if (
      !order.store.paystackSubaccount?.isActive ||
      !order.store.paystackSubaccount.subaccountCode
    ) {
      return {
        success: false,
        code: "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED",
        error: "Online payments are currently unavailable for this store.",
      };
    }

    const statusToken = signScopedToken("order-status", order.id);
    const statusUrl = buildOrderStatusUrl(
      order.store.slug,
      order.id,
      statusToken,
    );

    const splitInit = await createPaystackOrderCheckout({
      orderId: order.id,
      callbackUrl: statusUrl,
      platformFeeBps: platformSettings.platformFeeBps,
      platformFeeCapKobo: platformSettings.platformFeeCapKobo,
    });

    // Retry flips the payment back to "pending"; keep the recovery/ghost-buyer
    // view in step with it.
    invalidateVendorAnalytics(order.store.id, { source: "action" });

    return {
      success: true,
      checkoutUrl: splitInit.authorizationUrl,
      reference: splitInit.reference,
    };
  } catch (error) {
    console.error("retryOrderCheckoutAction", error);
    if (error instanceof PaystackOrderError) {
      return {
        success: false,
        code: error.code,
        error: error.message,
      };
    }
    return {
      success: false,
      error: errorMessage(error, "Could not create checkout link."),
    };
  }
}

export interface CheckoutOrderStatusSnapshot {
  orderId: string;
  reference: string | null;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  currency: string;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  total: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  whatsappPhone: string | null;
  invoiceUrl: string | null;
  paidAt: string | null;
  paymentReference?: string | null;
  attemptStatus?: string | null;
  channel?: string | null;
  items: CheckoutOrderReceiptItem[];
  delivery: CheckoutOrderDeliveryDetails | null;
}

export interface CheckoutOrderReceiptItem {
  id: string;
  productName: string;
  option: string | null;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  image: string | null;
}

export interface CheckoutOrderDeliveryDetails {
  customerName: string;
  customerPhone: string;
  address: string;
  deliveryAreaLabel: string | null;
  recipientType: string;
  orderNotes: string | null;
}

function extractStoreWhatsAppDigits(
  socialLinks: unknown,
  storePhone: string | null | undefined,
): string | null {
  const socialObj =
    socialLinks && typeof socialLinks === "object" && !Array.isArray(socialLinks)
      ? (socialLinks as Record<string, unknown>)
      : null;
  const socialRaw =
    typeof socialObj?.whatsapp === "string" ? socialObj.whatsapp.trim() : "";
  const candidate = socialRaw || (storePhone ?? "").trim();
  if (!candidate) return null;
  const normalized = formatPhoneNumberForWhatsApp(candidate);
  return normalized.length >= 7 ? normalized : null;
}

const ORDER_STATUS_SELECT = {
  id: true,
  reference: true,
  status: true,
  paymentStatus: true,
  paymentMethod: true,
  currency: true,
  subtotal: true,
  discount: true,
  deliveryFee: true,
  total: true,
  paidAt: true,
  recipientType: true,
  orderNotes: true,
  store: {
    select: {
      id: true,
      store_name: true,
      slug: true,
      phone: true,
      socialLinks: true,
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
    select: {
      location: true,
    },
  },
  items: {
    select: {
      id: true,
      option: true,
      quantity: true,
      price: true,
      discountPrice: true,
      product: {
        select: {
          name: true,
          images: {
            orderBy: [{ isThumbnail: "desc" }, { order: "asc" }],
            take: 1,
            select: { url: true },
          },
        },
      },
    },
  },
  invoice: { select: { id: true } },
} satisfies Prisma.OrderSelect;

type OrderStatusQueryRow = Prisma.OrderGetPayload<{
  select: typeof ORDER_STATUS_SELECT;
}>;

function mapOrderToStatusSnapshot(
  order: OrderStatusQueryRow,
  latestAttempt: {
    reference: string;
    status: string;
    channel: string | null;
  } | null,
): CheckoutOrderStatusSnapshot {
  const receiptItems: CheckoutOrderReceiptItem[] = order.items.map((item) => {
    const effectiveDecimal = item.discountPrice
      ? item.discountPrice.toString()
      : item.price.toString();
    const unitMinor = decimalToMinorUnits(effectiveDecimal);
    return {
      id: item.id,
      productName: item.product.name,
      option: item.option,
      quantity: item.quantity,
      unitPrice: minorUnitsToDecimal(unitMinor),
      lineTotal: minorUnitsToDecimal(unitMinor * item.quantity),
      image: item.product.images[0]?.url ?? null,
    };
  });

  return {
    orderId: order.id,
    reference: order.reference,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    currency: order.currency,
    subtotal: order.subtotal.toFixed(2),
    discount: order.discount.toFixed(2),
    deliveryFee: order.deliveryFee.toFixed(2),
    total: order.total.toFixed(2),
    storeId: order.store.id,
    storeName: order.store.store_name,
    storeSlug: order.store.slug,
    whatsappPhone: extractStoreWhatsAppDigits(
      order.store.socialLinks,
      order.store.phone,
    ),
    invoiceUrl: order.invoice
      ? buildBuyerInvoiceUrl(order.invoice.id, getStoreUrl(order.store.slug))
      : null,
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    paymentReference: latestAttempt?.reference ?? null,
    attemptStatus: latestAttempt?.status ?? null,
    channel: latestAttempt?.channel ?? null,
    items: receiptItems,
    delivery: order.customer
      ? {
          customerName: order.customer.name,
          customerPhone: order.customer.phone,
          address: order.customer.address,
          deliveryAreaLabel: order.deliveryArea?.location ?? null,
          recipientType: order.recipientType,
          orderNotes: order.orderNotes ?? null,
        }
      : null,
  };
}

/**
 * Strictly read-only status check used by the display-only storefront
 * `/checkout/status` and `/order/[orderRef]` pages. Never marks an order as
 * paid from return URLs; only reads authoritative database state.
 */
export async function getCheckoutOrderStatusAction(
  storeSlug: string,
  orderId: string,
  token: string,
): Promise<
  | { success: true; order: CheckoutOrderStatusSnapshot }
  | { success: false; error: string }
> {
  try {
    if (!orderId || !token || !verifyScopedToken("order-status", orderId, token)) {
      return { success: false, error: "Order not found." };
    }

    const order = await prisma.order.findFirst({
      where: { id: orderId, store: { slug: storeSlug } },
      select: {
        ...ORDER_STATUS_SELECT,
        paymentAttempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { reference: true, status: true, channel: true },
        },
      },
    });

    if (!order) {
      return { success: false, error: "Order not found." };
    }

    const latestAttempt = order.paymentAttempts[0] ?? null;

    return {
      success: true,
      order: mapOrderToStatusSnapshot(order, latestAttempt),
    };
  } catch (error) {
    console.error("getCheckoutOrderStatusAction", error);
    return {
      success: false,
      error: errorMessage(error, "Could not load order status."),
    };
  }
}

/**
 * Strictly read-only lookup for Paystack `?reference=...` return URLs.
 * Never marks an order as paid from URL query params; reads authoritative DB state.
 */
export async function getCheckoutOrderStatusByReferenceAction(
  storeSlug: string,
  reference: string,
): Promise<
  | { success: true; order: CheckoutOrderStatusSnapshot; token: string }
  | { success: false; error: string }
> {
  try {
    const trimmedRef = (reference ?? "").trim();
    if (!storeSlug || !trimmedRef || trimmedRef.length > 128) {
      return { success: false, error: "Order not found." };
    }

    const attempt = await prisma.orderPaymentAttempt.findFirst({
      where: {
        reference: trimmedRef,
        store: { slug: storeSlug },
      },
      select: {
        reference: true,
        status: true,
        channel: true,
        order: {
          select: ORDER_STATUS_SELECT,
        },
      },
    });

    if (!attempt?.order) {
      return { success: false, error: "Order not found." };
    }

    const order = attempt.order;
    const token = signScopedToken("order-status", order.id);

    return {
      success: true,
      token,
      order: mapOrderToStatusSnapshot(order, {
        reference: attempt.reference,
        status: attempt.status,
        channel: attempt.channel,
      }),
    };
  } catch (error) {
    console.error("getCheckoutOrderStatusByReferenceAction", error);
    return {
      success: false,
      error: errorMessage(error, "Could not load order status."),
    };
  }
}

/**
 * Strictly read-only, token-verified lookup for `/[store]/order/[orderRef]`.
 * Matches by `Order.reference` or `Order.id` within the store and verifies
 * `verifyScopedToken("order-status", order.id, token)` before returning any
 * order or customer delivery details.
 */
export async function getCheckoutOrderStatusByOrderRefAction(
  storeSlug: string,
  orderRef: string,
  token: string,
): Promise<
  | { success: true; order: CheckoutOrderStatusSnapshot; token: string }
  | { success: false; error: string }
> {
  try {
    const trimmedRef = (orderRef ?? "").trim();
    if (!storeSlug || !trimmedRef || trimmedRef.length > 128 || !token) {
      return { success: false, error: "Order not found." };
    }

    const order = await prisma.order.findFirst({
      where: {
        store: { slug: storeSlug },
        OR: [{ reference: trimmedRef }, { id: trimmedRef }],
      },
      select: {
        ...ORDER_STATUS_SELECT,
        paymentAttempts: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { reference: true, status: true, channel: true },
        },
      },
    });

    if (!order || !verifyScopedToken("order-status", order.id, token)) {
      return { success: false, error: "Order not found." };
    }

    const latestAttempt = order.paymentAttempts[0] ?? null;

    return {
      success: true,
      token,
      order: mapOrderToStatusSnapshot(order, latestAttempt),
    };
  } catch (error) {
    console.error("getCheckoutOrderStatusByOrderRefAction", error);
    return {
      success: false,
      error: errorMessage(error, "Could not load order status."),
    };
  }
}
