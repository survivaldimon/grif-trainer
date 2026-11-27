// Генератор статических SEO-страниц RiffGym. Запуск вручную: node tools/gen-seo.mjs
// Открывает index.html в Playwright (file://), берёт данные упражнений и SVG-табы из кода приложения
// (renderTab, resolveEx, X, libGroups) и пишет страницы в ru/ и en/, плюс sitemap.xml. Результат коммитится.
// Страницы: /{lang}/exercises/ — все жанры; /{lang}/{genre}-{inst}-exercises/ — список; .../{id}-{slug}/ — упражнение.
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://riffgym.app';
const LANGS = ['en', 'ru'];
// обрезка по границе слова
const clip = (s, n) => { s = String(s).replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1), k = c.lastIndexOf(' '); return (k > n / 2 ? c.slice(0, k) : c).replace(/[\s,.;:—-]+$/, '') + '…'; };
const TODAY = new Date().toISOString().slice(0, 10);

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const T = (lang, ru, en) => lang === 'en' ? en : ru;

// ---------- сбор данных из приложения ----------
async function collect() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('grif.time', '60'); } catch (e) {} });
  await page.route(/fonts\.(googleapis|gstatic)\.com|cloudflareinsights|jsdelivr/, r => r.abort());
  await page.clock.setFixedTime(new Date('2026-11-02T12:00:00'));
  await page.goto(pathToFileURL(path.join(ROOT, 'index.html')).href + '#en', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__grif);
  const data = await page.evaluate(() => {
    const G = window.__grif, out = [];
    // профили: все пары «жанр + инструмент» в порядке GENRES
    const profs = [];
    Object.keys(G.GENRES).forEach(g => G.GENRES[g].forEach(i => profs.push([g, i])));
    const d = dayInfo(0);
    for (const [g, i] of profs) {
      G.setProf(g === 'fingerstyle' ? g : g + '-' + i);
      const prof = { genre: g, inst: i, langs: {} };
      for (const lang of ['en', 'ru']) {
        G.setLang(lang);
        const groups = libGroups().map(gr => ({ g: gr.g, name: gr.name, list: gr.list }));
        const ex = {};
        groups.forEach(gr => gr.list.forEach(id => {
          const e = EX[id], nl = lvlCount(id), lv = nl ? Math.min(2, nl) : undefined;
          const r = resolveEx(e.gen || !e.v ? { id } : { id, pick: 0 }, d, lv);
          const variants = !e.gen && e.v ? e.v.map((_, j) => noteTxt(resolveEx({ id, pick: j }, d, lv).v.l || '')) : [];
          ex[id] = {
            num: exNum(id), name: X(id, 'name'), goal: X(id, 'goal'), how: X(id, 'how'), tip: X(id, 'tip'),
            hf: INST === 'bass' ? X(id, 'hf') : '', hp: INST === 'bass' ? X(id, 'hp') : '',
            lvl: nl ? X(id, 'lvl').map(s => noteTxt(s)) : [], lv: lv || 0, variants, gen: !!e.gen,
            tabLabel: r && r.v ? noteTxt(r.v.l || '') : '', note: r && r.v ? noteTxt(r.v.note || '') : '',
            tune: r && r.v && r.v.t ? tuneName(r.tu) : '',
            tab: r && r.v && r.v.t ? renderTab(r.v.t, r.sub, r.meter, r.tu) : '',
            meter: r ? r.meter || '4/4' : '4/4'
          };
        }));
        prof.langs[lang] = { gname: GNAME(g), iname: INAME(i), groups, ex };
      }
      out.push(prof);
    }
    return out;
  });
  await browser.close();
  // slug по английскому названию, общий для RU и EN
  for (const p of data) {
    p.slug = p.genre + '-' + p.inst + '-exercises';
    p.hash = p.genre + '-' + p.inst;
    const used = new Set();
    p.ids = p.langs.en.groups.flatMap(g => g.list);
    p.exSlug = {};
    for (const id of p.ids) {
      let s = id.toLowerCase() + '-' + slugify(p.langs.en.ex[id].name);
      while (used.has(s)) s += '-x';
      used.add(s); p.exSlug[id] = s;
    }
  }
  return data;
}

