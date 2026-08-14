"use client";
import React, { useState, useEffect } from "react";
import { ArrowRightIcon, CheckIcon, ChevronDownIcon, ExternalLinkIcon } from "@/src/components/icons";
import { useRouter } from "next/navigation";
import PageLoader from "@/src/components/PageLoader";
import {
  getSetupProgressAction,
  markCommunityJoinedAction,
  type SetupProgressData,
} from "@/src/actions/getStarted.actions";

// --- Types & Interfaces ---

interface SetupItem {
  id: string;
  title: string;
  description: string;
  status: "pending" | "completed";
  action?: string;
  actionType?: "primary" | "secondary";
  onClick?: () => void;
}

interface FAQ {
  question: string;
  link: string;
}

const GetStartedPage = () => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SetupProgressData | null>(null);
  const [communityJoining, setCommunityJoining] = useState(false);
  const [expandedSections, setExpandedSections] = useState<string[]>([
    "finish-setup",
  ]);

  const refreshProgress = async () => {
    try {
      const res = await getSetupProgressAction();
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (error) {
      console.error("Failed to fetch onboarding status:", error);
    }
  };

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        const res = await getSetupProgressAction();
        if (res.success && res.data) {
          setData(res.data);
        }
      } catch (error) {
        console.error("Failed to fetch onboarding status:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, []);

  const handleJoinCommunity = async () => {
    try {
      setCommunityJoining(true);
      await markCommunityJoinedAction();
      await refreshProgress();
    } catch (error) {
      console.error("Failed to join community", error);
    } finally {
      setCommunityJoining(false);
    }
  };

  // --- Configuration ---

  const setupItems: SetupItem[] = [
    {
      id: "verify-email",
      title: "Verify email",
      description: "Ensures your account is fully secure",
      status: data?.email_verified ? "completed" : "pending",
    },
    {
      id: "upload-products",
      title: "Upload at least 2 products",
      description: "Your store shouldn't be empty when customers visit",
      status: data?.product_uploaded ? "completed" : "pending",
      action: "Add Products",
      actionType: "primary",
      onClick: () => router.push("/dashboard/product/add-product"),
    },
    {
      id: "verify-identity",
      title: "Connect payments",
      description:
        "Connect a bank account to start receiving customer payments",
      status: data?.identity_verified ? "completed" : "pending",
      action: "Connect Paystack",
      actionType: "primary",
      onClick: () => router.push("/dashboard/payment"),
    },
    {
      id: "enable-notifications",
      title: "Enable Notifications",
      description: "Stay updated on orders",
      status: data?.notification_enabled ? "completed" : "pending",
      action: "Manage Notifications",
      actionType: "secondary",
      onClick: () => router.push("/dashboard/profile-settings"),
    },
    {
      id: "add-socials",
      title: "Add store link to socials",
      description: "Drive traffic from Instagram/Twitter",
      status: data?.added_socials ? "completed" : "pending",
      action: "Manage Socials",
      actionType: "secondary",
      onClick: () => router.push("/dashboard/store-details"),
    },
    {
      id: "join-community",
      title: "Join our WhatsApp community",
      description: "Network with other vendors",
      status: data?.joined_community ? "completed" : "pending",
      action: "Join Now",
      actionType: "primary",
      onClick: handleJoinCommunity,
    },
  ];

  const faqs: FAQ[] = [
    { question: "What is Sellexplore?", link: "#" },
    { question: "How much does Sellexplore cost?", link: "#" },
    { question: "How do I renew my subscription?", link: "#" },
    { question: "How do I customize my store link?", link: "#" },
    { question: "Does Sellexplore have a mobile app?", link: "#" },
  ];

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId],
    );
  };

  // --- Render ---

  if (loading) {
    return <PageLoader message="Loading onboarding info..." />;
  }

  const progressPercentage = data?.progress_percentage || 0;

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      {/* Header */}
      <header className="sticky top-0 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-2 py-3 z-10">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Get Started
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-primary)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      <div className="px-2 py-6 lg:py-8 mx-auto max-w-6xl">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-2xl lg:text-3xl font-bold text-[var(--color-text-primary)] mb-2 flex items-center gap-2">
            Hi {data?.user_name || "there"}
            <span className="text-2xl">👋</span>
          </h1>
          <p className="text-[var(--color-text-secondary)] text-sm lg:text-base">
            Here&apos;s everything you need to know and do to use Sellexplore
            successfully
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {/* Left Column - Setup Progress */}
          <div className="md:col-span-2 space-y-6">
            {/* Finish Setting Up Section */}
            <div className="bg-[var(--color-bg-primary)] rounded-xl shadow-sm border border-[var(--color-border-default)] overflow-hidden">
              <button
                onClick={() => toggleSection("finish-setup")}
                className="w-full flex items-center justify-between p-4 lg:p-6 bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[var(--color-success-bg)] rounded-full flex items-center justify-center">
                    <CheckIcon className="w-5 h-5 text-[var(--color-success)]" />
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
                    Finish setting up
                  </h2>
                </div>
                <ChevronDownIcon
                  className={`w-5 h-5 text-[var(--color-text-muted)] transition-transform ${
                    expandedSections.includes("finish-setup")
                      ? "rotate-180"
                      : ""
                  }`}
                />
              </button>

              {expandedSections.includes("finish-setup") && (
                <div className="border-t border-[var(--color-border-default)] bg-[var(--color-bg-surface)] p-4 lg:p-6">
                  {/* Progress Bar */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-[var(--color-text)]">
                        Your Setup Progress
                      </span>
                      <span className="text-sm font-medium text-[var(--color-text-primary)]">
                        {progressPercentage}% complete
                      </span>
                    </div>
                    <div className="w-full bg-[var(--color-border-strong)] rounded-full h-2">
                      <div
                        className="bg-[var(--color-success)] h-2 rounded-full transition-[width] duration-500 ease-out"
                        style={{ width: `${progressPercentage}%` }}
                      />
                    </div>
                  </div>

                  {/* Setup Items List */}
                  <div className="space-y-4">
                    {setupItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start gap-4 p-3 lg:p-4 rounded-lg hover:bg-[var(--color-surface)]"
                      >
                        <div className="flex-shrink-0 mt-0.5">
                          {item.status === "completed" ? (
                            <div className="w-5 h-5 bg-[var(--color-success)] rounded-full flex items-center justify-center">
                              <CheckIcon className="w-3 h-3 text-white" />
                            </div>
                          ) : (
                            <div className="w-5 h-5 border-2 border-[var(--color-border-strong)] rounded-full" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className="font-medium text-[var(--color-text-primary)] text-sm">
                            {item.title}
                          </h3>
                          {item.description && (
                            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                              {item.description}
                            </p>
                          )}
                        </div>

                        {item.action && item.status === "pending" && (
                          <button
                            onClick={item.onClick}
                            disabled={
                              item.id === "join-community"
                                ? communityJoining
                                : undefined
                            }
                            className={`flex-shrink-0 px-3 lg:px-4 py-1.5 lg:py-2 rounded-lg text-xs font-medium ${
                              item.actionType === "primary"
                                ? "bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] hover:bg-[var(--color-brand-hover)]"
                                : "border border-[var(--color-border-default)] text-[var(--color-text)] hover:bg-[var(--color-bg-secondary)]"
                            } disabled:opacity-50`}
                          >
                            {item.id === "join-community" && communityJoining
                              ? "Joining..."
                              : item.action}
                          </button>
                        )}

                        {item.status === "completed" && (
                          <span className="flex-shrink-0 text-xs lg:text-sm text-[var(--color-success)] font-medium">
                            ✓ Completed
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Learn How It Works Section */}
            <div className="bg-[var(--color-bg-primary)] rounded-xl shadow-sm border border-[var(--color-border-default)] overflow-hidden">
              <button
                onClick={() => toggleSection("learn-how")}
                className="w-full flex items-center justify-between p-4 lg:p-6 bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                    <span className="text-orange-600 font-bold">🎯</span>
                  </div>
                  <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
                    Learn how it works on Sellexplore
                  </h2>
                </div>
                <ChevronDownIcon
                  className={`w-5 h-5 text-[var(--color-text-muted)] transition-transform ${
                    expandedSections.includes("learn-how") ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Right Column - Help Sections */}
          <div className="space-y-6">
            {/* FAQ Section */}
            <div className="bg-[var(--color-bg-surface)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-4 lg:p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-6 h-6 bg-[var(--color-primary-bg)] rounded-lg flex items-center justify-center">
                  <span className="text-[var(--color-primary)] text-sm">
                    📋
                  </span>
                </div>
                <h3 className="font-semibold text-[var(--color-text-primary)]">
                  Frequently asked questions
                </h3>
              </div>

              <div className="space-y-3">
                {faqs.map((faq, index) => (
                  <a
                    key={index}
                    href={faq.link}
                    className="flex items-center justify-between py-2 text-sm text-[var(--color-primary)] hover:text-[var(--color-primary-hover)] group"
                  >
                    <span>{faq.question}</span>
                    <ExternalLinkIcon className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </a>
                ))}
              </div>
            </div>

            {/* Got Questions Section */}
            <div className="bg-[var(--color-bg-surface)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-4 lg:p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 bg-[var(--color-primary-bg)] rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-[var(--color-primary)] text-lg">
                    🤔
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--color-text-primary)] mb-2">
                    Got Questions? Find answers fast!
                  </h3>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                    We&apos;ve documented answers to questions you might have,
                    click to link to search for answers
                  </p>
                </div>
              </div>

              <button className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded-lg text-sm font-medium">
                Find Answers
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Need Help Section */}
            <div className="bg-[var(--color-bg-surface)] rounded-xl shadow-sm border border-[var(--color-border-default)] p-4 lg:p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 bg-[var(--color-primary-bg)] rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-[var(--color-primary)] text-lg">🛟</span>
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--color-text-primary)] mb-2">
                    Need help? We&apos;re always here
                  </h3>
                  <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
                    Can&apos;t find answers to questions you have? Our support
                    team is available to help you.
                  </p>
                </div>
              </div>

              <button className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--color-border-strong)] hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)] rounded-lg text-sm font-medium">
                Get Support
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GetStartedPage;