import test from 'node:test';
import assert from 'node:assert/strict';
import { createPrivateKey, createPublicKey, randomBytes } from 'node:crypto';
import { encrypt, identityFrom, open, safetyCode, toBase64, fromBase64 } from '../src/lib/chat-crypto.ts';

const rnd = n => new Uint8Array(randomBytes(n));
const [ala, ola, ewa] = [1, 2, 3].map(() => identityFrom(rnd(32)));
const send = (msg, from, to) => ({ body: encrypt(msg, from, to.publicKey, rnd), sender_key: from.publicKey, recipient_key: to.publicKey });

test('X25519 zgodny z niezależną implementacją w Node', () => {
  for (let i = 0; i < 20; i++) {
    const secret = rnd(32);
    const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), secret]), format: 'der', type: 'pkcs8' });
    assert.equal(identityFrom(secret).publicKey, createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64'));
  }
});

test('czytają tylko obie strony rozmowy', () => {
  const m = send('Zażółć 🙂', ala, ola);
  assert.deepEqual(open({ ...m, mine: true }, ala, [ola.publicKey]), { text: 'Zażółć 🙂' });
  assert.deepEqual(open({ ...m, mine: false }, ola, [ala.publicKey]), { text: 'Zażółć 🙂' });
  assert.deepEqual(open({ ...m, mine: false }, ewa, [ala.publicKey]), { problem: 'unreadable' });
  assert.deepEqual(open({ ...m, recipient_key: ewa.publicKey, mine: false }, ewa, [ala.publicKey]), { problem: 'unreadable' });
  assert.notEqual(m.body, send('Zażółć 🙂', ala, ola).body);
});

test('podmiana klucza, kierunku i treści', () => {
  assert.deepEqual(open({ ...send('x', ewa, ola), mine: false }, ola, [ala.publicKey]), { problem: 'untrusted' });
  const m = send('x', ala, ola);
  assert.deepEqual(open({ body: m.body, sender_key: ola.publicKey, recipient_key: ala.publicKey, mine: false }, ala, [ola.publicKey]), { problem: 'unreadable' });
  const raw = fromBase64(m.body); raw[raw.length - 1] ^= 1;
  assert.deepEqual(open({ ...m, body: toBase64(raw), mine: false }, ola, [ala.publicKey]), { problem: 'unreadable' });
  assert.throws(() => encrypt('x', ala, toBase64(new Uint8Array(32)), rnd), 'klucz zerowy daje przewidywalny sekret');
});

test('kod bezpieczeństwa i granice z bazy', () => {
  assert.equal(safetyCode(ala.publicKey, ola.publicKey), safetyCode(ola.publicKey, ala.publicKey));
  assert.notEqual(safetyCode(ala.publicKey, ola.publicKey), safetyCode(ala.publicKey, ewa.publicKey));
  assert.match(safetyCode(ala.publicKey, ola.publicKey), /^(\d{5} ){7}\d{5}$/);
  assert.match(ala.publicKey, /^[A-Za-z0-9+/]{43}=$/);
  assert.ok(send('a', ala, ola).body.length >= 56);
  assert.ok(send('ą€'.repeat(500), ala, ola).body.length <= 4100);
  assert.ok(send('€'.repeat(1000), ala, ola).body.length <= 4100);
});
