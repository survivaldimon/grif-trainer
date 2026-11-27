// Анонимные метрики (js/metrics.js): события копятся в grif.evq, на file:// ничего не отправляется. Запуск: npm test
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const URL_BASE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;

async function openApp(page, hash) {
  await page.addInitScript(() => { try { if (localStorage.getItem('grif.time') == null) localStorage.setItem('grif.time', '60'); } catch (e) {} });
  const errors = [], reqs = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (/supabase\.co/.test(r.url())) reqs.push(r.url()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(new Date('2026-11-04T12:00:00'));
  await page.goto(URL_BASE + '#' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif && !!localStorage.getItem('grif.evq'));
  return { errors, reqs };
}
const evq = page => page.evaluate(() => JSON.parse(localStorage.getItem('grif.evq')));

test('visit раз в день, start, seg, finish — в очереди; сеть не трогается', async ({ page }) => {
  const { errors, reqs } = await openApp(page, 'en');
  let q = await evq(page);
  expect(q.q.map(e => e.event)).toEqual(['visit']);
  const v = q.q[0];
  const ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,64})$/;
  expect(v.did).toMatch(ID);
  expect(v.cid).toMatch(ID);
  expect(v).toMatchObject({ day: '2026-11-04', genre: 'metal', inst: 'guitar', plan_min: 60, lang: 'en', kind: null, sec: null });
  expect(Object.keys(v).sort()).toEqual(['cid', 'day', 'did', 'event', 'genre', 'inst', 'kind', 'lang', 'plan_min', 'sec'].sort());
  // нет IP, UA и прочего
  expect(JSON.stringify(q)).not.toMatch(/Mozilla|userAgent/);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  await page.waitForTimeout(50);
  q = await evq(page);
  expect(q.q.filter(e => e.event === 'visit').length).toBe(1);
  expect(q.q[0].did).toBe(v.did);

  await page.click('#startBtn');
  await page.evaluate(() => {
    const G = window.__grif, li = j => document.querySelectorAll('#planList li')[j];
    li(1).click(); G.st.running = true;
    for (let t = 0; t < 40; t++) G.prTick(1);
    li(2).click();
    for (let t = 0; t < 5; t++) G.prTick(1);
    li(3).click();
    G.openSummary();
  });
  q = await evq(page);
  const ev = q.q.map(e => e.event);
  expect(ev).toEqual(['visit', 'start', 'seg', 'finish']);
  const seg = q.q[2];
  expect(seg.sec).toBe(40);
  expect(typeof seg.kind).toBe('string');
  expect(q.q.every(e => e.did === v.did)).toBe(true);
  // did и evq не синхронизируются с аккаунтом
  const keys = await page.evaluate(() => window.__grifStore.keys);
  expect(keys).not.toContain('did');
  expect(keys).not.toContain('evq');
  await page.waitForTimeout(2300); // окно отправки прошло — на file:// запросов нет, очередь цела
  expect(reqs).toEqual([]);
  expect((await evq(page)).q.length).toBe(4);
  expect(errors).toEqual([]);
});

test('невалидное событие не попадает в очередь, старый did не того формата заменяется', async ({ page }) => {
  await page.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('grif.did', JSON.stringify('lb1x2zq9abc')); } } catch (e) {} });
  const { errors } = await openApp(page, 'en');
  const n = await page.evaluate(() => { mtTrack('nope'); mtTrack('seg', { kind: 'focus', sec: -5 }); mtTrack('seg', { kind: 'x'.repeat(40), sec: 20 }); return JSON.parse(localStorage.getItem('grif.evq')).q.length; });
  expect(n).toBe(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('grif.did')))).toMatch(/^[0-9a-f-]{32,36}$/);
  expect(errors).toEqual([]);
});

test('signin считается раз в день', async ({ page }) => {
  const { errors } = await openApp(page, 'ru');
  await page.evaluate(() => {
    window.__grifStore.user = 'u1';
    window.dispatchEvent(new Event('grif:user'));
    window.dispatchEvent(new Event('grif:user'));
  });
  expect((await evq(page)).q.filter(e => e.event === 'signin').length).toBe(1);
  expect(errors).toEqual([]);
});

test('без localStorage ничего не падает', async ({ page }) => {
  await page.addInitScript(() => {
    const bad = () => { throw new Error('blocked'); };
    Object.defineProperty(window, 'localStorage', { get: bad });
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL_BASE + '#en', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  await page.waitForTimeout(100);
  expect(errors).toEqual([]);
});
