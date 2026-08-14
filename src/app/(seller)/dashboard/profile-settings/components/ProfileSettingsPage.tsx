"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { AlertCircleIcon, BellIcon, CheckIcon, ChevronDownIcon, EyeIcon, EyeOffIcon, Loader2Icon, ShieldIcon, UserIcon } from "@/src/components/icons";
import FloatingLabelInput from "@/src/components/FloatingLabelInput";
import FloatingLabelTextarea from "@/src/components/FloatingLabelTextarea";
import PageLoader from "@/src/components/PageLoader";
import { useToast } from "@/src/context/ToastContext";
import {
  getProfileAction,
  updateProfileAction,
  changePasswordAction,
  updateNotificationsAction,
  type ProfileData,
} from "@/src/actions/profile.actions";
import { NOTIFICATION_KEYS } from "@/src/lib/profile-constants";

// ─── Toggle switch ─────────────────────────────────────────────────
const Toggle = ({
  checked,
  onChange,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  id: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={id}
    onClick={() => onChange(!checked)}
    className={`w-10 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg-primary)] ${
      checked
        ? "bg-[var(--color-brand-primary)]"
        : "bg-[var(--color-border-default)] dark:bg-[var(--color-border-strong)]"
    }`}
  >
    <span
      className={`w-4 h-4 rounded-full shadow-sm transform transition-transform duration-200 ${
        checked ? "translate-x-[18px] bg-white" : "translate-x-0 bg-white"
      }`}
    />
  </button>
);

// ─── Collapsible section (mirrors ProductDetailEditor) ─────────────
const Section = ({
  id,
  icon: Icon,
  title,
  isOpen,
  onToggle,
  children,
}: {
  id: string;
  icon: typeof UserIcon;
  title: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) => (
  <div className="border border-[var(--color-border-strong)] rounded-2xl overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-controls={`${id}-panel`}
      className="w-full px-4 py-3.5 text-left text-sm text-[var(--color-text-primary)] font-semibold flex justify-between items-center cursor-pointer bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-secondary)] transition-colors"
    >
      <span className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-[var(--color-brand-primary)]" />
        {title}
      </span>
      <ChevronDownIcon
        className={`w-5 h-5 text-[var(--color-text-muted)] transition-transform duration-200 ${
          isOpen ? "rotate-180" : ""
        }`}
      />
    </button>
    {isOpen && (
      <div
        id={`${id}-panel`}
        className="px-4 pb-4 pt-3 border-t border-[var(--color-border-default)]"
      >
        {children}
      </div>
    )}
  </div>
);

export default function ProfileSettingsPage() {
  const { showToast } = useToast();

  // Profile state
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  // Accordion state (mirrors ProductDetailEditor open sections)
  const [openSections, setOpenSections] = useState<
    "info" | "security" | "notifications" | null
  >("info");

  // Info form
  const [infoForm, setInfoForm] = useState({
    firstName: "",
    lastName: "",
    bio: "",
  });
  const [infoErrors, setInfoErrors] = useState<Record<string, string>>({});
  const [infoSaving, setInfoSaving] = useState(false);

  // Password form
  const [passForm, setPassForm] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [passErrors, setPassErrors] = useState<Record<string, string>>({});
  const [passSaving, setPassSaving] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [passChanged, setPassChanged] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<Record<string, boolean>>(
    {},
  );
  const [notifSaving, setNotifSaving] = useState(false);

  const fetchProfile = useCallback(async () => {
    const result = await getProfileAction();
    if (!result.success || !result.profile) {
      showToast("Error", result.error || "Failed to load profile", "error");
      setLoading(false);
      return;
    }
    setProfile(result.profile);
    setInfoForm({
      firstName: result.profile.firstName,
      lastName: result.profile.lastName,
      bio: result.profile.bio,
    });
    setNotifications(result.profile.notifications);
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    const id = requestAnimationFrame(() => fetchProfile());
    return () => cancelAnimationFrame(id);
  }, [fetchProfile]);

  const toggleSection = (id: "info" | "security" | "notifications") =>
    setOpenSections((prev) => (prev === id ? null : id));

  // ─── Info save ────────────────────────────────────────────────────
  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!infoForm.firstName.trim()) errors.firstName = "First name is required";
    setInfoErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setInfoSaving(true);
    try {
      const result = await updateProfileAction(infoForm);
      if (!result.success || !result.profile) {
        throw new Error(result.error || "Failed to save profile");
      }
      setProfile(result.profile);
      setInfoForm({
        firstName: result.profile.firstName,
        lastName: result.profile.lastName,
        bio: result.profile.bio,
      });
      showToast("Success", "Profile updated successfully", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to save profile",
        "error",
      );
    } finally {
      setInfoSaving(false);
    }
  };

  // ─── Password save ────────────────────────────────────────────────
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!passForm.current) errors.current = "Current password is required";
    if (passForm.new.length < 8)
      errors.new = "Password must be at least 8 characters";
    if (passForm.confirm !== passForm.new)
      errors.confirm = "Passwords do not match";
    setPassErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPassSaving(true);
    try {
      const result = await changePasswordAction({
        currentPassword: passForm.current,
        newPassword: passForm.new,
      });
      if (!result.success) {
        throw new Error(result.error || "Failed to change password");
      }
      setPassForm({ current: "", new: "", confirm: "" });
      setPassChanged(true);
      setTimeout(() => setPassChanged(false), 3000);
      showToast("Success", "Password changed successfully", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error ? err.message : "Failed to change password",
        "error",
      );
    } finally {
      setPassSaving(false);
    }
  };

  // ─── Notifications save ───────────────────────────────────────────
  const handleSaveNotifications = async () => {
    setNotifSaving(true);
    try {
      const result = await updateNotificationsAction({ notifications });
      if (!result.success) {
        throw new Error(result.error || "Failed to save notification settings");
      }
      showToast("Success", "Notification settings updated", "success");
    } catch (err: unknown) {
      showToast(
        "Error",
        err instanceof Error
          ? err.message
          : "Failed to save notification settings",
        "error",
      );
    } finally {
      setNotifSaving(false);
    }
  };

  if (loading || !profile) {
    return <PageLoader message="Loading profile..." />;
  }

  const initials =
    `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase() ||
    "U";
  const inputError = (key: keyof typeof infoErrors) => infoErrors[key];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-bg-primary)] font-sans">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-[var(--color-bg-surface)] border-b border-[var(--color-border-default)] px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard" className="cursor-pointer">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span aria-hidden="true">›</span>
            <span>Profile</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-brand-primary)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4" />
          </div>
        </div>
      </header>

      {/* Editor body */}
      <div className="relative max-w-xl mx-auto h-full flex flex-col pb-10">
        <div className="px-4 sm:px-6 pt-6 sm:pt-8 flex-1">
          {/* Profile hero */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-20 h-20 rounded-full bg-[var(--color-bg-surface)] border-2 border-[var(--color-border-default)] shadow-sm flex items-center justify-center mb-3">
              {initials !== "U" || profile.firstName ? (
                <span className="text-xl font-semibold text-[var(--color-brand-primary)]">
                  {initials}
                </span>
              ) : (
                <UserIcon className="w-8 h-8 text-[var(--color-text-muted)]" />
              )}
            </div>
            <h2 className="font-semibold text-lg text-[var(--color-text-primary)]">
              Profile Settings
            </h2>
            <p className="text-sm text-[var(--color-text-muted)] mt-1 text-center">
              Manage your personal information, security and notification
              preferences.
            </p>
          </div>

          {/* Sections */}
          <div className="flex flex-col gap-4">
            {/* Personal info */}
            <Section
              id="info"
              icon={UserIcon}
              title="Personal Information"
              isOpen={openSections === "info"}
              onToggle={() => toggleSection("info")}
            >
              <form onSubmit={handleSaveInfo} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FloatingLabelInput
                    name="firstName"
                    placeholder="First name"
                    value={infoForm.firstName}
                    onChange={(e) =>
                      setInfoForm({ ...infoForm, firstName: e.target.value })
                    }
                    error={inputError("firstName")}
                  />
                  <FloatingLabelInput
                    name="lastName"
                    placeholder="Last name"
                    value={infoForm.lastName}
                    onChange={(e) =>
                      setInfoForm({ ...infoForm, lastName: e.target.value })
                    }
                  />
                </div>
                <FloatingLabelTextarea
                  name="bio"
                  placeholder="Tell customers a little about yourself..."
                  value={infoForm.bio}
                  rows={4}
                  onChange={(e) =>
                    setInfoForm({ ...infoForm, bio: e.target.value })
                  }
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={infoSaving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                  >
                    {infoSaving && <Loader2Icon className="w-4 h-4 animate-spin" />}
                    Save changes
                  </button>
                </div>
              </form>
            </Section>

            {/* Security */}
            <Section
              id="security"
              icon={ShieldIcon}
              title="Security"
              isOpen={openSections === "security"}
              onToggle={() => toggleSection("security")}
            >
              <form onSubmit={handleSavePassword} className="space-y-4">
                <FloatingLabelInput
                  name="current"
                  type={showPasswords ? "text" : "password"}
                  placeholder="Current password"
                  value={passForm.current}
                  onChange={(e) =>
                    setPassForm({ ...passForm, current: e.target.value })
                  }
                  error={passErrors.current}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FloatingLabelInput
                    name="new"
                    type={showPasswords ? "text" : "password"}
                    placeholder="New password"
                    value={passForm.new}
                    onChange={(e) =>
                      setPassForm({ ...passForm, new: e.target.value })
                    }
                    error={passErrors.new}
                  />
                  <FloatingLabelInput
                    name="confirm"
                    type={showPasswords ? "text" : "password"}
                    placeholder="Confirm new password"
                    value={passForm.confirm}
                    onChange={(e) =>
                      setPassForm({ ...passForm, confirm: e.target.value })
                    }
                    error={passErrors.confirm}
                  />
                </div>

                {passChanged && (
                  <p className="flex items-center gap-2 text-sm text-[var(--color-success)]">
                    <CheckIcon className="w-4 h-4" />
                    Password updated successfully.
                  </p>
                )}

                <div className="flex items-center justify-between gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
                  >
                    {showPasswords ? (
                      <EyeOffIcon className="w-4 h-4" />
                    ) : (
                      <EyeIcon className="w-4 h-4" />
                    )}
                    {showPasswords ? "Hide" : "Show"} passwords
                  </button>
                  <button
                    type="submit"
                    disabled={passSaving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                  >
                    {passSaving && <Loader2Icon className="w-4 h-4 animate-spin" />}
                    Update password
                  </button>
                </div>

                <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] mt-2">
                  <AlertCircleIcon className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                  Use at least 8 characters with a mix of letters, numbers and
                  symbols for a stronger password.
                </p>
              </form>
            </Section>

            {/* Notifications */}
            <Section
              id="notifications"
              icon={BellIcon}
              title="Notifications"
              isOpen={openSections === "notifications"}
              onToggle={() => toggleSection("notifications")}
            >
              <div className="divide-y divide-[var(--color-border-default)]">
                {NOTIFICATION_KEYS.map(({ key, label, description }) => (
                  <div
                    key={key}
                    className="flex items-start justify-between gap-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--color-text-primary)]">
                        {label}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                        {description}
                      </p>
                    </div>
                    <Toggle
                      id={key}
                      checked={Boolean(notifications[key])}
                      onChange={(next) =>
                        setNotifications((prev) => ({ ...prev, [key]: next }))
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleSaveNotifications}
                  disabled={notifSaving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-brand-primary)] hover:bg-[var(--color-brand-hover)] text-white text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                >
                  {notifSaving && <Loader2Icon className="w-4 h-4 animate-spin" />}
                  Save preferences
                </button>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
