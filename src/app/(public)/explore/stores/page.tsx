import {
  getAllStoresAction,
  type AllStoresData,
} from "@/src/actions/explore.actions";
import StoreDirectoryPage from "./components/store-directory-page";

export const dynamic = "force-dynamic";

export default async function StoresPage() {
  let data: AllStoresData = {
    totalStores: 0,
    stores: [],
  };

  try {
    data = await getAllStoresAction();
  } catch {
    // Render empty/safe state if DB is temporarily unreachable
  }

  return (
    <StoreDirectoryPage
      totalStores={data.totalStores}
      vendors={data.stores}
    />
  );
}
