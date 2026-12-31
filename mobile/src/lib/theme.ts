import { useColorScheme } from 'react-native';

const dark = { bg: '#0f0f0f', card: '#1a1a1a', text: '#f0f0f0', text2: '#9a9a9a', accent: '#ffffff', onAccent: '#0f0f0f', border: '#2a2a2a', open: '#34d399', closed: '#f87171', brand: '#e8003d' };
const light: typeof dark = { bg: '#f0f0f0', card: '#ffffff', text: '#111111', text2: '#555555', accent: '#e8003d', onAccent: '#ffffff', border: '#dddddd', open: '#047857', closed: '#b91c1c', brand: '#e8003d' };

export type Theme = typeof dark;
export const useTheme = (): Theme => (useColorScheme() === 'light' ? light : dark);
