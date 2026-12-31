import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import { DARK, LIGHT, THEMES, type ThemeColors } from '../../../lib/themes.ts';
import { readJson, writeJson } from './storage';

export { nextTheme, THEMES, unlockedBetween } from '../../../lib/themes.ts';

const FONTS = {
  serif: Platform.select({ ios: 'Georgia', default: 'serif' }),
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
};
export type Theme = Omit<ThemeColors, 'font'> & { font?: string };

const KEY = 'theme-v1';
const Ctx = createContext<{ theme: Theme; id: string; choose: (id: string) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [id, setId] = useState<string | null>(null);
  useEffect(() => { readJson<string>(KEY).then(s => setId(s ?? 'classic')); }, []);
  if (id === null) return null;
  const colors = THEMES.find(t => t.id === id)?.colors ?? (system === 'light' ? LIGHT : DARK);
  const theme: Theme = { ...colors, font: colors.font && FONTS[colors.font] };
  return <Ctx.Provider value={{ theme, id, choose: next => { setId(next); writeJson(KEY, next); } }}>{children}</Ctx.Provider>;
}

export function useThemeChoice() {
  const t = useContext(Ctx);
  if (!t) throw new Error('ThemeProvider missing');
  return t;
}
export const useTheme = (): Theme => useThemeChoice().theme;
