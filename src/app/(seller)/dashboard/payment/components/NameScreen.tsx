"use client";
import { useState } from "react";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import { submitNameAction } from "@/src/actions/verification.actions";

import { AlertTriangleIcon, ArrowRightIcon, Loader2Icon, UserIcon } from "@/src/components/icons";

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

interface NameScreenProps {
  userData: UserData;
  updateUserData: (data: Partial<UserData>) => void;
  goNext: () => void;
  markStepComplete: (stepId: number) => void;
}

const NameScreen: React.FC<NameScreenProps> = ({
  userData,
  updateUserData,
  goNext,
  markStepComplete,
}) => {
  const [firstName, setFirstName] = useState(userData.firstName || "");
  const [lastName, setLastName] = useState(userData.lastName || "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleNext = async () => {
    if (!firstName || !lastName) {
      setError("Please enter both first name and last name.");
      return;
    }

    setLoading(true);
    try {
      const res = await submitNameAction({
        first_name: firstName,
        last_name: lastName,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      updateUserData({
        firstName,
        lastName,
      });

      markStepComplete(2); // Mark name step as complete
      goNext();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An error occurred. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-[600px] mx-auto py-8 px-4">
      {/* Header Section (Uniform Style) */}
      <div className="mb-8 text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
          <UserIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-heading)] mb-2">
          Legal Identity
        </h2>
        <p className="text-[var(--color-text-secondary)] text-sm">
          Please provide your official details.
        </p>
      </div>

      {/* Main Card Container */}
      <div className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border-default)] rounded-2xl p-6 shadow-sm">
        {/* Important Note - Stylized */}
        <div className="bg-amber-50  border border-[var(--color-border-default)] rounded-xl p-4 mb-6 flex gap-3 items-start">
          <div className="text-sm text-amber-900">
            <div className="font-semibold mb-4 flex gap-2 items-center">
              <AlertTriangleIcon className="w-4 h-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
              <p>Important!</p>
            </div>
            <ul className="list-disc list-inside opacity-90 space-y-1 text-xs sm:text-sm">
              <li>Enter your real name as it appears on IDs.</li>
              <li>Do not use your business name here.</li>
            </ul>
          </div>
        </div>

        {/* Form Inputs */}
        <div className="space-y-5">
          <FloatingLabelInput
            type="text"
            name="firstName"
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              setError(null);
            }}
            placeholder="Legal First Name"
            error={error && !firstName ? "Required" : ""}
          />
          <FloatingLabelInput
            type="text"
            name="lastName"
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              setError(null);
            }}
            placeholder="Legal Last Name (Surname)"
            error={error && !lastName ? "Required" : ""}
          />
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 text-red-500 text-xs bg-red-50 p-3 rounded-lg border border-red-100 text-center">
            {error}
          </div>
        )}

        {/* Action Button */}
        <button
          onClick={handleNext}
          disabled={loading || !firstName || !lastName}
          className="w-full mt-8 py-3 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] shadow-lg shadow-[var(--color-brand-primary)]/20 rounded-xl font-medium hover:bg-[var(--color-brand-hover)] transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2Icon className="w-5 h-5 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <>
              <span>Continue</span>
              <ArrowRightIcon className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default NameScreen;
