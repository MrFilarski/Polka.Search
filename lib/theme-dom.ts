import { LIGHT, DARK, THEMES } from './themes';

// Klasyczny motyw ma na stronie dwie wersje; wartości 'dark' i 'light' były w localStorage, zanim doszły pozostałe
export const CHOICES = [
  { id: 'dark', name: 'Klasyczna ciemna', brand: DARK.brand, bg: DARK.bg },
  { id: 'light', name: 'Klasyczna jasna', brand: LIGHT.brand, bg: LIGHT.bg },
  ...THEMES.flatMap(t => (t.colors ? [{ id: t.id, name: t.name, brand: t.colors.brand, bg: t.colors.bg }] : [])),
];

export const THEME_EVENT = 'polka-theme';

// Tekst funkcji trafia też do <head> (layout.tsx) i działa przed pierwszym rysowaniem,
// więc nie może używać niczego spoza siebie
export function applyStoredTheme() {
  const root = document.documentElement;
  const id = location.pathname.startsWith('/admin') ? 'dark' : localStorage.getItem('theme') ?? 'dark';
  root.classList.toggle('light-theme', id === 'light');
  root.dataset.theme = id;
}

export function chooseTheme(id: string) {
  localStorage.setItem('theme', id);
  applyStoredTheme();
  window.dispatchEvent(new Event(THEME_EVENT));
}
