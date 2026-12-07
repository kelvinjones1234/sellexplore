"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2Icon, XIcon } from "@/src/components/icons";
import { useCart, CartItem } from "@/src/context/cart-context";
import {
  linkOrderAttribution,
  oncePerSession,
  trackPurchaseEvent,
  trackStoreEvent,
} from "@/src/storefront-core/analytics/track";
import { formatNaira } from "../product";
import {
  getPublicStoreCheckoutConfigAction,
  refreshCartPricesAction,
} from "@/src/actions/public-store.actions";
import {
  applyCouponAction,
  createCheckoutCustomerAction,
  createOrderAction,
  createPaystackCheckoutAction,
} from "@/src/actions/checkout.actions";
import {
  CalculatedCartItem,
  CheckoutStep,
  CouponData,
  CustomerForm,
  DeliveryForm,
  DeliveryOption,
  OrderResult,
  PaymentMethodOption,
} from "./checkout.types";
import CartReviewStep from "./cart-review-step";
import PurchaseInfoStep from "./purchase-info-step";
import ExtraInfoStep from "./extra-info-step";
import OrderSummaryStep from "./order-summary-step";

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeSlug: string;
}

const EMPTY_CUSTOMER: CustomerForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
};

const EMPTY_DELIVERY: DeliveryForm = {
  recipientType: "home",
  deliveryAreaId: "",
};

const STEP_LABELS: Record<CheckoutStep, string> = {
  review: "Your Cart",
  purchase: "Delivery Info",
  extra: "Order Notes",
  summary: "Payment",
};

