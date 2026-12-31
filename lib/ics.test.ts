process.env.TZ = 'Europe/Warsaw';
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, occursOn, type CalendarEvent } from './calendar.ts';
import { icsFiles, parseIcs } from './ics.ts';

const ics = (...events: string[]) => `BEGIN:VCALENDAR\r\n${events.map((e, i) => `BEGIN:VEVENT\r\nUID:u${i}\r\n${e.trim().replace(/\n\s*/g, '\r\n')}\r\nEND:VEVENT`).join('\r\n')}\r\nEND:VCALENDAR\r\n`;
const one = async (e: string) => (await parseIcs(ics(e))).events;
const days = (events: CalendarEvent[], from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i)).filter(d => events.some(e => occursOn(e, d)));

test('daty, strefy i teksty', async () => {
  const [a] = await one('SUMMARY:Lunch\\, Ala\nDTSTART:20270701T100000Z\nDTEND:20270701T113000Z\nBEGIN:VALARM\nSUMMARY:alarm\nEND:VALARM');
  assert.deepEqual([a.title, a.date, a.start, a.end, a.endDate], ['Lunch, Ala', '2027-07-01', '12:00', '13:30', '']);
  const [ny] = await one('SUMMARY:NY\nDTSTART;TZID=America/New_York:20270110T200000\nDURATION:PT2H');
  assert.deepEqual([ny.date, ny.start, ny.end], ['2027-01-11', '02:00', '04:00']);
  const [odd] = await one('SUMMARY:x\nDTSTART;TZID="Dziwna: strefa":20270110T200000');
  assert.equal(odd.start, '20:00');
  const [trip] = await one('SUMMARY:Wyjazd\nDTSTART;VALUE=DATE:20270101\nDTEND;VALUE=DATE:20270104');
  assert.deepEqual([trip.start, trip.endDate], ['', '2027-01-03']);
  const [day] = await one('SUMMARY:Dzień\nDTSTART;VALUE=DATE:20270101\nDTEND;VALUE=DATE:20270102');
  assert.equal(day.endDate, '');
  const [night] = await one('SUMMARY:Do północy\nDTSTART:20270101T190000\nDTEND:20270102T000000');
  assert.deepEqual([night.endDate, night.end], ['', '23:59']);
  assert.equal((await parseIcs('BEGIN:VEVENT\r\nDTSTART:20270101\r\nSUMMARY:dłu\r\n gie\r\nEND:VEVENT')).events[0].title, 'długie');
});

test('powtarzanie', async () => {
  const mwf = await one('SUMMARY:x\nDTSTART:20270106T080000\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=4');
  assert.deepEqual(days(mwf, '2027-01-01', 40), ['2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13']);
  const two = await one('SUMMARY:x\nDTSTART;TZID=Europe/Warsaw:20270106T080000\nRRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270203T225959Z\nEXDATE;TZID=Europe/Warsaw:20270120T080000');
  assert.deepEqual(days(two, '2027-01-01', 60), ['2027-01-06', '2027-01-18', '2027-02-01', '2027-02-03']);
  const work = await one('SUMMARY:x\nDTSTART:20270104T080000\nRRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR');
  assert.equal(days(work, '2027-01-04', 7).length, 5);
  const quarter = await one('SUMMARY:x\nDTSTART;VALUE=DATE:20270115\nRRULE:FREQ=MONTHLY;INTERVAL=3');
  assert.deepEqual(days(quarter, '2027-01-01', 200), ['2027-01-15', '2027-04-15', '2027-07-15']);
  const odd = await parseIcs(ics('SUMMARY:Zebranie\nDTSTART:20270112T080000\nRRULE:FREQ=MONTHLY;BYDAY=2TU'));
  assert.deepEqual(odd.simplified, ['Zebranie']);
  assert.equal(odd.events[0].repeat, 'none');
});

test('przeniesiony i odwołany termin serii, ponowny import', async () => {
  const file = ics('SUMMARY:Seria\nDTSTART:20270104T080000\nRRULE:FREQ=WEEKLY')
    + 'BEGIN:VEVENT\r\nUID:u0\r\nRECURRENCE-ID:20270111T080000\r\nDTSTART:20270112T090000\r\nSUMMARY:Seria\r\nEND:VEVENT\r\n'
    + 'BEGIN:VEVENT\r\nUID:u0\r\nRECURRENCE-ID:20270118T080000\r\nDTSTART:20270118T080000\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\n';
  const { events } = await parseIcs(file);
  assert.deepEqual(days(events, '2027-01-01', 26), ['2027-01-04', '2027-01-12', '2027-01-25']);
  assert.deepEqual((await parseIcs(file)).events.map(e => e.id), events.map(e => e.id));
  assert.equal(new Set(events.map(e => e.id)).size, 2);
});

test('plik, który nie jest archiwum', async () => {
  assert.deepEqual(await icsFiles(new Blob(['BEGIN:VCALENDAR'])), ['BEGIN:VCALENDAR']);
});
