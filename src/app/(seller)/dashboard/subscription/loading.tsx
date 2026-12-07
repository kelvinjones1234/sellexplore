export default function SubscriptionLoading() {
  return (
    <div
      role="status"
      aria-label="Loading subscription plans"
      className="max-w-[1200px] mx-auto px-3 sm:px-6 py-4 md:py-7 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-4 md:space-y-5"
    >
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-[8px] bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
        <div className="h-4 w-72 max-w-full rounded-[6px] bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
      </div>

      <div className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-40 rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
            <div className="h-7 w-32 rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-56 max-w-full rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-11 w-full sm:w-52 rounded-full bg-[#eceff1] animate-pulse motion-reduce:animate-none shrink-0" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#ebebeb]">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-16 rounded-[12px] bg-[#f8f9fa] border border-[#ebebeb] animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-[16px] bg-[#ffffff] border border-[#ebebeb] p-4 sm:p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <div className="h-5 w-20 rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
              <div className="h-3.5 w-40 rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="h-8 w-28 rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
            <div className="space-y-2.5 pt-4 border-t border-[#ebebeb]">
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-4 w-full rounded bg-[#eceff1] animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
            <div className="h-11 w-full rounded-full bg-[#eceff1] animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
