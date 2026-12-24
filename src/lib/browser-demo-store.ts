import { emptyDemoChanges, type DemoChanges } from "./browser-demo";

const store = "changes";
const key = "demo";
export const demoChannelName = "arena-portfolio-demo";

function openDemoStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(demoChannelName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readDemoChanges() {
  const db = await openDemoStore();
  try {
    return await new Promise<DemoChanges>((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).get(key);
      request.onsuccess = () => resolve(request.result ?? emptyDemoChanges);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function updateDemoChanges(update: (changes: DemoChanges) => DemoChanges) {
  const db = await openDemoStore();
  try {
    return await new Promise<DemoChanges>((resolve, reject) => {
      const transaction = db.transaction(store, "readwrite");
      const records = transaction.objectStore(store);
      const request = records.get(key);
      let updated: DemoChanges;
      let failure: unknown;
      request.onsuccess = () => {
        try {
          updated = update(request.result ?? emptyDemoChanges);
          records.put(updated, key);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(updated);
      transaction.onabort = () => reject(failure ?? transaction.error ?? new Error("Unable to save your demo changes."));
    });
  } finally {
    db.close();
  }
}
