import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { supabase, useSession } from './supabase';

export interface Message { id: number; sender: string; subject: string; body: string; read_at: string | null; created_at: string }
interface Inbox { signedIn: boolean; ready: boolean; messages: Message[] | null; failed: boolean; unread: number; refresh: () => Promise<void>; markRead: (id: number) => void; remove: (id: number) => Promise<boolean> }
const Ctx = createContext<Inbox | null>(null);

export function InboxProvider({ children }: { children: ReactNode }) {
  const { session, ready } = useSession();
  const uid = session?.user.id;
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    if (!supabase || !uid) return;
    const { data, error } = await supabase.from('messages')
      .select('id, sender, subject, body, read_at, created_at').order('created_at', { ascending: false }).limit(100);
    setFailed(!!error);
    if (data) setMessages(data);
  }, [uid]);

  useEffect(() => {
    setMessages(null); setFailed(false);
    refresh();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const markRead = (id: number) => {
    const read_at = new Date().toISOString();
    setMessages(m => m?.map(x => (x.id === id ? { ...x, read_at } : x)) ?? null);
    supabase!.from('messages').update({ read_at }).eq('id', id).then(({ error }) => { if (error) refresh(); });
  };
  const remove = async (id: number) => {
    const { error } = await supabase!.from('messages').delete().eq('id', id);
    if (!error) setMessages(m => m?.filter(x => x.id !== id) ?? null);
    return !error;
  };
  const unread = messages?.filter(m => !m.read_at).length ?? 0;
  return <Ctx.Provider value={{ signedIn: !!uid, ready, messages, failed, unread, refresh, markRead, remove }}>{children}</Ctx.Provider>;
}

export function useInbox() {
  const i = useContext(Ctx);
  if (!i) throw new Error('InboxProvider missing');
  return i;
}
