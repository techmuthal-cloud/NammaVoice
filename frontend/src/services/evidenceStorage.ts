const DB_NAME = 'nammavoice-local'
const STORE_NAME = 'evidence'
const DB_VERSION = 1

function openEvidenceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () =>
      reject(request.error ?? new Error('Could not open local evidence store.'))
  })
}

export async function saveEvidenceFile(id: string, file: File): Promise<void> {
  const db = await openEvidenceDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(file, id)
      tx.oncomplete = () => resolve()
      tx.onerror = () =>
        reject(tx.error ?? new Error('Could not save photo evidence locally.'))
    })
  } finally {
    db.close()
  }
}

export async function loadEvidenceFile(id: string): Promise<File | null> {
  try {
    const db = await openEvidenceDb()
    try {
      return await new Promise<File | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).get(id)
        req.onsuccess = () => resolve((req.result as File | undefined) ?? null)
        req.onerror = () =>
          reject(req.error ?? new Error('Could not load photo evidence.'))
      })
    } finally {
      db.close()
    }
  } catch {
    return null
  }
}

export async function deleteEvidenceFile(id: string): Promise<void> {
  try {
    const db = await openEvidenceDb()
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).delete(id)
        tx.oncomplete = () => resolve()
        tx.onerror = () =>
          reject(tx.error ?? new Error('Could not remove photo evidence.'))
      })
    } finally {
      db.close()
    }
  } catch {
    // Graceful no-op when local IndexedDB is unavailable
  }
}
