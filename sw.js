// RiffGym — service worker: офлайн-оболочка и напоминание без push-сервера.
// ДЕПЛОЙ: при любом изменении файлов из SHELL (index.html, css, js, иконки, обложки) поднимайте VERSION.
// Новый SW скачивает весь SHELL разом (в обход HTTP-кэша) в кэш новой версии, затем страница перезагружается
// по controllerchange — смеси старого index.html и нового engine.js не бывает. Файлы SHELL отдаются только из кэша своей версии.
'use strict';
const VERSION='riffgym-v3';
const DATA='riffgym-data'; // настройки напоминания, переживают смену версии
const ART=['arp','base','combo','hand','hero','music','rest','rhythm','test','warm'].map(n=>'img/art/'+n+'.jpg');
const SHELL=['index.html','css/app.css','manifest.webmanifest','favicon.ico',
  'js/icons.js','js/core.js','js/ex-guitar.js','js/ex-bass.js','js/engine.js','js/drums.js','js/blues.js','js/genres.js','js/metal-styles.js','js/library.js','js/ui.js','js/practice.js','js/metrics.js','js/progress.js','js/share.js','js/main.js','js/habit.js',
  'img/icon.svg','img/icon-192.png','img/icon-512.png','img/icon-180.png',...ART];
const FONTS='https://fonts.googleapis.com/css2?family=Inter+Tight:wght@600;700;800&family=Inter:wght@400;500;600;700&display=swap';
const BASE=new URL('./',self.location).pathname; // корень сайта (на GitHub Pages без домена — /grif-trainer/)
const SHELL_PATHS=new Set(SHELL.map(f=>new URL(f,self.location).pathname));
// шрифты: CSS Google и файлы woff2 из него; не удалось — не страшно, будут системные
async function cacheFonts(c){
  try{const r=await fetch(FONTS,{mode:'cors'});if(!r.ok)return;const css=await r.clone().text();await c.put(FONTS,r);
    const urls=[...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com[^)]+)\)/g)].map(m=>m[1]))];
    await Promise.all(urls.map(u=>fetch(u,{mode:'cors'}).then(f=>f.ok&&c.put(u,f)).catch(()=>{})));}catch(e){}
}
self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(VERSION);
  // атомарно: весь SHELL новой версии или ничего (addAll падает целиком), в обход HTTP-кэша
  await c.addAll(SHELL.map(f=>new Request(f,{cache:'reload'})));
  await cacheFonts(c);
  await self.skipWaiting();
})());});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('riffgym-')&&k!==VERSION&&k!==DATA).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
const okRes=r=>r&&!r.redirected&&(r.ok||r.type==='opaque');
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  const own=u.origin===self.location.origin,font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  if(!own&&!font)return; // Supabase, счётчик — только сеть
  e.respondWith((async()=>{
    const c=await caches.open(VERSION);
    if(r.mode==='navigate'){
      // приложение: корень и index.html — из кэша версии; другие страницы (privacy, terms) — из сети, офлайн — их копия или приложение
      if(own&&(u.pathname===BASE||u.pathname===BASE+'index.html'))return (await c.match('index.html'))||fetch(r);
      try{const res=await fetch(r);if(okRes(res))c.put(r,res.clone());return res;}
      catch(err){return (await c.match(r,{ignoreSearch:true}))||(await c.match('index.html'))||Response.error();}
    }
    if(own&&SHELL_PATHS.has(u.pathname)){const hit=await c.match(u.pathname);if(hit)return hit;}
    // прочее (шрифты, остальные картинки): stale-while-revalidate
    const hit=await c.match(r);
    const net=fetch(r).then(res=>{if(okRes(res))c.put(r,res.clone());return res;}).catch(()=>null);
    if(hit){e.waitUntil(net);return hit;}
    return (await net)||Response.error();
  })());
});
/* напоминание: настройки присылает страница (postMessage), храним в своём кэше DATA — у SW нет localStorage */
const RKEY='sw-remind.json';
const rGet=()=>caches.open(DATA).then(c=>c.match(RKEY)).then(r=>r?r.json():null).catch(()=>null);
const rPut=o=>caches.open(DATA).then(c=>c.put(RKEY,new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}})));
const isoDay=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
self.addEventListener('message',e=>{const m=e.data;if(m&&m.type==='remind')e.waitUntil(rGet().then(o=>rPut(Object.assign({},m,{sent:o&&o.sent||''}))));});
// periodicsync (Chrome, установленное приложение): будит примерно раз в день; напоминаем, если время прошло, сегодня не занимались и ещё не напоминали
self.addEventListener('periodicsync',e=>{
  if(e.tag!=='riffgym-remind')return;
  e.waitUntil(rGet().then(o=>{
    if(!o||!o.on)return;const now=new Date(),d=isoDay(now),[h,m]=String(o.at).split(':').map(Number);
    if(o.done===d||o.sent===d||now.getHours()*60+now.getMinutes()<h*60+m)return;
    return self.registration.showNotification(o.title||'RiffGym',{body:o.body,icon:'img/icon-192.png',badge:'img/icon-192.png',tag:'riffgym-remind'}).then(()=>rPut(Object.assign(o,{sent:d})));
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{const c=cs[0];return c?c.focus():self.clients.openWindow('./');}));
});
