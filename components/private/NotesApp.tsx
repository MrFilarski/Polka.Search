'use client';
import { useState } from 'react';
import AppMenu from '../AppMenu';
import { IconGear } from '../Icons';
import { StoreNotices, useItems, useVault } from './VaultProvider';
import VaultSettings from './VaultSettings';

interface Note { id: string; title: string; body: string; updatedAt: number; pinned: boolean; trashed: boolean }

export default function NotesApp() {
  const { lock } = useVault();
  const { items: notes, damaged, error, save, remove, flush } = useItems<Note>('notes');
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'notes' | 'trash' | 'settings'>('notes');

  const notices = <StoreNotices error={error} damaged={damaged} />;
  if (!notes) return <main className="notes">{notices}</main>;

  const edit = (note: Note, patch: Partial<Note>) => save({ ...note, ...patch, updatedAt: Date.now() }, 500);

  const create = () => {
    const note: Note = { id: crypto.randomUUID(), title: '', body: '', updatedAt: Date.now(), pinned: false, trashed: false };
    save(note, 500);
    setOpenId(note.id);
  };

  const close = () => {
    if (current && !current.title.trim() && !current.body.trim()) remove(current.id); else flush();
    setOpenId(null);
  };

  const current = notes.find(n => n.id === openId);

  if (current) return (
    <main className="notes notes-editor">
      <div className="notes-bar">
        <button className="notes-btn" onClick={close}>← Notatki</button>
        <span className="notes-bar-end">
          <button className="notes-btn" aria-pressed={current.pinned} onClick={() => save({ ...current, pinned: !current.pinned })}>{current.pinned ? 'Odepnij' : 'Przypnij'}</button>
          <button className="notes-btn" onClick={() => { save({ ...current, trashed: true }); setOpenId(null); }}>Do kosza</button>
        </span>
      </div>
      {notices}
      <input className="notes-title" aria-label="Tytuł" placeholder="Tytuł" value={current.title} onChange={e => edit(current, { title: e.target.value })} />
      <textarea className="notes-body" aria-label="Treść" placeholder="Zacznij pisać…" autoFocus={!current.title} value={current.body} onChange={e => edit(current, { body: e.target.value })} />
    </main>
  );

  if (view === 'settings') return <VaultSettings onBack={() => setView('notes')} />;

  const words = query.toLocaleLowerCase('pl').split(/\s+/).filter(Boolean);
  const listed = notes
    .filter(n => n.trashed === (view === 'trash') && words.every(w => `${n.title}\n${n.body}`.toLocaleLowerCase('pl').includes(w)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  const trashCount = notes.filter(n => n.trashed).length;

  return (
    <main className="notes">
      <div className="notes-bar">
        {view === 'trash'
          ? <button className="notes-btn" onClick={() => setView('notes')}>← Notatki</button>
          : <h1 className="notes-logo">Polka<span>.Notes</span></h1>}
        <span className="notes-bar-end">
          <button className="icon-btn" aria-label="Ustawienia" title="Ustawienia" onClick={() => setView('settings')}><IconGear /></button>
          <button className="notes-btn" onClick={lock}>Zablokuj</button>
          <AppMenu />
        </span>
      </div>
      {notices}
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
                <button className="notes-btn" onClick={() => save({ ...n, trashed: false })}>Przywróć</button>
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
