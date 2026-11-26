import type { Prisma } from "@prisma/client";

export interface OrderCustomer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
}

export interface OrderDeliveryArea {
  id: string;
  location: string;
  deliveryFee: string;
}

export interface OrderInvoice {
  id: string;
  number: string;
  status: string;
}

export interface OrderListItem {
  id: string;
  reference: string | null;
  status: string;
  recipientType: string;
  orderNotes: string | null;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  total: string;
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
  customer: OrderCustomer | null;
  deliveryArea: OrderDeliveryArea | null;
  itemsCount: number;
  invoice: OrderInvoice | null;
}

export interface OrderDetailItem {
  id: string;
  option: string | null;
  quantity: number;
  price: string;
  discountPrice: string | null;
  product: {
    id: string;
    name: string;
    price: string;
    discountPrice: string | null;
    images: string[];
  };
}

export interface OrderDetail extends OrderListItem {
  currency: string;
  paymentProvider: string | null;
  paymentMethod: string;
  bachsCheckoutSessionId: string | null;
  bachsPaymentId: string | null;
  paidAt: string | null;
  paymentLink: string | null;
  storeName: string;
  coupon: { id: string; code: string } | null;
  items: OrderDetailItem[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  purchases: number;
  volume: number;
}

/**
 * The exact shape of the order returned by getOrderByIdAction — used by the
 * detail serializer so the invoice relation is included in the payload.
 */
export type OrderWithRelations = Prisma.OrderGetPayload<{
  include: {
    customer: true;
    deliveryArea: true;
    coupon: { select: { id: true; code: true } };
    items: {
      include: {
        product: {
          select: {
            id: true;
            name: true;
            price: true;
            discountPrice: true;
            images: true;
          };
        };
      };
    };
    payment: true;
    invoice: { select: { id: true; number: true; status: true } };
  };
}>;
