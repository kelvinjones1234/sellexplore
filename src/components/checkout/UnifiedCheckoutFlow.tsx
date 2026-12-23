"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  CreditCardIcon,
  EditIcon,
  Loader2Icon,
  LockIcon,
  MessageCircleIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  TagIcon,
  XIcon,
} from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";
import { useStorefrontCheckout } from "@/src/components/checkout/StorefrontCheckoutProvider";
import {
  CHECKOUT_FLOATING_FIELD_STYLE,
  formatCheckoutNaira,
} from "@/src/components/checkout/checkout-ui-utils";
import { useStorefrontHref } from "@/src/context/storefront-routing-context";
import {
  buildWhatsAppOrderMessage,
  composeCustomerDeliveryAddress,
  computeCheckoutTotalsKobo,
  NIGERIAN_STATES,
} from "@/src/lib/checkout/order-confirmation-helpers";
import {
  parseNigerianPhone,
  validateCheckoutForm,
  validateField,
  type CheckoutFieldErrors,
  type CheckoutFormField,
  type CheckoutFormValues,
} from "@/src/lib/checkout/validation";
import {
  applyCouponAction,
  createCheckoutCustomerAction,
  createOrderAction,
  createPaystackCheckoutAction,
} from "@/src/actions/checkout.actions";
import { refreshCartPricesAction } from "@/src/actions/public-store.actions";
import { buildWhatsAppShareUrl } from "@/src/lib/whatsapp";
import {
  linkOrderAttribution,
  oncePerSession,
  trackPurchaseEvent,
  trackStoreEvent,
} from "@/src/storefront-core/analytics/track";
import type {
  CouponData,
  OrderItemInput,
} from "@/src/storefront-core/checkout/checkout.types";

export interface UnifiedCheckoutStoreInfo {
  id: string;
  slug: string;
  name: string;
  logo: string | null;
}

export interface UnifiedCheckoutAreaOption {
  id: string;
  label: string;
  fee: number;
}

export interface UnifiedCheckoutInitialConfig {
  onlinePaymentsEnabled: boolean;
  whatsappPhone: string | null;
  areas: UnifiedCheckoutAreaOption[];
}

import {
  DEFAULT_STOREFRONT_SURFACE_COPY,
  type StorefrontSurfaceCopy,
} from "@/src/templates/storefront-surface-settings";

export interface UnifiedCheckoutFlowProps {
  store: UnifiedCheckoutStoreInfo;
  initialConfig: UnifiedCheckoutInitialConfig;
  surfaceCopy?: Partial<StorefrontSurfaceCopy>;
}

type CheckoutFlowStep = "details" | "payment";
type PaymentChoice = "online" | "whatsapp_pod";
type SubmitStage =
  | null
  | "verifying_stock"
  | "creating_order"
  | "opening_paystack"
  | "opening_whatsapp";

interface StockConflictEntry {
  lineKey: string;
  productId: string;
  name: string;
  requested: number;
  available: number;
}

interface SubmissionBannerState {
  kind: "stock" | "error";
  message: string;
  conflicts?: StockConflictEntry[];
}

const INITIAL_FORM_VALUES: CheckoutFormValues = {
  fullName: "",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "Lagos",
  deliveryNote: "",
};

const SUBMIT_STAGE_LABELS: Record<Exclude<SubmitStage, null>, string> = {
  verifying_stock: "Verifying stock...",
  creating_order: "Creating order...",
  opening_paystack: "Opening secure checkout...",
  opening_whatsapp: "Opening WhatsApp...",
};

