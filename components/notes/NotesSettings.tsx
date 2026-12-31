'use client';
import { useState } from 'react';
import { download, getNotes, putVault, type Backup } from '@/lib/notes-store';
import { changePassword, type Vault } from '@/lib/vault';
import { MIN_PASSWORD } from './NotesGate';

interface Props {
  vault: Vault;
  onVault: (vault: Vault) => void;
  onBack: () => void;
  beforeBackup: () => Promise<void>;
  onWipe: () => Promise<void>;
}

export default function NotesSettings({ vault, onVault, onBack, beforeBackup, onWipe }: Props) {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const backup = async () => {
    try {
      await beforeBackup();
      const file: Backup = { app: 'polka-notes', v: 1, vault, notes: await getNotes() };
      download(`polka-notes-${new Date().toLocaleDateString('sv')}.json`, JSON.stringify(file), 'application/json');
    } catch { setError('Nie udało się przygotować kopii.'); }
  };

  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const changed = await changePassword(vault, 'password', old, next);
      await putVault(changed);
      onVault(changed); setOld(''); setNext(''); setMessage('Hasło zmienione. Kod odzyskiwania pozostaje ten sam.');
    } catch { setError('Obecne hasło jest nieprawidłowe.'); }
    finally { setBusy(false); }
  };

  return (
    <main className="notes" lang="pl">
      <div className="notes-bar"><button className="notes-btn" onClick={onBack}>← Notatki</button></div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="auth-hint" role="status">{message}</p>}

      <section className="notes-section">
        <h2 className="auth-title">Kopia zapasowa</h2>
        <p className="auth-hint">Notatki są tylko na tym urządzeniu. Wyczyszczenie danych przeglądarki albo zgubiony telefon je kasuje. Plik kopii jest zaszyfrowany i otwiera go Twoje obecne hasło lub kod odzyskiwania.</p>
        <button className="feedback-submit" onClick={backup}>Pobierz kopię</button>
      </section>

      <section className="notes-section">
        <h2 className="auth-title">Zmiana hasła</h2>
        <form onSubmit={change}>
          <label className="feedback-label" htmlFor="notes-old">Obecne hasło</label>
          <input id="notes-old" className="feedback-input" type="password" required autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} />
          <label className="feedback-label" htmlFor="notes-next">Nowe hasło, co najmniej {MIN_PASSWORD} znaków</label>
          <input id="notes-next" className="feedback-input" type="password" required minLength={MIN_PASSWORD} autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} />
          <button type="submit" className="feedback-submit" disabled={busy}>{busy ? 'Chwila…' : 'Zmień hasło'}</button>
        </form>
      </section>

      <section className="notes-section">
        <h2 className="auth-title">Co jest chronione</h2>
        <p className="auth-hint">Treść i tytuły notatek są zaszyfrowane. Ktoś z dostępem do urządzenia widzi tylko, ile ich jest i jak są długie. Szyfrowanie nie pomoże, gdy telefon jest zainfekowany albo ktoś podmieni kod tej strony. Nikt niezależny jeszcze tego nie sprawdził.</p>
      </section>

      <section className="notes-section">
        <h2 className="auth-title">Usuń wszystko</h2>
        {confirming ? (
          <>
            <p className="auth-hint">Wszystkie notatki znikną z tego urządzenia na stałe. Zostaną tylko w pobranych kopiach.</p>
            <button className="notes-btn" onClick={() => onWipe().catch(() => setError('Nie udało się usunąć notatek.'))}>Usuń na stałe</button>{' '}
            <button className="notes-btn" onClick={() => setConfirming(false)}>Anuluj</button>
          </>
        ) : <button className="notes-btn" onClick={() => setConfirming(true)}>Usuń wszystkie notatki</button>}
      </section>
    </main>
  );
}
