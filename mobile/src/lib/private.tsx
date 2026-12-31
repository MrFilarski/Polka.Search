import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { CalendarEvent } from '../../../lib/calendar.ts';
import { syncReminders } from './reminders';
import { readJson, writeJson } from './storage';
import { backupKey, fromBase64, KINDS, makeBackup, newCode, openItem, parseBackup, sealItem, toBase64, type Kind, type StoredItem } from './vault';

export interface Note { id: string; title: string; body: string; updatedAt: number; pinned: boolean; trashed: boolean }
interface Items { notes: Note[]; events: CalendarEvent[] }
interface Secret { key: string; code: string }
// lost = są zaszyfrowane dane, ale telefon stracił do nich klucz (np. po przywróceniu kopii systemu na nowym telefonie)
type State = 'locked' | 'open' | 'lost';

interface Private extends Items {
  state: State; damaged: number; error: string | null; unprotected: boolean;
  code: string | null; showTitles: boolean; setShowTitles: (on: boolean) => void;
  unlock: () => Promise<void>; lock: () => Promise<void>;
  save: <K extends Kind>(kind: K, item: Items[K][number], delay?: number) => void;
  remove: (kind: Kind, id: string) => void;
  flush: () => Promise<void>;
  exportBackup: () => Promise<string>;
  importBackup: (json: string, code: string) => Promise<number>;
  wipe: () => Promise<void>;
}
const Ctx = createContext<Private | null>(null);

const SECRET = 'polka-private';
const TITLES = 'reminder-titles-v1';
const LOCK_AFTER = 60_000;
const prefix = (kind: Kind) => `private:${kind}:`;
const EMPTY: Items = { notes: [], events: [] };

async function readStored(): Promise<Record<Kind, StoredItem[]>> {
  const keys = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith('private:'));
  const rows = await AsyncStorage.multiGet(keys);
  const of = (kind: Kind) => rows.filter(([k, v]) => k.startsWith(prefix(kind)) && v).map(([, v]) => JSON.parse(v!) as StoredItem);
  return { notes: of('notes'), events: of('events') };
}

