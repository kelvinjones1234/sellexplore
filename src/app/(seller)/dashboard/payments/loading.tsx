const pulse = "bg-[#eceff1] animate-pulse motion-reduce:animate-none";

export default function PaymentsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading bank and payouts hub"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5 min-w-0"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <div className={`h-7 w-40 rounded-[8px] ${pulse}`} />
          <div className={`h-4 w-72 max-w-full rounded-[6px] ${pulse}`} />
        </div>
        <div className="flex items-center gap-2">
          <div className={`h-10 w-24 rounded-full ${pulse}`} />
          <div className={`h-10 w-24 rounded-full ${pulse}`} />
        </div>
      </div>

      {/* Primary Asymmetric Split: 7-col Hero + 5-col Bank Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
        <div className="lg:col-span-7 rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className={`h-3.5 w-36 rounded ${pulse}`} />
            <div className={`h-6 w-28 rounded-full ${pulse}`} />
          </div>
          <div className="space-y-2">
            <div className={`h-9 w-48 rounded-[8px] ${pulse}`} />
            <div className={`h-3.5 w-60 max-w-full rounded ${pulse}`} />
          </div>
          <div className={`h-2 w-full rounded-full ${pulse}`} />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-16 rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb] ${
                  i === 2 ? "col-span-2 sm:col-span-1" : ""
                }`}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className={`w-10 h-10 rounded-[12px] ${pulse}`} />
              <div className="space-y-1.5">
                <div className={`h-4 w-32 rounded ${pulse}`} />
                <div className={`h-3 w-40 rounded ${pulse}`} />
              </div>
            </div>
            <div className={`h-6 w-20 rounded-full ${pulse}`} />
          </div>
          <div className="h-32 rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb]" />
          <div className="flex gap-2">
            <div className={`h-11 flex-1 rounded-full ${pulse}`} />
            <div className={`h-11 w-32 rounded-full ${pulse}`} />
          </div>
        </div>
      </div>

      {/* Bottom Settlements Ledger Skeleton */}
      <div className="rounded-[20px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className={`h-5 w-48 rounded ${pulse}`} />
            <div className={`h-3.5 w-40 rounded ${pulse}`} />
          </div>
          <div className={`h-10 w-full sm:w-64 rounded-full ${pulse}`} />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`h-9 w-20 rounded-full shrink-0 ${pulse}`} />
          ))}
        </div>
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-16 rounded-[14px] bg-[#f8f9fa] border border-[#ebebeb]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
