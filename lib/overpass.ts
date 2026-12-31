import { unstable_cache } from 'next/cache';
import type { SearchResult } from './types';
import { areaQuery, askServer, toResults, type OsmElement } from './overpass-query';
import { fetchWikidataImages } from './wikimedia';

// overpass-api.de nie przyjmuje połączeń z Vercela, więc jest drugi; z własnego serwera zwykle działa
const OVERPASS_URLS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const HEADERS = { 'User-Agent': 'PolkaSearch/1.0 (https://polka-search.vercel.app)' };

// Gdy żaden serwer nie odpowie w tym czasie, pyta przeglądarka (lib/search-client.ts)
const BUDGET_MS = 9000;
const HEDGE_MS = 2500;

// Wygrywa pierwsza dobra odpowiedź. Drugi serwer rusza dopiero po chwili lub po błędzie pierwszego,
// żeby zwykłe wyszukiwanie nie obciążało obu.
async function queryOverpass(query: string): Promise<OsmElement[]> {
  const done = new AbortController();
  const signal = AbortSignal.any([done.signal, AbortSignal.timeout(BUDGET_MS)]);
  let firstFailed = () => {};
  const failed = new Promise<void>(resolve => { firstFailed = resolve; });

  const ask = async (url: string, index: number) => {
    const reasons: string[] = [];
    if (index) await Promise.race([failed, new Promise(r => setTimeout(r, HEDGE_MS))]);
    for (let attempt = 0; attempt < 3 && !signal.aborted; attempt++) {
      // Przeciążenie zwykle odrzuca zapytanie od razu i mija po chwili
      if (attempt) await new Promise(r => setTimeout(r, 1500 * attempt));
      try { return await askServer(url, query, signal, HEADERS); }
      catch (e) { reasons.push(e instanceof Error ? e.message : String(e)); if (!index) firstFailed(); }
    }
    throw new Error(`${new URL(url).host}: ${reasons.join(', ')}`);
  };

  try { return await Promise.any(OVERPASS_URLS.map(ask)); }
  catch (e) { throw new Error((e as AggregateError).errors.map((x: Error) => x.message).join('; ')); }
  finally { done.abort(); }
}

// Po wygaśnięciu Next nadal oddaje ostatnią dobrą odpowiedź i odświeża ją w tle,
// więc awaria Overpass nie opróżnia już raz pobranej okolicy.
const cachedOverpass = unstable_cache(queryOverpass, ['overpass'], { revalidate: 6 * 3600 });

export async function fetchNearbyPlaces(
  lat: number, lon: number, radiusKm: number, textFilter: string
): Promise<SearchResult[]> {
  const elements = await cachedOverpass(areaQuery(lat, lon, radiusKm, textFilter));
  const { results, wikidataIds } = toResults(elements, lat, lon, radiusKm, textFilter);
  const images = await fetchWikidataImages([...wikidataIds.values()]);
  for (const [result, id] of wikidataIds) result.image = images[id];
  return results;
}
