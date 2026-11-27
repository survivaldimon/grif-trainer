'use strict';
// «Поделиться»: рифф дня (одинаков у всех — повод для поста) и итог занятия.
// Картинка PNG рисуется на canvas; Web Share API с файлом, без него — ссылка в буфер обмена.
// Ссылка — адрес приложения с жанром и инструментом (как writeHash), без личных данных.
const SHARE_HOME='https://riffgym.app/';
function shareUrl(){
  const h=(GENRE!=='metal'&&GENRE!==genreFor('',INST)?GENRE+'-':'')+(INST!=='guitar'?INST+'-':'')+LANG;
  const base=/^https?:$/.test(location.protocol)?location.origin+location.pathname:SHARE_HOME;
  return base+'#'+h;
}
const mm=q=>{try{return !!(window.matchMedia&&matchMedia(q).matches);}catch(e){return false;}};
function shareColors(){
  const dark=THEME==='dark'||(THEME!=='light'&&!mm('(prefers-color-scheme: light)'));
  return dark?{bg:'#2a2c30',card:'#34373c',fg:'#f5f6f8',mut:'#aeb4be',acc:'#86c3e6'}:{bg:'#f2f2f7',card:'#ffffff',fg:'#09090b',mut:'#5d636d',acc:'#1c6890'};
}
// таб для картинки: SVG из renderTab во временном блоке, стили (цвета, шрифт) переписаны явными атрибутами — без var(--…), внешних шрифтов и <image>
const SVG_PROPS=['fill','stroke','stroke-width','stroke-dasharray','opacity','font-size','font-weight','text-anchor','display'];
async function tabImages(systems,sub,meter,tu){
  const box=document.createElement('div');box.className='tabsc';box.setAttribute('aria-hidden','true');
  box.style.cssText='position:fixed;left:-10000px;top:0;width:2000px;zoom:1';
  box.innerHTML=renderTab(systems,sub,meter,tu);document.body.appendChild(box);
  const out=[];
  try{
    for(const sv of box.querySelectorAll('svg')){
      const cl=sv.cloneNode(true),src=[sv,...sv.querySelectorAll('*')],dst=[cl,...cl.querySelectorAll('*')];
      src.forEach((el,k)=>{const cs=getComputedStyle(el),d=dst[k];
        SVG_PROPS.forEach(p=>{let v=cs.getPropertyValue(p);if(!v)return;if(p==='fill'&&/^rgba\(0, 0, 0, 0\)$/.test(v))v='none';d.setAttribute(p,v);});
        d.removeAttribute('class');d.removeAttribute('style');});
      cl.querySelectorAll('text').forEach(t=>t.setAttribute('font-family','Arial, Helvetica, sans-serif'));
      cl.querySelectorAll('image,foreignObject').forEach(e=>e.remove());
      const r=sv.getBoundingClientRect(),w=Math.ceil(r.width),h=Math.ceil(r.height);if(!w||!h)continue;
      cl.setAttribute('xmlns','http://www.w3.org/2000/svg');cl.setAttribute('width',w);cl.setAttribute('height',h);cl.setAttribute('overflow','visible');
      const str=new XMLSerializer().serializeToString(cl);
      const img=await new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(str);});
      if(img)out.push({img,w,h});
    }
  }finally{box.remove();}
  return out;
}
// куски таба строками по ширине, масштаб k
function drawTab(x,parts,x0,y0,maxW,k){
  let cx=x0,cy=y0,rh=0;
  parts.forEach(p=>{const w=(p.w+16)*k,h=p.h*k;if(cx>x0&&cx+w>x0+maxW){cx=x0;cy+=rh+10;rh=0;}x.drawImage(p.img,cx+16*k,cy,p.w*k,h);cx+=w;rh=Math.max(rh,h);});
  return cy+rh;
}
// логотип: скруглённый квадрат со знаком гитары (Lucide) и слово RiffGym
function drawLogo(x,a,b,F){
  x.fillStyle='rgba(255,255,255,.18)';roundRect(x,a,b,64,64,16);x.fill();
  x.save();x.translate(a+12,b+12);x.scale(40/24,40/24);x.strokeStyle='#fff';x.lineWidth=2;x.lineCap='round';x.lineJoin='round';
  ['m11.9 12.1 4.514-4.514','M20.1 2.3a1 1 0 0 0-1.4 0l-1.114 1.114A2 2 0 0 0 17 4.828v1.344a2 2 0 0 1-.586 1.414A2 2 0 0 1 17.828 7h1.344a2 2 0 0 0 1.414-.586L21.7 5.3a1 1 0 0 0 0-1.4z','m6 16 2 2','M8.2 9.9C8.7 8.8 9.8 8 11 8c2.8 0 5 2.2 5 5 0 1.2-.8 2.3-1.9 2.8l-.9.4A2 2 0 0 0 12 18a4 4 0 0 1-4 4c-3.3 0-6-2.7-6-6a4 4 0 0 1 4-4 2 2 0 0 0 1.8-1.2z'].forEach(d=>{try{x.stroke(new Path2D(d));}catch(e){}});
  x.restore();x.fillStyle='#fff';x.font='700 54px '+F;x.fillText('RiffGym',a+84,b+50);
}
// карточка 1080×1350: логотип, заголовок, дата, строки «подпись — значение», ссылка
function shareCanvas(title,sub,rows,big,tab,tabLab){
  const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d');if(!x)return c;
  const C=shareColors(),F='"Inter Tight","Inter",system-ui,sans-serif';
  x.fillStyle=C.bg;x.fillRect(0,0,W,H);
  const g=x.createLinearGradient(0,0,W,420);g.addColorStop(0,C.acc);g.addColorStop(1,'#3a4f7a');
  x.fillStyle=g;x.fillRect(0,0,W,420);
  drawLogo(x,80,72,F);x.fillStyle='#fff';
  x.font='600 30px '+F;x.globalAlpha=.85;x.fillText(sub,80,180);x.globalAlpha=1;
  x.font='700 84px '+F;wrapText(x,title,80,300,W-160,92);
  let y=500;
  if(big){big.forEach((b,k)=>{const bx=80+k*(W-160)/big.length;x.fillStyle=C.fg;x.font='700 110px '+F;x.fillText(b[0],bx,y+90);x.fillStyle=C.mut;x.font='500 32px '+F;x.fillText(b[1],bx,y+140);});y+=220;}
  const sm=!!(tab&&tab.length),rh=sm?118:170;
  rows.forEach(r=>{x.fillStyle=C.card;roundRect(x,80,y,W-160,rh-20,24);x.fill();
    x.fillStyle=C.mut;x.font='500 '+(sm?26:30)+'px '+F;x.fillText(r[0],116,y+(sm?40:52));
    x.fillStyle=C.fg;x.font='700 '+(sm?34:40)+'px '+F;wrapText(x,r[1],116,y+(sm?82:108),W-232,40,1);y+=rh;});
  if(sm){x.fillStyle=C.card;roundRect(x,80,y,W-160,H-y-140,24);x.fill();
    x.fillStyle=C.mut;x.font='500 26px '+F;wrapText(x,tabLab||'',116,y+46,W-232,30,1);
    drawTab(x,tab,96,y+76,W-200,1.9);}
  x.fillStyle=C.acc;x.font='600 34px '+F;x.fillText(shareUrl().replace(/^https?:\/\//,'').replace(/#.*$/,''),80,H-80);
  return c;
}
function roundRect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();}
function wrapText(x,t,a,b,w,lh,max){
  const ws=String(t).split(' ');let line='',n=0;
  for(const wd of ws){const tt=line?line+' '+wd:wd;if(x.measureText(tt).width>w&&line){x.fillText(line,a,b+n*lh);n++;line=wd;if(max&&n>=max){line='…';break;}}else line=tt;}
  if(line&&!(max&&n>=max&&line==='…'))x.fillText(line,a,b+n*lh);
}
// таб техники дня (упражнение из условия риффа, вариант дня, уровень 2): первая система
function riffTab(rf,d){
  try{const r=resolveEx({id:rf.techId},d,2);if(!r||!r.v||!r.v.t)return null;const t=Array.isArray(r.v.t)?r.v.t.slice(0,1):[r.v.t];
    return {t,sub:r.sub,meter:r.meter,tu:r.tu,lab:L('Техника дня, образец: ','Technique of the day, sample: ')+numTitle(rf.techId)};}catch(e){return null;}
}
function riffShareData(){
  const d=st.plan.d,r=riffText(st.plan.riff);
  return {title:L('Рифф дня','Riff of the day'),sub:dateText(d.date)+' · '+GNAME(GENRE)+' · '+INAME(INST).toLowerCase(),
    tab:riffTab(st.plan.riff,d),rows:[[L('Размер','Meter'),r.meter],[L('Лад','Scale'),r.material],[L('Техника','Technique'),r.tech],[L('Условие','Rule'),r.rule]],
    text:L('Рифф дня в RiffGym — одинаковый для всех сегодня: ','RiffGym riff of the day, the same for everyone today: ')+r.meter+' · '+r.material+' · '+r.tech+' · '+r.rule+'.'};
}
function summaryShareData(){
  const d=st.plan.d,min=Math.round(prTotal()/60),n=prExCount(),pct=Math.min(100,Math.round(100*prTotal()/(st.plan.T*60)));
  return {title:L('Тренировка готова','Workout done'),sub:dateText(d.date)+' · '+GNAME(GENRE)+' · '+INAME(INST).toLowerCase(),
    big:[[String(min),L('минут','minutes')],[String(n),L('упражнений','exercises')],[pct+'%',L('от плана','of plan')]],
    rows:[[L('Фокус дня','Focus of the day'),d.pre?L('Вводная неделя','Intro week'):GN(d.focus)]],
    text:L('Позанимался в RiffGym: ','Practiced with RiffGym: ')+min+L(' мин, упражнений: ',' min, exercises: ')+n+'.'};
}
let SHARE_BUSY=false;
async function shareCard(kind){
  const s=kind==='sum'?summaryShareData():riffShareData();
  try{if(document.fonts&&document.fonts.load)await Promise.race([Promise.all([document.fonts.load('700 84px "Inter Tight"'),document.fonts.load('500 30px "Inter Tight"')]),new Promise(r=>setTimeout(r,1500))]);}catch(e){}
  let tab=null;if(s.tab){try{tab=await tabImages(s.tab.t,s.tab.sub,s.tab.meter,s.tab.tu);}catch(e){tab=null;}}
  return {s,c:shareCanvas(s.title,s.sub,s.rows,s.big,tab,s.tab&&s.tab.lab),tab};
}
const toBlob=c=>new Promise(res=>{try{c.toBlob(res,'image/png');}catch(e){res(null);}});
// «Скачать картинку» — только по отдельной кнопке
async function downloadShare(kind){
  const {c}=await shareCard(kind),blob=await toBlob(c);if(!blob)return;
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='riffgym-'+(kind==='sum'?'workout':'riff')+'.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
async function doShare(kind){
  if(SHARE_BUSY)return;SHARE_BUSY=true;
  try{
    const url=shareUrl(),{s,c,tab}=await shareCard(kind);window.__shareTab=tab?tab.length:0;
    const blob=await toBlob(c);
    const file=blob&&typeof File==='function'?new File([blob],'riffgym-'+(kind==='sum'?'workout':'riff')+'.png',{type:'image/png'}):null;
    const nav=navigator;
    if(nav.share&&file&&nav.canShare&&nav.canShare({files:[file]})){await nav.share({files:[file],title:'RiffGym',text:s.text+' '+url});return;}
    if(nav.share&&mm('(pointer:coarse)')){await nav.share({title:'RiffGym',text:s.text,url});return;}
    let ok=false;try{if(nav.clipboard&&nav.clipboard.writeText){await nav.clipboard.writeText(s.text+' '+url);ok=true;}}catch(e){}
    shareOffer(kind,ok);
  }catch(e){if(!e||e.name!=='AbortError')toast(L('Не получилось поделиться','Could not share'));}
  finally{SHARE_BUSY=false;}
}
// десктоп: ссылка скопирована, картинку можно скачать отдельной кнопкой
function shareOffer(kind,ok){
  let el=document.querySelector('.share-pop');if(!el){el=document.createElement('div');el.className='share-pop';el.setAttribute('role','status');document.body.appendChild(el);}
  el.innerHTML='<span>'+esc(ok?L('Ссылка скопирована','Link copied'):L('Не удалось скопировать ссылку','Could not copy the link'))+'</span><button class="btn nb" data-share-dl="'+kind+'">'+IC('download')+esc(L('Скачать картинку','Download image'))+'</button><button class="nb" data-share-x aria-label="'+esc(L('Закрыть','Close'))+'">'+IC('x')+'</button>';
  el.hidden=false;clearTimeout(shareOffer.t);shareOffer.t=setTimeout(()=>{el.hidden=true;},8000);
}
const shareBtn=kind=>'<button class="btn nb share-b" data-share="'+kind+'">'+IC('share-2')+esc(L('Поделиться','Share'))+'</button>';
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-share]');if(b){e.preventDefault();doShare(b.dataset.share);return;}
  const dl=e.target.closest('[data-share-dl]');if(dl){downloadShare(dl.dataset.shareDl);dl.closest('.share-pop').hidden=true;return;}
  if(e.target.closest('[data-share-x]'))e.target.closest('.share-pop').hidden=true;
});
