'use client';
import { useEffect, useRef, useState } from 'react';
import { IconFile, IconFolder, IconGear, IconMore } from '../Icons';
import { ancestors, childrenOf, formatSize, freeName, inTrash, restored, sorted, withDescendants, type Entry, type Sort } from '@/lib/drive';
import { addFile } from '@/lib/drive-store';
import { removeOrphans } from '@/lib/private-store';
import DriveBackup from './DriveBackup';
import DriveEntry from './DriveEntry';
import { StoreNotices, useItems, useVault } from './VaultProvider';
import VaultSettings from './VaultSettings';

const TRASH = 'kosz', SETTINGS = 'ustawienia', DETAILS = 'szczegoly-';

// Miejsce na dysku jest w adresie po #, dzięki czemu „wstecz” w telefonie wychodzi z folderu, a nie z aplikacji.
// Są tam tylko losowe identyfikatory, a część po # nie trafia na serwer.
function usePlace() {
  const read = () => window.location.hash.slice(1);
  const [place, setPlace] = useState(read);
  useEffect(() => {
    const back = () => setPlace(read());
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  const go = (next: string | null) => {
    window.history.pushState(null, '', next ? `#${next}` : window.location.pathname);
    setPlace(next ?? '');
    window.scrollTo(0, 0);
  };
  return [place, go] as const;
}

export default function DriveApp() {
  const { lock, keepAwake } = useVault();
  const { items: all, damaged, error, save, addMany, remove } = useItems<Entry>('drive');
  const [place, go] = usePlace();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('name');
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<Entry[] | null>(null);
  const [upload, setUpload] = useState<{ name: string; done: number; total: number } | null>(null);
  const [problem, setProblem] = useState('');
  const [dragging, setDragging] = useState(false);
  const [free, setFree] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => { removeOrphans().catch(() => {}); return () => abort.current?.abort(); }, []);
  useEffect(() => {
    navigator.storage?.estimate?.().then(s => setFree(Math.max(0, (s.quota ?? 0) - (s.usage ?? 0)) || null), () => {});
  }, [all]);
  const uploading = !!upload;
  useEffect(() => {
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [uploading]);

  const notices = (
    <>
      <StoreNotices error={error} damaged={damaged} />
      {problem && <p className="auth-error" role="alert">{problem}</p>}
      {upload && (
        <div className="drive-upload">
          <span role="status">Szyfruję: {upload.name}</span>
          <progress max={upload.total || 1} value={upload.done} aria-label="Postęp dodawania" />
          <button className="notes-btn" onClick={() => abort.current?.abort()}>Przerwij</button>
        </div>
      )}
    </>
  );
  if (!all) return <main className="notes">{notices}</main>;

  const enter = (next: string | null) => { setQuery(''); setNewFolder(null); setConfirming(null); setProblem(''); go(next); };
  const change = (entry: Entry, patch: Partial<Entry>) => save({ ...entry, ...patch, updatedAt: Date.now() });

  if (place === SETTINGS) return <VaultSettings onBack={() => enter(null)}><DriveBackup existing={all} onAdd={addMany} /></VaultSettings>;

  const detail = place.startsWith(DETAILS) && all.find(e => e.id === place.slice(DETAILS.length));
  if (detail && !inTrash(all, detail)) return (
    <DriveEntry key={detail.id} entry={detail} all={all} notices={notices} onClose={() => enter(detail.parent)}
      onSave={(name, parent) => { change(detail, { name: freeName(name, childrenOf(all, parent).filter(e => e.id !== detail.id).map(e => e.name)), parent }); enter(parent); }}
      onTrash={() => { change(detail, { trashed: true }); enter(detail.parent); }} />
  );

  if (place === TRASH) {
    const trashed = all.filter(e => e.trashed).sort((a, b) => b.updatedAt - a.updatedAt);
    return (
      <main className="notes">
        <div className="notes-bar">
          <button className="notes-btn" onClick={() => enter(null)}>← Dysk</button>
          {trashed.length > 0 && <button className="notes-btn" onClick={() => setConfirming(trashed)}>Opróżnij kosz</button>}
        </div>
        <h1>Kosz</h1>
        {notices}
        {confirming && (
          <div className="calendar-confirm" role="alert">
            <span className="drive-name">{confirming.length === 1 ? `Usunąć „${confirming[0].name}”${confirming[0].kind === 'folder' ? ' z całą zawartością' : ''}?` : `Usunąć wszystko z kosza (${confirming.length})?`} Tego nie da się cofnąć.</span>
            <span className="notes-bar-end">
              <button className="notes-btn" onClick={() => { remove(...withDescendants(all, confirming.map(e => e.id))); setConfirming(null); }}>Usuń na stałe</button>
              <button className="notes-btn" onClick={() => setConfirming(null)}>Anuluj</button>
            </span>
          </div>
        )}
        {trashed.length === 0 && <p className="notes-empty">Kosz jest pusty.</p>}
        <ul className="notes-list">
          {trashed.map(e => (
            <li key={e.id} className="notes-card">
              <div className="drive-row"><Label entry={e} /></div>
              <span className="notes-card-actions">
                <button className="notes-btn" onClick={() => save({ ...restored(all, e), updatedAt: Date.now() })}>Przywróć</button>
                <button className="notes-btn" onClick={() => { setConfirming([e]); window.scrollTo(0, 0); }}>Usuń na stałe</button>
              </span>
            </li>
          ))}
        </ul>
      </main>
    );
  }

  const folder = all.find(e => e.id === place && e.kind === 'folder' && !inTrash(all, e)) ?? null;
  const here = childrenOf(all, folder?.id ?? null);
  const path = folder ? ancestors(all, folder).reverse() : [];
  const words = query.toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
  const listed = sorted(words.length ? all.filter(e => !inTrash(all, e) && words.every(w => e.name.toLocaleLowerCase('pl').includes(w))) : here, sort);
  const trashCount = all.filter(e => e.trashed).length;
  const used = all.reduce((sum, e) => sum + e.size, 0);

  const add = async (files: File[]) => {
    if (!files.length || upload) return;
    setProblem('');
    const total = files.reduce((sum, f) => sum + f.size, 0);
    if (free !== null && total > free) { setProblem(`Za mało miejsca: wybrane pliki mają ${formatSize(total)}, a na tym urządzeniu jest około ${formatSize(free)}.`); return; }
    const { signal } = abort.current = new AbortController();
    const taken = here.map(e => e.name);
    const failed: string[] = [];
    let done = 0;
    for (const file of files) {
      const name = freeName(file.name, taken);
      setUpload({ name, done, total });
      try {
        await addFile(file, { name, parent: folder?.id ?? null }, entry => addMany([entry]), bytes => {
          done += bytes;
          keepAwake();
          setUpload({ name, done, total });
        }, signal);
        taken.push(name);
      } catch (e) {
        if (signal.aborted) break;
        if ((e as Error)?.name === 'QuotaExceededError') { setProblem(`Na urządzeniu zabrakło miejsca na „${name}”.`); break; }
        failed.push(name);
      }
    }
    if (failed.length) setProblem(`Nie udało się dodać: ${failed.join(', ')}. Folderów nie da się dodać w całości, wybierz same pliki.`);
    setUpload(null);
  };

  const createFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    save({ id: crypto.randomUUID(), kind: 'folder', name: freeName(newFolder!.trim(), here.map(x => x.name)), parent: folder?.id ?? null, trashed: false, createdAt: now, updatedAt: now, type: '', size: 0, chunks: 0, key: '' });
    setNewFolder(null);
  };

  return (
    <main className={`notes${dragging ? ' drive-drop' : ''}`}
      onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={e => { e.preventDefault(); setDragging(false); add([...e.dataTransfer.files]); }}>
      <div className="notes-bar">
        {folder ? <button className="notes-btn" onClick={() => enter(folder.parent)}>← {path.at(-1)?.name ?? 'Dysk'}</button> : <h1>Dysk</h1>}
        <span className="notes-bar-end">
          <button className="icon-btn" aria-label="Ustawienia" title="Ustawienia" onClick={() => enter(SETTINGS)}><IconGear /></button>
          <button className="notes-btn" onClick={lock}>Zablokuj</button>
        </span>
      </div>
      {folder && <h1 className="drive-name">{folder.name}</h1>}
      {path.length > 0 && <p className="drive-meta">Dysk / {path.map(f => f.name).join(' / ')}</p>}
      {notices}
      <input className="feedback-input" type="search" aria-label="Szukaj na całym dysku" placeholder="Szukaj na całym dysku" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="drive-tools">
        <button className="notes-btn" onClick={() => setNewFolder(newFolder === null ? '' : null)} aria-expanded={newFolder !== null}>Nowy folder</button>
        <select className="feedback-input feedback-select" aria-label="Kolejność" value={sort} onChange={e => setSort(e.target.value as Sort)}>
          <option value="name">Według nazwy</option>
          <option value="date">Od najnowszych</option>
          <option value="size">Od największych</option>
        </select>
      </div>
      {newFolder !== null && (
        <form className="drive-new-folder" onSubmit={createFolder}>
          <input className="feedback-input" aria-label="Nazwa folderu" placeholder="Nazwa folderu" autoFocus maxLength={200} value={newFolder} onChange={e => setNewFolder(e.target.value)} />
          <button type="submit" className="notes-btn" disabled={!newFolder.trim()}>Utwórz</button>
        </form>
      )}

      {listed.length === 0 && <p className="notes-empty">{words.length ? 'Nic nie pasuje do wyszukiwania.' : folder ? 'Ten folder jest pusty.' : 'Nie masz jeszcze plików. Dodane zdjęcia i dokumenty od razu się szyfrują.'}</p>}
      <ul className="notes-list">
        {listed.map(e => (
          <li key={e.id} className="notes-card drive-row">
            <button className="drive-open" onClick={() => enter(e.kind === 'folder' ? e.id : DETAILS + e.id)}><Label entry={e} /></button>
            {e.kind === 'folder' && <button className="icon-btn drive-more" aria-label={`Opcje folderu ${e.name}`} title="Opcje" onClick={() => enter(DETAILS + e.id)}><IconMore /></button>}
          </li>
        ))}
      </ul>
      {trashCount > 0 && <button className="auth-link" onClick={() => enter(TRASH)}>Kosz ({trashCount})</button>}
      {used > 0 && (
        <p className="drive-meta">
          Pliki zajmują {formatSize(used)}{free !== null && `, wolne około ${formatSize(free)}`}. Są tylko na tym urządzeniu.{' '}
          <button className="auth-link" onClick={() => enter(SETTINGS)}>Zrób kopię</button>
        </p>
      )}
      <input ref={picker} type="file" multiple hidden onChange={e => { add([...e.target.files!]); e.target.value = ''; }} />
      <button className="notes-new" disabled={uploading} onClick={() => picker.current!.click()}>Dodaj pliki</button>
    </main>
  );
}

function Label({ entry }: { entry: Entry }) {
  return (
    <>
      {entry.kind === 'folder' ? <IconFolder /> : <IconFile />}
      <span className="drive-label">
        <strong>{entry.name}</strong>
        <small>{entry.kind === 'folder' ? 'Folder' : `${formatSize(entry.size)} · ${new Date(entry.createdAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}`}</small>
      </span>
    </>
  );
}
