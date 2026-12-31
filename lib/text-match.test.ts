import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesText } from './text-match.ts';

test('hasło pasuje do rodzaju miejsca, także w liczbie mnogiej', () => {
  assert.ok(matchesText('apteka', ['Gemini', 'Apteka']));
  assert.ok(matchesText('Apteki', ['Gemini', 'Apteka']));
  assert.ok(matchesText('restauracje', ['Ha Noi 2', 'Restauracja', 'vietnamese']));
  assert.ok(matchesText('pizza', ["Papa John's", 'Restauracja', 'pizza']));
});

test('polskie znaki i wielkość liter nie mają znaczenia', () => {
  assert.ok(matchesText('zabka', ['Żabka', 'Sklep']));
  assert.ok(matchesText('ŻABKA', ['Żabka', 'Sklep']));
  assert.ok(matchesText('lodziarnia', ['Lukullus', 'Lodziarnia']));
  assert.ok(matchesText('salon pieknosci', ['Ewa', 'Salon piękności']));
});

test('muszą pasować wszystkie słowa, a adres i puste hasło nie pasują', () => {
  assert.ok(matchesText('carrefour express', ['Carrefour Express', 'Sklep']));
  assert.ok(!matchesText('carrefour market', ['Carrefour Express', 'Sklep']));
  assert.ok(!matchesText('Puławska 12', ['Apteka Puławska', 'Apteka']));
  assert.ok(!matchesText(' , ', ['Apteka']));
  assert.ok(!matchesText('bar', ['Zubar', 'Sklep']));
});
