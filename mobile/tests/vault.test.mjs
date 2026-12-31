process.env.TZ = 'Europe/Warsaw';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import * as web from '../../lib/vault.ts';
import { emptyDraft } from '../../lib/calendar.ts';
import { backupKey, makeBackup, newCode, openItem, parseBackup, sealItem } from '../src/lib/vault.ts';
import { planReminders, reminderText } from '../src/lib/reminders-plan.ts';

const rnd = n => new Uint8Array(randomBytes(n));
const note = { id: 'a', title: 'Zażółć', body: '🙂' };

test('kopia z telefonu otwiera się na stronie', async () => {
  const key = rnd(32), code = newCode(rnd);
  const b = parseBackup(JSON.stringify(makeBackup(key, code, { notes: [sealItem(key, 'notes', note, rnd)], events: [sealItem(key, 'events', note, rnd)] }, rnd)));
  assert.ok(!JSON.stringify(b).includes(code));
  for (const [slot, secret] of [['password', code], ['recovery', code.toLowerCase().replaceAll('-', ' ')]]) {
    const k = await web.unlock(b.vault, slot, secret);
    assert.deepEqual(await web.openJson(k, 'notes', 'a', b.notes[0]), note);
    assert.deepEqual(await web.openJson(k, 'events', 'a', b.events[0]), note);
  }
  const changed = await web.changePassword(b.vault, 'recovery', code, 'nowe hasło 1');
  assert.deepEqual(await web.openJson(await web.unlock(changed, 'password', 'nowe hasło 1'), 'notes', 'a', b.notes[0]), note);
});

test('kopia ze strony otwiera się na telefonie', async () => {
  const { vault, code, key } = await web.createVault('hasło na stronie');
  const b = parseBackup(JSON.stringify({ app: 'polka-notes', v: 1, vault, notes: [{ id: 'a', ...(await web.sealJson(key, 'notes', 'a', note)) }] }));
  assert.deepEqual(openItem(backupKey(b, code), 'notes', b.notes[0]), note);
  assert.throws(() => backupKey(b, newCode(rnd)));
  assert.throws(() => openItem(backupKey(b, code), 'events', b.notes[0]));
  assert.throws(() => openItem(backupKey(b, code), 'notes', { ...b.notes[0], id: 'b' }));
});

test('uszkodzony plik', () => {
  for (const bad of ['{}', 'null', '{"app":"polka-notes","v":1,"notes":[]}']) assert.throws(() => parseBackup(bad));
});

test('przypomnienia', () => {
  const at = (...a) => new Date(...a).getTime();
  const ev = patch => ({ ...emptyDraft('2027-03-26'), id: 'x', title: 'Dentysta', place: 'Puławska', start: '18:00', remind: 60, ...patch });
  const now = at(2027, 2, 26, 12, 0);
  assert.deepEqual(planReminders([ev()], now).map(r => r.at), [at(2027, 2, 26, 17, 0)]);
  assert.deepEqual(planReminders([ev()], at(2027, 2, 26, 17, 30)), [], 'minione się nie planuje');
  assert.deepEqual(planReminders([ev({ remind: undefined })], now), []);
  const [, second] = planReminders([ev({ repeat: 'weekly' })], now);
  assert.equal(second.at, at(2027, 3, 2, 17, 0), 'ta sama godzina po zmianie czasu');
  assert.equal(planReminders([ev({ date: '2027-03-28', remind: 1440 })], now)[0].at, at(2027, 2, 27, 18, 0));
  assert.equal(planReminders([ev({ date: '2027-03-29', start: '', remind: 0 })], now)[0].at, at(2027, 2, 29, 9, 0));
  assert.equal(planReminders([ev({ repeat: 'daily' }), ev({ id: 'y', repeat: 'daily', start: '08:00' })], now).length, 50);
  const [r] = planReminders([ev()], now);
  assert.deepEqual(reminderText(r, false), { title: 'Polka.Calendar', body: 'Masz wydarzenie dziś o 18:00' });
  assert.deepEqual(reminderText(r, true), { title: 'Dentysta', body: 'dziś o 18:00 · Puławska' });
});
