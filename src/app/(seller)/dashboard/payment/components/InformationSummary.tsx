"use client";
import { useState } from "react";
import { submitVerificationAction } from "@/src/actions/verification.actions";
import { useRouter } from "next/navigation";
import { BadgeCheckIcon, FingerprintIcon, LandmarkIcon, Loader2Icon, MapPinIcon, EditIcon, UserIcon } from "@/src/components/icons";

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

interface InformationSummaryProps {
  userData: UserData;
}

interface SummaryFieldProps {
  label: string;
  value?: string;
  fullWidth?: boolean;
}

const SummaryField: React.FC<SummaryFieldProps> = ({
  label,
  value,
  fullWidth,
}) => (
  <div className={fullWidth ? "col-span-2" : undefined}>
    <dt className="text-xs text-[var(--color-text-muted)] mb-1">{label}</dt>
    <dd className="text-sm font-medium text-[var(--color-text-primary)]">
      {value || "Not provided"}
    </dd>
  </div>
);

interface SummarySectionProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}

const SummarySection: React.FC<SummarySectionProps> = ({
  title,
  icon: Icon,
  children,
}) => (
  <section className="py-5 first:pt-0 last:pb-0">
    <div className="flex items-center gap-2 mb-4">
      <Icon className="w-5 h-5 text-[var(--color-text-secondary)]" />
      <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
        {title}
      </h3>
    </div>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5">{children}</dl>
  </section>
);

const InformationSummary: React.FC<InformationSummaryProps> = ({ userData }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const res = await submitVerificationAction();
      if (!res.success) {
        alert(res.error);
        return;
      }
      console.log("Final submission:", res.message);

      // Show success message
      alert("Account setup completed successfully!");

      // Redirect to wallet after alert closes
      router.push("/dashboard/payment/wallet");
    } catch (error: unknown) {
      console.error("Submission error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "An error occurred during submission. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = () => {
    console.log("Edit requested");
  };

  const maskId = (value?: string) =>
    value ? `***-***-${value.slice(-4)}` : undefined;

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-8 text-center">
        <div className="w-14 h-14 rounded-full bg-[var(--color-success)]/10 flex items-center justify-center mx-auto mb-4">
          <BadgeCheckIcon className="w-7 h-7 text-[var(--color-success)]" />
        </div>
        <h2 className="text-xl font-bold text-[var(--color-text-primary)] mb-2">
          Information Summary
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Here&apos;s a summary of the information you provided
        </p>
      </div>

      {/* Summary Card */}
      <div className="w-full bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-2xl p-6 shadow-sm divide-y divide-[var(--color-border-default)]">
        {/* Basic Information */}
        <SummarySection title="Basic Information" icon={UserIcon}>
          <SummaryField label="First Name" value={userData.firstName} />
          <SummaryField label="Last Name" value={userData.lastName} />
        </SummarySection>

        {/* BVN Information */}
        <SummarySection title="BVN Information" icon={LandmarkIcon}>
          <SummaryField label="BVN" value={maskId(userData.bvn)} fullWidth />
        </SummarySection>

        {/* NIN Information */}
        <SummarySection title="NIN Information" icon={FingerprintIcon}>
          <SummaryField label="NIN" value={maskId(userData.nin)} fullWidth />
        </SummarySection>

        {/* Address Information */}
        <SummarySection title="Address Information" icon={MapPinIcon}>
          <SummaryField label="City" value={userData.city} />
          <SummaryField label="State" value={userData.state} />
          <SummaryField label="LGA" value={userData.lga} />
          <SummaryField label="Street Address" value={userData.street} fullWidth />
        </SummarySection>
      </div>

      {/* Actions */}
      <div className="w-full flex justify-between mt-6 gap-4">
        <button
          type="button"
          onClick={handleEdit}
          className="flex-1 py-3 px-4 rounded-xl text-sm font-medium bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] border border-[var(--color-border-default)] hover:bg-[var(--color-bg-surface)] transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          <EditIcon className="w-4 h-4" />
          Edit
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="flex-1 py-3 px-4 rounded-xl text-sm font-medium bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] shadow-lg shadow-[var(--color-brand-primary)]/20 hover:bg-[var(--color-brand-hover)] transition-all active:scale-[0.98] disabled:opacity-70 flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2Icon className="w-4 h-4 animate-spin" />
              Submitting...
            </>
          ) : (
            "Submit"
          )}
        </button>
      </div>
    </div>
  );
};

export default InformationSummary;
