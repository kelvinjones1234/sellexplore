"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  LayersIcon,
  MailIcon,
  SettingsIcon,
} from "@/src/components/icons";
import PageLoader from "@/src/components/PageLoader";
import { getStoreDomain, getStoreUrl } from "@/src/lib/site";
import {
  getSetupProgressAction,
  markCommunityJoinedAction,
  type SetupProgressData,
} from "@/src/actions/getStarted.actions";

interface GetStartedPageProps {
  initialData?: SetupProgressData | null;
  initialError?: string | null;
}

interface SetupItem {
  id: string;
  title: string;
  description: string;
  status: "pending" | "completed";
  action?: string;
  onClick?: () => void;
}

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    id: "what-is-sellexplore",
    question: "What is SellExplore?",
    answer:
      "SellExplore gives you a ready-to-share online storefront with built-in Paystack checkout, order tracking, and invoicing—no coding needed.",
  },
  {
    id: "cost",
    question: "How much does SellExplore cost?",
    answer:
      "You can create your store and list products for free. Upgrade anytime from Subscription when you need higher limits or extra tools.",
  },
  {
    id: "renew-subscription",
    question: "How do I renew my subscription?",
    answer:
      "Open Subscription in the left sidebar to view your current plan, billing status, and renewal options.",
  },
  {
    id: "customize-link",
    question: "How do I customize my store link?",
    answer:
      "Go to Store settings to update your store details, branding, logo, and public storefront link.",
  },
  {
    id: "mobile-app",
    question: "Does SellExplore have a mobile app?",
    answer:
      "SellExplore runs natively in your mobile browser with responsive controls—just add it to your home screen for one-tap access.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Build your catalog",
    description: "Add products, pricing, variants, and delivery zones.",
    href: "/dashboard/product",
    linkLabel: "Manage products",
  },
  {
    step: "02",
    title: "Share your link",
    description: "Drop your storefront URL in your Instagram bio and WhatsApp.",
    href: "/dashboard/store-details",
    linkLabel: "Update socials",
  },
  {
    step: "03",
    title: "Collect payouts",
    description: "Customers check out online and funds settle via Paystack.",
    href: "/dashboard/payment",
    linkLabel: "Payment setup",
  },
];

