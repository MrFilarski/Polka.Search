import { NextRequest, NextResponse } from 'next/server';
import { fetchNearby } from '@/lib/nearby';

const DEFAULT_LAT = 52.1741; // Mokotów, Warszawa
const DEFAULT_LON = 20.9962;
const DEFAULT_RADIUS = 0.8;

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = parseFloat(p.get('latitude') ?? String(DEFAULT_LAT));
  const lon = parseFloat(p.get('longitude') ?? String(DEFAULT_LON));
  const radius = parseFloat(p.get('radius') ?? String(DEFAULT_RADIUS));
  if (![lat, lon, radius].every(Number.isFinite)) {
    return NextResponse.json({ error: 'Nieprawidłowa lokalizacja' }, { status: 400 });
  }

  const { results, failed, reason } = await fetchNearby(lat, lon, radius, p.get('query') ?? '');
  if (failed && results.length === 0) {
    return NextResponse.json({ error: 'Źródło danych nie odpowiada', reason, placesFailed: !!reason }, { status: 502 });
  }
  return NextResponse.json({ results, placesFailed: !!reason });
}
