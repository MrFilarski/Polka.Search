'use client';
import { useEffect, useState } from 'react';
import AppMenu from '../AppMenu';
import { IconGear } from '../Icons';
import { StoreNotices, useItems, useVault } from './VaultProvider';
import VaultSettings from './VaultSettings';
import CalendarImport from './CalendarImport';
import { addDays, addMonths, draftError, draftFromHash, emptyDraft, eventsOn, localDay, monthGrid, type CalendarEvent, type EventDraft, type Repeat } from '@/lib/calendar';

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'];
const REPEAT_LABELS: Record<Repeat, string> = { none: 'Nie powtarza się', daily: 'Codziennie', weekly: 'Co tydzień', monthly: 'Co miesiąc', yearly: 'Co rok' };
const show = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString('pl-PL', options);
const LONG_DAY: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };

const UNITS: Record<Repeat, string> = { none: '', daily: 'dni', weekly: 'tyg.', monthly: 'mies.', yearly: 'l.' };
const repeatLabel = (e: EventDraft) => (e.interval ? `co ${e.interval} ${UNITS[e.repeat]}` : REPEAT_LABELS[e.repeat].toLowerCase());

function when(e: CalendarEvent) {
  const hours = !e.start ? 'Cały dzień' : e.end ? `${e.start}–${e.end}` : e.start;
  const span = e.endDate && e.endDate !== e.date;
  return [hours, span && e.repeat === 'none' && `${show(e.date, { day: 'numeric', month: 'short' })} – ${show(e.endDate, { day: 'numeric', month: 'short' })}`, e.repeat !== 'none' && repeatLabel(e)].filter(Boolean).join(' · ');
}