// ---------- шаблоны ----------
const CSS = `:root{--bg:#f6f6f8;--card:#fff;--fg:#111;--sec:#6e6e73;--nav:#1c6890;--sheet:#fff;--ink:#111;--line:#e3e3e8;--timer:#1c6890;--f:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
@media (prefers-color-scheme:dark){:root{--bg:#2a2c30;--card:#36383d;--fg:#f5f5f7;--sec:#a3a4ab;--nav:#86c3e6;--sheet:#36383d;--ink:#fff;--line:#4a4c52;--timer:#86c3e6}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 var(--f)}
a{color:var(--nav)}main,header,footer{max-width:860px;margin:0 auto;padding:0 16px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:14px;padding-bottom:6px}
.logo{font-weight:800;font-size:20px;color:var(--fg);text-decoration:none;letter-spacing:-.02em}.lang a{margin-left:10px;font-size:14px}
nav.bc{font-size:13px;color:var(--sec);margin:8px 0 4px}nav.bc ol{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:4px}nav.bc li+li:before{content:"›";margin-right:4px}
h1{font-size:30px;line-height:1.2;margin:8px 0 6px;letter-spacing:-.02em}h2{font-size:20px;margin:28px 0 8px}
.lead{color:var(--sec);font-size:18px;margin:0 0 16px}
.cta{display:inline-block;background:var(--nav);color:#fff;font-weight:600;padding:11px 18px;border-radius:12px;text-decoration:none;margin:8px 0 16px}
@media (prefers-color-scheme:dark){.cta{color:#111}}
.card{background:var(--card);border-radius:14px;padding:14px 16px;margin:10px 0}
.tip{border-left:3px solid var(--nav);padding-left:12px}
ul.ex{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
ul.ex li{background:var(--card);border-radius:12px;padding:10px 14px}ul.ex li a{font-weight:600;text-decoration:none}ul.ex li span{display:block;color:var(--sec);font-size:14px}
.tabbox{background:var(--sheet);border-radius:14px;color:var(--ink);padding:6px 0 10px;overflow:hidden}
.tabhd{font-size:12px;color:var(--sec);padding:2px 14px 4px;display:flex;justify-content:space-between;gap:8px}
.tabsc{overflow-x:auto;padding:4px 8px 0;display:flex;flex-wrap:wrap;align-items:flex-start;gap:2px 0}
.tsys{display:contents}.tabsc svg{display:block;flex:none;overflow:visible}.tabsc svg.se{margin-right:10px}
.tb .slg{display:none}.tsys>svg:first-child .slg{display:inline}.tsys>svg:first-child{margin-left:18px}.tabsc{zoom:1.3}
ol.card{padding-left:2.2em}
.tb text{font-family:var(--f);font-variant-numeric:tabular-nums}.tb .ln{stroke:var(--sec);stroke-opacity:.5}.tb .br{stroke:var(--ink);stroke-width:1.2}
.tb .sl,.tb .sl2{fill:var(--sec);font-size:11px}.tb .nb{fill:var(--sheet)}.tb .nt{fill:var(--ink);font-size:12.5px;font-weight:600}
.tb .lt{fill:var(--sec);font-size:9px}.tb .an{fill:var(--sec);font-size:9px;font-weight:600}.tb .tq{fill:none;stroke:var(--sec);stroke-width:1.1}
.tb .dsh{fill:none;stroke:var(--sec);stroke-dasharray:3 2}.tb .ah{fill:var(--sec)}.tb .stm,.tb .rsl{stroke:var(--ink);stroke-width:1.2;fill:none}
.tb .bm,.tb .rs{fill:var(--ink)}.tb .tu{fill:var(--sec);font-size:10px}.tb .hl{display:none}
.pn{display:flex;justify-content:space-between;gap:12px;margin:24px 0;font-size:15px}
footer{color:var(--sec);font-size:13px;padding-top:24px;padding-bottom:32px}
`;

const appUrl = (p, lang) => SITE + '/#' + p.hash + '-' + lang;
const listPath = (p, lang) => '/' + lang + '/' + p.slug + '/';
const exPath = (p, lang, id) => listPath(p, lang) + p.exSlug[id] + '/';
const hubPath = lang => '/' + lang + '/exercises/';

