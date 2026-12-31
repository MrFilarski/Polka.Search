import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { readJson, writeJson } from './storage';

const dark = { dark: true, bg: '#0f0f0f', card: '#1a1a1a', text: '#f0f0f0', text2: '#9a9a9a', accent: '#ffffff', onAccent: '#0f0f0f', border: '#2a2a2a', open: '#34d399', closed: '#f87171', brand: '#e8003d' };
export type Theme = typeof dark;
const light: Theme = { dark: false, bg: '#f0f0f0', card: '#ffffff', text: '#111111', text2: '#555555', accent: '#e8003d', onAccent: '#ffffff', border: '#dddddd', open: '#047857', closed: '#b91c1c', brand: '#e8003d' };

// Progi liczone od wszystkich zdobytych punktów. Punktów się nie wydaje, więc motyw zostaje na zawsze.
// `brand` jest tłem pod biały tekst: kontrast co najmniej 4,5:1.
export const THEMES: { id: string; name: string; points: number; colors: Theme | null }[] = [
  { id: 'classic', name: 'Klasyczny', points: 0, colors: null },
  { id: 'forest', name: 'Las Kabacki', points: 25, colors: { ...dark, bg: '#0b1410', card: '#13211a', text2: '#9db5a7', border: '#22382c', accent: '#86efac', onAccent: '#0b1410', brand: '#166534' } },
  { id: 'river', name: 'Wisła', points: 50, colors: { ...dark, bg: '#0a111d', card: '#121d30', text2: '#9aaccb', border: '#21304a', accent: '#93c5fd', onAccent: '#0a111d', brand: '#1d4ed8' } },
  { id: 'sunset', name: 'Zachód słońca', points: 100, colors: { ...dark, bg: '#190f0b', card: '#271813', text2: '#c9a999', border: '#40281f', accent: '#fdba74', onAccent: '#190f0b', brand: '#c2410c' } },
  { id: 'neon', name: 'Neony', points: 200, colors: { ...dark, bg: '#100a1c', card: '#1b1230', text2: '#b3a3d3', border: '#33225a', accent: '#67e8f9', onAccent: '#100a1c', brand: '#a21caf' } },
  { id: 'gold', name: 'Złota Polka', points: 500, colors: { ...dark, bg: '#14110a', card: '#211c10', text2: '#c2b48d', border: '#3d3419', accent: '#fcd34d', onAccent: '#14110a', brand: '#854d0e' } },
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
