import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { checkChat } from './chat-alerts';
import { encrypt, fromBase64, identityFrom, open, safetyCode, toBase64, type Identity, type Opened, type Sealed } from './chat-crypto';
import { describe } from './outings-plan';
import { rpc, supabase, useSession } from './supabase';

export type Status = 'available' | 'away' | 'invisible';
export interface Me { number: number; status: Status; description: string; public_key: string | null }
export interface Contact { number: number; name: string; title: string | null; incoming: boolean; status: 'available' | 'away' | 'offline'; description: string; public_key: string | null; unread: number; last: string | null; keyChanged: boolean }
type Row = Omit<Contact, 'last' | 'keyChanged'> & { last_mine: boolean | null; last_body: string | null; last_sender_key: string | null; last_recipient_key: string | null };
export interface Line extends Sealed { id: number; created_at: string }
type Pins = Record<string, string[]>; // zaufane klucze każdego numeru, ostatni jest bieżący

interface Chat {
  me: Me | null | undefined; // undefined = jeszcze nie wiadomo, null = nie dołączono
  contacts: Contact[]; failed: boolean; unread: number;
  tick: number; // rośnie z każdą nową wiadomością
  elsewhere: boolean; // rozmowy działają na innym telefonie, więc ten nie ma do nich klucza
  refresh: () => Promise<void>;
  activate: () => Promise<void>;
  trust: (contact: Contact) => Promise<void>;
  send: (contact: Contact, message: string) => Promise<void>;
  read: (contact: { number: number }, line: Sealed) => Opened;
  contactByKey: (key: string) => number | null;
  codeWith: (contact: Contact) => string | null;
}
const Ctx = createContext<Chat | null>(null);

export const PROBLEMS = {
  untrusted: 'Wiadomość z nieznanego klucza',
  unreadable: 'Tej wiadomości nie da się odczytać na tym telefonie',
};

const secretName = (uid: string) => `polka-chat-${uid}`;
const pinsName = (uid: string) => `polka-chat-keys-${uid}`;

async function loadIdentity(uid: string): Promise<Identity | null> {
  const saved = await SecureStore.getItemAsync(secretName(uid));
  return saved ? identityFrom(fromBase64(saved)) : null;
}
async function createIdentity(uid: string): Promise<Identity> {
  const secret = Crypto.getRandomBytes(32);
  await SecureStore.setItemAsync(secretName(uid), toBase64(secret), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return identityFrom(secret);
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const uid = session?.user.id;
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [rows, setRows] = useState<Row[]>([]);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [pins, setPins] = useState<Pins>({});
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const running = useRef<Promise<void> | null>(null);
  const user = useRef(uid);
  user.current = uid;

  const load = useCallback(async () => {
    if (!supabase || !uid) return;
    try {
      let [mine] = await rpc<Me[]>('chat_me');
      let own = mine ? await loadIdentity(uid) : null;
      // Klucz powstaje sam tylko za pierwszym razem. Zastąpienie klucza z innego telefonu wymaga decyzji.
      if (mine && !mine.public_key) {
        own ??= await createIdentity(uid);
        await rpc('chat_set_key', { p_key: own.publicKey });
        mine = { ...mine, public_key: own.publicKey };
      }
      const list = mine ? await rpc<Row[]>('chat_list') : [];
      const known: Pins = JSON.parse(await AsyncStorage.getItem(pinsName(uid)) ?? '{}');
      const fresh = list.filter(k => k.public_key && !known[k.number]);
      for (const k of fresh) known[k.number] = [k.public_key!];
      if (fresh.length) await AsyncStorage.setItem(pinsName(uid), JSON.stringify(known));
      if (user.current !== uid) return;
      setMe(mine ?? null); setIdentity(own); setPins(known); setRows(list); setFailed(false);
    } catch { if (user.current === uid) setFailed(true); }
  }, [uid]);

  // Dwa odświeżenia naraz mogłyby utworzyć dwa różne klucze
  const refresh = useCallback(() => {
    const next = (running.current ?? Promise.resolve()).then(load);
    running.current = next;
    return next;
  }, [load]);

  useEffect(() => { setMe(undefined); setRows([]); setIdentity(null); setPins({}); refresh(); }, [refresh]);

  const joined = !!me;
  useEffect(() => {
    if (!supabase || !uid || !joined) return;
    const bump = () => { setTick(t => t + 1); refresh(); };
    const channel = supabase.channel(`chat-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `recipient=eq.${uid}` }, bump)
      .subscribe();
    // Odświeża też status „dostępny”; działa, gdy połączenie na żywo zawiedzie
    const timer = setInterval(() => { if (AppState.currentState === 'active') bump(); }, 30_000);
    const app = AppState.addEventListener('change', s => {
      if (s === 'active') bump();
      else if (s === 'background') checkChat(false).catch(() => {}); // to, co było na ekranie, nie wróci jako powiadomienie
    });
    return () => { clearInterval(timer); app.remove(); supabase!.removeChannel(channel); };
  }, [uid, joined, refresh]);

  const elsewhere = !!me && me.public_key !== identity?.publicKey;

  const activate = async () => {
    const own = identity ?? await createIdentity(uid!);
    await rpc('chat_set_key', { p_key: own.publicKey });
    await refresh();
  };

  const read = useCallback((contact: { number: number }, line: Sealed): Opened =>
    (identity ? open(line, identity, pins[contact.number] ?? []) : { problem: 'unreadable' }), [identity, pins]);

  const contacts = rows.map(({ last_mine, last_body, last_sender_key, last_recipient_key, ...k }): Contact => {
    const last = last_body ? read(k, { mine: !!last_mine, body: last_body, sender_key: last_sender_key!, recipient_key: last_recipient_key! }) : null;
    return { ...k, last: last && ('text' in last ? describe(last.text) : PROBLEMS[last.problem]), keyChanged: !!k.public_key && pins[k.number]?.at(-1) !== k.public_key };
  });

  const contactByKey = useCallback((key: string) => rows.find(k => !k.incoming && pins[k.number]?.includes(key))?.number ?? null, [rows, pins]);

  const trust = async (contact: Contact) => {
    const key = contact.public_key!;
    const next = { ...pins, [contact.number]: [...(pins[contact.number] ?? []).filter(k => k !== key), key] };
    await AsyncStorage.setItem(pinsName(uid!), JSON.stringify(next));
    setPins(next);
  };

  const send = async (contact: Contact, message: string) => {
    if (!identity || elsewhere || !contact.public_key || contact.keyChanged) throw new Error('KEY_CHANGED');
    try {
      await rpc('chat_send', { p_number: contact.number, p_body: encrypt(message, identity, contact.public_key, Crypto.getRandomBytes), p_sender_key: identity.publicKey, p_recipient_key: contact.public_key });
    } catch (e) {
      if (e instanceof Error && e.message === 'KEY_CHANGED') refresh();
      throw e;
    }
  };

  const codeWith = (contact: Contact) => (identity && contact.public_key ? safetyCode(identity.publicKey, contact.public_key) : null);

  const unread = contacts.reduce((n, k) => n + k.unread + (k.incoming ? 1 : 0), 0);
  return <Ctx.Provider value={{ me, contacts, failed, unread, tick, elsewhere, refresh, activate, trust, send, read, contactByKey, codeWith }}>{children}</Ctx.Provider>;
}
export function useChat() {
  const c = useContext(Ctx);
  if (!c) throw new Error('ChatProvider missing');
  return c;
}
