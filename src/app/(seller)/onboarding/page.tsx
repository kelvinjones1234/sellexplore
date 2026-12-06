"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useToast } from "@/src/context/toast-context";
import { CheckIcon } from "@/src/components/icons";
import { statesInNigeria } from "@/src/constants/states-in-nigeria";
import FloatingLabelInput from "@/src/components/floating-label-input";
import FloatingLabelSelect from "@/src/components/floating-label-select";
import { getNichesAction } from "@/src/actions/get-niche.actions";
import { createStoreAction } from "@/src/actions/store.actions";
import { sanitizeCallbackUrl } from "@/src/lib/auth/redirect";
import { validateStoreSlug } from "@/src/lib/slugs";

interface Niche {
  id: string;
  name: string;
}

function OnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status, update } = useSession();
  const { showToast } = useToast();

  const safeCallback = sanitizeCallbackUrl(
    searchParams.get("callbackUrl"),
    "",
  );

  const [niches, setNiches] = useState<Niche[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingNiches, setIsFetchingNiches] = useState(true);

  const [formData, setFormData] = useState({
    storeName: "",
    niche: "",
    location: "",
  });

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push(
        safeCallback
          ? `/signin?callbackUrl=${encodeURIComponent(safeCallback)}`
          : "/signin",
      );
    }
  }, [status, router, safeCallback]);

  useEffect(() => {
    const fetchNiches = async () => {
      const result = await getNichesAction();
      if (result.success && result.niches) {
        setNiches(result.niches);
      }
      setIsFetchingNiches(false);
    };

    if (status === "authenticated") {
      fetchNiches();
    }
  }, [status]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSelectChange = (name: string, value: string | number) => {
    setFormData((prev) => ({ ...prev, [name]: String(value) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!session?.user?.id) {
      showToast("Error", "You must be logged in to complete setup.", "error");
      return;
    }

    const slugCheck = validateStoreSlug(formData.storeName);
    if (!slugCheck.valid) {
      showToast("Invalid store name", slugCheck.error, "error");
      return;
    }

    setIsLoading(true);

    const result = await createStoreAction({
      storeName: formData.storeName.trim(),
      slug: slugCheck.slug,
      nicheId: formData.niche,
      location: formData.location,
    });

    if (!result.success) {
      showToast("Setup Failed", result.message, "error");
      setIsLoading(false);
      return;
    }

    await update();
    const destination = safeCallback || "/dashboard/get-started";
    showToast(
      "Store Created!",
      safeCallback
        ? "Returning you to finish cloning..."
        : "Redirecting to get started...",
      "success",
    );
    router.replace(destination);
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  const nicheOptions = niches.map((item) => ({
    value: String(item.id),
    label: item.name,
  }));

  const progressSteps = [
    { label: "Account", complete: true },
    { label: "Store Setup", complete: false },
    { label: "Go Live", complete: false },
  ];

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left Pane */}
      <div className="hidden lg:flex lg:w-2/5 relative bg-surface-container-low overflow-hidden items-center justify-center p-12">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-primary/10 via-transparent to-secondary/10 opacity-50"></div>
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-[var(--color-brand-primary)]/20 rounded-full blur-[100px] -z-10"></div>
        <div className="absolute bottom-12 -right-12 w-64 h-64 bg-secondary/20 rounded-full blur-[80px] -z-10"></div>

        <div className="relative z-10 max-w-sm">
          <h1 className="text-3xl font-headline font-bold text-on-surface leading-tight mb-6">
            Let&apos;s set up <br />
            <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              your store.
            </span>
          </h1>
          <p className="text-on-surface-variant leading-relaxed mb-10">
            You&apos;re almost there. Tell us a bit about your business so we
            can personalize your experience.
          </p>

          <div className="space-y-6">
            {progressSteps.map((step, index) => (
              <div key={step.label} className="flex items-center gap-4">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                    step.complete
                      ? "bg-[var(--color-brand-primary)] text-on-primary"
                      : "bg-surface-container-highest text-on-surface-variant border border-outline"
                  }`}
                >
                  {step.complete ? (
                    <CheckIcon className="w-5 h-5" />
                  ) : (
                    index + 1
                  )}
                </div>
                <div>
                  <p
                    className={`font-semibold text-sm ${step.complete ? "text-primary" : "text-on-surface"}`}
                  >
                    {step.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Pane - Form */}
      <div className="w-full lg:w-3/5 flex items-center justify-center pt-16 p-6 sm:p-12">
        <div className="w-full max-w-lg space-y-8">
          <div className="text-center lg:text-left">
            <h2 className="text-2xl sm:text-3xl font-headline font-bold text-on-surface">
              Store Information
            </h2>
            <p className="text-sm text-on-surface-variant mt-2">
              Set up the basics for your online store.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 mt-8">
            <div className="grid grid-cols-1 gap-5">
              <FloatingLabelInput
                type="text"
                name="storeName"
                value={formData.storeName}
                onChange={handleChange}
                placeholder="Store Name"
                required
              />

              <FloatingLabelSelect
                name="niche"
                value={formData.niche}
                onChange={(val) => handleSelectChange("niche", val)}
                placeholder={
                  isFetchingNiches
                    ? "Loading niches..."
                    : niches.length === 0
                      ? "No niches available"
                      : "Select a Business Niche"
                }
                options={nicheOptions}
                disabled={isFetchingNiches}
              />

              <FloatingLabelSelect
                name="location"
                value={formData.location}
                onChange={(val) => handleSelectChange("location", val)}
                placeholder="Select a Location"
                options={statesInNigeria.map((state) => ({
                  value: state,
                  label: state,
                }))}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || isFetchingNiches}
              className="w-full bg-[var(--color-brand-primary)] px-8 py-4 rounded-full font-headline font-bold text-lg hover:-translate-y-0.5 transition-transform shadow-xl shadow-primary/20 mt-4 disabled:opacity-70 disabled:hover:translate-y-0 flex justify-center items-center gap-2 text-[var(--color-on-brand)]"
            >
              {isLoading ? "Setting Up Store..." : "Complete Setup"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-background">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
        </div>
      }
    >
      <OnboardingForm />
    </Suspense>
  );
}
