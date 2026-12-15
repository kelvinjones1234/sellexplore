"use client";

import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { RiffLogo } from "@/src/components/riff-logo";
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  BellIcon,
  CameraIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ExternalLinkIcon,
  LockIcon,
  PauseIcon,
  PhoneIcon,
  PlayIcon,
  PlusIcon,
  StoreIcon,
} from "@/src/components/icons";

type StepId = 1 | 2 | 3;

interface StepConfig {
  id: StepId;
  num: string;
  label: string;
  copy: string;
  durationMs: number;
}

const STEPS: readonly StepConfig[] = [
  {
    id: 1,
    num: "01",
    label: "Share one link",
    copy: "Skip posting 30 product photos on WhatsApp Status or replying “hm?” in DMs. Share one Riff link with live prices, sizes, and stock.",
    durationMs: 3800,
  },
  {
    id: 2,
    num: "02",
    label: "Get order alerts",
    copy: "The moment a customer orders, Riff sends your official WhatsApp alert with every item and delivery detail — tap View Order to open it.",
    durationMs: 4400,
  },
  {
    id: 3,
    num: "03",
    label: "Fulfill in dashboard",
    copy: "View Order opens straight into your Riff dashboard where payment is verified, stock is synced, and you mark the order fulfilled in one tap.",
    durationMs: 4400,
  },
];

const FEATURED_PRODUCT = {
  name: "Terracotta Bomber Jacket",
  variant: "Size M",
  unitPrice: "₦42,000",
  deliveryFee: "₦3,500",
  orderTotal: "₦45,500",
  image:
    "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&h=600&fit=crop&auto=format",
  pos: "object-[50%_58%]",
} as const;

const CATALOG_THUMBS = [
  {
    src: FEATURED_PRODUCT.image,
    label: FEATURED_PRODUCT.name,
    pos: FEATURED_PRODUCT.pos,
  },
  {
    src: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=500&h=500&fit=crop&auto=format",
    label: "Essential Cotton Tee",
    pos: "object-center",
  },
  {
    src: "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&h=600&fit=crop&auto=format",
    label: "Court Leather Sneakers",
    pos: "object-center",
  },
] as const;

const ORDER_TEMPLATE_FIELDS = [
  { label: "Order Reference", value: "#RF-4092", tabular: true },
  { label: "Order Total", value: FEATURED_PRODUCT.orderTotal, tabular: true },
  {
    label: "Payment Status",
    value: "Paid Online",
    valueClassName: "text-[#16794f]",
  },
  { label: "Customer Details", value: "Amaka Okafor (+2348031234567)" },
  {
    label: "Ordered Items",
    value: `1x ${FEATURED_PRODUCT.name} (${FEATURED_PRODUCT.variant})`,
  },
  {
    label: "Delivery Address",
    value: "14 Admiralty Way, Lekki Phase 1, Lagos",
  },
] as const;

interface WalkthroughSectionProps {
  ctaHref?: string;
  externalPaused?: boolean;
}

