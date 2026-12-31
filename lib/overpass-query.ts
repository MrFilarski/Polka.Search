// Część wspólna serwera i przeglądarki: zapytanie do Overpass i zamiana odpowiedzi na listę miejsc
import type { SearchResult } from './types';
import { parseOpeningHours, warsawNow } from './opening-hours';
import { commonsUrl } from './wikimedia';
import { matchesText } from './text-match';

const CATEGORY_MAP: Record<string, string> = {
  restaurant: 'Restauracja', cafe: 'Kawiarnia', bar: 'Bar',
  pub: 'Pub', fast_food: 'Fast Food', food_court: 'Food Court',
  gym: 'Siłownia', fitness_centre: 'Fitness', sports_centre: 'Sport',
  cinema: 'Kino', theatre: 'Teatr', nightclub: 'Klub nocny',
  library: 'Biblioteka', bank: 'Bank', pharmacy: 'Apteka',
  hospital: 'Szpital', clinic: 'Klinika', dentist: 'Dentysta',
  hotel: 'Hotel', hostel: 'Hostel', supermarket: 'Supermarket',
  marketplace: 'Targ', market: 'Targ', convenience: 'Sklep',
  bakery: 'Piekarnia', butcher: 'Rzeźnik', clothes: 'Odzież',
  books: 'Księgarnia', electronics: 'Elektronika', hairdresser: 'Fryzjer',
  beauty: 'Salon piękności', florist: 'Kwiaciarnia', bicycle: 'Rower',
  museum: 'Muzeum', gallery: 'Galeria', place_of_worship: 'Kościół',
  park: 'Park', playground: 'Plac zabaw', garden: 'Ogród',
  school: 'Szkoła', kindergarten: 'Przedszkole', university: 'Uczelnia', college: 'Uczelnia',
  doctors: 'Lekarz', veterinary: 'Weterynarz', post_office: 'Poczta', bus_stop: 'Przystanek',
  tram_stop: 'Przystanek tramwajowy', station: 'Stacja', halt: 'Stacja', bus_station: 'Dworzec autobusowy',
  swimming_pool: 'Basen', pitch: 'Boisko', stadium: 'Stadion', attraction: 'Atrakcja',
  arts_centre: 'Centrum kultury', viewpoint: 'Punkt widokowy', ice_cream: 'Lodziarnia',
};

function getCategory(tags: Record<string, string>): string {
  for (const key of ['amenity', 'shop', 'leisure', 'tourism', 'healthcare', 'office', 'craft', 'railway', 'highway']) {
    const val = tags[key];
    if (val && CATEGORY_MAP[val]) return CATEGORY_MAP[val];
    if (val) return val.replace(/_/g, ' ');
  }
  return 'Miejsce';
}

function getTags(tags: Record<string, string>): string[] {
  const out: string[] = [];
  if (tags.cuisine) out.push(...tags.cuisine.split(';').map(s => s.trim()));
  if (tags.amenity) out.push(tags.amenity.replace(/_/g, ' '));
  if (tags.shop) out.push(tags.shop.replace(/_/g, ' '));
  if (tags.leisure) out.push(tags.leisure.replace(/_/g, ' '));
  return out.slice(0, 5);
}

function buildAddress(tags: Record<string, string>): string {
  const parts = [];
  if (tags['addr:street']) {
    parts.push(tags['addr:street'] + (tags['addr:housenumber'] ? ' ' + tags['addr:housenumber'] : ''));
  }
  if (tags['addr:city']) parts.push(tags['addr:city']);
  return parts.join(', ') || 'Brak adresu w OpenStreetMap';
}

function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

type Rule = [key: string, values?: string];

// Klucze = pole `filter` zakładek w SearchPage
const FILTERS: Record<string, Rule[]> = {
  '': [
    ['amenity', 'restaurant|cafe|bar|pub|fast_food|cinema|theatre|pharmacy|library|nightclub|dentist|doctors|clinic|bank|post_office|veterinary'],
    ['shop', 'supermarket|convenience|clothes|electronics|books|sports|bakery|florist|hairdresser|beauty|optician|bicycle|confectionery|laundry|dry_cleaning|tailor'],
    ['tourism', 'museum|gallery|attraction|hotel|hostel|viewpoint'],
    ['leisure', 'fitness_centre|sports_centre|park'],
    ['craft'],
  ],
  teraz: [['amenity', 'restaurant|cafe|fast_food|food_court|ice_cream|pharmacy'], ['shop', 'supermarket|convenience|bakery']],
  jedzenie: [['amenity', 'restaurant|cafe|fast_food|food_court|ice_cream'], ['shop', 'bakery|confectionery']],
  bar: [['amenity', 'bar|pub|nightclub']],
  fitness: [['leisure', 'fitness_centre|sports_centre|swimming_pool']],
  sklep: [['shop']],
  muzeum: [['amenity', 'cinema|theatre|arts_centre|library'], ['tourism', 'museum|gallery|attraction']],
  kawiarnia: [['amenity', 'cafe']],
  park: [['leisure', 'park|garden|playground']],
  zdrowie: [['amenity', 'pharmacy|hospital|clinic|doctors|dentist'], ['healthcare']],
  transport: [['highway', 'bus_stop'], ['railway', 'station|halt|tram_stop'], ['amenity', 'bus_station']],
  hotel: [['tourism', 'hotel|hostel|guest_house|apartment|motel']],
  edukacja: [['amenity', 'school|kindergarten|university|college|library|language_school']],
  sport: [['leisure', 'sports_centre|stadium|pitch|swimming_pool|fitness_centre'], ['shop', 'sports']],
  uslugi: [['amenity', 'bank|post_office|veterinary'], ['shop', 'hairdresser|beauty|laundry|dry_cleaning|tailor|optician'], ['craft']],
  rozrywka: [['amenity', 'cinema|theatre|nightclub|casino'], ['leisure', 'bowling_alley|escape_game|amusement_arcade|water_park'], ['tourism', 'zoo|theme_park']],
};

