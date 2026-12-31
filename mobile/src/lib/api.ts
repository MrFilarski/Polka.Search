const API = process.env.EXPO_PUBLIC_API_URL || 'https://polka-search.vercel.app';

export interface Place {
  type: 'Business' | 'Event';
  name: string; description: string; category: string; address: string; distance: number;
  eventDate?: string; tags: string[]; image?: string; lat?: number; lon?: number;
  osmId?: string; phone?: string; website?: string; isOpen?: boolean; hoursToday?: string;
}
export interface Article { title: string; link: string; source: string }
export interface Coords { lat: number; lon: number; label: string }

export const DEFAULT_COORDS: Coords = { lat: 52.1741, lon: 20.9962, label: 'Mokotów, Warszawa' };

export const CATEGORIES = [
  ['Odkryj', ''], ['Usługi', 'uslugi'], ['Jedzenie', 'jedzenie'], ['Kawiarnie', 'kawiarnia'], ['Bary', 'bar'], ['Sklepy', 'sklep'],
  ['Kultura', 'muzeum'], ['Eventy', 'event'], ['Fitness', 'fitness'], ['Parki', 'park'], ['Zdrowie', 'zdrowie'],
  ['Transport', 'transport'], ['Hotele', 'hotel'], ['Rozrywka', 'rozrywka'],
] as const;

async function getJson(url: string, headers?: Record<string, string>) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
}

export async function searchPlaces(c: Coords, query: string, radius: number): Promise<Place[]> {
  const q = new URLSearchParams({ latitude: String(c.lat), longitude: String(c.lon), radius: String(radius), query });
  return (await getJson(`${API}/api/search?${q}`)).results;
}

export interface Board { events: Place[] | null; culture: Article[]; news: Article[] }

export async function getBoard(c: Coords): Promise<Board> {
  // Bez nazwy okolicy pytamy o ogólne wiadomości z Polski
  const location = c.label === 'Twoja okolica' ? 'Polska' : c.label;
  const q = new URLSearchParams({ latitude: String(c.lat), longitude: String(c.lon), location });
  try {
    return await getJson(`${API}/api/board?${q}`);
  } catch (e) {
    // Starsza wersja strony nie ma jeszcze tablicy, ale ma wiadomości
    if (!(e instanceof Error) || e.message !== 'HTTP 404') throw e;
    const { articles } = await getJson(`${API}/api/news?location=${encodeURIComponent(location)}`);
    return { events: null, culture: [], news: articles };
  }
}

export async function getTemperature(c: Coords): Promise<number> {
  const d = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m`);
  return Math.round(d.current.temperature_2m);
}

export async function geocode(text: string): Promise<Coords | null> {
  const q = new URLSearchParams({ q: text, format: 'json', limit: '1', 'accept-language': 'pl' });
  const [hit] = await getJson(`https://nominatim.openstreetmap.org/search?${q}`, { 'User-Agent': 'PolkaSearchMobile/0.1 (https://polka-search.vercel.app)' });
  return hit ? { lat: Number(hit.lat), lon: Number(hit.lon), label: hit.display_name.split(',').slice(0, 2).join(',') } : null;
}
