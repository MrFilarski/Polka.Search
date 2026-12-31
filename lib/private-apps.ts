// Prywatne aplikacje ze wspólnym hasłem. `name` to biernik do zdania „Otwórz …”.
export const PRIVATE_APPS: Record<string, { app: string; name: string }> = {
  '/notes': { app: 'Notes', name: 'notatki' },
  '/calendar': { app: 'Calendar', name: 'kalendarz' },
  '/drive': { app: 'Drive', name: 'dysk' },
};