const EVERYTHING: Rule[] = [
  ['amenity'], ['shop'], ['tourism'], ['leisure'], ['craft'], ['healthcare'],
  ['highway', 'bus_stop'], ['railway', 'station|halt|tram_stop'],
];

const matches = (tags: Record<string, string>, rules: Rule[]) =>
  rules.some(([key, values]) => tags[key] && (!values || values.split('|').includes(tags[key])));

function buildQuery(lat: number, lon: number, radiusM: number, rules: Rule[]): string {
  const around = `(around:${radiusM},${lat},${lon})`;
  const parts = rules.map(([key, values]) =>
    `  nwr["name"]["${key}"${values ? `~"^(${values})$"` : ''}]${around};`);
  return `[out:json][timeout:15];\n(\n${parts.join('\n')}\n);\nout center tags 3000;`;
}

// Filtr spoza listy zakładek to hasło wpisane w wyszukiwarce
const isText = (filter: string) => !Object.hasOwn(FILTERS, filter);

export interface OsmElement {
  type: string; id: number; lat?: number; lon?: number;
  center?: { lat: number; lon: number }; tags?: Record<string, string>;
}

export async function askServer(url: string, query: string, signal: AbortSignal, headers?: Record<string, string>): Promise<OsmElement[]> {
  const res = await fetch(url, {
    method: 'POST',
    body: 'data=' + encodeURIComponent(query),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    signal,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  // Przeciążony serwer potrafi odpowiedzieć 200 z niepełną listą i opisem błędu w `remark`
  if (data.remark) throw new Error('niepełna odpowiedź');
  return data.elements ?? [];
}

// Siatka ok. 200 m: sąsiednie położenia trafiają w ten sam wpis,
// a serwery OSM nie dostają dokładnej pozycji użytkownika.
const snap = (deg: number) => Number((Math.round(deg / 0.002) * 0.002).toFixed(3));
const SNAP_MARGIN_M = 150;

export function areaQuery(lat: number, lon: number, radiusKm: number, textFilter: string): string {
  const radiusM = Math.min(radiusKm * 1000, 5000);
  // Jedno zapytanie obsługuje wszystkie zakładki; większy obszar przekroczyłby limit cache (2 MB)
  return buildQuery(snap(lat), snap(lon), radiusM + SNAP_MARGIN_M,
    radiusKm <= 1 ? EVERYTHING : isText(textFilter) ? FILTERS[''] : FILTERS[textFilter]);
}

export function toResults(
  elements: OsmElement[], lat: number, lon: number, radiusKm: number, textFilter: string
): { results: SearchResult[]; wikidataIds: Map<SearchResult, string> } {
  const text = isText(textFilter);
  const rules = text ? EVERYTHING : FILTERS[textFilter];
  const now = warsawNow();
  const wikidataIds = new Map<SearchResult, string>();

  const seen = new Set<string>();
  const results: SearchResult[] = [];

  for (const el of elements) {
    const tags: Record<string, string> = el.tags ?? {};
    const name: string = tags.name;
    if (!name || !matches(tags, rules)) continue;

    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (!elLat || !elLon) continue;

    const distance = haversine(lat, lon, elLat, elLon);
    if (distance > radiusKm * 1.05) continue;

    const category = getCategory(tags);
    if (text && !matchesText(textFilter, [name, category, tags.cuisine, tags.brand])) continue;
    const address = buildAddress(tags);
    const elTags = getTags(tags);

    const result: SearchResult = {
      type: 'Business',
      name,
      description: tags.cuisine ? `${category} · ${tags.cuisine.split(';')[0].trim()}` : category,
      category,
      address,
      distance,
      tags: elTags,
      image: /^File:/i.test(tags.wikimedia_commons ?? '') ? commonsUrl(tags.wikimedia_commons) : undefined,
      osmId: `${el.type}/${el.id}`,
      lat: elLat,
      lon: elLon,
      phone: (tags.phone ?? tags['contact:phone'])?.split(';')[0].trim(),
      website: [tags.website, tags['contact:website']].find(u => URL.canParse(u ?? '') && /^https?:/i.test(u)),
      openingHours: tags.opening_hours,
      ...parseOpeningHours(tags.opening_hours, elLat, elLon, now),
    };
    // Przed deduplikacją, żeby zamknięty bliższy sklep sieci nie ukrył otwartego dalszego
    if (textFilter === 'teraz' && !result.isOpen) continue;
    results.push(result);
    if (!result.image && tags.wikidata) wikidataIds.set(result, tags.wikidata);
  }

  // Najbliższy lokal danej sieci wygrywa, więc deduplikacja dopiero po sortowaniu
  const unique = results.sort((a, b) => a.distance - b.distance).filter(r => {
    const key = r.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { results: unique, wikidataIds };
}
