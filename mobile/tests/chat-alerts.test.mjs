import test from 'node:test';
import assert from 'node:assert/strict';
import { alertFor, merge } from '../src/lib/chat-alerts-plan.ts';

const w = (last_message, last_invite = null) => ({ last_message, last_invite });
test('każda nowość powiadamia raz', () => {
  assert.equal(alertFor(null, w(null)), null);
  assert.equal(alertFor(null, w(5)), 'Masz nową wiadomość');
  assert.equal(alertFor(w(5), w(5)), null);
  assert.equal(alertFor(w(5), w(6, '2027-01-01')), 'Masz nowe wiadomości i zaproszenie');
  assert.equal(alertFor(w(5, '2027-01-01'), w(5, '2027-01-02')), 'Ktoś zaprasza Cię do rozmowy');
  const read = merge(w(9, '2027-01-02'), w(null));
  assert.deepEqual(read, w(9, '2027-01-02'));
  assert.equal(alertFor(read, w(8)), null, 'starsza nieprzeczytana nie wraca');
});
