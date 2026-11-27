// RiffGym — привычка: серия дней, установка на телефон (PWA), напоминание. Обычный скрипт, грузится последним (после main.js).
'use strict';
/* ================= серия дней ================= */
// grif.streak = {d:{'YYYY-MM-DD': секунды}, best}: сыгранные секунды по дням (локально, без входа, не синхронизируется), лучшая серия.
// Секунды идут из prTick (только пока идёт таймер; паузы плана не считаются). День засчитан при ≥ 10 минутах.
// Серия — дни подряд по ≥ 10 мин. Сегодня, пока не набрано 10 мин, серию не рвёт (считаем до вчера).
// Пропуск в разгрузочную неделю (4-я неделя цикла) серию не рвёт и не продлевает: разгрузка — часть плана, отдых в ней не наказывается.
const HB_MIN=600,HB_KEEP=400;
const HB={add:{},t:0,timer:0}; // add — ещё не сохранённые секунды по дням игры (до полуночи — в свой день)
function hbData(){const o=lsGet('streak',null);return o&&o.d&&typeof o.d==='object'?{d:o.d,best:+o.best||0}:{d:{},best:0};}
function hbSave(){
  const ks0=Object.keys(HB.add);if(!ks0.length)return;const o=hbData();ks0.forEach(k=>{o.d[k]=Math.round((o.d[k]||0)+HB.add[k]);});HB.add={};
  const ks=Object.keys(o.d).sort();if(ks.length>HB_KEEP)ks.slice(0,ks.length-HB_KEEP).forEach(x=>{o.d[x]=undefined;});
  o.best=Math.max(o.best,hbStreak(o).cur);lsSet('streak',o,1);hbRemindSync();
}
function hbTick(dt){
  const s=st.plan&&st.plan.segs[st.cur];if(!s||s.kind==='pause'||!(dt>0))return;
  const now=Date.now(),k=isoDay(new Date(now-dt*1000));HB.add[k]=(HB.add[k]||0)+dt;
  if(now-HB.t>15000){HB.t=now;const was=hbStreak().today;hbSave();if(hbStreak().today!==was)hbRenderStreak();}
}
window.addEventListener('pagehide',()=>hbSave());
const hbDeload=date=>{const i=dayIndexOf(date);return i>=0&&Math.floor(mod(i,28)/7)===3;};
// cur — текущая серия, best — лучшая, today — сегодня уже засчитан, sec — секунды сегодня
function hbStreak(o){
  o=o||hbData();const tk=isoDay(new Date()),sec=k=>(o.d[k]||0)+(HB.add[k]||0),today=sec(tk)>=HB_MIN;
  const n0=new Date(),x=new Date(n0.getFullYear(),n0.getMonth(),n0.getDate());if(!today)x.setDate(x.getDate()-1);
  let cur=0;
  for(let n=0;n<HB_KEEP;n++,x.setDate(x.getDate()-1)){if(sec(isoDay(x))>=HB_MIN)cur++;else if(!hbDeload(x))break;}
  return {cur,best:Math.max(o.best,cur,hbBestRun(o)),today,sec:sec(tk)};
}
// самая длинная серия в сохранённой истории (по тем же правилам)
function hbBestRun(o){
  const ks=Object.keys(o.d).filter(k=>o.d[k]>=HB_MIN).sort();if(!ks.length)return 0;
  const [y,m,d]=ks[0].split('-').map(Number),x=new Date(y,m-1,d),end=isoDay(new Date());let run=0,best=0;
  for(let n=0;n<=HB_KEEP+31;n++,x.setDate(x.getDate()+1)){const k=isoDay(x);if((o.d[k]||0)>=HB_MIN)best=Math.max(best,++run);else if(k!==end&&!hbDeload(x))run=0;if(k===end)break;}
  return best;
}
const HB_FLAME='<svg class="hbi" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>';
const hbDays=n=>LANG==='en'?n+(n===1?' day':' days'):n+' '+(n%10===1&&n%100!==11?'день':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'дня':'дней');
function hbRenderStreak(){
  const el=document.getElementById('streakCard');if(!el)return;
  const s=hbStreak(),left=Math.max(1,Math.ceil((HB_MIN-s.sec)/60));
  const main=s.cur?L(hbDays(s.cur)+' подряд',hbDays(s.cur)+' in a row'):L('Начни серию','Start a streak');
  const sub=s.today?L('Сегодня засчитан','Today counts'):L('Ещё '+left+' мин сегодня — и день засчитан',left+' more min today to count the day');
  el.className='streak'+(s.today?' on':'');
  el.innerHTML=HB_FLAME+'<div class="hbt"><b id="streakCur">'+esc(main)+'</b><span>'+esc(sub)+'</span></div><div class="hbb"><b id="streakBest">'+s.best+'</b><span>'+esc(L('лучшая','best'))+'</span></div>';
  el.title=L('Дни подряд с тренировкой от 10 минут. Пропуск в разгрузочную неделю серию не рвёт.','Days in a row with at least 10 minutes of practice. A missed day in the deload week does not break the streak.');
}
/* ================= PWA: service worker и установка ================= */
// sw.js — кэш оболочки (stale-while-revalidate). На file:// (тесты) не регистрируем.
const PWA={prompt:null,reg:null};
const pwaStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(e){return false;}};
const pwaIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  // обновление после деплоя: новый SW ставит весь SHELL новой версии разом, затем controllerchange — перезагружаем страницу,
  // чтобы не было смеси старых и новых файлов. Во время тренировки (идёт таймер) перезагрузка ждёт, пока таймер не встанет.
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)PWA.reload=true;pwaReload();});
  window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').then(r=>{PWA.reg=r;navigator.serviceWorker.ready.then(()=>hbRemindSync());}).catch(()=>{});});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{PWA.reg&&PWA.reg.update();}catch(e){}pwaReload();}});
  setInterval(pwaReload,5000);
}
function pwaReload(){if(PWA.reload&&!(st&&st.running)){PWA.reload=false;location.reload();}}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();PWA.prompt=e;hbRenderProfile();});
window.addEventListener('appinstalled',()=>{PWA.prompt=null;hbRenderProfile();});
/* ================= напоминание ================= */
// grif.remind = {on, at:'HH:MM'} — только на этом устройстве (не синхронизируется). Серверного push нет, поэтому:
// - пока вкладка или установленное приложение открыты (в том числе в фоне), страница ставит таймер и показывает уведомление через SW;
// - Chrome на Android, установленное приложение: periodicsync будит SW примерно раз в день (время неточное), SW сам решает, пора ли;
// - iOS (16.4+, только приложение на экране «Домой»): закрытое приложение без push-сервера не напоминает.
// Если сегодня уже засчитан (≥ 10 мин), напоминание не показывается.
function hbRemind(){const o=lsGet('remind',null);return {on:!!(o&&o.on),at:o&&/^\d\d:\d\d$/.test(o.at)?o.at:'19:00'};}
const hbNotifOk=()=>typeof Notification!=='undefined'&&Notification.permission==='granted';
function hbRemindSync(){
  const r=hbRemind(),s=hbStreak(),msg={type:'remind',on:r.on&&hbNotifOk(),at:r.at,done:s.today?isoDay(new Date()):'',title:'RiffGym',
    body:s.cur?L('Серия '+hbDays(s.cur)+' — сыграй 10 минут, чтобы её не прервать','Your streak is '+hbDays(s.cur)+' — play 10 minutes to keep it'):L('Пора на тренировку: план дня ждёт','Time to practice: today\u2019s plan is ready')};
  try{if(PWA.reg&&PWA.reg.active)PWA.reg.active.postMessage(msg);}catch(e){}
  hbArm(msg);
}
function hbArm(msg){
  clearTimeout(HB.timer);if(!msg.on)return;
  const [h,m]=msg.at.split(':').map(Number),now=new Date(),at=new Date(now.getFullYear(),now.getMonth(),now.getDate(),h,m);
  if(at<=now)at.setDate(at.getDate()+1);
  HB.timer=setTimeout(()=>{if(!hbStreak().today)hbNotify(msg);hbRemindSync();},Math.min(at-now,2147483000));
}
function hbNotify(msg){
  const o={body:msg.body,icon:'img/icon-192.png',badge:'img/icon-192.png',tag:'riffgym-remind'};
  try{if(PWA.reg){PWA.reg.showNotification(msg.title,o);return;}new Notification(msg.title,o);}catch(e){}
}
async function hbSetRemind(on,at){
  on=!!on;at=at||hbRemind().at;
  if(on&&typeof Notification!=='undefined'&&Notification.permission==='default'){try{await Notification.requestPermission();}catch(e){}}
  lsSet('remind',{on,at},1);
  if(on&&PWA.reg&&'periodicSync' in PWA.reg){try{await PWA.reg.periodicSync.register('riffgym-remind',{minInterval:12*3600*1000});}catch(e){}}
  hbRemindSync();hbRenderProfile();
}
function hbRenderProfile(){
  const g=id=>document.getElementById(id);if(!g('installRow'))return;
  g('installLbl').textContent=L('Приложение','App');
  const b=g('installBtn'),h=g('installHint'),sa=pwaStandalone();
  b.textContent=L('Установить','Install');b.hidden=!PWA.prompt||sa;h.hidden=!!PWA.prompt&&!sa;
  h.textContent=sa?L('Установлено. Тренировка работает и без сети.','Installed. The workout works offline too.')
    :pwaIOS()?L('В Safari: «Поделиться» → «На экран Домой».','In Safari: Share → Add to Home Screen.')
    :L('Меню браузера → «Установить приложение» или «Добавить на главный экран».','Browser menu → Install app or Add to Home screen.');
  const r=hbRemind(),na=typeof Notification==='undefined',den=!na&&Notification.permission==='denied';
  g('remindLbl').textContent=L('Напоминание','Reminder');
  g('remindOn').checked=r.on&&!den;g('remindOn').disabled=na||den;g('remindAt').value=r.at;
  g('remindOn').setAttribute('aria-label',L('Напоминать каждый день','Remind me every day'));
  g('remindAt').setAttribute('aria-label',L('Время напоминания','Reminder time'));
  g('remindHint').textContent=na?L('Этот браузер не показывает уведомления. На iPhone сначала добавьте приложение на экран «Домой» (iOS 16.4+).','This browser has no notifications. On iPhone, add the app to the Home Screen first (iOS 16.4+).')
    :den?L('Уведомления запрещены в настройках браузера.','Notifications are blocked in the browser settings.')
    :L('Приходит, если сегодня ещё нет 10 минут. Точно в срок — пока приложение открыто; свёрнутое браузер может усыпить. Закрытое на Android напомнит примерно раз в день, на iPhone закрытое не напоминает.','Shows only if today has under 10 minutes. On time while the app is open; in the background the browser may suspend it. When closed, Android reminds about once a day, iPhone does not.');
}
function hbRender(){hbRenderStreak();hbRenderProfile();}
document.getElementById('installBtn').addEventListener('click',async()=>{const p=PWA.prompt;if(!p)return;PWA.prompt=null;try{await p.prompt();}catch(e){}hbRenderProfile();});
document.getElementById('remindOn').addEventListener('change',e=>hbSetRemind(e.target.checked));
document.getElementById('remindAt').addEventListener('change',e=>{if(/^\d\d:\d\d$/.test(e.target.value))hbSetRemind(hbRemind().on,e.target.value);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){hbRenderStreak();hbRemindSync();}});
hbRender();hbRemindSync();
if(window.__grif)Object.assign(window.__grif,{hbStreak,hbSave,hbTick,hbRender});
