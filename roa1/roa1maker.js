// ---------- the hero generator on its own ten pages ----------
// Pictures, letters and texts come from DSAGEN.DAT and GEN.EXE, the rules from roa1gen.js. FORMATS.md, "The generator's pages", has the places.
'use strict';
const MK={W:320,H:200,page:0,typing:null,novice:false,face:0};
// The groups of skills and spells on each page: [number of the group, height of its first row, from which one, how many]
const SKILL_PAGES=[[[0,43],[1,120]],[[2,43],[3,114]],[[4,43],[5,120],[6,171]]],
  SPELL_PAGES=[[[0,43],[4,96],[1,147,0,6]],[[1,43,6,6],[2,96,0,6],[2,149,6,3]],[[3,43],[5,96],[9,161,0,2]],[[9,43,2,2],[6,72],[10,149]],[[7,43]],[[8,43]]];
const rowsOf=page=>{const out=[],spells=page>4,L=spells?SPELL_PAGES[page-5]:SKILL_PAGES[page-1];for(const [n,y,from=0,count] of L){const [first,all]=spells?[genTables.groups[n].first,genTables.groups[n].count]:GN.SKILL_GROUPS[n];
  for(let i=0;i<(count||all);i++)out.push({group:n,k:first+from+i,y:y+12*(i>>1),right:i%2});}return out;};
// E_GEN1 to E_GEN11: 320 x 200 points; 127 is followed by how often and which point
function pagePicture(b){const out=new Uint8Array(64000);let o=0;for(let p=0;p<b.length&&o<64000;){if(b[p]===127){out.fill(b[p+2],o,o+b[p+1]);o+=b[p+1];p+=3;}else out[o++]=b[p++];}return out;}
function openMakerScreen(){if(MK.F)return true;const exe=G.extra['GEN.EXE'],main=G.exe&&SC.findScreen(G.exe),green=SC.findBox(exe);let at=-1;for(let o=0;o+30<exe.length&&at<0;o++)if([28,28,28,24,24,24,20,20,20,16,16,16,12,12,12].every((v,i)=>exe[o+i]===v)&&exe[o+21]===60&&exe[o+22]===52)at=o-24;
  if(!main||!green||at<0)return false;const palette=new Uint8Array(768);R.setColours(palette,64,exe.slice(at,at+96));SC.boxColours(palette,green);
  MK.F={found:main,font:genFiles.get('FONT6')};MK.palette=palette;MK.parts=R.unpack(genFiles.get('POPUP.DAT'));MK.pages=[...Array(11)].map((_,i)=>pagePicture(genFiles.get('E_GEN'+(i+1)+'.NVF')));MK.signs=genFiles.get('SEX.DAT');return true;}
const feet=cm=>{const n=Math.floor(cm/2.54);return words()[70].replace('%d',Math.floor(n/12)).replace('%d',n%12);};
const makerCentre=()=>MK.page>0&&MK.page<5?80:MK.page>4?74:160;

