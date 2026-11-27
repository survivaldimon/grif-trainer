// RiffGym — анонимные метрики удержания. Обычный скрипт: файлы js/*.js делят общую область видимости и грузятся по порядку (см. index.html).
'use strict';
/* ================= анонимные метрики ================= */
// Без cookies и персональных данных: grif.did — случайный id устройства (не синхронизируется с аккаунтом), без IP и User-Agent.
// События: visit (раз в день), start («Начать»), seg (сегмент от 15 с: вид, секунды), finish (итог), signin (вошедшее устройство, раз в день).
// Очередь grif.evq ({v, s: дни последних visit и signin, q: []}) уходит батчем в таблицу events (docs/supabase.sql);
// на file:// (тесты, локальный просмотр) не отправляется. Дубликат (did, cid) сервер пропускает, поэтому повтор батча безопасен.
const MT_MAX=200,MT_KEYS=['did','cid','day','event','genre','inst','plan_min','lang','kind','sec'];
function mtDid(){let d=lsGet('did',null);if(typeof d!=='string'||d.length<8){d=prId();lsSet('did',d,1);}return d;}
function mtQueue(){const o=lsGet('evq',null);return o&&Array.isArray(o.q)?o:{v:null,q:[]};}
function mtTrack(event,ex){
  try{
    const o=mtQueue(),e={did:mtDid(),cid:prId(),day:isoDay(new Date()),event,genre:GENRE,inst:INST,plan_min:(st.plan&&st.plan.T)||null,lang:LANG,kind:null,sec:null};
    Object.assign(e,ex||{});
    if(event==='visit'){if(o.v===e.day)return;o.v=e.day;}
    if(event==='signin'){if(o.s===e.day)return;o.s=e.day;} // сессия восстанавливается при каждой загрузке — считаем раз в день
    o.q.push(e);if(o.q.length>MT_MAX)o.q=o.q.slice(-MT_MAX);
    lsSet('evq',o,1);mtSoon();
  }catch(err){}
}
let mtT=null,mtBusy=false;
function mtSoon(){clearTimeout(mtT);mtT=setTimeout(mtSend,2000);}
async function mtSend(beacon){
  const C=window.RIFFGYM_SUPABASE||{};
  if(mtBusy||!C.url||!C.key||location.protocol==='file:'||typeof fetch!=='function')return;
  const batch=mtQueue().q.slice(0,50);if(!batch.length)return;
  mtBusy=true;
  try{
    const r=await fetch(C.url+'/rest/v1/events',{method:'POST',keepalive:!!beacon,headers:{apikey:C.key,Authorization:'Bearer '+C.key,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify(batch.map(e=>{const o={};MT_KEYS.forEach(k=>o[k]=e[k]==null?null:e[k]);return o;}))});
    // 2xx — отправлено; 4xx (кроме 408/429) — батч битый, отправлять снова бессмысленно
    if(r.ok||(r.status>=400&&r.status<500&&r.status!==408&&r.status!==429)){
      const sent=new Set(batch.map(e=>e.cid)),o=mtQueue();o.q=o.q.filter(e=>!sent.has(e.cid));lsSet('evq',o,1);
      if(o.q.length&&!beacon)mtSoon();
    }
  }catch(err){}
  mtBusy=false;
}
window.addEventListener('online',()=>mtSend());
window.addEventListener('pagehide',()=>mtSend(true));
$('startBtn').addEventListener('click',()=>mtTrack('start'));
window.addEventListener('grif:user',()=>{if(window.__grifStore&&window.__grifStore.user)mtTrack('signin');});
setTimeout(()=>{mtTrack('visit');mtSend();},0); // после main.js: план дня уже собран
