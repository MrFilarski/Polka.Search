// Rysuje pliki ikon z lib/app-icons.ts: `node scripts/icons.ts`.
// Z podanym folderem zapisuje tam cały zestaw, razem z aplikacjami spoza strony.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { APP_ICONS } from '../lib/app-icons.ts';

const RED = '#e8003d';
const DOTS = [[8, 8], [40, 8], [56, 24], [8, 40], [24, 56], [56, 56]]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#b8002f"/>`).join('');
const svg = (body: string, view = '0 0 64 64') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}">${body}</svg>`;
const mark = (id: keyof typeof APP_ICONS) => {
  const { shape, dots, core } = APP_ICONS[id];
  return `<path fill="#fff" d="${shape}"/><path fill="${RED}" d="${dots}"/>${core ? `<path fill="#fff" d="${core}"/>` : ''}`;
};
const tile = (rx: number) => `<rect width="64" height="64" rx="${rx}" fill="${RED}"/>`;
const png = (source: string, size: number, path: string) =>
  sharp(Buffer.from(source), { density: 72 * size / 64 }).resize(size, size).png({ compressionLevel: 9 }).toFile(path);

const target = process.argv[2];
const out = target ?? 'public/icons';
const ids = target ? Object.keys(APP_ICONS) as (keyof typeof APP_ICONS)[] : ['search', 'notes', 'calendar', 'drive'] as const;
await mkdir(out, { recursive: true });
await Promise.all(ids.flatMap(id => [
  // W karcie przeglądarki ikona ma 16 px, więc znak jest większy i bez kropek w tle
  writeFile(`${out}/${id}.svg`, svg(`<rect x="9" y="9" width="46" height="46" rx="10" fill="${RED}"/>${mark(id)}`, '9 9 46 46')),
  png(svg(tile(15) + DOTS + mark(id)), 192, `${out}/${id}-192.png`),
  png(svg(tile(15) + DOTS + mark(id)), 512, `${out}/${id}-512.png`),
  png(svg(tile(0) + DOTS + mark(id)), 512, `${out}/${id}-maskable-512.png`),
]));

if (!target) {
  // Android przycina ikonę do środkowych 66 ze 108 jednostek, stąd mniejszy znak
  const small = (body: string) => `<g transform="translate(32 32) scale(.8) translate(-32 -32)">${body}</g>`;
  const { shape, dots, core } = APP_ICONS.search;
  const holes = `<mask id="m"><path fill="#fff" d="${shape}"/><path d="${dots}"/><path fill="#fff" d="${core}"/></mask><rect width="64" height="64" fill="#fff" mask="url(#m)"/>`;
  await Promise.all([
    png(svg(tile(0) + DOTS + mark('search')), 1024, 'mobile/assets/icon.png'),
    png(svg(small(mark('search'))), 1024, 'mobile/assets/icon-foreground.png'),
    png(svg(tile(0) + DOTS), 1024, 'mobile/assets/icon-background.png'),
    png(svg(small(holes)), 1024, 'mobile/assets/icon-monochrome.png'),
  ]);
}
