import type { Sealed, Vault } from './vault';

// IndexedDB tej przeglądarki. Trafiają tu wyłącznie szyfrogramy.
export interface StoredNote extends Sealed { id: string }
export interface Backup { app: 'polka-notes'; v: 1; vault: Vault; notes: StoredNote[] }

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('polka-notes', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('meta');
      req.result.createObjectStore('notes', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  const db = await connect();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(['meta', 'notes'], mode);
      const req = work(tx);
      // Sukces dopiero po zatwierdzeniu całej transakcji, a nie po samym zapytaniu
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export const getVault = () => run<Vault | undefined>('readonly', tx => tx.objectStore('meta').get('vault'));
export const putVault = (vault: Vault) => run('readwrite', tx => { tx.objectStore('meta').put(vault, 'vault'); });
export const getNotes = () => run<StoredNote[]>('readonly', tx => tx.objectStore('notes').getAll());
export const putNote = (note: StoredNote) => run('readwrite', tx => { tx.objectStore('notes').put(note); });
export const deleteNote = (id: string) => run('readwrite', tx => { tx.objectStore('notes').delete(id); });
export const wipe = () => run('readwrite', tx => { tx.objectStore('meta').clear(); tx.objectStore('notes').clear(); });
export const restore = (backup: Backup) => run('readwrite', tx => {
  tx.objectStore('notes').clear();
  for (const n of backup.notes) tx.objectStore('notes').put(n);
  tx.objectStore('meta').put(backup.vault, 'vault');
});

export function parseBackup(json: string): Backup {
  const b = JSON.parse(json);
  const sealed = (s: unknown) => !!s && typeof (s as Sealed).iv === 'string' && typeof (s as Sealed).data === 'string';
  if (b?.app !== 'polka-notes' || b.v !== 1 || !sealed(b.vault?.password) || !sealed(b.vault?.recovery)
    || !Array.isArray(b.notes) || !b.notes.every((n: StoredNote) => sealed(n) && typeof n.id === 'string')) throw new Error('BAD_BACKUP');
  return b;
}

export function download(name: string, content: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
