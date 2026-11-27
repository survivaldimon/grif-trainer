// Привычка: серия дней (grif.streak), разгрузка не рвёт серию, напоминание и установка в профиле, EN без кириллицы. Запуск: npm test
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');
const URL_BASE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const CYR = /[Ѐ-ӿ]/;

async function openApp(page, hash, now, days) {
  await page.addInitScript(d => { try {
    localStorage.setItem('grif.time', '60');
    if (d) localStorage.setItem('grif.streak', JSON.stringify({ d, best: 0 }));
  } catch (e) {} }, days || null);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(new Date(now));
  await page.goto(URL_BASE + '#' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif && !!window.__grif.hbStreak);
  return errors;
}

test('серия: дни подряд от 10 минут, сегодня не рвёт, лучшая', async ({ page }) => {
  const errors = await openApp(page, 'ru', '2026-11-12T12:00:00', {
    '2026-11-11': 700, '2026-11-10': 600, '2026-11-09': 599, '2026-11-08': 900, '2026-11-07': 900, '2026-11-06': 900 });
  let s = await page.evaluate(() => window.__grif.hbStreak());
  expect(s).toMatchObject({ cur: 2, best: 3, today: false });
  await expect(page.locator('#streakCur')).toHaveText('2 дня подряд');
  await expect(page.locator('#streakBest')).toHaveText('3');
  // сегодня набираем 10 минут — серия 3, сохраняется в grif.streak
  await page.evaluate(() => { const G = window.__grif; for (let k = 0; k < 301; k++) G.hbTick(2); G.hbSave(); G.hbRender(); });
  s = await page.evaluate(() => window.__grif.hbStreak());
  expect(s).toMatchObject({ cur: 3, today: true });
  const ls = await page.evaluate(() => JSON.parse(localStorage.getItem('grif.streak')));
  expect(ls.d['2026-11-12']).toBeGreaterThanOrEqual(600);
  expect(ls.best).toBe(3);
  expect(errors).toEqual([]);
});

test('серия: пропуск в разгрузочную неделю не рвёт, обычный пропуск рвёт', async ({ page }) => {
  // разгрузка цикла 1 — 2026-11-23…29; 26-го пропуск
  await openApp(page, 'ru', '2026-11-28T12:00:00', { '2026-11-27': 900, '2026-11-25': 900, '2026-11-24': 900, '2026-11-22': 900, '2026-11-20': 900 });
  const s = await page.evaluate(() => window.__grif.hbStreak());
  // 27, (26 разгрузка), 25, 24, (23 разгрузка), 22, 21 — пропуск не в разгрузку: стоп
  expect(s.cur).toBe(4);
});

test('профиль: установка и напоминание, EN без кириллицы', async ({ page }) => {
  const errors = await openApp(page, 'en', '2026-11-12T12:00:00');
  await page.locator('#setBtn').click();
  await expect(page.locator('#installRow')).toBeVisible();
  await expect(page.locator('#installHint')).toBeVisible();
  await expect(page.locator('#remindAt')).toHaveValue('19:00');
  await page.locator('#remindAt').fill('07:30');
  await page.locator('#remindAt').dispatchEvent('change');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('grif.remind')))).toMatchObject({ at: '07:30' });
  const txt = await page.evaluate(() => ['installRow', 'remindRow', 'streakCard'].map(id => { const e = document.getElementById(id); return e.innerText + [...e.querySelectorAll('*')].map(x => (x.getAttribute('aria-label') || '') + (x.getAttribute('title') || '')).join('') + (e.title || ''); }).join('\n'));
  expect(txt).not.toMatch(CYR);
  expect(await page.evaluate(() => navigator.serviceWorker ? navigator.serviceWorker.controller : null)).toBeNull();
  expect(errors).toEqual([]);
});
