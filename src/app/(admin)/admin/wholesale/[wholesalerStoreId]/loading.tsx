const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminWholesalerDetailLoading() {
  return (
    <div
      role="status"
      aria-label="Loading wholesaler details"
      className="space-y-4 md:space-y-5 pb-[calc(24px+env(safe-area-inset-bottom))] min-w-0"
    >
      {/* Back Header */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`h-9 w-9 shrink-0 rounded-full ${pulse}`} />
          <div className="space-y-2 min-w-0">
            <div className={`h-7 w-52 rounded-[8px] ${pulse}`} />
            <div className={`h-4 w-40 max-w-full rounded-[6px] ${pulse}`} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className={`h-10 w-28 rounded-full ${pulse}`} />
          <div className={`h-10 w-28 rounded-full ${pulse}`} />
        </div>
      </section>

      {/* Wholesaler Control Card */}
      <section className="dash-card shadow-none overflow-hidden">
        <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-[var(--dash-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-11 h-11 rounded-[10px] shrink-0 ${pulse}`} />
            <div className="space-y-1.5 min-w-0">
              <div className={`h-4 w-44 rounded ${pulse}`} />
              <div className={`h-3 w-56 max-w-full rounded ${pulse}`} />
            </div>
          </div>
          <div className={`h-6 w-20 rounded-full ${pulse}`} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[var(--dash-border)] bg-[var(--dash-surface-subtle)] p-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className={`h-3 w-20 rounded ${pulse}`} />
              <div className={`h-6 w-14 rounded ${pulse}`} />
            </div>
          ))}
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
            <div className={`h-24 w-full rounded-[10px] ${pulse}`} />
          </div>
        </div>
      </section>

      {/* Connected Resellers */}
      <section className="dash-card shadow-none overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className={`h-5 w-44 rounded ${pulse}`} />
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`h-8 w-16 rounded-full ${pulse}`} />
            ))}
          </div>
        </div>
        <div className="divide-y divide-[var(--dash-border)]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className={`h-4 w-40 rounded ${pulse}`} />
                <div className={`h-5 w-16 rounded-full ${pulse}`} />
              </div>
              <div className={`h-3.5 w-64 max-w-full rounded ${pulse}`} />
              <div className="flex gap-2">
                <div className={`h-11 w-24 rounded-full ${pulse}`} />
                <div className={`h-11 w-24 rounded-full ${pulse}`} />
                <div className={`h-11 w-28 rounded-full ${pulse}`} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Catalog Preview */}
      <section className="dash-card shadow-none overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--dash-border)]">
          <div className={`h-5 w-48 rounded ${pulse}`} />
        </div>
        <div className="divide-y divide-[var(--dash-border)]">
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-[10px] shrink-0 ${pulse}`} />
              <div className="flex-1 space-y-1.5">
                <div className={`h-4 w-48 max-w-full rounded ${pulse}`} />
                <div className={`h-3 w-36 rounded ${pulse}`} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
