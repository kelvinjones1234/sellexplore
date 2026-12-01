const pulse =
  "bg-[var(--dash-surface-inset)] animate-pulse motion-reduce:animate-none";

export default function AdminAdPoolDetailLoading() {
  return (
    <div
      role="status"
      aria-label="Loading ad pool details"
      className="space-y-5"
    >
      {/* AdminPageHeader with back button, title, subtitle and action */}
      <section className="flex gap-3 flex-col sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`h-9 w-9 shrink-0 rounded-full ${pulse}`} />
          <div className="space-y-2 min-w-0">
            <div className={`h-7 w-64 rounded-[8px] ${pulse}`} />
            <div className={`h-4 w-48 max-w-full rounded-[6px] ${pulse}`} />
          </div>
        </div>
        <div className={`h-9 w-32 rounded-full ${pulse}`} />
      </section>

      {/* Main: funding summary (8) + lifecycle (4) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 dash-card p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="space-y-2">
                <div className={`h-3 w-20 rounded ${pulse}`} />
                <div className={`h-6 w-24 rounded ${pulse}`} />
              </div>
            ))}
          </div>
          <div className={`h-2.5 w-full rounded-full ${pulse}`} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
            <div className={`h-12 w-full rounded-[10px] ${pulse}`} />
          </div>
        </div>
        <div className="lg:col-span-4 dash-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className={`h-5 w-32 rounded ${pulse}`} />
            <div className="grid grid-cols-2 gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className={`h-10 w-full rounded-lg ${pulse}`} />
              ))}
            </div>
          </div>
          <div className={`h-3.5 w-40 rounded ${pulse}`} />
        </div>
      </section>

      {/* Participants table (all columns at every breakpoint) */}
      <section className="dash-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--dash-border)]">
          <div className={`h-5 w-36 rounded ${pulse}`} />
        </div>
        <div className="bg-[var(--dash-surface-subtle)] border-b border-[var(--dash-border)] px-4 py-3 grid grid-cols-[2fr_1fr_1.2fr_1fr_1fr_1fr] gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className={`h-3 w-14 rounded ${pulse}`} />
          ))}
        </div>
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="px-4 py-3.5 grid grid-cols-[2fr_1fr_1.2fr_1fr_1fr_1fr] gap-4 items-center border-b border-[var(--dash-border)] last:border-b-0"
          >
            <div className="space-y-2">
              <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
              <div className={`h-3 w-1/2 rounded ${pulse}`} />
            </div>
            <div className={`h-3.5 w-16 rounded ${pulse}`} />
            <div className={`h-3.5 w-24 rounded ${pulse}`} />
            <div className={`h-3.5 w-20 rounded ${pulse}`} />
            <div className={`h-5 w-16 rounded-full ${pulse}`} />
            <div className={`h-8 w-16 rounded-full justify-self-end ${pulse}`} />
          </div>
        ))}
      </section>
    </div>
  );
}
