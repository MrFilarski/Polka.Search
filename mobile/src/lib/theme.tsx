import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { readJson, writeJson } from './storage';

// Kształty i styl elementów: to one, obok kolorów i kropek, odróżniają motywy
interface Shape {
  radius: number; control: number; line: number; lineStyle: 'solid' | 'dotted' | 'dashed';
  filledIcons: boolean; outlineButtons: boolean; upper: boolean; font?: string; dots: string[];
}
const shape: Shape = { radius: 12, control: 10, line: 1, lineStyle: 'solid', filledIcons: false, outlineButtons: false, upper: false, dots: ['#e8003d'] };
const serif = Platform.select({ ios: 'Georgia', default: 'serif' });
const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });

const dark = { ...shape, dark: true, bg: '#0f0f0f', card: '#1a1a1a', text: '#f0f0f0', text2: '#9a9a9a', accent: '#ffffff', onAccent: '#0f0f0f', border: '#2a2a2a', open: '#34d399', closed: '#f87171', brand: '#e8003d' };
export type Theme = typeof dark;
const light: Theme = { ...shape, dark: false, bg: '#f0f0f0', card: '#ffffff', text: '#111111', text2: '#555555', accent: '#e8003d', onAccent: '#ffffff', border: '#dddddd', open: '#047857', closed: '#b91c1c', brand: '#e8003d' };

// x, y, promień, kolor, a dla pierścienia także grubość linii
type Dot = [number, number, number, string, number?];
interface DotPattern { width: number; height: number; dots: Dot[] }

// Klasyczny układ polka dot: rzędy przesunięte o pół odstępu
const polka = (gap: number, r: number, color: string): DotPattern =>
  ({ width: gap, height: gap, dots: [[gap / 4, gap / 4, r, color], [gap * 3 / 4, gap * 3 / 4, r, color]] });

// Każdy motyw to inny wzór w kropki. Progi liczone od wszystkich zdobytych punktów;
// punktów się nie wydaje, więc motyw zostaje na zawsze.
// Na `brand` i na kropkach leży biały tekst: kontrast z każdym z nich co najmniej 4,5:1.
export const THEMES: { id: string; name: string; hint: string; points: number; colors: Theme | null; pattern: DotPattern }[] = [
  { id: 'classic', name: 'Klasyczna polka', hint: 'równe kropki', points: 0, colors: null, pattern: polka(36, 6, '#b8002f') },
  { id: 'poppy', name: 'Maczek', hint: 'drobne i gęste', points: 25, pattern: polka(14, 2.2, '#3f69d6'),
    colors: { ...dark, radius: 4, control: 4, line: 2, lineStyle: 'dotted', font: mono, dots: ['#93c5fd'], bg: '#0a111d', card: '#121d30', text2: '#9aaccb', border: '#21304a', accent: '#93c5fd', onAccent: '#0a111d', brand: '#1e3a8a' } },
  { id: 'peas', name: 'Grochy', hint: 'wielkie kropy', points: 50, pattern: polka(96, 22, '#15803d'),
    colors: { ...dark, radius: 28, control: 999, filledIcons: true, dots: ['#22c55e'], bg: '#0b1410', card: '#13211a', text2: '#9db5a7', border: '#22382c', accent: '#86efac', onAccent: '#0b1410', brand: '#14532d' } },
  { id: 'ladybird', name: 'Biedronka', hint: 'czarne na czerwonym', points: 100,
    pattern: { width: 110, height: 100, dots: [[24, 26, 15, '#1a0a0a'], [78, 20, 10, '#1a0a0a'], [58, 62, 17, '#1a0a0a'], [96, 78, 9, '#1a0a0a'], [14, 80, 11, '#1a0a0a']] },
    colors: { ...dark, radius: 20, control: 16, line: 3, filledIcons: true, dots: ['#f87171'], bg: '#140a0a', card: '#231313', text2: '#c9a3a3', border: '#3e2020', accent: '#fca5a5', onAccent: '#140a0a', brand: '#c81e1e' } },
  { id: 'confetti', name: 'Konfetti', hint: 'każda kropka inna', points: 200,
    pattern: { width: 120, height: 110, dots: [[18, 20, 9, '#be185d'], [52, 14, 5, '#0e7490'], [92, 28, 12, '#c2410c'], [34, 54, 13, '#0f766e'], [74, 60, 7, '#a21caf'], [106, 72, 5, '#15803d'], [16, 90, 6, '#c2410c'], [56, 94, 10, '#1d4ed8'], [94, 98, 8, '#be185d']] },
    colors: { ...dark, radius: 16, control: 999, filledIcons: true, dots: ['#f472b6', '#22d3ee', '#fb923c', '#a3e635', '#c084fc'], bg: '#100a1c', card: '#1b1230', text2: '#b3a3d3', border: '#33225a', accent: '#67e8f9', onAccent: '#100a1c', brand: '#3b1d6e' } },
  { id: 'rings', name: 'Bąbelki', hint: 'puste kółka', points: 350,
    pattern: { width: 90, height: 90, dots: [[22, 22, 15, '#0f766e', 3], [22, 22, 5, '#0f766e'], [67, 67, 18, '#0f766e', 3], [66, 20, 7, '#0f766e', 2], [20, 66, 9, '#0f766e', 2]] },
    colors: { ...dark, radius: 24, control: 999, line: 2, outlineButtons: true, dots: ['#5eead4'], bg: '#071314', card: '#0f2123', text2: '#93b8b9', border: '#1c393b', accent: '#5eead4', onAccent: '#071314', brand: '#134e4a' } },
  { id: 'gold', name: 'Złota Polka', hint: 'kropki, które rosną', points: 500,
    pattern: { width: 24, height: 144, dots: [2, 3, 4, 5.5, 7, 8.5, 8.5, 7, 5.5, 4, 3, 2].map((r, i): Dot => [i % 2 ? 18 : 6, 6 + i * 12, Math.min(r, 6), '#9a6a08']) },
    colors: { ...dark, radius: 2, control: 2, line: 1, upper: true, font: serif, dots: ['#fcd34d'], bg: '#14110a', card: '#211c10', text2: '#c2b48d', border: '#3d3419', accent: '#fcd34d', onAccent: '#14110a', brand: '#5f3a0a' } },
];

const LEVELS = [[0, 'Nowy sąsiad'], [25, 'Bywalec'], [100, 'Odkrywca'], [500, 'Legenda dzielnicy']] as const;
export const levelFor = (points: number) => LEVELS.filter(([min]) => points >= min).at(-1)![1];
export const nextTheme = (points: number) => THEMES.find(t => t.points > points);
export const unlockedBetween = (before: number, after: number) => THEMES.find(t => t.points > before && t.points <= after);

const KEY = 'theme-v1';
const Ctx = createContext<{ theme: Theme; id: string; choose: (id: string) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { readJson<string>(KEY).then(s => setId(s ?? 'classic')); }, []);
  if (id === null) return null;
  const theme = THEMES.find(t => t.id === id)?.colors ?? (system === 'light' ? light : dark);
  return <Ctx.Provider value={{ theme, id, choose: next => { setId(next); writeJson(KEY, next); } }}>{children}</Ctx.Provider>;
}

export function useThemeChoice() {
  const t = useContext(Ctx);
  if (!t) throw new Error('ThemeProvider missing');
  return t;
}
export const useTheme = (): Theme => useThemeChoice().theme;
