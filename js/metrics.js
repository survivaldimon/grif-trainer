// RiffGym — анонимные метрики удержания. Обычный скрипт: файлы js/*.js делят общую область видимости и грузятся по порядку (см. index.html).
'use strict';
/* ================= анонимные метрики ================= */
// Без cookies и персональных данных: grif.did — случайный id устройства (не синхронизируется с аккаунтом), без IP и User-Agent.
// События: visit (раз в день), start («Начать»), seg (сегмент от 15 с: вид, секунды), finish (итог), signin (вошедшее устройство, раз в день).
// Очередь grif.evq ({v, s: дни последних visit и signin, q: []}) уходит пачкой в функцию track_events (docs/supabase.sql);
// на file:// (тесты, локальный просмотр) не отправляется.
const MT_MAX=200,MT_KEYS=['did','cid','day','event','genre','inst','plan_min','lang','kind','sec'];
const MT_ID=/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,64})$/,MT_EV=['visit','start','seg','finish','signin'];
// uuid или 32 hex — формат, который принимает CHECK таблицы events
function mtId(){
  try{if(crypto.randomUUID)return crypto.randomUUID();const a=new Uint8Array(16);crypto.getRandomValues(a);return [...a].map(x=>x.toString(16).padStart(2,'0')).join('');}catch(e){}
  let h='';for(let i=0;i<32;i++)h+=Math.floor(Math.random()*16).toString(16);return h;
}
const mtStr=(v,n)=>v==null||(typeof v==='string'&&v.length<=n);
const mtInt=(v,a,b)=>v==null||(Number.isInteger(v)&&v>=a&&v<=b);
// то же, что CHECK в docs/supabase.sql: невалидное событие не уходит и не роняет пачку
function mtValid(e){
  return !!e&&MT_ID.test(e.did)&&MT_ID.test(e.cid)&&/^\d{4}-\d{2}-\d{2}$/.test(e.day)&&e.day>='2026-01-01'&&MT_EV.includes(e.event)&&
    mtStr(e.genre,16)&&mtStr(e.inst,16)&&mtStr(e.lang,4)&&mtStr(e.kind,16)&&mtInt(e.plan_min,0,600)&&mtInt(e.sec,0,36000);
}
function mtDid(){let d=lsGet('did',null);if(typeof d!=='string'||!MT_ID.test(d)){d=mtId();lsSet('did',d,1);}return d;}
function mtQueue(){const o=lsGet('evq',null);return o&&Array.isArray(o.q)?o:{v:null,q:[]};}
function mtTrack(event,ex){
  try{
    const o=mtQueue(),e={did:mtDid(),cid:mtId(),day:isoDay(new Date()),event,genre:GENRE,inst:INST,plan_min:(st.plan&&st.plan.T)||null,lang:LANG,kind:null,sec:null};
    Object.assign(e,ex||{});
    if(!mtValid(e))return;
    if(event==='visit'){if(o.v===e.day)return;o.v=e.day;}
    if(event==='signin'){if(o.s===e.day)return;o.s=e.day;} // сессия восстанавливается при каждой загрузке — считаем раз в день
    o.q.push(e);if(o.q.length>MT_MAX)o.q=o.q.slice(-MT_MAX);
    lsSet('evq',o,1);mtSoon();
  }catch(err){}
}
let mtT=null,mtBusy=false;
function mtSoon(){clearTimeout(mtT);mtT=setTimeout(mtSend,2000);}
// POST /rest/v1/rpc/track_events: дубликат (did, cid) сервер пропускает, повтор пачки безопасен. Ответ: 'ok' | 'bad' (4xx) | 'retry'
async function mtPost(C,batch,beacon){
  try{
    const r=await fetch(C.url+'/rest/v1/rpc/track_events',{method:'POST',keepalive:!!beacon,headers:{apikey:C.key,Authorization:'Bearer '+C.key,'Content-Type':'application/json'},
      body:JSON.stringify({ev:batch.map(e=>{const o={};MT_KEYS.forEach(k=>o[k]=e[k]==null?null:e[k]);return o;})})});
    return r.ok?'ok':(r.status>=400&&r.status<500&&r.status!==408&&r.status!==429)?'bad':'retry';
  }catch(e){return 'retry';}
}
async function mtSend(beacon){
  const C=window.RIFFGYM_SUPABASE||{};
  if(mtBusy||!C.url||!C.key||location.protocol==='file:'||typeof fetch!=='function')return;
  let o=mtQueue();const bad=o.q.filter(e=>!mtValid(e));
  if(bad.length){o.q=o.q.filter(mtValid);lsSet('evq',o,1);}
  const batch=o.q.slice(0,50);if(!batch.length)return;
  mtBusy=true;
  const done=new Set();
  try{
    const r=await mtPost(C,batch,beacon);
    if(r==='ok')batch.forEach(e=>done.add(e.cid));
    // сервер отверг пачку: шлём по одному, выбрасываем только отвергнутые
    else if(r==='bad'&&!beacon)for(const e of batch){const r1=await mtPost(C,[e]);if(r1==='retry')break;done.add(e.cid);}
    if(done.size){o=mtQueue();o.q=o.q.filter(e=>!done.has(e.cid));lsSet('evq',o,1);if(o.q.length&&!beacon)mtSoon();}
  }catch(err){}
  mtBusy=false;
}
window.addEventListener('online',()=>mtSend());
window.addEventListener('pagehide',()=>mtSend(true));
$('startBtn').addEventListener('click',()=>mtTrack('start'));
window.addEventListener('grif:user',()=>{if(window.__grifStore&&window.__grifStore.user)mtTrack('signin');});
setTimeout(()=>{mtTrack('visit');mtSend();},0); // после main.js: план дня уже собран
