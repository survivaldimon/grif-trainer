// SEO-страницы (tools/gen-seo.mjs): сгенерированы для всех жанров и инструментов, ссылки ведут на существующие файлы,
// мета/canonical/hreflang/JSON-LD на месте, в EN нет кириллицы, нет неразобранных плейсхолдеров нот, sitemap полный. Запуск: npm test
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://riffgym.app';
const CYR = /[А-Яа-яЁё]/;

function pages() {
  const out = [];
  for (const lang of ['en', 'ru']) (function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p); else if (f.name === 'index.html') out.push(p);
    }
  })(path.join(ROOT, lang));
  return out;
}
const urlPath = f => '/' + path.relative(ROOT, path.dirname(f)).split(path.sep).join('/') + '/';
const EXC = new Map();
const exists = u => EXC.has(u) ? EXC.get(u) : EXC.set(u, exists0(u)).get(u);
const exists0 = u => { const p = path.join(ROOT, decodeURIComponent(u.split('#')[0])); return fs.existsSync(u.endsWith('/') ? path.join(p, 'index.html') : p); };

test('SEO-страницы: число, ссылки, мета, EN без кириллицы, sitemap', async () => {
  const list = pages();
  const G = { metal: ['guitar', 'bass'], blues: ['guitar', 'acoustic', 'bass'], jazz: ['guitar', 'acoustic', 'bass'], funk: ['guitar', 'bass'], fingerstyle: ['acoustic'] };
  for (const lang of ['en', 'ru']) {
    expect(exists('/' + lang + '/exercises/')).toBe(true);
    for (const g in G) for (const i of G[g]) expect(exists(`/${lang}/${g}-${i}-exercises/`), `${lang} ${g}-${i}`).toBe(true);
  }
  expect(list.length).toBeGreaterThan(400);
  const en = list.filter(f => urlPath(f).startsWith('/en/')).length, ru = list.length - en;
  expect(en).toBe(ru);
  const bad = [];
  for (const f of list) {
    const html = fs.readFileSync(f, 'utf8'), u = urlPath(f), lang = u.slice(1, 3), other = lang === 'en' ? 'ru' : 'en';
    if (!html.includes(`<html lang="${lang}">`)) bad.push(u + ' lang');
    if (!html.includes(`<link rel="canonical" href="${SITE}${u}">`)) bad.push(u + ' canonical');
    if (!html.includes(`hreflang="${other}" href="${SITE}/${other}${u.slice(3)}"`)) bad.push(u + ' hreflang');
    if (!/<title>[^<]{5,}<\/title>/.test(html) || !/<meta name="description" content="[^"]{20,}">/.test(html)) bad.push(u + ' meta');
    for (const m of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch (e) { bad.push(u + ' json-ld'); } }
    if (!html.includes('BreadcrumbList')) bad.push(u + ' breadcrumbs');
    if (lang === 'en' && CYR.test(html)) bad.push(u + ' cyrillic: ' + html.match(new RegExp('.{30}' + CYR.source + '.{10}'))?.[0]);
    if (/\{(s:|o:)?[A-Za-z]#?\}/.test(html)) bad.push(u + ' placeholder');
    // внутренние ссылки ведут на существующие файлы; ссылка в приложение — с адресом жанра, инструмента и языка
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      const h = m[1];
      if (h.startsWith(SITE + '/#')) { if (!new RegExp('^' + SITE + '/#([a-z]+-)*' + lang + '$').test(h)) bad.push(u + ' app link ' + h); continue; }
      if (h.startsWith(SITE)) { if (!exists(h.slice(SITE.length))) bad.push(u + ' -> ' + h); continue; }
      if (h.startsWith('/')) { if (!exists(h)) bad.push(u + ' -> ' + h); continue; }
      if (!/^https:\/\/fonts\./.test(h)) bad.push(u + ' unexpected link ' + h);
    }
    if (/\/(ru|en)\/[^/]+-exercises\/[^/]+\/$/.test(u) && !html.includes('class="cta"')) bad.push(u + ' cta');
  }
  expect(bad.slice(0, 20)).toEqual([]);
  // в sitemap — каждая SEO-страница и главная
  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  expect(sm).toContain(`<loc>${SITE}/</loc>`);
  const locs = new Set([...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  expect(list.filter(f => !locs.has(SITE + urlPath(f)))).toEqual([]);
});

// Свежесть: генератор в режиме --check строит все страницы заново и сравнивает с закоммиченными (без записи).
// Падает, если упражнения, жанры или табы поменяли и забыли запустить node tools/gen-seo.mjs.
test('SEO-страницы совпадают с генератором (не забыли перегенерировать)', async () => {
  test.setTimeout(600000);
  const { spawnSync } = require('child_process');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'gen-seo.mjs'), '--check'], { cwd: ROOT, encoding: 'utf8' });
  expect(r.stdout + r.stderr).toContain('up to date');
  expect(r.status).toBe(0);
});

test('SEO-страница упражнения: таб SVG и уровни', async () => {
  const dir = path.join(ROOT, 'en', 'metal-guitar-exercises');
  const ex = fs.readdirSync(dir).find(n => n.startsWith('b1-'));
  const html = fs.readFileSync(path.join(dir, ex, 'index.html'), 'utf8');
  expect(html).toContain('<svg');
  expect(html).toContain('Difficulty levels');
  expect(html).toContain('"@type":"HowTo"');
});
