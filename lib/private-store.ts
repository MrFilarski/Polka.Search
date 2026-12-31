import type { Sealed, Vault } from './vault';

// IndexedDB tej przeglądarki, wspólna dla prywatnych aplikacji Polka. Trafiają tu wyłącznie szyfrogramy.
export type Kind = 'notes' | 'events';
export const KINDS: Kind[] = ['notes', 'events'];
export interface StoredItem extends Sealed { id: string }
// `app` i `notes` mają nazwy z czasów samych notatek; kopie sprzed kalendarza nie mają `events`
export interface Backup { app: 'polka-notes'; v: 1; vault: Vault; notes: StoredItem[]; events?: StoredItem[] }

const STORES = ['meta', ...KINDS];

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('polka-notes', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      for (const kind of KINDS) if (!db.objectStoreNames.contains(kind)) db.createObjectStore(kind, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  const db = await connect();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORES, mode);
      const req = work(tx);
      // Sukces dopiero po zatwierdzeniu całej transakcji, a nie po samym zapytaniu
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export const getVault = () => run<Vault | undefined>('readonly', tx => tx.objectStore('meta').get('vault'));
export const putVault = (vault: Vault) => run<void>('readwrite', tx => { tx.objectStore('meta').put(vault, 'vault'); });
export const getItems = (kind: Kind) => run<StoredItem[]>('readonly', tx => tx.objectStore(kind).getAll());
export const putItem = (kind: Kind, item: StoredItem) => run<void>('readwrite', tx => { tx.objectStore(kind).put(item); });
export const putItems = (kind: Kind, items: StoredItem[]) => run<void>('readwrite', tx => { for (const item of items) tx.objectStore(kind).put(item); });
export const deleteItem = (kind: Kind, id: string) => run<void>('readwrite', tx => { tx.objectStore(kind).delete(id); });
export const wipe = () => run<void>('readwrite', tx => { for (const s of STORES) tx.objectStore(s).clear(); });

export async function makeBackup(vault: Vault): Promise<Backup> {
  return { app: 'polka-notes', v: 1, vault, notes: await getItems('notes'), events: await getItems('events') };
}
export const restore = (backup: Backup) => run<void>('readwrite', tx => {
  for (const kind of KINDS) {
    tx.objectStore(kind).clear();
    for (const item of backup[kind] ?? []) tx.objectStore(kind).put(item);
  }
  tx.objectStore('meta').put(backup.vault, 'vault');
});

export function parseBackup(json: string): Backup {
  const b = JSON.parse(json);
  const sealed = (s: unknown) => !!s && typeof (s as Sealed).iv === 'string' && typeof (s as Sealed).data === 'string';
  const items = (list: unknown) => Array.isArray(list) && list.every(n => sealed(n) && typeof n.id === 'string');
  if (b?.app !== 'polka-notes' || b.v !== 1 || !sealed(b.vault?.password) || !sealed(b.vault?.recovery)
    || !items(b.notes) || !(b.events === undefined || items(b.events))) throw new Error('BAD_BACKUP');
  return b;
}

export function download(name: string, content: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
