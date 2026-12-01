"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ClockIcon, RefreshCwIcon } from "@/src/components/icons";
import ConfirmationModal from "@/src/components/confirmation-modal";
import { useToast } from "@/src/context/toast-context";
import {
  getDesignVersionsAction,
  rollbackDesignAction,
} from "@/src/actions/template.actions";

const emptySubscribe = () => () => {};

interface Version {
  id: string;
  name: string;
  createdAt: string;
}

export default function VersionHistory() {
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
  }, []);

  const handleRollback = async () => {
    if (!pendingVersion) return;
    setRestoringId(pendingVersion.id);
    const result = await rollbackDesignAction(pendingVersion.id);
    if (result.success) {
      showToast("Version restored", result.message, "success");
    } else {
      showToast("Restore failed", result.message, "error");
    }
    setRestoringId(null);
    setPendingVersion(null);
  };

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="dash-overline">Version history</p>
            <p className="dash-caption mt-0.5">
              Restore any published snapshot to your live store.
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
          <div className="flex items-center gap-2 text-[12px] text-[var(--dash-ink-tertiary)]">
            <span className="w-3.5 h-3.5 border-2 border-[var(--dash-border-strong)] border-t-[var(--dash-brand)] rounded-full animate-spin" />
            Loading versions…
          </div>
        ) : versions && versions.length > 0 ? (
          <div className="space-y-1.5">
            {versions.map((version, index) => (
              <div
                key={version.id}
                className="flex items-center gap-2 p-2 rounded-[10px] border border-[var(--dash-border)] bg-[var(--dash-surface-subtle)]/60"
              >
                <span className="w-5 h-5 shrink-0 rounded-[6px] bg-[var(--dash-surface)] border border-[var(--dash-border)] text-[var(--dash-ink-tertiary)] text-[10.5px] font-semibold flex items-center justify-center tabular-nums">
                  {versions.length - index}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-[var(--dash-ink)] truncate">
                    {version.name}
                  </p>
                  <p className="text-[10.5px] text-[var(--dash-ink-muted)] truncate">
                    {new Date(version.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingVersion(version)}
                  disabled={restoringId === version.id}
                  aria-label={`Restore ${version.name}`}
                  className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--dash-ink-tertiary)] hover:text-[var(--dash-brand)] hover:bg-[var(--dash-brand-soft)] transition-colors shrink-0 disabled:opacity-50"
                  title="Restore this version"
                >
                  <ClockIcon className="w-3.5 h-3.5" strokeWidth={1.6} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[12px] text-[var(--dash-ink-tertiary)]">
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
            ? `"${pendingVersion.name}" will replace your live storefront with this snapshot. Your current draft stays intact; only the live store changes.`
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
