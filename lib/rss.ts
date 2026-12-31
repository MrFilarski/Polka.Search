export interface Article { title: string; link: string; pubDate: string; source: string }

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', bdquo: '„', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', oacute: 'ó' };
const decode = (s: string) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, code: string) => {
  if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all;
  const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
});
const clean = (s: string) =>
  decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')).trim();

async function fetchRss(url: string, limit: number, fallbackSource = ''): Promise<Article[]> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'PolkaSearch/1.0 (https://polka-search.vercel.app)' },
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`RSS error: ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<item[^>]*>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const get = (tag: string) => clean(item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '');
    return { title: get('title'), link: get('link'), pubDate: get('pubDate'), source: get('source') || fallbackSource };
  }).filter(a => a.title && /^https?:\/\//.test(a.link)).slice(0, limit);
}

export function fetchLocalNews(location: string): Promise<Article[]> {
  const q = encodeURIComponent(`${location} when:3d`);
  return fetchRss(`https://news.google.com/rss/search?q=${q}&hl=pl&gl=PL&ceid=PL:pl`, 8);
}

// Kanał RSS PIK obejmuje tylko Warszawę i nie podaje dat wydarzeń,
// więc pokazujemy sam tytuł z odnośnikiem do źródła.
export function fetchWarsawCulture(lat: number, lon: number): Promise<Article[]> {
  const km = Math.hypot((lat - 52.23) * 111, (lon - 21.01) * 68);
  if (km > 25) return Promise.resolve([]);
  return fetchRss('https://pik.warszawa.pl/feed/', 6, 'PIK Warszawa');
}