function drawMaker(){if(!MK.F||$('maker').hidden)return;const F=MK.F,g=gen,h=g.hero,TX=GN.TEXT,W=words(),p=MK.page,over=new Uint8Array(64000),rgba=MK.level?new Uint8ClampedArray(256000).map((_,i)=>i%4===3?255:0):R.toRGBA({w:320,h:200,pixels:MK.pages[p],palette:MK.palette});
  const dark=(x,y,w)=>{for(let r=y;r<y+7;r++)for(let i=x;i<x+w&&i<320;i++)rgba.set([0,0,0],4*(r*320+i));};
  const text=(s,x,y)=>{s=String(s);dark(x,y,SC.widthOf(F,s));SC.write(F,over,s,x,y,255);},right=(s,x,y)=>text(s,x+1-SC.widthOf(F,String(s)),y);
  const lay=(q,x0,y0)=>{const c=R.toRGBA(q);for(let y=0;y<q.h;y++)rgba.set(c.subarray(4*y*q.w,4*(y*q.w+Math.min(q.w,320-x0))),4*((y0+y)*320+x0));};
  if(p<5&&!MK.choosing&&!MK.level){const fig=GN.figure(genFiles,g.class);if(fig)lay(fig,16,8);}
  if(p===0||p>4){if(h)lay({w:32,h:32,pixels:GN.heads(genFiles).get(MK.face).pixels,palette:headColours()},272,p?4:8);}
  if(p===0&&!MK.level){lay({w:16,h:15,pixels:MK.signs.slice(g.female?256:0,g.female?512:256),palette:MK.palette},305,7);text(MK.typing!==null?MK.typing+'_':g.name,180,12);
    if(h){text(feet(h.height),205,25);text(W[71].replace('%d',h.weight).replace('^',' '),205,37);text(W[TX.gods+h.god],205,49);text(W[69].replace('%d',Math.floor(h.money/100)).replace('%d',Math.floor(h.money/10)%10).replace('%d',h.money%10),205,61);
      text(h.life,172,164);text(h.astral,221,164);text(h.life+h.a[6],296,164);text(h.resistance,255,184);}
    for(let i=0;i<14;i++){const v=h?h.a[i]:g.attributes[i];if(v)text(v,i<7?205:273,73+12*(i%7));}}
  else if(h&&p===4){const v=(n,x,y)=>text(n,x,y);v(h.base,231,30);v(h.base,268,30);for(let i=0;i<7;i++){v(h.attack[i],231,48+12*i);v(h.parry[i],268,48+12*i);right(h.skills[i],314,48+12*i);}
    const far=Math.trunc((h.a[1]+h.a[4]+h.a[6])/4);v(far+h.skills[7],231,144);v(far+h.skills[8],231,156);}
  else if(h){for(const r of rowsOf(p))right((p>4?h.spells:h.skills)[r.k],p>4?r.right?301:156:r.right?312:224,r.y-1);text(p>4?h.spellTries:h.skillTries,p>4?217:271,184);}
  if(p<5&&g.class&&!MK.choosing){const n=W[(g.female?TX.women:TX.classes)+g.class],w=SC.widthOf(F,n),x=80-(w>>1);text(n,x,184);}
  MK.deck.paint(over);
  for(let i=0;i<64000;i++)if(over[i]){const c=3*over[i];rgba.set([MK.palette[c],MK.palette[c+1],MK.palette[c+2]],4*i);}
  $('mpage').getContext('2d').putImageData(new ImageData(rgba,320,200),0,0);}

// ---------- boxes ----------
MK.deck=boxDeck({screen:()=>MK.F,parts:()=>MK.parts,middle:makerCentre,draw:()=>drawMaker(),says:t=>{$('mmsg').textContent=t;},field:$('mtype'),focus:()=>$('mpage').focus({preventScroll:true})});
const makerAsk=(text,options)=>MK.deck.ask(text,options),makerTell=text=>MK.deck.tell(text),makerNumber=async(text,most)=>Math.max(0,await MK.deck.number(text,most));
const makerSure=async text=>await makerAsk(text,[words()[4],words()[5]])===0;
$('mtype').oninput=()=>{if(MK.typing!==null){MK.typing=$('mtype').value.toUpperCase();drawMaker();}};
const doneTyping=keep=>{if(MK.typing===null)return;if(keep)gen.name=MK.typing.trim();MK.typing=null;$('mtype').hidden=true;$('mpage').focus({preventScroll:true});drawMaker();};
$('mtype').onkeydown=e=>{if(MK.typing===null)return;e.stopPropagation();if(e.key==='Enter')doneTyping(true);else if(e.key==='Escape')doneTyping(false);};
$('mtype').onblur=()=>setTimeout(()=>{if(document.activeElement!==$('mtype')&&MK.typing!==null)doneTyping(true);},0);

// ---------- what the boxes do ----------
const typeName=()=>{MK.typing=gen.name;MK.deck.type(gen.name,15);drawMaker();};
const facesFor=()=>genTables.heads(gen.class)[gen.female?'woman':'man'];
function turnFace(way){if(!gen.hero)return makerTell(words()[17]);const [lo,hi]=facesFor();MK.face=Math.max(lo,Math.min(hi,MK.face+way));drawMaker();}
function turnGender(){gen.female=!gen.female;if(gen.hero){gen.hero.female=gen.female;MK.face=facesFor()[0];}drawMaker();}
function freshHero(name='',female=false){gen=GN.begin(genTables,{simple:MK.novice});gen.name=name;gen.female=female;MK.page=0;drawMaker();}
async function rollAttributes(){const W=words();freshHero(gen.name,gen.female);while(!GN.ready(gen)){const n=GN.next(gen),free=[...Array(7).keys()].map(i=>i+(gen.rolled<7?0:7)).filter(k=>!gen.attributes[k]);const i=await MK.deck.ask(W[46].replace('%d',n),free.map(k=>W[GN.TEXT.attributes+k]),{cx:80});if(i<0){if($('maker').hidden)return;continue;}GN.give(gen,free[i]);drawMaker();}
  if(!GN.choices(gen).length)await makerTell(W[284]);}
