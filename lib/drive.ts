import { fromBase64, toBase64, type Vault } from './vault.ts';

// Polka.Drive. Opis pliku (nazwa, folder, rozmiar, klucz) jest zaszyfrowanym wpisem jak notatka, a treść leży osobno
// w zaszyfrowanych kawałkach. Każdy plik ma własny klucz, więc da się go kiedyś wysłać lub udostępnić bez ruszania reszty.
export interface Entry {
  id: string;
  kind: 'folder' | 'file';
  name: string;
  parent: string | null;
  trashed: boolean;
  createdAt: number;
  updatedAt: number;
  type: string;   // MIME; pusty dla folderu
  size: number;
  chunks: number;
  key: string;    // klucz treści w base64; pusty dla folderu
}

export const CHUNK = 4 * 1024 * 1024;
const IV = 12;

const context = (id: string, index: number) => new TextEncoder().encode(`polka-drive:chunk:${id}:${index}`);
const importKey = (raw: string) => crypto.subtle.importKey('raw', fromBase64(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);

export const newFileKey = () => toBase64(crypto.getRandomValues(new Uint8Array(32)));

// Kawałek to 12 bajtów IV i szyfrogram, bez base64, żeby nie zajmował o jedną trzecią więcej miejsca
export async function sealChunk(rawKey: string, id: string, index: number, plain: ArrayBuffer): Promise<ArrayBuffer> {
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: context(id, index) }, await importKey(rawKey), plain);
  const out = new Uint8Array(IV + data.byteLength);
  out.set(iv);
  out.set(new Uint8Array(data), IV);
  return out.buffer;
}
export async function openChunk(rawKey: string, id: string, index: number, sealed: ArrayBuffer): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(sealed, 0, IV), additionalData: context(id, index) },
    await importKey(rawKey), new Uint8Array(sealed, IV));
}

// ── Drzewo folderów ──

// Foldery od najbliższego do głównego. Brakujący rodzic i pętla kończą ścieżkę, więc wpis nigdy nie znika z widoku.
export function ancestors(all: Entry[], entry: Entry): Entry[] {
  const byId = new Map(all.map(e => [e.id, e]));
  const path: Entry[] = [];
  const seen = new Set([entry.id]);
  let next = entry.parent;
  while (next && !seen.has(next)) {
    const folder = byId.get(next);
    if (!folder) break;
    seen.add(next);
    path.push(folder);
    next = folder.parent;
  }
  return path;
}

// Usunięcie folderu ukrywa też jego zawartość, choć sama zawartość nie jest oznaczona
export const inTrash = (all: Entry[], entry: Entry) => entry.trashed || ancestors(all, entry).some(f => f.trashed);

export function childrenOf(all: Entry[], folder: string | null): Entry[] {
  const ids = new Set(all.map(e => e.id));
  return all.filter(e => !e.trashed && (folder ? e.parent === folder : !e.parent || !ids.has(e.parent)));
}

export function withDescendants(all: Entry[], ids: string[]): string[] {
  const found = new Set(ids);
  for (let grown = true; grown;) {
    grown = false;
    for (const e of all) if (e.parent && found.has(e.parent) && !found.has(e.id)) { found.add(e.id); grown = true; }
  }
  return [...found];
}

// Foldery, do których można przenieść wpis: bez niego samego i bez jego wnętrza
export function targetsFor(all: Entry[], entry: Entry): { id: string; path: string }[] {
  const own = new Set(withDescendants(all, [entry.id]));
  return all.filter(f => f.kind === 'folder' && !own.has(f.id) && !inTrash(all, f))
    .map(f => ({ id: f.id, path: [f, ...ancestors(all, f)].reverse().map(x => x.name).join(' / ') }))
    .sort((a, b) => a.path.localeCompare(b.path, 'pl', { numeric: true }));
}

// Przywrócenie do folderu, który sam jest w koszu, niczego by nie pokazało
export const restored = (all: Entry[], entry: Entry): Entry =>
  ({ ...entry, trashed: false, parent: ancestors(all, entry).some(f => f.trashed) ? null : entry.parent });

