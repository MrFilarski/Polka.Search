import { backupChunks, CHUNK, newFileKey, openChunk, packBackup, safeType, sealChunk, type DriveBackup, type Entry } from './drive';
import { deleteChunks, getChunk, getItems, listChunks, putChunk, whileWriting } from './private-store';
import type { Vault } from './vault';

// Szyfruje i zapisuje plik kawałek po kawałku, więc film nie musi zmieścić się w pamięci.
// `commit` zapisuje opis dopiero na końcu: plik pojawia się na dysku cały albo wcale.
export async function addFile(file: File, place: Pick<Entry, 'name' | 'parent'>, commit: (entry: Entry) => Promise<void>, onProgress: (bytes: number) => void, signal: AbortSignal) {
  const now = Date.now();
  const entry: Entry = {
    ...place, id: crypto.randomUUID(), kind: 'file', trashed: false, createdAt: now, updatedAt: now,
    type: file.type, size: file.size, chunks: Math.ceil(file.size / CHUNK), key: newFileKey(),
  };
  await whileWriting(async () => {
    try {
      for (let i = 0; i < entry.chunks; i++) {
        signal.throwIfAborted();
        const plain = await file.slice(i * CHUNK, (i + 1) * CHUNK).arrayBuffer();
        await putChunk(entry.id, i, await sealChunk(entry.key, entry.id, i, plain));
        onProgress(plain.byteLength);
      }
      signal.throwIfAborted();
      await commit(entry);
    } catch (e) {
      await deleteChunks(entry.id).catch(() => {});
      throw e;
    }
  });
}

export async function readFile(entry: Entry): Promise<Blob> {
  const parts: Blob[] = [];
  for (let i = 0; i < entry.chunks; i++) {
    const sealed = await getChunk(entry.id, i);
    if (!sealed) throw new Error('MISSING_CHUNK');
    parts.push(new Blob([await openChunk(entry.key, entry.id, i, sealed)]));
  }
  return new Blob(parts, { type: safeType(entry.type) });
}

export async function makeDriveBackup(vault: Vault): Promise<Blob> {
  const entries = await getItems('drive');
  const known = new Set(entries.map(e => e.id));
  const chunks: [string, number, number][] = [];
  const parts: Blob[] = [];
  for (const [id, index] of await listChunks()) {
    if (!known.has(id)) continue;
    const data = await getChunk(id, index);
    if (!data) throw new Error('MISSING_CHUNK');
    chunks.push([id, index, data.byteLength]);
    parts.push(new Blob([data]));
  }
  return packBackup({ app: 'polka-drive', v: 1, vault, entries, chunks }, parts);
}

// Kawałki wracają bez odszyfrowywania; pliki spoza `ids` są pomijane
export async function restoreDrive(backup: DriveBackup, ids: Set<string>, commit: () => Promise<void>) {
  await whileWriting(async () => {
    for (const c of backupChunks(backup)) if (ids.has(c.id)) await putChunk(c.id, c.index, await c.data.arrayBuffer());
    await commit();
  });
}
