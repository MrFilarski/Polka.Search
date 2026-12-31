import type { Kind, Sealed, Vault } from './vault';

// IndexedDB tej przeglądarki, wspólna dla prywatnych aplikacji Polka. Trafiają tu wyłącznie szyfrogramy.
export type { Kind };
type NotesKind = 'notes' | 'events';
const KINDS: NotesKind[] = ['notes', 'events'];
export interface StoredItem extends Sealed { id: string }
// `app` i `notes` mają nazwy z czasów samych notatek; kopie sprzed kalendarza nie mają `events`
export interface Backup { app: 'polka-notes'; v: 1; vault: Vault; notes: StoredItem[]; events?: StoredItem[] }

// Dysk ma osobną bazę: podniesienie wersji starej odcięłoby strony notatek zapisane do pracy bez internetu
const DATABASES = {
  'polka-notes': { version: 2, stores: ['meta', ...KINDS] },
  'polka-drive': { version: 1, stores: ['drive', 'chunks'] },
};
type Database = keyof typeof DATABASES;
const home = (kind: Kind): Database => kind === 'drive' ? 'polka-drive' : 'polka-notes';

function connect(name: Database): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const { version, stores } = DATABASES[name];
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = () => {
      for (const store of stores) if (!req.result.objectStoreNames.contains(store)) {
        req.result.createObjectStore(store, store === 'meta' || store === 'chunks' ? undefined : { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(name: Database, mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  const db = await connect(name);
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(DATABASES[name].stores, mode);
      const req = work(tx);
      // Sukces dopiero po zatwierdzeniu całej transakcji, a nie po samym zapytaniu
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

const clear = (name: Database) => run<void>(name, 'readwrite', tx => { for (const s of DATABASES[name].stores) tx.objectStore(s).clear(); });

export const getVault = () => run<Vault | undefined>('polka-notes', 'readonly', tx => tx.objectStore('meta').get('vault'));
export const putVault = (vault: Vault) => run<void>('polka-notes', 'readwrite', tx => { tx.objectStore('meta').put(vault, 'vault'); });
export const getItems = (kind: Kind) => run<StoredItem[]>(home(kind), 'readonly', tx => tx.objectStore(kind).getAll());
export const putItems = (kind: Kind, items: StoredItem[]) => run<void>(home(kind), 'readwrite', tx => { for (const item of items) tx.objectStore(kind).put(item); });
export const putItem = (kind: Kind, item: StoredItem) => putItems(kind, [item]);
export const deleteItems = (kind: Kind, ids: string[]) => run<void>(home(kind), 'readwrite', tx => {
  for (const id of ids) {
    tx.objectStore(kind).delete(id);
    if (kind === 'drive') tx.objectStore('chunks').delete(chunksOf(id));
  }
});
// Bez klucza z bazy notatek pliki i tak są nie do otwarcia, więc znikają razem z nim
export const wipe = async () => { await clear('polka-drive'); await clear('polka-notes'); };

// Treść plików: klucz [id pliku, numer kawałka]
const chunksOf = (id: string) => IDBKeyRange.bound([id], [id, []]);
export const putChunk = (id: string, index: number, data: ArrayBuffer) => run<void>('polka-drive', 'readwrite', tx => { tx.objectStore('chunks').put(data, [id, index]); });
export const getChunk = (id: string, index: number) => run<ArrayBuffer | undefined>('polka-drive', 'readonly', tx => tx.objectStore('chunks').get([id, index]));
export const deleteChunks = (id: string) => run<void>('polka-drive', 'readwrite', tx => { tx.objectStore('chunks').delete(chunksOf(id)); });
export const listChunks = () => run<IDBValidKey[]>('polka-drive', 'readonly', tx => tx.objectStore('chunks').getAllKeys()) as Promise<[string, number][]>;

// Opis pliku zapisuje się po treści, więc zamknięcie strony w trakcie zostawia kawałki bez opisu. Dodawanie trzyma
// wspólną blokadę, dzięki czemu sprzątanie nie skasuje pliku, który właśnie zapisuje druga karta.
const LOCK = 'polka-drive-write';
export const whileWriting = <T,>(work: () => Promise<T>): Promise<T> => navigator.locks.request(LOCK, { mode: 'shared' }, work) as Promise<T>;
export const removeOrphans = () => navigator.locks.request(LOCK, { ifAvailable: true }, async lock => {
  if (!lock) return;
  const known = new Set((await getItems('drive')).map(e => e.id));
  for (const id of new Set((await listChunks()).map(([id]) => id))) if (!known.has(id)) await deleteChunks(id);
});

export async function makeBackup(vault: Vault): Promise<Backup> {
  return { app: 'polka-notes', v: 1, vault, notes: await getItems('notes'), events: await getItems('events') };
}
export const restore = (backup: Backup) => run<void>('polka-notes', 'readwrite', tx => {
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

export function download(name: string, content: string | Blob, type?: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
