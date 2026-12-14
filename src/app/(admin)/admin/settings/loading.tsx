const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminSettingsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading settings"
      className="space-y-4 overflow-x-clip"
    >
      {/* Header */}
      <section className="flex gap-3 items-center justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-72 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className={`h-7 w-20 rounded-full shrink-0 ${pulse}`} />
      </section>

      {/* Live status strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[12px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3 space-y-2"
          >
            <div className={`h-3 w-20 rounded ${pulse}`} />
            <div className={`h-4 w-24 rounded ${pulse}`} />
            <div className={`h-3 w-28 max-w-full rounded ${pulse}`} />
          </div>
        ))}
      </div>

      {/* Mobile pill bar */}
      <div className="lg:hidden flex items-center gap-2 overflow-hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className={`h-11 w-24 rounded-full shrink-0 ${pulse}`} />
        ))}
      </div>

      {/* Desktop rail + main cards */}
      <div className="grid grid-cols-1 lg:grid-cols-[244px_minmax(0,1fr)] gap-4 lg:gap-5 items-start">
        <div className="hidden lg:block rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-3 space-y-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className={`h-10 w-full rounded-[10px] ${pulse}`} />
          ))}
        </div>

        <div className="space-y-4">
          <div className="rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 space-y-4">
            <div className={`h-5 w-48 rounded ${pulse}`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={`h-11 rounded-[10px] ${pulse}`} />
              <div className={`h-11 rounded-[10px] ${pulse}`} />
              <div className={`h-11 rounded-[10px] ${pulse}`} />
              <div className={`h-11 rounded-[10px] ${pulse}`} />
            </div>
          </div>

          <div className="rounded-[16px] bg-[var(--dash-surface)] border border-[var(--dash-border)] p-5 space-y-3">
            <div className={`h-5 w-40 rounded ${pulse}`} />
            <div className={`h-24 w-full rounded-[10px] ${pulse}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
