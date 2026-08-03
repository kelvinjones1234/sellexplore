import {
  CouponData,
  DeliveryOption,
  OrderItemInput,
  OrderResult,
} from "./types";

const JSON_HEADERS = { "Content-Type": "application/json" };

interface DeliveryAreaApi {
  id: string;
  location: string;
  deliveryFee: string | number;
}

async function handle<T>(res: Response): Promise<T> {
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || "Something went wrong.");
  }
  return data as T;
}

export const apiClient = {
  async getDeliveryAreaOptions(storeSlug: string): Promise<DeliveryOption[]> {
    const res = await fetch(
      `/api/checkout/delivery-areas?storeSlug=${encodeURIComponent(storeSlug)}`,
    );
    const data = await handle<{ areas: DeliveryAreaApi[] }>(res);
    return data.areas.map((a) => ({
      id: a.id,
      label: a.location,
      fee: Number(a.deliveryFee ?? 0),
    }));
  },

  async verifyPayment(reference: string): Promise<{ success: boolean }> {
    const res = await fetch("/api/checkout/verify", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ reference }),
    });
    return handle<{ success: boolean }>(res);
  },
};

export const cartApi = {
  async applyCoupon(
    storeSlug: string,
    code: string,
  ): Promise<CouponData> {
    const res = await fetch("/api/checkout/coupons", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ storeSlug, code }),
    });
    const data = await handle<{ coupon: CouponData }>(res);
    return data.coupon;
  },

  async createCustomer(payload: {
    storeSlug: string;
    name: string;
    phone: string;
    email?: string;
    address: string;
  }) {
    const res = await fetch("/api/checkout/customers", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    });
    return handle<{ customer: { id: string } }>(res);
  },

  async createOrder(payload: {
    storeSlug: string;
    items: OrderItemInput[];
    customerId: string;
    deliveryAreaId?: string;
    couponId?: string;
    recipientType?: string;
    orderNotes?: string;
    reference?: string;
  }): Promise<OrderResult> {
    const res = await fetch("/api/checkout/orders", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    });
    const data = await handle<{ order: OrderResult }>(res);
    return data.order;
  },

  async updateOrderItem(
    orderId: string,
    itemId: string,
    quantity: number,
  ): Promise<OrderResult> {
    const res = await fetch(
      `/api/checkout/orders/${orderId}/items/${itemId}`,
      {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify({ quantity }),
      },
    );
    const data = await handle<{ order: OrderResult }>(res);
    return data.order;
  },
};