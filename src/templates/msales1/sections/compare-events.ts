export interface MSales1ComparePayload {
  title?: string;
  productIds?: string[];
}

type MSales1CompareListener = (payload: MSales1ComparePayload) => void;

const listenersByStore = new Map<string, Set<MSales1CompareListener>>();

function normalizeKey(storeSlug: string): string {
  return storeSlug.trim().toLowerCase() || "__default__";
}

export function openMSales1Compare(
  storeSlug: string,
  payload: MSales1ComparePayload = {},
): void {
  const key = normalizeKey(storeSlug);
  const set = listenersByStore.get(key);
  if (!set || set.size === 0) return;
  for (const listener of set) {
    listener(payload);
  }
}

export function subscribeMSales1Compare(
  storeSlug: string,
  listener: MSales1CompareListener,
): () => void {
  const key = normalizeKey(storeSlug);
  let set = listenersByStore.get(key);
  if (!set) {
    set = new Set();
    listenersByStore.set(key, set);
  }
  set.add(listener);
  return () => {
    const current = listenersByStore.get(key);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      listenersByStore.delete(key);
    }
  };
}
