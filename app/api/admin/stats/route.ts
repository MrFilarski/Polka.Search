import { NextRequest, NextResponse } from 'next/server';

function requireAdmin(req: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;
  return !!expected && req.headers.get('x-admin-password') === expected;
}

const APIS = [
  { name: 'Overpass API', url: 'overpass-api.de', check: 'https://overpass-api.de/api/status' },
  { name: 'Open-Meteo', url: 'api.open-meteo.com', check: 'https://api.open-meteo.com/v1/forecast?latitude=52.22&longitude=21.01&hourly=temperature_2m&forecast_days=1' },
  { name: 'Nominatim OSM', url: 'nominatim.openstreetmap.org', check: 'https://nominatim.openstreetmap.org/status.php' },
  { name: 'Wikipedia API', url: 'pl.wikipedia.org', check: 'https://pl.wikipedia.org/w/api.php?action=query&meta=siteinfo&format=json' },
  { name: 'Google News RSS', url: 'news.google.com', check: 'https://news.google.com/rss?hl=pl&gl=PL&ceid=PL:pl' },
];

export async function GET(req: NextRequest) {
  if (!requireAdmin(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const checks = await Promise.allSettled(APIS.map(a => fetch(a.check, {
    headers: { 'User-Agent': 'PolkaSearch/1.0 (https://polka-search.vercel.app)' },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  })));

  return NextResponse.json({
    apis: APIS.map(({ name, url }, i) => {
      const c = checks[i];
      return { name, url, status: c.status === 'fulfilled' && c.value.ok ? 'ok' : 'error' };
    }),
    deployment: {
      env: process.env.NODE_ENV,
      region: process.env.VERCEL_REGION ?? 'local',
      gitBranch: process.env.VERCEL_GIT_COMMIT_REF ?? 'develop',
      gitCommit: process.env.VERCEL_GIT_COMMIT_SHA?.substring(0, 7) ?? 'local',
      deployedAt: process.env.VERCEL_GIT_COMMIT_MESSAGE ?? 'dev server',
    },
  });
}
