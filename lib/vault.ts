// Szyfrowanie prywatnych aplikacji Polka. Notatki, wydarzenia i opisy plików szyfruje losowy klucz danych (AES-GCM), a ten klucz
// jest zapisany dwa razy: zaszyfrowany hasłem i zaszyfrowany kodem odzyskiwania.
// Dzięki temu zmiana hasła nie wymaga szyfrowania notatek od nowa.

export interface Sealed { iv: string; data: string }
interface KeySlot extends Sealed { salt: string; iterations: number }
export interface Vault { v: 1; password: KeySlot; recovery: KeySlot }

// Hasło: zalecenie OWASP dla PBKDF2-SHA256. Kod ma 160 losowych bitów, więc nie da się go zgadnąć,
// a mała liczba powtórzeń pozwala otworzyć kopię w aplikacji mobilnej, gdzie PBKDF2 jest bardzo wolne.
const ITERATIONS = { password: 600_000, recovery: 1000 };
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 znaki, bez mylących 0/O i 1/I

export const toBase64 = (b: Uint8Array) => {
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s);
};
export const fromBase64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const text = (s: string) => new TextEncoder().encode(s);

async function deriveKey(secret: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey('raw', text(secret.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// `context` wiąże szyfrogram z jego miejscem, więc nie da się podmienić jednej notatki drugą
async function seal(key: CryptoKey, plain: Uint8Array<ArrayBuffer>, context: string): Promise<Sealed> {
  const iv = random(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text(context) }, key, plain);
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
}

async function open(key: CryptoKey, sealed: Sealed, context: string) {
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv), additionalData: text(context) }, key, fromBase64(sealed.data)));
}

type Slot = 'password' | 'recovery';
const slotSecret = (slot: Slot, secret: string) => slot === 'recovery' ? normalizeCode(secret) : secret;

async function makeSlot(slot: Slot, secret: string, raw: Uint8Array<ArrayBuffer>): Promise<KeySlot> {
  const salt = random(16);
  const key = await deriveKey(slotSecret(slot, secret), salt, ITERATIONS[slot]);
  return { ...(await seal(key, raw, `polka-notes:${slot}`)), salt: toBase64(salt), iterations: ITERATIONS[slot] };
}

async function openSlot(vault: Vault, slot: Slot, secret: string) {
  const s = vault[slot];
  const key = await deriveKey(slotSecret(slot, secret), fromBase64(s.salt), s.iterations);
  return open(key, s, `polka-notes:${slot}`);
}

const importDataKey = (raw: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

function newCode() {
  // 32 znaki po 5 bitów = 160 bitów
  const chars = Array.from(random(32), b => ALPHABET[b % 32]).join('');
  return chars.match(/.{4}/g)!.join('-');
}
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function createVault(password: string) {
  const raw = random(32);
  const code = newCode();
  const vault: Vault = { v: 1, password: await makeSlot('password', password, raw), recovery: await makeSlot('recovery', code, raw) };
  return { vault, code, key: await importDataKey(raw) };
}

// Rzuca wyjątek, gdy hasło lub kod są złe
export async function unlock(vault: Vault, slot: Slot, secret: string) {
  return importDataKey(await openSlot(vault, slot, secret));
}

// Kod odzyskiwania zostaje ten sam
export async function changePassword(vault: Vault, slot: Slot, secret: string, newPassword: string): Promise<Vault> {
  return { ...vault, password: await makeSlot('password', newPassword, await openSlot(vault, slot, secret)) };
}

export type Kind = 'notes' | 'events' | 'drive';
const CONTEXTS: Record<Kind, string> = { notes: 'polka-notes:note', events: 'polka-notes:event', drive: 'polka-drive:entry' };
const itemContext = (kind: Kind, id: string) => `${CONTEXTS[kind]}:${id}`;
export const sealJson = (key: CryptoKey, kind: Kind, id: string, value: unknown) => seal(key, text(JSON.stringify(value)), itemContext(kind, id));
export async function openJson<T>(key: CryptoKey, kind: Kind, id: string, sealed: Sealed): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await open(key, sealed, itemContext(kind, id))));
}
