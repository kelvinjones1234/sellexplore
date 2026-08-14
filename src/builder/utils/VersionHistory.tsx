"use client";

import React, { useEffect, useState } from "react";
import { ClockIcon, RefreshCwIcon } from "@/src/components/icons";
import { getDesignVersionsAction, rollbackDesignAction } from "@/src/actions/template.actions";

interface Version {
  id: string;
  name: string;
  createdAt: string;
}

export default function VersionHistory() {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadVersions = async () => {
    setLoading(true);
    const result = await getDesignVersionsAction();
    if (result.success) {
      setVersions(result.versions as Version[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadVersions();
  }, []);

  const handleRollback = async (versionId: string) => {
    if (!window.confirm("Restore this published version? Your current draft stays intact; only the live storefront changes.")) {
      return;
    }
    setRestoringId(versionId);
    const result = await rollbackDesignAction(versionId);
    alert(result.message);
    setRestoringId(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div className="flex flex-col">
          <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Version History
          </h4>
          <span className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Every publish is snapshotted. Restore any version to your live
            storefront.
          </span>
        </div>
        <button
          onClick={loadVersions}
          disabled={!mounted || loading}
          className="p-1.5 rounded-md hover:bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors disabled:opacity-50"
          title="Refresh versions"
        >
          <RefreshCwIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span className="w-3.5 h-3.5 border-2 border-[var(--color-border-strong)] border-t-[var(--color-brand-primary)] rounded-full animate-spin" />
          Loading versions…
        </div>
      ) : versions && versions.length > 0 ? (
        <div className="flex flex-col gap-2">
          {versions.map((version, index) => (
            <div
              key={version.id}
              className="flex items-center gap-2 p-2 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] transition-colors"
            >
              <span className="w-5 h-5 shrink-0 rounded-md bg-[var(--color-bg-secondary)] border border-[var(--color-border-default)] text-[var(--color-text-muted)] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {versions.length - index}
              </span>
              <div className="flex-1 flex flex-col min-w-0">
                <span className="text-xs font-medium text-[var(--color-text-primary)] truncate">
                  {version.name}
                </span>
                <span className="text-[10px] text-[var(--color-text-muted)]">
                  {new Date(version.createdAt).toLocaleString()}
                </span>
              </div>
              <button
                onClick={() => handleRollback(version.id)}
                disabled={restoringId === version.id}
                className="p-2 rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/10 transition-colors shrink-0 disabled:opacity-50"
                title="Restore this version"
              >
                {restoringId === version.id ? (
                  <span className="block w-3.5 h-3.5 border-2 border-[var(--color-border-strong)] border-t-[var(--color-brand-primary)] rounded-full animate-spin" />
                ) : (
                  <ClockIcon className="w-4 h-4" />
                )}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">
          No published versions yet. Publish once to create your first
          snapshot.
        </p>
      )}
    </div>
  );
}