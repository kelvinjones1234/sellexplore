"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "What is SellExplore?",
    answer:
      "SellExplore is an all-in-one commerce platform built to run your business day-to-day. It powers your online storefront, takes orders, collects payments, tracks inventory, sends invoices, and helps new buyers discover your brand on Explore.",
  },
  {
    question: "Is SellExplore a marketplace like Jumia?",
    answer:
      "Your online store on SellExplore (yourbrand.sellexplore.shop) belongs completely to you for selling directly to your customers, while our Explore directory optionally connects your catalog with shoppers actively looking to buy.",
  },
  {
    question: "Who can use SellExplore?",
    answer:
      "Anyone selling physical products online or in person who wants a simpler way to manage orders and payments — across fashion, food and groceries, beauty and personal care, electronics, home decor, and more.",
  },
  {
    question: "How do I get paid?",
    answer:
      "SellExplore integrates with Bachs Connect so your customers can pay seamlessly via card, bank transfer, or mobile money at checkout and through payment links. Funds settle directly into your own NGN Bachs balance, and you can withdraw to your linked Nigerian bank account anytime.",
  },
  {
    question: "Do I need a registered business to start?",
    answer:
      "No. You do not need a registered business to open a store on SellExplore. You can launch your storefront in under five minutes, upload your products, configure delivery zones, and start sharing your store link right away.",
  },
  {
    question: "How much does SellExplore cost?",
    answer:
      "You can start on the free tier to set up your storefront and test your catalog. Paid plans offer Grow (₦6,000 for 3 months, ₦10,000 for 6 months, or ₦18,000 for 1 year) and Pro (₦12,000 for 3 months, ₦20,000 for 6 months, or ₦36,000 for 1 year) — saving up to 25% when you choose 1-year billing.",
  },
];

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export default function FaqSection() {
  const prefersReducedMotion = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      aria-labelledby="faq-section-heading"
      className="!mt-0 scroll-mt-8 relative lg:-ml-24 lg:pl-24 py-14 sm:py-20 md:py-[96px]"
      style={{ backgroundColor: "var(--color-canvas-mist)" }}
    >
      <div className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.36, ease: EASE_OUT }}
          className="mb-8 sm:mb-10 lg:mb-12 text-center"
        >
          <h2
            id="faq-section-heading"
            className="type-display max-w-[920px] mx-auto uppercase text-[clamp(1.75rem,1rem+3.5vw,3.75rem)] font-extrabold leading-[0.94] tracking-[-0.045em] text-[var(--color-hero-dark-orange)] text-balance"
          >
            <span className="block">Got Questions?</span>
            <span className="block text-[var(--color-brand-primary)]">
              We&apos;ve Got Answers
            </span>
          </h2>
        </motion.div>

      <div className="w-full max-w-[840px] mx-auto flex flex-col gap-3 sm:gap-4 items-stretch">
        {FAQ_ITEMS.map((item, index) => {
          const isOpen = openIndex === index;
          const headingId = `faq-heading-${index}`;
          const panelId = `faq-panel-${index}`;

          return (
            <motion.div
              key={item.question}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: 0.34,
                delay: prefersReducedMotion ? 0 : index * 0.05,
                ease: EASE_OUT,
              }}
              className={`rounded-[18px] sm:rounded-[20px] bg-white transition-colors duration-200 
              }`}
            >
              <button
                type="button"
                id={headingId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="group w-full flex items-center justify-between gap-4 p-4 sm:p-5 md:p-6 text-left rounded-[18px] sm:rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] focus-visible:ring-offset-2 cursor-pointer"
              >
                <span className="text-[15px] sm:text-[17px] font-semibold tracking-[-0.02em] leading-[1.35] text-ink">
                  {item.question}
                </span>

                <span
                  aria-hidden="true"
                  className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center transition-[background-color,color,transform] duration-200 group-active:scale-[0.94] ${
                    isOpen
                      ? "bg-[var(--color-brand-primary)] text-white"
                      : "bg-[var(--color-canvas-mist)] text-[var(--color-brand-primary)]"
                  }`}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                    fill="none"
                    className="w-[18px] h-[18px]"
                  >
                    <rect
                      x="3.25"
                      y="8.25"
                      width="11.5"
                      height="1.5"
                      rx="0.75"
                      fill="currentColor"
                    />
                    <rect
                      x="8.25"
                      y="3.25"
                      width="1.5"
                      height="11.5"
                      rx="0.75"
                      fill="currentColor"
                      className={`origin-center transition-[transform,opacity] duration-200 ${
                        isOpen
                          ? "scale-y-0 opacity-0"
                          : "scale-y-100 opacity-100"
                      }`}
                    />
                  </svg>
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    id={panelId}
                    role="region"
                    aria-labelledby={headingId}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { height: 0, opacity: 0 }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { height: "auto", opacity: 1 }
                    }
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { height: 0, opacity: 0 }
                    }
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.12 }
                        : { duration: 0.24, ease: EASE_OUT }
                    }
                    className="overflow-hidden"
                  >
                    <div className="px-4 sm:px-5 md:px-6 pb-4 sm:pb-5 md:pb-6 -mt-1">
                      <p className="text-[14px] sm:text-[15px] font-normal tracking-[-0.015em] leading-[1.58] text-[var(--color-slate-ink)] text-pretty">
                        {item.answer}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      <p className="mt-8 sm:mt-10 text-center text-[14px] sm:text-[15px] font-medium tracking-[-0.015em] text-ink">
        Still have questions? Email us at{" "}
        <a
          href="mailto:support@sellexplore.shop"
          className="text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] underline-offset-4 hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand-primary)] rounded-sm"
        >
          support@sellexplore.shop
        </a>
      </p>
      </div>
    </section>
  );
}
