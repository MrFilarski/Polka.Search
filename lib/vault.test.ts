import test from 'node:test';
import assert from 'node:assert/strict';
import { changePassword, createVault, openJson, sealJson, unlock } from './vault.ts';

test('sejf notatek', async () => {
  const { vault, code, key } = await createVault('dobre hasło ż');
  assert.match(code, /^([2-9A-HJ-NP-Z]{4}-){7}[2-9A-HJ-NP-Z]{4}$/);
  const note = { title: 'Zakupy', body: 'mleko 🥛' };
  const sealed = await sealJson(key, 'notes', 'a', note);

  const stored = JSON.stringify({ vault, sealed });
  for (const secret of ['dobre hasło ż', code, code.replaceAll('-', ''), 'Zakupy', 'mleko']) assert(!stored.includes(secret));

  assert.deepEqual(await openJson(await unlock(vault, 'password', 'dobre hasło ż'), 'notes', 'a', sealed), note);
  assert.deepEqual(await openJson(await unlock(vault, 'recovery', code.toLowerCase().replaceAll('-', ' ')), 'notes', 'a', sealed), note);
  await assert.rejects(unlock(vault, 'password', 'dobre hasło z'));
  await assert.rejects(unlock(vault, 'recovery', 'AAAA'));
  await assert.rejects(openJson(key, 'notes', 'b', sealed), 'notatki nie da się podstawić pod inny identyfikator');
  await assert.rejects(openJson((await createVault('dobre hasło ż')).key, 'notes', 'a', sealed), 'to samo hasło na innym urządzeniu daje inny klucz');
  await assert.rejects(openJson(key, 'events', 'a', sealed), 'notatki nie da się podstawić jako wydarzenia');
  assert.notEqual((await sealJson(key, 'notes', 'a', note)).data, sealed.data);

  const changed = await changePassword(vault, 'recovery', code, 'nowe hasło 123');
  assert.deepEqual(await openJson(await unlock(changed, 'password', 'nowe hasło 123'), 'notes', 'a', sealed), note);
  assert.deepEqual(await openJson(await unlock(changed, 'recovery', code), 'notes', 'a', sealed), note);
  await assert.rejects(unlock(changed, 'password', 'dobre hasło ż'));
  await assert.rejects(changePassword(vault, 'password', 'zgaduję', 'x'));
});
