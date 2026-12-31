import { NextRequest } from 'next/server';
import { fetchLocalNews } from '@/lib/rss';

export async function GET(req: NextRequest) {
  const location = (req.nextUrl.searchParams.get('location') ?? 'Warszawa').slice(0, 100);
  return Response.json({ articles: await fetchLocalNews(location).catch(() => []) });
}
