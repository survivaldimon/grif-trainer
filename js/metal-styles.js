// RiffGym — стили метала (решение автора от 2026-11-27). Обычный скрипт: файлы js/*.js делят общую область видимости и грузятся по порядку (см. index.html).
// Стиль — настройка внутри жанра «Метал» (MSTYLE в core.js, grif.mstyle, слово в адресе). План дня от стиля не зависит: id, группы, тесты цикла
// и указания тренера — метала. Стиль переписывает материал 5–7 упражнений (R, A, L, C) и рифф дня (свои условия и размеры). death — исходная библиотека.
// Аккорды строятся из словаря стиля: тип = интервалы от корня (+ открытые струны), voice() раскладывает их по струнам.
'use strict';
const MLIBS=(function(){
// ----- помощники -----
// Ритм рисунком: символ — шаг деления; '-' тянет предыдущую ноту или паузу, '.' — пауза, остальное — из словаря map.
const PT=(pat,map)=>{const o=[];for(const ch of pat.replace(/\s/g,'')){if(ch==='-'&&o.length)o[o.length-1][1]++;else o.push([ch==='.'?'.':map[ch],1]);}
  return o.map(([t,k])=>k>1?t+':'+k:t).join(' ');};
const S2=(a,b,map,div)=>J(...(div?[div]:[]),PT(a,map),'|',PT(b,map));
const NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
// струны снизу вверх и их высота в полутонах от открытой E
const STR={guitar:[['Y',-5],['E',0],['A',5],['D',10],['G',15],['B',19],['e',24]],bass:[['B',-5],['E',0],['A',5],['D',10],['G',15]]};
const PC={Y:11,E:4,A:9,D:2,G:7,B:11,e:4};
const ph=(s,f)=>'{'+NN[(PC[s]+f)%12]+'}';
const ROOTS=[0,1,3,5,2,7];
// аккорд: корень на струне rs, лад r, интервалы ivs по струнам вверх (лад в пределах ±5 от корня), drone — открытые струны сверху; cap — не больше нот
function voice(inst,rs,r,ivs,drone,cap){
  const S=STR[inst],i0=S.findIndex(x=>x[0]===rs),out=[];let j=i0;
  ivs.forEach((iv,k)=>{if(out.length>=(cap||9))return;
    if(!k){out.push(rs+r);return;}
    for(let q=j+1;q<S.length;q++){const f=r+iv-(S[q][1]-S[i0][1]);if(f>=0&&f<=22&&Math.abs(f-r)<=5){out.push(S[q][0]+f);j=q;return;}}});
  (drone||[]).forEach(s=>{const q=S.findIndex(x=>x[0]===s);if(q>j&&out.length<(cap||9)){out.push(s+'0');j=q;}});
  return out;
}
const tok=a=>a.slice().reverse().join('+');
// словарь стиля: m — заглушённый корень, x b c d t f s v — аккорд типа T на ступенях 0 1 3 5 6 7 8 10, 1–4 / 5–8 — хроматика на струне корня и следующей
function mapFor(inst,rs,r,T,cap){
  const ch=k=>tok(voice(inst,rs,r+k,T[2],inst==='guitar'?T[3]:T[3],cap));
  const S=STR[inst],nx=S[S.findIndex(x=>x[0]===rs)+1][0],M={m:rs+r+'m'};
  [['x',0],['b',1],['c',3],['d',5],['t',6],['f',7],['s',8],['v',10]].forEach(([k,o])=>{M[k]=ch(o);});
  [1,2,3,4].forEach(k=>{M[k]=rs+(r+k);M[k+4]=nx+(r+k);});
  return M;
}
const lvT=a=>a.map(t=>({t}));

// ----- словари аккордов стилей: [ru, en, интервалы, открытые струны] -----
const DICT={
  thrash:{guitar:[['пауэр-квинта','power fifth',[0,7]],['квинта с октавой','fifth with octave',[0,7,12]],['тритон','tritone',[0,6]],['кварта','fourth',[0,5]],['квинта с ♭7','fifth with flat seventh',[0,7,10]],['октава','octave',[0,12]]],
          bass:[['корень','root',[0]],['октава','octave',[0,12]],['квинта','fifth',[0,7]],['тритон','tritone',[0,6]],['кварта','fourth',[0,5]],['♭9','flat ninth',[0,13]]]},
  black:{guitar:[['минор','minor',[0,7,12,15]],['квинта и открытая струна','fifth and an open string',[0,7,12],['B']],['m add9','m add9',[0,7,14,15]],['m(♭9)','m(b9)',[0,7,13,15]],['уменьшённое','diminished',[0,6,12,15]],['квинта и две открытые струны','fifth and two open strings',[0,7,12],['B','e']]],
         bass:[['квинта','fifth',[0,7]],['октава','octave',[0,12]],['квинта и открытая струна','fifth and an open string',[0,7],['G']],['♭9','flat ninth',[0,13]],['тритон','tritone',[0,6]],['малая децима','minor tenth',[0,15]]]},
  djent:{guitar:[['квинта','fifth',[0,7]],['add9','add9',[0,7,14]],['maj7','maj7',[0,7,11]],['♭9','b9',[0,7,13]],['m7','m7',[0,7,10]],['m7 add11','m7 add11',[0,7,10,17]]],
         bass:[['корень','root',[0]],['квинта','fifth',[0,7]],['октава','octave',[0,12]],['нона','ninth',[0,14]],['♭9','flat ninth',[0,13]],['малая септима','minor seventh',[0,10]]]},
  heavy:{guitar:[['квинта','fifth',[0,7]],['квинта с октавой','fifth with octave',[0,7,12]],['мажор','major',[0,7,12,16]],['минор','minor',[0,7,12,15]],['sus4','sus4',[0,7,12,17]],['доминантсептаккорд','dominant seventh',[0,7,10,16]]],
         bass:[['корень','root',[0]],['октава','octave',[0,12]],['квинта','fifth',[0,7]],['квинта с октавой','fifth with octave',[0,7,12]],['децима','tenth',[0,16]],['малая децима','minor tenth',[0,15]]]}
};

// ----- рисунки риффов (map из словаря) -----
const PAT={
  thrR6:{sub:2,lv:[['mmmmmmc-','mmmmmmd-'],['mmmmccmm','mmmmdtdm'],['mmc.md.m','mmbmt-d.'],['/3','mmmcmmmmmdmm','mmbmmcmmtd--'],['/3','mmmcmmmmmdmm','mmbmmcmmtd--','/3','mmfmmtmmdmmc','b--mmmmmmx--']]},
  thrR7:{sub:4,lv:[['m-mmm-mmm-mmc---','m-mmm-mmm-mmd---'],['m-mmm-mmc-ccd-dd','m-mmm-mmb-bbt-tt'],['mmm-m-mmmmm-c-.-','m-mmmmm-d-ddt-d-'],['/3','m-mm-mm-mc--','m-mm-md-dt-t'],['/3','m-mm-mm-mc--','m-mm-md-dt-t','/4','m-mmmmm-b-bbc-cc','m-mmm-mmf-fft-d-']]},
  thrR9:{sub:4,lv:[['mmmmmmmmmmmmc---','mmmmmmmmmmmmd---'],['mmmmmmmmc-c-mmmm','mmmmb---mmmmt---'],['mm.mc-mm.mmmd--.','mmmmmmb-mmt-m.d-'],['/6','mmmmmmmmmmmmc-----mmmmmm','mmmmmmd-----mmmmmmt--d--'],['/6','mmmmmmmmmmmmc-----mmmmmm','mmmmmmd-----mmmmmmt--d--','/4','mmmmb-mmmmmmc---','mmmmmmmmf-t-d---']]},
  thrR14:{sub:4,lv:[['x---m-m-x---m-m-','x---m-m-c-------'],['m-mmx--mm-mmc--m','m-mmb--mm-mmt---'],['mm.mx-.mmm.md-.-','mmx-mmb-.mmmt-d-'],['/3','mmxmmbmmcmmd','mmxmmtmmd--.'],['/3','mmxmmbmmcmmd','mmxmmtmmd--.','/4','mmmmx-mmmmb-mmc-','mmt-mmd-mmc-x---']]},
  thrL27:{sub:4,lab:['хроматика 1-2-3-4','chromatic 1-2-3-4'],lv:[['m-1-m-2-m-3-m-4-','m-4-m-3-m-2-m-1-'],['mm1mm2mm3mm4m-4-','mm4mm3mm2mm1m---'],['m12m23m34m5678--','m87m76m65m4321--'],['/6','mm1mm2mm3mm4mm5mm6mm7mm8','mm8mm7mm6mm5mm4mm3mm2mm1'],['/6','mm1mm2mm3mm4mm5mm6mm7mm8','mm8mm7mm6mm5mm4mm3mm2mm1','/4','m1234321m5678765','m1m2m3m4m5m6m7m8']]},
  combo:{sub:4,lv:[['xxxxxxxxmmmmmmmm','xxxxxxxxmmmmc---'],['xxxxmmmmxxxxm-mm','bbbbmmmmccccd---'],['xxxxm-mmxxxxm.m.','ccccm-mmttttd-.-'],['/6','xxxxxxmmmmmmxxxxxxm--m--','bbbbbbmmmmmmccccccd-----'],['/6','xxxxxxmmmmmmxxxxxxm--m--','bbbbbbmmmmmmccccccd-----','/4','xxxxmmxxxxmmc-mm','ttttmmddddmmx---']]},
  heaR7:{sub:4,lv:[['m-mmm-mmm-mmm-mm','s-sss-ssv-vvv-vv'],['m-mmm-mms-sss-ss','v-vvv-vvm-mmm---'],['m-mmm-mms-ssv-vv','m-mmd-ddv-vvm---'],['/3','m-mm-ms-sv-v','m-mm-md-dv--'],['/3','m-mm-ms-sv-v','m-mm-md-dv--','/4','mm-mmm-ms-ssv-vv','d-ddv-vvm-mmm-.-']]},
  djR10:{sub:4,lv:[['x-------........','x---x---........'],['x--.x--.x---....','m.m.m.m.c---....'],['x..m..x..m..b...','mm.mm.x...t.c...'],['/3','x--m--x--...','mmmx--...b--'],['/3','x--m--x--...','mmmx--...b--','/6','x-----m.m.m.x-----......','mmmmmmt-----......c-----']]},
  djR14:{sub:4,lv:[['x---m---x---m---','x---m---c-------'],['x--m--x---m-m---','x--m--b---m-c---'],['x--m.-x-.mm-b---','m.m.x--m--t-.-c-'],['/6','x-----m--m--x--m--b-----','m--m--x-----m--m--c--t--'],['/6','x-----m--m--x--m--b-----','m--m--x-----m--m--c--t--','/4','x.mmx.mm.xm.b-m.','mmx-.mmt-.m-c---']]},
  // смена аккордов: x c d b — четыре разных типа словаря (см. mixMap)
  chg:{sub:2,lv:[['x---x---','c---d---'],['x-x-c-c-','d-d-b-b-'],['x--x--c-','d--d--b-'],['/3','x--x--c--c--','d--d--b-----'],['/3','x--x--c--c--','d--d--b-----','/4','x-x-c-c-d-d-b-b-','x-c-d-b-x-c-d-b-']]},
  // бас, блэк R6: ровные восьмые на педали, хроматика сверху
  bR6:{sub:2,lab:['педаль и хроматика','pedal and chromatics'],lvMap:(inst,r)=>mapFor(inst,'E',r,['','',[0]],null,1),lv:[['mmmmmmmm','mmmmbbbb'],['mmbmmcmm','mmdmmcmb'],['mmmbmmmc','mtmdmcmb'],['/3','mmmbmmmcmmmd','mmmtmmmdmmcb'],['/3','mmmbmmmcmmmd','mmmtmmmdmmcb','/3','mbmcmdmfmdmc','mmmmmmbbbccc']]},
  // бас, хэви R8: тремоло одной нотой по ходу i–bVI–bVII–V под гитарными гармониями
  bR8:{sub:4,lab:['ход i–bVI–bVII–V','i–bVI–bVII–V'],lvMap:(inst,r)=>mapFor(inst,'E',r,['','',[0]],null,1),lv:[['xxxxxxxxxxxxxxxx','ssssssssvvvvvvvv'],['xxxxxxxxssssssss','vvvvvvvvffffffff'],['xxxxssssvvvvxxxx','ssssvvvvffffffff'],['/6','xxxxxxxxxxxxssssssssssss','vvvvvvvvvvvvffffffffffff'],['/6','xxxxxxxxxxxxssssssssssss','vvvvvvvvvvvvffffffffffff','/4','xxxxssssvvvvffff','xxxxvvvvssssffff']]}
};
// уровень из рисунка: [div?, a, b, div?, a, b] → системы
const fromPat=(lv,M)=>{const out=[];let k=0;while(k<lv.length){const div=lv[k][0]==='/'?lv[k++]:null;out.push(S2(lv[k],lv[k+1],M,div));k+=2;}return out;};

// ----- арпеджио: тоны аккорда вверх-вниз, каждая нота рисунком fig ('x' — нота) -----
function arpBar(tones,steps,fig){const seq=tones.length>1?tones.concat(tones.slice(1,-1).reverse()):tones,n=steps/fig.length,o=[];for(let i=0;i<n;i++)o.push(PT(fig,{x:seq[i%seq.length]}));return o.join(' ');}
const ARP={
  thr:{sub:2,lv:[[null,8,'x-',[0,5]],[null,8,'x',[0,3]],[null,8,'xx',[0,6]],['/3',12,'x',[0,5]],['/3',12,'x',[0,5],'/3',12,'xx',[1,7]]]},
  blk:{sub:4,lv:[[null,16,'xxxxxxxx',[0,1]],[null,16,'xxxx',[0,3]],[null,16,'xx',[0,1]],['/6',24,'xxxxxx',[0,5]],['/6',24,'xxxxxx',[0,5],'/6',24,'xxx',[1,6]]]},
  hea:{sub:4,lv:[[null,16,'x-xxx-xx',[0,8]],[null,16,'x-xx',[0,10]],[null,16,'xxx-',[0,5]],['/3',12,'x-x',[0,8]],['/3',12,'x-x',[0,8],'/4',16,'x-xxxxx-',[10,7]]]}
};
function arpLv(P,tonesAt){return P.lv.map(L=>{const out=[];for(let k=0;k<L.length;k+=4){const [div,steps,fig,[a,b]]=L.slice(k,k+4);
  out.push(J(...(div?[div]:[]),arpBar(tonesAt(a),steps,fig),'|',arpBar(tonesAt(b),steps,fig)));}return out;});}

// ----- легато: гамма по 3 ноты на струну, первая нота струны — медиатором/щипком, дальше h и p -----
function legLv(inst,r,scale){
  const S=STR[inst].filter(x=>x[1]>=0).slice(0,4);
  const pit=k=>r+scale[k%7]+12*Math.floor(k/7);
  const grp=(j,k0)=>[0,1,2].map(i=>pit(k0+3*j+i)-S[j][1]);
  const up=(j,k0,f)=>{const s=S[j][0],g=grp(j,k0);return f.map((q,i)=>s+(i?q[0]:'')+g[q[1]]).join(' ');};
  // q: [техника, индекс ноты в группе]
  const U=[['',0],['h',1],['h',2]],D=[['',2],['p',1],['p',0]],U4=[['',0],['h',1],['h',2],['p',1]],D4=[['',2],['p',1],['p',0],['h',1]],
        U6=[['',0],['h',1],['h',2],['p',1],['p',0],['h',1]],D6=[['',2],['p',1],['p',0],['h',1],['h',2],['p',1]];
  const sys=(k0,div,Fu,Fd)=>J(...(div?[div]:[]),[0,1,2,3].map(j=>up(j,k0,Fu)).join(' '),'|',[3,2,1,0].map(j=>up(j,k0,Fd)).join(' '));
  return [
    [J(up(0,0,U),up(1,0,U),up(1,0,D),up(0,0,D),'|',up(1,0,U),up(2,0,U),up(2,0,D),up(1,0,D))],
    [sys(0,null,U,D)],
    [sys(0,'/4',U4,D4)],
    [sys(0,'/6',U6,D6)],
    [sys(0,'/6',U6,D6),sys(2,'/6',U6,D6)]];
}
const DORIAN=[0,2,3,5,7,9,10],HARM=[0,2,3,5,7,8,11],MIN=[0,2,3,5,7,8,10,12,14,15,17];

// ----- тремоло аккордами (блэк) и тремоло-мелодия -----
const tremLv=ch=>[
  [J(R(ch(0),16),'|',R(ch(1),16))],
  [J(R(ch(0),8),R(ch(1),8),'|',R(ch(3),8),R(ch(1),8))],
  [J(R(ch(0),8),R(ch(1),8),'|',R(ch(5),8),R(ch(3),4),R(ch(1),4))],
  [J('/6',R(ch(0),12),R(ch(1),12),'|',R(ch(3),12),R(ch(1),6),R(ch(0),6))],
  [J('/6',R(ch(0),12),R(ch(1),12),'|',R(ch(3),12),R(ch(1),6),R(ch(0),6)),J('/6',R(ch(0),12),R(ch(6),12),'|',R(ch(5),12),R(ch(1),6),R(ch(0),6))]];
const mel=(s,r,seq,n)=>seq.map(([st,b])=>R(s+(r+st),n*b)).join(' ');
const melLv=(s,r)=>[
  [J(mel(s,r,[[0,2],[3,2]],4),'|',mel(s,r,[[5,2],[3,2]],4))],
  [J(mel(s,r,[[0,1],[2,1],[3,1],[5,1]],4),'|',mel(s,r,[[7,1],[5,1],[3,1],[2,1]],4))],
  [J(mel(s,r,[[0,1],[3,1],[7,1],[12,1]],4),'|',mel(s,r,[[10,1],[8,1],[7,2]],4))],
  [J('/6',mel(s,r,[[0,1],[2,1],[3,1],[7,1]],6),'|',mel(s,r,[[8,1],[7,1],[3,1],[2,1]],6))],
  [J('/6',mel(s,r,[[0,1],[2,1],[3,1],[7,1]],6),'|',mel(s,r,[[8,1],[7,1],[3,1],[2,1]],6)),
   J('/4',mel(s,r,[[0,.5],[2,.5],[3,.5],[5,.5],[7,.5],[8,.5],[10,.5],[12,.5]],4),'|',mel(s,r,[[12,.5],[10,.5],[8,.5],[7,.5],[5,.5],[3,.5],[2,.5],[0,.5]],4))]];
// гитара, хэви R8: гармония в терцию двойными нотами (нижняя — минорная мелодия, верхняя — диатоническая терция)
const thirdsLv=(lo,up,iv,r)=>{const pr=i=>up+(r+MIN[i+2]-iv)+'+'+lo+(r+MIN[i]),H=(seq,n)=>seq.map(([i,b])=>R(pr(i),n*b)).join(' ');return [
  [J(H([[0,2],[2,2]],4),'|',H([[4,2],[3,2]],4))],
  [J(H([[0,1],[1,1],[2,1],[3,1]],4),'|',H([[4,1],[3,1],[2,1],[1,1]],4))],
  [J(H([[0,1],[2,1],[4,2]],4),'|',H([[5,1],[4,1],[3,1],[1,1]],4))],
  [J('/6',H([[0,1],[1,1],[2,1],[4,1]],6),'|',H([[5,1],[4,1],[2,1],[0,1]],6))],
  [J('/6',H([[0,1],[1,1],[2,1],[4,1]],6),'|',H([[5,1],[4,1],[2,1],[0,1]],6)),J('/4',H([[0,.5],[1,.5],[2,.5],[3,.5],[4,.5],[5,.5],[4,.5],[3,.5]],4),'|',H([[2,.5],[3,.5],[4,.5],[5,.5],[4,.5],[2,.5],[1,.5],[0,.5]],4))]];};

// ----- тексты: [RU, EN], у каждого name goal how tip lvl -----
const tx=(ru,en)=>[{name:ru[0],goal:ru[1],how:ru[2],tip:ru[3],lvl:ru[4]},{name:en[0],goal:en[1],how:en[2],tip:en[3],lvl:en[4]}];
const LV_RIFF=[['Простой рисунок','Смена аккордов внутри серии','Паузы и синкопы','Триоли или секстоли','Длинный рифф, два деления'],['A simple figure','Chord changes inside the run','Rests and syncopation','Triplets or sextuplets','A long riff, two subdivisions']];
const LV_COMBO=[['Две техники по полтакта','Смена каждую долю','Паузы на стыке','Секстоли','Секстоли и 16-е, длинная связка'],['Two techniques, half a bar each','A change every beat','Rests at the joint','Sextuplets','Sextuplets and sixteenths, a long combo']];
const LV_CHG=[['Смена раз в две доли','Смена каждую долю','Смена мимо доли','Триоли','Триоли и 16-е'],['A change every two beats','A change every beat','Changes off the beat','Triplets','Triplets and sixteenths']];
const LV_LEG=[['Две струны','Четыре струны вверх и вниз','Возврат на каждой струне','Секстоли, двойной возврат','Секстоли, две позиции'],['Two strings','Four strings up and down','A turn on every string','Sextuplets, a double turn','Sextuplets, two positions']];
const LV_ARP=a=>a;
const T={
thrash:{
  R6:tx(['Трэш-даунпикинг','Даунстроки на скорости трэша без зажима.','Только даунстроки. Чаги заглушены, аккорды открыто. Восьмые, на четвёртом и пятом уровнях — триоли. Найди темп, который держишь 60 секунд подряд, и применяй к нему протокол недели.','Движение от запястья, а не от локтя. На аккорде ладонь снимается с подставки.',['Чаги и аккорд в конце такта','Аккорды внутри серии чагов','Паузы и синкопы','Даунпикинг триолями','Триоли, длинный рифф']],
         ['Thrash downpicking','Downstrokes at thrash speed without tension.','Downstrokes only. Chugs muted, chords open. Eighths, triplets on levels 4 and 5. Find the tempo you can hold for 60 seconds straight and apply the week protocol to it.','Move from the wrist, not the elbow. On a chord the palm lifts off the bridge.',['Chugs and a chord at the end of the bar','Chords inside the chug run','Rests and syncopation','Downpicked triplets','Triplets, a long riff']]),
  R7:tx(['Трэш-галопы','Галоп на корне и аккордах без сбоя сетки.','Деление 16-е. Галоп — восьмая и две шестнадцатые, обратный галоп — наоборот. Выбери аппликатуру (альтернейт или вниз-вниз-вверх) и держи её весь подход.','Длинная нота галопа короче, чем кажется: ладонь глушит её перед следующей парой.',['Галоп и аккорд в конце','Галоп по аккордам','Обратный галоп и паузы','Галоп триолями','Триоли и 16-е, длинный рифф']],
         ['Thrash gallops','A gallop on the root and on chords without breaking the grid.','Sixteenth subdivision. A gallop is an eighth and two sixteenths, a reverse gallop the other way round. Choose one picking pattern (alternate or down-down-up) and keep it for the whole set.','The long note of the gallop is shorter than it seems: the palm mutes it before the next pair.',['Gallop and a chord at the end','Gallop across chords','Reverse gallop and rests','Triplet gallop','Triplets and sixteenths, a long riff']]),
  R9:tx(['Трэш-чаги и открытые аккорды','Мгновенное переключение мьюта на открытый аккорд.','Шестнадцатые, на четвёртом и пятом уровнях — секстоли. Чаги под палм-мьютом, аккорд открыто и звучит всю свою длину.','Ладонь поднимается ровно на аккорде и опускается ровно на следующем чаге.',['Серия чагов и аккорд','Аккорды внутри серии','Паузы и синкопы','Секстоли','Секстоли и 16-е, длинный рифф']],
         ['Thrash chugs and open chords','An instant switch from palm mute to an open chord.','Sixteenths, sextuplets on levels 4 and 5. Chugs palm-muted, a chord open and ringing for its full length.','The palm lifts exactly on the chord and lands exactly on the next chug.',['A chug run and a chord','Chords inside the run','Rests and syncopation','Sextuplets','Sextuplets and sixteenths, a long riff']]),
  R14:tx(['Трэш-синкопы','Акценты аккордом между долями на скорости.','Шестнадцатые, на четвёртом и пятом уровнях — триоли. Чаги заглушены, аккорды-акценты открыто и часто мимо доли.','Нога держит четверти. Акцент мимо доли — тот же удар, просто раньше или позже.',LV_RIFF[0]],
          ['Thrash syncopation','Chord accents between the beats at speed.','Sixteenths, triplets on levels 4 and 5. Chugs muted, accent chords open and often off the beat.','Your foot keeps quarter notes. An off-beat accent is the same hit, just earlier or later.',LV_RIFF[1]]),
  L27:tx(['Хроматические риффы','Каждый палец на своём ладу в риффе на корне.','Заглушённый корень — педаль, между ним хроматика пальцами 1-2-3-4 на струне корня и соседней. Шестнадцатые, на четвёртом и пятом уровнях — секстоли.','Палец остаётся на ладу, пока играет педаль. Двигается только тот, чья нота следующая.',['По пальцу через педаль','Каждый палец дважды','Пары пальцев и соседняя струна','Секстоли по двум струнам','Секстоли и хроматика без педали']],
          ['Chromatic riffs','Each finger on its own fret in a riff over the root.','The muted root is a pedal, with chromatic notes for fingers 1-2-3-4 on the root string and the next one in between. Sixteenths, sextuplets on levels 4 and 5.','A finger stays on its fret while the pedal plays. Only the finger whose note is next moves.',['One finger at a time over the pedal','Each finger twice','Finger pairs and the next string','Sextuplets over two strings','Sextuplets and chromatics without the pedal']]),
  A22:tx(['Арпеджио даунстроками','Ноты аккорда по одной, только вниз.','Каждая нота аккорда отдельно, только даунстроки. Восьмые, на четвёртом и пятом уровнях — триоли.','Медиатор возвращается над струнами, не задевая их. Звучит только та нота, что играется.',['Четверти','Восьмые','Каждая нота дважды','Триоли','Триоли, ноты дважды']],
          ['Downpicked arpeggios','Chord tones one at a time, downstrokes only.','Each chord tone on its own, downstrokes only. Eighths, triplets on levels 4 and 5.','The pick returns above the strings without touching them. Only the note being played rings.',['Quarter notes','Eighths','Each note twice','Triplets','Triplets, notes twice']]),
  C34:tx(['Тремоло → чаги → аккорд','Смена техники правой руки без сбоя сетки.','Тремоло аккордом открыто, чаги под палм-мьютом. Ладонь ложится и снимается ровно на смене.','Тремоло и чаги — одно движение кисти, меняется только ладонь.',LV_COMBO[0]],
          ['Tremolo → chugs → chord','Switch picking-hand techniques without breaking the grid.','Chord tremolo open, chugs palm-muted. The palm lands and lifts exactly on the change.','Tremolo and chugs are one wrist motion; only the palm changes.',LV_COMBO[1]])},
black:{
  R8:tx(['Блэк-тремоло аккордами','Ровное тремоло по аккордам с открытыми струнами.','Альтернейт шестнадцатыми, на четвёртом и пятом уровнях — секстоли. Аккорд меняется точно на долю, открытые струны звучат поверх всех аккордов и дают диссонанс.','Медиатор задевает все струны аккорда одинаково. Кисть свободна, громкость делает перегруз.',['Смена раз в такт','Смена раз в полтакта','Ход по ступеням','Секстоли','Секстоли, длинный ход']],
       ['Black metal chord tremolo','Even tremolo over chords with open strings.','Alternate sixteenths, sextuplets on levels 4 and 5. The chord changes exactly on the beat; open strings ring over every chord and add a dissonance.','The pick catches every string of the chord equally. Loose wrist, the gain makes the volume.',['A change every bar','A change every half bar','Moving through the steps','Sextuplets','Sextuplets, a long progression']]),
  R37:tx(['Блэк-тремоло-мелодия','Минорная мелодия поверх непрерывного тремоло.','Альтернейт шестнадцатыми без остановки, вся мелодия на одной струне. Нота меняется точно на долю, на пятом уровне — на каждую половину доли.','Левая рука переходит на новый лад, пока медиатор продолжает: тремоло не замирает на смене.',['Две ноты на такт','Нота на долю','Скачок на октаву','Секстоли','Секстоли и гамма на половину доли']],
        ['Black metal tremolo melody','A minor melody over continuous tremolo.','Alternate sixteenths without stopping, the whole melody on one string. A note changes exactly on the beat, on level 5 every half beat.','The fretting hand moves to the new fret while the pick keeps going.',['Two notes per bar','A note per beat','An octave leap','Sextuplets','Sextuplets and a scale in half beats']]),
  bR6:tx(['Блэк: восьмые на выносливость','Ровные восьмые на педали под блэк-риффом.','Восьмые без остановки, на четвёртом и пятом уровнях — триоли. Корень — педаль, сверху полутон, малая терция, кварта и тритон. Найди темп, который держишь минуту, и применяй к нему протокол недели.','Пальцы или медиатор чередуются строго. Громкость одна и та же на педали и на нотах сверху.',['Педаль и полутон','Ноты сверху через педаль','Тритон и ход вниз','Триоли','Триоли, длинная фраза']],
       ['Black metal eighth-note endurance','Even eighths on a pedal under a black metal riff.','Eighths without stopping, triplets on levels 4 and 5. The root is a pedal, with a half step, a minor third, a fourth and a tritone above it. Find the tempo you can hold for a minute and apply the week protocol to it.','Strict alternation of fingers or pick. Same volume on the pedal and on the notes above.',['Pedal and a half step','Upper notes through the pedal','A tritone and a descent','Triplets','Triplets, a long phrase']]),
  bR8:tx(['Блэк: тремоло-мелодия','Минорная мелодия одной нотой поверх тремоло.','Тремоло шестнадцатыми без остановки, мелодия на одной струне в натуральном миноре. Нота меняется точно на долю.','Левая рука двигается, правая не замирает. Тремоло ровное и тихое, мелодия — сменой нот.',['Две ноты на такт','Нота на долю','Скачок на октаву','Секстоли','Секстоли и гамма на половину доли']],
       ['Black metal tremolo melody','A minor single-note melody over tremolo.','Sixteenth tremolo without stopping, the melody on one string in natural minor. A note changes exactly on the beat.','The fretting hand moves, the plucking hand never freezes. An even, quiet tremolo; the melody is in the note changes.',['Two notes per bar','A note per beat','An octave leap','Sextuplets','Sextuplets and a scale in half beats']]),
  A22:tx(['Арпеджио тремоло','Ноты аккорда по одной, каждая — тремоло.','Каждая нота аккорда тремоло шестнадцатыми (на четвёртом и пятом уровнях — секстолями), вверх и вниз по аккорду. Открытые струны аккорда тоже входят в арпеджио.','Медиатор переходит на новую струну без паузы, тремоло не прерывается.',['Нота на две доли','Нота на долю','Нота на полдоли','Секстоли','Секстоли, нота на полдоли']],
        ['Tremolo arpeggios','Chord tones one at a time, each in tremolo.','Each chord tone in sixteenth tremolo (sextuplets on levels 4 and 5), up and down the chord. The open strings of the chord are part of the arpeggio too.','The pick moves to the next string without a gap, the tremolo never stops.',['A note every two beats','A note per beat','A note per half beat','Sextuplets','Sextuplets, a note per half beat']]),
  L30:tx(['Блэк-аккорды','Мгновенная перестановка блэк-аккордов с открытыми струнами.','Четыре разных аккорда словаря подряд: минор, add9, m(♭9), уменьшённый, с открытыми струнами. Меняй форму точно на смене, без паузы.','Открытые струны звучат дальше, пока пальцы меняют форму: это и есть звук жанра.',LV_CHG[0]],
        ['Black metal chords','Instant changes between black metal chords with open strings.','Four different chords from the vocabulary in a row: minor, add9, m(b9), diminished, with open strings. Change shape exactly on the change, with no gap.','The open strings keep ringing while the fingers change shape: that is the sound of the genre.',LV_CHG[1]]),
  C34:tx(['Тремоло → чаги → тремоло','Смена техники правой руки без сбоя сетки.','Тремоло аккордом открыто, чаги под палм-мьютом. Ладонь ложится и снимается ровно на смене.','Тремоло не замедляется перед сменой: скорость кисти та же.',LV_COMBO[0]],
        ['Tremolo → chugs → tremolo','Switch picking-hand techniques without breaking the grid.','Chord tremolo open, chugs palm-muted. The palm lands and lifts exactly on the change.','The tremolo does not slow down before the change: same wrist speed.',LV_COMBO[1]])},
djent:{
  R10:tx(['Брейкдаун: стоп-старт','Резкие обрывы и точные вступления на низкой струне.','Шестнадцатые, на четвёртом и пятом уровнях — триоли и секстоли. Точка — пауза: обе руки глушат струны. Лучше всего звучит на 7–8 струнах или в drop; на 7 и 8 струнах всё играется на самой низкой.','Пауза — тоже нота. Считай её вслух, вступление ровно на счёт.',['Удар и долгая пауза','Короткие удары и стоп','Удары врозь с сеткой','Триоли','Триоли и секстоли']],
        ['Breakdown stop-start','Sharp cut-offs and precise entries on the low string.','Sixteenths, with triplets and sextuplets on levels 4 and 5. A dot is a rest: both hands mute the strings. It sounds best on 7 or 8 strings or in drop tuning; on 7 and 8 strings everything is played on the lowest string.','A rest is a note too. Count it out loud and come back in exactly on the count.',['A hit and a long rest','Short hits and a stop','Hits off the grid','Triplets','Triplets and sextuplets']]),
  R13:tx(['Джент-полиритмия','Держать фигуру поверх 4/4, пока она не сойдётся с тактом.','Шестнадцатые в 4/4, метроном с акцентом на первую долю. Фигура из 3, 5, 7, 9 или 11 шестнадцатых идёт по кругу и сходится с тактом только в конце таба. Лучше всего звучит на 7–8 струнах или в drop.','Считай такты, а не фигуру. Акцент фигуры каждый раз падает в новое место.',['Фигура из 3','Фигура из 5','Фигура из 7','Фигура из 9','Фигура из 11 с тритоном']],
        ['Djent polyrhythm','Hold a figure over 4/4 until it lines up with the bar.','Sixteenths in 4/4, metronome accent on beat one. A figure of 3, 5, 7, 9 or 11 sixteenths cycles and lines up with the bar only at the end of the tab. It sounds best on 7 or 8 strings or in drop tuning.','Count the bars, not the figure. The figure accent lands somewhere new every time.',['A figure of 3','A figure of 5','A figure of 7','A figure of 9','A figure of 11 with a tritone']]),
  R14:tx(['Джент-синкопы','Удары между долями на тяжёлой низкой струне.','Шестнадцатые, на четвёртом и пятом уровнях — секстоли. Акценты — аккорды словаря, между ними чаги под палм-мьютом. Лучше всего звучит на 7–8 струнах или в drop.','Нога отбивает четверти всё время. Удар между долями ложится на взмах вверх.',['Удары на долю','Удар на «и»','Шестнадцатые мимо доли','Секстоли','Секстоли и 16-е']],
        ['Djent syncopation','Hits between the beats on the heavy low string.','Sixteenths, sextuplets on levels 4 and 5. Accents are chords from the vocabulary, palm-muted chugs in between. It sounds best on 7 or 8 strings or in drop tuning.','Your foot taps quarter notes the whole time. A hit between beats falls on the upswing.',['Hits on the beat','A hit on the and','Sixteenths off the beat','Sextuplets','Sextuplets and sixteenths']]),
  L26:tx(['Джент-легато','Широкое легато по дорийскому ладу без зажима.','Три ноты на струну, первая звучит от правой руки, остальные — хаммер (h) и пулл-офф (p). Ход по четырём струнам вверх и вниз, на старших уровнях — возвраты внутри струны.','Растяжку держит не сила, а положение: большой палец за грифом ниже, локоть ближе к корпусу.',LV_LEG[0]],
        ['Djent legato','Wide legato in Dorian without tension.','Three notes per string: the first is played by the picking hand, the rest are hammer-ons (h) and pull-offs (p). Up and down four strings, with turns inside a string on higher levels.','The stretch comes from position, not force: thumb lower behind the neck, elbow closer to the body.',LV_LEG[1]]),
  L30:tx(['Расширенные аккорды','Мгновенная смена add9, maj7, m7 и других форм.','Четыре разных аккорда словаря подряд. Меняй форму точно на смене, пальцы ставятся на новую форму вместе.','Звенящие ноты add9 и maj7 должны звучать: пальцы на кончиках, ничего не касается соседних струн.',LV_CHG[0]],
        ['Extended chords','Instant changes between add9, maj7, m7 and other shapes.','Four different chords from the vocabulary in a row. Change shape exactly on the change, fingers land together.','The ringing notes of add9 and maj7 must sound: fingertips only, nothing touches the next strings.',LV_CHG[1]]),
  C34:tx(['Чаги → аккорд → тишина','Из чагов в звенящий аккорд и обратно без сбоя сетки.','Аккорд тремоло открыто, чаги под палм-мьютом. Ладонь ложится и снимается ровно на смене.','После аккорда — мгновенная тишина: обе руки глушат вместе.',LV_COMBO[0]],
        ['Chugs → chord → silence','From chugs into a ringing chord and back without breaking the grid.','Chord tremolo open, chugs palm-muted. The palm lands and lifts exactly on the change.','After the chord, instant silence: both hands mute together.',LV_COMBO[1]])},
heavy:{
  R7:tx(['Хэви-галоп','Галоп через весь рифф по ходу i–bVI–bVII.','Деление 16-е. Галоп — восьмая и две шестнадцатые. Аккорды открыто, корень под лёгким палм-мьютом. Держи одну аппликатуру весь подход.','Галоп в хэви поёт: аккорд звучит до следующей пары, мьют не душит его.',['Корень и аккорды по такту','Смена в середине такта','Ход по долям','Галоп триолями','Триоли и обратный галоп']],
       ['Heavy gallop','A gallop through the whole riff over i–bVI–bVII.','Sixteenth subdivision. A gallop is an eighth and two sixteenths. Chords open, the root lightly palm-muted. Keep one picking pattern for the whole set.','In heavy metal the gallop sings: the chord rings until the next pair, the mute does not choke it.',['Root and chords a bar each','A change mid-bar','Changes on the beat','Triplet gallop','Triplets and a reverse gallop']]),
  R8:tx(['Гармонии в терцию','Две гитарные партии в терцию одной рукой.','Двойные ноты на соседних струнах: нижняя — мелодия в миноре, верхняя — её диатоническая терция. Тремоло шестнадцатыми, на четвёртом и пятом уровнях — секстоли.','Пальцы ставятся на пару одновременно. Медиатор задевает обе струны одинаково.',['Две пары на такт','Пара на долю','Скачок через ступень','Секстоли','Секстоли и смена на половину доли']],
       ['Harmonies in thirds','Two guitar parts in thirds with one hand.','Double stops on adjacent strings: the lower note is a minor melody, the upper one its diatonic third. Tremolo in sixteenths, sextuplets on levels 4 and 5.','Fingers land on the pair together. The pick catches both strings equally.',['Two pairs per bar','A pair per beat','A leap of a step','Sextuplets','Sextuplets and changes every half beat']]),
  bR8:tx(['Тремоло под гармонии','Опора гитарных терций: ровное тремоло по ходу i–bVI–bVII–V.','Тремоло одной нотой шестнадцатыми, на четвёртом и пятом уровнях — секстоли. Нота меняется точно на долю вместе с гармонией гитар.','Бас держит гармонию снизу: смена ноты чистая, без призвука соседней струны.',['Две ноты на такт','Смена раз в полтакта','Смена каждую долю','Секстоли','Секстоли и 16-е']],
       ['Tremolo under the harmonies','The foundation for guitar thirds: even tremolo over i–bVI–bVII–V.','Single-note tremolo in sixteenths, sextuplets on levels 4 and 5. The note changes exactly on the beat together with the guitar harmony.','The bass holds the harmony from below: clean changes with no ringing from the next string.',['Two notes per bar','A change every half bar','A change every beat','Sextuplets','Sextuplets and sixteenths']]),
  A22:tx(['Галоп-арпеджио','Ноты аккорда галопом: пауэр-метал в правой руке.','Каждая нота аккорда — галоп (восьмая и две шестнадцатые), вверх и вниз по аккорду; на третьем уровне — обратный галоп, на четвёртом и пятом — триоли.','Галоп не спешит на смене струны: длинная нота той же длины на каждой ноте.',['Галоп на две доли','Галоп на долю','Обратный галоп','Галоп триолями','Триоли и 16-е']],
        ['Gallop arpeggios','Chord tones in a gallop: power metal in the picking hand.','Each chord tone is a gallop (an eighth and two sixteenths), up and down the chord; a reverse gallop on level 3, triplets on levels 4 and 5.','The gallop does not rush on a string change: the long note stays the same length on every note.',['A gallop over two beats','A gallop per beat','Reverse gallop','Triplet gallop','Triplets and sixteenths']]),
  L25:tx(['Неоклассическое легато','Легато в гармоническом миноре.','Три ноты на струну в гармоническом миноре: первая звучит от правой руки, остальные — хаммер (h) и пулл-офф (p). На старших уровнях — возвраты внутри струны, как в неоклассике.','Увеличенная секунда гармонического минора — растяжка на три лада: держи руку свободной.',LV_LEG[0]],
        ['Neoclassical legato','Legato in harmonic minor.','Three notes per string in harmonic minor: the first is played by the picking hand, the rest are hammer-ons (h) and pull-offs (p). Turns inside a string on higher levels, neoclassical style.','The augmented second of harmonic minor is a three-fret stretch: keep the hand loose.',LV_LEG[1]]),
  C34:tx(['Галоп → аккорды → галоп','Из галопа в открытые аккорды и обратно без сбоя.','Тремоло аккордом открыто, галоп и чаги под лёгким палм-мьютом. Ладонь ложится и снимается ровно на смене.','Аккорд в хэви звучит полностью: не глуши его раньше смены.',LV_COMBO[0]],
        ['Gallop → chords → gallop','From a gallop into open chords and back without a break.','Chord tremolo open, gallop and chugs lightly palm-muted. The palm lands and lifts exactly on the change.','A heavy metal chord rings in full: do not mute it before the change.',LV_COMBO[1]])}
};

// ----- сборка: [id, текст, строитель вариантов (inst) → [{l:[ru,en], lv}]] -----
const rootLab=(rs,r,D)=>[ph(rs,r)+' · '+D[0],ph(rs,r)+' · '+D[1]];
// рифф по словарю: вариант i — тональность ROOTS[i] и тип аккорда D[i]; ext — версии t7/t5 на самой низкой струне (джент)
const riffV=(style,P,ext,rs)=>inst=>{const D=DICT[style][inst],cap=inst==='bass'?2:9,rs0=rs||'E';return ROOTS.map((r,i)=>{
  const Mp=P.lvMap?P.lvMap(inst,r,i):mapFor(inst,rs0,r,D[i],cap),lv=lvT(P.lv.map(l=>fromPat(l,Mp)));
  if(ext){const k=inst==='bass'?'t5':'t7',lo=inst==='bass'?'B':'Y',M2=mapFor(inst,lo,r+5,D[i],cap);P.lv.map(l=>fromPat(l,M2)).forEach((t,j)=>{lv[j][k]=t;});}
  return {l:rootLab(rs0,r,P.lab||D[i]),lv};});};
// смена аккордов: четыре разных типа словаря (x c d b), тональность — корень варианта
const chgV=style=>inst=>{const D=DICT[style][inst],cap=inst==='bass'?2:9,rs=style==='black'?'A':'E';return ROOTS.map((r,i)=>{
  const ty=[0,1,2,3].map(k=>D[(i+k)%6]),M={};[['x',0,0],['c',1,3],['d',2,5],['b',3,1]].forEach(([c,k,o])=>{M[c]=tok(voice(inst,rs,r+o,ty[k][2],ty[k][3],cap));});
  return {l:[ph(rs,r)+': '+ty.map(t=>t[0]).join(' → '),ph(rs,r)+': '+ty.map(t=>t[1]).join(' → ')],lv:lvT(PAT.chg.lv.map(l=>fromPat(l,M)))};});};
const arpV=(style,P,rs)=>inst=>{const D=DICT[style][inst];return ROOTS.map((r,i)=>{
  const iv=inst==='bass'?[...new Set([0,7,12].concat(D[i][2]))].sort((a,b)=>a-b):D[i][2];
  const tonesAt=o=>voice(inst,rs,r+o,iv,D[i][3],inst==='bass'?4:9);
  return {l:rootLab(rs,r,D[i]),lv:lvT(arpLv(P,tonesAt))};});};
const legV=(scale,ru,en)=>inst=>ROOTS.map(r=>({l:[ph('E',r)+' · '+ru,ph('E',r)+' · '+en],lv:lvT(legLv(inst,r,scale))}));
const BUILD={
  thrash:[['R6',PAT.thrR6],['R7',PAT.thrR7],['R9',PAT.thrR9],['R14',PAT.thrR14],['L27',PAT.thrL27],['C34',PAT.combo]].map(([id,P])=>[id,id,riffV('thrash',P)])
    .concat([['A22','A22',arpV('thrash',ARP.thr,'E')]]),
  black:[['R8','R8',inst=>inst==='bass'?null:ROOTS.map((r,i)=>({l:rootLab('A',r,DICT.black.guitar[i]),lv:lvT(tremLv(o=>tok(voice('guitar','A',r+o,DICT.black.guitar[i][2],DICT.black.guitar[i][3]))))}))],
    ['R37','R37',inst=>inst==='bass'?null:ROOTS.map(r=>({l:[ph('B',r)+' · натуральный минор',ph('B',r)+' · natural minor'],lv:lvT(melLv('B',r))}))],
    ['R6','bR6',inst=>inst==='bass'?riffV('black',PAT.bR6)(inst):null],
    ['R8','bR8',inst=>inst==='bass'?ROOTS.map(r=>({l:[ph('G',r)+' · натуральный минор',ph('G',r)+' · natural minor'],lv:lvT(melLv('G',r))})):null],
    ['A22','A22',arpV('black',ARP.blk,'A')],['L30','L30',chgV('black')],['C34','C34',riffV('black',PAT.combo,false,'A')]],
  djent:[['R10','R10',riffV('djent',PAT.djR10,true)],
    ['R13','R13',inst=>{const D=DICT.djent[inst],cap=inst==='bass'?2:9,figs=['xmm','xm.mm','x.mm.mm','xmm.bm.mm','x.mmtm.mbmm'];return ROOTS.map((r,i)=>{
      const M=mapFor(inst,'E',r,D[i],cap),M2=mapFor(inst,inst==='bass'?'B':'Y',r+5,D[i],cap),k=inst==='bass'?'t5':'t7';
      return {l:rootLab('E',r,D[i]),lv:figs.map(f=>({t:poly(PT(f,M)),[k]:poly(PT(f,M2))}))};});}],
    ['R14','R14',riffV('djent',PAT.djR14,true)],['L26','L26',legV(DORIAN,'дорийский','Dorian')],['L30','L30',chgV('djent')],['C34','C34',riffV('djent',PAT.combo)]],
  heavy:[['R7','R7',riffV('heavy',PAT.heaR7)],
    ['R8','R8',inst=>inst==='bass'?null:[2,3,5,7,4,9].map(r=>({l:[ph('G',r)+' · терции в миноре',ph('G',r)+' · thirds in minor'],lv:lvT(thirdsLv('G','B',4,r))}))],
    ['R8','bR8',inst=>inst==='bass'?riffV('heavy',PAT.bR8)(inst):null],
    ['A22','A22',arpV('heavy',ARP.hea,'E')],['L25','L25',legV(HARM,'гармонический минор','harmonic minor')],['C34','C34',riffV('heavy',PAT.combo)]]
};
const SUB={R6:null,R7:4,R8:4,R9:4,R10:4,R13:4,R14:4,R37:4,L27:4,L26:3,L25:3,L30:2,C34:4,A22:null};
const RIFF={
  thrash:{ru:['только даунстроки на всём риффе','хотя бы один галоп','палм-мьют на нижней струне и открытый аккорд в ответ','одна хроматическая нота: малая секунда над тоникой','закончить тритоном','вторая половина — та же фигура на кварту выше','стоп на целую долю перед повтором','не больше двух аккордов','один проход на 10% быстрее рабочего темпа','рифф начинается с затакта','пауза длиной в восьмую посреди серии чагов','аккорд поверх открытой нижней струны'],
          en:['downstrokes only for the whole riff','at least one gallop','a palm-muted low string answered by an open chord','one chromatic note: a minor second above the root','end on a tritone','the second half repeats the figure a fourth higher','a full-beat stop before the repeat','no more than two chords','one pass 10% faster than your working tempo','the riff starts with a pickup','an eighth-note rest in the middle of a chug run','a chord over the open low string']},
  black:{ru:['тремоло без остановки от начала до конца','одна открытая струна звучит во всех аккордах','малая секунда между двумя нотами аккорда','мелодия на одной струне','аккорд меняется не чаще раза в такт','закончить тритоном','ход полутоном вниз в конце фразы','только минорные аккорды и квинты','одна нота мелодии тянется два такта','вторая половина — та же мелодия на октаву выше','последний такт в 3/4','половина риффа восьмыми, половина тремоло'],
         en:['tremolo from start to finish without a break','one open string rings through every chord','a minor second between two notes of a chord','the melody stays on one string','the chord changes no more than once a bar','end on a tritone','a half-step descent at the end of the phrase','only minor chords and fifths','one melody note lasts two bars','the second half repeats the melody an octave higher','the last bar is in 3/4','half the riff in eighths, half in tremolo']},
  djent:{ru:['одна нота-педаль на самой низкой струне, всю работу делает ритм','длина фигуры — 3, 5 или 7 шестнадцатых','фигура сходится с тактом только через четыре такта','пауза в шестнадцатую сразу после акцента','акцент на последней шестнадцатой доли','один аккорд add9 или maj7','только самая низкая струна и один аккорд','половина риффа в полутемпе','ни одного удара на сильную долю второго такта','стоп на целый такт, вступление ровно с сильной доли','фигура из 5 нот повторяется, двигается только акцент','один тихий такт: одна высокая нота с вибрато'],
         en:['one pedal note on the lowest string, the rhythm does all the work','the figure is 3, 5 or 7 sixteenths long','the figure lines up with the bar only after four bars','a sixteenth rest right after an accent','an accent on the last sixteenth of a beat','one add9 or maj7 chord','only the lowest string and one chord','half the riff at half time','no hit on the downbeat of the second bar','a full-bar stop, then back in exactly on the downbeat','a 5-note figure repeats, only the accent moves','one quiet bar: a single high note with vibrato']},
  heavy:{ru:['галоп через весь рифф','гармония в терцию: сыграй мелодию и её терцию по очереди','ход i–bVI–bVII','одно место легато: хаммер и пулл-офф','вершина мелодии — тоника октавой выше','закончить мажорным аккордом в миноре','фраза из 4 тактов: вопрос и ответ','одна длинная нота с вибрато в конце','только квинты и октавы, без мьюта','обратный галоп хотя бы в одном такте','последний повтор на тон выше','одна нота гармонического минора'],
         en:['a gallop through the whole riff','a harmony in thirds: play the melody and its third in turn','an i–bVI–bVII progression','one legato spot: a hammer-on and a pull-off','the melody peaks on the root an octave up','end on a major chord in a minor key','a 4-bar phrase: question and answer','one long note with vibrato at the end','only fifths and octaves, no palm mute','a reverse gallop in at least one bar','the last repeat moves up a whole step','one note from harmonic minor']}
};
const METERS={
  thrash:{ru:['4/4','4/4, полутемп в конце','2/4','4/4, панк-бит','3/4','6/8','7/8','4/4, двойной темп'],en:['4/4','4/4, half time at the end','2/4','4/4 skank beat','3/4','6/8','7/8','4/4 double time']},
  black:{ru:['4/4, бласт-бит','3/4','6/8','4/4, полутемп','12/8','4/4','5/4','9/8'],en:['4/4 blast beat','3/4','6/8','4/4 half time','12/8','4/4','5/4','9/8']},
  djent:{ru:['4/4, полиритм 3 на 4','4/4, полиритм 5 на 4','4/4, полиритм 7 на 4','7/8','4/4, полутемп','11/8','13/16','4/4, полиритм 9 на 4'],en:['4/4, 3 over 4','4/4, 5 over 4','4/4, 7 over 4','7/8','4/4 half time','11/8','13/16','4/4, 9 over 4']},
  heavy:{ru:['4/4','4/4, галоп','6/8','3/4','12/8','4/4, двойной темп','2/4','4/4, полутемп'],en:['4/4','4/4 gallop','6/8','3/4','12/8','4/4 double time','2/4','4/4 half time']}
};
const ARPSUB={thrash:2,black:4,heavy:4};
const out={};
Object.keys(BUILD).forEach(style=>{out[style]={};['guitar','bass'].forEach(inst=>{
  const base=LIBS.metal[inst],EX=Object.assign({},base.EX),EXEN=Object.assign({},base.EXEN);
  BUILD[style].forEach(([id,tk,fn])=>{const vars=fn(inst);if(!vars||!base.EX[id])return;const [ru,en]=T[style][tk];
    const sub=id==='R6'?2:id==='A22'?ARPSUB[style]:SUB[id];
    EX[id]=Object.assign({},base.EX[id],ru,{sub,v:vars.map(x=>({l:x.l[0],lv:x.lv}))});delete EX[id].note;
    EXEN[id]=Object.assign({},base.EXEN[id],en,{v:vars.map(x=>x.l[1])});});
  // тренер — как у метала: план и подходы не зависят от стиля; указания для конкретных вариантов базы (v) к новому материалу не относятся
  const COACH={};Object.keys(base.COACH).forEach(id=>{const c=base.COACH[id];COACH[id]=EX[id]!==base.EX[id]&&c.v?Object.assign({},c,{v:undefined}):c;});
  out[style][inst]={EX,EXEN,COACH,GROUPS:base.GROUPS,TESTS:base.TESTS,RIFF:RIFF[style],METERS:METERS[style]};
});});
return out;
})();
