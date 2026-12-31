import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;

// Bez konfiguracji strona działa dalej, tylko bez kont
export const supabase = typeof window !== 'undefined' && url && key
  ? createClient(url, key, { auth: { detectSessionInUrl: false } })
  : null;

export const accountsEnabled = !!(url && key);

export interface UserProfile {
  id: string;
  name: string;
  hasName: boolean;
  email: string;
  dotColor: string;
  likes: string[];
  enabledCats: string[] | null;
}

type Settings = { dot_color?: string; likes?: string[]; enabled_cats?: string[] };

function readLikes(): string[] {
  try { return JSON.parse(localStorage.getItem('likes') ?? '[]'); } catch { return []; }
}

// Dawne konta były tylko w przeglądarce i trzymały słabo zabezpieczone hasło.
// Przenosimy z nich ulubione i kasujemy resztę.
export function takeLegacyLikes(): string[] {
  const email = localStorage.getItem('ps_current_user');
  let likes = readLikes();
  if (email) {
    try { likes = [...new Set([...likes, ...(JSON.parse(localStorage.getItem('ps_users') ?? '{}')[email]?.likes ?? [])])]; } catch { /* ignore */ }
    localStorage.setItem('likes', JSON.stringify(likes));
  }
  localStorage.removeItem('ps_users');
  localStorage.removeItem('ps_current_user');
  return likes;
}

export function onAccountChange(callback: (signedIn: boolean) => void): () => void {
  if (!supabase) return () => {};
  let last: string | null = null;
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    const id = session?.user.id ?? null;
    if (id === last) return;
    last = id;
    // Supabase blokuje się, gdy w tej funkcji od razu wywoła się kolejne zapytanie
    setTimeout(() => callback(id !== null), 0);
  });
  return () => data.subscription.unsubscribe();
}

export async function loadAccount(): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { id, email = '' } = session.user;
  const [profile, settings] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('user_id', id).maybeSingle(),
    supabase.from('account_settings').select('dot_color, likes, enabled_cats').eq('user_id', id).maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (settings.error) throw settings.error;

  // Ulubione sprzed zalogowania dołączają do tych z konta
  const saved: string[] = settings.data?.likes ?? [];
  const local = readLikes();
  const likes = [...new Set([...saved, ...local])];
  if (likes.length > saved.length) await saveSettings({ likes });
  localStorage.setItem('likes', JSON.stringify(likes));

  return {
    id, email, likes,
    name: profile.data?.display_name ?? email.split('@')[0],
    hasName: !!profile.data,
    dotColor: settings.data?.dot_color ?? '#e8003d',
    enabledCats: settings.data?.enabled_cats ?? null,
  };
}

async function userId(): Promise<string> {
  const { data: { session } } = await supabase!.auth.getSession();
  if (!session) throw new Error('NOT_SIGNED_IN');
  return session.user.id;
}

export async function saveSettings(settings: Settings) {
  const { error } = await supabase!.from('account_settings').upsert({ user_id: await userId(), ...settings });
  if (error) throw error;
}

export async function saveName(name: string) {
  const { error } = await supabase!.from('profiles').upsert({ user_id: await userId(), display_name: name });
  if (error) throw error;
}

export async function exportData() {
  const { data, error } = await supabase!.rpc('export_my_data');
  if (error) throw error;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = 'polka-moje-dane.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function sendFeedback(category: string, message: string) {
  const { error } = await supabase!.rpc('send_feedback', { p_category: category, p_message: message });
  if (error) throw error;
}

export async function deleteAccount() {
  const { error } = await supabase!.rpc('delete_my_account');
  if (error) throw error;
}

export async function signOut() {
  await supabase!.auth.signOut({ scope: 'local' });
}
