// RiffGym — барабанный луп вместо метронома (решение автора от 2026-11-27). Обычный скрипт, общая область с engine.js.
// Звуки синтезируются (без сэмплов): бочка — синус со спадом высоты, малый — шум + тон корпуса, хэт и райд — фильтрованный шум.
// Луп идёт по той же сетке, что и метроном: schedule() в engine.js на каждой доле (subi === 0) зовёт drumPulse
// с временем доли, номером пульса, размером, группами и признаком паузы рывков. Счёт, отсчёт тренера, рывки,
// лестница и подсветка долей — общие. Выбор хранится в grif.click: {m:'metro'|'drums', g:'auto'|стиль}.
'use strict';
const GROOVES=['rock','metal','shuffle','funk','jazz'];
const GROOVE_BY_GENRE={metal:'metal',blues:'shuffle',jazz:'jazz',funk:'funk',fingerstyle:'rock'};
const GROOVE_NAME={auto:['По жанру','By genre'],rock:['Рок','Rock'],metal:['Метал: двойная бочка','Metal: double kick'],shuffle:['Блюз-шаффл','Blues shuffle'],funk:['Фанк','Funk'],jazz:['Джаз: райд','Jazz: ride']};
(function(){const v=lsGet('click',null);if(v&&typeof v==='object'){Mt.mode=v.m==='drums'?'drums':'metro';Mt.groove=GROOVES.includes(v.g)?v.g:'auto';}})();
function grooveNow(){return Mt.groove!=='auto'?Mt.groove:grooveNow0();}
function setClick(m,g){
  if(m!=null)Mt.mode=m==='drums'?'drums':'metro';
  if(g!=null)Mt.groove=GROOVES.includes(g)?g:'auto';
  lsSet('click',{m:Mt.mode,g:Mt.groove});renderClick();
}
function renderClick(){
  const sw=$('clickSw');if(!sw)return;
  sw.setAttribute('aria-label',L('Звук счёта','Count sound'));
  sw.innerHTML=[['metro',L('Метроном','Metronome')],['drums',L('Барабаны','Drums')]].map(o=>'<button data-click="'+o[0]+'" aria-pressed="'+(o[0]===Mt.mode)+'">'+o[1]+'</button>').join('');
  $('mGrooveL').textContent=L('Грув','Groove');
  $('mGroove').innerHTML=['auto',...GROOVES].map(k=>'<option value="'+k+'">'+esc(L(...GROOVE_NAME[k])+(k==='auto'?' ('+L(...GROOVE_NAME[grooveNow0()])+')':''))+'</option>').join('');
  $('mGroove').value=Mt.groove;$('mGroove').disabled=Mt.mode!=='drums';
  $('mToggle').dataset.l=Mt.mode==='drums'?L('Барабаны','Drums'):L('Метроном','Metronome');
}
function grooveNow0(){return GROOVE_BY_GENRE[GENRE]||'rock';}

/* ---------- звуки ---------- */
function drumBus(c){
  if(Mt.dbus&&Mt.dbus.context===c)return Mt.dbus;
  const g=c.createGain();g.gain.value=0.9;
  const k=c.createDynamicsCompressor();k.threshold.value=-10;k.ratio.value=4;k.attack.value=0.003;k.release.value=0.1;
  g.connect(k).connect(c.destination);return Mt.dbus=g;
}
function noiseBuf(c){
  if(Mt.noise&&Mt.noise.sampleRate===c.sampleRate)return Mt.noise;
  const n=c.sampleRate,b=c.createBuffer(1,n,n),d=b.getChannelData(0),r=rng(7);
  for(let i=0;i<n;i++)d[i]=r()*2-1;return Mt.noise=b;
}
function env(c,g,t,v,dec){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(0.0002,v),t+0.002);g.gain.exponentialRampToValueAtTime(0.0001,t+dec);}
function dNoise(c,t,v,dec,type,freq,q){
  const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
  s.buffer=noiseBuf(c);f.type=type;f.frequency.value=freq;if(q)f.Q.value=q;env(c,g,t,v,dec);
  s.connect(f).connect(g).connect(drumBus(c));s.start(t,Math.random()*0.5);s.stop(t+dec+0.02);mtNode(s,t);
}
function dTone(c,t,v,dec,type,f0,f1,fdec){
  const o=c.createOscillator(),g=c.createGain();o.type=type;
  o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(f1,t+fdec);env(c,g,t,v,dec);
  o.connect(g).connect(drumBus(c));o.start(t);o.stop(t+dec+0.02);mtNode(o,t);
}
const DRUM={
  k:(c,t,v,tight)=>{dTone(c,t,v,tight?0.22:0.38,'sine',tight?170:140,45,tight?0.07:0.11);if(tight)dNoise(c,t,v*0.35,0.015,'highpass',3000);},
  s:(c,t,v)=>{dNoise(c,t,v*0.75,0.17,'highpass',1200);dTone(c,t,v*0.5,0.09,'triangle',190,150,0.05);},
  h:(c,t,v)=>dNoise(c,t,v*0.4,0.045,'highpass',7500),
  o:(c,t,v)=>dNoise(c,t,v*0.35,0.26,'highpass',7000),
  p:(c,t,v)=>dNoise(c,t,v*0.3,0.03,'bandpass',8000,1.5), // педаль хэта
  r:(c,t,v)=>{dNoise(c,t,v*0.28,0.5,'bandpass',6200,0.9);dTone(c,t,v*0.05,0.4,'sine',3150);},
  c:(c,t,v)=>dNoise(c,t,v*0.4,1.1,'highpass',4500)
};

