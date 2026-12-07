const pulse = "bg-[#eceff1] animate-pulse motion-reduce:animate-none";

export default function AdminPaymentsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading hybrid payments operations"
      className="space-y-4 md:space-y-5 pb-[calc(2rem+env(safe-area-inset-bottom))] min-w-0"
    >
      {/* Header */}
      <section className="flex items-center justify-between gap-3">
        <div className="space-y-2 min-w-0">
          <div className={`h-7 w-44 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-64 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className={`h-11 w-24 rounded-full shrink-0 ${pulse}`} />
      </section>

      {/* Starter Cap Monitor Banner */}
      <section className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className={`h-4 w-48 rounded-[6px] ${pulse}`} />
          <div className={`h-6 w-24 rounded-full ${pulse}`} />
        </div>
        <div className={`h-2.5 w-full rounded-full ${pulse}`} />
        <div className="flex items-center justify-between gap-2">
          <div className={`h-3.5 w-36 rounded ${pulse}`} />
          <div className={`h-3.5 w-28 rounded ${pulse}`} />
        </div>
      </section>

      {/* Top KPI Grid: 2-col mobile, 4-col desktop */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-3.5 sm:p-4 space-y-2.5"
          >
            <div className={`h-3 w-24 rounded ${pulse}`} />
            <div className={`h-7 w-20 rounded ${pulse}`} />
            <div className={`h-3 w-28 max-w-full rounded ${pulse}`} />
          </div>
        ))}
      </section>

      {/* Segmented Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-11 w-36 rounded-full shrink-0 ${pulse}`}
          />
        ))}
      </div>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2 flex-1 min-w-0">
                <div className={`h-4 w-3/5 rounded ${pulse}`} />
                <div className={`h-3 w-2/5 rounded ${pulse}`} />
              </div>
              <div className={`h-6 w-20 rounded-full shrink-0 ${pulse}`} />
            </div>
            <div className={`h-3.5 w-4/5 rounded ${pulse}`} />
            <div className="flex items-center gap-2">
              <div className={`h-11 flex-1 rounded-full ${pulse}`} />
              <div className={`h-11 w-28 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block rounded-[16px] bg-[#ffffff] border border-[#ebebeb] overflow-hidden">
        <div className="bg-[#f8f9fa] border-b border-[#ebebeb] px-4 py-3 grid grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`h-3 w-20 rounded ${pulse}`} />
          ))}
        </div>
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="px-4 py-4 grid grid-cols-5 gap-4 items-center border-b border-[#ebebeb] last:border-b-0"
          >
            <div className="space-y-1.5">
              <div className={`h-3.5 w-3/4 rounded ${pulse}`} />
              <div className={`h-3 w-1/2 rounded ${pulse}`} />
            </div>
            <div className={`h-3.5 w-28 rounded ${pulse}`} />
            <div className={`h-6 w-24 rounded-full ${pulse}`} />
            <div className={`h-3.5 w-24 rounded ${pulse}`} />
            <div className="flex justify-end gap-2">
              <div className={`h-10 w-24 rounded-full ${pulse}`} />
              <div className={`h-10 w-24 rounded-full ${pulse}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
