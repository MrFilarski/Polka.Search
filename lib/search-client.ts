import type { SearchResult } from './types';
import type { OsmElement } from './overpass-query';

const DIRECT_URL = 'https://overpass-api.de/api/interpreter';
const asked = new Map<string, Promise<OsmElement[]>>();

async function askDirectly(lat: number, lon: number, radius: number, filter: string): Promise<SearchResult[]> {
  const { areaQuery, askServer, toResults } = await import('./overpass-query');
  const query = areaQuery(lat, lon, radius, filter);
  // Ta sama odpowiedź obsługuje wszystkie zakładki, więc pytamy o okolicę tylko raz
  let answer = asked.get(query);
  if (!answer) {
    answer = askServer(DIRECT_URL, query, AbortSignal.timeout(20000));
    asked.set(query, answer);
    answer.catch(() => asked.delete(query));
  }
  return toResults(await answer, lat, lon, radius, filter).results;
}

// Najpierw nasz serwer. Gdy serwery map go odrzucają, przeglądarka pyta OpenStreetMap sama.
export async function searchPlaces(filter: string, latitude: string, longitude: string, radius: string): Promise<SearchResult[]> {
  const res = await fetch(`/api/search?${new URLSearchParams({ query: filter, latitude, longitude, radius })}`);
  const { results = [], placesFailed } = await res.json() as { results?: SearchResult[]; placesFailed?: boolean };
  if (res.ok && !placesFailed) return results;
  if (!placesFailed) throw new Error('search failed');
  try {
    const places = await askDirectly(parseFloat(latitude), parseFloat(longitude), parseFloat(radius), filter);
    const known = new Set(places.map(p => p.name.toLowerCase()));
    return [...places, ...results.filter(r => !known.has(r.name.toLowerCase()))].sort((a, b) => a.distance - b.distance);
  } catch (e) {
    if (results.length) return results;
    throw e;
  }
}
