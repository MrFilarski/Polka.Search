'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { deleteItems, getItems, getVault, putItem, putItems, type Kind } from '@/lib/private-store';
import { PRIVATE_APPS } from '@/lib/private-apps';
import { openJson, sealJson, type Vault } from '@/lib/vault';
import VaultGate from './VaultGate';

const LOCK_AFTER = 5 * 60_000;

type Flush = () => Promise<void>;
interface VaultContext {
  vault: Vault;
  cryptoKey: CryptoKey;
  setVault: (vault: Vault) => void;
  lock: () => Promise<void>;
  reset: () => void;
  flushAll: Flush;
  keepAwake: () => void;
  onFlush: (flush: Flush) => () => void;
}

const Context = createContext<VaultContext | null>(null);
export const useVault = () => useContext(Context)!;

// Klucz żyje tylko w pamięci tego układu strony, więc przejście między prywatnymi aplikacjami nie pyta o hasło ponownie
export default function VaultProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [vault, setVault] = useState<Vault | null | undefined>(undefined); // undefined = jeszcze nie wczytany
  const [cryptoKey, setKey] = useState<CryptoKey | null>(null);
  const [error, setError] = useState('');
  const lastActive = useRef(0);
  const flushes = useRef(new Set<Flush>());

  useEffect(() => {
    getVault().then(v => setVault(v ?? null), () => setError('Ta przeglądarka nie pozwala zapisywać danych. Wyłącz tryb prywatny.'));
  }, []);

  useEffect(() => {
    // Strona ma działać bez internetu już po pierwszej wizycie
    navigator.serviceWorker?.ready.then(sw => sw.active?.postMessage({
      type: 'cache-page',
      urls: [path, ...performance.getEntriesByType('resource').map(r => r.name).filter(u => new URL(u).pathname.startsWith('/_next/static/'))],
    }));
  }, [path]);

  const flushAll = useCallback(async () => { await Promise.all([...flushes.current].map(f => f())); }, []);
  const onFlush = useCallback((f: Flush) => { flushes.current.add(f); return () => { flushes.current.delete(f); }; }, []);
  // Długie dodawanie pliku i oglądanie filmu to też praca, choć nikt nie dotyka ekranu
  const keepAwake = useCallback(() => { lastActive.current = Date.now(); }, []);
  const lock = useCallback(async () => { await flushAll(); setKey(null); }, [flushAll]);
  const reset = useCallback(() => { setKey(null); setVault(null); }, []);

  useEffect(() => {
    if (!cryptoKey) return;
    keepAwake();
    // Uśpiony telefon wstrzymuje zegar, więc po powrocie liczy się czas, a nie liczba tyknięć
    const check = () => { if (Date.now() - lastActive.current > LOCK_AFTER) lock(); };
    const visibility = () => { if (document.hidden) flushAll(); else check(); };
    const timer = setInterval(check, 10_000);
    const events = ['pointerdown', 'keydown', 'input'];
    events.forEach(e => window.addEventListener(e, keepAwake));
    window.addEventListener('pagehide', flushAll);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(timer);
      events.forEach(e => window.removeEventListener(e, keepAwake));
      window.removeEventListener('pagehide', flushAll);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [cryptoKey, lock, flushAll, keepAwake]);

  if (vault === undefined) return <main className="notes">{error && <p className="auth-error">{error}</p>}</main>;
  if (!vault || !cryptoKey) return (
    <VaultGate name={PRIVATE_APPS[path]?.name ?? 'dane'} vault={vault} onOpen={async (v, k) => {
      setVault(v); setKey(k);
      navigator.storage?.persist?.().catch(() => {}); // prosi przeglądarkę, żeby nie kasowała danych przy braku miejsca
    }} />
  );
  return <Context.Provider value={{ vault, cryptoKey, setVault, lock, reset, flushAll, keepAwake, onFlush }}>{children}</Context.Provider>;
}

// Odszyfrowana lista elementów jednego rodzaju i ich zapis
export function useItems<T extends { id: string }>(kind: Kind) {
  const { cryptoKey, onFlush } = useVault();
  const [items, setItems] = useState<T[] | null>(null);
  const [damaged, setDamaged] = useState(0);
  const [error, setError] = useState('');
  // Zapisy idą po kolei, żeby starsza wersja nie nadpisała nowszej
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef<{ item: T; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => {
    let current = true;
    getItems(kind)
      .then(stored => Promise.allSettled(stored.map(n => openJson<T>(cryptoKey, kind, n.id, n))))
      .then(read => {
        if (!current) return;
        setItems(read.flatMap(r => r.status === 'fulfilled' ? [r.value] : []));
        setDamaged(read.filter(r => r.status === 'rejected').length);
      })
      .catch(() => { if (current) setError('Nie udało się wczytać danych. Odśwież stronę.'); });
    return () => { current = false; };
  }, [kind, cryptoKey]);

  const flush = useCallback(async () => {
    if (pending.current) {
      const { item, timer } = pending.current;
      clearTimeout(timer);
      pending.current = null;
      queue.current = queue.current
        .then(async () => putItem(kind, { id: item.id, ...(await sealJson(cryptoKey, kind, item.id, item)) }))
        .then(() => setError(''), () => setError('Nie udało się zapisać. Skopiuj treść, zanim zamkniesz stronę.'));
    }
    await queue.current;
  }, [kind, cryptoKey]);

  useEffect(() => {
    const stop = onFlush(flush);
    return () => { flush(); stop(); };
  }, [onFlush, flush]);

  // Bez `delay` zapisuje od razu; przy pisaniu czeka na krótką przerwę
  const save = (item: T, delay = 0) => {
    setItems(all => all!.some(n => n.id === item.id) ? all!.map(n => n.id === item.id ? item : n) : [...all!, item]);
    if (pending.current && pending.current.item.id !== item.id) flush();
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = { item, timer: setTimeout(flush, delay) };
    if (!delay) flush();
  };

  // Wszystko albo nic: przerwany import nie zostawia połowy wpisów
  const addMany = async (added: T[]) => {
    await putItems(kind, await Promise.all(added.map(async item => ({ id: item.id, ...(await sealJson(cryptoKey, kind, item.id, item)) }))));
    setItems(all => [...all!, ...added]);
  };

  const remove = (...ids: string[]) => {
    if (pending.current && ids.includes(pending.current.item.id)) { clearTimeout(pending.current.timer); pending.current = null; }
    setItems(all => all!.filter(n => !ids.includes(n.id)));
    queue.current = queue.current.then(() => deleteItems(kind, ids)).catch(() => setError('Nie udało się usunąć.'));
  };

  return { items, damaged, error, save, addMany, remove, flush };
}

export function StoreNotices({ error, damaged }: { error: string; damaged: number }) {
  return (
    <>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {damaged > 0 && <p className="auth-error">Wpisy, których nie da się odczytać: {damaged}. Pozostałe są w porządku. Jeśli masz starszą kopię, może je zawierać.</p>}
    </>
  );
}
