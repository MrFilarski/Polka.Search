export interface Waiting { last_message: number | null; last_invite: string | null }

// Powiadamia raz o każdej nowości. Bez nazwisk i treści, bo powiadomienie widać na zablokowanym ekranie.
export function alertFor(seen: Waiting | null, now: Waiting): string | null {
  const message = (now.last_message ?? 0) > (seen?.last_message ?? 0);
  const invite = (now.last_invite ?? '') > (seen?.last_invite ?? '');
  return message && invite ? 'Masz nowe wiadomości i zaproszenie' : message ? 'Masz nową wiadomość' : invite ? 'Ktoś zaprasza Cię do rozmowy' : null;
}
// Przeczytanie wiadomości cofa last_message, a nie może to przywrócić starych powiadomień
export const merge = (seen: Waiting | null, now: Waiting): Waiting => ({
  last_message: Math.max(seen?.last_message ?? 0, now.last_message ?? 0),
  last_invite: [seen?.last_invite ?? '', now.last_invite ?? ''].sort()[1] || null,
});
