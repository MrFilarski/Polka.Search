import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { rpc, supabase, useSession } from './supabase';

export type Status = 'available' | 'away' | 'invisible';
export interface Me { number: number; status: Status; description: string }
export interface Contact { number: number; name: string; title: string | null; incoming: boolean; status: 'available' | 'away' | 'offline'; description: string; unread: number; last_body: string | null }
interface Chat {
  me: Me | null | undefined; // undefined = jeszcze nie wiadomo, null = nie dołączono
  contacts: Contact[]; failed: boolean; unread: number;
  tick: number; // rośnie z każdą nową wiadomością
  refresh: () => Promise<void>;
}
const Ctx = createContext<Chat | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const uid = session?.user.id;
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(async () => {
    if (!supabase || !uid) return;
    try {
      const [mine] = await rpc<Me[]>('chat_me');
      setMe(mine ?? null);
      setContacts(mine ? await rpc<Contact[]>('chat_list') : []);
      setFailed(false);
    } catch { setFailed(true); }
  }, [uid]);

  useEffect(() => { setMe(undefined); setContacts([]); refresh(); }, [refresh]);

  const joined = !!me;
  useEffect(() => {
    if (!supabase || !uid || !joined) return;
    const bump = () => { setTick(t => t + 1); refresh(); };
    const channel = supabase.channel(`chat-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `recipient=eq.${uid}` }, bump)
      .subscribe();
    // Odświeża też status „dostępny”; działa, gdy połączenie na żywo zawiedzie
    const timer = setInterval(() => { if (AppState.currentState === 'active') bump(); }, 30_000);
    const app = AppState.addEventListener('change', s => { if (s === 'active') bump(); });
    return () => { clearInterval(timer); app.remove(); supabase!.removeChannel(channel); };
  }, [uid, joined, refresh]);

  const unread = contacts.reduce((n, k) => n + k.unread + (k.incoming ? 1 : 0), 0);
  return <Ctx.Provider value={{ me, contacts, failed, unread, tick, refresh }}>{children}</Ctx.Provider>;
}
export function useChat() {
  const c = useContext(Ctx);
  if (!c) throw new Error('ChatProvider missing');
  return c;
}