export function PrivateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>('locked');
  const [items, setItems] = useState<Items>(EMPTY);
  const [damaged, setDamaged] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [unprotected, setUnprotected] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [showTitles, setTitles] = useState(false);
  const key = useRef<Uint8Array | null>(null);
  // Zapisy idą po kolei, żeby starsza wersja nie nadpisała nowszej
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef<{ kind: Kind; item: { id: string }; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => { readJson<boolean>(TITLES).then(v => setTitles(!!v)); }, []);

  const flush = useCallback(async () => {
    const p = pending.current;
    if (p && key.current) {
      clearTimeout(p.timer);
      pending.current = null;
      const sealed = sealItem(key.current, p.kind, p.item, Crypto.getRandomBytes);
      queue.current = queue.current
        .then(() => AsyncStorage.setItem(prefix(p.kind) + p.item.id, JSON.stringify(sealed)))
        .then(() => setError(null), () => setError('Nie udało się zapisać. Skopiuj treść, zanim zamkniesz ekran.'));
    }
    await queue.current;
  }, []);

  const lock = useCallback(async () => {
    await flush();
    key.current = null;
    setCode(null); setItems(EMPTY); setState(s => (s === 'open' ? 'locked' : s));
  }, [flush]);

  useEffect(() => {
    let left = 0;
    const sub = AppState.addEventListener('change', s => {
      if (s === 'background') { left = Date.now(); flush(); }
      else if (s === 'active' && left && Date.now() - left > LOCK_AFTER) lock();
    });
    return () => sub.remove();
  }, [flush, lock]);

  const load = async (secret: Secret) => {
    const raw = fromBase64(secret.key);
    const stored = await readStored();
    let bad = 0;
    const read = <I,>(kind: Kind) => stored[kind].flatMap(s => { try { return [openItem<I>(raw, kind, s)]; } catch { bad++; return []; } });
    const next = { notes: read<Note>('notes'), events: read<CalendarEvent>('events') };
    key.current = raw;
    setItems(next); setDamaged(bad); setCode(secret.code); setError(null); setState('open');
  };

  const create = async () => {
    const secret: Secret = { key: toBase64(Crypto.getRandomBytes(32)), code: newCode(Crypto.getRandomBytes) };
    await SecureStore.setItemAsync(SECRET, JSON.stringify(secret), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    return secret;
  };

  const unlock = async () => {
    setError(null);
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    setUnprotected(level === LocalAuthentication.SecurityLevel.NONE);
    if (level !== LocalAuthentication.SecurityLevel.NONE) {
      const { success } = await LocalAuthentication.authenticateAsync({ promptMessage: 'Otwórz notatki i kalendarz', cancelLabel: 'Anuluj' });
      if (!success) return;
    }
    try {
      const saved = await SecureStore.getItemAsync(SECRET).catch(() => null);
      if (saved) return await load(JSON.parse(saved));
      const stored = await readStored();
      if (KINDS.some(k => stored[k].length)) setState('lost');
      else await load(await create());
    } catch { setError('Nie udało się otworzyć danych. Spróbuj ponownie.'); }
  };

  const save: Private['save'] = (kind, item, delay = 0) => {
    setItems(all => {
      const list = all[kind] as { id: string }[];
      return { ...all, [kind]: list.some(x => x.id === item.id) ? list.map(x => (x.id === item.id ? item : x)) : [...list, item] };
    });
    if (pending.current && pending.current.item.id !== item.id) flush();
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { kind, item, timer: setTimeout(flush, delay) };
    if (!delay) flush();
  };

  const remove = (kind: Kind, id: string) => {
    if (pending.current?.item.id === id) { clearTimeout(pending.current.timer); pending.current = null; }
    setItems(all => ({ ...all, [kind]: (all[kind] as { id: string }[]).filter(x => x.id !== id) }));
    queue.current = queue.current.then(() => AsyncStorage.removeItem(prefix(kind) + id)).catch(() => setError('Nie udało się usunąć.'));
  };

  const exportBackup = async () => {
    await flush();
    const stored = await readStored();
    // Bez wpisów nie do odczytania, bo jeden taki zablokowałby wczytanie całej kopii
    const readable = (kind: Kind) => { const ids = new Set(items[kind].map(x => x.id)); return stored[kind].filter(s => ids.has(s.id)); };
    return JSON.stringify(makeBackup(key.current!, code!, { notes: readable('notes'), events: readable('events') }, Crypto.getRandomBytes));
  };

  // Dokłada wpisy z kopii. Notatkę zastępuje tylko nowszą wersją, a istniejących wydarzeń nie zmienia.
  const importBackup = async (json: string, backupCode: string) => {
    const backup = parseBackup(json);
    const from = backupKey(backup, backupCode);
    const incoming = { notes: backup.notes.map(s => openItem<Note>(from, 'notes', s)), events: (backup.events ?? []).map(s => openItem<CalendarEvent>(from, 'events', s)) };
    await flush();
    const mine = new Map(items.notes.map(n => [n.id, n.updatedAt]));
    const have = new Set(items.events.map(e => e.id));
    const notes = incoming.notes.filter(n => !(mine.get(n.id)! >= n.updatedAt));
    const events = incoming.events.filter(e => !have.has(e.id));
    const sealed = [...notes.map(n => ['notes', n] as const), ...events.map(e => ['events', e] as const)]
      .map(([kind, item]): [string, string] => [prefix(kind) + item.id, JSON.stringify(sealItem(key.current!, kind, item, Crypto.getRandomBytes))]);
    await AsyncStorage.multiSet(sealed);
    const replaced = new Set(notes.map(n => n.id));
    setItems(all => ({ notes: [...all.notes.filter(n => !replaced.has(n.id)), ...notes], events: [...all.events, ...events] }));
    return sealed.length;
  };

  const wipe = async () => {
    await flush();
    await AsyncStorage.multiRemove((await AsyncStorage.getAllKeys()).filter(k => k.startsWith('private:')));
    await load(await create()); // nowy klucz, więc stare kopie systemu też stają się nieczytelne
  };

  const { events } = items;
  useEffect(() => {
    if (state !== 'open') return;
    const timer = setTimeout(() => syncReminders(events, showTitles), 800);
    return () => clearTimeout(timer);
  }, [state, events, showTitles]);

  const setShowTitles = (on: boolean) => { setTitles(on); writeJson(TITLES, on); };

  return (
    <Ctx.Provider value={{ ...items, state, damaged, error, unprotected, code, showTitles, setShowTitles, unlock, lock, save, remove, flush, exportBackup, importBackup, wipe }}>
      {children}
    </Ctx.Provider>
  );
}
export function usePrivate() {
  const c = useContext(Ctx);
  if (!c) throw new Error('PrivateProvider missing');
  return c;
}
