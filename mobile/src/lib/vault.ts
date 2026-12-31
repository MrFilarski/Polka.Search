import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';

// Ten sam format co lib/vault.ts na stronie, więc kopia z telefonu otwiera się na komputerze i odwrotnie.
// Osobna implementacja, bo telefon nie ma crypto.subtle; zgodność pilnuje tests/vault.test.mjs.
export type Kind = 'notes' | 'events';
export const KINDS: Kind[] = ['notes', 'events'];
export interface Sealed { iv: string; data: string }
export interface StoredItem extends Sealed { id: string }
interface KeySlot extends Sealed { salt: string; iterations: number }
export interface Backup { app: 'polka-notes'; v: 1; vault: { v: 1; password: KeySlot; recovery: KeySlot }; notes: StoredItem[]; events?: StoredItem[] }
export type Random = (n: number) => Uint8Array;

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
// Kod ma 160 losowych bitów, więc nie da się go zgadnąć i nie potrzebuje kosztownego wyliczania jak hasło
const CODE_ITERATIONS = 1000;
const MAX_ITERATIONS = 1_000_000;

const text = (s: string) => new TextEncoder().encode(s);
export const toBase64 = (b: Uint8Array) => btoa(Array.from(b, x => String.fromCharCode(x)).join(''));
export const fromBase64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// Router dekoduje parametry dwa razy, więc tekst ze znakiem % musi iść w base64
export const packParam = (s: string) => toBase64(text(s));
export function unpackParam(s: string) { try { return new TextDecoder().decode(fromBase64(s)); } catch { return ''; } }
const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const newCode = (random: Random) => Array.from(random(32), b => ALPHABET[b % 32]).join('').match(/.{4}/g)!.join('-');

function seal(key: Uint8Array, plain: Uint8Array, context: string, random: Random): Sealed {
  const iv = random(12);
  return { iv: toBase64(iv), data: toBase64(gcm(key, iv, text(context)).encrypt(plain)) };
}
const open = (key: Uint8Array, s: Sealed, context: string) => gcm(key, fromBase64(s.iv), text(context)).decrypt(fromBase64(s.data));

const itemContext = (kind: Kind, id: string) => `polka-notes:${kind === 'notes' ? 'note' : 'event'}:${id}`;
export const sealItem = (key: Uint8Array, kind: Kind, item: { id: string }, random: Random): StoredItem =>
  ({ id: item.id, ...seal(key, text(JSON.stringify(item)), itemContext(kind, item.id), random) });
export const openItem = <I,>(key: Uint8Array, kind: Kind, s: StoredItem): I => JSON.parse(new TextDecoder().decode(open(key, s, itemContext(kind, s.id))));

function slot(name: 'password' | 'recovery', secret: string, raw: Uint8Array, random: Random): KeySlot {
  const salt = random(16);
  const key = pbkdf2(sha256, text(secret), salt, { c: CODE_ITERATIONS, dkLen: 32 });
  return { ...seal(key, raw, `polka-notes:${name}`, random), salt: toBase64(salt), iterations: CODE_ITERATIONS };
}

// Na telefonie nie ma hasła, więc obie wersje klucza otwiera ten sam kod
export const makeBackup = (key: Uint8Array, code: string, items: Record<Kind, StoredItem[]>, random: Random): Backup => ({
  app: 'polka-notes', v: 1, vault: { v: 1, password: slot('password', code, key, random), recovery: slot('recovery', normalizeCode(code), key, random) }, ...items,
});

export function parseBackup(json: string): Backup {
  const b = JSON.parse(json);
  const sealed = (s: unknown) => !!s && typeof (s as Sealed).iv === 'string' && typeof (s as Sealed).data === 'string';
  const items = (list: unknown) => Array.isArray(list) && list.every(n => sealed(n) && typeof n.id === 'string');
  const r = b?.vault?.recovery;
  if (b?.app !== 'polka-notes' || b.v !== 1 || !sealed(r) || typeof r.salt !== 'string' || !(r.iterations >= 1 && r.iterations <= MAX_ITERATIONS)
    || !items(b.notes) || !(b.events === undefined || items(b.events))) throw new Error('BAD_BACKUP');
  return b;
}

// Rzuca wyjątek, gdy kod jest zły
export function backupKey(b: Backup, code: string): Uint8Array {
  const r = b.vault.recovery;
  return open(pbkdf2(sha256, text(normalizeCode(code)), fromBase64(r.salt), { c: r.iterations, dkLen: 32 }), r, 'polka-notes:recovery');
}