export function freeName(name: string, taken: string[]): string {
  const used = new Set(taken.map(n => n.toLocaleLowerCase('pl')));
  if (!used.has(name.toLocaleLowerCase('pl'))) return name;
  const dot = name.lastIndexOf('.');
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  let n = 1;
  while (used.has(`${base} (${n})${ext}`.toLocaleLowerCase('pl'))) n++;
  return `${base} (${n})${ext}`;
}

export type Sort = 'name' | 'date' | 'size';
export const sorted = (entries: Entry[], by: Sort) => [...entries].sort((a, b) =>
  Number(b.kind === 'folder') - Number(a.kind === 'folder')
  || (by === 'date' ? b.createdAt - a.createdAt : by === 'size' ? b.size - a.size : 0)
  || a.name.localeCompare(b.name, 'pl', { numeric: true }));

export function formatSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let n = bytes, i = 0;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return `${n.toLocaleString('pl-PL', { maximumFractionDigits: i && n < 100 ? 1 : 0 })} ${units[i]}`;
}

export type Preview = 'image' | 'video' | 'audio' | 'text' | null;
export function previewOf({ type, size }: Pick<Entry, 'type' | 'size'>): Preview {
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  if ((type.startsWith('text/') || type === 'application/json') && size <= 1_000_000) return 'text';
  return null;
}
// Plik, który przeglądarka mogłaby uruchomić jako stronę Polki, zapisuje się jako zwykłe dane
export const safeType = (type: string) => /html|xml|svg|script/i.test(type) ? 'application/octet-stream' : type;

// ── Kopia zapasowa ──
// Jeden plik: znacznik, długość nagłówka, nagłówek JSON i kawałki jeden za drugim. Nie JSON jak w notatkach,
// bo gigabajty filmów w jednym napisie nie zmieszczą się w pamięci.

interface SealedEntry { id: string; iv: string; data: string }
export interface DriveBackupHeader { app: 'polka-drive'; v: 1; vault: Vault; entries: SealedEntry[]; chunks: [id: string, index: number, size: number][] }
export interface DriveBackup extends DriveBackupHeader { file: Blob; start: number }
const MAGIC = 'POLKADRV';

export function packBackup(header: DriveBackupHeader, chunks: Blob[]): Blob {
  const json = new TextEncoder().encode(JSON.stringify(header));
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, json.length);
  return new Blob([MAGIC, length.buffer, json, ...chunks], { type: 'application/octet-stream' });
}

export const isDriveBackup = async (file: Blob) => (await file.slice(0, MAGIC.length).text()) === MAGIC;

export async function readBackup(file: Blob): Promise<DriveBackup> {
  const from = MAGIC.length + 4;
  if (!(await isDriveBackup(file)) || file.size < from) throw new Error('BAD_BACKUP');
  const start = from + new DataView(await file.slice(MAGIC.length, from).arrayBuffer()).getUint32(0);
  const h = JSON.parse(await file.slice(from, start).text());
  const slot = (s: unknown) => { const k = s as Vault['password']; return [k?.iv, k?.data, k?.salt].every(x => typeof x === 'string') && k.iterations >= 1 && k.iterations <= 1_000_000; };
  if (h?.app !== 'polka-drive' || h.v !== 1 || !slot(h.vault?.password) || !slot(h.vault?.recovery)
    || !Array.isArray(h.entries) || !h.entries.every((e: SealedEntry) => [e?.id, e?.iv, e?.data].every(x => typeof x === 'string'))
    || !Array.isArray(h.chunks) || !h.chunks.every((c: unknown[]) => typeof c?.[0] === 'string' && Number.isInteger(c[1]) && (c[1] as number) >= 0 && Number.isInteger(c[2]) && (c[2] as number) > IV)
    // Ucięte pobieranie: lepiej odmówić, niż przywrócić połowę plików
    || start + h.chunks.reduce((sum: number, c: number[]) => sum + c[2], 0) !== file.size) throw new Error('BAD_BACKUP');
  return { ...h, file, start };
}

// Położenie każdego kawałka w pliku kopii
export function backupChunks(backup: DriveBackup) {
  let at = backup.start;
  return backup.chunks.map(([id, index, size]) => ({ id, index, data: backup.file.slice(at, at += size) }));
}
