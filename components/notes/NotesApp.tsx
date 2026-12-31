'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteNote, getNotes, getVault, putNote, wipe } from '@/lib/notes-store';
import { openJson, sealJson, type Vault } from '@/lib/vault';
import NotesGate from './NotesGate';
import NotesSettings from './NotesSettings';

interface Note { id: string; title: string; body: string; updatedAt: number; pinned: boolean; trashed: boolean }

const LOCK_AFTER = 5 * 60_000;

export default function NotesApp() {
  const [vault, setVault] = useState<Vault | null | undefined>(undefined); // undefined = jeszcze nie wczytany
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'notes' | 'trash' | 'settings'>('notes');
  const [error, setError] = useState('');
  const [damaged, setDamaged] = useState(0);

  // Zapisy idą po kolei, żeby starsza wersja nie nadpisała nowszej
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef<{ note: Note; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('light-theme', localStorage.getItem('theme') === 'light');
    getVault().then(v => setVault(v ?? null), () => setError('Ta przeglądarka nie pozwala zapisywać danych. Wyłącz tryb prywatny.'));
    // Strona ma działać bez internetu już po pierwszej wizycie
    navigator.serviceWorker?.ready.then(sw => sw.active?.postMessage({
      type: 'cache-notes',
      urls: performance.getEntriesByType('resource').map(r => r.name).filter(u => new URL(u).pathname.startsWith('/_next/static/')),
    }));
  }, []);

  const store = useCallback((note: Note) => {
    if (!key) return;
    queue.current = queue.current
      .then(async () => putNote({ id: note.id, ...(await sealJson(key, note.id, note)) }))
      .then(() => setError(''), () => setError('Nie udało się zapisać notatki. Skopiuj jej treść, zanim zamkniesz stronę.'));
  }, [key]);

  const flush = useCallback(() => {
    if (!pending.current) return;
    clearTimeout(pending.current.timer);
    store(pending.current.note);
    pending.current = null;
  }, [store]);

  const lock = useCallback(async () => {
    flush();
    await queue.current;
    setKey(null); setNotes([]); setOpenId(null); setQuery(''); setView('notes');
  }, [flush]);

  useEffect(() => {
    if (!key) return;
    let last = Date.now();
    const active = () => { last = Date.now(); };
    // Uśpiony telefon wstrzymuje zegar, więc po powrocie liczy się czas, a nie liczba tyknięć
    const check = () => { if (Date.now() - last > LOCK_AFTER) lock(); };
    const visibility = () => { if (document.hidden) flush(); else check(); };
    const timer = setInterval(check, 10_000);
    window.addEventListener('pointerdown', active);
    window.addEventListener('keydown', active);
    window.addEventListener('input', active);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
      window.removeEventListener('input', active);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [key, lock, flush]);

  const enter = async (newVault: Vault, newKey: CryptoKey) => {
    const read = await Promise.allSettled((await getNotes()).map(n => openJson<Note>(newKey, n.id, n)));
    setNotes(read.flatMap(r => r.status === 'fulfilled' ? [r.value] : []));
    setDamaged(read.filter(r => r.status === 'rejected').length);
    setVault(newVault); setKey(newKey);
    navigator.storage?.persist?.().catch(() => {}); // prosi przeglądarkę, żeby nie kasowała danych przy braku miejsca
  };

  if (error && vault === undefined) return <main className="notes" lang="pl"><p className="auth-error">{error}</p></main>;
  if (vault === undefined) return <main className="notes" lang="pl" />;
  if (!key) return <NotesGate vault={vault} onOpen={enter} />;

  const change = (note: Note, patch: Partial<Note>, now = false) => {
    const next = { ...note, ...patch, updatedAt: 'pinned' in patch || 'trashed' in patch ? note.updatedAt : Date.now() };
    setNotes(all => all.map(n => n.id === note.id ? next : n));
    if (pending.current && pending.current.note.id !== note.id) flush();
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { note: next, timer: setTimeout(flush, 500) };
    if (now) flush();
  };

  const remove = (id: string) => {
    if (pending.current?.note.id === id) { clearTimeout(pending.current.timer); pending.current = null; }
    setNotes(all => all.filter(n => n.id !== id));
    queue.current = queue.current.then(async () => { await deleteNote(id); }).catch(() => setError('Nie udało się usunąć notatki.'));
  };

  const create = () => {
    const note: Note = { id: crypto.randomUUID(), title: '', body: '', updatedAt: Date.now(), pinned: false, trashed: false };
    setNotes(all => [note, ...all]);
    setOpenId(note.id);
  };

  const close = () => {
    flush();
    if (current && !current.title.trim() && !current.body.trim()) remove(current.id);
    setOpenId(null);
  };

  const current = notes.find(n => n.id === openId);
  const errorBox = error && <p className="auth-error" role="alert">{error}</p>;

  if (current) return (
    <main className="notes notes-editor" lang="pl">
      <div className="notes-bar">
        <button className="notes-btn" onClick={close}>← Notatki</button>
        <span className="notes-bar-end">
          <button className="notes-btn" aria-pressed={current.pinned} onClick={() => change(current, { pinned: !current.pinned }, true)}>{current.pinned ? 'Odepnij' : 'Przypnij'}</button>
          <button className="notes-btn" onClick={() => { change(current, { trashed: true }, true); setOpenId(null); }}>Do kosza</button>
        </span>
      </div>
      {errorBox}
      <input className="notes-title" aria-label="Tytuł" placeholder="Tytuł" value={current.title} onChange={e => change(current, { title: e.target.value })} />
      <textarea className="notes-body" aria-label="Treść" placeholder="Zacznij pisać…" autoFocus={!current.title} value={current.body} onChange={e => change(current, { body: e.target.value })} />
    </main>
  );

  if (view === 'settings') return (
    <NotesSettings vault={vault!} onVault={setVault} onBack={() => setView('notes')} beforeBackup={async () => { flush(); await queue.current; }}
      onWipe={async () => { await queue.current; await wipe(); setKey(null); setNotes([]); setView('notes'); setVault(null); }} />
  );

  const words = query.toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
  const listed = notes
    .filter(n => n.trashed === (view === 'trash') && words.every(w => `${n.title}\n${n.body}`.toLocaleLowerCase('pl').includes(w)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const trashCount = notes.filter(n => n.trashed).length;

  return (
    <main className="notes" lang="pl">
      <div className="notes-bar">
        {view === 'trash'
          ? <button className="notes-btn" onClick={() => setView('notes')}>← Notatki</button>
          : <h1 className="notes-logo">Polka<span>.Notes</span></h1>}
        <span className="notes-bar-end">
          <button className="notes-btn" onClick={() => setView('settings')}>Ustawienia</button>
          <button className="notes-btn" onClick={lock}>Zablokuj</button>
        </span>
      </div>
      {errorBox}
      {damaged > 0 && <p className="auth-error">Notatki, których nie da się odczytać: {damaged}. Pozostałe są w porządku. Jeśli masz starszą kopię, może je zawierać.</p>}
      <input className="feedback-input" type="search" aria-label="Szukaj w notatkach" placeholder={view === 'trash' ? 'Szukaj w koszu' : 'Szukaj w notatkach'} value={query} onChange={e => setQuery(e.target.value)} />

      {listed.length === 0 && (
        <p className="notes-empty">{words.length ? 'Nic nie pasuje do wyszukiwania.' : view === 'trash' ? 'Kosz jest pusty.' : 'Nie masz jeszcze notatek.'}</p>
      )}
      <ul className="notes-list">
        {listed.map(n => (
          <li key={n.id} className="notes-card">
            <button className="notes-open" disabled={view === 'trash'} onClick={() => setOpenId(n.id)}>
              <strong>{n.pinned && <span className="notes-pin" title="Przypięta" />}{n.title.trim() || 'Bez tytułu'}</strong>
              <span className="notes-preview">{n.body.slice(0, 160)}</span>
              <time>{new Date(n.updatedAt).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' })}</time>
            </button>
            {view === 'trash' && (
              <span className="notes-card-actions">
                <button className="notes-btn" onClick={() => change(n, { trashed: false }, true)}>Przywróć</button>
                <button className="notes-btn" onClick={() => remove(n.id)}>Usuń na stałe</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {view === 'notes' && trashCount > 0 && <button className="auth-link" onClick={() => { setQuery(''); setView('trash'); }}>Kosz ({trashCount})</button>}
      {view === 'notes' && <button className="notes-new" onClick={create}>Nowa notatka</button>}
    </main>
  );
}
