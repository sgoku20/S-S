const DB_NAME = 'our-little-orbit-media';
const STORE_NAME = 'videos';
const DB_VERSION = 1;

function openVideoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Your browser does not support saving local videos.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open video storage.'));
  });
}

export async function saveVideoBlob(id: string, blob: Blob): Promise<void> {
  const db = await openVideoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Could not save video in browser storage.'));
    };
  });
}

export async function getVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openVideoDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as Blob) ?? null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Could not read video.'));
      };
    });
  } catch {
    return null;
  }
}

export async function deleteVideoBlob(id: string): Promise<void> {
  try {
    const db = await openVideoDb();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup errors in restricted browsing contexts.
  }
}

export function validateVideoFile(
  file: File,
  maxBytes = 15 * 1024 * 1024,
  maxLabel = '15 MB',
): string | null {
  const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'];
  if (!allowed.includes(file.type)) {
    return 'Please select an MP4, WebM, MOV, or OGG video file.';
  }
  if (file.size > maxBytes) {
    return `Please pick a video smaller than ${maxLabel}, or paste a YouTube/Vimeo link for larger clips.`;
  }
  return null;
}