function layout({ lang, title, desc, pathOf, crumbs, body, ld }) {
  const url = SITE + pathOf(lang), other = lang === 'en' ? 'ru' : 'en';
  const bcLd = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, k) => ({ '@type': 'ListItem', position: k + 1, name: c[0], item: SITE + c[1] })) };
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE + pathOf('en')}">
<link rel="alternate" hreflang="ru" href="${SITE + pathOf('ru')}">
<link rel="alternate" hreflang="x-default" href="${SITE + pathOf('en')}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="RiffGym">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/img/og.png">
<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'ru_RU'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/img/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/css/seo.css">
<script type="application/ld+json">${JSON.stringify(bcLd).replace(/</g, '\\u003c')}</script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body>
<header><a class="logo" href="/">RiffGym</a><span class="lang"><a href="${pathOf(other)}" hreflang="${other}" lang="${other}">${other.toUpperCase()}</a></span></header>
<main>
<nav class="bc" aria-label="${T(lang, 'Навигация', 'Breadcrumbs')}"><ol>${crumbs.map((c, k) => k === crumbs.length - 1 ? `<li aria-current="page">${esc(c[0])}</li>` : `<li><a href="${c[1]}">${esc(c[0])}</a></li>`).join('')}</ol></nav>
${body}
</main>
<footer>${T(lang, 'RiffGym — бесплатная ежедневная тренировка на гитаре, акустике и басу. Все табы — собственные упражнения.', 'RiffGym is a free daily practice routine for guitar, acoustic and bass. All tabs are original exercises.')} <a href="/">${T(lang, 'Открыть приложение', 'Open the app')}</a> · <a href="/privacy.html">${T(lang, 'Конфиденциальность', 'Privacy')}</a></footer>
</body>
</html>
`;
}

const profTitle = (p, lang) => { const L = p.langs[lang]; return lang === 'en' ? `${L.gname} ${L.iname.toLowerCase()} exercises` : `Упражнения: ${L.gname.toLowerCase()}, ${L.iname.toLowerCase()}`; };

function hubPage(data, lang) {
  const crumbs = [['RiffGym', '/'], [T(lang, 'Упражнения', 'Exercises'), hubPath(lang)]];
  const body = `<h1>${T(lang, 'Упражнения для гитары, акустики и баса', 'Guitar, acoustic and bass exercises')}</h1>
<p class="lead">${T(lang, 'Библиотека RiffGym по жанрам: у каждого упражнения цель, как играть, совет, уровни сложности и таб.', 'The RiffGym library by genre: every exercise has a goal, how to play it, a tip, difficulty levels and a tab.')}</p>
<a class="cta" href="${SITE}/#${lang}">${T(lang, 'Тренироваться в RiffGym', 'Practice in RiffGym')}</a>
<ul class="ex">${data.map(p => `<li><a href="${listPath(p, lang)}">${esc(profTitle(p, lang))}</a><span>${p.ids.length} ${T(lang, 'упр.', 'exercises')}</span></li>`).join('')}</ul>`;
  return layout({ lang, title: T(lang, 'Упражнения для гитары и баса по жанрам — RiffGym', 'Guitar and bass exercises by genre — RiffGym'),
    desc: T(lang, 'Упражнения для электрогитары, акустики и бас-гитары: дэт-метал, блюз, джаз, фанк, фингерстайл. Табы, уровни, советы.', 'Exercises for electric guitar, acoustic and bass: death metal, blues, jazz, funk, fingerstyle. Tabs, levels and tips.'),
    pathOf: hubPath, crumbs, body });
}

function listPage(p, lang, data) {
  const L = p.langs[lang], title = profTitle(p, lang);
  const crumbs = [['RiffGym', '/'], [T(lang, 'Упражнения', 'Exercises'), hubPath(lang)], [title, listPath(p, lang)]];
  const others = data.filter(q => q !== p);
  const body = `<h1>${esc(title)}</h1>
