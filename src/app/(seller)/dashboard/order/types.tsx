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
  paymentProvider: string | null;
  coupon: { id: string; code: string } | null;
  items: OrderDetailItem[];
}

export interface OrderStats {
  totalOrders: number;
  totalVolume: number;
  customers: number;
  fulfilled: number;
  statusCounts: Record<string, number>;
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

export interface ErrorResponse {
  detail?: string;
  message?: string;
}