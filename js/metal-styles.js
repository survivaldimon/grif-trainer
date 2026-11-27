// RiffGym — стили метала (решение автора от 2026-11-27). Обычный скрипт: файлы js/*.js делят общую область видимости и грузятся по порядку (см. index.html).
// Стиль — настройка внутри жанра «Метал» (MSTYLE в core.js, grif.mstyle, слово в адресе). План дня от стиля не зависит: id, группы и тесты цикла
// те же, что у метала. Стиль переписывает материал там, где он реально отличается (варианты и уровни нескольких упражнений ритма),
// и рифф дня (свои условия и размеры). death — исходная библиотека метала, оверлея нет.
'use strict';
const MLIBS=(function(){
// ----- помощники -----
// Ритм рисунком: один символ — шаг деления; '-' тянет предыдущую ноту или паузу, '.' — пауза, остальное — из словаря map.
const PT=(pat,map)=>{const o=[];for(const ch of pat.replace(/\s/g,'')){if(ch==='-'&&o.length)o[o.length-1][1]++;else o.push([ch==='.'?'.':map[ch],1]);}
  return o.map(([t,k])=>k>1?t+':'+k:t).join(' ');};
// система из двух тактов: каждый такт — рисунок; div — деление (/3, /6…), если не основное
const S2=(a,b,map,div)=>J(...(div?[div]:[]),PT(a,map),'|',PT(b,map));
// нота строя: плейсхолдер для noteTxt по струне и ладу
const OPEN={E:4,A:9,D:2,G:7,B:11};const NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const ph=(s,f)=>'{'+NN[(OPEN[s]+f)%12]+'}';
// корни вариантов (лад на струне): 6 вариантов, разные тональности
const ROOTS=[0,1,3,5,2,7];
// словарь чагов и аккордов от корня o на нижней струне lo; up — следующая струна; bass — у баса аккорд = одна нота
function chordMap(o,lo,up,bass){
  const pc=x=>bass?lo+x:up+(x+2)+'+'+lo+x;
  return {m:lo+o+'m',x:pc(o),b:pc(o+1),c:pc(o+3),d:pc(o+5),t:pc(o+6),f:pc(o+7),s:pc(o+8),v:pc(o+10)};
}
const lvT=a=>a.map(t=>({t}));
// упражнение стиля: база метала + новые тексты и варианты; RU v — {l, lv}, EN v — строки
function ovr(base,baseEn,id,ru,en,vars){
  const EX=Object.assign({},base[id],{name:ru.name,goal:ru.goal,how:ru.how,tip:ru.tip,lvl:ru.lvl,sub:ru.sub,v:vars.map(x=>({l:x.l[0],lv:x.lv}))});
  delete EX.note;
  const EN=Object.assign({},baseEn[id],{name:en.name,goal:en.goal,how:en.how,tip:en.tip,lvl:en.lvl,v:vars.map(x=>x.l[1])});
  return [EX,EN];
}

// ----- рисунки по стилям -----
// Трэш: даунпикинг, галоп, палм-мьют против открытого аккорда
const THRASH={
  R6:{sub:2,lv:M=>[
    [S2('mmmmmmc-','mmmmmmd-',M)],
    [S2('mmmmccmm','mmmmdtdm',M)],
    [S2('mmc.md.m','mmbmt-d.',M)],
    [S2('mmmcmmmmmdmm','mmbmmcmmtd--',M,'/3')],
    [S2('mmmcmmmmmdmm','mmbmmcmmtd--',M,'/3'),S2('mmfmmtmmdmmc','b--mmmmmmx--',M,'/3')]]},
  R7:{sub:4,lv:M=>[
    [S2('m-mmm-mmm-mmc---','m-mmm-mmm-mmd---',M)],
    [S2('m-mmm-mmc-ccd-dd','m-mmm-mmb-bbt-tt',M)],
    [S2('mmm-m-mmmmm-c-.-','m-mmmmm-d-ddt-d-',M)],
    [S2('m-mm-mm-mc--','m-mm-md-dt-t',M,'/3')],
    [S2('m-mm-mm-mc--','m-mm-md-dt-t',M,'/3'),S2('m-mmmmm-b-bbc-cc','m-mmm-mmf-fft-d-',M,'/4')]]},
  R9:{sub:4,lv:M=>[
    [S2('mmmmmmmmmmmmc---','mmmmmmmmmmmmd---',M)],
    [S2('mmmmmmmmc-c-mmmm','mmmmb---mmmmt---',M)],
    [S2('mm.mc-mm.mmmd--.','mmmmmmb-mmt-m.d-',M)],
    [S2('mmmmmmmmmmmmc-----mmmmmm','mmmmmmd-----mmmmmmt--d--',M,'/6')],
    [S2('mmmmmmmmmmmmc-----mmmmmm','mmmmmmd-----mmmmmmt--d--',M,'/6'),S2('mmmmb-mmmmmmc---','mmmmmmmmf-t-d---',M,'/4')]]}
};
// Хэви / пауэр: галоп по ходу i–bVI–bVII
const HEAVY_R7={sub:4,lv:M=>[
  [S2('m-mmm-mmm-mmm-mm','s-sss-ssv-vvv-vv',M)],
  [S2('m-mmm-mms-sss-ss','v-vvv-vvm-mmm---',M)],
  [S2('m-mmm-mms-ssv-vv','m-mmd-ddv-vvm---',M)],
  [S2('m-mm-ms-sv-v','m-mm-md-dv--',M,'/3')],
  [S2('m-mm-ms-sv-v','m-mm-md-dv--',M,'/3'),S2('mm-mmm-ms-ssv-vv','d-ddv-vvm-mmm-.-',M,'/4')]]};
// Джент: стоп-старт брейкдаун, полиритмия, синкопы; t7/t5 — те же ноты на самой низкой струне (лад +5: B+5 = E)
const DJENT={
  R10:{sub:4,lv:M=>[
    [S2('x-------........','x---x---........',M)],
    [S2('x--.x--.x---....','m.m.m.m.c---....',M)],
    [S2('x..m..x..m..b...','mm.mm.x...t.c...',M)],
    [S2('x--m--x--...','mmmx--...b--',M,'/3')],
    [S2('x--m--x--...','mmmx--...b--',M,'/3'),S2('x-----m.m.m.x-----......','mmmmmmt-----......c-----',M,'/6')]]},
  R13:{sub:4,lv:M=>[
    poly(PT('xmm',M)),
    poly(PT('xm.mm',M)),
    poly(PT('x.mm.mm',M)),
    poly(PT('xmm.bm.mm',M)),
    poly(PT('x.mmtm.mbmm',M))]},
  R14:{sub:4,lv:M=>[
    [S2('x---m---x---m---','x---m---c-------',M)],
    [S2('x--m--x---m-m---','x--m--b---m-c---',M)],
    [S2('x--m.-x-.mm-b---','m.m.x--m--t-.-c-',M)],
    [S2('x-----m--m--x--m--b-----','m--m--x-----m--m--c--t--',M,'/6')],
    [S2('x-----m--m--x--m--b-----','m--m--x-----m--m--c--t--',M,'/6'),S2('x.mmx.mm.xm.b-m.','mmx-.mmt-.m-c---',M,'/4')]]}
};
// Блэк: тремоло открытыми аккордами с диссонансом открытой струны; тремоло-мелодия в миноре
// корни на струне A (гитара и бас): аккорд — квинта с октавой, с открытыми верхними струнами
function blackChords(o,bass){
  const P=x=>bass?'D'+(x+2)+'+A'+x:'G'+(x+2)+'+D'+(x+2)+'+A'+x;
  const PB=x=>(bass?'G0+':'B0+')+P(x), D=x=>bass?'G'+(x+2)+'+'+P(x):'e0+B0+'+P(x);
  return {P,PB,D};
}
const BLACK_R8=(o,bass)=>{const {P,PB,D}=blackChords(o,bass);return [
  [J(R(P(o),16),'|',R(P(o+1),16))],
  [J(R(P(o),8),R(P(o+1),8),'|',R(P(o+3),8),R(P(o+1),8))],
  [J(R(PB(o),8),R(PB(o+1),8),'|',R(PB(o+5),8),R(PB(o+3),4),R(PB(o+1),4))],
  [J('/6',R(PB(o),12),R(PB(o+1),12),'|',R(PB(o+3),12),R(PB(o+1),6),R(PB(o),6))],
  [J('/6',R(PB(o),12),R(PB(o+1),12),'|',R(PB(o+3),12),R(PB(o+1),6),R(PB(o),6)),J('/6',R(D(o),12),R(D(o+1),12),'|',R(D(o+6),12),R(D(o+5),6),R(D(o+1),6))]];};
// натуральный минор: полутоны ступеней
const MIN=[0,2,3,5,7,8,10,12,14,15,17];
// мелодия тремоло на одной струне s от лада r: [ступень (полутоны), долей]; n — шагов на долю
const mel=(s,r,seq,n)=>seq.map(([st,b])=>R(s+(r+st),n*b)).join(' ');
const BLACK_R37=(s,r)=>[
  [J(mel(s,r,[[0,2],[3,2]],4),'|',mel(s,r,[[5,2],[3,2]],4))],
  [J(mel(s,r,[[0,1],[2,1],[3,1],[5,1]],4),'|',mel(s,r,[[7,1],[5,1],[3,1],[2,1]],4))],
  [J(mel(s,r,[[0,1],[3,1],[7,1],[12,1]],4),'|',mel(s,r,[[10,1],[8,1],[7,2]],4))],
  [J('/6',mel(s,r,[[0,1],[2,1],[3,1],[7,1]],6),'|',mel(s,r,[[8,1],[7,1],[3,1],[2,1]],6))],
  [J('/6',mel(s,r,[[0,1],[2,1],[3,1],[7,1]],6),'|',mel(s,r,[[8,1],[7,1],[3,1],[2,1]],6)),
   J('/4',mel(s,r,[[0,.5],[2,.5],[3,.5],[5,.5],[7,.5],[8,.5],[10,.5],[12,.5]],4),'|',mel(s,r,[[12,.5],[10,.5],[8,.5],[7,.5],[5,.5],[3,.5],[2,.5],[0,.5]],4))]];
// Хэви: гармония в терцию двойными нотами тремоло. Нижняя нота на струне lo от лада r, верхняя — диатоническая терция на струне up (iv — интервал между струнами)
const HEAVY_R8=(lo,up,iv,r)=>{
  const pr=i=>up+(r+MIN[i+2]-iv)+'+'+lo+(r+MIN[i]);
  const H=(seq,n)=>seq.map(([i,b])=>R(pr(i),n*b)).join(' ');
  return [
    [J(H([[0,2],[2,2]],4),'|',H([[4,2],[3,2]],4))],
    [J(H([[0,1],[1,1],[2,1],[3,1]],4),'|',H([[4,1],[3,1],[2,1],[1,1]],4))],
    [J(H([[0,1],[2,1],[4,2]],4),'|',H([[5,1],[4,1],[3,1],[1,1]],4))],
    [J('/6',H([[0,1],[1,1],[2,1],[4,1]],6),'|',H([[5,1],[4,1],[2,1],[0,1]],6))],
    [J('/6',H([[0,1],[1,1],[2,1],[4,1]],6),'|',H([[5,1],[4,1],[2,1],[0,1]],6)),
     J('/4',H([[0,.5],[1,.5],[2,.5],[3,.5],[4,.5],[5,.5],[4,.5],[3,.5]],4),'|',H([[2,.5],[3,.5],[4,.5],[5,.5],[4,.5],[2,.5],[1,.5],[0,.5]],4))]];};

// ----- тексты -----
const LBL={root:(n)=>['Тоника '+n,'Root '+n],harm:(n)=>['Терции от '+n,'Thirds from '+n],mel:(n)=>['Мелодия от '+n,'Melody from '+n]};
const T={
thrash:{
  R6:[{name:'Трэш-даунпикинг',goal:'Даунстроки на скорости трэша без зажима.',how:'Только даунстроки. Чаги на нижней струне под палм-мьютом, аккорды открыто. Восьмые, на четвёртом и пятом уровнях — триоли. Найди темп, который держишь 60 секунд подряд, и применяй к нему протокол недели.',tip:'Движение от запястья, а не от локтя. Медиатор едва задевает струну; на аккорде ладонь снимается с моста.',lvl:['Чаги и аккорд в конце такта','Аккорды внутри серии чагов','Паузы и синкопы','Даунпикинг триолями','Триоли, длинный рифф']},
       {name:'Thrash downpicking',goal:'Downstrokes at thrash speed without tension.',how:'Downstrokes only. Low-string chugs palm-muted, chords open. Eighths, triplets on levels 4 and 5. Find the tempo you can hold for 60 seconds straight and apply the week protocol to it.',tip:'Move from the wrist, not the elbow. The pick barely touches the string; on a chord the palm lifts off the bridge.',lvl:['Chugs and a chord at the end of the bar','Chords inside the chug run','Rests and syncopation','Downpicked triplets','Triplets, a long riff']}],
  R7:[{name:'Трэш-галопы',goal:'Галоп на открытой струне и аккордах без сбоя сетки.',how:'Деление 16-е. Галоп — восьмая и две шестнадцатые, обратный галоп — наоборот. Выбери аппликатуру (альтернейт или вниз-вниз-вверх) и держи её весь подход.',tip:'Длинная нота галопа короче, чем кажется: ладонь глушит её точно перед следующей парой.',lvl:['Галоп и аккорд в конце','Галоп по аккордам','Обратный галоп и паузы','Галоп триолями','Триоли и 16-е, длинный рифф']},
       {name:'Thrash gallops',goal:'A gallop on the open string and chords without breaking the grid.',how:'Sixteenth subdivision. A gallop is an eighth and two sixteenths, a reverse gallop the other way round. Choose one picking pattern (alternate or down-down-up) and keep it for the whole set.',tip:'The long note of the gallop is shorter than it seems: the palm mutes it right before the next pair.',lvl:['Gallop and a chord at the end','Gallop across chords','Reverse gallop and rests','Triplet gallop','Triplets and sixteenths, a long riff']}],
  R9:[{name:'Трэш-чаги и открытые аккорды',goal:'Мгновенное переключение мьюта на открытый аккорд.',how:'Шестнадцатые, на четвёртом и пятом уровнях — секстоли. Чаги под палм-мьютом, аккорд открыто и звучит всю свою длину.',tip:'Ладонь поднимается ровно на аккорде и опускается ровно на следующем чаге, ритм не плывёт.',lvl:['Серия чагов и аккорд','Аккорды внутри серии','Паузы и синкопы','Секстоли','Секстоли и 16-е, длинный рифф']},
       {name:'Thrash chugs and open chords',goal:'An instant switch from palm mute to an open chord.',how:'Sixteenths, sextuplets on levels 4 and 5. Chugs palm-muted, a chord open and ringing for its full length.',tip:'The palm lifts exactly on the chord and lands exactly on the next chug, the rhythm stays put.',lvl:['A chug run and a chord','Chords inside the run','Rests and syncopation','Sextuplets','Sextuplets and sixteenths, a long riff']}]},
black:{
  R8:[{name:'Блэк-тремоло аккордами',goal:'Ровное тремоло по аккорду с открытыми струнами.',how:'Альтернейт шестнадцатыми, на четвёртом и пятом уровнях — секстоли. С третьего уровня к аккорду добавляется открытая струна: она звучит поверх всех аккордов и даёт диссонанс.',tip:'Медиатор задевает все струны аккорда одинаково. Кисть свободна, движение маленькое; громкость делает перегруз, а не сила.',lvl:['Квинта с октавой, смена раз в такт','Смена раз в полтакта','Открытая струна поверх аккорда','Секстоли','Секстоли, две открытые струны']},
      {name:'Black metal chord tremolo',goal:'Even tremolo over a chord with open strings.',how:'Alternate sixteenths, sextuplets on levels 4 and 5. From level 3 an open string joins the chord: it rings over every chord and adds a dissonance.',tip:'The pick catches every string of the chord equally. Loose wrist, small motion; the gain makes the volume, not force.',lvl:['Fifth and octave, a change every bar','A change every half bar','An open string over the chord','Sextuplets','Sextuplets, two open strings']}],
  R37:[{name:'Блэк-тремоло-мелодия',goal:'Минорная мелодия поверх непрерывного тремоло.',how:'Альтернейт шестнадцатыми без остановки, вся мелодия на одной струне. Нота меняется точно на долю, на пятом уровне — на каждую половину доли.',tip:'Левая рука переходит на новый лад, пока медиатор продолжает: тремоло не замирает на смене.',lvl:['Две ноты на такт','Нота на долю','Скачок на октаву','Секстоли','Секстоли и гамма на половину доли']},
       {name:'Black metal tremolo melody',goal:'A minor melody over continuous tremolo.',how:'Alternate sixteenths without stopping, the whole melody on one string. A note changes exactly on the beat, on level 5 every half beat.',tip:'The fretting hand moves to the new fret while the pick keeps going: the tremolo does not freeze on the change.',lvl:['Two notes per bar','A note per beat','An octave leap','Sextuplets','Sextuplets and a scale in half beats']}]},
djent:{
  R10:[{name:'Брейкдаун: стоп-старт',goal:'Резкие обрывы и точные вступления на низкой струне.',how:'Шестнадцатые, на четвёртом и пятом уровнях — триоли и секстоли. Точка — пауза: обе руки глушат струны. Лучше всего звучит на 7–8 струнах или в drop, на 7 и 8 струнах всё играется на самой низкой.',tip:'Пауза — тоже нота. Считай её вслух, вступление ровно на счёт.',lvl:['Удар и долгая пауза','Короткие удары и стоп','Удары врозь с сеткой','Триоли','Триоли и секстоли']},
       {name:'Breakdown stop-start',goal:'Sharp cut-offs and precise entries on the low string.',how:'Sixteenths, with triplets and sextuplets on levels 4 and 5. A dot is a rest: both hands mute the strings. It sounds best on 7 or 8 strings or in drop tuning; on 7 and 8 strings everything is played on the lowest string.',tip:'A rest is a note too. Count it out loud and come back in exactly on the count.',lvl:['A hit and a long rest','Short hits and a stop','Hits off the grid','Triplets','Triplets and sextuplets']}],
  R13:[{name:'Джент-полиритмия',goal:'Держать фигуру поверх 4/4, пока она не сойдётся с тактом.',how:'Шестнадцатые в 4/4, метроном с акцентом на первую долю. Фигура из 3, 5, 7, 9 или 11 шестнадцатых идёт по кругу и сходится с тактом только в конце таба. Лучше всего звучит на 7–8 струнах или в drop.',tip:'Считай такты, а не фигуру. Акцент фигуры каждый раз падает в новое место — так и должно быть.',lvl:['Фигура из 3','Фигура из 5','Фигура из 7','Фигура из 9','Фигура из 11 с тритоном']},
       {name:'Djent polyrhythm',goal:'Hold a figure over 4/4 until it lines up with the bar.',how:'Sixteenths in 4/4, metronome accent on beat one. A figure of 3, 5, 7, 9 or 11 sixteenths cycles and lines up with the bar only at the end of the tab. It sounds best on 7 or 8 strings or in drop tuning.',tip:'Count the bars, not the figure. The figure accent lands somewhere new every time, and that is the point.',lvl:['A figure of 3','A figure of 5','A figure of 7','A figure of 9','A figure of 11 with a tritone']}],
  R14:[{name:'Джент-синкопы',goal:'Удары между долями на тяжёлой низкой струне.',how:'Шестнадцатые, на четвёртом и пятом уровнях — секстоли. Акценты — аккорды, между ними чаги под палм-мьютом. Лучше всего звучит на 7–8 струнах или в drop.',tip:'Нога отбивает четверти всё время. Удар между долями ложится на взмах вверх.',lvl:['Удары на долю','Удар на «и»','Шестнадцатые мимо доли','Секстоли','Секстоли и 16-е']},
       {name:'Djent syncopation',goal:'Hits between the beats on the heavy low string.',how:'Sixteenths, sextuplets on levels 4 and 5. Accents are chords, palm-muted chugs in between. It sounds best on 7 or 8 strings or in drop tuning.',tip:'Your foot taps quarter notes the whole time. A hit between beats falls on the upswing.',lvl:['Hits on the beat','A hit on the and','Sixteenths off the beat','Sextuplets','Sextuplets and sixteenths']}]},
heavy:{
  R7:[{name:'Хэви-галоп',goal:'Галоп через весь рифф по ходу i–bVI–bVII.',how:'Деление 16-е. Галоп — восьмая и две шестнадцатые. Аккорды открыто, тоника под лёгким палм-мьютом. Держи одну аппликатуру весь подход.',tip:'Галоп в хэви поёт: аккорд звучит до следующей пары, мьют не душит его.',lvl:['Тоника и аккорды по такту','Смена в середине такта','Ход по долям','Галоп триолями','Триоли и обратный галоп']},
       {name:'Heavy gallop',goal:'A gallop through the whole riff over i–bVI–bVII.',how:'Sixteenth subdivision. A gallop is an eighth and two sixteenths. Chords open, the root lightly palm-muted. Keep one picking pattern for the whole set.',tip:'In heavy metal the gallop sings: the chord rings until the next pair, the mute does not choke it.',lvl:['Root and chords a bar each','A change mid-bar','Changes on the beat','Triplet gallop','Triplets and a reverse gallop']}],
  R8:[{name:'Гармонии в терцию',goal:'Две гитарные партии в терцию одной рукой.',how:'Двойные ноты на соседних струнах: нижняя — мелодия в миноре, верхняя — её диатоническая терция. Тремоло шестнадцатыми, на четвёртом и пятом уровнях — секстоли.',tip:'Пальцы ставятся на пару одновременно. Медиатор задевает обе струны одинаково, иначе гармония пропадает.',lvl:['Две пары на такт','Пара на долю','Скачок через ступень','Секстоли','Секстоли и смена на половину доли']},
       {name:'Harmonies in thirds',goal:'Two guitar parts in thirds with one hand.',how:'Double stops on adjacent strings: the lower note is a minor melody, the upper one its diatonic third. Tremolo in sixteenths, sextuplets on levels 4 and 5.',tip:'Fingers land on the pair together. The pick catches both strings equally, or the harmony disappears.',lvl:['Two pairs per bar','A pair per beat','A leap of a step','Sextuplets','Sextuplets and changes every half beat']}]}
};

// ----- сборка -----
function build(style,bass){
  const base=bass?LIBS.metal.bass:LIBS.metal.guitar,EX={},EXEN={},lo='E',up='A';
  const add=(id,vars,tk)=>{const [ru,en]=T[style][tk||id];const r=ovr(base.EX,base.EXEN,id,ru,en,vars);EX[id]=r[0];EXEN[id]=r[1];};
  const rhythm=(id,P,ext)=>add(id,ROOTS.map(o=>{const M=chordMap(o,lo,up,bass),lv=lvT(P.lv(M));
    if(ext){const M2=bass?chordMap(o+5,'B','E',true):chordMap(o+5,'Y','E',false),k=bass?'t5':'t7';P.lv(M2).forEach((t,j)=>{lv[j][k]=t;});}
    return {l:LBL.root(ph(lo,o)),lv};}));
  if(style==='thrash')['R6','R7','R9'].forEach(id=>rhythm(id,THRASH[id]));
  if(style==='heavy'){rhythm('R7',HEAVY_R7);
    const [l2,u2,iv]=bass?['D','G',5]:['G','B',4];
    add('R8',[2,3,5,7,4,9].map(r=>({l:LBL.harm(ph(l2,r)),lv:lvT(HEAVY_R8(l2,u2,iv,r))})));}
  if(style==='djent')['R10','R13','R14'].forEach(id=>rhythm(id,DJENT[id],true));
  if(style==='black'){
    // у баса нет R37: тремоло-мелодия идёт в R8 («тремоло одной нотой»), тремоло двойными нотами — в R6 («выносливость восьмыми»)
    const [ic,im]=bass?['R6','R8']:['R8','R37'],ms=bass?'G':'B';
    add(ic,ROOTS.map(o=>({l:LBL.root(ph('A',o)),lv:lvT(BLACK_R8(o,bass))})),'R8');
    add(im,ROOTS.map(o=>({l:LBL.mel(ph(ms,o)),lv:lvT(BLACK_R37(ms,o))})),'R37');}
  return {EX,EXEN};
}
// деление упражнений стиля (в текстах его нет — задаётся здесь)
const SUBS={thrash:{R6:2,R7:4,R9:4},black:{R6:4,R8:4,R37:4},djent:{R10:4,R13:4,R14:4},heavy:{R7:4,R8:4}};

// ----- рифф дня: 12 условий (индекс общий со всеми жанрами) и 8 размеров на стиль -----
const RIFF={
  thrash:{ru:['только даунстроки на всём риффе','хотя бы один галоп','палм-мьют на нижней струне и открытый аккорд в ответ','одна хроматическая нота: малая секунда над тоникой','закончить тритоном','вторая половина — та же фигура на кварту выше','стоп на целую долю перед повтором','не больше двух аккордов','один проход на 10% быстрее рабочего темпа','рифф начинается с затакта','пауза длиной в восьмую посреди серии чагов','аккорд поверх открытой нижней струны'],
          en:['downstrokes only for the whole riff','at least one gallop','a palm-muted low string answered by an open chord','one chromatic note: a minor second above the root','end on a tritone','the second half repeats the figure a fourth higher','a full-beat stop before the repeat','no more than two chords','one pass 10% faster than your working tempo','the riff starts with a pickup','an eighth-note rest in the middle of a chug run','a chord over the open low string']},
  black:{ru:['тремоло без остановки от начала до конца','одна открытая струна звучит во всех аккордах','малая секунда между двумя нотами аккорда','мелодия на одной струне','аккорд меняется не чаще раза в такт','закончить тритоном','ход полутоном вниз в конце фразы','только минорные аккорды и квинты','одна нота мелодии тянется два такта','вторая половина — та же мелодия на октаву выше','последний такт в 3/4','половина риффа восьмыми, половина тремоло'],
         en:['tremolo from start to finish without a break','one open string rings through every chord','a minor second between two notes of a chord','the melody stays on one string','the chord changes no more than once a bar','end on a tritone','a half-step descent at the end of the phrase','only minor chords and fifths','one melody note lasts two bars','the second half repeats the melody an octave higher','the last bar is in 3/4','half the riff in eighths, half in tremolo']},
  djent:{ru:['одна нота-педаль на самой низкой струне, всю работу делает ритм','длина фигуры — 3, 5 или 7 шестнадцатых','фигура сходится с тактом только через четыре такта','пауза в шестнадцатую сразу после акцента','акцент на последней шестнадцатой доли','один аккорд с малой секундой или большой септимой','только самая низкая струна и один аккорд','половина риффа в полутемпе','ни одного удара на сильную долю второго такта','стоп на целый такт, вступление ровно с сильной доли','фигура из 5 нот повторяется, двигается только акцент','один тихий такт: одна высокая нота с вибрато'],
         en:['one pedal note on the lowest string, the rhythm does all the work','the figure is 3, 5 or 7 sixteenths long','the figure lines up with the bar only after four bars','a sixteenth rest right after an accent','an accent on the last sixteenth of a beat','one chord with a minor second or a major seventh','only the lowest string and one chord','half the riff at half time','no hit on the downbeat of the second bar','a full-bar stop, then back in exactly on the downbeat','a 5-note figure repeats, only the accent moves','one quiet bar: a single high note with vibrato']},
  heavy:{ru:['галоп через весь рифф','гармония в терцию: сыграй мелодию и её терцию по очереди','ход i–bVI–bVII','одно место легато: хаммер и пулл-офф','вершина мелодии — тоника октавой выше','закончить мажорным аккордом в миноре','фраза из 4 тактов: вопрос и ответ','одна длинная нота с вибрато в конце','только квинты и октавы, без мьюта','обратный галоп хотя бы в одном такте','последний повтор на тон выше','один проход на 10% быстрее рабочего темпа'],
         en:['a gallop through the whole riff','a harmony in thirds: play the melody and its third in turn','an i–bVI–bVII progression','one legato spot: a hammer-on and a pull-off','the melody peaks on the root an octave up','end on a major chord in a minor key','a 4-bar phrase: question and answer','one long note with vibrato at the end','only fifths and octaves, no palm mute','a reverse gallop in at least one bar','the last repeat moves up a whole step','one pass 10% faster than your working tempo']}
};
const METERS={
  thrash:{ru:['4/4','4/4, полутемп в конце','2/4','4/4, панк-бит','3/4','6/8','7/8','4/4, двойной темп'],en:['4/4','4/4, half time at the end','2/4','4/4 skank beat','3/4','6/8','7/8','4/4 double time']},
  black:{ru:['4/4, бласт-бит','3/4','6/8','4/4, полутемп','12/8','4/4','5/4','9/8'],en:['4/4 blast beat','3/4','6/8','4/4 half time','12/8','4/4','5/4','9/8']},
  djent:{ru:['4/4, полиритм 3 на 4','4/4, полиритм 5 на 4','4/4, полиритм 7 на 4','7/8','4/4, полутемп','11/8','13/16','4/4, полиритм 9 на 4'],en:['4/4, 3 over 4','4/4, 5 over 4','4/4, 7 over 4','7/8','4/4 half time','11/8','13/16','4/4, 9 over 4']},
  heavy:{ru:['4/4','4/4, галоп','6/8','3/4','12/8','4/4, двойной темп','2/4','4/4, полутемп'],en:['4/4','4/4 gallop','6/8','3/4','12/8','4/4 double time','2/4','4/4 half time']}
};
const out={};
['thrash','black','djent','heavy'].forEach(style=>{out[style]={};[['guitar',0],['bass',1]].forEach(([inst,bass])=>{
  const base=LIBS.metal[inst],p=build(style,bass);
  Object.keys(p.EX).forEach(id=>{p.EX[id].sub=SUBS[style][id];});
  const COACH=Object.assign({},base.COACH);Object.keys(p.EX).forEach(id=>delete COACH[id]);
  out[style][inst]={EX:Object.assign({},base.EX,p.EX),EXEN:Object.assign({},base.EXEN,p.EXEN),COACH,GROUPS:base.GROUPS,TESTS:base.TESTS,RIFF:RIFF[style],METERS:METERS[style]};
});});
return out;
})();
