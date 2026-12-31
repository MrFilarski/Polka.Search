import { addDays, daysBetween, emptyDraft, localDay, startsOn, type CalendarEvent, type Repeat } from './calendar.ts';

// Odczyt eksportu z Google, Apple i Outlooka (iCalendar, RFC 5545). Wszystko dzieje się w przeglądarce.
interface Prop { value: string; params: Record<string, string> }
type Block = Map<string, Prop[]>;
interface Moment { day: string; time: string } // czas w strefie urządzenia; pusty time = cały dzień
export interface Import { events: CalendarEvent[]; simplified: string[] }

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const fromDate = (d: Date): Moment => ({ day: localDay(d), time: clock(d) });

function readBlocks(ics: string): Block[] {
  const blocks: Block[] = [];
  let block: Block | null = null;
  let nested = 0;
  for (const line of ics.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (line === 'BEGIN:VEVENT') { block = new Map(); nested = 0; continue; }
    if (!block) continue;
    if (line === 'END:VEVENT') { blocks.push(block); block = null; continue; }
    if (line.startsWith('BEGIN:')) nested++;
    else if (line.startsWith('END:')) nested--;
    else if (!nested) {
      const m = line.match(/^([\w-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/);
      if (!m) continue;
      const params = Object.fromEntries([...m[2].matchAll(/;([^=]+)=(?:"([^"]*)"|([^;]*))/g)].map(p => [p[1].toUpperCase(), p[2] ?? p[3]]));
      const name = m[1].toUpperCase();
      block.set(name, [...(block.get(name) ?? []), { value: m[3], params }]);
    }
  }
  return blocks;
}

const textOf = (block: Block, name: string, max: number) => (block.get(name)?.[0].value ?? '')
  .replace(/\\([nN,;\\])/g, (_, c) => (c.toLowerCase() === 'n' ? '\n' : c))
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .trim().slice(0, max);

// Godzina na ścianie w danej strefie → chwila w czasie. Drugi krok poprawia dni zmiany czasu.
function zoned(day: string, time: string, zone: string): Date {
  const wall = Date.parse(`${day}T${time}:00Z`);
  const format = new Intl.DateTimeFormat('sv', { timeZone: zone, dateStyle: 'short', timeStyle: 'medium' });
  const offset = (t: number) => Date.parse(`${format.format(t).replace(' ', 'T')}Z`) - t;
  return new Date(wall - offset(wall - offset(wall)));
}

function split(value: string): Moment | null {
  const m = value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d))?/);
  if (!m) return null;
  const day = `${m[1]}-${m[2]}-${m[3]}`;
  return addDays(day, 0) === day ? { day, time: m[4] ? `${m[4]}:${m[5]}` : '' } : null;
}

function toLocal(m: Moment, zone: string): Moment {
  if (!m.time || !zone) return m;
  // Outlook wpisuje własne nazwy stref; wtedy zostaje godzina z pliku
  try { return fromDate(zoned(m.day, m.time, zone)); } catch { return m; }
}
const zoneOf = (p: Prop) => (p.value.endsWith('Z') ? 'UTC' : p.params.TZID ?? '');

function endOf(block: Block, start: Moment, raw: Moment, zone: string): Moment {
  const end = block.get('DTEND')?.[0];
  const parsed = end && split(end.value);
  if (parsed) return toLocal(parsed, zoneOf(end));
  const m = block.get('DURATION')?.[0].value.match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);
  if (!m) return start.time ? start : { day: addDays(start.day, 1), time: '' };
  const days = Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0);
  if (!raw.time) return { day: addDays(start.day, days || 1), time: '' };
  const wall = new Date(Date.parse(`${raw.day}T${raw.time}:00Z`) + ((days * 24 + Number(m[3] ?? 0)) * 60 + Number(m[4] ?? 0)) * 60_000).toISOString();
  return toLocal({ day: wall.slice(0, 10), time: wall.slice(11, 16) }, zone);
}

interface Rule { repeat: Repeat; interval: number; days: string[]; until: string; count: number }

// null = reguła, której kalendarz nie umie powtórzyć (np. „drugi wtorek miesiąca”)
function readRule(value: string, raw: Moment, start: Moment): Rule | null {
  const r = Object.fromEntries(value.split(';').map(p => p.split('=')));
  const interval = Number(r.INTERVAL ?? 1);
  let repeat = ({ DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' } as Record<string, Repeat>)[r.FREQ];
  if (!repeat || !(interval >= 1) || r.BYSETPOS || r.BYWEEKNO || r.BYYEARDAY || r.BYHOUR) return null;
  let days: string[] = r.BYDAY ? r.BYDAY.split(',') : [];
  if (days.some(d => !DAYS.includes(d))) return null;
  if (days.length && repeat === 'daily' && interval === 1) repeat = 'weekly';
  if (days.length && repeat !== 'weekly') return null;
  if (r.BYMONTHDAY && (repeat === 'weekly' || repeat === 'daily' || Number(r.BYMONTHDAY) !== Number(raw.day.slice(8)))) return null;
  if (r.BYMONTH && (repeat !== 'yearly' || Number(r.BYMONTH) !== Number(raw.day.slice(5, 7)))) return null;
  // Strefa może przesunąć termin na sąsiedni dzień. Przy tygodniach da się to przenieść, przy miesiącach nie.
  if ((repeat === 'monthly' || repeat === 'yearly') && raw.day !== start.day) return null;
  if (repeat !== 'weekly') days = [];
  const until = r.UNTIL ? split(r.UNTIL) : null;
  return { repeat, interval, days, count: Number(r.COUNT ?? 0), until: until ? toLocal(until, r.UNTIL.endsWith('Z') ? 'UTC' : '').day : '' };
}

function lastOfCount(series: CalendarEvent[], count: number): string {
  const first = series.map(e => e.date).sort()[0];
  let day = first;
  // 40 lat wystarcza każdej rozsądnej serii, a uszkodzony plik nie zawiesi strony
  for (let i = 0, seen = 0; i < 14_600; i++, day = addDays(first, i)) {
    seen += series.filter(e => startsOn({ ...e, skip: undefined }, day)).length;
    if (seen >= count) return day;
  }
  return '';
}

async function idOf(...parts: string[]): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts.join('\n')));
  return Array.from(new Uint8Array(hash).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
}

