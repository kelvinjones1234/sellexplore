"use client";
import React, { useState } from "react";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { submitBvnAction } from "@/src/actions/verification.actions";
import { AlertCircleIcon, ArrowRightIcon, Loader2Icon, LockIcon, ShieldCheckIcon } from "@/src/components/icons";

interface UserData {
  firstName?: string;
  lastName?: string;
  bvn?: string;
  nin?: string;
  state?: string;
  lga?: string;
  city?: string;
  street?: string;
}

interface BvnScreenProps {
  userData: UserData;
  updateUserData: (data: Partial<UserData>) => void;
  goNext: () => void;
  markStepComplete: (stepId: number) => void;
}

const BvnScreen: React.FC<BvnScreenProps> = ({
  userData,
  updateUserData,
  goNext,
  markStepComplete,
}) => {
  const [bvn, setBvn] = useState(userData.bvn || "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleNext = async () => {
    if (!bvn) {
      setError("Please enter your BVN");
      return;
    }

    if (bvn.length !== 11) {
      setError("BVN must be 11 digits");
      return;
    }

    setLoading(true);
    try {
      const res = await submitBvnAction({ bvn });
      if (!res.success) {
        setError(res.error);
        return;
      }
      if (!res.verified) {
        setError(
          `Verification Failed. The name provided did not match the name on record. Please confirm the name linked to your BVN and try again. Confidence: ${res.confidence}`
        );
        return;
      }
      updateUserData({ bvn });
      markStepComplete(3); // Mark BVN step as complete
      goNext();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An error occurred. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBvnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, ""); // Only allow digits
    if (value.length <= 11) {
      setBvn(value);
      setError(null);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-[600px] mx-auto py-8 px-4">
      {/* Header Section (Uniform Style) */}
      <div className="mb-8 text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
          <ShieldCheckIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-heading)] mb-2">
          Identity Verification
        </h2>
        <p className="text-[var(--color-text-secondary)] text-sm">
          We need to confirm it&apos;s really you.
        </p>
      </div>

      {/* Main Card Container */}
      <div className="w-full bg-[var(--color-bg)] border border-[var(--color-border-default)] rounded-2xl p-6 shadow-sm">
        
        {/* Security Note */}
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 mb-6 flex gap-3 items-start">
          <LockIcon className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-900">
            <p className="font-semibold mb-1">Your data is secure</p>
            <p className="opacity-90 text-xs sm:text-sm">
              Your BVN is only used to verify your identity and is not stored or shared publicly.
            </p>
          </div>
        </div>

        {/* Input Fields */}
        <div className="space-y-6">
          <FloatingLabelInput
            type="text"
            name="bvn"
            value={bvn}
            onChange={handleBvnChange}
            placeholder="Bank Verification Number (BVN)"
            error={error && !bvn ? "Required" : ""}
          />
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 text-red-600 text-xs bg-red-50 p-4 rounded-lg border border-red-100 flex gap-2 items-start">
            <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Button */}
        <button
          onClick={handleNext}
          disabled={loading || !bvn || bvn.length !== 11}
          className="w-full mt-8 py-3 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] shadow-lg shadow-[var(--color-brand-primary)]/20 rounded-xl font-medium hover:bg-[var(--color-brand-hover)] transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2Icon className="w-5 h-5 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <>
              <span>Verify & Continue</span>
              <ArrowRightIcon className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default BvnScreen;