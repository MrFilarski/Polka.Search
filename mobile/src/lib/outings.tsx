import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useChat, type Contact } from './chat';
import type { Sealed } from './chat-crypto';
import { collectOutings, pack, parse, type Message, type Outing, type Received } from './outings-plan';
import { supabase, useSession } from './supabase';

interface Row extends Omit<Sealed, 'mine'> { id: number; sender: string }
interface Outings { outings: Outing[]; failed: boolean; refresh: () => Promise<void>; tell: (to: Contact[], message: Message) => Promise<Contact[]> }
const Ctx = createContext<Outings | null>(null);
const HISTORY = 500;

export function OutingsProvider({ children }: { children: ReactNode }) {
  const uid = useSession().session?.user.id;
  const { me, tick, read, send, contactByKey } = useChat();
  const [rows, setRows] = useState<Row[]>([]);
  const [failed, setFailed] = useState(false);
  const newest = useRef(0);
  const running = useRef<Promise<void>>(Promise.resolve());
  const user = useRef(uid);
  user.current = uid;
  const joined = !!me;

  // Osobne zapytanie, bo chat_thread oznacza rozmowę jako przeczytaną. Po pierwszym razie pobiera tylko nowe wiadomości.
  const load = useCallback(async () => {
    if (!supabase || !uid || !joined) return;
    const { data, error } = await supabase.from('chat_messages').select('id,sender,body,sender_key,recipient_key').gt('id', newest.current).order('id', { ascending: false }).limit(HISTORY);
    if (user.current !== uid) return;
    setFailed(!!error);
    if (!data?.length) return;
    newest.current = data[0].id;
    setRows(old => [...old, ...(data as Row[]).reverse()].slice(-HISTORY));
  }, [uid, joined]);
  const refresh = useCallback(() => (running.current = running.current.then(load)), [load]);

  useEffect(() => { newest.current = 0; setRows([]); }, [uid]);
  useEffect(() => { refresh(); }, [refresh, tick]);

  const outings = useMemo(() => collectOutings(rows.flatMap((r): Received[] => {
    const mine = r.sender === uid;
    const contact = contactByKey(mine ? r.recipient_key : r.sender_key);
    if (contact === null) return [];
    const opened = read({ number: contact }, { ...r, mine });
    const message = 'text' in opened ? parse(opened.text) : null;
    return message ? [{ mine, contact, message }] : [];
  })), [rows, uid, read, contactByKey]);

  // Zwraca osoby, do których nie udało się wysłać
  const tell = async (to: Contact[], message: Message) => {
    const missed: Contact[] = [];
    for (const contact of to) { try { await send(contact, pack(message)); } catch { missed.push(contact); } }
    await refresh();
    return missed;
  };
  return <Ctx.Provider value={{ outings, failed, refresh, tell }}>{children}</Ctx.Provider>;
}
export function useOutings() {
  const c = useContext(Ctx);
  if (!c) throw new Error('OutingsProvider missing');
  return c;
}
