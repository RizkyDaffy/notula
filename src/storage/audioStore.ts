const DB_NAME = 'notula_audio_db';
const DB_VERSION = 2;
const STORE_NAME = 'clips';
const VOICE_SAMPLES_STORE = 'voice_samples';

export interface StoredAudioClip {
  id: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openAudioDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(VOICE_SAMPLES_STORE)) {
        db.createObjectStore(VOICE_SAMPLES_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open audio database'));
    };
  });
  return dbPromise;
}

async function putClip(storeName: string, id: string, blob: Blob, mimeType: string): Promise<void> {
  const db = await openAudioDB();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const clip: StoredAudioClip = {
      id,
      blob,
      mimeType: mimeType || blob.type || 'audio/webm',
      sizeBytes: blob.size,
      createdAt: Date.now(),
    };
    store.put(clip);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to persist audio clip'));
  });
}

async function getClip(storeName: string, id: string): Promise<StoredAudioClip | null> {
  try {
    const db = await openAudioDB();
    return await new Promise<StoredAudioClip | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const request = tx.objectStore(storeName).get(id);
      request.onsuccess = () => resolve((request.result as StoredAudioClip | undefined) ?? null);
      request.onerror = () => reject(request.error ?? new Error('Failed to load audio clip'));
    });
  } catch {
    return null;
  }
}

async function removeClip(storeName: string, id: string): Promise<void> {
  try {
    const db = await openAudioDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete audio clip'));
    });
  } catch {
    // Best-effort cleanup when IDB is unavailable
  }
}

export function saveAudioClip(id: string, blob: Blob, mimeType: string): Promise<void> {
  return putClip(STORE_NAME, id, blob, mimeType);
}

export function getAudioClip(id: string): Promise<StoredAudioClip | null> {
  return getClip(STORE_NAME, id);
}

export function deleteAudioClip(id: string): Promise<void> {
  return removeClip(STORE_NAME, id);
}

export function saveVoiceSampleClip(id: string, blob: Blob, mimeType: string): Promise<void> {
  return putClip(VOICE_SAMPLES_STORE, id, blob, mimeType);
}

export function getVoiceSampleClip(id: string): Promise<StoredAudioClip | null> {
  return getClip(VOICE_SAMPLES_STORE, id);
}

export function deleteVoiceSampleClip(id: string): Promise<void> {
  return removeClip(VOICE_SAMPLES_STORE, id);
}

export async function getStorageEstimate(): Promise<{ usageBytes: number; quotaBytes: number | null }> {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const estimate = await navigator.storage.estimate();
      return {
        usageBytes: estimate.usage ?? 0,
        quotaBytes: estimate.quota ?? null,
      };
    }
  } catch {
    // Fallback below
  }
  return { usageBytes: 0, quotaBytes: null };
}