const GetStartedPage = ({
  initialData,
  initialError,
}: GetStartedPageProps) => {
  const router = useRouter();
  const hasInitialPayload =
    initialData !== undefined || initialError !== undefined;
  const [loading, setLoading] = useState(!hasInitialPayload);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [data, setData] = useState<SetupProgressData | null>(
    initialData ?? null,
  );
  const [communityJoining, setCommunityJoining] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isChecklistOpen, setIsChecklistOpen] = useState(true);
  const [isHowItWorksOpen, setIsHowItWorksOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  const loadProgress = useCallback(async (withSpinner = false) => {
    if (withSpinner) {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await getSetupProgressAction();
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error || "Unable to load your store setup checklist.");
      }
    } catch (err) {
      console.error("Failed to fetch onboarding status:", err);
      setError("Unable to load your store setup checklist.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasInitialPayload) return;

    let active = true;
    const fetchInitial = async () => {
      try {
        const res = await getSetupProgressAction();
        if (!active) return;
        if (res.success && res.data) {
          setData(res.data);
          setError(null);
        } else {
          setError(res.error || "Unable to load your store setup checklist.");
        }
      } catch (err) {
        console.error("Failed to fetch onboarding status:", err);
        if (active) {
          setError("Unable to load your store setup checklist.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void fetchInitial();
    return () => {
      active = false;
    };
  }, [hasInitialPayload]);

  const handleJoinCommunity = async () => {
    try {
      setCommunityJoining(true);
      await markCommunityJoinedAction();
      await loadProgress(false);
      router.refresh();
    } catch (err) {
      console.error("Failed to join community", err);
    } finally {
      setCommunityJoining(false);
    }
  };

  const handleCopyStoreLink = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(getStoreUrl(slug));
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      console.error("Failed to copy store link", err);
    }
  };

  if (loading) {
    return <PageLoader message="Loading onboarding info..." />;
  }

  if (error || !data) {
    return (
      <div className="mx-auto w-full max-w-[1040px] px-3 sm:px-6 lg:px-8 py-6 md:py-10">
        <div className="dash-card shadow-none p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h1 className="dash-section-title">
                Could not load setup checklist
              </h1>
              <p className="dash-body-sm mt-1">
                {error || "Something went wrong while fetching your store progress."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadProgress(true)}
            className="dash-btn-secondary shadow-none h-9 px-4 shrink-0"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const setupItems: SetupItem[] = [
    {
      id: "verify-email",
      title: "Verify email",
      description: "Ensures your account is fully secure",
      status: data.email_verified ? "completed" : "pending",
    },
    {
      id: "upload-products",
      title: "Upload at least 2 products",
      description: "Your store shouldn't be empty when customers visit",
      status: data.product_uploaded ? "completed" : "pending",
      action: "Add Products",
      onClick: () => router.push("/dashboard/product/add-product"),
    },
    {
      id: "verify-identity",
      title: "Connect payments",
      description:
        "Connect a bank account to start receiving customer payments",
      status: data.identity_verified ? "completed" : "pending",
      action: "Connect Paystack",
      onClick: () => router.push("/dashboard/payment"),
    },
    {
      id: "enable-notifications",
      title: "Enable Notifications",
      description: "Stay updated on orders",
      status: data.notification_enabled ? "completed" : "pending",
      action: "Manage Notifications",
      onClick: () => router.push("/dashboard/profile-settings"),
    },
    {
      id: "add-socials",
      title: "Add store link to socials",
      description: "Drive traffic from Instagram/Twitter",
      status: data.added_socials ? "completed" : "pending",
      action: "Manage Socials",
      onClick: () => router.push("/dashboard/store-details"),
    },
    {
      id: "join-community",
      title: "Join our WhatsApp community",
      description: "Network with other vendors",
      status: data.joined_community ? "completed" : "pending",
      action: "Join Now",
      onClick: handleJoinCommunity,
    },
  ];

  const completedCount = data.completed_count;
  const totalSteps = data.total_steps || setupItems.length;
  const progressPercentage = data.progress_percentage;
  const remainingSteps = Math.max(0, totalSteps - completedCount);
  const isAllComplete = completedCount >= totalSteps;
  const isReadyToSell = data.product_uploaded && data.identity_verified;

  const nextStepItem =
    setupItems.find((item) => item.status === "pending" && Boolean(item.action)) ??
    setupItems.find((item) => item.status === "pending");
  const nextStepId = nextStepItem?.id ?? null;

  return (
    <div className="mx-auto w-full max-w-[1040px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
      {/* Section 1: Welcome Header & Storefront Link Chip */}
      <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-3.5">
        <div className="min-w-0">
          <p className="dash-overline">Launch checklist</p>
          <h1 className="dash-title mt-1">
            {data.user_name
              ? `Welcome, ${data.user_name}`
              : "Welcome to SellExplore"}
          </h1>
          <p className="dash-body-sm mt-1">
            Complete the steps below to publish your catalog and start receiving
            payouts.
          </p>
        </div>

        
      </section>

      {/* Section 2: 12-Column Asymmetric Workspace */}
      <div className="mt-5 md:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Primary Column — Focal Setup Checklist + How It Works */}
        <div className="lg:col-span-8 space-y-5">
          <section className="dash-card shadow-none overflow-hidden">
            <button
              type="button"
              aria-expanded={isChecklistOpen}
              onClick={() => setIsChecklistOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-4 p-4 md:p-5 text-left hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
            >
              <div className="min-w-0">
                <h2 className="dash-section-title">
                  Finish setting up your store
                </h2>
                <p className="dash-body-sm mt-0.5">
                  {isAllComplete
                    ? "Your store setup is complete"
                    : `${remainingSteps} ${
                        remainingSteps === 1 ? "step" : "steps"
                      } left before you're fully set up`}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-[13px] font-semibold tabular-nums text-[var(--dash-ink)]">
                  {completedCount}/{totalSteps}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[12px] font-medium tabular-nums ${
                    isAllComplete
                      ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                      : "bg-[var(--dash-brand-soft)] text-[var(--dash-brand)]"
                  }`}
                >
                  {progressPercentage}%
                </span>
                <ChevronDownIcon
                  strokeWidth={1.6}
                  className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-200 ${
                    isChecklistOpen ? "rotate-180" : ""
                  }`}
                />
              </div>
            </button>

            {/* 6-Segment Progress Track */}
            <div className="px-4 md:px-5 pb-4">
              <div
                role="progressbar"
                aria-label="Store setup progress"
                aria-valuenow={progressPercentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="grid grid-cols-6 gap-1.5"
              >
                {Array.from({ length: totalSteps }).map((_, index) => {
                  const isFilled = index < completedCount;
                  return (
                    <div
                      key={index}
                      className={`h-1.5 rounded-full transition-colors duration-300 ${
                        isFilled
                          ? isAllComplete
                            ? "bg-[var(--dash-success)]"
                            : "bg-[var(--dash-brand)]"
                          : "bg-[var(--dash-surface-inset)]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Checklist Items */}
            {isChecklistOpen && (
              <div className="border-t border-[var(--dash-border)] p-2 sm:p-2.5 space-y-1.5">
                {setupItems.map((item, index) => {
                  const isCompleted = item.status === "completed";
                  const isNextStep = !isCompleted && item.id === nextStepId;
                  const isJoining =
                    item.id === "join-community" && communityJoining;

                  if (isNextStep) {
                    return (
                      <div
                        key={item.id}
                        className="rounded-[10px] bg-[var(--dash-brand-soft)]/70 border border-[var(--dash-brand-border)] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-[var(--dash-brand)] text-[var(--dash-on-brand)] flex items-center justify-center text-[12px] font-semibold tabular-nums shrink-0 mt-0.5">
                            {index + 1}
                          </div>
                          <div className="min-w-0">
                            <span className="text-[11px] font-medium tracking-[0.04em] uppercase text-[var(--dash-brand)]">
                              Next step
                            </span>
                            <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)] mt-0.5">
                              {item.title}
                            </h3>
                            <p className="text-[13px] font-normal leading-[1.45] text-[var(--dash-ink-secondary)] mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        {item.action && (
                          <button
                            type="button"
                            onClick={item.onClick}
                            disabled={isJoining}
                            className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center gap-1.5 w-full sm:w-auto shrink-0 disabled:opacity-60"
                          >
                            {isJoining ? (
                              <span>Joining...</span>
                            ) : (
                              <>
                                <span>{item.action}</span>
                                <ArrowRightIcon
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.75}
                                />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  }

                  if (isCompleted) {
                    return (
                      <div
                        key={item.id}
                        className="rounded-[10px] px-3 sm:px-3.5 py-2.5 sm:py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-[var(--dash-success-soft)] text-[var(--dash-success)] flex items-center justify-center shrink-0">
                            <CheckIcon className="w-3.5 h-3.5" strokeWidth={2} />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[13.5px] font-medium tracking-[-0.01em] text-[var(--dash-ink-tertiary)] truncate">
                              {item.title}
                            </h3>
                            <p className="text-[12.5px] font-normal text-[var(--dash-ink-muted)] truncate">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[var(--dash-success-soft)] text-[var(--dash-success)] text-[12px] font-medium shrink-0">
                          Done
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="rounded-[10px] p-3 sm:p-3.5 hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-7 h-7 rounded-full border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[var(--dash-ink-tertiary)] flex items-center justify-center text-[12px] font-medium tabular-nums shrink-0 mt-0.5">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <h3 className="dash-item-title">{item.title}</h3>
                          <p className="dash-body-sm mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {item.action && (
                        <button
                          type="button"
                          onClick={item.onClick}
                          disabled={isJoining}
                          className="dash-btn-secondary shadow-none h-8 px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 disabled:opacity-60"
                        >
                          {isJoining ? (
                            <span>Joining...</span>
                          ) : (
                            <span>{item.action}</span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}

                {isAllComplete && (
                  <div className="mt-2 p-3.5 rounded-[10px] bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[13.5px] font-semibold tracking-[-0.015em] text-[var(--dash-ink)]">
                        All launch steps completed
                      </p>
                      <p className="text-[12.5px] text-[var(--dash-ink-secondary)] mt-0.5">
                        Head to your main dashboard to track orders and sales.
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      className="dash-btn-secondary shadow-none h-8 px-3.5 inline-flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <span>Go to Dashboard</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* How SellExplore Works (Collapsible, starts collapsed) */}
          <section className="dash-card shadow-none overflow-hidden">
            <button
              type="button"
              aria-expanded={isHowItWorksOpen}
              onClick={() => setIsHowItWorksOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-4 p-4 md:p-5 text-left hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-[8px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center text-[var(--dash-ink-secondary)] shrink-0">
                  <LayersIcon className="w-4 h-4" strokeWidth={1.6} />
                </div>
                <div className="min-w-0">
                  <h2 className="dash-section-title">How SellExplore works</h2>
                  <p className="dash-body-sm mt-0.5 truncate">
                    3-step overview from catalog to payout
                  </p>
                </div>
              </div>

              <ChevronDownIcon
                strokeWidth={1.6}
                className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-200 shrink-0 ${
                  isHowItWorksOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {isHowItWorksOpen && (
              <div className="border-t border-[var(--dash-border)] p-4 md:p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {HOW_IT_WORKS_STEPS.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="text-[11px] font-semibold tabular-nums tracking-[0.04em] text-[var(--dash-brand)]">
                        {item.step}
                      </span>
                      <h3 className="dash-item-title mt-1">{item.title}</h3>
                      <p className="dash-body-sm mt-1">{item.description}</p>
                    </div>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors duration-150"
                    >
                      <span>{item.linkLabel}</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Secondary Column — Quick Answers + Need a Hand */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Quick Answers */}
          <section className="dash-card shadow-none p-4 md:p-5">
            <div className="mb-3">
              <h2 className="dash-section-title">Quick answers</h2>
              <p className="dash-caption mt-0.5">Common merchant questions</p>
            </div>

            <div className="divide-y divide-[var(--dash-border)]">
              {FAQS.map((faq) => {
                const isExpanded = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))
                      }
                      className="w-full flex items-center justify-between gap-3 py-3 text-left text-[13px] font-medium tracking-[-0.01em] text-[var(--dash-ink)] hover:text-[var(--dash-brand)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] rounded-[6px]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDownIcon
                        strokeWidth={1.6}
                        className={`w-4 h-4 text-[var(--dash-ink-tertiary)] shrink-0 transition-transform duration-150 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isExpanded && (
                      <p className="dash-body-sm pb-3 pr-4">{faq.answer}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Consolidated Help & Support */}
          <section className="dash-card shadow-none p-4 md:p-5">
            <h2 className="dash-section-title">Need a hand?</h2>
            <p className="dash-body-sm mt-1">
              Explore your store configuration or reach out directly if you get
              stuck.
            </p>

            <div className="mt-4 space-y-2">
              <Link
                href="/dashboard/store-settings"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="inline-flex items-center gap-2">
                  <SettingsIcon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                    strokeWidth={1.6}
                  />
                  <span>Configure store settings</span>
                </span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>

              <a
                href="mailto:support@sellexplore.com?subject=SellExplore%20Merchant%20Support"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="inline-flex items-center gap-2">
                  <MailIcon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                    strokeWidth={1.6}
                  />
                  <span>Email merchant support</span>
                </span>
                <ArrowUpRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </a>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default GetStartedPage;
