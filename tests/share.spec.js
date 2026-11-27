// «Поделиться» (рифф дня, итог) и польза входа: баннер после первой тренировки, превью «Прогресса». Запуск: npm test
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const URL_BASE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const CYR = /[Ѐ-ӿ]/;

async function openApp(page, hash, share) {
  await page.addInitScript(share => {
    try { if (localStorage.getItem('grif.time') == null) localStorage.setItem('grif.time', '60'); } catch (e) {}
    window.__shared = [];
    if (share) {
      navigator.canShare = () => true;
      navigator.share = async d => { window.__shared.push({ text: d.text, url: d.url, files: (d.files || []).map(f => ({ name: f.name, type: f.type, size: f.size })) }); };
    } else {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__shared.push({ text: t, files: [] }); } }, configurable: true });
    }
  }, share);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(new Date('2026-11-04T12:00:00'));
  await page.goto(URL_BASE + '#' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  return errors;
}
const shared = page => page.waitForFunction(() => window.__shared.length > 0).then(() => page.evaluate(() => window.__shared));

for (const lang of ['ru', 'en']) {
  test(`рифф дня: Web Share с картинкой PNG и ссылкой с жанром и инструментом (${lang})`, async ({ page }) => {
    const errors = await openApp(page, 'blues-bass-' + lang, true);
    await page.click('#riffCard [data-share="riff"]');
    const [s] = await shared(page);
    expect(s.files[0].type).toBe('image/png');
    expect(s.files[0].size).toBeGreaterThan(5000);
    expect(s.text).toContain('riffgym.app/#blues-bass-' + lang);
    expect(await page.evaluate(() => window.__shareTab)).toBeGreaterThan(0); // таб техники дня нарисован на картинке
    if (lang === 'en') expect(s.text).not.toMatch(CYR);
    expect(errors).toEqual([]);
  });
}

test('рифф дня на десктопе: без Web Share — текст со ссылкой в буфер обмена', async ({ page }) => {
  const errors = await openApp(page, 'en', false);
  await page.click('#riffCard [data-share="riff"]');
  const [s] = await shared(page);
  expect(s.text).toContain('riffgym.app/#en');
  expect(s.text).not.toMatch(CYR);
  await expect(page.locator('.share-pop')).toBeVisible();
  expect(await page.locator('.share-pop').innerText()).not.toMatch(CYR);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.share-pop [data-share-dl]')]);
  expect(dl.suggestedFilename()).toBe('riffgym-riff.png');
  expect(errors).toEqual([]);
});

test('итог: «Поделиться» без личных данных, баннер входа — после первой тренировки', async ({ page }) => {
  const errors = await openApp(page, 'en', true);
  const showBanner = () => page.evaluate(() => { document.getElementById('accRow').hidden = false; window.dispatchEvent(new Event('grif:acc')); });
  await showBanner();
  await expect(page.locator('#signBanner')).toBeHidden();
  // итог без сыгранного не считается тренировкой
  await page.evaluate(() => window.__grif.setView('session'));
  await page.click('#finishBtn');
  await page.click('#sumSave');
  expect(await page.evaluate(() => localStorage.getItem('grif.wo'))).toBeNull();
  await page.evaluate(() => { const G = window.__grif; G.setView('session'); G.st.running = true; for (let t = 0; t < 700; t++) G.prTick(1); });
  await page.click('#finishBtn');
  await expect(page.locator('#vSummary .perks li')).toHaveCount(3);
  await page.click('#vSummary [data-share="sum"]');
  const [s] = await shared(page);
  expect(s.files[0].type).toBe('image/png');
  expect(s.text).not.toMatch(CYR);
  expect(s.text).not.toMatch(/@/);
  expect(await page.locator('#vSummary').innerText()).not.toMatch(CYR);
  await page.click('#sumSave');
  expect(await page.evaluate(() => localStorage.getItem('grif.wo'))).toBe('1');
  await showBanner();
  await expect(page.locator('#signBanner')).toBeVisible();
  expect(await page.locator('#signBanner').innerText()).not.toMatch(CYR);
  expect(errors).toEqual([]);
});

for (const lang of ['ru', 'en']) {
  test(`«Прогресс» без входа: польза входа и превью с пометкой «Пример» (${lang})`, async ({ page }) => {
    const errors = await openApp(page, lang, true);
    await page.evaluate(() => window.__grif.setView('progress'));
    await expect(page.locator('#pgSignIn .perks li')).toHaveCount(3);
    const demo = page.locator('.pg-demo');
    await expect(demo).toBeVisible();
    await expect(demo.locator('.tag')).toHaveText(lang === 'en' ? 'Example' : 'Пример');
    expect(await demo.locator('[id]').count()).toBe(0);
    await expect(demo.locator('.pg-bar').first()).toBeVisible();
    if (lang === 'en') expect(await page.locator('#vProgress').innerText()).not.toMatch(CYR);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w).toBeLessThanOrEqual(page.viewportSize().width);
    expect(errors).toEqual([]);
  });
}