export async function parseIcs(ics: string): Promise<Import> {
  const blocks = readBlocks(ics);
  const simplified: string[] = [];
  const events: CalendarEvent[] = [];

  // Przeniesiony lub odwołany termin serii jest osobnym wpisem, więc w samej serii trzeba go pominąć
  const moved = new Map<string, string[]>();
  for (const b of blocks) {
    const at = b.get('RECURRENCE-ID')?.[0];
    const day = at && split(at.value);
    const uid = b.get('UID')?.[0].value ?? '';
    if (day) moved.set(uid, [...(moved.get(uid) ?? []), toLocal(day, zoneOf(at)).day]);
  }

  for (const b of blocks) {
    const from = b.get('DTSTART')?.[0];
    const raw = from && split(from.value);
    if (!raw || b.get('STATUS')?.[0].value === 'CANCELLED') continue;
    const zone = zoneOf(from);
    const start = toLocal(raw, zone);
    const end = endOf(b, start, raw, zone);
    let lastDay = start.time ? end.day : addDays(end.day, -1); // w iCalendar koniec całodniowego to dzień po
    let endTime = start.time && (end.day !== start.day || end.time !== start.time) ? end.time : '';
    if (endTime === '00:00' && lastDay > start.day) { lastDay = addDays(lastDay, -1); endTime = '23:59'; }
    const span = Math.max(0, daysBetween(start.day, lastDay));

    const uid = b.get('UID')?.[0].value ?? '';
    const recurrence = b.get('RECURRENCE-ID')?.[0].value ?? '';
    const base = {
      ...emptyDraft(start.day), title: textOf(b, 'SUMMARY', 200) || 'Bez nazwy', start: start.time, end: endTime,
      place: textOf(b, 'LOCATION', 300), note: textOf(b, 'DESCRIPTION', 5000),
    };
    const place = (date: string) => ({ date, endDate: span ? addDays(date, span) : '' });

    const rrule = recurrence ? undefined : b.get('RRULE')?.[0].value;
    const rule = rrule ? readRule(rrule, raw, start) : null;
    if (rrule && !rule) simplified.push(base.title);
    if (!rule) {
      events.push({ ...base, ...place(start.day), id: await idOf(uid || `${base.title}${from.value}`, recurrence) });
      continue;
    }

    const skip = [
      ...(b.get('EXDATE') ?? []).flatMap(p => p.value.split(',').flatMap(v => { const m = split(v); return m ? [toLocal(m, v.endsWith('Z') ? 'UTC' : p.params.TZID ?? '').day] : []; })),
      ...(moved.get(uid) ?? []),
    ];
    const shift = daysBetween(raw.day, start.day);
    const fromMonday = (d: number) => (d + 6) % 7;
    const days = rule.days.length ? rule.days : [DAYS[weekday(raw.day)]];
    const dates = rule.repeat !== 'weekly' ? [start.day] : days.map(d => {
      const ahead = fromMonday(DAYS.indexOf(d)) - fromMonday(weekday(raw.day));
      return addDays(raw.day, shift + (ahead < 0 ? ahead + 7 * rule.interval : ahead));
    });
    const series = await Promise.all(dates.map(async (date, i): Promise<CalendarEvent> => ({
      ...base, ...place(date), id: await idOf(uid || `${base.title}${from.value}`, i ? days[i] : ''),
      repeat: rule.repeat, until: rule.until,
      ...(rule.interval > 1 && { interval: rule.interval }), ...(skip.length && { skip }),
    })));
    const until = rule.count ? lastOfCount(series, rule.count) : rule.until;
    events.push(...series.filter(e => !until || e.date <= until).map(e => ({ ...e, until })));
  }
  return { events, simplified };
}

// Google oddaje archiwum ZIP z osobnym plikiem na każdy kalendarz
export async function icsFiles(file: Blob): Promise<string[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (bytes.length < 22 || view.getUint32(0, true) !== 0x04034b50) return [new TextDecoder().decode(bytes)];
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('BAD_ZIP');
  const out: string[] = [];
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('BAD_ZIP');
    const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    const local = view.getUint32(at + 42, true);
    if (/\.ics$/i.test(name)) {
      const data = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const body = new Blob([bytes.subarray(data, data + size)]);
      if (method !== 0 && method !== 8) throw new Error('BAD_ZIP');
      out.push(await new Response(method ? body.stream().pipeThrough(new DecompressionStream('deflate-raw')) : body).text());
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return out;
}
