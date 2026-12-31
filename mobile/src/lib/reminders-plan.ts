import { addDays, localDay, startsOn, type CalendarEvent } from '../../../lib/calendar.ts';

export interface Reminder { at: number; event: CalendarEvent; day: string }
export const REMIND_OPTIONS: [number | undefined, string][] = [[undefined, 'Brak'], [0, 'W chwili startu'], [15, '15 min wcześniej'], [60, 'Godzinę wcześniej'], [1440, 'Dzień wcześniej']];
const ALL_DAY_HOUR = '09:00';
const DAYS_AHEAD = 60;
const LIMIT = 50; // iOS przyjmuje najwyżej 64 zaplanowane powiadomienia

export function planReminders(events: CalendarEvent[], now: number): Reminder[] {
  const today = localDay(new Date(now));
  const out: Reminder[] = [];
  for (const event of events) {
    if (event.remind === undefined) continue;
    for (let i = 0; i <= DAYS_AHEAD + 1; i++) {
      const day = addDays(today, i);
      if (!startsOn(event, day)) continue;
      const [y, m, d] = day.split('-').map(Number);
      const [h, min] = (event.start || ALL_DAY_HOUR).split(':').map(Number);
      // „Dzień wcześniej” to ta sama godzina na zegarze, także przy zmianie czasu
      const at = event.remind === 1440 ? new Date(y, m - 1, d - 1, h, min) : new Date(y, m - 1, d, h, min - event.remind);
      if (at.getTime() > now) out.push({ at: at.getTime(), event, day });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, LIMIT);
}

// Treść zapisuje system i widać ją na ekranie blokady, dlatego nazwa wydarzenia tylko za zgodą
export function reminderText({ event, day, at }: Reminder, showTitle: boolean) {
  const when = `${day === localDay(new Date(at)) ? 'dziś' : 'jutro'}${event.start ? ` o ${event.start}` : ''}`;
  return showTitle
    ? { title: event.title, body: [when, event.place].filter(Boolean).join(' · ') }
    : { title: 'Polka.Calendar', body: `Masz wydarzenie ${when}` };
}