function EventForm({ initial, onSave, onDelete, onClose }: {
  initial: EventDraft; onSave: (draft: EventDraft) => void; onDelete?: () => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const field = (key: keyof EventDraft) => ({
    id: `event-${key}`, className: 'feedback-input', value: draft[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setDraft({ ...draft, [key]: e.target.value }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = draftError(draft);
    if (problem) setError(problem);
    else onSave({ ...draft, title: draft.title.trim() });
  };

  return (
    <main className="notes">
      <div className="notes-bar">
        <button className="notes-btn" onClick={onClose}>← Kalendarz</button>
        {onDelete && !confirming && <button className="notes-btn" onClick={() => setConfirming(true)}>Usuń</button>}
      </div>
      {confirming && (
        <div className="calendar-confirm" role="alert">
          <span>{initial.repeat === 'none' ? 'Usunąć to wydarzenie?' : 'Usunąć wszystkie powtórzenia?'}</span>
          <span className="notes-bar-end">
            <button className="notes-btn" onClick={onDelete}>Usuń na stałe</button>
            <button className="notes-btn" onClick={() => setConfirming(false)}>Anuluj</button>
          </span>
        </div>
      )}
      <form className="calendar-form" onSubmit={submit}>
        <label className="feedback-label" htmlFor="event-title">Nazwa</label>
        <input {...field('title')} required maxLength={200} autoFocus={!initial.title} />
        <div className="calendar-pair">
          <div><label className="feedback-label" htmlFor="event-date">Data</label><input {...field('date')} type="date" required /></div>
          <div><label className="feedback-label" htmlFor="event-endDate">Ostatni dzień</label><input {...field('endDate')} type="date" min={draft.date} /></div>
          <div><label className="feedback-label" htmlFor="event-start">Od godziny</label><input {...field('start')} type="time" /></div>
          <div><label className="feedback-label" htmlFor="event-end">Do godziny</label><input {...field('end')} type="time" /></div>
          <div>
            <label className="feedback-label" htmlFor="event-repeat">Powtarzanie</label>
            <select {...field('repeat')} onChange={e => setDraft({ ...draft, repeat: e.target.value as Repeat, interval: undefined })}>{Object.entries(REPEAT_LABELS).map(([value, label]) => <option key={value} value={value}>{draft.interval && value === draft.repeat ? repeatLabel(draft) : label}</option>)}</select>
          </div>
          {draft.repeat !== 'none' && <div><label className="feedback-label" htmlFor="event-until">Powtarzaj do</label><input {...field('until')} type="date" min={draft.date} /></div>}
        </div>
        <label className="feedback-label" htmlFor="event-place">Miejsce</label>
        <input {...field('place')} maxLength={300} />
        <label className="feedback-label" htmlFor="event-note">Notatka</label>
        <textarea {...field('note')} rows={4} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="feedback-submit">Zapisz</button>
      </form>
    </main>
  );
}

export default function CalendarApp() {
  const { lock } = useVault();
  const { items: events, damaged, error, save, addMany, remove } = useItems<CalendarEvent>('events');
  // Ten ekran powstaje dopiero po podaniu hasła, więc serwer nigdy nie renderuje jego daty
  const [today, setToday] = useState(() => localDay(new Date()));
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [form, setForm] = useState<{ id?: string; draft: EventDraft } | null>(() => {
    const draft = draftFromHash(window.location.hash);
    return draft && { draft };
  });
  const [settings, setSettings] = useState(false);

  useEffect(() => { if (window.location.hash) window.history.replaceState(null, '', window.location.pathname); }, []);
  useEffect(() => {
    const refresh = () => setToday(localDay(new Date()));
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const notices = <StoreNotices error={error} damaged={damaged} />;
  if (!events) return <main className="notes">{notices}</main>;
  if (settings) return <VaultSettings onBack={() => setSettings(false)}><CalendarImport existing={events} onAdd={addMany} /></VaultSettings>;

  const select = (day: string) => { setSelected(day); setMonth(day.slice(0, 7)); };

  if (form) {
    const { id } = form;
    return (
      <EventForm initial={form.draft} onClose={() => setForm(null)}
        onSave={draft => { save({ ...draft, id: id ?? crypto.randomUUID() }); if (!id) select(draft.date); setForm(null); }}
        onDelete={id ? () => { remove(id); setForm(null); } : undefined} />
    );
  }

  const listed = eventsOn(events, selected);
  const move = (n: number) => { const next = addMonths(month, n); setMonth(next); setSelected(next === today.slice(0, 7) ? today : `${next}-01`); };
  const arrows: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

  return (
    <main className="notes">
      <div className="notes-bar">
        <h1 className="notes-logo">Polka<span>.Calendar</span></h1>
        <span className="notes-bar-end">
          <button className="icon-btn" aria-label="Ustawienia" title="Ustawienia" onClick={() => setSettings(true)}><IconGear /></button>
          <button className="notes-btn" onClick={lock}>Zablokuj</button>
          <AppMenu />
        </span>
      </div>
      {notices}
      <div className="notes-bar">
        <h2 className="calendar-month" aria-live="polite">{show(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
        <span className="notes-bar-end">
          {selected !== today && <button className="notes-btn" onClick={() => select(today)}>Dziś</button>}
          <button className="notes-btn" aria-label="Poprzedni miesiąc" onClick={() => move(-1)}>‹</button>
          <button className="notes-btn" aria-label="Następny miesiąc" onClick={() => move(1)}>›</button>
        </span>
      </div>
      <div className="calendar-grid" onKeyDown={e => {
        if (!arrows[e.key]) return;
        e.preventDefault();
        const next = addDays(selected, arrows[e.key]);
        const grid = e.currentTarget;
        select(next);
        requestAnimationFrame(() => grid.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus());
      }}>
        {WEEKDAYS.map(d => <span key={d} className="calendar-weekday" aria-hidden="true">{d}</span>)}
        {monthGrid(month).map(day => {
          const count = eventsOn(events, day).length;
          return (
            <button key={day} data-day={day} tabIndex={day === selected ? 0 : -1}
              className={`calendar-day${day.startsWith(month) ? '' : ' outside'}${day === today ? ' today' : ''}`}
              aria-pressed={day === selected} aria-current={day === today ? 'date' : undefined}
              aria-label={`${show(day, LONG_DAY)}${count ? `, wydarzenia: ${count}` : ''}`} onClick={() => select(day)}>
              {Number(day.slice(8))}
              <span className="calendar-dots">{Array.from({ length: Math.min(count, 3) }, (_, i) => <i key={i} />)}</span>
            </button>
          );
        })}
      </div>
      <h2 className="auth-title calendar-selected">{show(selected, LONG_DAY)}</h2>
      {listed.length === 0 && <p className="auth-hint">Nic nie zaplanowano.</p>}
      <ul className="notes-list">
        {listed.map(e => (
          <li key={e.id} className="notes-card">
            <button className="notes-open" onClick={() => { const { id, ...draft } = e; setForm({ id, draft }); }}>
              <time>{when(e)}</time>
              <strong>{e.title}</strong>
              {e.place && <span className="notes-preview">{e.place}</span>}
            </button>
          </li>
        ))}
      </ul>
      <button className="notes-new" onClick={() => setForm({ draft: emptyDraft(selected) })}>Nowe wydarzenie</button>
    </main>
  );
}
