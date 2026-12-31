// Wspólny wygląd wszystkich aplikacji Polka: strony (przez zmienne CSS) i telefonu (mobile/src/lib/theme.tsx)
export interface ThemeColors {
  dark: boolean; bg: string; card: string; text: string; text2: string; accent: string; onAccent: string; border: string;
  open: string; closed: string; brand: string;
  // Kształty i styl elementów: to one, obok kolorów i kropek, odróżniają motywy
  radius: number; control: number; line: number; lineStyle: 'solid' | 'dotted' | 'dashed';
  filledIcons: boolean; outlineButtons: boolean; upper: boolean; font?: 'mono' | 'serif'; dots: string[];
}

const shape = { radius: 12, control: 10, line: 1, lineStyle: 'solid', filledIcons: false, outlineButtons: false, upper: false, dots: ['#e8003d'] } as const;
export const DARK: ThemeColors = { ...shape, dots: [...shape.dots], dark: true, bg: '#0f0f0f', card: '#1a1a1a', text: '#f0f0f0', text2: '#9a9a9a', accent: '#ffffff', onAccent: '#0f0f0f', border: '#2a2a2a', open: '#34d399', closed: '#f87171', brand: '#e8003d' };
export const LIGHT: ThemeColors = { ...DARK, dark: false, bg: '#f0f0f0', card: '#ffffff', text: '#111111', text2: '#555555', accent: '#e8003d', onAccent: '#ffffff', border: '#dddddd', open: '#047857', closed: '#b91c1c' };

// x, y, promień, kolor, a dla pierścienia także grubość linii
export type Dot = [number, number, number, string, number?];
export interface DotPattern { width: number; height: number; dots: Dot[] }

// Klasyczny układ polka dot: rzędy przesunięte o pół odstępu
const polka = (gap: number, r: number, color: string): DotPattern =>
  ({ width: gap, height: gap, dots: [[gap / 4, gap / 4, r, color], [gap * 3 / 4, gap * 3 / 4, r, color]] });

// Każdy motyw to inny wzór w kropki. Progi liczone od wszystkich zdobytych punktów;
// punktów się nie wydaje, więc motyw zostaje na zawsze.
// Na `brand` i na kropkach leży biały tekst: kontrast z każdym z nich co najmniej 4,5:1.
export const THEMES: { id: string; name: string; hint: string; points: number; colors: ThemeColors | null; pattern: DotPattern }[] = [
  { id: 'classic', name: 'Klasyczna polka', hint: 'równe kropki', points: 0, colors: null, pattern: polka(36, 6, '#b8002f') },
  { id: 'poppy', name: 'Maczek', hint: 'drobne i gęste', points: 25, pattern: polka(14, 2.2, '#3f69d6'),
    colors: { ...DARK, radius: 4, control: 4, line: 2, lineStyle: 'dotted', font: 'mono', dots: ['#93c5fd'], bg: '#0a111d', card: '#121d30', text2: '#9aaccb', border: '#21304a', accent: '#93c5fd', onAccent: '#0a111d', brand: '#1e3a8a' } },
  { id: 'peas', name: 'Grochy', hint: 'wielkie kropy', points: 50, pattern: polka(96, 22, '#15803d'),
    colors: { ...DARK, radius: 28, control: 999, filledIcons: true, dots: ['#22c55e'], bg: '#0b1410', card: '#13211a', text2: '#9db5a7', border: '#22382c', accent: '#86efac', onAccent: '#0b1410', brand: '#14532d' } },
  { id: 'ladybird', name: 'Biedronka', hint: 'czarne na czerwonym', points: 100,
    pattern: { width: 110, height: 100, dots: [[24, 26, 15, '#1a0a0a'], [78, 20, 10, '#1a0a0a'], [58, 62, 17, '#1a0a0a'], [96, 78, 9, '#1a0a0a'], [14, 80, 11, '#1a0a0a']] },
    colors: { ...DARK, radius: 20, control: 16, line: 3, filledIcons: true, dots: ['#f87171'], bg: '#140a0a', card: '#231313', text2: '#c9a3a3', border: '#3e2020', accent: '#fca5a5', onAccent: '#140a0a', brand: '#c81e1e' } },
  { id: 'confetti', name: 'Konfetti', hint: 'każda kropka inna', points: 200,
    pattern: { width: 120, height: 110, dots: [[18, 20, 9, '#be185d'], [52, 14, 5, '#0e7490'], [92, 28, 12, '#c2410c'], [34, 54, 13, '#0f766e'], [74, 60, 7, '#a21caf'], [106, 72, 5, '#15803d'], [16, 90, 6, '#c2410c'], [56, 94, 10, '#1d4ed8'], [94, 98, 8, '#be185d']] },
    colors: { ...DARK, radius: 16, control: 999, filledIcons: true, dots: ['#f472b6', '#22d3ee', '#fb923c', '#a3e635', '#c084fc'], bg: '#100a1c', card: '#1b1230', text2: '#b3a3d3', border: '#33225a', accent: '#67e8f9', onAccent: '#100a1c', brand: '#3b1d6e' } },
  { id: 'rings', name: 'Bąbelki', hint: 'puste kółka', points: 350,
    pattern: { width: 90, height: 90, dots: [[22, 22, 15, '#0f766e', 3], [22, 22, 5, '#0f766e'], [67, 67, 18, '#0f766e', 3], [66, 20, 7, '#0f766e', 2], [20, 66, 9, '#0f766e', 2]] },
    colors: { ...DARK, radius: 24, control: 999, line: 2, outlineButtons: true, dots: ['#5eead4'], bg: '#071314', card: '#0f2123', text2: '#93b8b9', border: '#1c393b', accent: '#5eead4', onAccent: '#071314', brand: '#134e4a' } },
  { id: 'gold', name: 'Złota Polka', hint: 'kropki, które rosną', points: 500,
    pattern: { width: 24, height: 144, dots: [2, 3, 4, 5.5, 7, 8.5, 8.5, 7, 5.5, 4, 3, 2].map((r, i): Dot => [i % 2 ? 18 : 6, 6 + i * 12, Math.min(r, 6), '#9a6a08']) },
    colors: { ...DARK, radius: 2, control: 2, line: 1, upper: true, font: 'serif', dots: ['#fcd34d'], bg: '#14110a', card: '#211c10', text2: '#c2b48d', border: '#3d3419', accent: '#fcd34d', onAccent: '#14110a', brand: '#5f3a0a' } },
];

