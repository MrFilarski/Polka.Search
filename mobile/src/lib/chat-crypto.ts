import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';

// X25519 + HKDF-SHA256 + XChaCha20-Poly1305. Klucz telefonu jest stały, więc jego wyciek odsłania też starsze wiadomości.
export interface Identity { secret: Uint8Array; publicKey: string }
export interface Sealed { mine: boolean; body: string; sender_key: string; recipient_key: string }

const NONCE = 24;
const text = (s: string) => new TextEncoder().encode(s);
export const toBase64 = (b: Uint8Array) => btoa(Array.from(b, x => String.fromCharCode(x)).join(''));
export const fromBase64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export const identityFrom = (secret: Uint8Array): Identity => ({ secret, publicKey: toBase64(x25519.getPublicKey(secret)) });

// X25519 w JavaScripcie jest wolny, a jedna rozmowa używa zwykle dwóch kluczy do setek wiadomości
const cache = new Map<string, Uint8Array>();

// Oba klucze w ustalonej kolejności: serwer nie przestawi nadawcy z odbiorcą ani nie podmieni klucza
function messageKey(me: Identity, other: string, sender: string, recipient: string) {
  const info = `polka-chat:v1:${sender}:${recipient}`;
  let key = cache.get(`${me.publicKey}:${info}`);
  if (!key) cache.set(`${me.publicKey}:${info}`, key = hkdf(sha256, x25519.getSharedSecret(me.secret, fromBase64(other)), undefined, text(info), 32));
  return key;
}

export function encrypt(message: string, me: Identity, recipientKey: string, randomBytes: (n: number) => Uint8Array): string {
  const nonce = randomBytes(NONCE);
  const data = xchacha20poly1305(messageKey(me, recipientKey, me.publicKey, recipientKey), nonce).encrypt(text(message));
  const out = new Uint8Array(NONCE + data.length);
  out.set(nonce); out.set(data, NONCE);
  return toBase64(out);
}

export type Opened = { text: string } | { problem: 'untrusted' | 'unreadable' };

export function open(m: Sealed, me: Identity, trusted: string[]): Opened {
  const [own, other] = m.mine ? [m.sender_key, m.recipient_key] : [m.recipient_key, m.sender_key];
  if (own !== me.publicKey) return { problem: 'unreadable' };
  if (!trusted.includes(other)) return { problem: 'untrusted' };
  try {
    const raw = fromBase64(m.body);
    const data = xchacha20poly1305(messageKey(me, other, m.sender_key, m.recipient_key), raw.slice(0, NONCE)).decrypt(raw.slice(NONCE));
    return { text: new TextDecoder().decode(data) };
  } catch { return { problem: 'unreadable' }; }
}

// Ten sam kod u obu osób znaczy, że nikt nie podstawił swojego klucza pośrodku
export function safetyCode(a: string, b: string): string {
  const hash = sha256(text(`polka-chat:code:${[a, b].sort().join(':')}`));
  const view = new DataView(hash.buffer, hash.byteOffset);
  return Array.from({ length: 8 }, (_, i) => String(view.getUint32(i * 4) % 100_000).padStart(5, '0')).join(' ');
}
