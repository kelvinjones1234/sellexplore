"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@/src/components/icons";
import {
  BILLING_INTERVALS,
  BILLING_INTERVAL_META,
  PAID_PLANS,
  type BillingInterval,
} from "@/src/lib/payments/plans";

const Pricing = () => {
  const [billingCycle, setBillingCycle] =
    useState<BillingInterval>("quarterly");
  const [activeSlide, setActiveSlide] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  const intervalMeta = BILLING_INTERVAL_META[billingCycle];
  const slideCount = PAID_PLANS.length;

  const handleTrackScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    if (maxScroll > 0 && track.scrollLeft >= maxScroll - 8) {
      setActiveSlide(slideCount - 1);
      return;
    }

    const trackRect = track.getBoundingClientRect();
    const trackPaddingLeft =
      Number.parseFloat(getComputedStyle(track).paddingLeft) || 0;
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const cardStart =
        card.getBoundingClientRect().left -
        trackRect.left +
        track.scrollLeft -
        trackPaddingLeft;
      const distance = Math.abs(track.scrollLeft - cardStart);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });

    setActiveSlide(closestIndex);
  }, [slideCount]);

  const goToSlide = useCallback(
    (index: number) => {
      const track = trackRef.current;
      if (!track) return;

      const clamped = Math.max(0, Math.min(slideCount - 1, index));
      const targetCard = cardRefs.current[clamped];
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const trackRect = track.getBoundingClientRect();
      const trackPaddingLeft =
        Number.parseFloat(getComputedStyle(track).paddingLeft) || 0;

      const targetLeft =
        clamped === slideCount - 1
          ? maxScroll
          : targetCard
            ? Math.min(
                maxScroll,
                Math.max(
                  0,
                  targetCard.getBoundingClientRect().left -
                    trackRect.left +
                    track.scrollLeft -
                    trackPaddingLeft,
                ),
              )
            : 0;

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      track.scrollTo({
        left: targetLeft,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
      setActiveSlide(clamped);
    },
    [slideCount],
  );

  return (
    <section
      id="pricing"
      className="!mt-0 scroll-mt-8 relative lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-warm-stone)" }}
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="text-center mb-7 sm:mb-9">
          <h2 className="type-display max-w-[920px] mx-auto uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance">
            Simple pricing.{" "}
            <span className="block text-[var(--color-brand-primary)]">
              Save up to 25%.
            </span>
          </h2>
          <p className="mt-3 text-[14px] sm:text-[15px] tracking-[-0.015em] text-[var(--color-slate-ink)]">
            Available on 1-year plans. Switch billing cycles anytime.
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="flex justify-center">
          <div
            role="group"
            aria-label="Billing duration"
            className="pill-control p-1 w-full max-w-[380px] sm:w-auto sm:max-w-none grid grid-cols-3 sm:inline-flex items-center gap-1"
          >
            {BILLING_INTERVALS.map((cycle) => {
              const meta = BILLING_INTERVAL_META[cycle];
              const isSelected = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBillingCycle(cycle)}
                  className={`min-h-[44px] sm:min-h-[40px] px-2 sm:px-5 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium tracking-[-0.014em] inline-flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 whitespace-nowrap active:scale-[0.96] transition-[transform,background-color,color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-1 cursor-pointer ${
                    isSelected
                      ? "bg-[var(--color-hero-dark-orange)] text-white"
                      : "text-[var(--color-muted-gray)] hover:text-ink"
                  }`}
                >
                  <span className="leading-tight">{meta.label}</span>
                  {meta.savingsLabel && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] leading-none font-medium tabular-nums ${
                        isSelected
                          ? "bg-[var(--color-brand-primary)] text-white"
                          : "bg-[var(--color-brand-wash)]/55 text-[var(--color-brand-primary)]"
                      }`}
                    >
                      {meta.savingsLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pricing Cards: Horizontal slide on mobile (< md), 2-column grid on md+ */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="Pricing plans"
          className="mt-4 md:mt-8"
        >
          <div
            ref={trackRef}
            onScroll={handleTrackScroll}
            className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth motion-reduce:scroll-auto no-scrollbar py-2 -mx-3 px-3 scroll-px-3 sm:-mx-6 sm:px-6 sm:scroll-px-6 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:snap-none md:py-0 md:mx-0 md:px-0 md:scroll-px-0"
          >
            {PAID_PLANS.map((plan, index) => {
              const priceSpec = plan.prices[billingCycle];
              const isGrow = plan.id === "GROW";
              const featured = Boolean(plan.highlighted);

              return (
                <article
                  key={plan.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${plan.name} plan (${index + 1} of ${slideCount})`}
                  className={`w-[86%] sm:w-[74%] md:w-auto shrink-0 snap-start rounded-[var(--radius-card)] p-6 sm:p-8 flex flex-col shadow-[var(--shadow-card)] ${
                    isGrow
                      ? "bg-[var(--color-brand-wash)] ring-1 ring-inset ring-[var(--color-hero-dark-orange)]/10"
                      : featured
                        ? "bg-white ring-1 ring-inset ring-[var(--color-brand-primary)]/25"
                        : "bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      className={`text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] ${
                        isGrow
                          ? "text-[var(--color-hero-dark-orange)]"
                          : "text-ink"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    {featured && (
                      <span className="rounded-full bg-[var(--color-brand-wash)]/55 text-[var(--color-brand-primary)] px-2.5 py-0.5 text-[10px] font-semibold tracking-[-0.017em]">
                        Popular
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-1.5 text-[12px] sm:text-[13px] tracking-[-0.017em] leading-[1.35] text-pretty ${
                      isGrow
                        ? "text-[var(--color-slate-ink)]"
                        : "text-[var(--color-muted-gray)]"
                    }`}
                  >
                    {plan.description}
                  </p>

                  <div className="mt-4 sm:mt-5">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span
                        className={`text-[26px] sm:text-[34px] font-semibold tracking-[-0.04em] leading-none tabular-nums ${
                          isGrow
                            ? "text-[var(--color-hero-dark-orange)]"
                            : "text-ink"
                        }`}
                      >
                        {priceSpec.priceFormatted}
                      </span>
                      <span
                        className={`text-[12px] ${
                          isGrow
                            ? "text-[var(--color-slate-ink)]/85"
                            : "text-[var(--color-muted-gray)]"
                        }`}
                      >
                        / {intervalMeta.label.toLowerCase()}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[11px] sm:text-[12px] tracking-[-0.017em] tabular-nums ${
                        isGrow
                          ? "text-[var(--color-slate-ink)]/85"
                          : "text-[var(--color-muted-gray)]"
                      }`}
                    >
                      {priceSpec.monthlyEquivalentFormatted} (
                      {intervalMeta.billedText})
                    </p>
                  </div>

                  <ul
                    className={`mt-5 mb-6 space-y-2 text-[12px] sm:text-[13px] tracking-[-0.014em] ${
                      isGrow
                        ? "text-[var(--color-hero-dark-orange)]"
                        : "text-ink"
                    }`}
                  >
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <CheckIcon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isGrow
                              ? "text-[var(--color-hero-dark-orange)]"
                              : "text-[var(--color-brand-primary)]"
                          }`}
                          strokeWidth={2}
                        />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/signup"
                    className={`mt-auto h-11 w-full rounded-full text-[13px] sm:text-[14px] font-medium tracking-[-0.014em] inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 ${
                      isGrow
                        ? "bg-white text-[var(--color-hero-dark-orange)] shadow-[var(--shadow-pill)] hover:bg-[var(--color-warm-sand)] focus-visible:ring-offset-[var(--color-brand-wash)]"
                        : featured
                          ? "btn-brand-pill hover:bg-[var(--color-brand-hover)]"
                          : "pill-control text-ink hover:bg-[var(--color-canvas-mist)]"
                    }`}
                  >
                    Start with {plan.name}
                  </Link>
                </article>
              );
            })}
          </div>

          {/* Mobile Slide Navigation Controls */}
          <div className="mt-3 flex md:hidden items-center justify-center gap-2">
            <button
              type="button"
              disabled={activeSlide <= 0}
              onClick={() => goToSlide(activeSlide - 1)}
              aria-label="Previous plan"
              className="w-11 h-11 rounded-full pill-control inline-flex items-center justify-center text-[var(--color-hero-dark-orange)] hover:bg-[var(--color-warm-sand)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-[background-color,opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-warm-stone)] cursor-pointer"
            >
              <ChevronLeftIcon className="w-4 h-4" strokeWidth={2} />
            </button>

            <div className="flex items-center" aria-label="Plan slides">
              {PAID_PLANS.map((plan, index) => {
                const isActive = index === activeSlide;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => goToSlide(index)}
                    aria-label={`View ${plan.name} plan`}
                    aria-current={isActive ? "true" : undefined}
                    className="min-w-[32px] min-h-[44px] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] rounded-full cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                        isActive
                          ? "w-6 bg-[var(--color-hero-dark-orange)]"
                          : "w-2 bg-[var(--color-hero-dark-orange)]/25 hover:bg-[var(--color-hero-dark-orange)]/45"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={activeSlide >= slideCount - 1}
              onClick={() => goToSlide(activeSlide + 1)}
              aria-label="Next plan"
              className="w-11 h-11 rounded-full pill-control inline-flex items-center justify-center text-[var(--color-hero-dark-orange)] hover:bg-[var(--color-warm-sand)] active:scale-[0.96] disabled:opacity-35 disabled:cursor-not-allowed transition-[background-color,opacity,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-warm-stone)] cursor-pointer"
            >
              <ChevronRightIcon className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
