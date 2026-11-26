import { getAllStoresAction } from "@/src/actions/explore.actions";
import StoreDirectoryPage from "./components/store-directory-page";

export default async function StoresPage() {
  const data = await getAllStoresAction();

  return (
    <StoreDirectoryPage
      totalStores={data.totalStores}
      vendors={data.stores}
    />
  );
}
