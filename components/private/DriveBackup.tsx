'use client';
import { useState } from 'react';
import { readBackup, type DriveBackup as Backup, type Entry } from '@/lib/drive';
import { makeDriveBackup, restoreDrive } from '@/lib/drive-store';
import { download } from '@/lib/private-store';
import { openJson, unlock } from '@/lib/vault';
import { useVault } from './VaultProvider';

export default function DriveBackup({ existing, onAdd }: { existing: Entry[]; onAdd: (entries: Entry[]) => Promise<void> }) {
  const { vault, cryptoKey, flushAll, keepAwake } = useVault();
  const [busy, setBusy] = useState<'save' | 'load' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [locked, setLocked] = useState<Backup | null>(null); // kopia z innego urządzenia czeka na swoje hasło
  const [secret, setSecret] = useState('');

  const work = async (kind: 'save' | 'load', job: () => Promise<void>, failure: string) => {
    setBusy(kind); setError(''); setMessage('');
    const awake = setInterval(keepAwake, 10_000);
    try { await job(); }
    catch (e) { setError((e as Error)?.name === 'QuotaExceededError' ? 'Na urządzeniu brakuje miejsca.' : failure); }
    finally { clearInterval(awake); setBusy(null); }
  };

  const save = () => work('save', async () => {
    await flushAll();
    download(`polka-dysk-${new Date().toLocaleDateString('sv')}.polka`, await makeDriveBackup(vault));
  }, 'Nie udało się przygotować kopii.');

  const add = async (backup: Backup, key: CryptoKey) => {
    const read = await Promise.allSettled(backup.entries.map(e => openJson<Entry>(key, 'drive', e.id, e)));
    const entries = read.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (backup.entries.length && !entries.length) return false;
    const known = new Set(existing.map(e => e.id));
    const added = entries.filter(e => !known.has(e.id));
    await restoreDrive(backup, new Set(added.map(e => e.id)), () => onAdd(added));
    const skipped = entries.length - added.length, damaged = read.length - entries.length;
    setMessage(`Przywrócone pliki i foldery: ${added.length}.${skipped ? ` Pominięte, bo już tu są: ${skipped}.` : ''}${damaged ? ` Nie do odczytania: ${damaged}.` : ''}`);
    setLocked(null); setSecret('');
    return true;
  };

  const load = (file?: File) => file && work('load', async () => {
    const backup = await readBackup(file);
    if (!(await add(backup, cryptoKey))) setLocked(backup);
  }, 'To nie jest kopia dysku z Polki albo plik jest uszkodzony.');

  const open = (e: React.FormEvent) => {
    e.preventDefault();
    work('load', async () => {
      const key = await unlock(locked!.vault, 'password', secret).catch(() => unlock(locked!.vault, 'recovery', secret)).catch(() => null);
      if (!key) setError('Hasło lub kod nie pasuje do tej kopii.');
      else if (!(await add(locked!, key))) throw new Error('BAD_BACKUP');
    }, 'Nie udało się przywrócić kopii.');
  };

  return (
    <section className="notes-section">
      <h2 className="auth-title">Kopia dysku</h2>
      <p className="auth-hint">Pliki są tylko na tym urządzeniu. Wyczyszczenie danych przeglądarki albo zgubiony telefon je kasuje. Kopia to jeden zaszyfrowany plik ze wszystkimi plikami i folderami. Otwiera go Twoje obecne hasło lub kod odzyskiwania.</p>
      <div className="drive-tools">
        <button className="feedback-submit" disabled={!!busy} onClick={save}>{busy === 'save' ? 'Przygotowuję…' : 'Pobierz kopię dysku'}</button>
        <label className="notes-btn calendar-import">{busy === 'load' ? 'Wczytuję…' : 'Wczytaj kopię'}
          <input type="file" className="sr-file" disabled={!!busy} onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
      {locked && (
        <form onSubmit={open}>
          <label className="feedback-label" htmlFor="drive-secret">Ta kopia ma inne hasło. Podaj je albo jej kod odzyskiwania.</label>
          <input id="drive-secret" className="feedback-input" type="password" required autoComplete="off" autoFocus value={secret} onChange={e => setSecret(e.target.value)} />
          <button type="submit" className="feedback-submit" disabled={!!busy}>Otwórz kopię</button>
        </form>
      )}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="auth-hint" role="status">{message}</p>}
    </section>
  );
}
