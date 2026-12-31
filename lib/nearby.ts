import type { SearchResult } from './types';
import { fetchNearbyPlaces } from './overpass';
import { fetchNearbyWikiPlaces } from './wikipedia';
import { fetchNearbyEvents } from './ticketmaster';

export async function fetchNearby(
  lat: number, lon: number, radius: number, filter: string
): Promise<{ results: SearchResult[]; failed: boolean }> {
  const eventsOnly = filter === 'event';
  const [places, wiki, events] = await Promise.allSettled([
    eventsOnly ? Promise.resolve([]) : fetchNearbyPlaces(lat, lon, radius, filter),
    filter ? Promise.resolve([]) : fetchNearbyWikiPlaces(lat, lon, radius),
    !filter || eventsOnly ? fetchNearbyEvents(lat, lon, eventsOnly ? Math.max(radius, 25) : radius) : Promise.resolve([]),
  ]);

  const seen = new Set<string>();
  const results = [events, places, wiki]
    .flatMap(r => (r.status === 'fulfilled' ? r.value : []))
    .filter(r => {
      const key = `${r.name.toLowerCase()}|${r.eventDate ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.distance - b.distance);

  return { results, failed: places.status === 'rejected' || events.status === 'rejected' };
}
