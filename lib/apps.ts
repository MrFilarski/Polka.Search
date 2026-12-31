// Jedna lista aplikacji dla menu na stronie i w telefonie
export const APPS = [
  { id: 'search', name: 'Search', text: 'Miejsca i wydarzenia w okolicy' },
  { id: 'notes', name: 'Notes', text: 'Szyfrowane notatki' },
  { id: 'calendar', name: 'Calendar', text: 'Szyfrowany kalendarz' },
  { id: 'drive', name: 'Drive', text: 'Szyfrowany dysk na pliki' },
  { id: 'chat', name: 'Chat', text: 'Szyfrowane rozmowy' },
] as const;
export type AppId = typeof APPS[number]['id'];
