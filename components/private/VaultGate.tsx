'use client';
import { useState } from 'react';
import { isDriveBackup, readBackup } from '@/lib/drive';
import { restoreDrive } from '@/lib/drive-store';
import { download, parseBackup, putItems, putVault, restore } from '@/lib/private-store';
import { changePassword, createVault, unlock, type Vault } from '@/lib/vault';

export const MIN_PASSWORD = 10;

interface Props { name: string; vault: Vault | null; onOpen: (vault: Vault, key: CryptoKey) => Promise<void> }

export default function VaultGate({ name, vault, onOpen }: Props) {
  const [recovering, setRecovering] = useState(false);
  const [restored, setRestored] = useState<Vault | null>(null);
  const [created, setCreated] = useState<{ vault: Vault; code: string; key: CryptoKey } | null>(null);
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [code, setCode] = useState('');
  const [savedCode, setSavedCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const existing = vault ?? restored;
  const choosing = !existing || recovering; // wybór nowego hasła

  const attempt = async (work: () => Promise<void>, failure: string) => {
    setBusy(true); setError('');
    try { await work(); } catch { setError(failure); setBusy(false); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (choosing && password !== repeat) { setError('Hasła się różnią.'); return; }
    if (!existing) attempt(async () => { setCreated(await createVault(password)); setBusy(false); }, 'Nie udało się przygotować szyfrowania. Spróbuj w innej przeglądarce.');
    else if (recovering) attempt(async () => {
      const next = await changePassword(existing, 'recovery', code, password);
      const key = await unlock(next, 'password', password);
      await putVault(next);
      await onOpen(next, key);
    }, 'Kod odzyskiwania jest nieprawidłowy.');
    else attempt(async () => onOpen(existing, await unlock(existing, 'password', password)), 'Nieprawidłowe hasło.');
  };

  const load = async (file?: File) => {
    if (!file) return;
    try {
      let backup;
      if (await isDriveBackup(file)) {
        const drive = backup = await readBackup(file);
        await restoreDrive(drive, new Set(drive.entries.map(e => e.id)), () => putItems('drive', drive.entries));
        await putVault(drive.vault);
      } else {
        backup = parseBackup(await file.text());
        await restore(backup);
      }
      setRestored(backup.vault); setPassword(''); setRepeat(''); setError('');
    } catch (e) { setError((e as Error)?.name === 'QuotaExceededError' ? 'Na urządzeniu brakuje miejsca na tę kopię.' : 'To nie jest kopia z Polki albo plik jest uszkodzony.'); }
  };

  if (created) return (
    <main className="notes notes-gate">
      <h1 className="auth-title">Zapisz kod odzyskiwania</h1>
      <p className="auth-hint">To jedyny sposób na odzyskanie notatek, kalendarza i plików, gdy zapomnisz hasła. Nikt inny go nie ma i nie pokażemy go drugi raz.</p>
      <output className="notes-code">{created.code}</output>
      <button className="notes-btn" onClick={() => download('polka-kod-odzyskiwania.txt', `Kod odzyskiwania Polka (notatki, kalendarz i dysk)\n\n${created.code}\n\nTrzymaj go w bezpiecznym miejscu, osobno od kopii zapasowej.\n`, 'text/plain')}>Pobierz jako plik</button>
      <label className="notes-check"><input type="checkbox" checked={savedCode} onChange={e => setSavedCode(e.target.checked)} /> Mam zapisany kod</label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="feedback-submit" disabled={!savedCode || busy} onClick={() => attempt(async () => { await putVault(created.vault); await onOpen(created.vault, created.key); }, 'Nie udało się zapisać. Sprawdź, czy na urządzeniu jest wolne miejsce.')}>Gotowe</button>
    </main>
  );

  return (
    <main className="notes notes-gate">
      <h1>{recovering ? 'Odzyskaj dostęp' : existing ? `Otwórz ${name}` : `Ustaw hasło, żeby otworzyć ${name}`}</h1>
      <p className="auth-hint">
        {restored ? 'Kopia wczytana. Podaj hasło, które obowiązywało, gdy ją robiono. Kopię z telefonu otwiera jej kod, wpisany z myślnikami.'
          : recovering ? 'Podaj kod odzyskiwania i ustaw nowe hasło.'
          : existing ? 'Podaj hasło do danych. Jest wspólne dla notatek, kalendarza i dysku.'
          : 'Notatki, kalendarz i pliki szyfrują się na tym urządzeniu i nigdzie nie są wysyłane. Ustaw jedno hasło, które je otwiera.'}
      </p>
      <form onSubmit={submit}>
        {recovering && (
          <>
            <label className="feedback-label" htmlFor="notes-recovery">Kod odzyskiwania</label>
            <input id="notes-recovery" className="feedback-input" required autoComplete="off" autoCapitalize="characters" value={code} onChange={e => setCode(e.target.value)} />
          </>
        )}
        <label className="feedback-label" htmlFor="notes-password">{choosing ? `Nowe hasło, co najmniej ${MIN_PASSWORD} znaków` : 'Hasło'}</label>
        <input id="notes-password" className="feedback-input" type="password" required minLength={choosing ? MIN_PASSWORD : undefined} autoComplete={choosing ? 'new-password' : 'current-password'} autoFocus value={password} onChange={e => setPassword(e.target.value)} />
        {choosing && (
          <>
            <label className="feedback-label" htmlFor="notes-repeat">Powtórz hasło</label>
            <input id="notes-repeat" className="feedback-input" type="password" required autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)} />
          </>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="feedback-submit" disabled={busy}>{busy ? 'Chwila…' : choosing ? 'Ustaw hasło' : 'Otwórz'}</button>
      </form>
      {existing
        ? <button className="auth-link" onClick={() => { setRecovering(!recovering); setPassword(''); setRepeat(''); setError(''); }}>{recovering ? 'Pamiętam hasło' : 'Nie pamiętam hasła'}</button>
        : <label className="auth-link">Mam kopię zapasową<input type="file" hidden onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} /></label>}
    </main>
  );
}