async function changeAttributes(){const W=words(),A=GN.TEXT.attributes;if(!GN.ready(gen))return makerTell(W[16]);if(gen.hero){if(!await makerSure(W[73]+'@'+W[13].split(/[@\n]/).pop()))return;const kept=gen.hero.a;delete gen.hero;gen.class=0;gen.turned=gen.turned||Array(14).fill(0);void kept;drawMaker();}
  const names=[...Array(7).keys()],k=await makerAsk(W[78],names.map(i=>W[A+i]));if(k<0)return;const way=[1,-1][await makerAsk(W[A+k],[W[75],W[76]])];if(!way)return;
  if(gen.turned[k]===-way)return makerTell(W[way>0?83:82]);if(!GN.canTurn(gen,k,way))return makerTell(GN.room(gen,way)<2?W[266]:W[way>0?77:81]);GN.turn(gen,k,way);drawMaker();
  while(gen.owed){const i=await makerAsk(W[way>0?80:79],names.map(i=>W[A+7+i]));if(i<0){if($('maker').hidden)return;continue;}const q=7+i;if(!GN.turn(gen,q,way))await makerTell(W[gen.turned[q]===-way?way>0?83:82:way>0?77:81]);drawMaker();}}
async function pickArchetype(quick){const W=words(),TX=GN.TEXT;if(quick){if(GN.ready(gen)&&!await makerSure(W[264]))return;}else if(!GN.ready(gen))return makerTell(W[265]);
  const L=quick?[...Array(12).keys()].map(i=>i+1):GN.choices(gen);if(!L.length)return makerTell(W[31]);
  const i=await makerAsk(W[30],L.map(c=>W[(gen.female?TX.women:TX.classes)+c]));if(i<0)return;const c=L[i];let school=0;MK.choosing=true;
  try{if(c===GN.MAGE){school=await makerAsk(W[47],[...Array(9).keys()].map(i=>W[TX.schools+i]));if(school<0)return;}
    if(quick)GN.quick(gen,c);else{delete gen.hero;gen.class=0;}const h=GN.become(gen,c,school);if(!h)return;MK.face=facesFor()[0];if(gen.simple)return;
    if(h.swap&&await makerSure(W[269])){const n=GN.swap(gen,true,await makerNumber(W[270].replace('%d',h.swap),h.swap));if(!n)GN.swap(gen,false,await makerNumber(W[271].replace('%d',h.swap),h.swap));}
    if(c===GN.MAGE&&h.spellTries>=10&&await makerSure(W[268]))GN.deepen(gen);
  }finally{MK.choosing=false;drawMaker();}}
async function saveMade(){const W=words(),h=gen.hero&&gen.name.trim()?GN.finish(gen,GN.heads(genFiles).get(MK.face).pixels):null;if(!h)return makerTell(gen.hero?W[154]:W[72]);
  if([...waiting.list(),...G.heroes].some(v=>v.name===h.name)&&!await makerSure(W[261]))return;
  if(!waiting.put(h))return makerTell('This browser does not allow saving here.');heads.set(h.name,h.portrait);await makerTell(h.name+' is saved and waits with the other heroes.');}
const makerLeave=async()=>{if(await makerSure(words()[259])){if(gen.hero&&await makerSure(words()[3]))await saveMade();openFront();}};
async function raiseMenu(){const W=words(),TX=GN.TEXT,p=MK.page,spells=p>4,rows=rowsOf(p),groups=[...new Set(rows.map(r=>r.group))],name=n=>W[spells?n<9?TX.schools+n:n===9?TX.illusion:TX.communication:TX.skillGroups+n];
  for(;;){const n=groups.length>1?await makerAsk(W[spells?155:93],groups.map(name)):0;if(n<0)return;const L=rows.filter(r=>r.group===groups[n]),i=await makerAsk(W[spells?156:147],L.map(r=>W[(spells?TX.spells:TX.skills)+r.k]));if(i<0){if(groups.length>1)continue;return;}
    const why=(spells?GN.spellBar:GN.skillBar)(gen,L[i].k);if(why){await makerTell(W[why==='tries'?257:why==='failed'?151:147+(spells?GN.spellLimit(gen,L[i].k):GN.skillLimit(L[i].k))]);if(why==='tries')return;continue;}
    const ok=(spells?GN.raiseSpell:GN.raiseSkill)(gen,L[i].k);drawMaker();await makerTell(W[ok?152:153]);}}
