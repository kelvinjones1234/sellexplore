"use client";
import { useState } from "react";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelSelect from "@/src/components/FloatingLabelSelect";
import { submitAddressAction } from "@/src/actions/verification.actions";
import { Loader2Icon, MapPinIcon } from "@/src/components/icons";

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

interface AddressScreenProps {
  userData: UserData;
  updateUserData: (data: Partial<UserData>) => void;
  goNext: () => void;
  markStepComplete: (stepId: number) => void;
}

const AddressScreen: React.FC<AddressScreenProps> = ({
  userData,
  updateUserData,
  goNext,
  markStepComplete,
}) => {
  const [state, setState] = useState<string>(userData.state || "FCT");
  const [lga, setLga] = useState<string>(userData.lga || "Bwari");
  const [city, setCity] = useState<string>(userData.city || "Abuja");
const [street, setStreet] = useState<string>(
    userData.street || "BEHIND ANGLICAN CHURCH"
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!state || !lga || !city || !street) {
      setError("Please fill in all address fields.");
      return;
    }

    setLoading(true);
    try {
      const res = await submitAddressAction({
        state,
        lga,
        city,
        street,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      updateUserData({
        state,
        lga,
        city,
        street,
      });

      markStepComplete(5); // Mark address step as complete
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
        <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
          <MapPinIcon className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-heading)] mb-2">
          Final Step
        </h2>
        <p className="text-[var(--color-text-secondary)] text-sm mb-1">
          Where should we send your card?
        </p>
        <span className="text-xs text-[var(--color-text-muted)]">
          Please provide your residential address.
        </span>
      </div>

      {/* Form Container (Card Style) */}
      <div className="w-full bg-[var(--color-bg)] border border-[var(--color-border-default)] rounded-2xl p-6 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* State Selection */}
          <FloatingLabelSelect
            name="state"
            value={state}
            onChange={(val) => {
              setState(val as string);
              setError(null);
            }}
            placeholder="Select State"
            options={[
              { value: "FCT", label: "FCT" },
              { value: "Lagos", label: "Lagos" },
              { value: "Kano", label: "Kano" },
              { value: "Rivers", label: "Rivers" },
              { value: "Ogun", label: "Ogun" },
            ]}
          />

          {/* LGA & City Grid */}
          <div className="grid grid-cols-2 gap-4">
            <FloatingLabelSelect
              name="lga"
              value={lga}
              onChange={(val) => {
                setLga(val as string);
                setError(null);
              }}
              placeholder="Select LGA"
              options={[
                { value: "Bwari", label: "Bwari" },
                { value: "AMAC", label: "AMAC" },
                { value: "Kuje", label: "Kuje" },
                { value: "Gwagwalada", label: "Gwagwalada" },
                { value: "Abaji", label: "Abaji" },
              ]}
            />
            <FloatingLabelInput
              name="city"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setError(null);
              }}
              placeholder="City"
            />
          </div>

          {/* Street Address */}
          <FloatingLabelInput
            name="street"
            value={street}
            onChange={(e) => {
              setStreet(e.target.value);
              setError(null);
            }}
            placeholder="Street Address"
          />

          {/* Error Message */}
          {error && (
            <div className="text-red-500 text-xs bg-red-50 p-3 rounded-lg border border-red-100 text-center">
              {error}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || !state || !lga || !city || !street}
            className="w-full py-3 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] shadow-lg shadow-[var(--color-brand-primary)]/20 rounded-xl font-medium hover:bg-[var(--color-brand-hover)] transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2Icon className="w-5 h-5 animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              "Complete Registration"
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default AddressScreen;