"use client";

import React, { useState } from "react";
import ConfirmationModal from "@/src/components/confirmation-modal";
import {
  ChevronDownIcon,
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
} from "@/src/components/icons";
import { useToast } from "@/src/context/toast-context";
import {
  formatBannerPlacementLabel,
  type AdminExploreBannerDTO,
  type BannerScheduleStatus,
} from "@/src/lib/admin/explore-shared";
import ExploreBannerModal, {
  type ExploreBannerModalTarget,
} from "./explore-banner-modal";

interface ExploreBannersTabProps {
  initialBanners: AdminExploreBannerDTO[];
  isSuperAdmin: boolean;
}

function getScheduleBadge(status: BannerScheduleStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "live":
      return {
        label: "Live",
        classes:
          "text-[var(--dash-success)] border-[var(--dash-success-border)]",
      };
    case "scheduled":
      return {
        label: "Scheduled",
        classes:
          "text-[var(--dash-brand)] border-[var(--dash-brand-border)]",
      };
    case "expired":
      return {
        label: "Expired",
        classes:
          "text-[var(--dash-warning)] border-[var(--dash-warning-border)]",
      };
    default:
      return {
        label: "Paused",
        classes:
          "bg-[var(--dash-surface-inset)] text-[var(--dash-ink-tertiary)] border-[var(--dash-border)]",
      };
  }
}

