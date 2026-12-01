const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminSettingsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading settings"
      className="space-y-4"
    >
      {/* AdminPageHeader with role badge action */}
      <section className="flex gap-3 items-center justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-80 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className={`h-6 w-28 rounded-full ${pulse}`} />
        </div>
      </section>

      {/* Single restricted-access card */}
      <div className="dash-card p-8 text-center">
        <div className={`mx-auto mb-3 w-10 h-10 rounded-full ${pulse}`} />
        <div className="mx-auto space-y-2 flex flex-col items-center">
          <div className={`h-5 w-48 rounded ${pulse}`} />
          <div className={`h-3.5 w-72 max-w-full rounded ${pulse}`} />
        </div>
      </div>
    </div>
  );
}