<p class="lead">${esc(T(lang, `${p.ids.length} упражнений по группам: разминка, база, ритм, арпеджио, левая рука, связки. Каждый день RiffGym собирает из них тренировку на 15–300 минут.`, `${p.ids.length} exercises in groups: warm-up, base, rhythm, arpeggios, left hand, combos. Every day RiffGym builds a 15–300 minute workout from them.`))}</p>
<a class="cta" href="${appUrl(p, lang)}">${T(lang, 'Тренироваться в RiffGym', 'Practice in RiffGym')}</a>
${L.groups.map(g => `<h2>${esc(g.name)}</h2>
<ul class="ex">${g.list.map(id => `<li><a href="${exPath(p, lang, id)}">${L.ex[id].num}. ${esc(L.ex[id].name)}</a><span>${esc(L.ex[id].goal)}</span></li>`).join('')}</ul>`).join('\n')}
<h2>${T(lang, 'Другие жанры и инструменты', 'Other genres and instruments')}</h2>
<ul class="ex">${others.map(q => `<li><a href="${listPath(q, lang)}">${esc(profTitle(q, lang))}</a></li>`).join('')}</ul>`;
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: p.ids.map((id, k) => ({ '@type': 'ListItem', position: k + 1, url: SITE + exPath(p, lang, id), name: L.ex[id].name })) };
  return layout({ lang, title: title + ' — RiffGym', desc: T(lang, `${title}: табы, уровни сложности и советы. Бесплатная ежедневная тренировка в RiffGym.`, `${title}: tabs, difficulty levels and tips. A free daily practice routine in RiffGym.`),
    pathOf: l => listPath(p, l), crumbs, body, ld });
}

function exPage(p, lang, id) {
  const L = p.langs[lang], e = L.ex[id], title = profTitle(p, lang), i = p.ids.indexOf(id);
  const prev = p.ids[i - 1], next = p.ids[i + 1];
  // у разминки названия одинаковы во всех профилях: в заголовок — жанр и инструмент
  const warm = /^W\d/.test(id), nm = warm ? `${e.name} — ${L.gname}, ${L.iname.toLowerCase()}` : e.name;
  const crumbs = [['RiffGym', '/'], [T(lang, 'Упражнения', 'Exercises'), hubPath(lang)], [title, listPath(p, lang)], [nm, exPath(p, lang, id)]];
  const grp = L.groups.find(g => g.list.includes(id));
  let body = `<h1>${esc(nm)}</h1>
<p class="lead">${esc(e.goal)}</p>
<a class="cta" href="${appUrl(p, lang)}">${T(lang, 'Тренироваться в RiffGym', 'Practice in RiffGym')}</a>
<h2>${T(lang, 'Как играть', 'How to play')}</h2>
<p>${esc(e.how)}</p>`;
  if (e.hf) body += `<p><b>${T(lang, 'Пальцы', 'Fingers')}:</b> ${esc(e.hf)}</p>`;
  if (e.hp) body += `<p><b>${T(lang, 'Медиатор', 'Pick')}:</b> ${esc(e.hp)}</p>`;
  if (e.tip) body += `<p class="tip">${esc(e.tip)}</p>`;
  if (e.tab) body += `<h2>${T(lang, 'Таб', 'Tab')}${e.lv ? esc(T(lang, ` (уровень ${e.lv})`, ` (level ${e.lv})`)) : ''}</h2>
${e.note ? `<p>${esc(e.note)}</p>` : ''}<div class="tabbox"><div class="tabhd"><span>${esc(e.tabLabel)}</span><span>${esc(e.tune)}${e.meter !== '4/4' ? ' · ' + esc(e.meter) : ''}</span></div><div class="tabsc">${e.tab}</div></div>
<p><small>${T(lang, 'В приложении таб звучит, а метроном и тренер ведут подходы.', 'In the app the tab plays back, and the metronome and coach run the sets.')}</small></p>`;
  if (e.lvl.length) body += `<h2>${T(lang, 'Уровни сложности', 'Difficulty levels')}</h2><ol class="card">${e.lvl.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
  if (e.variants.length) body += `<h2>${T(lang, 'Варианты', 'Variants')}</h2><p>${T(lang, 'Вариант меняется каждую неделю, одинаково у всех.', 'The variant changes every week, the same for everyone.')}</p><ol class="card">${e.variants.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`;
  else if (e.gen) body += `<p>${T(lang, 'Материал этого упражнения строится каждый день заново по ладу цикла.', 'The material of this exercise is generated every day from the cycle scale.')}</p>`;
  if (grp) body += `<h2>${esc(T(lang, 'Ещё в группе «' + grp.name + '»', 'More in ' + grp.name))}</h2><ul class="ex">${grp.list.filter(x => x !== id).map(x => `<li><a href="${exPath(p, lang, x)}">${L.ex[x].num}. ${esc(L.ex[x].name)}</a></li>`).join('')}</ul>`;
  body += `<div class="pn"><span>${prev ? `<a href="${exPath(p, lang, prev)}" rel="prev">← ${esc(L.ex[prev].name)}</a>` : ''}</span><span>${next ? `<a href="${exPath(p, lang, next)}" rel="next">${esc(L.ex[next].name)} →</a>` : ''}</span></div>`;
  const ld = { '@context': 'https://schema.org', '@type': 'HowTo', name: e.name, description: e.goal, inLanguage: lang, url: SITE + exPath(p, lang, id),
    step: [{ '@type': 'HowToStep', text: e.how }].concat(e.tip ? [{ '@type': 'HowToStep', text: e.tip }] : []),
    isPartOf: { '@type': 'WebApplication', name: 'RiffGym', url: SITE + '/' } };
  const desc = clip(e.goal + ' ' + e.how, 155);
  return layout({ lang, title: warm ? `${nm} | RiffGym` : `${e.name} — ${title} | RiffGym`, desc, pathOf: l => exPath(p, l, id), crumbs, body, ld });
}

