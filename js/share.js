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
function shareColors(){
  const dark=THEME==='dark'||(THEME!=='light'&&!(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches));
  return dark?{bg:'#2a2c30',card:'#34373c',fg:'#f5f6f8',mut:'#aeb4be',acc:'#86c3e6'}:{bg:'#f2f2f7',card:'#ffffff',fg:'#09090b',mut:'#5d636d',acc:'#1c6890'};
}
// карточка 1080×1350: логотип, заголовок, дата, строки «подпись — значение», ссылка
function shareCanvas(title,sub,rows,big){
  const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;
  const x=c.getContext('2d');if(!x)return c;
  const C=shareColors(),F='"Inter Tight","Inter",system-ui,sans-serif';
  x.fillStyle=C.bg;x.fillRect(0,0,W,H);
  const g=x.createLinearGradient(0,0,W,420);g.addColorStop(0,C.acc);g.addColorStop(1,'#3a4f7a');
  x.fillStyle=g;x.fillRect(0,0,W,420);
  x.fillStyle='#fff';x.font='700 54px '+F;x.fillText('RiffGym',80,120);
  x.font='600 30px '+F;x.globalAlpha=.85;x.fillText(sub,80,180);x.globalAlpha=1;
  x.font='700 84px '+F;wrapText(x,title,80,300,W-160,92);
  let y=500;
  if(big){big.forEach((b,k)=>{const bx=80+k*(W-160)/big.length;x.fillStyle=C.fg;x.font='700 110px '+F;x.fillText(b[0],bx,y+90);x.fillStyle=C.mut;x.font='500 32px '+F;x.fillText(b[1],bx,y+140);});y+=220;}
  rows.forEach(r=>{x.fillStyle=C.card;roundRect(x,80,y,W-160,150,28);x.fill();
    x.fillStyle=C.mut;x.font='500 30px '+F;x.fillText(r[0],120,y+52);
    x.fillStyle=C.fg;x.font='700 40px '+F;wrapText(x,r[1],120,y+108,W-240,44,1);y+=170;});
  x.fillStyle=C.acc;x.font='600 34px '+F;x.fillText(shareUrl().replace(/^https?:\/\//,'').replace(/#.*$/,''),80,H-80);
  return c;
}
function roundRect(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();}
function wrapText(x,t,a,b,w,lh,max){
  const ws=String(t).split(' ');let line='',n=0;
  for(const wd of ws){const tt=line?line+' '+wd:wd;if(x.measureText(tt).width>w&&line){x.fillText(line,a,b+n*lh);n++;line=wd;if(max&&n>=max){line='…';break;}}else line=tt;}
  if(line&&!(max&&n>=max&&line==='…'))x.fillText(line,a,b+n*lh);
}
function riffShareData(){
  const d=st.plan.d,r=riffText(st.plan.riff);
  return {title:L('Рифф дня','Riff of the day'),sub:dateText(d.date)+' · '+GNAME(GENRE)+' · '+INAME(INST).toLowerCase(),
    rows:[[L('Размер','Meter'),r.meter],[L('Лад','Scale'),r.material],[L('Техника','Technique'),r.tech],[L('Условие','Rule'),r.rule]],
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
async function doShare(kind){
  if(SHARE_BUSY)return;SHARE_BUSY=true;
  try{
    const s=kind==='sum'?summaryShareData():riffShareData(),url=shareUrl();
    const c=shareCanvas(s.title,s.sub,s.rows,s.big);
    const blob=await new Promise(res=>{try{c.toBlob(res,'image/png');}catch(e){res(null);}});
    const file=blob&&typeof File==='function'?new File([blob],'riffgym-'+(kind==='sum'?'workout':'riff')+'.png',{type:'image/png'}):null;
    const nav=navigator;
    if(nav.share&&file&&nav.canShare&&nav.canShare({files:[file]})){await nav.share({files:[file],title:'RiffGym',text:s.text+' '+url});return;}
    if(nav.share&&matchMedia('(pointer:coarse)').matches){await nav.share({title:'RiffGym',text:s.text,url});return;}
    let ok=false;try{if(nav.clipboard&&nav.clipboard.writeText){await nav.clipboard.writeText(s.text+' '+url);ok=true;}}catch(e){}
    if(blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file?file.name:'riffgym.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
    toast(ok?L('Ссылка скопирована, картинка сохранена','Link copied, image saved'):L('Картинка сохранена','Image saved'));
  }catch(e){if(!e||e.name!=='AbortError')toast(L('Не получилось поделиться','Could not share'));}
  finally{SHARE_BUSY=false;}
}
const shareBtn=kind=>'<button class="btn nb share-b" data-share="'+kind+'">'+IC('share-2')+esc(L('Поделиться','Share'))+'</button>';
document.addEventListener('click',e=>{const b=e.target.closest('[data-share]');if(b){e.preventDefault();doShare(b.dataset.share);}});