export default function ExploreBannersTab({
  initialBanners,
  isSuperAdmin,
}: ExploreBannersTabProps) {
  const { showToast } = useToast();
  const [banners, setBanners] =
    useState<AdminExploreBannerDTO[]>(initialBanners);
  const [modalTarget, setModalTarget] =
    useState<ExploreBannerModalTarget>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminExploreBannerDTO | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleToggleActive = async (banner: AdminExploreBannerDTO) => {
    if (!isSuperAdmin) return;
    setBusyKey(`toggle-${banner.id}`);
    try {
      const res = await fetch(`/api/admin/explore/banners/${banner.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ is_active: !banner.is_active }),
      });
      const payload = (await res.json().catch(() => null)) as {
        banner?: AdminExploreBannerDTO;
        error?: string;
      } | null;
      if (!res.ok || !payload?.banner) {
        throw new Error(payload?.error || "Unable to update banner.");
      }
      setBanners((prev) =>
        prev.map((item) => (item.id === banner.id ? payload.banner! : item)),
      );
      showToast(
        payload.banner.is_active ? "Banner enabled" : "Banner paused",
        `${banner.caption} updated on Explore.`,
        "success",
      );
    } catch (err) {
      showToast(
        "Update failed",
        err instanceof Error ? err.message : "Unable to update banner.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!isSuperAdmin) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= banners.length) return;

    const reordered = [...banners];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updatedList = reordered.map((b, idx) => ({ ...b, order: idx }));
    const previous = banners;

    setBanners(updatedList);
    setBusyKey("banner-reorder");
    try {
      const res = await fetch("/api/admin/explore/banners/reorder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orderedIds: updatedList.map((b) => b.id) }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to reorder banners.");
      }
      showToast("Order saved", "Explore banner order updated.", "success");
    } catch (err) {
      setBanners(previous);
      showToast(
        "Reorder failed",
        err instanceof Error ? err.message : "Unable to reorder banners.",
        "error",
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/explore/banners/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(payload?.error || "Unable to delete banner.");
      }
      setBanners((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      showToast(
        "Banner deleted",
        `${deleteTarget.caption} was removed.`,
        "success",
      );
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete banner.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="dash-body-sm">
          Schedule announcements, Mid-Page campaigns, and Category Header
          promos across /explore.
        </p>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setModalTarget({ mode: "create" })}
            className="dash-btn-primary inline-flex items-center gap-1.5 h-9 px-4 text-[13px]"
          >
            <PlusIcon className="w-4 h-4" strokeWidth={1.75} />
            <span>New banner</span>
          </button>
        )}
      </div>

      <div className="dash-card overflow-hidden">
        {banners.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] flex items-center justify-center mx-auto text-[var(--dash-ink-tertiary)]">
              <SparklesIcon className="w-5 h-5" />
            </div>
            <p className="dash-item-title">No promotional banners yet</p>
            <p className="dash-body-sm">
              Create scheduled banners for Top Bar notices or Mid-Page
              campaigns.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--dash-border)]">
            {banners.map((banner, idx) => {
              const badge = getScheduleBadge(banner.scheduleStatus);
              const isBusy =
                busyKey === `toggle-${banner.id}` ||
                busyKey === "banner-reorder";

              return (
                <div
                  key={banner.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--dash-surface-subtle)] transition-[background-color] duration-150"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    {isSuperAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || isBusy}
                          onClick={() => void handleMove(idx, -1)}
                          aria-label={`Move ${banner.caption} up`}
                          className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center"
                        >
                          <ChevronDownIcon className="w-4 h-4 rotate-180" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === banners.length - 1 || isBusy}
                          onClick={() => void handleMove(idx, 1)}
                          aria-label={`Move ${banner.caption} down`}
                          className="w-8 h-8 rounded-[8px] border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-ink-secondary)] hover:text-[var(--dash-ink)] disabled:opacity-35 inline-flex items-center justify-center"
                        >
                          <ChevronDownIcon className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] text-[var(--dash-ink-muted)] tabular-nums">
                          #{idx + 1}
                        </span>
                        <p className="text-[13.5px] font-semibold text-[var(--dash-ink)] truncate">
                          {banner.caption}
                        </p>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--dash-surface-subtle)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)]">
                          {formatBannerPlacementLabel(banner.placement)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      {banner.subcaption && (
                        <p className="text-[12px] text-[var(--dash-ink-tertiary)] mt-0.5 truncate">
                          {banner.subcaption}
                        </p>
                      )}

                      <div className="flex items-center gap-3 flex-wrap mt-1 text-[11.5px] text-[var(--dash-ink-tertiary)] tabular-nums">
                        {banner.ctaLabel && (
                          <span>CTA: {banner.ctaLabel}</span>
                        )}
                        {banner.link && (
                          <span className="font-mono">{banner.link}</span>
                        )}
                        {(banner.startsAt || banner.endsAt) && (
                          <span>
                            Window:{" "}
                            {banner.startsAt
                              ? new Date(banner.startsAt).toLocaleDateString(
                                  "en-NG",
                                )
                              : "Now"}{" "}
                            →{" "}
                            {banner.endsAt
                              ? new Date(banner.endsAt).toLocaleDateString(
                                  "en-NG",
                                )
                              : "Ongoing"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleActive(banner)}
                        className="dash-btn-secondary inline-flex items-center gap-1.5 h-8 px-3 text-[12px] disabled:opacity-50"
                      >
                        {banner.is_active ? (
                          <>
                            <EyeOffIcon className="w-3.5 h-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <EyeIcon className="w-3.5 h-3.5" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setModalTarget({ mode: "edit", banner })
                        }
                        className="dash-btn-secondary inline-flex items-center gap-1 h-8 px-3 text-[12px] disabled:opacity-50"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(banner);
                        }}
                        aria-label={`Delete ${banner.caption}`}
                        className="dash-btn-secondary inline-flex items-center justify-center w-8 h-8 p-0 text-[var(--dash-danger)] border-[var(--dash-danger-border)] disabled:opacity-50"
                      >
                        <Trash2Icon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ExploreBannerModal
        target={modalTarget}
        onClose={() => setModalTarget(null)}
        onSaved={(mode, saved) => {
          setBanners((prev) =>
            mode === "create"
              ? [...prev, saved]
              : prev.map((b) => (b.id === saved.id ? saved : b)),
          );
          showToast(
            mode === "create" ? "Banner created" : "Banner updated",
            `${saved.caption} is saved.`,
            "success",
          );
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleDelete()}
        title="Delete Explore banner"
        description={
          deleteTarget ? (
            <>
              Delete{" "}
              <span className="font-semibold text-[var(--dash-ink)]">
                {deleteTarget.caption}
              </span>
              ? It will immediately disappear from /explore.
            </>
          ) : (
            ""
          )
        }
        confirmText="Delete banner"
        cancelText="Cancel"
        isLoading={isDeleting}
        error={deleteError}
        icon={<Trash2Icon className="w-4 h-4" strokeWidth={1.75} />}
      />
    </div>
  );
}
