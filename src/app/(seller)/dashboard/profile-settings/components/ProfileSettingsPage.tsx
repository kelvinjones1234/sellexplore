"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  AlertCircleIcon,
  ArrowRightIcon,
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  EyeOffIcon,
  RocketIcon,
  SettingsIcon,
  ShieldIcon,
  StoreIcon,
  UserIcon,
} from "@/src/components/icons";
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
import { validatePassword } from "@/src/lib/auth/validation";

interface ProfileSettingsPageProps {
  initialProfile?: ProfileData | null;
  initialError?: string | null;
}

const Toggle = ({
  checked,
  onChange,
  id,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  id: string;
  label: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    id={id}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)] focus-visible:ring-offset-2 ${
      checked
        ? "bg-[var(--dash-brand)]"
        : "bg-[var(--dash-surface-inset)] border border-[var(--dash-border-strong)]"
    }`}
  >
    <span
      className={`inline-block h-[18px] w-[18px] rounded-full bg-white transform transition-transform duration-150 ${
        checked ? "translate-x-[20px]" : "translate-x-0.5"
      }`}
    />
  </button>
);

const Section = ({
  id,
  icon: Icon,
  title,
  subtitle,
  isOpen,
  onToggle,
  children,
}: {
  id: string;
  icon: typeof UserIcon;
  title: string;
  subtitle: string;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) => (
  <section className="dash-card shadow-none overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-controls={`${id}-panel`}
      className="w-full flex items-center justify-between gap-4 p-4 md:p-5 text-left hover:bg-[var(--dash-surface-subtle)] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--dash-brand)]"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <h2 className="dash-section-title">{title}</h2>
          <p className="dash-body-sm mt-0.5 truncate">{subtitle}</p>
        </div>
      </div>
      <ChevronDownIcon
        strokeWidth={1.6}
        className={`w-4 h-4 text-[var(--dash-ink-tertiary)] transition-transform duration-200 shrink-0 ${
          isOpen ? "rotate-180" : ""
        }`}
      />
    </button>

    {isOpen && (
      <div
        id={`${id}-panel`}
        className="border-t border-[var(--dash-border)] p-4 md:p-5"
      >
        {children}
      </div>
    )}
  </section>
);

export default function ProfileSettingsPage({
  initialProfile,
  initialError,
}: ProfileSettingsPageProps) {
  const { showToast } = useToast();
  const { update: updateSession } = useSession();

  const hasInitialPayload =
    initialProfile !== undefined || initialError !== undefined;

  const [profile, setProfile] = useState<ProfileData | null>(
    initialProfile ?? null,
  );
  const [loading, setLoading] = useState(!hasInitialPayload);
  const [error, setError] = useState<string | null>(initialError ?? null);

  const [openSections, setOpenSections] = useState<
    "info" | "security" | "notifications" | null
  >("info");

  const [infoForm, setInfoForm] = useState({
    firstName: initialProfile?.firstName ?? "",
    lastName: initialProfile?.lastName ?? "",
    bio: initialProfile?.bio ?? "",
  });
  const [infoErrors, setInfoErrors] = useState<Record<string, string>>({});
  const [infoSaving, setInfoSaving] = useState(false);

  const [passForm, setPassForm] = useState({
    current: "",
    new: "",
    confirm: "",
  });
  const [passErrors, setPassErrors] = useState<Record<string, string>>({});
  const [passSaving, setPassSaving] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [passChanged, setPassChanged] = useState(false);

  const [notifications, setNotifications] = useState<Record<string, boolean>>(
    initialProfile?.notifications ?? {},
  );
  const [notifSaving, setNotifSaving] = useState(false);

  useEffect(() => {
    if (hasInitialPayload) return;

    let active = true;
    const fetchInitial = async () => {
      try {
        const result = await getProfileAction();
        if (!active) return;
        if (!result.success || !result.profile) {
          setError(result.error || "Failed to load profile.");
          return;
        }
        setProfile(result.profile);
        setInfoForm({
          firstName: result.profile.firstName,
          lastName: result.profile.lastName,
          bio: result.profile.bio,
        });
        setNotifications(result.profile.notifications);
        setError(null);
      } catch (err) {
        console.error("Failed to fetch profile:", err);
        if (active) {
          setError("Failed to load profile.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void fetchInitial();
    return () => {
      active = false;
    };
  }, [hasInitialPayload]);

  const handleRetry = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getProfileAction();
      if (!result.success || !result.profile) {
        setError(result.error || "Failed to load profile.");
        return;
      }
      setProfile(result.profile);
      setInfoForm({
        firstName: result.profile.firstName,
        lastName: result.profile.lastName,
        bio: result.profile.bio,
      });
      setNotifications(result.profile.notifications);
    } catch (err) {
      console.error("Failed to fetch profile:", err);
      setError("Failed to load profile.");
    } finally {
      setLoading(false);
    }
  };

  const toggleSection = (id: "info" | "security" | "notifications") =>
    setOpenSections((prev) => (prev === id ? null : id));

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
      await updateSession();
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

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!passForm.current) errors.current = "Current password is required";
    const passwordCheck = validatePassword(passForm.new);
    if (!passwordCheck.valid) errors.new = passwordCheck.error;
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
      if (result.sessionRotationToken) {
        await updateSession({
          passwordRotationToken: result.sessionRotationToken,
        });
      }
      setPassForm({ current: "", new: "", confirm: "" });
      setPassChanged(true);
      window.setTimeout(() => setPassChanged(false), 3000);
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

  const handleSaveNotifications = async () => {
    setNotifSaving(true);
    try {
      const result = await updateNotificationsAction({ notifications });
      if (!result.success) {
        throw new Error(result.error || "Failed to save notification settings");
      }
      setProfile((prev) => (prev ? { ...prev, notifications } : prev));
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

  if (loading) {
    return <PageLoader message="Loading profile..." />;
  }

  if (error || !profile) {
    return (
      <div className="mx-auto w-full max-w-[1040px] px-3 sm:px-6 lg:px-8 py-6 md:py-10">
        <div className="dash-card shadow-none p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--dash-danger-soft)] text-[var(--dash-danger)] flex items-center justify-center shrink-0">
              <AlertCircleIcon className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <h1 className="dash-section-title">Could not load profile</h1>
              <p className="dash-body-sm mt-1">
                {error || "Something went wrong while fetching your profile."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="dash-btn-secondary h-9 px-4 shrink-0"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  const initials =
    `${profile.firstName?.[0] ?? ""}${profile.lastName?.[0] ?? ""}`.toUpperCase() ||
    "U";
  const displayName =
    `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim() ||
    "Your account";
  const enabledNotifCount = NOTIFICATION_KEYS.filter(({ key }) =>
    Boolean(notifications[key]),
  ).length;
  const hasBio = Boolean(profile.bio?.trim());

  return (
    <div className="mx-auto w-full max-w-[1040px] px-3 sm:px-6 lg:px-8 py-5 md:py-8">
      {/* Header */}
      <section className="min-w-0">
        <p className="dash-overline">Account</p>
        <h1 className="dash-title mt-1">Profile settings</h1>
        <p className="dash-body-sm mt-1">
          Manage your personal information, password security, and notification
          preferences.
        </p>
      </section>

      {/* 12-Column Asymmetric Workspace */}
      <div className="mt-5 md:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left Primary Column — Settings Accordions */}
        <div className="lg:col-span-8 space-y-4">
          <Section
            id="info"
            icon={UserIcon}
            title="Personal information"
            subtitle="Your name and bio shown on your seller profile"
            isOpen={openSections === "info"}
            onToggle={() => toggleSection("info")}
          >
            <form onSubmit={handleSaveInfo} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FloatingLabelInput
                  name="firstName"
                  placeholder="First name"
                  value={infoForm.firstName}
                  onChange={(e) => {
                    setInfoForm({ ...infoForm, firstName: e.target.value });
                    if (infoErrors.firstName) {
                      setInfoErrors({});
                    }
                  }}
                  error={infoErrors.firstName}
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
                  className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {infoSaving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </Section>

          <Section
            id="security"
            icon={ShieldIcon}
            title="Password & security"
            subtitle="Update your password to keep your account protected"
            isOpen={openSections === "security"}
            onToggle={() => toggleSection("security")}
          >
            <form onSubmit={handleSavePassword} className="space-y-4">
              <FloatingLabelInput
                name="current"
                type={showPasswords ? "text" : "password"}
                placeholder="Current password"
                value={passForm.current}
                onChange={(e) => {
                  setPassForm({ ...passForm, current: e.target.value });
                  if (passErrors.current) {
                    setPassErrors((prev) => ({ ...prev, current: "" }));
                  }
                }}
                error={passErrors.current}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FloatingLabelInput
                  name="new"
                  type={showPasswords ? "text" : "password"}
                  placeholder="New password"
                  value={passForm.new}
                  onChange={(e) => {
                    setPassForm({ ...passForm, new: e.target.value });
                    if (passErrors.new) {
                      setPassErrors((prev) => ({ ...prev, new: "" }));
                    }
                  }}
                  error={passErrors.new}
                />
                <FloatingLabelInput
                  name="confirm"
                  type={showPasswords ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={passForm.confirm}
                  onChange={(e) => {
                    setPassForm({ ...passForm, confirm: e.target.value });
                    if (passErrors.confirm) {
                      setPassErrors((prev) => ({ ...prev, confirm: "" }));
                    }
                  }}
                  error={passErrors.confirm}
                />
              </div>

              {passChanged && (
                <div className="rounded-[10px] bg-[var(--dash-success-soft)] border border-[var(--dash-success-border)] px-3 py-2 text-[12.5px] font-medium text-[var(--dash-success)] flex items-center gap-2">
                  <CheckIcon className="w-4 h-4 shrink-0" strokeWidth={2} />
                  <span>Password updated successfully.</span>
                </div>
              )}

              <p className="flex items-start gap-2 text-[12px] text-[var(--dash-ink-tertiary)]">
                <AlertCircleIcon
                  className="w-3.5 h-3.5 mt-0.5 shrink-0"
                  strokeWidth={1.6}
                />
                <span>
                  Use at least 8 characters with a mix of letters, numbers, and
                  symbols for a stronger password.
                </span>
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  className="dash-btn-secondary h-9 px-3.5 inline-flex items-center gap-1.5"
                >
                  {showPasswords ? (
                    <EyeOffIcon className="w-4 h-4" strokeWidth={1.6} />
                  ) : (
                    <EyeIcon className="w-4 h-4" strokeWidth={1.6} />
                  )}
                  <span>
                    {showPasswords ? "Hide passwords" : "Show passwords"}
                  </span>
                </button>

                <button
                  type="submit"
                  disabled={passSaving}
                  className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {passSaving ? "Updating..." : "Update password"}
                </button>
              </div>
            </form>
          </Section>

          <Section
            id="notifications"
            icon={BellIcon}
            title="Notifications"
            subtitle={`${enabledNotifCount} of ${NOTIFICATION_KEYS.length} alerts enabled`}
            isOpen={openSections === "notifications"}
            onToggle={() => toggleSection("notifications")}
          >
            <div className="divide-y divide-[var(--dash-border)]">
              {NOTIFICATION_KEYS.map(({ key, label, description }) => (
                <div
                  key={key}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0"
                >
                  <div className="min-w-0">
                    <label
                      htmlFor={`notif-${key}`}
                      className="dash-item-title block cursor-pointer"
                    >
                      {label}
                    </label>
                    <p className="dash-body-sm mt-0.5">{description}</p>
                  </div>
                  <Toggle
                    id={`notif-${key}`}
                    label={label}
                    checked={Boolean(notifications[key])}
                    onChange={(next) =>
                      setNotifications((prev) => ({ ...prev, [key]: next }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--dash-border)]">
              <button
                type="button"
                onClick={handleSaveNotifications}
                disabled={notifSaving}
                className="dash-btn-primary shadow-none h-9 px-4 inline-flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {notifSaving ? "Saving..." : "Save preferences"}
              </button>
            </div>
          </Section>
        </div>

        {/* Right Secondary Column — Profile Summary & Workspace Links */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="dash-card shadow-none p-4 md:p-5">
            <div className="flex items-center gap-3">
              <div className="min-w-0">
                <h2 className="dash-section-title truncate">{displayName}</h2>
                <p className="dash-caption mt-0.5">Seller account</p>
              </div>
            </div>

            {hasBio && (
              <p className="dash-body-sm mt-3.5 line-clamp-3">{profile.bio}</p>
            )}

            <div className="mt-4 pt-3.5 border-t border-[var(--dash-border)] space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--dash-ink-tertiary)]">
                  Notifications
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--dash-brand-soft)] text-[var(--dash-brand)] text-[11.5px] font-medium tabular-nums">
                  {enabledNotifCount}/{NOTIFICATION_KEYS.length} active
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--dash-ink-tertiary)]">
                  Profile bio
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11.5px] font-medium ${
                    hasBio
                      ? "bg-[var(--dash-success-soft)] text-[var(--dash-success)]"
                      : "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)]"
                  }`}
                >
                  {hasBio ? "Added" : "Not set"}
                </span>
              </div>
            </div>
          </section>

          <section className="dash-card shadow-none p-4 md:p-5">
            <h2 className="dash-section-title">Workspace links</h2>
            <p className="dash-body-sm mt-1">
              Manage other areas of your seller account.
            </p>

            <div className="mt-4 space-y-2">
              <Link
                href="/dashboard/store-settings"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="inline-flex items-center gap-2">
                  <SettingsIcon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                    strokeWidth={1.6}
                  />
                  <span>Store settings</span>
                </span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>

              <Link
                href="/dashboard/store-details"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="inline-flex items-center gap-2">
                  <StoreIcon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                    strokeWidth={1.6}
                  />
                  <span>Store details &amp; socials</span>
                </span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>

              <Link
                href="/dashboard/get-started"
                className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[10px] bg-[var(--dash-surface-subtle)] hover:bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[13px] font-medium text-[var(--dash-ink)] active:scale-[0.98] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]"
              >
                <span className="inline-flex items-center gap-2">
                  <RocketIcon
                    className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                    strokeWidth={1.6}
                  />
                  <span>Launch checklist</span>
                </span>
                <ArrowRightIcon
                  className="w-4 h-4 text-[var(--dash-ink-tertiary)]"
                  strokeWidth={1.6}
                />
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
