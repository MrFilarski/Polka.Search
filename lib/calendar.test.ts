import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, calendarLink, draftError, draftFromHash, emptyDraft, eventsOn, monthGrid, occursOn } from './calendar.ts';

const make = (patch: object) => ({ ...emptyDraft('2026-01-31'), title: 'X', ...patch });

test('daty i siatka miesiąca', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30'); // zmiana czasu
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  const grid = monthGrid('2026-12');
  assert.equal(grid[0], '2026-11-30');
  assert.equal(grid.at(-1), '2027-01-03');
  assert.equal(monthGrid('2027-02').length, 28);
});

test('powtarzanie', () => {
  assert.ok(occursOn(make({ repeat: 'monthly' }), '2026-03-31'));
  assert.ok(!occursOn(make({ repeat: 'monthly' }), '2026-02-28'));
  assert.ok(!occursOn(make({ repeat: 'monthly' }), '2025-12-31'), 'nie przed pierwszym terminem');
  assert.ok(occursOn(make({ repeat: 'weekly' }), '2026-04-04'), 'tydzień przez zmianę czasu');
  assert.ok(!occursOn(make({ repeat: 'weekly', until: '2026-02-10' }), '2026-02-14'));
  assert.ok(occursOn(make({ repeat: 'yearly' }), '2030-01-31'));
  assert.ok(!occursOn(make({}), '2026-02-07'));
});

test('wydarzenia kilkudniowe', () => {
  const trip = make({ endDate: '2026-02-02' });
  assert.deepEqual(['2026-01-30', '2026-01-31', '2026-02-02', '2026-02-03'].map(d => occursOn(trip, d)), [false, true, true, false]);
  const weekly = make({ endDate: '2026-02-01', repeat: 'weekly' });
  assert.deepEqual(['2026-02-07', '2026-02-08', '2026-02-09'].map(d => occursOn(weekly, d)), [true, true, false]);
});

test('kolejność i sprawdzanie formularza', () => {
  const all = [make({ id: 'b', start: '18:00' }), make({ id: 'a', start: '09:30' }), make({ id: 'c' })] as never;
  assert.deepEqual(eventsOn(all, '2026-01-31').map(e => e.id), ['c', 'a', 'b']);
  assert.equal(draftError(make({ start: '10:00', end: '11:00' })), '');
  assert.ok(draftError(make({ start: '10:00', end: '09:00' })));
  assert.equal(draftError(make({ start: '22:00', end: '02:00', endDate: '2026-02-01' })), '');
  assert.ok(draftError(make({ title: ' ' })));
});

test('link z tablicy', () => {
  const read = (link: string) => draftFromHash(link.slice(link.indexOf('#')));
  const d = read(calendarLink({ name: 'Koncert & więcej #1', address: 'Puławska 1', eventDate: '2027-01-05', website: 'https://example.com/?a=1' }))!;
  assert.deepEqual([d.title, d.date, d.start, d.place, d.note], ['Koncert & więcej #1', '2027-01-05', '', 'Puławska 1', 'https://example.com/?a=1']);
  assert.match(read(calendarLink({ name: 'X', address: '', eventDate: '2027-01-05T18:00:00Z' }))!.start, /^\d\d:\d\d$/);
  for (const bad of ['#add=%7B', '#add=null', '#add=' + encodeURIComponent('{"date":"2027-02-31"}'), '#x']) assert.equal(draftFromHash(bad), null);
});
