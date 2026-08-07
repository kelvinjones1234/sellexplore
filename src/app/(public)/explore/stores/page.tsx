import { getAllStoresAction } from "@/src/actions/explore.actions";
import StoreDirectory from "./components/Main";

export default async function StoresPage() {
  const data = await getAllStoresAction();

  return (
    <StoreDirectory
      totalStores={data.totalStores}
      vendors={data.stores}
    />
  );
}