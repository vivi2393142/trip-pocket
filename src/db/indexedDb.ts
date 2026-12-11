import type { Trip } from '../types/travel';

const DB_NAME = 'travel_planner_db';
const DB_VERSION = 1;
const STORE_TRIPS = 'trips_store';
const STORE_META = 'meta_store';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_TRIPS)) {
        db.createObjectStore(STORE_TRIPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadTripsFromIdb(): Promise<Trip[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_TRIPS, 'readonly');
      const store = tx.objectStore(STORE_TRIPS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as Trip[]) || [];
        list.sort((a, b) => a.sortOrder - b.sortOrder);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveTripsToIdb(trips: Trip[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_TRIPS, 'readwrite');
      const store = tx.objectStore(STORE_TRIPS);
      store.clear();
      trips.forEach((t, idx) => {
        store.put({ ...t, sortOrder: idx });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB errors in restricted contexts
  }
}

export async function getMetaFlag(key: string): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(Boolean(req.result?.value));
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function setMetaFlag(key: string, value: boolean): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}
