// Стили метала: настройка внутри жанра «Метал», меняет материал и рифф дня, но не план (см. CLAUDE.md). Запуск: npm test
const { test, expect } = require('@playwright/test');
const path = require('path');
const { pathToFileURL } = require('url');

const URL_BASE = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const FIXED_NOW = new Date('2026-10-28T12:00:00');
const STYLES = ['thrash', 'black', 'djent', 'heavy'];

async function openApp(page, hash = 'ru', noTime) {
  if (!noTime) await page.addInitScript(() => { try { if (localStorage.getItem('grif.time') == null) localStorage.setItem('grif.time', '60'); } catch (e) {} });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto(URL_BASE + '#' + hash, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  return errors;
}

test('стиль: адрес, grif.mstyle, синхронизация, переключатель только у метала', async ({ page }) => {
  const errors = await openApp(page, 'blues-ru');
  const r = await page.evaluate(() => {
    const G = window.__grif, out = [];
    const snap = () => G.GENRE + ':' + G.MSTYLE + ':' + location.hash + ':' + document.getElementById('mstyleBar').hidden;
    out.push(snap());
    G.setMStyle('thrash'); out.push(snap());            // из блюза: стиль включает метал
    G.setInst('bass'); out.push(snap());
    G.setMStyle('death'); out.push(snap());
    G.setMStyle('djent'); out.push(snap());
    G.setGenre('funk'); out.push(snap());
    return { out, ls: localStorage.getItem('grif.mstyle'), sync: window.__grifStore.keys.includes('mstyle'),
      opts: [...document.querySelectorAll('#mstyleSel option')].map(o => o.value) };
  });
  expect(r.out).toEqual(['blues:death:#blues-ru:true', 'metal:thrash:#thrash-ru:false', 'metal:thrash:#thrash-bass-ru:false',
    'metal:death:#bass-ru:false', 'metal:djent:#djent-bass-ru:false', 'funk:djent:#funk-bass-ru:true']);
  expect(r.ls).toBe('"djent"');
  expect(r.sync).toBe(true);
  expect(r.opts).toEqual(['death', 'thrash', 'black', 'djent', 'heavy']);
  expect(errors).toEqual([]);
  // слово стиля в адресе включает метал поверх сохранённого жанра
  await page.goto('about:blank');
  await openApp(page, 'black-en');
  const g = await page.evaluate(() => [window.__grif.GENRE, window.__grif.MSTYLE, document.getElementById('instChips').innerText]);
  expect(g.slice(0, 2)).toEqual(['metal', 'black']);
  expect(g[2]).toContain('Metal · Black');
});

test('план дня одинаков во всех стилях, материал различается', async ({ page }) => {
  await openApp(page, 'ru');
  const r = await page.evaluate(STYLES => {
    const G = window.__grif, errs = [], changed = {};
    for (const inst of ['guitar', 'bass']) {
      G.setInst(inst); G.setMStyle('death');
      const plans = {}, base = G.EX;
      const plan = () => { const o = []; for (let i = -7; i <= 60; i++) for (const T of G.TIMES) o.push(G.buildSession(i, T).segs.map(s => s.kind + ':' + (s.id || '') + ':' + s.min).join(',')); return o.join('|'); };
      plans.death = plan();
      for (const st of STYLES) {
        G.setMStyle(st);
        if (plan() !== plans.death) errs.push(inst + ' ' + st + ': план отличается');
        if (JSON.stringify(Object.keys(G.EX)) !== JSON.stringify(Object.keys(base))) errs.push(inst + ' ' + st + ': другие id');
        if (JSON.stringify(G.GROUPS) !== JSON.stringify(G.LIBS.metal[inst].GROUPS)) errs.push(inst + ' ' + st + ': другие группы');
        const diff = Object.keys(G.EX).filter(id => G.EX[id] !== base[id]);
        changed[inst + '.' + st] = diff;
        diff.forEach(id => {
          const e = G.EX[id], b = base[id];
          if (e.n !== b.n) errs.push(id + ': другой номер');
          if (e.v.length !== 6 || e.lvl.length !== 5) errs.push(id + ': вариантов ' + e.v.length + ', уровней ' + e.lvl.length);
          if (JSON.stringify(e.v[0].lv[1].t) === JSON.stringify((b.v[0].lv || [])[1] && b.v[0].lv[1].t)) errs.push(id + ': таб как у дэта');
          if (inst === 'bass' && (!e.hf || !e.hp || !G.EXEN[id].hf || !G.EXEN[id].hp)) errs.push(id + ': нет hf/hp');
        });
      }
    }
    G.setInst('guitar'); G.setMStyle('death');
    return { errs, changed };
  }, STYLES);
  expect(r.errs).toEqual([]);
  for (const k of Object.keys(r.changed)) expect(r.changed[k].length, k).toBeGreaterThanOrEqual(2);
  expect(r.changed['guitar.thrash']).toEqual(r.changed['bass.thrash']);
  expect(r.changed['bass.black']).toEqual(['R6', 'R8']);
});

test('рифф дня: свои условия и размеры у стиля, EN без кириллицы', async ({ page }) => {
  await openApp(page, 'en');
  const r = await page.evaluate(STYLES => {
    const G = window.__grif, out = {};
    for (const st of STYLES) for (const inst of ['guitar', 'bass']) {
      const L = G.MLIBS[st][inst];
      out[st + '.' + inst] = [L.RIFF.ru.length, L.RIFF.en.length, L.METERS.ru.length, L.METERS.en.length,
        [...L.RIFF.en, ...L.METERS.en].some(x => /[Ѐ-ӿ]/.test(x)), L.RIFF !== G.LIBS.metal[inst].RIFF];
    }
    G.setMStyle('djent'); out.now = G.riffMeters().en[0];
    G.setMStyle('death'); out.death = G.riffMeters().en[0];
    return out;
  }, STYLES);
  for (const st of STYLES) for (const inst of ['guitar', 'bass']) expect(r[st + '.' + inst]).toEqual([12, 12, 8, 8, false, true]);
  expect(r.now).toBe('4/4, 3 over 4');
  expect(r.death).toBe('4/4');
});

test('джент: версии t7 и t5 на самой низкой струне, подпись та же', async ({ page }) => {
  await openApp(page, 'djent-ru');
  const r = await page.evaluate(() => {
    const G = window.__grif, d = G.dayInfo(0), out = [];
    for (const n of [6, 7]) { G.setStrings(n); const x = G.resolveEx({ id: 'R14' }, d, 2); out.push(x.v.l + ' ' + /(^|[\s+])Y/.test(x.v.t.join(' '))); }
    G.setInst('bass');
    for (const n of [4, 5, 6]) { G.setStrings(n); const x = G.resolveEx({ id: 'R10' }, d, 3); out.push(/(^|[\s+])B/.test(x.v.t.join(' '))); }
    G.setStrings(4); G.setInst('guitar'); G.setStrings(6);
    return out;
  });
  expect(r[0]).toBe('Тоника E false');
  expect(r[1]).toBe('Тоника E true');
  expect(r.slice(2)).toEqual([false, true, true]);
});

test('онбординг: стиль после выбора метала', async ({ page }) => {
  await openApp(page, '', true);
  await page.click('#onbNext'); // инструмент: гитара
  await expect(page.locator('[data-onb="mstyle"]')).toHaveCount(5);
  await page.click('[data-onb="mstyle"][data-v="heavy"]');
  await page.click('[data-onb="genre"][data-v="blues"]');
  await expect(page.locator('[data-onb="mstyle"]')).toHaveCount(0);
  await page.click('[data-onb="genre"][data-v="metal"]');
  await expect(page.locator('[data-onb="mstyle"][data-v="heavy"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#onbNext'); await page.click('#onbNext');
  const r = await page.evaluate(() => [window.__grif.GENRE, window.__grif.MSTYLE, localStorage.getItem('grif.mstyle'), location.hash]);
  expect(r).toEqual(['metal', 'heavy', '"heavy"', '#heavy-en']);
});
