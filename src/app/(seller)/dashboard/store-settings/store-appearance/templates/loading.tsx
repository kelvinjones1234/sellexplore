export default function TemplatesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading storefront design"
      className="mx-auto w-full max-w-[1160px] px-3 sm:px-6 lg:px-8 py-4 md:py-7 space-y-4 sm:space-y-6 animate-pulse"
    >
      {/* Header skeleton */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[var(--dash-surface-inset)] shrink-0" />
          <div className="space-y-2">
            <div className="h-5 w-40 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-3.5 w-64 max-w-[60vw] rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
        </div>
        <div className="h-9 w-24 rounded-full bg-[var(--dash-surface-inset)] shrink-0" />
      </div>

      {/* Live theme hero card skeleton */}
      <div className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px] p-3.5 sm:p-5">
        <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 sm:gap-5 items-center">
          <div className="aspect-[16/10] w-full rounded-[12px] bg-[var(--dash-surface-inset)]" />
          <div className="space-y-3">
            <div className="h-3.5 w-28 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-6 w-48 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-3.5 w-60 max-w-full rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="flex items-center gap-2 pt-2">
              <div className="h-10 sm:h-9 w-28 rounded-full bg-[var(--dash-surface-inset)]" />
              <div className="h-10 sm:h-9 w-28 rounded-full bg-[var(--dash-surface-inset)]" />
              <div className="h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-[var(--dash-surface-inset)]" />
            </div>
          </div>
        </div>
      </div>

      {/* Saved drafts skeleton */}
      <div className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px]">
        <div className="px-4 sm:px-5 py-4 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="h-4 w-28 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-3 w-64 max-w-[65vw] rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
          <div className="h-6 w-36 rounded-full bg-[var(--dash-surface-inset)]" />
        </div>
        <div className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-20 sm:w-24 aspect-[16/10] rounded-[10px] bg-[var(--dash-surface-inset)] shrink-0" />
            <div className="space-y-2">
              <div className="h-4 w-36 rounded-full bg-[var(--dash-surface-inset)]" />
              <div className="h-3 w-48 rounded-full bg-[var(--dash-surface-inset)]" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-9 w-20 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-9 w-9 rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
        </div>
      </div>

      {/* Explore templates grid skeleton */}
      <div className="bg-[var(--dash-surface)] rounded-[18px] sm:rounded-[20px] overflow-hidden">
        <div className="px-4 sm:px-5 pt-4 sm:pt-5 pb-3.5 border-b border-[var(--dash-border)] space-y-3">
          <div className="space-y-2">
            <div className="h-4 w-36 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-3 w-72 max-w-[75vw] rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
          <div className="h-10 w-full sm:max-w-sm rounded-full bg-[var(--dash-surface-inset)]" />
          <div className="flex items-center gap-1.5">
            <div className="h-9 w-16 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-9 w-24 rounded-full bg-[var(--dash-surface-inset)]" />
            <div className="h-9 w-20 rounded-full bg-[var(--dash-surface-inset)]" />
          </div>
        </div>
        <div className="p-3.5 sm:p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-[18px] sm:rounded-[20px] p-1.5 sm:p-2 bg-[var(--dash-surface-subtle)] space-y-2.5"
            >
              <div className="aspect-[4/5] w-full rounded-[12px] sm:rounded-[14px] bg-[var(--dash-surface-inset)]" />
              <div className="px-1 pb-1 space-y-1.5">
                <div className="h-3.5 w-3/4 rounded-full bg-[var(--dash-surface-inset)]" />
                <div className="h-3 w-1/2 rounded-full bg-[var(--dash-surface-inset)]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
