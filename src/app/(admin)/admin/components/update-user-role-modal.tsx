"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircleIcon,
  CheckIcon,
  Loader2Icon,
  ShieldCheckIcon,
  ShieldIcon,
  XIcon,
} from "@/src/components/icons";
import type { UserRole } from "@/src/lib/auth/roles";

const subscribeHydration = () => () => {};

interface RoleOption {
  value: UserRole;
  label: string;
  description: string;
  isAdmin?: boolean;
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    value: "USER",
    label: "Standard User",
    description: "Buyer account without seller or admin console access.",
  },
  {
    value: "SELLER",
    label: "Seller",
    description: "Merchant account with storefront and catalog access.",
  },
  {
    value: "MODERATOR",
    label: "Moderator",
    description: "Reviews stores, products, subscriptions, and ad pools.",
    isAdmin: true,
  },
  {
    value: "SUPER_ADMIN",
    label: "Super Admin",
    description: "Full platform governance, Explore curation, and role control.",
    isAdmin: true,
  },
];

export interface UpdateUserRoleModalProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
  currentActorId: string;
  onClose: () => void;
  onSuccess: (nextRole: UserRole) => void;
}

export default function UpdateUserRoleModal({
  user,
  currentActorId,
  onClose,
  onSuccess,
}: UpdateUserRoleModalProps) {
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  if (!isHydrated || !user) return null;

  return (
    <UpdateUserRoleModalDialog
      key={user.id}
      user={user}
      currentActorId={currentActorId}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function UpdateUserRoleModalDialog({
  user,
  currentActorId,
  onClose,
  onSuccess,
}: {
  user: NonNullable<UpdateUserRoleModalProps["user"]>;
  currentActorId: string;
  onClose: () => void;
  onSuccess: (nextRole: UserRole) => void;
}) {
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.role);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSelfSuperAdmin =
    user.id === currentActorId && user.role === "SUPER_ADMIN";
  const isElevatingToAdmin =
    (selectedRole === "MODERATOR" || selectedRole === "SUPER_ADMIN") &&
    selectedRole !== user.role;

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSubmitting, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole === user.role) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const trimmedReason = reason.trim();
      const res = await fetch(`/api/admin/users/${user.id}/role`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          role: selectedRole,
          reason: trimmedReason || undefined,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        throw new Error(payload?.error || "Unable to update user role.");
      }

      onSuccess(selectedRole);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user role.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-user-role-title"
        className="relative z-10 w-full max-w-md max-h-[90vh] flex flex-col bg-[var(--dash-surface)] border border-[var(--dash-border)] rounded-[16px] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full bg-[var(--dash-brand)] text-white flex items-center justify-center shrink-0">
              <ShieldCheckIcon className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <h2
              id="update-user-role-title"
              className="dash-section-title truncate"
            >
              Change Account Role
            </h2>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex items-center justify-center w-10 h-10 -mr-1.5 rounded-[10px] text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] active:scale-[0.96] transition-[background-color,color,transform] duration-150 cursor-pointer disabled:opacity-50"
          >
            <XIcon className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-5 space-y-4 overflow-y-auto"
        >
          {/* User Identity Summary */}
          <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[var(--dash-ink)] truncate">
                {user.name}
              </p>
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] truncate mt-0.5">
                {user.email}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] border border-[var(--dash-border-strong)] shrink-0">
              {user.role.replace("_", " ")}
            </span>
          </div>

          {/* Role Selection */}
          <div className="space-y-2">
            <p className="text-[12.5px] font-medium text-[var(--dash-ink)]">
              Select new role
            </p>

            <div
              role="radiogroup"
              aria-label="Account role"
              className="space-y-2"
            >
              {ROLE_OPTIONS.map((option) => {
                const isSelected = selectedRole === option.value;
                const isDisabled =
                  isSubmitting ||
                  (isSelfSuperAdmin && option.value !== "SUPER_ADMIN");

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isDisabled}
                    onClick={() => {
                      setSelectedRole(option.value);
                      if (error) setError(null);
                    }}
                    className={`w-full text-left p-3 rounded-[10px] border transition-[border-color,background-color,box-shadow,transform] duration-150 flex items-start justify-between gap-3 ${
                      isSelected
                        ? "border-[var(--dash-brand)] ring-1 ring-[var(--dash-brand)] bg-[var(--dash-surface)]"
                        : "border-[var(--dash-border)] bg-[var(--dash-surface)] hover:border-[var(--dash-border-strong)] hover:bg-[var(--dash-surface-subtle)]"
                    } ${
                      isDisabled
                        ? "opacity-50 cursor-not-allowed"
                        : "cursor-pointer active:scale-[0.99]"
                    } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dash-brand)]`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {option.isAdmin && (
                          <ShieldIcon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected
                                ? "text-[var(--dash-brand)]"
                                : "text-[var(--dash-ink-tertiary)]"
                            }`}
                            strokeWidth={1.75}
                          />
                        )}
                        <span className="text-[13px] font-medium text-[var(--dash-ink)]">
                          {option.label}
                        </span>
                        {option.value === user.role && (
                          <span className="text-[11px] font-medium text-[var(--dash-ink-muted)]">
                            (Current)
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] leading-[1.4] text-[var(--dash-ink-tertiary)]">
                        {option.description}
                      </p>
                    </div>

                    <span
                      className={`mt-0.5 w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors duration-150 ${
                        isSelected
                          ? "bg-[var(--dash-brand)] border-[var(--dash-brand)] text-white"
                          : "border-[var(--dash-border-strong)] bg-[var(--dash-surface)]"
                      }`}
                    >
                      {isSelected && (
                        <CheckIcon className="w-3 h-3" strokeWidth={2.25} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {isSelfSuperAdmin && (
              <p className="text-[12px] text-[var(--dash-ink-tertiary)] pt-0.5">
                You cannot demote your own Super Admin account.
              </p>
            )}
          </div>

          {/* Elevated Admin Warning */}
          {isElevatingToAdmin && (
            <div className="p-3 rounded-[10px] bg-[var(--dash-surface-subtle)] border border-[var(--dash-brand)] flex items-start gap-2.5">
              <ShieldCheckIcon
                className="w-4 h-4 text-[var(--dash-brand)] shrink-0 mt-0.5"
                strokeWidth={1.75}
              />
              <p className="text-[12.5px] leading-[1.45] text-[var(--dash-ink-secondary)]">
                Elevated admin permissions take effect immediately and are
                recorded in the audit log.
              </p>
            </div>
          )}

          {/* Optional Reason */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="role-change-reason"
                className="text-[12.5px] font-medium text-[var(--dash-ink)]"
              >
                Reason{" "}
                <span className="text-[var(--dash-ink-muted)] font-normal">
                  (optional)
                </span>
              </label>
              <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                {reason.trim().length}/500
              </span>
            </div>

            <textarea
              id="role-change-reason"
              name="reason"
              rows={2}
              maxLength={500}
              disabled={isSubmitting}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Note why this role is being updated (recorded in audit logs)..."
              className="w-full rounded-[10px] border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] px-3.5 py-2.5 text-[13.5px] text-[var(--dash-ink)] placeholder:text-[var(--dash-ink-muted)] outline-none focus:border-[var(--dash-brand)] transition-colors duration-150 resize-none disabled:opacity-60"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-[10px] bg-[var(--dash-surface)] border border-[var(--dash-danger)] flex items-center gap-2 text-[12.5px] font-medium text-[var(--dash-danger)]"
            >
              <AlertCircleIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>{error}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="dash-btn-secondary h-9 px-4 text-[13px] disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || selectedRole === user.role}
              className="dash-btn-primary inline-flex items-center justify-center gap-1.5 h-9 px-4 text-[13px] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2Icon
                    className="w-3.5 h-3.5 animate-spin"
                    strokeWidth={1.75}
                  />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save role</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
