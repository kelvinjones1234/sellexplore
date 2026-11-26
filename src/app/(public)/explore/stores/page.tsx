import { getAllStoresAction } from "@/src/actions/explore.actions";
import StoreDirectoryPage from "./components/StoreDirectoryPage";

export default async function StoresPage() {
  const data = await getAllStoresAction();

  return (
    <StoreDirectoryPage
      totalStores={data.totalStores}
      vendors={data.stores}
    />
  );
}
