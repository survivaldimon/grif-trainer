// Барабанный луп вместо метронома и звуковой аудит: переключатель, grif.click, грувы по размерам и делениям,
// та же сетка, паузы рывков, остановка снимает запланированные удары, отставшая сетка догоняет часы без пачки ударов.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const URL_BASE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const CYR = /[Ѐ-ӿ]/;

async function openApp(page, hash) {
  await page.addInitScript(() => { try { if (localStorage.getItem('grif.time') == null) localStorage.setItem('grif.time', '60'); } catch (e) {} });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(new Date('2026-11-22T12:00:00'));
  await page.goto(URL_BASE + '#' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  return errors;
}
const toSession = page => page.evaluate(() => window.__grif.setView('session'));

test('переключатель «Метроном | Барабаны» и грув сохраняются в grif.click', async ({ page }) => {
  const errors = await openApp(page, 'ru');
  await toSession(page);
  expect(await page.evaluate(() => window.__grif.Mt.mode)).toBe('metro');
  await page.click('#clickSw button[data-click="drums"]');
  await expect(page.locator('#clickSw button[data-click="drums"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#mToggle')).toHaveAttribute('data-l', 'Барабаны');
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('grif.click')))).toEqual({ m: 'drums', g: 'auto' });
  // по жанру: метал — двойная бочка
  expect(await page.evaluate(() => window.__grif.grooveNow())).toBe('metal');
  await page.locator('#mAdv summary').click();
  await page.selectOption('#mGroove', 'funk');
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('grif.click')))).toEqual({ m: 'drums', g: 'funk' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  expect(await page.evaluate(() => [window.__grif.Mt.mode, window.__grif.Mt.groove, document.getElementById('mGroove').value])).toEqual(['drums', 'funk', 'funk']);
  expect(errors).toEqual([]);
});

test('грув по жанру по умолчанию', async ({ page }) => {
  await openApp(page, 'ru');
  const r = await page.evaluate(() => {
    const G = window.__grif, out = {};
    ['metal', 'blues', 'jazz', 'funk', 'fingerstyle'].forEach(g => { G.setGenre(g); out[g] = G.grooveNow(); });
    return out;
  });
  expect(r).toEqual({ metal: 'metal', blues: 'shuffle', jazz: 'jazz', funk: 'funk', fingerstyle: 'rock' });
});

test('грувы: все стили на всех размерах и делениях дают удары внутри доли, на сильной доле есть удар', async ({ page }) => {
  await openApp(page, 'ru');
  const bad = await page.evaluate(() => {
    const G = window.__grif, Mt = G.Mt, out = [];
    const METERS = { '4/4': [4], '3/4': [3], '6/8': [3, 3], '5/8': [3, 2], '7/8': [2, 2, 3], '9/8': [2, 2, 2, 3], '11/8': [3, 3, 3, 2], '12/8': [3, 3, 3, 3], '13/16': [4, 4, 5] };
    Object.entries(METERS).forEach(([m, gr]) => {
      const n = gr.reduce((a, b) => a + b, 0), gs = new Set(); let c = 0; gr.forEach(g => { gs.add(c); c += g; });
      Mt.meter = m;
      [1, 2, 3, 4, 6, 'sw'].forEach(sub => {
        G.setSub(sub);
        G.GROOVES.forEach(st => {
          for (let p = 0; p < n; p++) {
            const h = G.grooveHits(st, p, n, gs, 0);
            if (!h.length) out.push([m, sub, st, p, 'пусто']);
            h.forEach(([f, k, v]) => { if (!(f >= 0 && f < 1) || !'kshoprc'.includes(k) || !(v > 0 && v <= 1)) out.push([m, sub, st, p, f, k, v]); });
            if (p === 0 && !h.some(x => x[0] === 0)) out.push([m, sub, st, 'нет удара на сильной доле']);
          }
          // бочка или малый хоть раз за такт (кроме джаза, где бочка тихая — но тоже есть)
          let ks = 0; for (let p = 0; p < n; p++) ks += G.grooveHits(st, p, n, gs, 0).filter(x => x[1] === 'k' || x[1] === 's').length;
          if (!ks) out.push([m, sub, st, 'нет бочки и малого']);
        });
      });
    });
    // метал: двойная бочка по делению; свинг — удары на 2/3 доли
    Mt.meter = '4/4'; G.setSub(4);
    const gs = new Set([0]);
    if (G.grooveHits('metal', 1, 4, gs, 0).filter(x => x[1] === 'k').length !== 4) out.push('метал 16-е');
    G.setSub('sw');
    if (!G.grooveHits('rock', 1, 4, gs, 0).some(x => Math.abs(x[0] - 2 / 3) < 1e-9)) out.push('свинг рок');
    if (!G.grooveHits('shuffle', 1, 4, gs, 0).some(x => Math.abs(x[0] - 2 / 3) < 1e-9)) out.push('шаффл');
    G.setSub(1);
    return out;
  });
  expect(bad).toEqual([]);
});

test('барабаны идут по сетке метронома; пауза рывков — только хэт; стоп снимает запланированное; отставание догоняется молча', async ({ page }) => {
  const errors = await openApp(page, 'ru');
  await toSession(page);
  await page.click('#clickSw button[data-click="drums"]');
  await page.click('#mToggle');
  await page.waitForTimeout(400);
  const r = await page.evaluate(async () => {
    const G = window.__grif, Mt = G.Mt, c = Mt.ctx;
    const res = { on: Mt.on, state: c.state, nodes: Mt.nodes.length, q: Mt.q.length >= 0 };
    // пауза рывков: в роке на сильной доле только хэт (2 узла шума на 2 восьмых)
    G.setClick('drums', 'rock');
    const before = Mt.nodes.length;
    G.drumPulse(c.currentTime + 1, 0, 4, new Set([0]), true);
    res.rest = Mt.nodes.length - before;
    // контекст «стоял» 5 с: сетка отстала — следующий тик не должен выдать пачку ударов
    Mt.next = c.currentTime - 5;
    const n0 = Mt.nodes.length;
    await new Promise(r => setTimeout(r, 120));
    res.catchUp = Mt.nodes.length - n0;
    res.ahead = Mt.next >= c.currentTime;
    // стоп: все будущие удары сняты
    document.getElementById('mToggle').click();
    res.after = Mt.nodes.length;
    return res;
  });
  expect(r.on).toBe(true);
  expect(r.nodes).toBeGreaterThan(0);
  expect(r.rest).toBe(2);
  expect(r.catchUp).toBeLessThan(40);
  expect(r.ahead).toBe(true);
  expect(r.after).toBe(0);
  expect(errors).toEqual([]);
});

test('EN: переключатель и грувы без кириллицы', async ({ page }) => {
  await openApp(page, 'en');
  await toSession(page);
  const txt = await page.evaluate(() => [document.getElementById('clickSw').textContent, document.getElementById('clickSw').getAttribute('aria-label'), document.getElementById('mGrooveL').textContent, document.getElementById('mGroove').textContent, document.getElementById('mToggle').dataset.l].join(' '));
  expect(txt).not.toMatch(CYR);
  expect(txt).toContain('Drums');
});
