import { CartItem } from "@/src/context/CartContext";

export interface CalculatedCartItem extends CartItem {
  effectivePrice: number;
  itemDiscount: number;
  lineTotal: number;
}

export interface DeliveryOption {
  id: string;
  label: string;
  fee: number;
}

export interface CouponData {
  id: string;
  code: string;
  discount_amount: number | null;
  discount_percentage: number | null;
  usage_limit: number | null;
  usage_count: number;
}

export interface CustomerForm {
  name: string;
  phone: string;
  email: string;
  address: string;
}

export interface DeliveryForm {
  recipientType: "home" | "work";
  deliveryAreaId: string;
}

export interface FormData {
  customer: CustomerForm;
  delivery: DeliveryForm;
  orderNotes: string;
}

export interface OrderItemInput {
  id: string;
  option?: string;
  quantity: number;
  price: number;
  discountPrice?: number | null;
}

export interface OrderResult {
  id: string;
  reference: string | null;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  subtotal: string;
  discount: string;
  deliveryFee: string;
  total: string;
  items?: OrderItemInput[];
  invoiceId?: string | null;
  invoiceUrl?: string | null;
}

export type PaymentMethodOption = "online" | "cash_on_delivery";

export type CheckoutStep = "review" | "purchase" | "extra" | "summary";