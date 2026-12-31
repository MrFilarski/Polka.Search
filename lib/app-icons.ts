import type { AppId } from './apps.ts';

// Znaki aplikacji w polu 64×64, wspólne dla strony, telefonu i plików PNG (scripts/icons.ts).
// `shape` jest biały, a `dots` ma kolor marki i leży na nim: każda aplikacja to jeden prosty kształt i kropki.
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;

export interface AppIcon { shape: string; dots: string; core?: string }
// `drive` i `pass` mają znak, zanim trafią do APPS
export const APP_ICONS: Record<AppId | 'drive' | 'pass', AppIcon> = {
  search: { shape: `${dot(28.5, 28.5, 14.5)}M36.3 40.5l8 8a3 3 0 0 0 4.2-4.2l-8-8a3 3 0 0 0-4.2 4.2z`, dots: dot(28.5, 28.5, 9), core: dot(28.5, 28.5, 4.5) },
  notes: { shape: 'M22 14h13l12 12v20a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V18a4 4 0 0 1 4-4z', dots: `${dot(25.5, 31, 2.8)}${box(31, 28.8, 10.5, 4.4, 2.2)}${dot(25.5, 40.5, 2.8)}${box(31, 38.3, 10.5, 4.4, 2.2)}` },
  calendar: { shape: `${box(15, 18, 34, 31, 6)}${box(21, 13, 5, 10, 2.5)}${box(38, 13, 5, 10, 2.5)}`, dots: [30.5, 40.5].flatMap(y => [23, 32, 41].map(x => dot(x, y, 3))).join('') },
  chat: { shape: `${box(14, 16, 36, 27, 11)}M21 38h13l-10.5 11.6a1.5 1.5 0 0 1-2.5-1.1z`, dots: [23, 32, 41].map(x => dot(x, 29.5, 3)).join('') },
  drive: { shape: `${box(13.8, 26.8, 19.4, 19.4, 9.7)}${box(23.6, 18.6, 22.8, 22.8, 11.4)}${box(35.5, 29.4, 16.8, 16.8, 8.4)}${box(23, 30, 21, 16.2, 0)}`, dots: dot(33, 36, 4.5) },
  pass: { shape: `${box(16, 28, 32, 22, 6)}M21 32v-7a11 11 0 0 1 22 0v7h-6v-7a5 5 0 0 0-10 0v7z`, dots: dot(32, 39, 4.5) },
};

export const iconFile = (id: string, kind: '192' | '512' | 'maskable-512') => `/icons/${id}-${kind}.png`;
// Pole `icons` w metadata strony danej aplikacji
export const pageIcons = (id: 'search' | 'notes' | 'calendar' | 'drive') => ({
  icon: [{ url: `/icons/${id}.svg`, type: 'image/svg+xml' }, { url: iconFile(id, '192'), sizes: '192x192', type: 'image/png' }],
  apple: [{ url: iconFile(id, 'maskable-512'), sizes: '512x512', type: 'image/png' }],
});
