'use client';
import { useEffect, useState } from 'react';
import { formatSize, previewOf, targetsFor, type Entry } from '@/lib/drive';
import { readFile } from '@/lib/drive-store';
import { download } from '@/lib/private-store';
import { useVault } from './VaultProvider';

const AUTO_PREVIEW = 30_000_000; // większy plik odszyfrowuje się dopiero na prośbę
const UNREADABLE = 'Nie udało się odczytać pliku. Jeśli masz kopię dysku, może go zawierać.';

function Preview({ entry }: { entry: Entry }) {
  const { keepAwake } = useVault();
  const kind = previewOf(entry);
  const [wanted, setWanted] = useState(entry.size <= AUTO_PREVIEW);
  const [shown, setShown] = useState<{ url: string; text?: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!kind || !wanted) return;
    let current = true, url = '';
    readFile(entry).then(async blob => {
      const text = kind === 'text' ? await blob.text() : undefined;
      if (!current) return;
      // SVG w <img> nie uruchamia skryptów, a bez właściwego typu by się nie pokazał
      url = URL.createObjectURL(kind === 'image' ? new Blob([blob], { type: entry.type }) : blob);
      setShown({ url, text });
    }).catch(() => { if (current) setError(UNREADABLE); });
    return () => { current = false; if (url) URL.revokeObjectURL(url); };
    // Zmiana nazwy nie zmienia treści
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id, kind, wanted]);

  const unsupported = () => setError('Przeglądarka nie umie pokazać tego pliku. Pobierz go, żeby go otworzyć.');
  if (error) return <p className="auth-error" role="alert">{error}</p>;
  if (!kind) return <p className="drive-preview auth-hint">Tego typu pliku nie da się tu pokazać. Pobierz go, żeby go otworzyć.</p>;
  if (!wanted) return <div className="drive-preview"><button className="notes-btn" onClick={() => setWanted(true)}>Pokaż podgląd ({formatSize(entry.size)})</button></div>;
  if (!shown) return <p className="drive-preview auth-hint" role="status">Odszyfrowuję…</p>;
  return (
    <div className="drive-preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {kind === 'image' && <img src={shown.url} alt={entry.name} onError={unsupported} />}
      {kind === 'video' && <video src={shown.url} controls playsInline onTimeUpdate={keepAwake} onError={unsupported} />}
      {kind === 'audio' && <audio src={shown.url} controls onTimeUpdate={keepAwake} onError={unsupported} />}
      {kind === 'text' && <pre tabIndex={0}>{shown.text}</pre>}
    </div>
  );
}

export default function DriveEntry({ entry, all, notices, onSave, onTrash, onClose }: {
  entry: Entry; all: Entry[]; notices: React.ReactNode; onSave: (name: string, parent: string | null) => void; onTrash: () => void; onClose: () => void;
}) {
  const folders = targetsFor(all, entry);
  const [name, setName] = useState(entry.name);
  const [parent, setParent] = useState(folders.some(f => f.id === entry.parent) ? entry.parent! : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fetchFile = async () => {
    setBusy(true); setError('');
    try { download(entry.name, await readFile(entry)); } catch { setError(UNREADABLE); }
    setBusy(false);
  };

  return (
    <main className="notes">
      <div className="notes-bar">
        <button className="notes-btn" onClick={onClose}>← Dysk</button>
        <span className="notes-bar-end">
          {entry.kind === 'file' && <button className="notes-btn" disabled={busy} onClick={fetchFile}>{busy ? 'Odszyfrowuję…' : 'Pobierz'}</button>}
          <button className="notes-btn" onClick={onTrash}>Do kosza</button>
        </span>
      </div>
      {notices}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <h1 className="drive-name">{entry.name}</h1>
      <p className="drive-meta">{entry.kind === 'file' && `${formatSize(entry.size)} · `}{new Date(entry.createdAt).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })}</p>
      {entry.kind === 'file' && <Preview entry={entry} />}
      <form className="notes-section" onSubmit={e => { e.preventDefault(); if (name.trim()) onSave(name.trim(), parent || null); }}>
        <label className="feedback-label" htmlFor="drive-name">Nazwa</label>
        <input id="drive-name" className="feedback-input" required maxLength={200} value={name} onChange={e => setName(e.target.value)} />
        <label className="feedback-label" htmlFor="drive-parent">Folder</label>
        <select id="drive-parent" className="feedback-input feedback-select" value={parent} onChange={e => setParent(e.target.value)}>
          <option value="">Dysk</option>
          {folders.map(f => <option key={f.id} value={f.id}>{f.path}</option>)}
        </select>
        <button type="submit" className="feedback-submit" disabled={!name.trim() || (name.trim() === entry.name && (parent || null) === entry.parent)}>Zapisz zmiany</button>
      </form>
    </main>
  );
}
