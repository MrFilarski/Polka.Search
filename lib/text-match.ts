// Dopasowanie wpisanego hasła do miejsca. Nie zależy od źródła danych.
const normalize = (s: string) =>
  s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/\p{M}/gu, '');

const words = (s: string) => normalize(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Bez ostatniej litery „apteki” pasuje do „Apteka”, a „restauracje” do „Restauracja”
const stem = (word: string) => (word.length >= 5 ? word.slice(0, -1) : word);

export function matchesText(text: string, fields: (string | undefined)[]): boolean {
  const wanted = words(text).map(stem);
  const present = words(fields.filter(Boolean).join(' '));
  return wanted.length > 0 && wanted.every(w => present.some(p => p.startsWith(w)));
}
