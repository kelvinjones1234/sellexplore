"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { getCsrfToken, getSession, useSession } from "next-auth/react";
import { CheckCircle2Icon, XIcon } from "@/src/components/icons";
import { getNichesAction } from "@/src/actions/get-niche.actions";
import {
  checkStoreSlugAction,
  createStoreAction,
} from "@/src/actions/store.actions";
import { statesInNigeria } from "@/src/constants/states-in-nigeria";
import { useToast } from "@/src/context/toast-context";
import { getStoreDomain, getStoreUrl } from "@/src/lib/site";
import { slugify, validateStoreSlug } from "@/src/lib/slugs";
import { validateNigerianWhatsApp } from "@/src/lib/whatsapp";
import {
  OnboardingDesktopRail,
  OnboardingMobileHeader,
  type OnboardingStep,
} from "./_components/OnboardingChrome";
import { StepBusinessForm } from "./_components/StepBusinessForm";
import {
  StepIdentityForm,
  type SlugCheckStatus,
} from "./_components/StepIdentityForm";
import { StepLaunchComplete } from "./_components/StepLaunchComplete";

export interface OnboardingNiche {
  id: string;
  name: string;
}

interface OnboardingClientProps {
  userId: string;
  userEmail: string;
  userFirstName: string;
  initialEmailVerified: boolean;
  emailJustVerified: boolean;
  initialNiches: OnboardingNiche[];
  initialNichesError: string | null;
  safeCallback: string;
}

interface OnboardingFieldErrors {
  storeName?: string;
  slug?: string;
  nicheId?: string;
  location?: string;
  whatsapp?: string;
  form?: string;
}

interface OnboardingDraft {
  step: 1 | 2;
  storeName: string;
  slug: string;
  slugManuallyEdited: boolean;
  nicheId: string;
  location: string;
  whatsapp: string;
}

interface SlugCheckResultState {
  slug: string;
  available: boolean;
  reason?: string;
}

const EMPTY_DRAFT: OnboardingDraft = {
  step: 1,
  storeName: "",
  slug: "",
  slugManuallyEdited: false,
  nicheId: "",
  location: "",
  whatsapp: "",
};

const subscribeHydration = () => () => {};

function getDraftStorageKey(userId: string): string {
  return `riff:onboarding-draft:${userId}`;
}

function readStoredDraft(userId: string): OnboardingDraft | null {
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    const storeName =
      typeof parsed.storeName === "string" ? parsed.storeName : "";
    const slugManuallyEdited = Boolean(parsed.slugManuallyEdited);
    const slug =
      typeof parsed.slug === "string"
        ? parsed.slug
        : slugManuallyEdited
          ? ""
          : slugify(storeName, { maxLength: 63, fallback: "" });
    const step: 1 | 2 =
      parsed.step === 2 && storeName.trim().length >= 2 ? 2 : 1;

    return {
      step,
      storeName,
      slug,
      slugManuallyEdited,
      nicheId: typeof parsed.nicheId === "string" ? parsed.nicheId : "",
      location: typeof parsed.location === "string" ? parsed.location : "",
      whatsapp: typeof parsed.whatsapp === "string" ? parsed.whatsapp : "",
    };
  } catch {
    return null;
  }
}

