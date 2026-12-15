"use client";

import React, { useEffect, useRef, useState } from "react";
import { resendPasswordRecoveryLinkAction } from "@/src/actions/password-recovery.actions";
import { CheckInboxView } from "@/src/components/auth/check-inbox-view";
import { PASSWORD_RESET_RESEND_COOLDOWN_SECONDS } from "@/src/lib/auth/password-recovery-state";
import { isValidEmail, normalizeEmail } from "@/src/lib/auth/validation";

interface PasswordRecoverySentClientProps {
  initialEmail?: string;
  initialCooldownSeconds?: number;
}

export default function PasswordRecoverySentClient({
  initialEmail = "",
  initialCooldownSeconds = 0,
}: PasswordRecoverySentClientProps) {
  const [displayEmail, setDisplayEmail] = useState(() => initialEmail);
  const [emailInput, setEmailInput] = useState(() => initialEmail);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [cooldown, setCooldown] = useState(() =>
    initialCooldownSeconds > 0 ? initialCooldownSeconds : 0,
  );
  const [isResending, setIsResending] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isCoolingDown = cooldown > 0;
  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  const needsManualEmailInput = !displayEmail;

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isResending || cooldown > 0) return;

    setFeedbackMessage(null);
    setErrorMessage(null);
    setEmailError(undefined);

    let targetEmail = displayEmail;
    if (needsManualEmailInput) {
      const normalized = normalizeEmail(emailInput);
      if (!normalized || !isValidEmail(normalized)) {
        setEmailError("Enter a valid email address.");
        return;
      }
      targetEmail = normalized;
    }

    setIsResending(true);

    try {
      const res = await resendPasswordRecoveryLinkAction({
        email: targetEmail,
      });
      if (!mountedRef.current) return;

      if (res.ok) {
        if (needsManualEmailInput) {
          setDisplayEmail(targetEmail);
          setEmailInput(targetEmail);
          if (typeof window !== "undefined") {
            window.history.replaceState(
              null,
              "",
              `/password-recovery/sent?email=${encodeURIComponent(targetEmail)}`,
            );
          }
        }
        setFeedbackMessage(res.message);
        setCooldown(
          res.cooldownSeconds ?? PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
        );
        return;
      }

      setErrorMessage(res.error);
      if (res.retryAfterSeconds && res.retryAfterSeconds > 0) {
        setCooldown(res.retryAfterSeconds);
      }
    } catch {
      if (!mountedRef.current) return;
      setErrorMessage(
        "Unable to send reset link right now. Please try again.",
      );
    } finally {
      if (mountedRef.current) {
        setIsResending(false);
      }
    }
  };

  return (
    <CheckInboxView
      heading="Check your inbox"
      description={
        displayEmail ? (
          <>
            If an account exists for <br />
            <span className="font-semibold text-[var(--color-ink-black)] break-all">
              {displayEmail}
            </span>
            , a password reset link has been sent. Go to your inbox and click
            the link to choose a new password.
          </>
        ) : (
          "Enter your email below to receive a password reset link and choose a new password."
        )
      }
      helperText="If it doesn't arrive within a minute, check your Spam or Promotions folder."
      feedbackMessage={feedbackMessage}
      errorMessage={errorMessage}
      showEmailInput={needsManualEmailInput}
      emailInput={emailInput}
      onEmailChange={(value) => {
        setEmailInput(value);
        setEmailError(undefined);
      }}
      emailError={emailError}
      isResending={isResending}
      cooldown={cooldown}
      onSubmit={handleResend}
      sendingLabel="Sending link..."
      resendLabel={
        needsManualEmailInput ? "Send reset link" : "Resend reset link"
      }
      resendCooldownPrefix="Resend reset link in"
      secondaryActions={[
        {
          href: "/password-recovery/request",
          label: "Wrong email? Try another email",
          emphasis: "primary",
        },
        {
          href: "/signin",
          label: "Back to sign in",
          emphasis: "muted",
        },
      ]}
    />
  );
}
