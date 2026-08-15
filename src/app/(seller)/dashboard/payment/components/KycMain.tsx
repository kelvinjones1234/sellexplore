"use client";
import React, { useState, useEffect } from "react";
import PaymentHomeScreen from "./PaymentHomeScreen";
import NameScreen from "./NameScreen";
import NinScreen from "./NinScreen";
import BvnScreen from "./BvnScreen";
import AddressScreen from "./AddressScreen";
import InformationSummary from "./InformationSummary";
import ProgressScreen from "./ProgressScreen";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "@/src/components/icons";
import { getVerificationSummaryAction } from "@/src/actions/verification.actions";

import { useRouter } from "next/navigation";
import Link from "next/link";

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

interface StepConfig {
  id: number;
  name: string;
  hasInputs: boolean;
}

const stepConfigs: StepConfig[] = [
  { id: 0, name: "welcome", hasInputs: false },
  { id: 1, name: "progress", hasInputs: false },
  { id: 2, name: "name", hasInputs: true },
  { id: 3, name: "bvn", hasInputs: true },
  { id: 4, name: "nin", hasInputs: true },
  { id: 5, name: "address", hasInputs: true },
  { id: 6, name: "summary", hasInputs: false },
];

const KycMain = () => {
  const [currentStep, setCurrentStep] = useState(0); // Always start at PaymentHomeScreen
  const [userData, setUserData] = useState<UserData>({});
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const router = useRouter();

  // Load existing verification data on mount so returning sellers resume.
  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await getVerificationSummaryAction();
        if (!res.success) {
          console.error("Failed to load verification summary:", res.error);
          return;
        }
        const summary = res.summary;
        setUserData({
          firstName: summary.first_name,
          lastName: summary.last_name,
          bvn: summary.bvn,
          nin: summary.nin,
          state: summary.state,
          lga: summary.lga,
          city: summary.city,
          street: summary.street,
        });

        const completed: number[] = [];
        if (summary.first_name && summary.last_name) completed.push(2);
        if (summary.bvn_verified) completed.push(3);
        if (summary.nin_verified) completed.push(4);
        if (summary.state) completed.push(5);
        setCompletedSteps(completed);

        // Check if all input steps are completed (100% progress)
        const inputStepIds = stepConfigs
          .filter((step) => step.hasInputs)
          .map((step) => step.id);
        const isComplete = inputStepIds.every((id) => completed.includes(id));
        if (isComplete) {
          router.push("/dashboard/payment/wallet");
          return;
        }

        // Jump to progress screen if any progress was made
        if (completed.length > 0) {
          setCurrentStep(1);
        }
      } catch (err) {
        console.error("Failed to load summary:", err);
      }
    };
    loadData();
  }, [router]);

  const goNext = () => {
    if (currentStep < stepConfigs.length - 1) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const getStarted = () => {
    setCurrentStep(2);
  };

  const goPrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const updateUserData = (newData: Partial<UserData>) => {
    setUserData((prev) => ({ ...prev, ...newData }));
  };

  const markStepComplete = (stepId: number) => {
    setCompletedSteps((prev) => {
      if (!prev.includes(stepId)) {
        return [...prev, stepId];
      }
      return prev;
    });
  };

  // Helper: check if current step has required data
  const isStepReady = (stepId: number): boolean => {
    switch (stepId) {
      case 2: // Name step
        return !!(userData.firstName && userData.lastName);
      case 3: // BVN step
        return !!userData.bvn;
      case 4: // NIN step
        return !!userData.nin;
      case 5: // Address step
        return !!(userData.state && userData.city && userData.street);
      default:
        return true; // Non-input steps are always considered ready
    }
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 0:
        return <PaymentHomeScreen getStarted={getStarted} />;
      case 1:
        return (
          <ProgressScreen goNext={goNext} completedSteps={completedSteps} />
        );
      case 2:
        return (
          <NameScreen
            userData={userData}
            updateUserData={updateUserData}
            goNext={goNext}
            markStepComplete={markStepComplete}
          />
        );
      case 3:
        return (
          <BvnScreen
            userData={userData}
            updateUserData={updateUserData}
            goNext={goNext}
            markStepComplete={markStepComplete}
          />
        );
      case 4:
        return (
          <NinScreen
            userData={userData}
            updateUserData={updateUserData}
            goNext={goNext}
            markStepComplete={markStepComplete}
          />
        );
      case 5:
        return (
          <AddressScreen
            userData={userData}
            updateUserData={updateUserData}
            goNext={goNext}
            markStepComplete={markStepComplete}
          />
        );
      case 6:
        return <InformationSummary userData={userData} />;
      default:
        return <PaymentHomeScreen getStarted={getStarted} />;
    }
  };

  const currentStepConfig = stepConfigs[currentStep];
  const inputSteps = stepConfigs.filter((step) => step.hasInputs);
  const currentInputStepIndex = inputSteps.findIndex(
    (step) => step.id === currentStep
  );
  const progress =
    currentInputStepIndex >= 0
      ? ((currentInputStepIndex + 1) / inputSteps.length) * 100
      : 0;

  return (
    <div className="flex flex-col min-h-[calc(100vh-75px)]">
      <header className="sticky top-0 bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)] px-4 py-3 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard/store-settings/">
              <span className="font-medium text-[var(--color-text-primary)] hover:text-[var(--color-brand-primary)] transition-colors">
                Store Settings
              </span>
            </Link>
            <span>›</span>
            <span>Payment</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-secondary)]" />
          </div>
        </div>
      </header>

      <main className="flex-1">{renderCurrentStep()}</main>
      {currentStepConfig.hasInputs && (
        <footer className="border-t bg-[var(--color-bg-primary)] sticky bottom-0 border-[var(--color-border-default)] px-4 py-3 mt-auto flex justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--color-text-secondary)]">
                {currentInputStepIndex + 1} of {inputSteps.length} complete
              </span>
            </div>
            <div className="w-full h-2 mt-2 bg-gray-200 rounded">
              <div
                className="h-2 bg-green-500 rounded transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={goPrev}
              disabled={currentStep === 0}
              className="p-2 rounded-full bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-surface)] disabled:opacity-40"
            >
              <ChevronLeftIcon className="w-5 h-5" />
            </button>
            <button
              onClick={goNext}
              disabled={
                currentStep === stepConfigs.length - 1 ||
                !isStepReady(currentStep)
              }
              className="p-2 rounded-full bg-[var(--color-bg-secondary)] hover:bg-[var(--color-bg-surface)] disabled:opacity-40"
            >
              <ChevronRightIcon className="w-5 h-5" />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};

export default KycMain;
