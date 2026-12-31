// Daty to lokalne napisy RRRR-MM-DD, a godziny GG:MM: wydarzenie ma zostać o 18:00 także po podróży i zmianie czasu
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
export interface CalendarEvent {
  id: string; title: string; date: string; endDate: string; start: string; end: string;
  place: string; note: string; repeat: Repeat; until: string;
  interval?: number; skip?: string[]; // co ile powtórzeń i pominięte terminy; ustawia je tylko import
  remind?: number; // ile minut wcześniej przypomnieć; działa tylko w aplikacji mobilnej
}
export type EventDraft = Omit<CalendarEvent, 'id'>;

const DAY = 86_400_000;
const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'monthly', 'yearly'];
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && addDays(v, 0) === v;

export function addDays(day: string, n: number): string {
  const t = utc(day);
  return Number.isNaN(t) ? '' : new Date(t + n * DAY).toISOString().slice(0, 10);
}
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}
const monthsBetween = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Pełne tygodnie od poniedziałku, które obejmują miesiąc RRRR-MM
export function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const lead = (new Date(utc(first)).getUTCDay() + 6) % 7;
  const length = daysBetween(first, `${addMonths(month, 1)}-01`);
  return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => addDays(first, i - lead));
}

export function startsOn(e: EventDraft, day: string): boolean {
  const every = e.interval ?? 1;
  if (e.skip?.includes(day) || day < e.date || (e.repeat !== 'none' && e.until && day > e.until)) return false;
  switch (e.repeat) {
    case 'none': return day === e.date;
    case 'daily': return daysBetween(e.date, day) % every === 0;
    case 'weekly': return daysBetween(e.date, day) % (7 * every) === 0;
    // 31. dzień wypada tylko w miesiącach, które go mają
    case 'monthly': return day.slice(8) === e.date.slice(8) && monthsBetween(e.date, day) % every === 0;
    case 'yearly': return day.slice(5) === e.date.slice(5) && monthsBetween(e.date, day) % (12 * every) === 0;
  }
}

export function occursOn(e: EventDraft, day: string): boolean {
  const end = e.endDate || e.date;
  if (e.repeat === 'none') return day >= e.date && day <= end;
  for (let back = daysBetween(e.date, end); back >= 0; back--) if (startsOn(e, addDays(day, -back))) return true;
  return false;
}

export const eventsOn = (events: CalendarEvent[], day: string) => events
  .filter(e => occursOn(e, day))
  .sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title, 'pl'));

export const emptyDraft = (date: string): EventDraft => ({ title: '', date, endDate: '', start: '', end: '', place: '', note: '', repeat: 'none', until: '' });

export function draftError(e: EventDraft): string {
  if (!e.title.trim()) return 'Podaj nazwę wydarzenia.';
  if (!isDay(e.date)) return 'Podaj datę.';
  if (e.endDate && e.endDate < e.date) return 'Koniec nie może być przed początkiem.';
  if (e.end && !e.start) return 'Podaj godzinę rozpoczęcia.';
  if (e.end && e.end < e.start && (!e.endDate || e.endDate === e.date)) return 'Koniec nie może być przed początkiem.';
  if (e.repeat !== 'none' && e.until && e.until < e.date) return 'Powtarzanie kończy się przed pierwszym terminem.';
  if (e.repeat !== 'none' && e.endDate && daysBetween(e.date, e.endDate) > 31) return 'Powtarzane wydarzenie może trwać najwyżej 31 dni.';
  return '';
}

// Dane idą po znaku #, którego przeglądarka nie wysyła na serwer
export function calendarLink(e: { name: string; address: string; eventDate?: string; website?: string }): string {
  const hasTime = !!e.eventDate && e.eventDate.length > 10;
  const at = new Date(e.eventDate ?? '');
  const draft: EventDraft = {
    ...emptyDraft(hasTime ? localDay(at) : e.eventDate ?? ''),
    title: e.name, place: e.address, note: e.website ?? '',
    start: hasTime ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}` : '',
  };
  return `/calendar#add=${encodeURIComponent(JSON.stringify(draft))}`;
}

// Taki link może przygotować każdy, więc przyjmujemy tylko znane pola o rozsądnej długości
export function draftFromHash(hash: string): EventDraft | null {
  if (!hash.startsWith('#add=')) return null;
  try {
    const d = JSON.parse(decodeURIComponent(hash.slice(5)));
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    const time = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
    if (!d || !isDay(d.date)) return null;
    return {
      title: str(d.title, 200), date: d.date, endDate: isDay(d.endDate) ? d.endDate : '', start: time(d.start), end: time(d.end),
      place: str(d.place, 300), note: str(d.note, 2000), repeat: REPEATS.includes(d.repeat) ? d.repeat : 'none', until: isDay(d.until) ? d.until : '',
    };
  } catch { return null; }
}
