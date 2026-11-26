"use client";

import React from "react";
import FloatingLabelTextarea from "@/src/components/floating-label-textarea";

interface ExtraInfoStepProps {
  orderNotes: string;
  onChange: (notes: string) => void;
  onNext: () => void;
  onBack: () => void;
}

const ExtraInfoStep: React.FC<ExtraInfoStepProps> = ({
  orderNotes,
  onChange,
  onNext,
  onBack,
}) => {
  return (
    <div className="space-y-4">
      <FloatingLabelTextarea
        name="orderNotes"
        placeholder="Order notes (optional)"
        rows={4}
        value={orderNotes}
        onChange={(e) => onChange(e.target.value)}
      />

      <div className="flex gap-3 pt-1">
        <button
          onClick={onBack}
          className="px-5 py-3 rounded-xl text-sm font-medium border border-[var(--color-border-strong)]"
        >
          Back
        </button>
        <button
          onClick={onNext}
          className="flex-1 py-3 rounded-xl font-semibold text-white bg-[var(--color-brand-primary)] hover:opacity-90 transition-opacity"
        >
          Continue
        </button>
      </div>
    </div>
  );
};

export default ExtraInfoStep;