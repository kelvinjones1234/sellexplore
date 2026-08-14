import {
  getLockedWalletsAction,
  reenableWalletAction,
  resetWalletPinAction,
} from "@/src/actions/admin.actions";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const wallets = await getLockedWalletsAction();

  return (
    <section>
      <h2 className="text-xl font-semibold mb-1">Wallet Management</h2>
      <p className="text-sm text-neutral-600 mb-6">
        Wallets locked after too many wrong PIN attempts, or with failed
        attempts on record.
      </p>

      {wallets.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-neutral-500 text-sm">
          No wallets need attention.
        </div>
      ) : (
        <div className="space-y-4">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="bg-white border border-neutral-200 rounded-xl p-5 flex items-center justify-between gap-4"
            >
              <div>
                <p className="font-medium">{w.storeName}</p>
                <p className="text-sm text-neutral-500">
                  /{w.slug}
                  {w.contactEmail ? ` · ${w.contactEmail}` : ""}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      w.activated ? "bg-emerald-100 text-emerald-700" : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {w.activated ? "Activated" : "Not set up"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full ${
                      w.disabled ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {w.disabled ? "Disabled" : `${w.attempts} failed attempt${w.attempts === 1 ? "" : "s"}`}
                  </span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {w.activated && (
                  <form
                    action={reenableWalletAction.bind(null, w.storeId)}
                  >
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm font-medium rounded-lg bg-neutral-900 text-white hover:bg-neutral-700"
                    >
                      Re-enable
                    </button>
                  </form>
                )}
                <form action={resetWalletPinAction.bind(null, w.storeId)}>
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50"
                  >
                    Reset PIN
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