// ---------- запись ----------
// en/ и ru/ генерируются целиком: всё, чего нет в наборе страниц, удаляется.
// --check: ничего не пишет, сравнивает с файлами на диске и выходит с кодом 1, если страницы устарели (тест на свежесть).
const CHECK = process.argv.includes('--check');
const norm = s => s.replace(/\r/g, '');
const data = await collect();
const pages = new Map(), urls = [];
const add = (rel, html, pr) => { pages.set(rel, html); urls.push([rel, pr]); };
for (const lang of LANGS) {
  add(hubPath(lang), hubPage(data, lang), '0.7');
  for (const p of data) {
    add(listPath(p, lang), listPage(p, lang, data), '0.6');
    for (const id of p.ids) add(exPath(p, lang, id), exPage(p, lang, id), '0.5');
  }
}
const fileOf = rel => path.join(ROOT, rel, 'index.html');
const read = f => { try { return norm(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const onDisk = [];
for (const lang of LANGS) (function walk(d) {
  if (!fs.existsSync(d)) return;
  for (const x of fs.readdirSync(d, { withFileTypes: true })) { const q = path.join(d, x.name); if (x.isDirectory()) walk(q); else onDisk.push(q); }
})(path.join(ROOT, lang));
const want = new Set([...pages.keys()].map(fileOf));
const changed = [...pages].filter(([rel, html]) => read(fileOf(rel)) !== norm(html)).map(([rel]) => rel);
const stale = onDisk.filter(f => !want.has(f));
if (read(path.join(ROOT, 'css', 'seo.css')) !== norm(CSS)) changed.push('/css/seo.css');

// sitemap: страницы приложения сохраняются; у SEO-страницы lastmod прежний, если её содержимое не изменилось
const smFile = path.join(ROOT, 'sitemap.xml'), sm = read(smFile) || '';
const rows = [...sm.matchAll(/<url><loc>([^<]*)<\/loc>.*?<\/url>/g)];
const keep = rows.map(m => m[0]).filter(l => !/riffgym\.app\/(en|ru)\//.test(l));
const oldMod = new Map(rows.map(m => [m[1], (m[0].match(/<lastmod>([^<]+)/) || [])[1]]));
const chg = new Set(changed);
const smNew = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  keep.map(l => '  ' + l + '\n').join('') +
  urls.map(([u, pr]) => `  <url><loc>${SITE}${u}</loc><lastmod>${!chg.has(u) && oldMod.get(SITE + u) || TODAY}</lastmod><changefreq>monthly</changefreq><priority>${pr}</priority></url>\n`).join('') + '</urlset>\n';

if (CHECK) {
  const smBad = norm(sm) !== smNew;
  if (changed.length || stale.length || smBad) {
    console.log(`stale SEO pages: ${changed.length} changed, ${stale.length} extra${smBad ? ', sitemap differs' : ''}. Run: node tools/gen-seo.mjs`);
    changed.slice(0, 10).forEach(x => console.log('  changed ' + x)); stale.slice(0, 10).forEach(x => console.log('  extra ' + path.relative(ROOT, x)));
    process.exit(1);
  }
  console.log(`SEO pages up to date: ${pages.size}`);
} else {
  for (const rel of changed) {
    if (rel === '/css/seo.css') { fs.writeFileSync(path.join(ROOT, 'css', 'seo.css'), CSS); continue; }
    fs.mkdirSync(path.dirname(fileOf(rel)), { recursive: true }); fs.writeFileSync(fileOf(rel), pages.get(rel));
  }
  stale.forEach(f => fs.rmSync(f));
  // пустые папки после удаления
  for (const lang of LANGS) (function prune(d) {
    if (!fs.existsSync(d)) return;
    for (const x of fs.readdirSync(d, { withFileTypes: true })) if (x.isDirectory()) prune(path.join(d, x.name));
    if (!fs.readdirSync(d).length) fs.rmdirSync(d);
  })(path.join(ROOT, lang));
  fs.writeFileSync(smFile, smNew);
  console.log(`pages: ${pages.size} (${data.length} genre+instrument × ${LANGS.length} langs), changed ${changed.length}, removed ${stale.length}`);
}
