import {
  getConnectedStoresAction,
  syncConnectedStoreAction,
} from "@/src/actions/admin.actions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const stores = await getConnectedStoresAction();

  return (
    <section>
      <h2 className="text-xl font-semibold mb-1">Bachs Connected Accounts</h2>
      <p className="text-sm text-neutral-600 mb-6">
        Merchant payment onboarding and capability status across SellExplore
        stores.
      </p>

      {stores.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-neutral-500 text-sm">
          No stores have connected Bachs Connect yet.
        </div>
      ) : (
        <div className="space-y-4">
          {stores.map((s) => (
            <div
              key={s.storeId}
              className="bg-white border border-neutral-200 rounded-xl p-5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="font-medium">{s.storeName}</p>
                <p className="text-sm text-neutral-500">
                  /{s.slug}
                  {s.contactEmail ? ` · ${s.contactEmail}` : ""}
                  {s.bachsAccountId ? ` · ${s.bachsAccountId}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      s.bachsOnboardingStatus === "active"
                        ? "bg-emerald-100 text-emerald-700"
                        : s.bachsOnboardingStatus === "restricted"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {s.bachsOnboardingStatus}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      s.bachsChargesEnabled
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {s.bachsChargesEnabled ? "Charges enabled" : "Charges off"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      s.bachsPayoutsEnabled
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {s.bachsPayoutsEnabled ? "Payouts enabled" : "Payouts off"}
                  </span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <form action={syncConnectedStoreAction.bind(null, s.storeId)}>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50"
                  >
                    Sync from Bachs
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
