"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckIcon } from "@/src/components/icons";

const plans = {
  quarterly: [
    {
      name: "Starter",
      price: "₦6,000",
      subtext: "₦2,000 / month (billed quarterly)",
      description:
        "For solo sellers launching their first online store.",
      features: [
        "Custom storefront link",
        "Order & customer management",
        "Up to 30 products",
      ],
      action: "Start free trial",
      featured: false,
    },
    {
      name: "Pro",
      price: "₦12,000",
      subtext: "₦4,000 / month (billed quarterly)",
      description: "For growing brands scaling products, orders, and sales.",
      features: [
        "Full storefront customization",
        "Bulk order management",
        "Up to 100 products",
        "Sales analytics & reports",
      ],
      action: "Start free trial",
      featured: true,
    },
  ],
  biannual: [
    {
      name: "Starter",
      price: "₦10,000",
      subtext: "₦1,667 / month (billed biannually)",
      description:
        "For solo sellers launching their first online store.",
      features: [
        "Custom storefront link",
        "Order & customer management",
        "Up to 40 products",
      ],
      action: "Start free trial",
      featured: false,
    },
    {
      name: "Pro",
      price: "₦20,000",
      subtext: "₦3,333 / month (billed biannually)",
      description: "For growing brands scaling products, orders, and sales.",
      features: [
        "Full storefront customization",
        "Bulk order management",
        "Up to 150 products",
        "Sales analytics & reports",
      ],
      action: "Start free trial",
      featured: true,
    },
  ],
  yearly: [
    {
      name: "Starter",
      price: "₦18,000",
      subtext: "₦1,500 / month (billed yearly)",
      description:
        "For solo sellers launching their first online store.",
      features: [
        "Custom storefront link",
        "Order & customer management",
        "Up to 50 products",
      ],
      action: "Start free trial",
      featured: false,
    },
    {
      name: "Pro",
      price: "₦36,000",
      subtext: "₦3,000 / month (billed yearly)",
      description: "For growing brands scaling products, orders, and sales.",
      features: [
        "Full storefront customization",
        "Bulk order management",
        "Up to 200 products",
        "Sales analytics & reports",
      ],
      action: "Start free trial",
      featured: true,
    },
  ],
};

const Pricing = () => {
  const [billingCycle, setBillingCycle] = useState<
    "quarterly" | "biannual" | "yearly"
  >("quarterly");

  return (
    <section className="max-w-[960px] mx-auto px-3 sm:px-6 lg:px-8">
      <div className="text-center mb-6 sm:mb-8">
        <h2 className="text-[clamp(1.5rem,1.2rem+1.2vw,2.25rem)] font-bold tracking-[-0.04em] leading-[1.15] text-ink">
          Simple pricing. Save up to{" "}
          <span className="text-[var(--color-brand-primary)]">25%</span>{" "}
          yearly.
        </h2>
      </div>

      {/* Billing Cycle Toggle */}
      <div className="flex justify-center">
        <div className="pill-control p-1 inline-flex items-center gap-1">
          {(["quarterly", "biannual", "yearly"] as const).map((cycle) => (
            <button
              key={cycle}
              type="button"
              onClick={() => setBillingCycle(cycle)}
              className={`px-3.5 sm:px-5 py-1.5 rounded-full text-[12px] sm:text-[13px] font-medium tracking-[-0.014em] capitalize active:scale-[0.96] transition-[transform,background-color,color] cursor-pointer ${
                billingCycle === cycle
                  ? "bg-ink text-white"
                  : "text-[var(--color-muted-gray)] hover:text-ink"
              }`}
            >
              {cycle}
            </button>
          ))}
        </div>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mt-6 sm:mt-8">
        {plans[billingCycle].map((plan) => (
          <div
            key={plan.name}
            className={`card-elevated p-6 sm:p-8 flex flex-col ${
              plan.featured ? "!border-[var(--color-brand-primary)]/35" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] text-ink">
                {plan.name}
              </h3>
              {plan.featured && (
                <span className="rounded-full bg-[var(--color-brand-wash)]/55 text-[var(--color-brand-primary)] px-2.5 py-0.5 text-[10px] font-semibold tracking-[-0.017em]">
                  Popular
                </span>
              )}
            </div>

            <p className="mt-1.5 text-[12px] sm:text-[13px] tracking-[-0.017em] text-[var(--color-muted-gray)] leading-[1.35]">
              {plan.description}
            </p>

            <div className="mt-4 sm:mt-5">
              <div className="text-[26px] sm:text-[34px] font-semibold tracking-[-0.04em] leading-none text-ink tabular-nums">
                {plan.price}
              </div>
              <p className="mt-1.5 text-[11px] sm:text-[12px] tracking-[-0.017em] text-[var(--color-muted-gray)]">
                {plan.subtext}
              </p>
            </div>

            <ul className="mt-5 mb-6 space-y-2 text-[12px] sm:text-[13px] tracking-[-0.014em] text-ink">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2">
                  <CheckIcon
                    className="w-3.5 h-3.5 text-[var(--color-brand-primary)] shrink-0"
                    strokeWidth={2}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <Link
              href="/signup"
              className={`mt-auto h-10 sm:h-11 w-full rounded-full text-[13px] sm:text-[14px] font-medium tracking-[-0.014em] inline-flex items-center justify-center active:scale-[0.96] transition-[transform,background-color] ${
                plan.featured
                  ? "btn-brand-pill hover:bg-[var(--color-brand-hover)]"
                  : "pill-control text-ink hover:bg-[var(--color-canvas-mist)]"
              }`}
            >
              {plan.action}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
};

export default Pricing;
