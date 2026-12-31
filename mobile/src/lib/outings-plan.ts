// Wspólne wyjścia to zwykłe zaszyfrowane wiadomości z ustaloną treścią, więc serwer nie odróżnia ich od rozmowy.
// Goście nie muszą się znać: każdy głosuje w swojej rozmowie z organizatorem, a głosy liczy jego telefon.
export interface Option { name: string; address: string; date: string; start: string }
export type Message =
  | { t: 'plan'; id: string; title: string; options: Option[]; people: number }
  | { t: 'vote'; id: string; yes: number[] }
  | { t: 'final'; id: string; title: string; option: Option };
export interface Received { mine: boolean; contact: number; message: Message }
export interface Outing {
  key: string; id: string; title: string; options: Option[]; people: number;
  organizer: number | null; // null = organizuję ja
  guests: { contact: number; yes: number[] | null; told: boolean }[]; // tylko u organizatora; null = bez odpowiedzi
  myVote: number[] | null;
  final: Option | null;
}

const MARK = '\u0001polka:';
export const MAX_OPTIONS = 3;
export const MAX_GUESTS = 10; // serwer przyjmuje 20 wiadomości na minutę
export const LIMITS = { title: 80, name: 80, address: 120 };

export const pack = (m: Message) => MARK + JSON.stringify(m);

// Wiadomość mógł ułożyć każdy, więc przyjmujemy tylko znane pola o rozsądnej długości
export function parse(text: string): Message | null {
  if (!text.startsWith(MARK)) return null;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const option = (o: Partial<Option> | null): Option | null => {
    const name = str(o?.name, LIMITS.name), date = str(o?.date, 10), start = str(o?.start, 5);
    if (!name || !/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || !/^(([01]\d|2[0-3]):[0-5]\d)?$/.test(start)) return null;
    return { name, date, start, address: str(o?.address, LIMITS.address) };
  };
  try {
    const m = JSON.parse(text.slice(MARK.length));
    const id = str(m.id, 40);
    if (!/^[\w-]+$/.test(id)) return null;
    if (m.t === 'vote') return Array.isArray(m.yes) ? { t: 'vote', id, yes: Array.from({ length: MAX_OPTIONS }, (_, i) => i).filter(i => m.yes.includes(i)) } : null;
    const title = str(m.title, LIMITS.title);
    if (!title) return null;
    if (m.t === 'final') { const o = option(m.option); return o && { t: 'final', id, title, option: o }; }
    if (m.t !== 'plan' || !Array.isArray(m.options) || !m.options.length || m.options.length > MAX_OPTIONS) return null;
    const options = m.options.map(option);
    return options.every(Boolean) ? { t: 'plan', id, title, options, people: Number.isInteger(m.people) ? Math.min(Math.max(m.people, 1), MAX_GUESTS) : 1 } : null;
  } catch { return null; }
}

// Ta sama treść na liście rozmów i w zgłoszeniu
export function describe(text: string): string {
  const m = parse(text);
  if (!m) return text;
  if (m.t === 'plan') return `Propozycja wyjścia: ${m.title} (${m.options.map(o => o.name).join(', ')})`;
  return m.t === 'vote' ? 'Głos w sprawie wyjścia' : `Ustalone wyjście: ${m.title}, ${m.option.name}`;
}

const fromMe = (id: string) => `me-${id}`;
const from = (contact: number, id: string) => `${contact}-${id}`;
// Klucz zawiera autora, żeby znajomy nie podszył się pod cudze wyjście, używając jego id
export const outingKey = ({ mine, contact, message }: Received) => (mine === (message.t !== 'vote') ? fromMe(message.id) : from(contact, message.id));

// messages: od najstarszej
export function collectOutings(messages: Received[]): Outing[] {
  const all = new Map<string, Outing>();
  for (const r of messages) {
    const { mine, contact, message: m } = r;
    const key = outingKey(r);
    let o = all.get(key);
    if (m.t === 'plan') {
      if (!o) all.set(key, o = { key, id: m.id, title: m.title, options: m.options, people: m.people, organizer: mine ? null : contact, guests: [], myVote: null, final: null });
      if (mine && !o.guests.some(g => g.contact === contact)) o.guests.push({ contact, yes: null, told: false });
      continue;
    }
    if (!o) continue;
    const guest = o.guests.find(g => g.contact === contact);
    if (m.t === 'final') { o.final = m.option; if (guest) guest.told = true; continue; }
    const yes = m.yes.filter(i => i < o.options.length);
    if (mine) o.myVote = yes; else if (guest) guest.yes = yes;
  }
  return [...all.values()].reverse();
}
