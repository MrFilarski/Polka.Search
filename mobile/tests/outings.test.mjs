import test from 'node:test';
import assert from 'node:assert/strict';
import { collectOutings, describe, MAX_OPTIONS, pack, parse } from '../src/lib/outings-plan.ts';

const option = (name, patch) => ({ name, address: 'Puławska 1', date: '2027-01-05', start: '18:00', ...patch });
const plan = { t: 'plan', id: 'p1', title: 'Kolacja', options: [option('Relaks'), option('Bar')], people: 2 };
const vote = (yes, id = 'p1') => ({ t: 'vote', id, yes });
const final = (o, id = 'p1') => ({ t: 'final', id, title: 'Kolacja', option: o });
const me = (contact, message) => ({ mine: true, contact, message });
const them = (contact, message) => ({ mine: false, contact, message });

test('obca treść', () => {
  assert.deepEqual(parse(pack(plan)), plan);
  assert.equal(parse('zwykły tekst'), null);
  assert.equal(describe('zwykły tekst'), 'zwykły tekst');
  assert.equal(describe(pack(plan)), 'Propozycja wyjścia: Kolacja (Relaks, Bar)');
  for (const bad of [{ ...plan, id: 'a b' }, { ...plan, options: [] }, { ...plan, options: Array(MAX_OPTIONS + 1).fill(option('x')) }, { ...plan, options: [null] }, { ...plan, title: 5 },
    { ...plan, options: [option('x', { date: '2027-99-01' })] }, { ...plan, options: [option('x', { start: '25:00' })] }, { t: 'vote', id: 'p1' }, null, { t: 'inne', id: 'p1', title: 'x' }]) assert.equal(parse(pack(bad)), null, JSON.stringify(bad));
  assert.equal(parse(pack({ ...plan, title: 'x'.repeat(500) })).title.length, 80);
  assert.deepEqual(parse(pack(vote([1, 1, -1, 7, '0']))).yes, [1]);
});

test('u organizatora', () => {
  const [o] = collectOutings([me(1, plan), me(2, plan), them(1, vote([0])), them(1, vote([1])), them(3, vote([0]))]);
  assert.equal(o.organizer, null);
  assert.deepEqual(o.guests, [{ contact: 1, yes: [1], told: false }, { contact: 2, yes: null, told: false }], 'liczy się ostatni głos i tylko od zaproszonych');
  const [d] = collectOutings([me(1, plan), me(2, plan), me(1, final(option('Bar')))]);
  assert.equal(d.final.name, 'Bar');
  assert.deepEqual(d.guests.map(g => g.told), [true, false]);
});

test('u gościa i przy podszywaniu się', () => {
  const [o] = collectOutings([them(1, plan), me(1, vote([1, 2])), them(1, final(option('Relaks')))]);
  assert.deepEqual([o.organizer, o.myVote, o.final.name], [1, [1], 'Relaks']);
  const all = collectOutings([me(1, plan), them(1, { ...plan, title: 'Podmiana' }), them(1, final(option('Pułapka')))]);
  const own = all.find(x => x.organizer === null);
  assert.deepEqual([all.length, own.title, own.final], [2, 'Kolacja', null]);
  assert.deepEqual(collectOutings([them(1, vote([0])), them(1, final(option('x')))]), []);
});
