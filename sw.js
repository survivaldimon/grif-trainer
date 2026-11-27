// RiffGym — service worker: офлайн-оболочка (stale-while-revalidate) и напоминание без push-сервера.
// Меняя список файлов или их смысл, поднимайте VERSION — старый кэш удалится при activate.
'use strict';
const VERSION='riffgym-v1';
const SHELL=['./','index.html','css/app.css','manifest.webmanifest','favicon.ico',
  'js/icons.js','js/core.js','js/ex-guitar.js','js/ex-bass.js','js/engine.js','js/blues.js','js/genres.js','js/library.js','js/ui.js','js/practice.js','js/progress.js','js/main.js','js/habit.js',
  'img/icon.svg','img/icon-192.png','img/icon-512.png','img/icon-180.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('riffgym-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
// кэшируем свой сайт и шрифты Google; аккаунт (Supabase), счётчик и прочее — только сеть
const cacheable=u=>u.origin===self.location.origin||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(!cacheable(u))return;
  if(u.origin===self.location.origin&&u.pathname.endsWith('/sw-remind.json'))return;
  e.respondWith(caches.open(VERSION).then(async c=>{
    const key=r.mode==='navigate'?'index.html':r;
    const hit=await c.match(key,{ignoreSearch:r.mode==='navigate'});
    const net=fetch(r).then(res=>{if(res&&(res.ok||res.type==='opaque'))c.put(key,res.clone());return res;}).catch(()=>hit);
    if(hit){e.waitUntil(net.catch(()=>{}));return hit;}
    return net.then(res=>res||Response.error());
  }));
});
/* напоминание: настройки присылает страница (postMessage), храним в Cache API — у SW нет localStorage */
const RKEY='sw-remind.json';
const rGet=()=>caches.open(VERSION).then(c=>c.match(RKEY)).then(r=>r?r.json():null).catch(()=>null);
const rPut=o=>caches.open(VERSION).then(c=>c.put(RKEY,new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}})));
const isoDay=x=>x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
self.addEventListener('message',e=>{const m=e.data;if(m&&m.type==='remind')e.waitUntil(rGet().then(o=>rPut(Object.assign({},m,{sent:o&&o.sent||''}))));});
// periodicsync (Chrome, установленное приложение): будит примерно раз в день, напоминаем, если время прошло, сегодня не занимались и ещё не напоминали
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