export const nextTheme = (points: number) => THEMES.find(t => t.points > points);
export const unlockedBetween = (before: number, after: number) => THEMES.find(t => t.points > before && t.points <= after);

const FONTS = { mono: 'var(--font-mono), monospace', serif: "Georgia, 'Times New Roman', serif" };

const svgDots = ({ width, height, dots }: DotPattern) => {
  const circles = dots.map(([x, y, r, color, ring]) =>
    `<circle cx='${x}' cy='${y}' r='${r}' ${ring ? `fill='none' stroke='${color}' stroke-width='${ring}'` : `fill='${color}'`}/>`).join('');
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'>${circles}</svg>`)}")`;
};

const cssVars = (c: ThemeColors, pattern: DotPattern) => Object.entries({
  bg: c.bg, bg2: c.card, bg3: c.card, text: c.text, text2: c.text2,
  accent: c.accent, accent2: c.accent, 'on-accent': c.onAccent,
  'accent-glow': `color-mix(in srgb, ${c.accent} 18%, transparent)`,
  'dot-color': [1, 3, 5].map(i => parseInt(c.dots[0].slice(i, i + 2), 16)).join(','),
  border: c.border, 'glass-bg': c.card, 'glass-border': c.border, 'glass-blur': 'none',
  brand: c.brand, 'brand-dots': svgDots(pattern),
  'card-radius': `${c.radius}px`, 'control-radius': `${c.control}px`, line: `${c.line}px`, 'line-style': c.lineStyle,
  'button-bg': c.outlineButtons ? 'transparent' : c.accent, 'button-text': c.outlineButtons ? c.accent : c.onAccent,
  'font-heading': c.font ? FONTS[c.font] : 'inherit', 'heading-case': c.upper ? 'uppercase' : 'none',
}).map(([name, value]) => `--${name}:${value}`).join(';');

// Klasyczny motyw, ciemny i jasny, ma swoje zmienne w globals.css
export const themesCss = () => THEMES.map(t => t.colors
  // Powtórzony atrybut podnosi wagę reguły ponad :root z globals.css, niezależnie od kolejności
  ? `[data-theme='${t.id}'][data-theme]{${cssVars(t.colors, t.pattern)}}`
  : `:root,[data-theme='${t.id}']{--brand-dots:${svgDots(t.pattern)}}`).join('\n');
