"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  User,
  Shield,
  Bell,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
} from "lucide-react";
import { ChevronDownIcon } from "@/src/components/icons";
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

// ─── Tabs ───────────────────────────────────────────────────────────
type TabId = "info" | "security" | "notifications";

const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: "info", label: "Personal Info", icon: User },
  { id: "security", label: "Security", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
];

// ─── Reusable field label ──────────────────────────────────────────
const FieldLabel = ({ children }: { children: React.ReactNode }) => (
  <label className="block text-[13px] font-medium text-[var(--color-text-secondary)] mb-1.5">
    {children}
  </label>
);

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
    className={`w-11 h-6 flex items-center rounded-full p-0.5 transition-colors duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg-primary)] ${
      checked
        ? "bg-[var(--color-brand-primary)]"
        : "bg-[var(--color-border-strong)]"
    }`}
  >
    <span
      className={`w-5 h-5 rounded-full shadow-sm transform transition-transform duration-200 ${
        checked ? "translate-x-5 bg-white" : "translate-x-0 bg-white"
      }`}
    />
  </button>
);

export default function Main() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<TabId>("info");

  // Profile state
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);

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
  const [notifications, setNotifications] = useState<Record<string, boolean>>({});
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
    if (passForm.new.length < 8) errors.new = "Password must be at least 8 characters";
    if (passForm.confirm !== passForm.new) errors.confirm = "Passwords do not match";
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
        err instanceof Error ? err.message : "Failed to save notification settings",
        "error",
      );
    } finally {
      setNotifSaving(false);
    }
  };

  if (loading || !profile) {
    return <PageLoader message="Loading profile..." />;
  }

  const inputError = (key: keyof typeof infoErrors) => infoErrors[key];

  return (
    <div className="min-h-screen bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 bg-[var(--color-bg-primary)] border-b border-[var(--color-border-default)] px-4 py-3 z-50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
            <Link href="/dashboard">
              <span className="font-medium text-[var(--color-brand-primary)] hover:text-[var(--color-brand-hover)] transition-colors">
                Dashboard
              </span>
            </Link>
            <span>›</span>
            <span>Profile</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-warning)]">⚡</span>
            <ChevronDownIcon className="w-4 h-4 text-[var(--color-text-muted)]" />
          </div>
        </div>
      </header>

      {/* Sticky heading + tabs */}
      <div className="sticky top-[45px] z-40 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border-default)]">
        <div className="px-2 pt-4 ">
          <h1 className="text-lg font-semibold text-[var(--color-text-primary)]">
            Profile
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Manage your personal information, security and notification
            preferences.
          </p>
        </div>
        <nav
          className="flex gap-1 overflow-x-auto no-scrollbar px-2 pt-3"
          aria-label="Profile sections"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 pr-3 py-2.5 border-b-2 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "border-[var(--color-brand-primary)] text-[var(--color-brand-primary)]"
                    : "border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                {label}
              </button>
            );
          })}
        </nav>
      </div>

      <main className="flex-1 pb-12 bg-[var(--color-bg-primary)]">
        <div className="px-2 py-6 sm:py-8">
              {/* ── PERSONAL INFO ─────────────────────────── */}
              {activeTab === "info" && (
                <form
                  onSubmit={handleSaveInfo}
                  className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-2xl p-5 sm:p-6"
                >
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] flex items-center justify-center">
                      <User className="w-5 h-5 text-[var(--color-brand-primary)]" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-[var(--color-text-primary)]">
                        Personal Information
                      </h2>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Your name and contact details.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <FieldLabel>First name</FieldLabel>
                      <FloatingLabelInput
                        name="firstName"
                        placeholder="First name"
                        value={infoForm.firstName}
                        onChange={(e) =>
                          setInfoForm({ ...infoForm, firstName: e.target.value })
                        }
                        error={inputError("firstName")}
                      />
                    </div>
                    <div>
                      <FieldLabel>Last name</FieldLabel>
                      <FloatingLabelInput
                        name="lastName"
                        placeholder="Last name"
                        value={infoForm.lastName}
                        onChange={(e) =>
                          setInfoForm({ ...infoForm, lastName: e.target.value })
                        }
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <FieldLabel>Bio</FieldLabel>
                      <FloatingLabelTextarea
                        name="bio"
                        placeholder="Tell customers a little about yourself..."
                        value={infoForm.bio}
                        rows={4}
                        onChange={(e) =>
                          setInfoForm({ ...infoForm, bio: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end">
                    <button
                      type="submit"
                      disabled={infoSaving}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                    >
                      {infoSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Save changes
                    </button>
                  </div>
                </form>
              )}

              {/* ── SECURITY ─────────────────────────────── */}
              {activeTab === "security" && (
                <form
                  onSubmit={handleSavePassword}
                  className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-2xl p-5 sm:p-6"
                >
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] flex items-center justify-center">
                      <Shield className="w-5 h-5 text-[var(--color-brand-primary)]" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-[var(--color-text-primary)]">
                        Security
                      </h2>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Change your password to keep your account safe.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="relative">
                      <FieldLabel>Current password</FieldLabel>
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
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="relative">
                        <FieldLabel>New password</FieldLabel>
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
                      </div>
                      <div className="relative">
                        <FieldLabel>Confirm new password</FieldLabel>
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
                    </div>
                  </div>

                  {passChanged && (
                    <div className="mt-4 flex items-center gap-2 text-sm text-[var(--color-success)]">
                      <Check className="w-4 h-4" />
                      Password updated successfully.
                    </div>
                  )}

                  <div className="mt-6 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setShowPasswords(!showPasswords)}
                      className="inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
                    >
                      {showPasswords ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                      {showPasswords ? "Hide" : "Show"} passwords
                    </button>
                    <button
                      type="submit"
                      disabled={passSaving}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                    >
                      {passSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Update password
                    </button>
                  </div>

                  <p className="mt-4 flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
                    <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    Use at least 8 characters with a mix of letters, numbers and
                    symbols for a stronger password.
                  </p>
                </form>
              )}

              {/* ── NOTIFICATIONS ────────────────────────── */}
              {activeTab === "notifications" && (
                <div className="bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] rounded-2xl p-5 sm:p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] flex items-center justify-center">
                      <Bell className="w-5 h-5 text-[var(--color-brand-primary)]" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-[var(--color-text-primary)]">
                        Notifications
                      </h2>
                      <p className="text-xs text-[var(--color-text-secondary)]">
                        Choose what you want to be notified about.
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-[var(--color-border-default)]">
                    {NOTIFICATION_KEYS.map(({ key, label, description }) => (
                      <div
                        key={key}
                        className="flex items-start justify-between gap-4 py-4"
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

                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveNotifications}
                      disabled={notifSaving}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-brand-primary)] text-[var(--color-on-brand)] text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[var(--scale-pressed)]"
                    >
                      {notifSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                      Save preferences
                    </button>
                  </div>
                </div>
              )}
        </div>
      </main>
    </div>
  );
}