export function UnifiedCheckoutFlow({
  store,
  initialConfig,
  surfaceCopy: surfaceCopyProp,
}: UnifiedCheckoutFlowProps) {
  const router = useRouter();
  const resolveHref = useStorefrontHref(store.slug);
  const storeHomeHref = resolveHref("/");
  const surfaceCopy = {
    ...DEFAULT_STOREFRONT_SURFACE_COPY,
    ...surfaceCopyProp,
  };

  const { items, itemCount, subtotalKobo, updateQty, removeItem, clearCart } =
    useStorefrontCheckout();

  const [step, setStep] = useState<CheckoutFlowStep>("details");
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);

  const [values, setValues] = useState<CheckoutFormValues>(INITIAL_FORM_VALUES);
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const [deliveryAreaId, setDeliveryAreaId] = useState<string>(() =>
    initialConfig.areas.length === 1 ? initialConfig.areas[0].id : "",
  );
  const [deliveryAreaError, setDeliveryAreaError] = useState<string | null>(
    null,
  );

  const [onlinePaymentsEnabled, setOnlinePaymentsEnabled] = useState(
    initialConfig.onlinePaymentsEnabled,
  );
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>(() =>
    initialConfig.onlinePaymentsEnabled ? "online" : "whatsapp_pod",
  );

  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponData | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const [submitStage, setSubmitStage] = useState<SubmitStage>(null);
  const [banner, setBanner] = useState<SubmissionBannerState | null>(null);
  const [orderCompleted, setOrderCompleted] = useState(false);

  const submittingRef = useRef(false);
  const trackedCheckoutRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const paymentSectionRef = useRef<HTMLDivElement>(null);

  const summaryRegionId = useId();
  const isSubmitting = submitStage !== null;
  const hasAreas = initialConfig.areas.length > 0;

  const selectedArea = useMemo(
    () =>
      initialConfig.areas.find((area) => area.id === deliveryAreaId) ?? null,
    [initialConfig.areas, deliveryAreaId],
  );

  const totals = useMemo(
    () =>
      computeCheckoutTotalsKobo({
        subtotalKobo,
        discountAmountNaira: appliedCoupon?.discount_amount ?? null,
        discountPercentage: appliedCoupon?.discount_percentage ?? null,
        deliveryFeeNaira: selectedArea?.fee ?? 0,
      }),
    [subtotalKobo, appliedCoupon, selectedArea],
  );

  const effectivePaymentChoice: PaymentChoice =
    onlinePaymentsEnabled && paymentChoice === "online"
      ? "online"
      : "whatsapp_pod";

  const phoneParsed = useMemo(
    () => parseNigerianPhone(values.phone),
    [values.phone],
  );

  useEffect(() => {
    if (trackedCheckoutRef.current || items.length === 0) return;
    trackedCheckoutRef.current = true;
    if (oncePerSession("checkout_start")) {
      trackStoreEvent("CHECKOUT_START", {
        metadata: { items: itemCount },
        pixel: {
          value: totals.total,
          numItems: itemCount,
          currency: "NGN",
        },
      });
    }
  }, [items.length, itemCount, totals.total]);

  const focusField = (key: CheckoutFormField | "deliveryAreaId") => {
    const el = formRef.current?.querySelector<HTMLElement>(
      `[name="${key}"], #co-${key}`,
    );
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      el.focus({ preventScroll: true });
    }, 180);
  };

  const handleFieldChange = (field: CheckoutFormField, nextValue: string) => {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      const nextErr = validateField(field, nextValue);
      if (!nextErr) {
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy[field];
          return copy;
        });
      }
    }
  };

  const handleFieldBlur = (field: CheckoutFormField) => {
    const current = values[field] ?? "";
    const fieldError = validateField(field, current);
    setErrors((prev) => {
      if (!fieldError) {
        if (!prev[field]) return prev;
        const copy = { ...prev };
        delete copy[field];
        return copy;
      }
      return { ...prev, [field]: fieldError };
    });
  };

  const handleContinueToPayment = (event?: React.FormEvent) => {
    event?.preventDefault();
    setBanner(null);

    const validation = validateCheckoutForm(values);
    const missingArea = hasAreas && !deliveryAreaId;

    setErrors(validation.errors);
    setDeliveryAreaError(
      missingArea
        ? "Select a delivery zone to calculate your delivery fee"
        : null,
    );

    if (!validation.valid || missingArea) {
      if (validation.firstInvalidField) {
        const areaComesBeforeAddress =
          missingArea &&
          (validation.firstInvalidField === "address" ||
            validation.firstInvalidField === "city" ||
            validation.firstInvalidField === "state" ||
            validation.firstInvalidField === "deliveryNote");

        focusField(
          areaComesBeforeAddress
            ? "deliveryAreaId"
            : validation.firstInvalidField,
        );
      } else if (missingArea) {
        focusField("deliveryAreaId");
      }
      return;
    }

    setStep("payment");
    window.setTimeout(() => {
      paymentSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 60);
  };

  const handleApplyCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = couponCode.trim();
    if (!cleaned || couponLoading) return;

    setCouponLoading(true);
    setCouponError(null);
    try {
      const coupon = await applyCouponAction(store.slug, cleaned);
      setAppliedCoupon(coupon);
      setCouponCode(coupon.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(
        err instanceof Error ? err.message : "Could not apply promo code.",
      );
    } finally {
      setCouponLoading(false);
    }
  };

  const handleResolveStockConflicts = (conflicts: StockConflictEntry[]) => {
    for (const conflict of conflicts) {
      if (conflict.available <= 0) {
        removeItem(conflict.lineKey);
      } else {
        updateQty(conflict.lineKey, conflict.available);
      }
    }
    setBanner(null);
  };

  const handlePlaceOrder = async () => {
    if (submittingRef.current || items.length === 0) return;

    const validation = validateCheckoutForm(values);
    const missingArea = hasAreas && !deliveryAreaId;
    if (!validation.valid || missingArea) {
      setErrors(validation.errors);
      setDeliveryAreaError(
        missingArea
          ? "Select a delivery zone to calculate your delivery fee"
          : null,
      );
      setStep("details");
      if (validation.firstInvalidField) {
        focusField(validation.firstInvalidField);
      } else if (missingArea) {
        focusField("deliveryAreaId");
      }
      return;
    }

    submittingRef.current = true;
    setBanner(null);
    setSubmitStage("verifying_stock");

    try {
      // 1. Live stock & availability verification
      const stockRes = await refreshCartPricesAction(
        store.slug,
        items.map((item) => ({
          id: item.productId,
          selectedOption: item.variantName || "default",
        })),
      );

      if (!stockRes.success) {
        setBanner({
          kind: "error",
          message:
            stockRes.error ||
            "Could not verify item availability. Please try again.",
        });
        setSubmitStage(null);
        submittingRef.current = false;
        return;
      }

      const freshMap = new Map(
        stockRes.items.map((entry) => [entry.id, entry]),
      );
      const totalRequestedByProduct = new Map<string, number>();
      for (const item of items) {
        totalRequestedByProduct.set(
          item.productId,
          (totalRequestedByProduct.get(item.productId) ?? 0) + item.quantity,
        );
      }

      const conflicts: StockConflictEntry[] = [];
      for (const item of items) {
        const fresh = freshMap.get(item.productId);
        const totalRequested =
          totalRequestedByProduct.get(item.productId) ?? item.quantity;
        if (!fresh || !fresh.available || fresh.quantity <= 0) {
          conflicts.push({
            lineKey: item.lineKey,
            productId: item.productId,
            name: item.name,
            requested: item.quantity,
            available: 0,
          });
        } else if (fresh.quantity < totalRequested) {
          conflicts.push({
            lineKey: item.lineKey,
            productId: item.productId,
            name: item.name,
            requested: totalRequested,
            available: fresh.quantity,
          });
        }
      }

      if (conflicts.length > 0) {
        const firstConflict = conflicts[0];
        const summaryMsg =
          firstConflict.available <= 0
            ? `"${firstConflict.name}" just went out of stock.`
            : `Only ${firstConflict.available} left of "${firstConflict.name}" (you have ${firstConflict.requested} in your bag).`;
        setBanner({
          kind: "stock",
          message: summaryMsg,
          conflicts,
        });
        setSubmitStage(null);
        submittingRef.current = false;
        return;
      }

      // 2. Persist guest customer & order
      setSubmitStage("creating_order");
      const fullAddress = composeCustomerDeliveryAddress(validation.normalized);

      const { customer } = await createCheckoutCustomerAction({
        storeSlug: store.slug,
        name: validation.normalized.fullName,
        phone: validation.normalized.phone,
        email: validation.normalized.email || undefined,
        address: fullAddress,
      });

      const orderItemsPayload: OrderItemInput[] = items.map((item) => ({
        id: item.productId,
        option: item.variantName || undefined,
        quantity: item.quantity,
        price: item.originalPrice,
        discountPrice:
          item.unitPrice < item.originalPrice ? item.unitPrice : null,
      }));

      if (effectivePaymentChoice === "online") {
        const res = await createPaystackCheckoutAction({
          storeSlug: store.slug,
          items: orderItemsPayload,
          customerId: customer.id,
          deliveryAreaId: deliveryAreaId || undefined,
          couponId: appliedCoupon?.id,
          recipientType: "home",
          orderNotes: validation.normalized.deliveryNote || undefined,
        });

        if (!res.success) {
          if (res.code === "STORE_ONLINE_PAYMENTS_NOT_CONFIGURED") {
            setOnlinePaymentsEnabled(false);
            setPaymentChoice("whatsapp_pod");
          }
          setBanner({
            kind: "error",
            message: res.error,
          });
          setSubmitStage(null);
          submittingRef.current = false;
          return;
        }

        setSubmitStage("opening_paystack");
        linkOrderAttribution(res.orderId);
        window.location.assign(res.checkoutUrl);
        return;
      }

      // WhatsApp / Pay on Delivery order
      const order = await createOrderAction({
        storeSlug: store.slug,
        items: orderItemsPayload,
        customerId: customer.id,
        deliveryAreaId: deliveryAreaId || undefined,
        couponId: appliedCoupon?.id,
        recipientType: "home",
        orderNotes: validation.normalized.deliveryNote || undefined,
        paymentMethod: "cash_on_delivery",
      });

      setSubmitStage("opening_whatsapp");
      linkOrderAttribution(order.id);
      trackPurchaseEvent({
        orderId: order.id,
        value: Number(order.total) || totals.total,
        currency: "NGN",
        numItems: itemCount,
      });

      const orderRef = order.reference || order.id;

      if (initialConfig.whatsappPhone) {
        trackStoreEvent("WHATSAPP_CLICK", {
          metadata: {
            source: "unified_checkout",
            orderId: order.id,
            total: Number(order.total) || totals.total,
          },
        });
        const waText = buildWhatsAppOrderMessage({
          storeName: store.name,
          orderRef,
          items,
          subtotal: totals.subtotal,
          discount: totals.discount,
          deliveryFee: totals.deliveryFee,
          total: totals.total,
          deliveryAreaLabel: selectedArea?.label ?? null,
          customerName: validation.normalized.fullName,
          customerPhone: validation.normalized.phone,
          deliveryAddress: fullAddress,
          deliveryNote: validation.normalized.deliveryNote,
        });
        const waUrl = buildWhatsAppShareUrl(
          initialConfig.whatsappPhone,
          waText,
        );
        window.open(waUrl, "_blank", "noopener,noreferrer");
      }

      setOrderCompleted(true);
      clearCart();

      const tokenQuery = order.statusToken
        ? `?token=${encodeURIComponent(order.statusToken)}`
        : "";
      router.push(
        resolveHref(`/order/${encodeURIComponent(orderRef)}${tokenQuery}`),
      );
    } catch (err) {
      setBanner({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : "Something went wrong while placing your order. Your details are saved—please try again.",
      });
      setSubmitStage(null);
      submittingRef.current = false;
    }
  };

  const formattedAddressSummary = useMemo(() => {
    const parts = [
      values.address.trim(),
      values.city.trim(),
      values.state.trim(),
    ].filter(Boolean);
    return parts.join(", ");
  }, [values.address, values.city, values.state]);

  const areaSelectOptions = useMemo(
    () =>
      initialConfig.areas.map((area) => ({
        value: area.id,
        label: `${area.label} — ${
          area.fee > 0 ? formatCheckoutNaira(area.fee) : "Free"
        }`,
      })),
    [initialConfig.areas],
  );

  const stateSelectOptions = useMemo(
    () =>
      NIGERIAN_STATES.map((stateName) => ({
        value: stateName,
        label: stateName,
      })),
    [],
  );

  const primaryCtaLabel = isSubmitting
    ? SUBMIT_STAGE_LABELS[submitStage!]
    : surfaceCopy.checkoutPlaceOrderLabel
      ? surfaceCopy.checkoutPlaceOrderLabel
      : effectivePaymentChoice === "online"
        ? `Pay ${formatCheckoutNaira(totals.total)}`
        : initialConfig.whatsappPhone
          ? "Complete Order on WhatsApp"
          : `Place Order · ${formatCheckoutNaira(totals.total)}`;

  const renderOrderSummaryContent = () => (
    <div className="space-y-4">
      <ul className="divide-y divide-[#EBEBEB]">
        {items.map((item) => {
          const lineTotal =
            (Math.round(item.unitPrice * 100) * item.quantity) / 100;
          return (
            <li
              key={item.lineKey}
              className="py-3 first:pt-0 last:pb-0 flex items-start gap-3.5 min-w-0"
            >
              <div className="relative w-14 h-14 shrink-0">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#F4F5F7] border border-[#EBEBEB] flex items-center justify-center">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ShoppingBagIcon className="w-4 h-4 text-[#71717A]" />
                  )}
                </div>
                <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#111827] text-[#FFFFFF] text-[10px] font-semibold tabular-nums flex items-center justify-center border border-[#FFFFFF]">
                  {item.quantity}
                </span>
              </div>

              <div className="flex-1 min-w-0 pt-0.5">
                <p className="text-[13px] font-medium text-[#111827] leading-snug line-clamp-2 break-words">
                  {item.name}
                </p>
                {item.variantName && (
                  <span className="mt-1 inline-block px-2 py-0.5 rounded-md bg-[#F4F5F7] text-[#52525B] text-[11px] font-medium max-w-full truncate">
                    {item.variantName}
                  </span>
                )}
              </div>

              <span className="pt-0.5 text-[13px] font-semibold text-[#111827] tabular-nums shrink-0">
                {formatCheckoutNaira(lineTotal)}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Optional Promo Code */}
      <div className="pt-3.5 border-t border-[#EBEBEB]">
        {appliedCoupon ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] text-[12px] text-[#111827]">
            <div className="flex items-center gap-1.5 min-w-0">
              <TagIcon className="w-3.5 h-3.5 text-[#047857] shrink-0" />
              <span className="font-semibold truncate">
                Promo {appliedCoupon.code} applied
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon(null);
                setCouponCode("");
                setCouponError(null);
              }}
              aria-label="Remove promo code"
              className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-[#52525B] hover:bg-[#E5E7EB] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
            >
              <XIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : !couponOpen ? (
          <button
            type="button"
            onClick={() => setCouponOpen(true)}
            className="min-h-[34px] inline-flex items-center gap-1.5 text-[12px] font-medium text-[#52525B] hover:text-[#111827] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] rounded"
          >
            <TagIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Have a promo code?</span>
          </button>
        ) : (
          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <div className="flex items-start gap-2 min-w-0">
              <div className="flex-1 min-w-0">
                <FloatingLabelInput
                  id="co-couponCode"
                  name="couponCode"
                  type="text"
                  value={couponCode}
                  onChange={(e) => {
                    setCouponCode(e.target.value);
                    if (couponError) setCouponError(null);
                  }}
                  placeholder="Promo code"
                  aria-label="Promo code"
                  className="text-[15px] sm:text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={couponLoading || !couponCode.trim()}
                className="h-12 px-4 shrink-0 rounded-lg bg-[#111827] hover:bg-[#27272A] text-[#FFFFFF] text-[13px] font-semibold disabled:opacity-45 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
              >
                {couponLoading ? "..." : "Apply"}
              </button>
            </div>
            {couponError && (
              <p role="alert" className="text-[12px] text-[#DC2626]">
                {couponError}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Price Breakdown */}
      <dl className="pt-3.5 border-t border-[#EBEBEB] space-y-2.5 text-[13px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#52525B]">Subtotal</dt>
          <dd className="text-[#111827] font-medium tabular-nums">
            {formatCheckoutNaira(totals.subtotal)}
          </dd>
        </div>

        {totals.discount > 0 && (
          <div className="flex items-center justify-between gap-3 text-[#047857]">
            <dt>Discount</dt>
            <dd className="font-medium tabular-nums">
              -{formatCheckoutNaira(totals.discount)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <dt className="text-[#52525B] truncate">
            Delivery{selectedArea ? ` (${selectedArea.label})` : ""}
          </dt>
          <dd className="text-[#111827] font-medium tabular-nums shrink-0">
            {hasAreas && !selectedArea
              ? "Select zone"
              : totals.deliveryFee > 0
                ? formatCheckoutNaira(totals.deliveryFee)
                : "Free"}
          </dd>
        </div>

        <div className="pt-3 border-t border-[#EBEBEB] flex items-baseline justify-between gap-3">
          <dt className="text-[14px] font-semibold text-[#111827]">Total</dt>
          <dd className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-medium text-[#71717A] uppercase">
              NGN
            </span>
            <span className="text-[20px] font-semibold tracking-[-0.025em] text-[#111827] tabular-nums">
              {formatCheckoutNaira(totals.total)}
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );

  return (
    <div
      style={CHECKOUT_FLOATING_FIELD_STYLE}
      className="min-h-dvh overflow-x-clip bg-[var(--co-canvas,#F5F6F8)] text-[#111827] flex flex-col antialiased"
    >
      {/* Branded Minimal Header */}
      <header className="bg-[#FFFFFF] border-b border-[#E5E7EB]">
        <div className="mx-auto w-full max-w-[1040px] px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <Link
            href={storeHomeHref}
            className="h-9 -ml-2 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-medium text-[#52525B] hover:text-[#111827] hover:bg-[#F4F5F7] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,color,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
          >
            <ArrowLeftIcon className="w-4 h-4 shrink-0" />
            <span>Back to Store</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            {store.logo && (
              <img
                src={store.logo}
                alt={store.name}
                className="h-7 sm:h-8 w-auto max-w-[140px] sm:max-w-[180px] object-contain shrink-0"
              />
            )}
          </div>

          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4F5F7] text-[11px] font-medium text-[#52525B] shrink-0">
            <LockIcon className="w-3 h-3 shrink-0" />
            <span>Secure</span>
          </div>
        </div>

        {/* 3-Step Progress Bar */}
        <nav
          aria-label="Checkout progress"
          className="border-t border-[#F0F0F2] bg-[#FFFFFF]"
        >
          <ol className="mx-auto w-full max-w-[1040px] px-4 sm:px-6 py-2.5 flex items-center justify-between sm:justify-center sm:gap-6 text-[12px]">
            {/* Step 1: Bag (Completed) */}
            <li className="flex items-center gap-1.5 min-w-0">
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] inline-flex items-center justify-center shrink-0"
              >
                <CheckIcon className="w-3 h-3" />
              </span>
              <span className="font-medium text-[#111827] truncate">
                1. Bag
              </span>
            </li>

            <span
              aria-hidden="true"
              className="h-[2px] flex-1 max-w-10 rounded-full bg-[var(--co-brand)]"
            />

            {/* Step 2: Details */}
            <li className="flex items-center gap-1.5 min-w-0">
              {step === "payment" ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!isSubmitting) setStep("details");
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[28px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                >
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 rounded-full bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] inline-flex items-center justify-center shrink-0"
                  >
                    <CheckIcon className="w-3 h-3" />
                  </span>
                  <span className="font-medium text-[#111827] truncate">
                    2. Details
                  </span>
                </button>
              ) : (
                <>
                  <span
                    aria-current="step"
                    className="w-5 h-5 rounded-full bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] inline-flex items-center justify-center text-[11px] font-semibold tabular-nums shrink-0"
                  >
                    2
                  </span>
                  <span className="font-semibold text-[#111827] truncate">
                    2. Details
                  </span>
                </>
              )}
            </li>

            <span
              aria-hidden="true"
              className={`h-[2px] flex-1 max-w-10 rounded-full ${
                step === "payment" ? "bg-[var(--co-brand)]" : "bg-[#E5E7EB]"
              }`}
            />

            {/* Step 3: Pay */}
            <li className="flex items-center gap-1.5 min-w-0">
              <span
                aria-current={step === "payment" ? "step" : undefined}
                className={
                  step === "payment"
                    ? "w-5 h-5 rounded-full bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] inline-flex items-center justify-center text-[11px] font-semibold tabular-nums shrink-0"
                    : "w-5 h-5 rounded-full bg-[#F4F5F7] text-[#71717A] border border-[#E5E7EB] inline-flex items-center justify-center text-[11px] font-semibold tabular-nums shrink-0"
                }
              >
                3
              </span>
              <span
                className={
                  step === "payment"
                    ? "font-semibold text-[#111827] truncate"
                    : "font-medium text-[#71717A] truncate"
                }
              >
                3. Pay
              </span>
            </li>
          </ol>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-[1040px] px-4 sm:px-6 pt-5 sm:pt-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-14">
        {surfaceCopy.checkoutAnnouncement ? (
          <div className="mb-5 rounded-xl border border-[var(--co-brand-border)] bg-[#FFFFFF] px-4 py-3 text-[13px] font-medium text-[#111827] text-center">
            {surfaceCopy.checkoutAnnouncement}
          </div>
        ) : null}
        {items.length === 0 && !orderCompleted ? (
          <section className="mx-auto max-w-md rounded-2xl bg-[#FFFFFF] p-6 sm:p-8 text-center">
            <div className="w-14 h-14 mx-auto flex items-center justify-center text-[#71717A]">
              <ShoppingBagIcon className="w-12 h-12" />
            </div>
            <h1 className="mt-4 text-[18px] font-semibold tracking-[-0.025em] text-[#111827]">
              Your bag is empty
            </h1>
            <p className="mt-1.5 text-[14px] text-[#71717A] text-pretty">
              Add products from {store.name} to continue to checkout.
            </p>
            <Link
              href={storeHomeHref}
              className="mt-5 w-full sm:w-auto h-11 px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[14px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2"
            >
              <span>Back to Store</span>
            </Link>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] gap-5 lg:gap-7 items-start">
            {/* Mobile Collapsible Order Summary (<1024px) */}
            <section className="lg:hidden rounded-2xl bg-[#FFFFFF] overflow-hidden">
              <button
                type="button"
                aria-expanded={mobileSummaryOpen}
                aria-controls={summaryRegionId}
                onClick={() => setMobileSummaryOpen((prev) => !prev)}
                className="w-full min-h-[60px] px-4 py-3 flex items-center justify-between gap-3 text-left touch-manipulation active:bg-[#F4F5F7] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--co-brand-border)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-9 h-9 rounded-xl bg-[#F4F5F7] text-[#52525B] inline-flex items-center justify-center shrink-0"
                  >
                    <ShoppingBagIcon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex flex-col">
                    <span className="text-[14px] font-semibold tracking-[-0.015em] text-[#111827] leading-tight truncate">
                      Order Summary
                    </span>
                    <span className="mt-0.5 text-[12px] text-[#71717A] leading-tight tabular-nums truncate">
                      {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
                      {mobileSummaryOpen ? "Hide details" : "View details"}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827] tabular-nums">
                    {formatCheckoutNaira(totals.total)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[#F4F5F7] text-[#52525B] inline-flex items-center justify-center shrink-0"
                  >
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${
                        mobileSummaryOpen ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </div>
              </button>

              {mobileSummaryOpen && (
                <div
                  id={summaryRegionId}
                  className="px-4 pb-4 pt-3.5 border-t border-[#EBEBEB]"
                >
                  {renderOrderSummaryContent()}
                </div>
              )}
            </section>

            {/* Left Column: Step 2 (Details) & Step 3 (Payment) */}
            <div className="space-y-4 min-w-0">
              {/* Step 2: Guest Contact & Delivery Details */}
              {step === "details" ? (
                <section className="rounded-2xl bg-[#FFFFFF] px-4 py-5 sm:p-7">
                  <div className="min-w-0">
                    <h1 className="text-[18px] font-semibold tracking-[-0.025em] text-[#111827]">
                      Shipping &amp; Contact
                    </h1>
                    <p className="mt-1 text-[13px] text-[#71717A]">
                      Guest checkout — fast, no account required.
                    </p>
                  </div>

                  <form
                    ref={formRef}
                    onSubmit={handleContinueToPayment}
                    noValidate
                    className="mt-6 space-y-6"
                  >
                    {/* Section 1: Contact */}
                    <div className="space-y-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                        Contact
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <FloatingLabelInput
                          id="co-fullName"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          placeholder="Full name"
                          value={values.fullName}
                          onChange={(e) =>
                            handleFieldChange("fullName", e.target.value)
                          }
                          onBlur={() => handleFieldBlur("fullName")}
                          aria-invalid={Boolean(errors.fullName)}
                          error={errors.fullName ?? undefined}
                          className="text-[16px] sm:text-sm"
                        />

                        <div>
                          <div className="relative">
                            <FloatingLabelInput
                              id="co-phone"
                              name="phone"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder="Phone number"
                              value={values.phone}
                              onChange={(e) =>
                                handleFieldChange("phone", e.target.value)
                              }
                              onBlur={() => handleFieldBlur("phone")}
                              aria-invalid={Boolean(errors.phone)}
                              error={errors.phone ?? undefined}
                              className="pr-10 text-[16px] sm:text-sm"
                            />
                            {phoneParsed.valid && (
                              <span
                                aria-label="Valid Nigerian phone number"
                                className="absolute right-3.5 top-6 -translate-y-1/2 text-[#047857] pointer-events-none"
                              >
                                <CheckCircle2Icon className="w-4 h-4" />
                              </span>
                            )}
                          </div>
                          {!errors.phone && (
                            <p className="mt-1.5 text-[11px] text-[#71717A]">
                              Used for delivery updates &amp; rider
                              coordination.
                            </p>
                          )}
                        </div>
                      </div>

                      <FloatingLabelInput
                        id="co-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="Email address (optional)"
                        value={values.email ?? ""}
                        onChange={(e) =>
                          handleFieldChange("email", e.target.value)
                        }
                        onBlur={() => handleFieldBlur("email")}
                        aria-invalid={Boolean(errors.email)}
                        error={errors.email ?? undefined}
                        className="text-[16px] sm:text-sm"
                      />
                    </div>

                    {/* Section 2: Delivery */}
                    <div className="pt-5 border-t border-[#EBEBEB] space-y-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                        Delivery Address
                      </p>

                      {hasAreas && (
                        <FloatingLabelSelect
                          id="co-deliveryAreaId"
                          name="deliveryAreaId"
                          placeholder="Delivery zone"
                          value={deliveryAreaId}
                          onChange={(next) => {
                            const val = String(next);
                            setDeliveryAreaId(val);
                            if (deliveryAreaError && val) {
                              setDeliveryAreaError(null);
                            }
                          }}
                          options={areaSelectOptions}
                          error={deliveryAreaError}
                        />
                      )}

                      <FloatingLabelInput
                        id="co-address"
                        name="address"
                        type="text"
                        autoComplete="street-address"
                        placeholder="Street address & landmark"
                        value={values.address}
                        onChange={(e) =>
                          handleFieldChange("address", e.target.value)
                        }
                        onBlur={() => handleFieldBlur("address")}
                        aria-invalid={Boolean(errors.address)}
                        error={errors.address ?? undefined}
                        className="text-[16px] sm:text-sm"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <FloatingLabelInput
                          id="co-city"
                          name="city"
                          type="text"
                          autoComplete="address-level2"
                          placeholder="City / Area"
                          value={values.city}
                          onChange={(e) =>
                            handleFieldChange("city", e.target.value)
                          }
                          onBlur={() => handleFieldBlur("city")}
                          aria-invalid={Boolean(errors.city)}
                          error={errors.city ?? undefined}
                          className="text-[16px] sm:text-sm"
                        />

                        <FloatingLabelSelect
                          id="co-state"
                          name="state"
                          placeholder="State"
                          value={values.state}
                          onChange={(next) =>
                            handleFieldChange("state", String(next))
                          }
                          options={stateSelectOptions}
                          error={errors.state ?? null}
                        />
                      </div>

                      {surfaceCopy.checkoutShowDeliveryNote !== false ? (
                        <FloatingLabelTextarea
                          id="co-deliveryNote"
                          name="deliveryNote"
                          rows={2}
                          placeholder="Delivery note (optional)"
                          value={values.deliveryNote ?? ""}
                          onChange={(e) =>
                            handleFieldChange("deliveryNote", e.target.value)
                          }
                          onBlur={() => handleFieldBlur("deliveryNote")}
                          aria-invalid={Boolean(errors.deliveryNote)}
                          error={errors.deliveryNote ?? undefined}
                          className="text-[16px] sm:text-sm"
                        />
                      ) : null}
                    </div>

                    {/* Desktop Continue CTA */}
                    <div className="hidden lg:block pt-1">
                      <button
                        type="submit"
                        className="w-full h-12 px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[14px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2"
                      >
                        <span>Continue to Payment</span>
                      </button>
                    </div>
                  </form>
                </section>
              ) : (
                <>
                  {/* Collapsed Editable Summary Card */}
                  <section className="rounded-2xl bg-[#FFFFFF] px-3.5 py-3 sm:px-5 sm:py-4">
                    <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="w-9 h-9 rounded-xl bg-[#F4F5F7] text-[#111827] flex items-center justify-center shrink-0"
                        >
                          <CheckIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10.5px] font-medium uppercase tracking-[0.05em] text-[#71717A] leading-none">
                            Deliver To
                          </p>
                          <p className="mt-1 text-[13px] font-semibold tracking-[-0.015em] text-[#111827] leading-snug break-words">
                            {values.fullName.trim()}
                            <span className="font-normal text-[#71717A]"> · </span>
                            <span className="tabular-nums font-medium text-[#52525B]">
                              {phoneParsed.local ?? values.phone.trim()}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-[#6E6A68] break-words">
                            {formattedAddressSummary}
                          </p>
                          {selectedArea && (
                            <span className="mt-1.5 inline-block px-1.5 py-0.5 rounded bg-[#F4F5F7] text-[#52525B] text-[10.5px] leading-none font-medium">
                              {selectedArea.label}
                            </span>
                          )}
                          {values.deliveryNote?.trim() && (
                            <p className="mt-1 text-[11px] leading-snug text-[#71717A] break-words">
                              Note: {values.deliveryNote.trim()}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        aria-label="Edit delivery details"
                        onClick={() => setStep("details")}
                        className="h-9 w-9 sm:w-auto sm:px-3 shrink-0 inline-flex items-center justify-center sm:gap-1.5 rounded-xl sm:rounded-lg bg-[#F4F5F7] hover:bg-[#E5E7EB] text-[12px] font-medium text-[#111827] disabled:opacity-50 active:scale-[0.96] motion-reduce:active:scale-100 touch-manipulation transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                      >
                        <EditIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                    </div>
                  </section>

                  {/* Step 3: Payment Method Selector & Submission */}
                  <section
                    ref={paymentSectionRef}
                    className="rounded-2xl bg-[#FFFFFF] p-5 sm:p-7 space-y-5"
                  >
                    <div>
                      <h1 className="text-[18px] font-semibold tracking-[-0.025em] text-[#111827]">
                        Choose Payment Method
                      </h1>
                      <p className="mt-1 text-[13px] text-[#71717A]">
                        Select how you would like to complete your order.
                      </p>
                    </div>

                    <div
                      role="radiogroup"
                      aria-label="Payment method"
                      className="space-y-2.5"
                    >
                      {onlinePaymentsEnabled && (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={effectivePaymentChoice === "online"}
                          disabled={isSubmitting}
                          onClick={() => {
                            setPaymentChoice("online");
                            setBanner(null);
                          }}
                          className={`w-full min-h-[56px] px-3.5 py-3 rounded-xl text-left flex items-center gap-3 touch-manipulation transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] ${
                            effectivePaymentChoice === "online"
                              ? "bg-[#FFFFFF] border border-[var(--co-brand-border)] ring-1 ring-[var(--co-brand-border)]"
                              : "bg-[#FFFFFF] border border-[#E5E7EB] hover:bg-[#F9FAFB]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-9 h-9 rounded-xl bg-[#F4F5F7] flex items-center justify-center shrink-0 ${
                              effectivePaymentChoice === "online"
                                ? "text-[#111827]"
                                : "text-[#52525B]"
                            }`}
                          >
                            <CreditCardIcon className="w-4 h-4" />
                          </span>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[13px] font-semibold tracking-[-0.015em] text-[#111827] leading-tight">
                                Pay Online
                              </span>
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FFFFFF] border border-[#E5E7EB] text-[10px] leading-none font-medium text-[#52525B] shrink-0">
                                <LockIcon className="w-2.5 h-2.5 shrink-0" />
                                <span>Paystack</span>
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11.5px] leading-snug text-[#6E6A68] text-pretty">
                              Card, bank transfer, or USSD — instant confirmation.
                            </p>
                          </div>

                          <span
                            aria-hidden="true"
                            className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 border ${
                              effectivePaymentChoice === "online"
                                ? "bg-[var(--co-brand)] border-[var(--co-brand-border)] text-[var(--co-brand-fg)]"
                                : "bg-[#FFFFFF] border-[#D4D4D8]"
                            }`}
                          >
                            {effectivePaymentChoice === "online" && (
                              <span className="w-2 h-2 rounded-full bg-current" />
                            )}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        role="radio"
                        aria-checked={effectivePaymentChoice === "whatsapp_pod"}
                        disabled={isSubmitting}
                        onClick={() => {
                          setPaymentChoice("whatsapp_pod");
                          setBanner(null);
                        }}
                        className={`w-full min-h-[56px] px-3.5 py-3 rounded-xl text-left flex items-center gap-3 touch-manipulation transition-[border-color,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] ${
                          effectivePaymentChoice === "whatsapp_pod"
                            ? "bg-[#FFFFFF] border border-[var(--co-brand-border)] ring-1 ring-[var(--co-brand-border)]"
                            : "bg-[#FFFFFF] border border-[#E5E7EB] hover:bg-[#F9FAFB]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-9 h-9 rounded-xl bg-[#F4F5F7] text-[#047857] flex items-center justify-center shrink-0"
                        >
                          <MessageCircleIcon className="w-4 h-4" />
                        </span>

                        <div className="flex-1 min-w-0">
                          <span className="block text-[13px] font-semibold tracking-[-0.015em] text-[#111827] leading-tight">
                            WhatsApp / Pay on Delivery
                          </span>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-[#6E6A68] text-pretty">
                            {initialConfig.whatsappPhone
                              ? "Order is saved and opens in the store's WhatsApp chat."
                              : "Order is saved now; pay cash or transfer on delivery."}
                          </p>
                        </div>

                        <span
                          aria-hidden="true"
                          className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 border ${
                            effectivePaymentChoice === "whatsapp_pod"
                              ? "bg-[var(--co-brand)] border-[var(--co-brand-border)] text-[var(--co-brand-fg)]"
                              : "bg-[#FFFFFF] border-[#D4D4D8]"
                          }`}
                        >
                          {effectivePaymentChoice === "whatsapp_pod" && (
                            <span className="w-2 h-2 rounded-full bg-current" />
                          )}
                        </span>
                      </button>
                    </div>

                    {/* Stock-Conflict or Network-Error Recovery Banner */}
                    {banner && (
                      <div
                        role="alert"
                        className="rounded-xl bg-[#F4F5F7] border border-[#E5E7EB] p-3.5 text-[#111827] space-y-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <AlertCircleIcon className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12.5px] font-semibold text-[#DC2626]">
                              {banner.kind === "stock"
                                ? "Stock availability changed"
                                : "Could not complete order"}
                            </p>
                            <p className="mt-0.5 text-[12px] text-[#52525B] text-pretty">
                              {banner.message}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {banner.kind === "stock" &&
                            banner.conflicts &&
                            banner.conflicts.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleResolveStockConflicts(banner.conflicts!)
                                }
                                className="h-10 px-4 rounded-xl bg-[#FFFFFF] border border-[#E5E7EB] text-[#111827] text-[13px] font-semibold hover:bg-[#EBEBEB] active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                              >
                                Update Bag Quantities
                              </button>
                            )}
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handlePlaceOrder}
                            className="h-10 px-4 inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] text-[#FFFFFF] text-[13px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
                          >
                            <RefreshCwIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>Retry</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Desktop Submit CTA */}
                    <div className="hidden lg:block pt-1">
                      <button
                        type="button"
                        disabled={isSubmitting || items.length === 0}
                        onClick={handlePlaceOrder}
                        className="w-full h-12 px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:opacity-70 text-[14px] font-semibold tabular-nums active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)] focus-visible:ring-offset-2"
                      >
                        {isSubmitting ? (
                          <Loader2Icon className="w-4 h-4 animate-spin shrink-0" />
                        ) : effectivePaymentChoice === "online" ? (
                          <LockIcon className="w-4 h-4 shrink-0" />
                        ) : (
                          <MessageCircleIcon className="w-4 h-4 shrink-0" />
                        )}
                        <span className="truncate">{primaryCtaLabel}</span>
                      </button>
                    </div>
                  </section>
                </>
              )}
            </div>

            {/* Pinned Desktop Right Column (>=1024px) */}
            <aside className="hidden lg:block lg:sticky lg:top-6 rounded-2xl bg-[#FFFFFF] p-6">
              <div className="flex items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[#EBEBEB]">
                <h2 className="text-[15px] font-semibold tracking-[-0.02em] text-[#111827]">
                  Order Summary
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#F4F5F7] text-[#52525B] text-[12px] font-medium tabular-nums">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              </div>
              {renderOrderSummaryContent()}
            </aside>
          </div>
        )}

        {/* Subtle Trust Footer */}
        <footer className="mt-10 pt-4 flex items-center justify-center gap-1.5 text-[12px] text-[#71717A]">
          <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Storefront by</span>
          <RiffLogo variant="orange" className="h-[18px] w-auto" alt="Riff" />
        </footer>
      </main>

      {/* Sticky Mobile Bottom Action Bar (<1024px) */}
      {items.length > 0 && !orderCompleted && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF] border-t border-[#E5E7EB] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-lg flex items-center gap-3">
            {step === "details" ? (
              <button
                type="button"
                onClick={() => handleContinueToPayment()}
                className="flex-1 min-w-0 h-12 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] text-[14px] font-semibold active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
              >
                <span className="truncate">Continue to Payment</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handlePlaceOrder}
                className="flex-1 min-w-0 h-12 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--co-brand)] text-[var(--co-brand-fg)] border border-[var(--co-brand-border)] hover:bg-[var(--co-brand-hover)] disabled:opacity-70 text-[14px] font-semibold tabular-nums active:scale-[0.96] motion-reduce:active:scale-100 transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--co-brand-border)]"
              >
                {isSubmitting ? (
                  <Loader2Icon className="w-4 h-4 animate-spin shrink-0" />
                ) : effectivePaymentChoice === "online" ? (
                  <LockIcon className="w-4 h-4 shrink-0" />
                ) : (
                  <MessageCircleIcon className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">{primaryCtaLabel}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
