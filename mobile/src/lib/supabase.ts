import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Bez konfiguracji reszta aplikacji działa, a zakładka Punkty mówi, czego brakuje
export const supabase = url && key
  ? createClient(url, key, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : null;

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}

export async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('NOT_CONFIGURED');
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

const MESSAGES: Record<string, string> = {
  TOO_FAR: 'Jesteś za daleko. Podejdź bliżej i spróbuj ponownie.',
  ALREADY_TODAY: 'Masz już dziś punkty za to miejsce. Wróć jutro.',
  DAILY_LIMIT: 'Dzisiejszy limit 5 miejsc wykorzystany. Wróć jutro.',
  NOT_SIGNED_IN: 'Zaloguj się, żeby zbierać punkty.',
  TITLE_LOCKED: 'Ten tytuł nie jest jeszcze zdobyty.',
  NO_PROFILE: 'Najpierw zapisz swoją nazwę w zakładce Punkty.',
  TOO_YOUNG: 'Polka.chat jest dla osób od 16 lat.',
  OWN_NUMBER: 'To Twój własny numer.',
  TOO_MANY_INVITES: 'Masz za dużo zaproszeń bez odpowiedzi. Poczekaj, aż ktoś je przyjmie.',
  NOT_A_CONTACT: 'Tej osoby nie ma już na Twojej liście.',
  KEY_CHANGED: 'Zmienił się klucz szyfrowania jednej ze stron. Sprawdź komunikat u góry i spróbuj ponownie.',
  TOO_FAST: 'Piszesz bardzo szybko. Odczekaj chwilę.',
  QR_INVALID: 'Kod wygasł albo został już użyty. Poproś klienta o nowy.',
  TOO_SOON: 'Ta osoba dostała już punkty za tę wizytę.',
  NOT_ENOUGH_POINTS: 'Za mało punktów na tę nagrodę.',
  NOT_STAFF: 'Nie masz uprawnień do tego lokalu.',
  OWN_CODE: 'Nie możesz zeskanować własnego kodu.',
  REWARD_INVALID: 'Ta nagroda nie jest już dostępna.',
};
export function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : '';
  return MESSAGES[m] ?? 'Coś poszło nie tak. Sprawdź internet i spróbuj ponownie.';
}
