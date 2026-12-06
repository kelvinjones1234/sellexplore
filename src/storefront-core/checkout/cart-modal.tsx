"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2Icon, Loader2Icon, XIcon } from "@/src/components/icons";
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
  createBachsCheckoutAction,
  createCheckoutCustomerAction,
  createOrderAction,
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
    useState<PaymentMethodOption>("online");
  const [onlinePaymentsEnabled, setOnlinePaymentsEnabled] = useState(true);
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
          if (res.success) {
            setDeliveryAreas(res.areas);
            setOnlinePaymentsEnabled(res.onlinePaymentsEnabled);
            if (!res.onlinePaymentsEnabled) {
              setPaymentMethod("cash_on_delivery");
            }
          } else {
            setDeliveryAreas([]);
            setOnlinePaymentsEnabled(false);
            setPaymentMethod("cash_on_delivery");
          }
        }
      } catch {
        if (!cancelled) {
          setDeliveryAreas([]);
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

  // Hosted Bachs Connect Direct Charge redirect flow:
  // Creates the pending Order + Payment row, generates a Bachs Checkout
  // Session acting as the vendor (X-Account-Id), and redirects the buyer to
  // the hosted Bachs checkout URL. Payment confirmation is driven strictly by
  // the Bachs webhook.
  const handlePayOnline = async () => {
    if (!customerId) {
      setError("Missing customer information.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await createBachsCheckoutAction({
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
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-[var(--color-bg-surface)] rounded-3xl w-full max-w-lg mx-auto shadow-xl max-h-[80vh] flex flex-col animate-in fade-in-0 zoom-in-95 relative overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-default)]">
          <div>
            <h2 className="text-base font-semibold">{STEP_LABELS[step]}</h2>
            <div className="flex gap-1.5 mt-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-[width,background-color] ${
                    i <= stepIndex
                      ? "w-6 bg-[var(--color-brand-primary)]"
                      : "w-3 bg-[var(--color-border-strong)]"
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--color-bg-secondary)] border border-[var(--color-border-strong)]"
            aria-label="Close cart"
          >
            <XIcon className="w-[18px] h-[18px]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {successOrder ? (
            <div className="flex flex-col items-center py-8 text-center">
              <CheckCircle2Icon className="text-emerald-600 mb-4 w-14 h-14" />
              <h3 className="text-lg font-semibold">
                Order placed successfully!
              </h3>
              {successOrder.paymentMethod === "cash_on_delivery" && (
                <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                  You&apos;ll pay {formatNaira(Number(successOrder.total))} on
                  delivery.
                </p>
              )}
              {successOrder.reference && (
                <p className="text-sm text-[var(--color-text-secondary)] mt-1 tabular-nums">
                  Reference: {successOrder.reference}
                </p>
              )}
              <p className="text-sm text-[var(--color-text-secondary)] mt-1 tabular-nums">
                Total: {formatNaira(Number(successOrder.total))}
              </p>
              {successOrder.invoiceUrl && (
                <a
                  href={successOrder.invoiceUrl}
                  className="mt-3 text-sm font-medium text-[var(--color-brand-primary)] underline-offset-2 hover:underline"
                >
                  View invoice
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="mt-6 px-6 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 active:scale-[0.96] transition-[opacity,transform]"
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
          <div className="px-5 pb-1">
            <p className="text-xs text-amber-600 text-center">{notice}</p>
          </div>
        )}

        {error && (
          <div className="px-5 pb-3">
            <p className="text-sm text-red-500 text-center">{error}</p>
          </div>
        )}

        {busy && (
          <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center z-10">
            <Loader2Icon className="animate-spin text-[var(--color-brand-primary)] w-7 h-7" />
          </div>
        )}
      </div>
    </div>
  );
}
