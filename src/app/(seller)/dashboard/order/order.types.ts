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

export interface OrderWholesaleFulfillmentItem {
  orderItemId: string;
  productName: string;
  sourceProductTitle: string;
  variant: string | null;
  quantity: number;
  wholesaleUnitCost: number;
  retailUnitPrice: number;
  wholesaleLineTotal: number;
  retailLineTotal: number;
}

export interface OrderWholesaleFulfillmentGroup {
  sourceStoreId: string;
  wholesalerStoreName: string;
  wholesalerStoreSlug: string;
  wholesalerPhone: string;
  items: OrderWholesaleFulfillmentItem[];
  wholesaleSubtotal: number;
  retailSubtotal: number;
  estimatedProfit: number;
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
  wholesaleGroups?: OrderWholesaleFulfillmentGroup[];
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
