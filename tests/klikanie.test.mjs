import test, { after, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import puppeteer from 'puppeteer';

// Wymaga wcześniejszego `npm run build`
const PORT = process.env.TEST_PORT ?? '3111';
const BASE = `http://localhost:${PORT}`;
const CHROME = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/opt/pw-browsers/chromium'].find(p => p && existsSync(p));
// Zapamiętane odpowiedzi map przesłoniłyby miejsca z fake-net.mjs, a potem trafiły z testu do zwykłego uruchomienia
const clearCache = () => rmSync('.next/cache/fetch-cache', { recursive: true, force: true });

let server, browser, context, page, errors;

before(async () => {
  clearCache();
  server = spawn(process.execPath, ['--import', './tests/fake-net.mjs', 'node_modules/next/dist/bin/next', 'start', '-p', PORT], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ready, failed) => {
    server.stdout.on('data', d => String(d).includes('Ready') && ready());
    server.on('exit', code => failed(new Error(`Serwer nie wystartował (kod ${code})`)));
  });
  browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
}, { timeout: 60000 });

after(async () => {
  await browser?.close();
  server?.kill();
  clearCache();
});

beforeEach(async () => {
  context = await browser.createBrowserContext();
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request', r => {
    const url = new URL(r.url());
    if (!url.protocol.startsWith('http') || url.origin === BASE) return r.continue();
    if (url.hostname !== 'nominatim.openstreetmap.org') return r.abort();
    const found = /puławska/i.test(url.searchParams.get('q') ?? '');
    return r.respond({
      headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json',
      body: JSON.stringify(found ? [{ lat: '52.1745', lon: '20.9965', display_name: 'Puławska 12, Mokotów, Warszawa' }] : []),
    });
  });
});

afterEach(async () => {
  await context.close();
  assert.deepEqual(errors, [], 'błędy JavaScript na stronie');
});

const seeText = text => page.waitForFunction(t => document.body.innerText.includes(t), {}, text);
const click = text => page.locator(`::-p-xpath(//button[normalize-space()="${text}"])`).click();
const names = () => page.$$eval('.hero-title, .grid-title', all => all.map(e => e.textContent));

async function search(text) {
  await page.locator('.aisb-input').fill(text);
  await page.click('.aisb-ai-btn');
}

test('hasło w wyszukiwarce pokazuje pasujące miejsca, a „Wyczyść” przywraca wszystkie', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  assert.equal((await names()).length, 4);
  await search('apteki');
  await seeText('W pobliżu: apteki (2)');
  assert.deepEqual(await names(), ['Apteka Testowa', 'Zdrowit']);
  await click('Wyczyść');
  await page.waitForFunction(() => document.querySelectorAll('.hero-title, .grid-title').length === 4);
});

test('adres przenosi mapę, a nieznane hasło daje jasny komunikat', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await search('Puławska 12');
  await page.waitForFunction(() => document.querySelector('.locate-mini-btn').textContent.includes('Puławska 12'));
  await search('qwertyzx');
  await seeText('Nie znaleziono w pobliżu takiego miejsca ani takiego adresu.');
});

test('zakładka pokazuje tylko swoje miejsca, a miejsce się otwiera', async () => {
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await click('Jedzenie');
  await page.waitForFunction(() => document.querySelectorAll('.hero-title, .grid-title').length === 1);
  assert.deepEqual(await names(), ['Bistro Testowe']);
  await page.click('.hero-title .card-open');
  await page.waitForSelector('[role=dialog]');
});

test('notatka przetrwa zablokowanie i ponowne otwarcie strony', async () => {
  const password = 'haslo-testowe-1';
  await page.goto(`${BASE}/notes`, { waitUntil: 'networkidle2' });
  await page.locator('#notes-password').fill(password);
  await page.locator('#notes-repeat').fill(password);
  await click('Ustaw hasło');
  await page.locator('.notes-check input').click();
  await click('Gotowe');
  await click('Nowa notatka');
  await page.locator('.notes-title').fill('Lista zakupów');
  await page.locator('.notes-body').fill('mleko i chleb');
  await click('← Notatki');
  await seeText('mleko i chleb');
  await click('Zablokuj');
  await page.reload({ waitUntil: 'networkidle2' });
  await page.locator('#notes-password').fill('zle-haslo-123');
  await click('Otwórz');
  await seeText('Nieprawidłowe hasło.');
  await page.locator('#notes-password').fill(password);
  await click('Otwórz');
  await seeText('mleko i chleb');
});

for (const [path, text] of [['/calendar', 'Ustaw hasło, żeby otworzyć'], ['/drive', 'Ustaw hasło, żeby otworzyć'], ['/prywatnosc', 'Notatki, kalendarz i dysk']]) {
  test(`${path} się wczytuje`, async () => {
    const res = await page.goto(BASE + path, { waitUntil: 'networkidle2' });
    assert.equal(res.status(), 200);
    await seeText(text);
  });
}
