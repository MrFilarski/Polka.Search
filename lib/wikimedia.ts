const HEADERS = { 'User-Agent': 'PolkaSearch/1.0 (https://polka-search.vercel.app)' };

export function commonsUrl(file: string, width = 640): string {
  const name = file.replace(/^File:/i, '').trim().replace(/ /g, '_');
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${width}`;
}

export async function fetchWikidataImages(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids)].filter(id => /^Q\d+$/.test(id)).slice(0, 50);
  if (!unique.length) return {};
  try {
    const params = new URLSearchParams({
      action: 'wbgetentities', ids: unique.join('|'), props: 'claims', format: 'json',
    });
    const res = await fetch(`https://www.wikidata.org/w/api.php?${params}`, {
      headers: HEADERS, next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return {};
    const data = await res.json();
    const out: Record<string, string> = {};
    for (const id of unique) {
      const file = data.entities?.[id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (typeof file === 'string') out[id] = commonsUrl(file);
    }
    return out;
  } catch {
    return {};
  }
}
