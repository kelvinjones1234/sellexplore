"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2Icon, Loader2Icon, XIcon } from "@/src/components/icons";
import { useCart } from "@/src/context/CartContext";
import { formatNaira } from "../../../shared/product";
import { getPublicDeliveryAreasAction } from "@/src/actions/publicStoreActions";
import {
  applyCouponAction,
  createCheckoutCustomerAction,
  createOrderAction,
  linkOrderToPaymentAction,
  verifyPaymentAction,
} from "@/src/actions/checkout.actions";
import { initializeCheckoutPaymentAction } from "@/src/actions/payment.actions";
import { 
  CalculatedCartItem,
  CheckoutStep,
  CouponData,
  CustomerForm,
  DeliveryForm,
  DeliveryOption,
  OrderResult,
} from "./types";
import CartReviewStep from "./CartReviewStep";
import PurchaseInfoStep from "./PurchaseInfoStep";
import ExtraInfoStep from "./ExtraInfoStep";
import OrderSummaryStep from "./OrderSummaryStep";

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
  const { cart, removeFromCart, updateQuantity, clearCart } = useCart();

  const [step, setStep] = useState<CheckoutStep>("review");
  const [customer, setCustomer] = useState<CustomerForm>(EMPTY_CUSTOMER);
  const [delivery, setDelivery] = useState<DeliveryForm>(EMPTY_DELIVERY);
  const [orderNotes, setOrderNotes] = useState("");

  const [coupon, setCoupon] = useState<CouponData | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);

  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryOption[] | null>(
    null,
  );

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<OrderResult | null>(null);
  const [pendingOrder, setPendingOrder] = useState<OrderResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !storeSlug) return;
    
    let cancelled = false;

    const fetchDeliveryAreas = async () => {
      try {
        const res = await getPublicDeliveryAreasAction(storeSlug);
        if (!cancelled) {
          if (res.success && res.areas) {
            setDeliveryAreas(res.areas);
          } else {
            setDeliveryAreas([]);
          }
        }
      } catch (err) {
        if (!cancelled) setDeliveryAreas([]);
      }
    };

    fetchDeliveryAreas();

    return () => {
      cancelled = true;
    };
  }, [isOpen, storeSlug]);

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

  const buildOrderInput = (reference?: string) => ({
    storeSlug,
    items: cart.map((i) => ({
      id: i.id,
      option: i.selectedOption || undefined,
      quantity: i.quantity,
      price: i.price,
      discountPrice: i.discount_price,
    })),
    customerId: customerId as string,
    deliveryAreaId:
      delivery.recipientType === "home" && delivery.deliveryAreaId
        ? delivery.deliveryAreaId
        : undefined,
    couponId: coupon?.id,
    recipientType: delivery.recipientType,
    orderNotes: orderNotes || undefined,
    reference,
  });

  // Order-first checkout: the order is created (and the seller's WhatsApp
  // alert fires) BEFORE the Paystack payment is initialized, so a payment
  // hiccup can never prevent the order notification.
  const handleInitializePayment = async () => {
    if (!customerId) throw new Error("Missing customer information.");

    if (!pendingOrder) {
      const order = await createOrderAction(buildOrderInput());
      setPendingOrder(order);
    }

    const res = await initializeCheckoutPaymentAction({
      storeSlug,
      email: customer.email || "customer@example.com",
      amount: total,
      metadata: {
        custom_fields: [
          { display_name: "Name", variable_name: "name", value: customer.name },
          { display_name: "Phone", variable_name: "phone", value: customer.phone },
          {
            display_name: "Address",
            variable_name: "address",
            value: customer.address,
          },
        ],
      },
    });
    if (!res.success) throw new Error(res.error);
    return res.reference;
  };

  const handlePaymentSuccess = async (reference: string) => {
    setBusy(true);
    setError("");
    try {
      // The order was already created up-front; link this payment to it and
      // reconcile. Falls back to the original create-then-pay flow if the
      // order wasn't created first (e.g. legacy callers).
      let order = pendingOrder;
      if (!order) {
        order = await createOrderAction(buildOrderInput(reference));
      } else if (reference) {
        await linkOrderToPaymentAction(order.id, reference);
      }
      setSuccessOrder(order);
      setPendingOrder(null);
      if (reference) {
        await verifyPaymentAction(reference);
      }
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
            <h2 className="text-base font-semibold">
              {STEP_LABELS[step]}
            </h2>
            <div className="flex gap-1.5 mt-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1 rounded-full transition-all ${
                    i <= stepIndex
                      ? "w-6 bg-[var(--color-brand-primary)]"
                      : "w-3 bg-[var(--color-border-strong)]"
                  }`}
                />
              ))}
            </div>
          </div>
          <button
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
              <CheckCircle2Icon
                className="text-green-500 mb-4 w-14 h-14"
              />
              <h3 className="text-lg font-semibold">
                Order placed successfully!
              </h3>
              {successOrder.reference && (
                <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                  Reference: {successOrder.reference}
                </p>
              )}
              <p className="text-sm text-[var(--color-text-secondary)] mt-1">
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
                onClick={onClose}
                className="mt-6 px-6 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90"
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
                  deliveryFee={deliveryFee}
                  discount={discount}
                  total={total}
                  couponCode={couponCode}
                  onCouponCodeChange={setCouponCode}
                  onApplyCoupon={applyCoupon}
                  coupon={coupon}
                  couponError={couponError}
                  couponLoading={couponLoading}
                  onNext={() => setStep("purchase")}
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
                  onBack={() => setStep("extra")}
                  onPaymentSuccess={handlePaymentSuccess}
                  onPaymentClose={() => setError("")}
                  onPaymentError={(message) =>
                    setError(message)
                  }
                  onInitializePayment={handleInitializePayment}
                />
              )}
            </>
          )}
        </div>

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