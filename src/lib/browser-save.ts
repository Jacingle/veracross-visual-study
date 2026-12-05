/** Large cropped photos are kept in IndexedDB, avoiding localStorage's small quota. */
const open = () => new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("cra-saved-school", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("state");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
/** The newest value handed to saveSchool that has not reached storage yet. Reads must see it, or a page change right after an edit would load the old records. */
let inflight: string | null = null;
export async function readSchool(): Promise<string | null> {
  if (inflight !== null) return inflight;
  try {
    const db = await open();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction("state", "readonly");
      const request = tx.objectStore("state").get("school");
      request.onsuccess = () => resolve(request.result ?? localStorage.getItem("cra-school-v2") ?? null);
      request.onerror = () => reject(request.error);
      tx.oncomplete = () => db.close();
    });
  } catch { return localStorage.getItem("cra-school-v2"); }
}
let pending: Promise<void> = Promise.resolve();
export function saveSchool(value: string): Promise<void> {
  inflight = value;
  pending = pending.catch(() => {}).then(async () => {
  let fallback = false;
  try { localStorage.setItem("cra-school-v2", value); fallback = true; } catch { /* IndexedDB handles larger photos. */ }
  try {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("state", "readwrite");
    tx.objectStore("state").put(value, "school");
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
  } catch (error) { if (!fallback) throw error; }
  }).finally(() => { if (inflight === value) inflight = null; });
  return pending;
}
/** Resolves once every queued save has reached browser storage (used before a full page load). */
export const savesSettled = (): Promise<void> => pending.catch(() => {});
/** Last records this browser loaded from Cloud, shown instantly on reload/new tab while fresh ones load. IndexedDB only. */
const cacheOp = async <T,>(fn: (s: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode): Promise<T | null> => {
  try {
    const db = await open();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction("state", mode); const r = fn(tx.objectStore("state"));
      r.onsuccess = () => resolve(r.result ?? null); r.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch { return null; }
};
export const readCloudCache = () => cacheOp<string>((s) => s.get("cloud-cache") as IDBRequest<string>, "readonly");
export const writeCloudCache = (raw: string | null) => { void cacheOp((s) => (raw === null ? s.delete("cloud-cache") : s.put(raw, "cloud-cache")) as IDBRequest<unknown>, "readwrite"); };
export const readPhotoCache = () => cacheOp<string>((s) => s.get("cloud-photos") as IDBRequest<string>, "readonly");
export const writePhotoCache = (raw: string | null) => { void cacheOp((s) => (raw === null ? s.delete("cloud-photos") : s.put(raw, "cloud-photos")) as IDBRequest<unknown>, "readwrite"); };