function WhatsAppTicks() {
  return (
    <svg
      width="16"
      height="10"
      viewBox="0 0 16 10"
      fill="none"
      aria-hidden="true"
      className="inline-block shrink-0"
    >
      <path
        d="M1 5.3 3.7 8 9.2 1.8"
        stroke="#34B7F1"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.6 5.3 8.3 8 14.5 1.8"
        stroke="#34B7F1"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Interactive 3-column Riff walkthrough ("Share. Checkout. Settled.")
 * matching the official WhatsApp `store_new_order_alert` template and seller dashboard flow.
 */
export default function WalkthroughSection({
  ctaHref = "/signup",
  externalPaused = false,
}: WalkthroughSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const [step, setStep] = useState<StepId>(1);
  const [inView, setInView] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [ctaPressed, setCtaPressed] = useState(false);
  const [fulfilled, setFulfilled] = useState(false);
  const [phoneScale, setPhoneScale] = useState<number | null>(null);

  const effectivelyPaused = isPaused || externalPaused || prefersReducedMotion;
  const activeStep = STEPS[step - 1];

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setPrefersReducedMotion(mq.matches);
    syncPreference();
    mq.addEventListener("change", syncPreference);
    return () => mq.removeEventListener("change", syncPreference);
  }, []);

  useEffect(() => {
    const el = screenRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const updateScale = (width: number) => {
      if (width > 0) {
        setPhoneScale(width / 390);
      }
    };

    updateScale(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) updateScale(width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Micro-press cue across Steps 1–3 and fulfillment confirmation in Step 3
  useEffect(() => {
    if (prefersReducedMotion) {
      const immediate = window.setTimeout(() => {
        setCtaPressed(false);
        setFulfilled(step === 3);
      }, 0);
      return () => window.clearTimeout(immediate);
    }

    const reset = window.setTimeout(() => {
      setCtaPressed(false);
      setFulfilled(false);
    }, 0);

    if (step === 3) {
      const t1 = window.setTimeout(() => setCtaPressed(true), 1600);
      const t2 = window.setTimeout(() => {
        setCtaPressed(false);
        setFulfilled(true);
      }, 1850);

      return () => {
        window.clearTimeout(reset);
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const pressDelay = step === 1 ? 2350 : 2700;
    const t1 = window.setTimeout(() => setCtaPressed(true), pressDelay);
    const t2 = window.setTimeout(() => setCtaPressed(false), pressDelay + 260);

    return () => {
      window.clearTimeout(reset);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [step, prefersReducedMotion]);

  // Auto-advance walkthrough when visible and unpaused
  useEffect(() => {
    if (!inView || effectivelyPaused) return;

    const timer = window.setTimeout(() => {
      setStep((prev) => (prev === 3 ? 1 : ((prev + 1) as StepId)));
    }, activeStep.durationMs);

    return () => window.clearTimeout(timer);
  }, [inView, effectivelyPaused, step, activeStep.durationMs]);

  return (
    <section
      ref={sectionRef}
      id="walkthrough"
      className="!mt-0 bg-[var(--color-canvas-mist)] text-ink border-b border-[var(--color-faint-border)] lg:-ml-24 lg:pl-24 py-14 sm:py-20 lg:py-24 overflow-x-clip"
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(240px,296px)_auto_1fr] gap-8 sm:gap-10 xl:gap-12 items-center">
          {/* LEFT (lg) / SECOND (mobile): Step Switcher + Copy + Pause Control */}
          <div className="order-2 lg:order-1 max-w-[420px] lg:max-w-none mx-auto lg:mx-0 w-full min-w-0">
            <p className="text-[11px] font-semibold uppercase text-center tracking-[0.14em] text-[var(--color-brand-primary)] mb-4">
              How Riff works
            </p>

            <ol className="grid gap-3 mb-6" aria-label="How Riff works">
              {STEPS.map((item) => {
                const isActive = item.id === step;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setStep(item.id)}
                      aria-current={isActive ? "step" : undefined}
                      className={`w-full min-h-[54px] rounded-full px-5 flex items-center gap-3.5 border text-left cursor-pointer active:scale-[0.96] transition-[background-color,border-color,color,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 ${
                        isActive
                          ? "bg-[var(--color-hero-dark-orange)] text-white border-[var(--color-hero-dark-orange)] translate-x-1"
                          : "bg-white text-ink border-[var(--color-faint-border)] hover:border-[var(--color-cool-stone)] hover:translate-x-1"
                      }`}
                    >
                      <span
                        className={`text-[12px] font-mono font-medium tabular-nums w-5 shrink-0 ${
                          isActive
                            ? "text-[var(--color-brand-wash)]"
                            : "text-[var(--color-muted-gray)]"
                        }`}
                      >
                        {item.num}
                      </span>
                      <span className="text-[15px] font-semibold tracking-[-0.02em] flex-1">
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <p
              key={activeStep.id}
              className="type-body text-[var(--color-slate-ink)] min-h-[76px] mb-4"
            >
              {activeStep.copy}
            </p>

            <div className="flex justify-center lg:justify-start">
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-pressed={effectivelyPaused}
                className="inline-flex items-center gap-2 min-h-[44px] px-1 text-[13px] font-medium text-ink border-b border-[var(--color-cool-stone)] hover:border-ink active:scale-[0.96] transition-[color,border-color,transform] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] rounded-sm"
              >
                {effectivelyPaused ? (
                  <PlayIcon
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[var(--color-brand-primary)]"
                  />
                ) : (
                  <PauseIcon
                    aria-hidden="true"
                    className="w-3.5 h-3.5 text-[var(--color-brand-primary)]"
                  />
                )}
                <span>
                  {effectivelyPaused ? "Play walkthrough" : "Pause walkthrough"}
                </span>
              </button>
            </div>
          </div>

          {/* CENTER (lg) / THIRD (mobile): Scaled 390x844 iPhone Mockup */}
          <div className="order-3 flex justify-center lg:order-2">
            <div
              role="img"
              aria-label={`Riff flow: ${activeStep.label}`}
              className="w-[300px] rounded-[8.5%/3.9%] p-[2.6%] shadow-[0_20px_48px_-16px_rgba(84,34,17,0.18)] ring-1 ring-inset ring-black/[0.07] [--phone-scale:0.729] sm:w-[340px] sm:[--phone-scale:0.826] xl:w-[368px] xl:[--phone-scale:0.894]"
              style={{ backgroundColor: "var(--color-brand-wash)" }}
            >
              <div
                ref={screenRef}
                className={`relative overflow-hidden rounded-[7%/3.2%] ring-1 ring-inset ring-black/[0.08] ${
                  step === 3 ? "bg-[#f2f4f5]" : "bg-[#EFEAE2]"
                }`}
                style={
                  {
                    aspectRatio: "390 / 844",
                    ...(phoneScale !== null
                      ? { "--phone-scale": String(phoneScale) }
                      : {}),
                  } as CSSProperties
                }
              >
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-0 origin-top-left"
                  style={{
                    width: "390px",
                    height: "844px",
                    transform: "scale(var(--phone-scale, 0.826))",
                  }}
                >
                  <div
                    className={`relative flex h-full flex-col ${
                      step === 3 ? "bg-[#f2f4f5]" : "bg-[#EFEAE2]"
                    }`}
                  >
                    {/* Top iOS Status Bar + Contextual App Bar */}
                    <div
                      className={`shrink-0 border-b ${
                        step === 3
                          ? "bg-white border-black/[0.08]"
                          : "bg-[#F7F5F3] border-black/[0.07]"
                      }`}
                    >
                      <div className="flex h-[54px] items-center justify-between px-[30px] pt-[6px]">
                        <span className="text-[16px] font-semibold tracking-[-0.3px] text-[#000000] tabular-nums">
                          9:41
                        </span>
                        <span className="flex items-center gap-[6px]">
                          <svg
                            width="18"
                            height="12"
                            viewBox="0 0 19 12"
                            fill="#000000"
                          >
                            <rect
                              x="0"
                              y="7.5"
                              width="3.2"
                              height="4.5"
                              rx="1"
                            />
                            <rect
                              x="5"
                              y="5.5"
                              width="3.2"
                              height="6.5"
                              rx="1"
                            />
                            <rect x="10" y="3" width="3.2" height="9" rx="1" />
                            <rect x="15" y="0" width="3.2" height="12" rx="1" />
                          </svg>
                          <svg
                            width="16"
                            height="12"
                            viewBox="0 0 17 12.2"
                            fill="#000000"
                          >
                            <path d="M8.5 2.5c2.3 0 4.5.9 6.1 2.4.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.4C14.2 1.3 11.4.1 8.5.1S2.8 1.3.8 3.3c-.1.1-.1.3 0 .4L2 4.9c.1.1.3.1.4 0 1.6-1.5 3.8-2.4 6.1-2.4Zm0 3.9c1.3 0 2.5.5 3.4 1.3.1.1.3.1.4 0l1.2-1.2c.1-.1.1-.3 0-.4-1.3-1.2-3.1-1.9-5-1.9s-3.7.7-5 1.9c-.1.1-.1.3 0 .4l1.2 1.2c.1.1.3.1.4 0 .9-.8 2.1-1.3 3.4-1.3Zm2.3 2.6c.1-.1.1-.3 0-.4-.6-.5-1.4-.8-2.3-.8s-1.7.3-2.3.8c-.1.1-.1.3 0 .4l2.1 2.1c.1.1.3.1.4 0L10.8 9Z" />
                          </svg>
                          <svg width="26" height="13" viewBox="0 0 27 13">
                            <rect
                              x="0.5"
                              y="0.5"
                              width="23"
                              height="12"
                              rx="3.8"
                              fill="none"
                              stroke="#000000"
                              strokeOpacity="0.35"
                            />
                            <rect
                              x="2"
                              y="2"
                              width="20"
                              height="9"
                              rx="2.4"
                              fill="#000000"
                            />
                            <path
                              d="M25 4.5c.8.3 1.5 1 1.5 2s-.7 1.7-1.5 2Z"
                              fill="#000000"
                              fillOpacity="0.4"
                            />
                          </svg>
                        </span>
                      </div>

                      {step === 3 ? (
                        <div className="flex items-center gap-[8px] px-[14px] pb-[10px] pt-[2px]">
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => setStep(2)}
                            className="inline-flex cursor-pointer items-center gap-[2px] text-[13px] font-medium text-[#027EB5] transition-opacity hover:opacity-80"
                          >
                            <ChevronLeftIcon className="h-[18px] w-[18px]" />
                            <span>WhatsApp</span>
                          </button>
                          <div className="flex min-w-0 flex-1 items-center justify-center gap-[5px] rounded-full bg-[#f2f4f5] px-[10px] py-[6px] text-[11.5px] font-medium text-[#332f2d]">
                            <LockIcon className="h-[11px] w-[11px] shrink-0 text-[#16794f]" />
                            <span className="truncate">
                              riff.shop/dashboard/order/RF-4092
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-[10px] px-[14px] pb-[12px] pt-[2px]">
                          <ChevronLeftIcon className="h-[22px] w-[22px] shrink-0 text-[#16794f]" />

                          {step === 1 ? (
                            <>
                              <span
                                className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full text-[14px] font-semibold tracking-[-0.02em] outline outline-1 -outline-offset-1 outline-black/10"
                                style={{
                                  backgroundColor:
                                    "var(--color-terracotta-blush)",
                                  color: "var(--color-hero-dark-orange)",
                                }}
                              >
                                AO
                              </span>
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate text-[15px] font-semibold leading-[19px] text-[#111B21]">
                                  Amaka Okafor
                                </span>
                                <span className="flex items-center gap-[5px] text-[12px] text-[#54656F]">
                                  <span className="h-[7px] w-[7px] rounded-full bg-[#16794f]" />
                                  <span className="truncate">
                                    Customer · online
                                  </span>
                                </span>
                              </span>
                              <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                                <StoreIcon className="h-[17px] w-[17px] text-[var(--color-brand-primary)]" />
                              </span>
                              <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                                <PhoneIcon className="h-[17px] w-[17px] text-[#111B21]" />
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center">
                                <RiffLogo
                                  variant="orange"
                                  decorative
                                  className="w-[34px] h-auto"
                                />
                              </span>
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="flex items-center gap-[4px]">
                                  <span className="truncate text-[15px] font-semibold leading-[19px] text-[#111B21]">
                                    Riff
                                  </span>
                                  <BadgeCheckIcon className="h-[15px] w-[15px] shrink-0 text-[#16794f]" />
                                </span>
                                <span className="flex items-center gap-[5px] text-[12px] text-[#54656F]">
                                  <span className="h-[7px] w-[7px] rounded-full bg-[#16794f]" />
                                  <span className="truncate">
                                    Official business account
                                  </span>
                                </span>
                              </span>
                              <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                                <BellIcon className="h-[17px] w-[17px] text-[var(--color-brand-primary)]" />
                              </span>
                              <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                                <StoreIcon className="h-[17px] w-[17px] text-[#111B21]" />
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Screen Viewport */}
                    {step === 3 ? (
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key="step-3"
                          initial={
                            prefersReducedMotion ? false : { opacity: 0, x: 18 }
                          }
                          animate={{ opacity: 1, x: 0 }}
                          exit={
                            prefersReducedMotion
                              ? undefined
                              : { opacity: 0, x: -12 }
                          }
                          transition={{
                            duration: 0.24,
                            ease: [0.23, 1, 0.32, 1],
                          }}
                          className="flex flex-1 flex-col gap-[10px] p-[14px]"
                        >
                          {/* Dashboard Order Header */}
                          <div className="flex items-center justify-between gap-[8px]">
                            <div>
                              <p className="text-[18px] font-semibold leading-tight tracking-[-0.03em] text-[#0f0e0d] tabular-nums">
                                Order #RF-4092
                              </p>
                              <p className="text-[11.5px] text-[#6e6a68] tabular-nums">
                                Placed today · 10:15 AM
                              </p>
                            </div>
                            <span
                              className={`rounded-full border px-[10px] py-[4px] text-[11px] font-semibold transition-colors duration-200 ${
                                fulfilled
                                  ? "border-[#16794f]/20 bg-[#eef8f3] text-[#16794f]"
                                  : "border-[#a16207]/20 bg-[#fef9ec] text-[#a16207]"
                              }`}
                            >
                              {fulfilled ? "Fulfilled" : "Processing"}
                            </span>
                          </div>

                          {/* Card 1: Ordered Items */}
                          <div className="rounded-[16px] border border-black/[0.08] bg-white p-[12px]">
                            <p className="mb-[8px] text-[10px] font-medium uppercase tracking-[0.06em] text-[#6e6a68]">
                              Ordered items
                            </p>
                            <div className="flex items-center gap-[10px]">
                              <div className="relative h-[48px] w-[48px] shrink-0 overflow-hidden rounded-[10px] bg-[#f2f4f5] outline outline-1 -outline-offset-1 outline-black/10">
                                <Image
                                  src={FEATURED_PRODUCT.image}
                                  alt=""
                                  fill
                                  sizes="48px"
                                  className={`object-cover ${FEATURED_PRODUCT.pos}`}
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] font-semibold text-[#0f0e0d]">
                                  {FEATURED_PRODUCT.name}
                                </p>
                                <p className="text-[11.5px] text-[#6e6a68] tabular-nums">
                                  {`${FEATURED_PRODUCT.variant} · Qty 1`}
                                </p>
                              </div>
                              <span className="text-[13px] font-semibold text-[#0f0e0d] tabular-nums">
                                {FEATURED_PRODUCT.unitPrice}
                              </span>
                            </div>

                            <div className="mt-[10px] space-y-[4px] border-t border-black/[0.07] pt-[8px] text-[12px]">
                              <div className="flex justify-between text-[#6e6a68]">
                                <span>Delivery (Lekki Phase 1)</span>
                                <span className="tabular-nums text-[#0f0e0d]">
                                  {FEATURED_PRODUCT.deliveryFee}
                                </span>
                              </div>
                              <div className="flex justify-between font-semibold text-[#0f0e0d]">
                                <span>Total paid</span>
                                <span className="tabular-nums">
                                  {FEATURED_PRODUCT.orderTotal}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Card 2: Customer & Delivery */}
                          <div className="rounded-[16px] border border-black/[0.08] bg-white p-[12px]">
                            <p className="mb-[6px] text-[10px] font-medium uppercase tracking-[0.06em] text-[#6e6a68]">
                              Customer &amp; delivery
                            </p>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[13.5px] font-semibold text-[#0f0e0d]">
                                Amaka Okafor
                              </span>
                              <span className="text-[12px] text-[#6e6a68] tabular-nums">
                                +234 803 123 4567
                              </span>
                            </div>
                            <p className="mt-[4px] text-[12px] text-[#332f2d]">
                              14 Admiralty Way, Lekki Phase 1, Lagos
                            </p>
                          </div>

                          {/* Card 3: Payment & Payout */}
                          <div className="rounded-[16px] border border-black/[0.08] bg-white p-[12px]">
                            <p className="mb-[6px] text-[10px] font-medium uppercase tracking-[0.06em] text-[#6e6a68]">
                              Payment &amp; payout
                            </p>
                            <div className="space-y-[5px] text-[12.5px]">
                              <div className="flex justify-between">
                                <span className="text-[#6e6a68]">
                                  Payment Status
                                </span>
                                <span className="font-semibold text-[#16794f]">
                                  Paid Online
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-[#6e6a68]">
                                  Bank Payout
                                </span>
                                <span className="font-semibold text-[#0f0e0d] tabular-nums">
                                  GTBank •••• 4821
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Bottom Fulfillment Action Bar */}
                          <div className="mt-auto flex gap-[8px] pt-[4px]">
                            <span className="flex h-[44px] flex-1 items-center justify-center rounded-full border border-black/[0.14] bg-white text-[13px] font-semibold text-[#0f0e0d]">
                              Invoice PDF
                            </span>
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => setFulfilled(true)}
                              className={`flex h-[44px] flex-[1.5] cursor-pointer items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold text-white transition-[background-color,transform] duration-200 ${
                                fulfilled
                                  ? "bg-[#16794f]"
                                  : "bg-[var(--color-brand-primary)]"
                              } ${ctaPressed ? "scale-[0.96]" : "scale-100"}`}
                            >
                              {fulfilled ? (
                                <>
                                  <CheckCircle2Icon className="h-[15px] w-[15px]" />
                                  <span>Order fulfilled</span>
                                </>
                              ) : (
                                <span>Mark fulfilled</span>
                              )}
                            </button>
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    ) : (
                      <div className="relative flex flex-1 flex-col justify-start gap-[12px] overflow-hidden px-[14px] pb-[10px] pt-[10px]">
                        <span className="self-center rounded-[8px] bg-white/85 px-[11px] py-[3px] text-[11px] font-medium text-[#54656F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                          Today
                        </span>

                        <AnimatePresence mode="wait" initial={false}>
                          {step === 1 && (
                            <motion.div
                              key="step-1"
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: 10 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                prefersReducedMotion
                                  ? undefined
                                  : { opacity: 0, y: -8 }
                              }
                              transition={{
                                duration: 0.24,
                                ease: [0.23, 1, 0.32, 1],
                              }}
                              className="flex flex-col gap-[10px]"
                            >
                              {/* Customer Request */}
                              <div className="max-w-[82%] self-start rounded-[16px] rounded-tl-[4px] bg-white px-[13px] py-[9px] shadow-[0_1px_2px_rgba(0,0,0,0.07)]">
                                <p className="text-[14px] leading-[19.5px] text-[#111B21]">
                                  Please send photos and prices of your new
                                  jacket &amp; sneaker drop — I can’t keep
                                  tapping through 25 status slides
                                </p>
                                <div className="mt-[3px] flex justify-end">
                                  <span className="text-[10.5px] text-[#667781] tabular-nums">
                                    10:12 AM
                                  </span>
                                </div>
                              </div>

                              {/* Vendor Single-Link Reply */}
                              <div className="max-w-[84%] self-end rounded-[16px] rounded-tr-[4px] bg-[#D9FDD3] px-[13px] py-[9px] shadow-[0_1px_2px_rgba(0,0,0,0.07)]">
                                <p className="text-[14px] leading-[19.5px] text-[#111B21]">
                                  No more flooding your chat! All items, live
                                  prices &amp; sizes are in one store link:
                                </p>
                                <div className="mt-[3px] flex items-center justify-end gap-[4px]">
                                  <span className="text-[10.5px] text-[#54656F] tabular-nums">
                                    10:12 AM
                                  </span>
                                  <WhatsAppTicks />
                                </div>
                              </div>

                              {/* Multi-Item Storefront Link Preview Card */}
                              <div className="ml-auto w-[92%] overflow-hidden rounded-[18px] border border-black/[0.08] bg-white shadow-[0_4px_14px_rgba(0,0,0,0.08)]">
                                <div className="flex items-center justify-between bg-[var(--color-hero-dark-orange)] px-[13px] py-[8px] text-white">
                                  <span className="text-[12px] font-semibold">
                                    zainab.riff.shop
                                  </span>
                                  <span className="text-[11px] font-medium text-[var(--color-brand-wash)] tabular-nums">
                                    24 items live
                                  </span>
                                </div>

                                <div className="flex flex-col gap-[10px] p-[12px]">
                                  <div className="grid grid-cols-3 gap-[6px]">
                                    {CATALOG_THUMBS.map((thumb) => (
                                      <div
                                        key={thumb.src}
                                        className="relative h-[80px] overflow-hidden rounded-[10px] bg-[var(--color-canvas-mist)] outline outline-1 -outline-offset-1 outline-black/10"
                                      >
                                        <Image
                                          src={thumb.src}
                                          alt=""
                                          fill
                                          sizes="120px"
                                          className={`object-cover ${thumb.pos}`}
                                        />
                                      </div>
                                    ))}
                                  </div>

                                  <div>
                                    <p className="truncate text-[13.5px] font-semibold text-[#111B21]">
                                      Zainab Atelier — Weekend Drop
                                    </p>
                                    <p className="mt-[2px] text-[11.5px] text-[#54656F] text-pretty">
                                      Jackets, tees &amp; sneakers · Sizes S–XL
                                      · In stock
                                    </p>
                                  </div>

                                  <div
                                    className={`flex h-[40px] items-center justify-center gap-1.5 rounded-full bg-[var(--color-brand-primary)] text-[13px] font-semibold text-white transition-transform duration-150 ${
                                      ctaPressed ? "scale-[0.96]" : "scale-100"
                                    }`}
                                  >
                                    <span>Browse full catalog</span>
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )}

                          {step === 2 && (
                            <motion.div
                              key="step-2"
                              initial={
                                prefersReducedMotion
                                  ? false
                                  : { opacity: 0, y: 10 }
                              }
                              animate={{ opacity: 1, y: 0 }}
                              exit={
                                prefersReducedMotion
                                  ? undefined
                                  : { opacity: 0, y: -8 }
                              }
                              transition={{
                                duration: 0.24,
                                ease: [0.23, 1, 0.32, 1],
                              }}
                              className="flex flex-col gap-[10px]"
                            >
                              {/* Official Riff `store_new_order_alert` Template */}
                              <div className="w-full max-w-[96%] self-start overflow-hidden rounded-[16px] rounded-tl-[4px] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.09)]">
                                <div className="px-[14px] pb-[10px] pt-[12px] text-[13.5px] leading-[19px] text-[#111B21]">
                                  <p className="mb-[6px] text-[15px] font-bold text-[#111B21]">
                                    New Store Order
                                  </p>
                                  <p className="mb-[10px]">
                                    Hello{" "}
                                    <span className="font-semibold">
                                      Zainab Atelier
                                    </span>
                                    , a customer just placed a new order on your
                                    store.
                                  </p>

                                  <div className="space-y-[3.5px] text-[13px] leading-[18.5px]">
                                    {ORDER_TEMPLATE_FIELDS.map((field) => (
                                      <p key={field.label}>
                                        <span className="text-[#54656F]">
                                          {field.label}:{" "}
                                        </span>
                                        <span
                                          className={`font-semibold ${
                                            "tabular" in field && field.tabular
                                              ? "tabular-nums"
                                              : ""
                                          } ${
                                            "valueClassName" in field &&
                                            field.valueClassName
                                              ? field.valueClassName
                                              : "text-[#111B21]"
                                          }`}
                                        >
                                          {field.value}
                                        </span>
                                      </p>
                                    ))}
                                  </div>

                                  <p className="mt-[10px]">
                                    Open your Riff dashboard below to
                                    confirm availability and fulfill this order.
                                  </p>

                                  <div className="mt-[4px] flex justify-end">
                                    <span className="text-[10.5px] text-[#667781] tabular-nums">
                                      10:15 AM
                                    </span>
                                  </div>
                                </div>

                                {/* Native WhatsApp URL Button -> Opens Dashboard Step 3 */}
                                <button
                                  type="button"
                                  tabIndex={-1}
                                  onClick={() => setStep(3)}
                                  className={`flex w-full cursor-pointer items-center justify-center gap-[6px] border-t border-[#E9EDEF] py-[12px] text-[14.5px] font-semibold text-[#027EB5] transition-[background-color,transform] duration-150 hover:bg-[#F5F7F8] ${
                                    ctaPressed
                                      ? "scale-[0.98] bg-[#EEF3F6]"
                                      : "bg-white"
                                  }`}
                                >
                                  <ExternalLinkIcon className="h-[15px] w-[15px] shrink-0" />
                                  <span>View Order</span>
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* Bottom Bar: Dashboard Home Indicator (Step 3) or WhatsApp Composer (Steps 1-2) */}
                    {step === 3 ? (
                      <div className="shrink-0 bg-[#f2f4f5] pb-[12px] pt-[2px]">
                        <span className="mx-auto block h-[5px] w-[134px] rounded-full bg-[#111B21]/20" />
                      </div>
                    ) : (
                      <div className="shrink-0 border-t border-black/[0.06] bg-[#F7F5F3] px-[12px] pb-[14px] pt-[10px]">
                        <div className="flex items-center gap-[8px]">
                          <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center text-[#54656F]">
                            <PlusIcon className="h-[20px] w-[20px]" />
                          </span>
                          <div className="flex min-h-[42px] min-w-0 flex-1 items-center justify-end rounded-full border border-black/[0.09] bg-white pl-[14px] pr-[12px]">
                            <CameraIcon className="h-[18px] w-[18px] shrink-0 text-[#667781]" />
                          </div>
                          <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full bg-[#16794f] text-white">
                            <ArrowRightIcon className="h-[17px] w-[17px]" />
                          </span>
                        </div>

                        <span className="mx-auto mt-[10px] block h-[5px] w-[134px] rounded-full bg-[#111B21]/20" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT (lg) / FIRST (mobile): Editorial 3-Word Cadence + CTA */}
          <div className="order-1 lg:order-3 text-center lg:text-left min-w-0">
            <h2 className="type-display uppercase font-extrabold text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] leading-[0.94] tracking-[-0.045em] mb-5">
              <span className="block text-[var(--color-hero-dark-orange)]">
                Share.
              </span>
              <span className="block text-[var(--color-brand-primary)]">
                Checkout.
              </span>
              <span className="block text-[var(--dash-warning)]">Settled.</span>
            </h2>

            <p className="type-body-lg text-[var(--color-slate-ink)] max-w-[380px] mx-auto lg:mx-0 mb-7">
              Stop flooding chats with product photos. Share one store link, get
              instant WhatsApp order alerts when buyers pay, and fulfill orders
              straight from your dashboard.
            </p>

            <Link
              href={ctaHref}
              className="btn-brand-pill inline-flex items-center justify-center gap-2 min-h-[48px] px-7 text-[15px] font-medium hover:bg-[var(--color-brand-hover)] active:scale-[0.96] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2"
            >
              <span>Start selling free</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