export default function CartModal({
  isOpen,
  onClose,
  storeSlug,
}: CartModalProps) {
  const { cart, removeFromCart, updateQuantity, clearCart, setCartItems } =
    useCart();

  const [step, setStep] = useState<CheckoutStep>("review");
  const [customer, setCustomer] = useState<CustomerForm>(EMPTY_CUSTOMER);
  const [delivery, setDelivery] = useState<DeliveryForm>(EMPTY_DELIVERY);
  const [orderNotes, setOrderNotes] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethodOption>("cash_on_delivery");
  const [onlinePaymentsEnabled, setOnlinePaymentsEnabled] = useState(false);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [whatsappPhone, setWhatsappPhone] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const [coupon, setCoupon] = useState<CouponData | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryOption[] | null>(
    null,
  );

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<OrderResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cartRef = useRef(cart);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    if (!isOpen || !storeSlug) return;

    let cancelled = false;

    const fetchCheckoutConfig = async () => {
      try {
        const res = await getPublicStoreCheckoutConfigAction(storeSlug);
        if (!cancelled) {
          setStoreName(res.storeName ?? null);
          setWhatsappPhone(res.whatsappPhone ?? null);
          if (res.success) {
            setDeliveryAreas(res.areas);
            setOnlinePaymentsEnabled(res.onlinePaymentsEnabled);
            setPaymentMethod(
              res.onlinePaymentsEnabled ? "online" : "cash_on_delivery",
            );
          } else {
            setDeliveryAreas([]);
            setOnlinePaymentsEnabled(false);
            setPaymentMethod("cash_on_delivery");
          }
        }
      } catch {
        if (!cancelled) {
          setDeliveryAreas([]);
          setOnlinePaymentsEnabled(false);
          setPaymentMethod("cash_on_delivery");
        }
      }
    };

    fetchCheckoutConfig();

    return () => {
      cancelled = true;
    };
  }, [isOpen, storeSlug]);

  useEffect(() => {
    if (!isOpen || !storeSlug) return;
    let cancelled = false;

    const refreshPrices = async () => {
      const items = cartRef.current;
      if (items.length === 0) return;
      try {
        const res = await refreshCartPricesAction(
          storeSlug,
          items.map((i) => ({ id: i.id, selectedOption: i.selectedOption })),
        );
        if (cancelled || !res.success) return;

        const freshMap = new Map(res.items.map((r) => [r.id, r]));
        setCartItems((prev) => {
          const removed: string[] = [];
          const next: CartItem[] = prev.flatMap((item) => {
            const fresh = freshMap.get(item.id);
            if (!fresh || fresh.available === false) {
              removed.push(item.cartItemId);
              return [];
            }
            const quantity =
              fresh.quantity < item.quantity
                ? Math.max(1, fresh.quantity)
                : item.quantity;
            return [
              {
                ...item,
                price: fresh.price,
                discount_price: fresh.discountPrice,
                quantity,
              },
            ];
          });
          if (removed.length > 0) {
            setNotice(
              "Some items in your cart are no longer available and were removed.",
            );
          }
          return next;
        });
      } catch {
        // Non-blocking: the server still re-validates prices at order time.
      }
    };

    refreshPrices();

    return () => {
      cancelled = true;
    };
  }, [isOpen, storeSlug, setCartItems]);

  if (!isOpen) return null;

  const calculatedItems: CalculatedCartItem[] = cart.map((item) => {
    const effectivePrice = item.discount_price ?? item.price;
    const itemDiscount =
      effectivePrice < item.price ? item.price - effectivePrice : 0;
    return {
      ...item,
      effectivePrice,
      itemDiscount,
      lineTotal: effectivePrice * item.quantity,
    };
  });

  const subtotal = calculatedItems.reduce((sum, i) => sum + i.lineTotal, 0);

  let discount = 0;
  if (coupon) {
    const rawDiscount = coupon.discount_amount
      ? Number(coupon.discount_amount)
      : coupon.discount_percentage
        ? (subtotal * Number(coupon.discount_percentage)) / 100
        : 0;
    discount = Math.min(rawDiscount, subtotal);
  }

  const selectedArea = (deliveryAreas || []).find(
    (a) => a.id === delivery.deliveryAreaId,
  );
  const deliveryFee =
    delivery.recipientType === "home" && selectedArea ? selectedArea.fee : 0;
  const total = Math.max(0, subtotal - discount) + deliveryFee;
  const deliveryLoading = deliveryAreas === null;
  const configLoading = deliveryAreas === null;

  const applyCoupon = async () => {
    setCouponLoading(true);
    setCouponError("");
    try {
      const result = await applyCouponAction(storeSlug, couponCode);
      setCoupon(result);
    } catch (e) {
      setCoupon(null);
      setCouponError(e instanceof Error ? e.message : "Invalid coupon.");
    } finally {
      setCouponLoading(false);
    }
  };

  const handleCustomerNext = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await createCheckoutCustomerAction({
        storeSlug,
        name: customer.name,
        phone: customer.phone,
        email: customer.email || undefined,
        address: customer.address,
      });
      setCustomerId(result.customer.id);
      setStep("extra");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your info.");
    } finally {
      setBusy(false);
    }
  };

  const buildItemsPayload = () =>
    cart.map((i) => ({
      id: i.id,
      option: i.selectedOption || undefined,
      quantity: i.quantity,
      price: i.price,
      discountPrice: i.discount_price,
    }));

  // Hosted Paystack Split Checkout flow:
  // Creates the pending Order + Payment row, initializes a Paystack transaction
  // split to the store's active subaccount, and redirects the buyer to Paystack.
  // Payment confirmation is driven strictly by the Paystack webhook.
  const handlePayOnline = async () => {
    if (!customerId) {
      setError("Missing customer information.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await createPaystackCheckoutAction({
        storeSlug,
        items: buildItemsPayload(),
        customerId,
        deliveryAreaId:
          delivery.recipientType === "home" && delivery.deliveryAreaId
            ? delivery.deliveryAreaId
            : undefined,
        couponId: coupon?.id,
        recipientType: delivery.recipientType,
        orderNotes: orderNotes || undefined,
      });

      if (!res.success) {
        if (res.code === "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED") {
          setOnlinePaymentsEnabled(false);
          setPaymentMethod("cash_on_delivery");
        }
        throw new Error(res.error);
      }

      linkOrderAttribution(res.orderId);
      window.location.assign(res.checkoutUrl);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not start online checkout.",
      );
      setBusy(false);
    }
  };

  const handlePlacePodOrder = async () => {
    if (!customerId) {
      setError("Missing customer information.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const order = await createOrderAction({
        storeSlug,
        items: buildItemsPayload(),
        customerId,
        deliveryAreaId:
          delivery.recipientType === "home" && delivery.deliveryAreaId
            ? delivery.deliveryAreaId
            : undefined,
        couponId: coupon?.id,
        recipientType: delivery.recipientType,
        orderNotes: orderNotes || undefined,
        paymentMethod: "cash_on_delivery",
      });
      setSuccessOrder(order);
      linkOrderAttribution(order.id);
      trackPurchaseEvent({
        orderId: order.id,
        value: Number(order.total) || total,
        currency: "NGN",
        numItems: cart.length,
      });
      clearCart();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not place your order.");
    } finally {
      setBusy(false);
    }
  };

  const stepIndex =
    step === "review" ? 0 : step === "purchase" ? 1 : step === "extra" ? 2 : 3;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="fixed inset-0 bg-[#0f0e0d] opacity-40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={STEP_LABELS[step]}
        className="relative z-10 bg-[#ffffff] border border-[#ebebeb] rounded-t-[20px] sm:rounded-[24px] w-full max-w-lg mx-auto max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#ebebeb] shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-[-0.02em] text-[#0f0e0d] truncate">
              {STEP_LABELS[step]}
            </h2>
            <div className="flex gap-1.5 mt-1.5" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-[width,background-color] duration-150 ${
                    i <= stepIndex
                      ? "w-6 bg-[#BC5633]"
                      : "w-3 bg-[#d9d9d9]"
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-[#ffffff] hover:bg-[#f2f4f5] border border-[#d9d9d9] text-[#0f0e0d] inline-flex items-center justify-center shrink-0 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
            aria-label="Close cart"
          >
            <XIcon className="w-[18px] h-[18px]" strokeWidth={1.6} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] min-w-0">
          {successOrder ? (
            <div className="flex flex-col items-center py-6 text-center min-w-0">
              <div className="w-14 h-14 rounded-full bg-[#ecf7f1] border border-[#b7dfc9] text-[#116341] flex items-center justify-center mb-4">
                <CheckCircle2Icon className="w-7 h-7" strokeWidth={1.75} />
              </div>
              <h3 className="text-lg font-semibold tracking-[-0.02em] text-[#0f0e0d]">
                Order placed successfully!
              </h3>
              {successOrder.paymentMethod === "cash_on_delivery" && (
                <p className="text-sm text-[#787574] mt-1 tabular-nums">
                  You&apos;ll pay {formatNaira(Number(successOrder.total))} on
                  delivery.
                </p>
              )}
              {successOrder.reference && (
                <p className="text-sm text-[#787574] mt-1 tabular-nums break-all">
                  Reference: {successOrder.reference}
                </p>
              )}
              <p className="text-sm font-medium text-[#0f0e0d] mt-1 tabular-nums">
                Total: {formatNaira(Number(successOrder.total))}
              </p>
              {successOrder.invoiceUrl && (
                <a
                  href={successOrder.invoiceUrl}
                  className="mt-3 min-h-[40px] px-4 inline-flex items-center justify-center text-sm font-medium text-[#BC5633] underline-offset-2 hover:underline"
                >
                  View invoice
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mt-4 w-full sm:w-auto h-11 min-h-[44px] px-6 rounded-full font-medium text-white bg-[#BC5633] hover:bg-[#A34828] active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#BC5633] focus-visible:ring-offset-2"
              >
                Continue shopping
              </button>
            </div>
          ) : (
            <>
              {step === "review" && (
                <CartReviewStep
                  items={calculatedItems}
                  onUpdateQuantity={updateQuantity}
                  onRemove={removeFromCart}
                  subtotal={subtotal}
                  discount={discount}
                  total={total}
                  couponCode={couponCode}
                  onCouponCodeChange={setCouponCode}
                  onApplyCoupon={applyCoupon}
                  coupon={coupon}
                  couponError={couponError}
                  couponLoading={couponLoading}
                  onNext={() => {
                    if (oncePerSession("checkout_start")) {
                      trackStoreEvent("CHECKOUT_START", {
                        metadata: { items: cart.length },
                        pixel: {
                          value: total,
                          numItems: cart.length,
                          currency: "NGN",
                        },
                      });
                    }
                    setStep("purchase");
                  }}
                />
              )}

              {step === "purchase" && (
                <PurchaseInfoStep
                  customer={customer}
                  delivery={delivery}
                  deliveryAreas={deliveryAreas || []}
                  deliveryLoading={deliveryLoading}
                  onChangeCustomer={(patch) =>
                    setCustomer((prev) => ({ ...prev, ...patch }))
                  }
                  onChangeDelivery={(patch) =>
                    setDelivery((prev) => ({ ...prev, ...patch }))
                  }
                  onNext={handleCustomerNext}
                  onBack={() => setStep("review")}
                />
              )}

              {step === "extra" && (
                <ExtraInfoStep
                  orderNotes={orderNotes}
                  onChange={setOrderNotes}
                  onNext={() => setStep("summary")}
                  onBack={() => setStep("purchase")}
                />
              )}

              {step === "summary" && (
                <OrderSummaryStep
                  subtotal={subtotal}
                  deliveryFee={deliveryFee}
                  discount={discount}
                  total={total}
                  customer={customer}
                  orderNotes={orderNotes}
                  items={calculatedItems}
                  delivery={delivery}
                  deliveryAreaLabel={selectedArea?.label ?? null}
                  storeName={storeName}
                  whatsappPhone={whatsappPhone}
                  configLoading={configLoading}
                  paymentMethod={paymentMethod}
                  onlinePaymentsEnabled={onlinePaymentsEnabled}
                  submitting={busy}
                  onPaymentMethodChange={setPaymentMethod}
                  onBack={() => setStep("extra")}
                  onPayOnline={handlePayOnline}
                  onPlacePodOrder={handlePlacePodOrder}
                />
              )}
            </>
          )}
        </div>

        {notice && (
          <div className="px-4 sm:px-5 pb-2 shrink-0">
            <p className="rounded-[10px] bg-[#fdf6e7] border border-[#ebd5a7] px-3 py-2 text-xs text-[#854d0e] text-center">
              {notice}
            </p>
          </div>
        )}

        {error && (
          <div className="px-4 sm:px-5 pb-3 shrink-0">
            <p
              role="alert"
              className="rounded-[10px] bg-[#fdeeee] border border-[#f3c2be] px-3 py-2 text-xs text-[#b42318] text-center"
            >
              {error}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
