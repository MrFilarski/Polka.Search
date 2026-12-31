import { NextRequest, NextResponse } from 'next/server';
import { fetchLocalNews, fetchWarsawCulture } from '@/lib/rss';
import { fetchUpcomingEvents } from '@/lib/ticketmaster';

// Tablica „Co się dzieje”: wydarzenia z datą, kultura i wiadomości w jednym zapytaniu
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = parseFloat(p.get('latitude') ?? '52.1741');
  const lon = parseFloat(p.get('longitude') ?? '20.9962');
  const location = (p.get('location') ?? 'Warszawa').slice(0, 100);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: 'Nieprawidłowa lokalizacja' }, { status: 400 });
  }
  const [events, culture, news] = await Promise.allSettled([
    fetchUpcomingEvents(lat, lon), fetchWarsawCulture(lat, lon), fetchLocalNews(location),
  ]);
  return NextResponse.json({
    // null = źródło niedostępne, co znaczy co innego niż „nic się nie dzieje”
    events: events.status === 'fulfilled' ? events.value : null,
    culture: culture.status === 'fulfilled' ? culture.value : [],
    news: news.status === 'fulfilled' ? news.value : [],
  });
}