async function shiftMenu(){const W=words(),k=await makerAsk(W[78],[...Array(7).keys()].map(i=>W[GN.TEXT.skills+i]));if(k<0)return;if(gen.hero.skills[k]<=0)return makerTell(W[260]);
  for(;;){const w=await makerAsk(W[254],[W[75],W[76]]);if(w<0)return;if(!GN.shift(gen,k,w?-1:1)){await makerTell(W[w?256:255]);return;}drawMaker();}}
async function makerMenu(){const W=words();if(MK.page>0)return MK.page===4?shiftMenu():raiseMenu();
  const i=await makerAsk(W[7],[10,11,15,8,14,12,262,9,258].map(n=>W[n]));
  if(i===0)typeName();else if(i===1)turnGender();else if(i===2)await changeAttributes();else if(i===3)freshHero();else if(i===4)await rollAttributes();else if(i===5||i===6)await pickArchetype(i===6);else if(i===7)await saveMade();else if(i===8)await makerLeave();}
async function turnPage(way){const W=words();if(!gen.hero)return makerTell(W[72]);if(gen.simple)return makerTell(W[6]);const last=gen.hero.class>=7?10:4;MK.page=(MK.page+way+last+1)%(last+1);drawMaker();}

// ---------- hands and keys ----------
const makerDoes=go=>MK.deck.run(go);
async function openMaker(){if(!generator())return;if(!openMakerScreen()){$('err').textContent='The pages of the hero generator could not be read.';return;}
  MK.deck.close(-1);MK.deck.busy=false;gen=GN.begin(genTables);Object.assign(MK,{page:0,typing:null,face:0,choosing:false,level:false});only('maker');$('mpage').focus({preventScroll:true});$('mpage').scrollIntoView({block:'nearest'});
  await makerDoes(async()=>{const W=words();MK.level=true;MK.novice=await makerAsk(W[0],[W[1],W[2]])!==1;MK.level=false;gen.simple=MK.novice;drawMaker();});}
$('mpage').onmousemove=e=>MK.deck.over(...pointOf($('mpage'),e));
$('mpage').onclick=e=>{const [x,y]=pointOf($('mpage'),e),within=(a,b,c,d)=>x>=a&&x<c&&y>=b&&y<d;if(MK.typing!==null)return doneTyping(true);if(MK.deck.click(x,y))return;
  if(y>=178&&y<195&&(MK.page>4?x>=12&&x<34:x>=146&&x<168))return void makerDoes(()=>turnPage(-1));if(within(283,178,308,195))return void makerDoes(()=>turnPage(1));
  if(MK.page===0){if(within(271,42,289,58))return void makerDoes(()=>turnFace(-1));if(within(289,42,307,58))return void makerDoes(()=>turnFace(1));if(within(304,6,320,24))return turnGender();if(within(147,10,270,22))return typeName();}
  void makerDoes(makerMenu);};
$('mpage').oncontextmenu=e=>{e.preventDefault();if(MK.deck.box)MK.deck.close(-1);else void makerDoes(makerMenu);};
$('mpage').onkeydown=e=>{const k=e.key;let used=true;if(MK.deck.key(k)){}
  else if(k==='ArrowRight'||k==='ArrowLeft')void makerDoes(()=>turnPage(k==='ArrowRight'?1:-1));else if(k==='ArrowUp'||k==='ArrowDown'){if(MK.page===0)void makerDoes(()=>turnFace(k==='ArrowUp'?-1:1));}else if(k==='PageUp'||k==='Enter'||k===' ')void makerDoes(makerMenu);else if(k==='Escape')void makerDoes(makerLeave);else used=false;
  if(used)e.preventDefault();};
$('mback').onclick=()=>{openFront();MK.deck.close(-1);};$('mmenu').onclick=()=>{if(!MK.deck.box)void makerDoes(makerMenu);$('mpage').focus({preventScroll:true});};
Object.assign(window.lab,{openMaker,MK,drawMaker});
