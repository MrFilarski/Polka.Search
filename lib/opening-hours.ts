import OpeningHours from 'opening_hours';

const TZ = 'Europe/Warsaw';

// The library works in the server's local time, and Vercel runs in UTC.
export function warsawNow(now = new Date()): Date {
  return new Date(now.toLocaleString('en-US', { timeZone: TZ }));
}

const hm = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function parseOpeningHours(
  raw: string | undefined, lat: number, lon: number, now = warsawNow()
): { isOpen?: boolean; hoursToday?: string } {
  // Sunrise/sunset would come out in server time, so treat them as unknown
  if (!raw || /sunrise|sunset|dawn|dusk/i.test(raw)) return {};
  try {
    const oh = new OpeningHours(raw, { lat: String(lat), lon: String(lon), address: { country_code: 'pl', state: '' } });
    if (oh.getUnknown(now)) return {};

    const start = new Date(now); start.setHours(0, 0, 0, 0);
    const end = new Date(start); end.setDate(end.getDate() + 1);
    const horizon = new Date(end); horizon.setDate(horizon.getDate() + 1);

    const today = oh.getOpenIntervals(start, horizon)
      .filter(([from, , unknown]) => !unknown && from < end);
    let hoursToday: string;
    if (!today.length) hoursToday = 'Dziś nieczynne';
    else if (today[0][0] <= start && today[0][1] >= end) hoursToday = 'Dziś całą dobę';
    else hoursToday = 'Dziś ' + today.map(([from, to]) => `${hm(from)}–${hm(to)}`).join(', ');

    return { isOpen: oh.getState(now), hoursToday };
  } catch {
    return {}; // malformed tag in OSM: show nothing rather than guess
  }
}
