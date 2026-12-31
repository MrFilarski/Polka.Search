import type { SearchResult } from './types';

export function fetchNearbyEvents(lat: number, lon: number, radiusKm: number) {
  return fetchEvents(lat, lon, radiusKm, { sort: 'distance,asc' });
}

// null, gdy brak klucza API
export async function fetchUpcomingEvents(lat: number, lon: number, days = 14): Promise<SearchResult[] | null> {
  if (!process.env.TICKETMASTER_API_KEY) return null;
  const hour = 3600_000;
  const now = Math.floor(Date.now() / hour) * hour; // pełna godzina, żeby działał cache
  const iso = (t: number) => new Date(t).toISOString().replace('.000Z', 'Z');
  const events = await fetchEvents(lat, lon, 15, {
    sort: 'date,asc', startDateTime: iso(now), endDateTime: iso(now + days * 24 * hour),
  });
  return events.filter(e => e.eventDate);
}

async function fetchEvents(
  lat: number, lon: number, radiusKm: number, extra: Record<string, string>
): Promise<SearchResult[]> {
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) return [];

  const params = new URLSearchParams({
    apikey: apiKey,
    latlong: `${lat},${lon}`,
    radius: String(Math.ceil(radiusKm)),
    unit: 'km',
    size: '20',
    locale: '*',
    ...extra,
  });

  const res = await fetch(
    `https://app.ticketmaster.com/discovery/v2/events.json?${params}`,
    { next: { revalidate: 300 } }
  );

  if (!res.ok) throw new Error(`Ticketmaster error: ${res.status}`);
  const data = await res.json();

  const events = data._embedded?.events ?? [];

  return events.flatMap((ev: Record<string, unknown>): SearchResult[] => {
    const venue = ((ev._embedded as Record<string, unknown>)?.venues as Record<string, unknown>[])?.[0] ?? {};
    const venueLoc = (venue.location as Record<string, string>) ?? {};
    const venueAddr = (venue.address as Record<string, string>) ?? {};
    const venueCity = ((venue.city as Record<string, string>)?.name) ?? '';
    const address = [venueAddr.line1, venueCity].filter(Boolean).join(', ') || String(venue.name ?? 'Brak adresu');

    const images = (ev.images as { url: string; width: number }[]) ?? [];
    const bestImg = images.sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0];

    const startDate = ((ev.dates as Record<string, unknown>)?.start as Record<string, string>)?.dateTime
      ?? ((ev.dates as Record<string, unknown>)?.start as Record<string, string>)?.localDate;

    const evLat = parseFloat(venueLoc.latitude);
    const evLon = parseFloat(venueLoc.longitude);
    if (!Number.isFinite(evLat) || !Number.isFinite(evLon)) return [];
    const distance = haversine(lat, lon, evLat, evLon);

    const classifications = (ev.classifications as Record<string, unknown>[]) ?? [];
    const segment = (classifications[0]?.segment as Record<string, string>)?.name ?? 'Wydarzenie';

    return [{
      type: 'Event',
      name: String(ev.name ?? 'Wydarzenie'),
      description: String((ev.info as string) ?? (ev.pleaseNote as string) ?? segment),
      category: segment,
      address,
      distance,
      eventDate: startDate,
      tags: [segment.toLowerCase()],
      image: bestImg?.url,
      lat: evLat,
      lon: evLon,
      website: ev.url as string | undefined,
    }];
  });
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
