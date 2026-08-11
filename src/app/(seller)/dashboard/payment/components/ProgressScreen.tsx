"use client";

import React from "react";
import { ArrowRightIcon, CheckIcon, ListChecksIcon } from "@/src/components/icons";

interface ProgressScreenProps {
  goNext: () => void;
  completedSteps: number[];
}

const ProgressScreen: React.FC<ProgressScreenProps> = ({
  goNext,
  completedSteps,
}) => {
  const progressItems = [
    { id: 2, name: "Basic Info", completed: completedSteps.includes(2) },
    { id: 3, name: "BVN", completed: completedSteps.includes(3) },
    { id: 4, name: "NIN", completed: completedSteps.includes(4) },
    { id: 5, name: "Address", completed: completedSteps.includes(5) },
  ];

  const totalCompleted = progressItems.filter((item) => item.completed).length;
  const progressPercentage = Math.round(
    (totalCompleted / progressItems.length) * 100
  );

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-[600px] mx-auto py-8 px-4">
      {/* Header Section (Uniform Style) */}
      <div className="mb-8 text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-[#47BDA2] to-[#2e9e85] text-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
          <ListChecksIcon className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-[var(--color-heading)] mb-2">
          Setup in Progress
        </h1>
        <p className="text-[var(--color-text-secondary)] text-sm">
          Pick up exactly where you left off.
        </p>
      </div>

      {/* Progress Container (Card Style) */}
      <div className="w-full bg-[var(--color-bg)] border border-[var(--color-border-default)] rounded-2xl p-6 shadow-sm mb-8">
        {/* Progress Header */}
        <div className="flex justify-between items-center mb-4">
          <span className="text-sm font-medium text-[var(--color-heading)]">
            Completion Status
          </span>
          <span className="text-sm font-bold text-[#47BDA2]">
            {progressPercentage}%
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-[var(--color-bg-secondary)] rounded-full h-2 mb-8 overflow-hidden">
          <div
            className="bg-[#47BDA2] h-full rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        {/* Progress Items */}
        <div className="space-y-4">
          {progressItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between group"
            >
              <span
                className={`text-sm font-medium transition-colors ${
                  item.completed
                    ? "text-[var(--color-text-primary)]"
                    : "text-[var(--color-text-muted)]"
                }`}
              >
                {item.name}
              </span>

              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                  item.completed
                    ? "bg-[#47BDA2] text-white"
                    : "bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)]"
                }`}
              >
                {item.completed && (
                  <CheckIcon className="w-3 h-3" strokeWidth={3} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Continue Button (Standard Style) */}
      <button
        onClick={goNext}
        className="w-full py-3 bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] shadow-lg shadow-[var(--color-brand-primary)]/20 rounded-xl font-medium hover:bg-[var(--color-brand-hover)] transition-all active:scale-95 flex items-center justify-center gap-2"
      >
        <span>Continue Setup</span>
        <ArrowRightIcon className="w-5 h-5" />
      </button>
    </div>
  );
};

export default ProgressScreen;