/* ---------- грувы ---------- */
// Удары одной доли: [доля пульса 0..1, звук, громкость]. Пульс — доля метронома (в x/8 восьмая).
// Мелкие ноты идут по делению метронома (в том числе свинг 2:1), при делении «нет» — по восьмым.
function grooveHits(style,p,n,gs,bar){
  const steps=[];let a=0;for(let i=0;i<Mt.sub;i++){steps.push(a);a+=subFrac(i);}
  const comp=/\/(8|16)$/.test(Mt.meter);
  const fine=Mt.sub>1?steps:comp?[0]:[0,0.5];
  const gStarts=[...gs].sort((x,y)=>x-y),gi=gStarts.filter(x=>x<=p).length-1,onG=gs.has(p);
  // где бочка и малый: в x/4 бочка на чётных долях, малый на нечётных; в x/8 по группам — бочка, малый, бочка…
  const kickBeat=comp?onG&&gi%2===0:p%2===0,snBeat=comp?onG&&gi%2===1:p%2===1;
  const H=[];
  const crash=p===0&&bar%8===0&&(style==='rock'||style==='metal');
  if(style==='jazz'){
    H.push([0,'r',p===0?0.75:0.6]);
    if(!comp&&p%2===1)H.push([2/3,'r',0.45]);
    if(comp?onG&&gi%2===1:p%2===1)H.push([0,'p',0.6]);
    H.push([0,'k',0.22]);
    if(!comp&&p===n-1)H.push([2/3,'s',0.12]);
    return H;
  }
  if(style==='shuffle'){
    (comp?[0]:[0,2/3]).forEach(f=>H.push([f,'h',f===0?0.7:0.45]));
    if(kickBeat)H.push([0,'k',0.9]);
    if(snBeat)H.push([0,'s',0.85]);else if(!comp)H.push([2/3,'s',0.12]);
    return H;
  }
  if(style==='funk'){
    const g16=Mt.sub>=3||Mt.sw?steps:comp?steps.length>1?steps:[0,0.5]:[0,0.25,0.5,0.75];
    g16.forEach((f,i)=>H.push([f,'h',i===0?0.6:0.35]));
    if(p===0){H.push([0,'k',0.95]);if(!comp&&g16.length===4)H.push([0.75,'k',0.6]);}
    else if(kickBeat)H.push([comp?0:0.5,'k',0.75]);
    if(snBeat)H.push([0,'s',0.9]);
    if(!comp&&g16.length===4){if(p%2===1)H.push([0.75,'s',0.15]);else if(p>0)H.push([0.25,'s',0.12]);}
    if(!comp&&p===n-1&&n%2===0)H.push([0.5,'o',0.4]);
    return H;
  }
  if(style==='metal'){
    const dk=Mt.sub>1?steps:comp?[0]:[0,0.5];
    dk.forEach((f,i)=>H.push([f,'k',i===0?0.85:0.65,1]));
    H.push([0,crash?'c':'h',crash?0.8:0.55]);
    if(snBeat)H.push([0,'s',0.95]);
    return H;
  }
  // рок
  fine.forEach((f,i)=>H.push([f,'h',i===0?(p===0?0.75:0.6):0.4]));
  if(crash)H.push([0,'c',0.7]);
  if(kickBeat)H.push([0,'k',0.95]);
  if(!comp&&p===n-2&&n>=4)H.push([0.5,'k',0.6]);
  if(snBeat)H.push([0,'s',0.9]);
  return H;
}
function drumPulse(t,p,n,gs,rest){
  const c=Mt.ctx;if(!c)return;
  const sp=60/Mt.bpm,style=grooveNow();
  grooveHits(style,p,n,gs,Mt.bar).forEach(([f,k,v,tight])=>{
    if(rest&&k!=='h'&&k!=='r'&&k!=='p')return; // пауза рывков: только тихий хэт, чтобы не потерять счёт
    DRUM[k](c,t+f*sp,rest?v*0.3:v,tight||(k==='k'&&style==='funk'));
  });
}
document.addEventListener('click',e=>{const b=e.target.closest('#clickSw button[data-click]');if(b)setClick(b.dataset.click,null);});
document.addEventListener('change',e=>{if(e.target.id==='mGroove')setClick(null,e.target.value);});
