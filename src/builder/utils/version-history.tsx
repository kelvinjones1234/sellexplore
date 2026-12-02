"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ClockIcon, RefreshCwIcon } from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { useToast } from "@/src/context/toast-context";
import {
  getDesignVersionsAction,
  rollbackDesignAction,
} from "@/src/actions/template.actions";
import { listThemeVersionsAction } from "@/src/actions/theme-library.actions";

const emptySubscribe = () => () => {};

interface Version {
  id: string;
  name: string;
  createdAt: string;
}

interface VersionHistoryProps {
  storeThemeId?: string | null;
  onOS2Rollback?: (versionId: string) => Promise<void>;
}

export default function VersionHistory({
  storeThemeId,
  onOS2Rollback,
}: VersionHistoryProps = {}) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pendingVersion, setPendingVersion] = useState<Version | null>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const { showToast } = useToast();

  const loadVersions = async () => {
    setLoading(true);
    if (storeThemeId) {
      const result = await listThemeVersionsAction(storeThemeId);
      if (result.success) {
        setVersions(
          result.versions.map((v) => ({
            id: v.id,
            name: v.label,
            createdAt: v.createdAt,
          })),
        );
      } else {
        showToast("Couldn't load versions", result.message, "error");
      }
      setLoading(false);
      return;
    }

    const result = await getDesignVersionsAction();
    if (result.success) {
      setVersions(result.versions as Version[]);
    } else {
      showToast("Couldn't load versions", result.message, "error");
    }
    setLoading(false);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (storeThemeId) {
        const result = await listThemeVersionsAction(storeThemeId);
        if (cancelled) return;
        if (result.success) {
          setVersions(
            result.versions.map((v) => ({
              id: v.id,
              name: v.label,
              createdAt: v.createdAt,
            })),
          );
        } else {
          showToast("Couldn't load versions", result.message, "error");
        }
        setLoading(false);
        return;
      }

      const result = await getDesignVersionsAction();
      if (cancelled) return;
      if (result.success) {
        setVersions(result.versions as Version[]);
      } else {
        showToast("Couldn't load versions", result.message, "error");
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeThemeId]);

  const handleRollback = async () => {
    if (!pendingVersion) return;
    setRestoringId(pendingVersion.id);
    try {
      if (storeThemeId && onOS2Rollback) {
        await onOS2Rollback(pendingVersion.id);
      } else {
        const result = await rollbackDesignAction(pendingVersion.id);
        if (result.success) {
          showToast("Version restored", result.message, "success");
        } else {
          showToast("Restore failed", result.message, "error");
        }
      }
    } finally {
      setRestoringId(null);
      setPendingVersion(null);
    }
  };

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="dash-overline">Version history</p>
            <p className="dash-caption mt-0.5">
              Restore any published snapshot of your theme.
            </p>
          </div>
          <button
            type="button"
            onClick={loadVersions}
            disabled={!mounted || loading}
            aria-label="Refresh versions"
            className="w-7 h-7 rounded-[8px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-ink)] hover:bg-[var(--dash-surface-subtle)] transition-colors disabled:opacity-50"
            title="Refresh versions"
          >
            <RefreshCwIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-[11.5px] text-[var(--dash-ink-tertiary)]">
            <span className="w-3.5 h-3.5 border-2 border-[var(--dash-border-strong)] border-t-[var(--dash-brand)] rounded-full animate-spin" />
            Loading versions…
          </div>
        ) : versions && versions.length > 0 ? (
          <div className="space-y-1.5">
            {versions.map((version, index) => (
              <div
                key={version.id}
                className="flex items-center gap-2 p-2 rounded-[9px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]"
              >
                <span className="w-5 h-5 shrink-0 rounded-[6px] bg-[var(--dash-surface-inset)] border border-[var(--dash-border)] text-[var(--dash-ink-secondary)] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {versions.length - index}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11.5px] font-medium text-[var(--dash-ink)] truncate">
                    {version.name}
                  </p>
                  <p className="text-[10px] text-[var(--dash-ink-muted)] truncate tabular-nums">
                    {new Date(version.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingVersion(version)}
                  disabled={restoringId === version.id}
                  aria-label={`Restore ${version.name}`}
                  className="h-7 px-2 rounded-[7px] inline-flex items-center justify-center gap-1 border border-[var(--dash-border-strong)] bg-[var(--dash-surface)] text-[10.5px] font-medium text-[var(--dash-ink-secondary)] hover:text-white hover:bg-[var(--dash-brand)] hover:border-[var(--dash-brand)] transition-colors shrink-0 disabled:opacity-50"
                  title="Restore this version"
                >
                  <ClockIcon className="w-3 h-3" strokeWidth={1.6} />
                  <span>Restore</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[11.5px] text-[var(--dash-ink-tertiary)]">
            No published versions yet. Publish once to create your first
            snapshot.
          </p>
        )}
      </div>

      <ConfirmationModal
        isOpen={pendingVersion !== null}
        onClose={() => {
          if (!restoringId) setPendingVersion(null);
        }}
        onConfirm={handleRollback}
        title="Restore this version?"
        description={
          pendingVersion
            ? `"${pendingVersion.name}" will replace this theme's layout and settings with the snapshot.`
            : undefined
        }
        confirmText="Restore"
        cancelText="Cancel"
        confirmVariant="danger"
        isLoading={restoringId !== null}
        icon={<ClockIcon className="w-5 h-5" />}
      />
    </>
  );
}
