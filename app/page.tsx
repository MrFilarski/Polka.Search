import { Suspense } from 'react';
import type { Locale } from '@/lib/i18n';
import { fetchNearby } from '@/lib/nearby';
import SearchPage from '@/components/SearchPage';

// Domyślna lokalizacja — Mokotów, Warszawa
const DEFAULT_LAT = 52.1741;
const DEFAULT_LON = 20.9962;
const DEFAULT_RADIUS = 0.8;

interface Props {
  searchParams: Promise<{ query?: string; latitude?: string; longitude?: string; radius?: string; lang?: string }>;
}

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const locale = (['en', 'pl', 'uk'].includes(params.lang ?? '') ? params.lang : 'pl') as Locale;

  const lat = parseFloat(params.latitude ?? String(DEFAULT_LAT));
  const lon = parseFloat(params.longitude ?? String(DEFAULT_LON));
  const radius = parseFloat(params.radius ?? String(DEFAULT_RADIUS));
  const query = params.query ?? '';

  const { results, failed } = await fetchNearby(lat, lon, radius, query);

  return (
    <Suspense>
      <SearchPage
        initialResults={results}
        initialFailed={failed && results.length === 0}
        locale={locale}
        defaultLat={lat}
        defaultLon={lon}
        defaultRadius={radius}
      />
    </Suspense>
  );
}