export default function OnboardingClient({
  userId,
  userEmail,
  userFirstName,
  initialEmailVerified,
  emailJustVerified,
  initialNiches,
  initialNichesError,
  safeCallback,
}: OnboardingClientProps) {
  const router = useRouter();
  const { update } = useSession();
  const { showToast } = useToast();

  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const [localDraft, setLocalDraft] = useState<OnboardingDraft | null>(null);
  const [fieldErrors, setFieldErrors] = useState<OnboardingFieldErrors>({});

  const [niches, setNiches] = useState<OnboardingNiche[]>(initialNiches);
  const [nichesError, setNichesError] = useState<string | null>(
    initialNichesError,
  );
  const [isFetchingNiches, setIsFetchingNiches] = useState(false);

  const [slugCheckResult, setSlugCheckResult] =
    useState<SlugCheckResultState | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdStore, setCreatedStore] = useState<{
    id: string;
    store_name: string;
    slug: string;
  } | null>(null);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);

  const [emailVerified, setEmailVerified] = useState(initialEmailVerified);
  const [showVerifiedBanner, setShowVerifiedBanner] =
    useState(emailJustVerified);
  const [isResendingEmail, setIsResendingEmail] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const isSubmittingRef = useRef(false);
  const slugCheckSeqRef = useRef(0);
  const cleanedVerifyParamRef = useRef(false);

  // Hydrate saved draft once client-side without synchronous setState in useEffect
  const persistedDraft = useMemo(() => {
    if (!isHydrated) return null;
    return readStoredDraft(userId);
  }, [isHydrated, userId]);

  const activeDraft = localDraft ?? persistedDraft ?? EMPTY_DRAFT;
  const step: OnboardingStep = createdStore ? 3 : activeDraft.step;

  const updateDraft = useCallback(
    (updater: (prev: OnboardingDraft) => OnboardingDraft) => {
      setLocalDraft((prevLocal) => {
        const base =
          prevLocal ??
          (isHydrated ? readStoredDraft(userId) : null) ??
          EMPTY_DRAFT;
        return updater(base);
      });
    },
    [isHydrated, userId],
  );

  // Strip ?emailVerified=1 cleanly after showing the confirmation banner
  useEffect(() => {
    if (!emailJustVerified || cleanedVerifyParamRef.current) return;
    cleanedVerifyParamRef.current = true;
    const nextUrl = safeCallback
      ? `/onboarding?callbackUrl=${encodeURIComponent(safeCallback)}`
      : "/onboarding";
    router.replace(nextUrl, { scroll: false });
  }, [emailJustVerified, router, safeCallback]);

  // Persist draft across refreshes while store is not yet created
  useEffect(() => {
    if (!isHydrated || createdStore || !localDraft) return;
    try {
      window.localStorage.setItem(
        getDraftStorageKey(userId),
        JSON.stringify(localDraft),
      );
    } catch {
      // Ignore storage quota / private-browsing failures
    }
  }, [createdStore, isHydrated, localDraft, userId]);

  // Resend cooldown countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const effectiveSlug = useMemo(
    () =>
      slugify(activeDraft.slug || activeDraft.storeName, {
        maxLength: 63,
        fallback: "",
      }),
    [activeDraft.slug, activeDraft.storeName],
  );

  const suggestedSlug = useMemo(
    () => slugify(activeDraft.storeName, { maxLength: 63, fallback: "" }),
    [activeDraft.storeName],
  );

  const rawSlugCandidate = (activeDraft.slug || activeDraft.storeName).trim();

  const clientSlugValidation = useMemo(() => {
    if (!rawSlugCandidate) return null;
    return validateStoreSlug(rawSlugCandidate);
  }, [rawSlugCandidate]);

  // Debounced (~350ms) server slug availability check
  useEffect(() => {
    if (!isHydrated || createdStore) return;
    if (!clientSlugValidation || !clientSlugValidation.valid) return;

    const targetSlug = clientSlugValidation.slug;
    const seq = ++slugCheckSeqRef.current;

    const timer = window.setTimeout(async () => {
      try {
        const res = await checkStoreSlugAction(targetSlug);
        if (seq !== slugCheckSeqRef.current) return;
        setSlugCheckResult({
          slug: targetSlug,
          available: res.available,
          reason: res.available
            ? undefined
            : res.reason || "That store link is already taken or reserved.",
        });
      } catch {
        if (seq !== slugCheckSeqRef.current) return;
        setSlugCheckResult({
          slug: targetSlug,
          available: false,
          reason: "Unable to verify link availability right now.",
        });
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [clientSlugValidation, createdStore, isHydrated]);

  let slugStatus: SlugCheckStatus = "idle";
  let slugStatusReason: string | null = null;
  if (rawSlugCandidate && clientSlugValidation) {
    if (!clientSlugValidation.valid) {
      slugStatus = "unavailable";
      slugStatusReason = clientSlugValidation.error;
    } else if (slugCheckResult?.slug === clientSlugValidation.slug) {
      slugStatus = slugCheckResult.available ? "available" : "unavailable";
      slugStatusReason = slugCheckResult.reason ?? null;
    } else {
      slugStatus = "checking";
    }
  }

  const handleRetryNiches = useCallback(async () => {
    setIsFetchingNiches(true);
    setNichesError(null);
    try {
      const result = await getNichesAction();
      if (result.success && result.niches) {
        setNiches(result.niches);
        if (result.niches.length === 0) {
          setNichesError("No business niches are currently available.");
        }
      } else {
        setNichesError(result.message || "Unable to load business niches.");
      }
    } catch {
      setNichesError("Unable to load business niches. Please retry.");
    } finally {
      setIsFetchingNiches(false);
    }
  }, []);

  const handleStoreNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    updateDraft((prev) => ({
      ...prev,
      storeName: value,
      slug: prev.slugManuallyEdited
        ? prev.slug
        : slugify(value, { maxLength: 63, fallback: "" }),
    }));
    setFieldErrors((prev) => ({
      ...prev,
      storeName: undefined,
      slug: activeDraft.slugManuallyEdited ? prev.slug : undefined,
      form: undefined,
    }));
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-+/, "");
    updateDraft((prev) => ({
      ...prev,
      slug: cleaned,
      slugManuallyEdited: true,
    }));
    setFieldErrors((prev) => ({ ...prev, slug: undefined, form: undefined }));
  };

  const handleUseSuggestedSlug = () => {
    updateDraft((prev) => ({
      ...prev,
      slug: slugify(prev.storeName, { maxLength: 63, fallback: "" }),
      slugManuallyEdited: false,
    }));
    setFieldErrors((prev) => ({ ...prev, slug: undefined, form: undefined }));
  };

  const handleContinueToStep2 = async () => {
    const trimmedName = activeDraft.storeName.trim();
    if (trimmedName.length < 2) {
      setFieldErrors({
        storeName: "Store name must be at least 2 characters long.",
      });
      return;
    }

    const slugInput = (activeDraft.slug || trimmedName).trim();
    const clientCheck = validateStoreSlug(slugInput);
    if (!clientCheck.valid) {
      setFieldErrors({ slug: clientCheck.error });
      return;
    }

    if (slugStatus === "checking") {
      return;
    }

    if (slugStatus === "unavailable") {
      setFieldErrors({
        slug: slugStatusReason || "Please choose an available store link.",
      });
      return;
    }

    if (slugStatus !== "available") {
      const res = await checkStoreSlugAction(clientCheck.slug);
      setSlugCheckResult({
        slug: clientCheck.slug,
        available: res.available,
        reason: res.available
          ? undefined
          : res.reason || "That store link is already taken or reserved.",
      });
      if (!res.available) {
        setFieldErrors({
          slug:
            res.reason || "That store link is already taken or reserved.",
        });
        return;
      }
    }

    setFieldErrors({});
    updateDraft((prev) => ({ ...prev, step: 2 }));
  };

  const whatsappPreview = useMemo(() => {
    const trimmed = activeDraft.whatsapp.trim();
    if (!trimmed) return null;
    const check = validateNigerianWhatsApp(trimmed);
    return check.valid ? check.normalized : null;
  }, [activeDraft.whatsapp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    const nextErrors: OnboardingFieldErrors = {};
    if (!activeDraft.nicheId.trim()) {
      nextErrors.nicheId = "Please select a business niche.";
    }
    if (!activeDraft.location.trim()) {
      nextErrors.location = "Please select your state.";
    }
    const trimmedWhatsapp = activeDraft.whatsapp.trim();
    if (trimmedWhatsapp) {
      const waCheck = validateNigerianWhatsApp(trimmedWhatsapp);
      if (!waCheck.valid) {
        nextErrors.whatsapp = waCheck.error;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    const trimmedName = activeDraft.storeName.trim();
    const slugCandidate = slugify(activeDraft.slug || trimmedName, {
      maxLength: 63,
      fallback: "",
    });

    let didComplete = false;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const result = await createStoreAction({
        storeName: trimmedName,
        slug: slugCandidate,
        nicheId: activeDraft.nicheId,
        location: activeDraft.location,
        whatsapp: trimmedWhatsapp || undefined,
      });

      if (!result.success) {
        const serverErrors = result.fieldErrors ?? {};
        setFieldErrors({
          ...serverErrors,
          form: result.message,
        });
        if (serverErrors.slug && slugCandidate) {
          setSlugCheckResult({
            slug: slugCandidate,
            available: false,
            reason: serverErrors.slug,
          });
        }
        if (serverErrors.storeName || serverErrors.slug) {
          updateDraft((prev) => ({ ...prev, step: 1 }));
        }
        showToast("Setup Failed", result.message, "error");
        return;
      }

      try {
        window.localStorage.removeItem(getDraftStorageKey(userId));
      } catch {
        // Ignore storage errors
      }

      try {
        const updated = (await update()) as
          | { user?: { id?: string; hasStore?: boolean } }
          | null
          | undefined;
        if (!updated?.user?.hasStore) {
          const csrfToken = await getCsrfToken();
          if (csrfToken) {
            await fetch("/api/auth/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "same-origin",
              body: JSON.stringify({ csrfToken }),
            });
            await getSession();
          }
        }
      } catch {
        // Session cookie refreshes on navigation; do not block completion
      }

      if (safeCallback) {
        didComplete = true;
        const isCloneCallback =
          safeCallback.startsWith("/wholesale/") ||
          safeCallback.startsWith("/clone/");
        showToast(
          "Store Created!",
          isCloneCallback
            ? "Returning you to finish cloning..."
            : "Your Riff storefront is live.",
          "success",
        );
        window.location.replace(safeCallback);
        return;
      }

      if (result.store) {
        didComplete = true;
        setIsSubmitting(false);
        setCreatedStore(result.store);
        showToast("Store Created!", "Your Riff storefront is live.", "success");
      } else {
        didComplete = true;
        window.location.replace("/dashboard/overview");
      }
    } catch {
      const message =
        "Something went wrong while creating your store. Please try again.";
      setFieldErrors({ form: message });
      showToast("Setup Failed", message, "error");
    } finally {
      if (!didComplete) {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    }
  };

  const handleCopyStoreUrl = async () => {
    if (!createdStore) return;
    const url = getStoreUrl(createdStore.slug);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedStoreUrl(true);
      showToast("Store link copied", url, "success");
      window.setTimeout(() => setCopiedStoreUrl(false), 2000);
    } catch {
      showToast("Copy failed", "Copy the storefront link manually.", "error");
    }
  };

  const handleResendVerification = async () => {
    if (isResendingEmail || resendCooldown > 0) return;
    setIsResendingEmail(true);
    setResendError(null);
    setResendFeedback(null);

    try {
      const res = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        alreadyVerified?: boolean;
        message?: string;
        error?: string;
      };

      if (res.status === 429) {
        const retryAfterRaw = Number.parseInt(
          res.headers.get("Retry-After") ?? "60",
          10,
        );
        const seconds =
          Number.isFinite(retryAfterRaw) && retryAfterRaw > 0
            ? retryAfterRaw
            : 60;
        setResendCooldown(seconds);
        const msg =
          payload.error ||
          `Please wait ${seconds}s before requesting another verification email.`;
        setResendError(msg);
        showToast("Please wait", msg, "error");
        return;
      }

      if (!res.ok) {
        const msg =
          payload.error ||
          payload.message ||
          "Could not resend verification email.";
        setResendError(msg);
        showToast("Resend failed", msg, "error");
        return;
      }

      if (payload.alreadyVerified) {
        setEmailVerified(true);
        setResendFeedback("Your email is already verified.");
        showToast("Email verified", "Your email is already verified.", "success");
        return;
      }

      setResendCooldown(60);
      const successMsg =
        payload.message ||
        "Verification email sent. Check your inbox and spam folder.";
      setResendFeedback(successMsg);
      showToast("Verification sent", successMsg, "success");
    } catch {
      const msg = "Unable to send verification email right now.";
      setResendError(msg);
      showToast("Resend failed", msg, "error");
    } finally {
      setIsResendingEmail(false);
    }
  };

  const nicheOptions = useMemo(
    () => niches.map((item) => ({ value: String(item.id), label: item.name })),
    [niches],
  );

  const locationOptions = useMemo(
    () => statesInNigeria.map((state) => ({ value: state, label: state })),
    [],
  );

  const selectedNicheName = useMemo(
    () => niches.find((n) => String(n.id) === activeDraft.nicheId)?.name ?? "",
    [niches, activeDraft.nicheId],
  );

  const previewDomain = getStoreDomain(effectiveSlug || "your-store");
  const progressPercent = step === 1 ? 33 : step === 2 ? 66 : 100;

  return (
    <div className="min-h-[100dvh] bg-[var(--color-canvas-mist)] text-[var(--dash-ink)] overflow-x-clip flex flex-col lg:flex-row">
      <OnboardingMobileHeader step={step} progressPercent={progressPercent} />

      <OnboardingDesktopRail
        step={step}
        userFirstName={userFirstName}
        storeName={createdStore?.store_name ?? activeDraft.storeName}
        previewDomain={
          createdStore ? getStoreDomain(createdStore.slug) : previewDomain
        }
        nicheName={selectedNicheName}
        location={activeDraft.location}
      />

      {/* Main Onboarding Card */}
      <main className="flex-1 flex items-start lg:items-center justify-center px-3.5 sm:px-6 lg:px-10 py-5 sm:py-8 lg:py-10 min-w-0">
        <div className="w-full max-w-[520px] space-y-4 min-w-0">
          {showVerifiedBanner && (
            <div
              role="status"
              className="rounded-[14px] bg-[var(--dash-success-soft)] pl-4 pr-1.5 py-2.5 flex items-center justify-between gap-2 text-[var(--dash-success)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2Icon
                  className="w-4 h-4 shrink-0"
                  strokeWidth={1.8}
                />
                <p className="text-[12.5px] font-medium leading-[1.35]">
                  Email verified. Finish setting up your store below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVerifiedBanner(false)}
                aria-label="Dismiss verification confirmation"
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center hover:bg-white active:scale-[0.96] transition-[background-color,transform] duration-150 shrink-0 cursor-pointer"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          )}

          <div className="rounded-[20px] sm:rounded-[24px] bg-white p-5 sm:p-8">
            {step === 1 && (
              <StepIdentityForm
                storeName={activeDraft.storeName}
                slug={activeDraft.slug}
                slugManuallyEdited={activeDraft.slugManuallyEdited}
                suggestedSlug={suggestedSlug}
                previewDomain={previewDomain}
                slugStatus={slugStatus}
                slugStatusReason={slugStatusReason}
                storeNameError={fieldErrors.storeName}
                slugError={fieldErrors.slug}
                onStoreNameChange={handleStoreNameChange}
                onSlugChange={handleSlugChange}
                onUseSuggestedSlug={handleUseSuggestedSlug}
                onContinue={() => void handleContinueToStep2()}
              />
            )}

            {step === 2 && (
              <StepBusinessForm
                storeName={activeDraft.storeName}
                previewDomain={previewDomain}
                nicheId={activeDraft.nicheId}
                location={activeDraft.location}
                whatsapp={activeDraft.whatsapp}
                whatsappPreview={whatsappPreview}
                nicheOptions={nicheOptions}
                locationOptions={locationOptions}
                isFetchingNiches={isFetchingNiches}
                nichesEmpty={niches.length === 0}
                nichesError={nichesError}
                isSubmitting={isSubmitting}
                fieldErrors={fieldErrors}
                onNicheChange={(value) => {
                  updateDraft((prev) => ({
                    ...prev,
                    nicheId: value,
                  }));
                  setFieldErrors((prev) => ({
                    ...prev,
                    nicheId: undefined,
                    form: undefined,
                  }));
                }}
                onLocationChange={(value) => {
                  updateDraft((prev) => ({
                    ...prev,
                    location: value,
                  }));
                  setFieldErrors((prev) => ({
                    ...prev,
                    location: undefined,
                    form: undefined,
                  }));
                }}
                onWhatsappChange={(e) => {
                  updateDraft((prev) => ({
                    ...prev,
                    whatsapp: e.target.value,
                  }));
                  setFieldErrors((prev) => ({
                    ...prev,
                    whatsapp: undefined,
                    form: undefined,
                  }));
                }}
                onRetryNiches={() => void handleRetryNiches()}
                onBack={() => {
                  setFieldErrors({});
                  updateDraft((prev) => ({ ...prev, step: 1 }));
                }}
                onSubmit={handleSubmit}
              />
            )}

            {step === 3 && createdStore && (
              <StepLaunchComplete
                createdStore={createdStore}
                userEmail={userEmail}
                emailVerified={emailVerified}
                copiedStoreUrl={copiedStoreUrl}
                isResendingEmail={isResendingEmail}
                resendCooldown={resendCooldown}
                resendFeedback={resendFeedback}
                resendError={resendError}
                onCopyStoreUrl={() => void handleCopyStoreUrl()}
                onResendVerification={() => void handleResendVerification()}
              />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
