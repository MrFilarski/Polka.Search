import test from 'node:test';
import assert from 'node:assert/strict';
import { ancestors, backupChunks, childrenOf, formatSize, freeName, inTrash, isDriveBackup, newFileKey, openChunk, packBackup, previewOf, readBackup, restored, safeType, sealChunk, sorted, targetsFor, withDescendants, type Entry } from './drive.ts';
import { createVault, openJson, sealJson } from './vault.ts';

const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const entry = (id: string, parent: string | null = null, more: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'folder', name: id, parent, trashed: false, createdAt: 0, updatedAt: 0, type: '', size: 0, chunks: 0, key: '', ...more });
const ids = (list: { id: string }[]) => list.map(e => e.id).sort().join();

test('kawałki pliku', async () => {
  const key = newFileKey();
  const sealed = await sealChunk(key, 'a', 0, bytes('tajna treść'));
  assert(!Buffer.from(sealed).includes('tajna'));
  assert.equal(Buffer.from(await openChunk(key, 'a', 0, sealed)).toString(), 'tajna treść');
  await assert.rejects(openChunk(key, 'a', 1, sealed), 'kawałków nie da się przestawić');
  await assert.rejects(openChunk(key, 'b', 0, sealed), 'ani przenieść do innego pliku');
  await assert.rejects(openChunk(newFileKey(), 'a', 0, sealed));
  new Uint8Array(sealed)[20] ^= 1;
  await assert.rejects(openChunk(key, 'a', 0, sealed), 'zmieniony bajt wychodzi na jaw');
});

test('opis pliku nie zdradza nazwy ani klucza i nie udaje notatki', async () => {
  const { key } = await createVault('dobre hasło ż');
  const file = entry('a', null, { name: 'umowa.pdf', key: newFileKey() });
  const sealed = await sealJson(key, 'drive', 'a', file);
  assert(!JSON.stringify(sealed).includes('umowa') && !JSON.stringify(sealed).includes(file.key));
  assert.deepEqual(await openJson(key, 'drive', 'a', sealed), file);
  await assert.rejects(openJson(key, 'notes', 'a', sealed));
});

test('drzewo folderów', () => {
  const all = [entry('a'), entry('b', 'a'), entry('c', 'b'), entry('d'), entry('e', 'brak')];
  assert.equal(ancestors(all, all[2]).map(e => e.id).join(), 'b,a');
  assert.equal(ids(childrenOf(all, null)), 'a,d,e', 'wpis z nieistniejącego folderu widać na górze');
  assert.equal(ids(childrenOf(all, 'a')), 'b');
  assert.equal(ids(withDescendants(all, ['a']).map(id => ({ id }))), 'a,b,c');
  assert.equal(ids(targetsFor(all, all[1])), 'a,d,e', 'folderu nie da się przenieść do jego wnętrza');
  assert.equal(targetsFor(all, all[3]).find(t => t.id === 'c')!.path, 'a / b / c');

  const loop = [entry('x', 'y'), entry('y', 'x')];
  assert.equal(ancestors(loop, loop[0]).length, 1);
  assert.equal(withDescendants(loop, ['x']).length, 2);

  const trash = [entry('a', null, { trashed: true }), entry('b', 'a', { trashed: true }), entry('c', 'a')];
  assert(inTrash(trash, trash[2]));
  assert.equal(restored(trash, trash[1]).parent, null, 'przywrócony wpis nie wraca do folderu w koszu');
  assert.equal(restored(all, all[1]).parent, 'a');
});

test('nazwy, kolejność i podgląd', () => {
  assert.equal(freeName('a.txt', ['b.txt']), 'a.txt');
  assert.equal(freeName('a.txt', ['A.txt', 'a (1).txt']), 'a (2).txt');
  assert.equal(freeName('.env', ['.env']), '.env (1)');
  const list = [entry('10', null, { kind: 'file', size: 1 }), entry('2', null, { kind: 'file', size: 5 }), entry('z')];
  assert.equal(sorted(list, 'name').map(e => e.id).join(), 'z,2,10');
  assert.equal(sorted(list, 'size').map(e => e.id).join(), 'z,2,10');
  assert.equal(formatSize(0), '0 B');
  assert.equal(formatSize(1_500_000), '1,5 MB');
  assert.equal(previewOf({ type: 'text/plain', size: 5_000_000 }), null);
  assert.equal(safeType('text/html'), 'application/octet-stream');
  assert.equal(safeType('image/svg+xml'), 'application/octet-stream');
  assert.equal(safeType('application/pdf'), 'application/pdf');
});

test('kopia zapasowa', async () => {
  const { vault, key } = await createVault('dobre hasło ż');
  const fileKey = newFileKey();
  const parts = [await sealChunk(fileKey, 'a', 0, bytes('raz')), await sealChunk(fileKey, 'a', 1, bytes('dwa!'))];
  const entries = [{ id: 'a', ...(await sealJson(key, 'drive', 'a', entry('a'))) }];
  const file = packBackup({ app: 'polka-drive', v: 1, vault, entries, chunks: parts.map((p, i) => ['a', i, p.byteLength]) }, parts.map(p => new Blob([p])));

  assert(await isDriveBackup(file));
  const read = await readBackup(file);
  assert.deepEqual(read.entries, entries);
  const texts = await Promise.all(backupChunks(read).map(async c => Buffer.from(await openChunk(fileKey, c.id, c.index, await c.data.arrayBuffer())).toString()));
  assert.deepEqual(texts, ['raz', 'dwa!']);

  await assert.rejects(readBackup(file.slice(0, file.size - 1)), 'ucięta kopia');
  await assert.rejects(readBackup(new Blob(['{"app":"polka-notes"}'])));
  await assert.rejects(readBackup(new Blob(['POLKADRV'])));
});
