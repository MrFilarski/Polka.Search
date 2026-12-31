'use client';
import { useState } from 'react';
import type { CalendarEvent } from '@/lib/calendar';
import { icsFiles, parseIcs } from '@/lib/ics';

export default function CalendarImport({ existing, onAdd }: { existing: CalendarEvent[]; onAdd: (events: CalendarEvent[]) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ added: number; skipped: number; simplified: string[] } | null>(null);

  const load = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError(''); setResult(null);
    try {
      const files = await Promise.all((await icsFiles(file)).map(parseIcs));
      const found = new Map(files.flatMap(f => f.events).map(e => [e.id, e]));
      if (!found.size) { setError('W tym pliku nie ma wydarzeń.'); return; }
      const known = new Set(existing.map(e => e.id));
      const added = [...found.values()].filter(e => !known.has(e.id));
      await onAdd(added);
      setResult({ added: added.length, skipped: found.size - added.length, simplified: [...new Set(files.flatMap(f => f.simplified))] });
    } catch { setError('Nie udało się wczytać pliku. Wybierz plik .ics albo .zip z eksportu kalendarza.'); }
    finally { setBusy(false); }
  };

  return (
    <section className="notes-section">
      <h2 className="auth-title">Import z innego kalendarza</h2>
      <p className="auth-hint">Google: na komputerze otwórz calendar.google.com, potem Ustawienia, „Importowanie i eksportowanie” i „Eksportuj”. Wczytaj tu pobrany plik .zip. Działa też plik .ics z innych kalendarzy. Plik nie opuszcza tego urządzenia, a wydarzenia od razu się szyfrują.</p>
      <label className="notes-btn calendar-import">{busy ? 'Wczytuję…' : 'Wybierz plik'}
        <input type="file" hidden disabled={busy} accept=".ics,.zip,text/calendar,application/zip" onChange={e => { load(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {result && (
        <div className="auth-hint" role="status">
          <p>Dodane wydarzenia: {result.added}.{result.skipped > 0 && ` Pominięte, bo już tu są: ${result.skipped}.`}</p>
          {result.simplified.length > 0 && <p>Nietypowe powtarzanie, zapisany tylko pierwszy termin: {result.simplified.slice(0, 10).join(', ')}{result.simplified.length > 10 && ` i ${result.simplified.length - 10} innych`}.</p>}
        </div>
      )}
    </section>
  );
}
