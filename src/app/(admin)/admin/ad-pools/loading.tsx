const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminAdPoolsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading ad pools"
      className="space-y-4"
    >
      {/* AdminPageHeader with action */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-80 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className={`h-10 w-36 rounded-full ${pulse}`} />
      </section>

      {/* KPI cards: 4 */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card p-3.5 space-y-3">
            <div className={`h-3.5 w-24 rounded ${pulse}`} />
            <div className={`h-7 w-20 rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Filters: search, status, niche */}
      <section className="dash-card p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className={`h-11 w-full rounded-[10px] md:col-span-5 ${pulse}`} />
          <div className={`h-11 w-full rounded-[10px] md:col-span-3 ${pulse}`} />
          <div className={`h-11 w-full rounded-[10px] md:col-span-3 ${pulse}`} />
        </div>
      </section>

      {/* Pool cards: 2-column grid on lg+ */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="dash-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className={`h-4 w-3/5 rounded ${pulse}`} />
              <div className="flex items-center gap-3">
                <div className={`h-5 w-16 rounded-full ${pulse}`} />
                <div className={`h-3.5 w-20 rounded ${pulse}`} />
              </div>
              <div className={`h-2 w-full rounded-full ${pulse}`} />
              <div className="flex items-center justify-between gap-3">
                <div className={`h-3.5 w-28 rounded ${pulse}`} />
                <div className={`h-3.5 w-20 rounded ${pulse}`} />
              </div>
            </div>
            <div className="pt-3 border-t border-[var(--dash-border)] flex items-center gap-2">
              <div className={`h-9 w-16 rounded-full ${pulse}`} />
              <div className={`h-9 w-20 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
