// ---------- the sheet of a hero on the game's own page ----------
// Picture ZUSTA_US, its colours and the places of the 23 things from BLADEM.EXE, texts from CHARTEXT.LTX. FORMATS.md, "The hero's page".
'use strict';
const ST={page:1,at:7,held:null,who:null,ready:false,tried:false};
const EYE=23,MOUTH=24,EYES=[[128,55],[145,55]];
// Columns of names and numbers: [heading, its x, its y, first, how many, name x, end of the number, first y]
const COL=[[5,5,104],[110,112,209],[215,217,315]];
const STAT_SKILLS=[[100,0,55,0,9],[104,1,55,41,9],[101,2,55,9,10],[105,0,125,26,6],[103,1,125,32,9],[102,2,132,19,7],[106,0,174,50,2]],
  STAT_SPELLS=[[[192,0,55,1,5],[194,1,55,18,6],[197,2,55,33,5],[193,0,97,6,12],[195,1,104,24,3],[198,2,97,38,7],[196,1,132,27,6],[199,2,153,45,4]],[[100,0,55,49,9],[201,0,129,58,2,10],[202,1,55,60,16],[203,2,55,76,10]]];
// The 32 colours of the pictures of things, from 64 on
function thingColours(exe){for(let o=0;o+96<exe.length;o++)if([0,0,0,56,48,40,48,36,28,36,24,16,32,20,12].every((v,i)=>exe[o+i]===v))return exe.slice(o,o+96);return null;}
function readyStatus(){if(ST.tried)return ST.ready;ST.tried=true;try{const exe=G.exe,pic=R.unpack(G.arc.get('ZUSTA_US')),green=SC.findBox(exe);let at=-1;for(let o=0;o+200<exe.length&&at<0;o++)if([0,0,0,6,6,6,63,38,16].every((v,i)=>exe[o+i]===v))at=o;
    if(!pic||!green||at<0||!SF)return false;const w=o=>exe[o]|exe[o+1]<<8;ST.places=Array.from({length:23},(_,i)=>[w(at+96+4*i),w(at+98+4*i)]);if(ST.places.some(([x,y])=>x<8||x>304||y<40||y>184))return false;
    const palette=new Uint8Array(768);R.setColours(palette,0,exe.slice(at,at+96));SC.boxColours(palette,green);{const c=thingColours(exe);if(c)R.setColours(palette,64,c);}palette.fill(243,765,768);Object.assign(ST,{pic:pic.slice(0,64000),palette,parts:R.unpack(G.arc.get('POPUP.DAT')),words:R.readTexts(G.arc.get('CHARTEXT.LTX')),things:R.openNVF(G.arc.get('GGSTS.NVF')),ready:true});}catch(e){console.warn('sheet',e);}return ST.ready;}
ST.deck=boxDeck({low:true,screen:()=>SF,parts:()=>ST.parts,draw:()=>drawStatus(),says:t=>{$('ssays').textContent=t;},field:$('stype'),focus:()=>$('spage').focus({preventScroll:true})});
// True if the page is there; the sheet of the web page is shown otherwise
function openStatus(h){if(!framed()||!readyStatus())return false;if($('status').hidden){Object.assign(ST,{page:1,held:null,at:7});$('status').hidden=false;document.body.classList.add('reading');$('spage').focus({preventScroll:true});$('spage').scrollIntoView({block:'nearest'});}
  ST.who=h;drawStatus();if(Sheet.told){const t=Sheet.told;Sheet.told='';if(!ST.deck.box)void ST.deck.run(()=>ST.deck.tell(t));}else riseLine(h);return true;}
function closeStatus(){if($('status').hidden)return;$('status').hidden=true;document.body.classList.remove('reading');ST.held=null;ST.deck.close(-1);draw();}
const riseLine=h=>{if(H.due(h,HT)&&ST.risen!==h){ST.risen=h;void ST.deck.run(()=>statusRise(h));}};

// ---------- drawing ----------
const thingAt=(h,slot)=>h.items.find(e=>e.slot===slot);
function statusLoad(h){const w=P.load(h,items),s=h.attributes.strength.normal;let mp=8;if(50*s<=w)mp--;if(75*s<=w)mp-=2;if(100*s<=w)mp-=2;return [w,110*s<=w?1:mp];}
function drawStatus(){const h=ST.who;if(!h||!ST.ready||$('status').hidden)return;const px=ST.pic.slice(),F=SF,W=ST.words,p=ST.page,say=(t,x,y,o)=>writePage(F,px,t,x,y,{under:2,...o}),frame=(slot,c)=>{const [x,y]=slot<23?ST.places[slot].map(v=>v-1):EYES[slot-23];for(let i=0;i<18;i++){px[y*320+x+i]=px[(y+17)*320+x+i]=c;px[(y+i)*320+x]=px[(y+i)*320+x+17]=c;}};
  if(p<3){for(const e of h.items){if(ST.held&&ST.held.entry===e||!ST.places[e.slot])continue;const [x,y]=ST.places[e.slot],it=items[e.item],q=ST.things.get(it.picture);if(q)for(let r=0;r<16;r++)for(let c=0;c<16;c++)px[(y+r)*320+x+c]=q.pixels[r*q.w+c];if(it.stacks)writePage(F,px,e.count,x+16-SC.widthOf(F,String(e.count)),y+9,{colour:255,under:0});}
    const n=Math.floor(h.height/2.54);say(fillIn(W[33],[Math.floor(n/12),n%12]),158,116);say(fillIn(W[34],[h.weight]),59,179);}
  else for(let y=50;y<192;y++)px.fill(2,320*y,320*y+320);
  say(P.shown(h),59,9,{colour:255});say(texts[(h.female?593:9)+h.class],59,16);const one={tabs:[95]};say(fillIn(texts[619],[h.experience]),59,26,one);say(fillIn(W[7],[h.level]),59,33,one);
  const m=Math.max(0,h.money);say(fillIn(texts[300],[Math.floor(m/100)+'D^'+Math.floor(m/10)%10+'S^'+m%10+'B']),59,43,one);
  const state=(t,y)=>say(t,155,y);if(h.dead)state(W[0],9);else if(h.life<5)state(W[6],9);else if(h.drunk)state(W[54],9);if(h.asleep)state(W[1],16);if(h.stone)state(W[2],23);if((h.ill||[]).length)state(W[4],30);if((h.poisoned||[]).length)state(W[3],37);
  say(W[8],220,36);say(W[9],220,43);[[h.hunger||0,36,9,10],[h.thirst||0,43,11,12]].forEach(([v,y,a,b])=>{const to=260+(Math.min(100,v)>>1);for(let r=y;r<y+6;r++){px.fill(a,r*320+260,r*320+to);px.fill(b,r*320+to,r*320+311);}});
  if(p===1){say(fillIn(W[10],[texts[21+h.god]]),200,55,{tabs:[265]});const v=R.ATTRIBUTES.map(k=>{const a=h.attributes[k],now=a.now+(a.change||0);return now===a.normal?now+'/'+a.normal:'\xf1'+now+'\xf0/'+a.normal;}),L=[];for(let i=0;i<7;i++)L.push(v[i],v[i+7]);say(fillIn(W[12],L),200,70,{tabs:[220,265,285]});
    const worn=BT.armours?B.worn({items,T:BT},h):{armour:0},[load,mp]=statusLoad(h);say(fillIn(W[13],[h.life,h.lifeMax,h.astral,h.astralMax,h.magic_resistance,worn.armour,P.value(h,6)+h.life,load,mp]),200,130,{tabs:[220,265,285]});}
  if(p===2){const be=BT.armours?B.worn({items,T:BT},h).burden:0,half=be>>1,w=thingAt(h,3),it=w&&items[w.item],near=it&&it.weapon&&it.group<7,row=near&&BT.weapons?BT.weapons[it.row]:null,g=near?it.group:0,now=(L,k)=>Math.max(0,L[g]+(row?row[k]:0)-half-(be&1)),L=[H.baseOf(h)];
    for(let i=0;i<7;i++)L.push(texts[48+i],h.attack[i]-half,h.parry[i]-half);const far=Math.trunc((P.value(h,1)+P.value(h,4)+P.value(h,6))/4);L.push(now(h.attack,'attack'),now(h.parry,'parry'),texts[55],far+h.skills[7],texts[56],far+h.skills[8]);say(fillIn(W[5],L),200,60,{tabs:[275,295]});}
  if(p>2){const spells=p>3,L=spells?STAT_SPELLS[p-4]:STAT_SKILLS;for(const [head,c,y,first,n,gap=7] of L){const [x,name,end]=COL[c],t=texts[head];say(t,x+(100-SC.widthOf(F,t)>>1),y,{colour:255});for(let i=0;i<n;i++){const v=String(spells?h.spells[first+i-1]:h.skills[first+i]);say(texts[(spells?106:48)+first+i],name,y+gap+7*i);say(v,end-SC.widthOf(F,v),y+gap+7*i);}}
    for(let y=54;y<=195;y++)px[y*320+107]=px[y*320+212]=0;}
  if(p<3){const held=ST.held,e=held?held.entry:thingAt(h,ST.at);if(!held||held.hero===h)frame(held?held.slot:ST.at,9);if(held)frame(ST.at,8);if(e){const it=items[e.item];say(it.name+' '+((HT.unfit||[])[h.class]||[]).includes(it.id)?it.name+(((HT.unfit||[])[h.class]||[]).includes(it.id)?' '+W[66]:'')+(it.weapon?'  '+texts[48+it.group]:''):it.name,16,192);}}
  ST.deck.paint(px);
  const rgba=R.toRGBA({w:320,h:200,pixels:px,palette:ST.palette}),face=P.alive(h)||!h.dead?faceOf(h):R.readHead(G.arc,41)||faceOf(h);if(face){const c=R.toRGBA({w:32,h:32,pixels:face,palette:headColours()});for(let y=0;y<32;y++)rgba.set(c.subarray(128*y,128*y+128),4*((9+y)*320+16));}
  $('spage').getContext('2d').putImageData(new ImageData(rgba,320,200),0,0);heldCursor();}
// The thing in hand hangs on the pointer
function heldCursor(){const c=$('spage');if(!ST.held){c.style.cursor='pointer';ST.hand=null;return;}if(ST.hand===ST.held.entry)return;ST.hand=ST.held.entry;const q=ST.things.get(items[ST.hand.item].picture),a=document.createElement('canvas');a.width=a.height=48;const s=document.createElement('canvas');s.width=s.height=16;s.getContext('2d').putImageData(new ImageData(R.toRGBA({w:16,h:16,pixels:q.pixels,palette:ST.palette}),16,16),0,0);const g=a.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(s,0,0,48,48);c.style.cursor='url('+a.toDataURL()+') 24 24, move';}

// ---------- things ----------
const statusTell=async m=>{const t=Array.isArray(m)?line(m):m;if(t){drawStatus();await ST.deck.tell(t);}};
async function dropThing(){const h=ST.who,e=thingAt(h,ST.at);if(!e)return;if(ST.held&&ST.held.hero!==h)return ST.deck.tell(ST.words[68]);const it=items[e.item];let n=1;if(it.stacks&&!it.personal){n=await ST.deck.number(fillIn(texts[219],[it.plural]),e.count);if(n<=0)return;}ST.held=null;await statusTell(H.drop(h,e,n,items));}
async function useStatus(){const h=ST.who,e=thingAt(h,ST.at);if(!e)return;if(ST.held&&ST.held.hero!==h)return ST.deck.tell(ST.words[68]);ST.held=null;await useBy(h,e);}
async function useBy(h,e){const it=items[e.item];if((it.id===22||it.id===249)&&e.slot<7){P.putOut(h,e);return;}const c=useContext(),said=r=>r.text||['s'+r.spell.line,...r.spell.fill];let r=H.use(c,h,e);if(r.needs){const t=await pickHero(texts[637],S.heroes);if(!t)return;r=H.use({...c,target:t},h,e);}await statusTell(said(r));}
const pickHero=async(text,L)=>{const i=await ST.deck.ask(text,L.map(g=>P.shown(g)));return i<0?null:L[i];};
// Puts what is held into a place of the hero on the page
async function putThing(slot){const {hero:from,entry:e}=ST.held,h=ST.who,it=items[e.item];ST.held=null;
  if(slot===EYE)return statusTell(title(thingNotesName(e)));
  if(slot===MOUTH)return useBy(from,e);
  if(from!==h){let n=1;if(it.stacks&&e.count>1&&!it.personal){n=await ST.deck.number(texts[593].replace(/\?$/,'')+' ('+e.count+')?',e.count);if(n<=0)return;}const had=new Set(h.items),m=H.pass(from,e,h,n,items);if(m)return statusTell(m);const got=h.items.find(v=>!had.has(v));if(got&&slot>=7&&!thingAt(h,slot))got.slot=slot;return;}
  if(e.slot===slot)return;const there=thingAt(h,slot);
  if(slot<7)return statusTell(H.wear(h,e,slot,HT,items));
  if(e.slot<7){if(there)return statusTell(H.wear(h,there,e.slot,HT,items));const m=H.takeOff(h,e);if(m)return statusTell(m);e.slot=slot;}
  else{if(there&&there.item===e.item&&it.stacks){const n=Math.min(e.count,99-there.count);there.count+=n;e.count-=n;if(e.count<=0)h.items.splice(h.items.indexOf(e),1);return;}if(there)there.slot=e.slot;e.slot=slot;}
  h.items.sort((a,b)=>a.slot-b.slot);}
const thingNotesName=e=>{const n=thingNotes(e),it=items[e.item];return thingName(e)+(n?', '+n:'')+'. '+it.weight*(it.stacks?e.count:1)+' ounces';};
function turnHero(way){const L=S.heroes.filter(g=>!g.gone&&(g.group||0)===(S.group||0)&&(ST.page<4||g.class>=7)),i=L.indexOf(ST.who);if(!L.length)return;ST.who=Sheet.who=L[(i+way+L.length)%L.length];drawStatus();riseLine(ST.who);}

// ---------- the menus ----------
async function statusMenu(){const h=ST.who,W=ST.words,t=n=>texts[n],page=n=>()=>{if(n>3&&h.class<7)return ST.deck.tell(t(215));ST.page=n;ST.held=null;},ill=(h.ill||[]).length>0,rise=H.due(h,HT)||h.tries&&(h.tries.skills>0||h.tries.spells>0);
  const use=[W[16],useStatus],drop=[W[17],dropThing],talent=[t(212),()=>talentMenu(h)],cast=[t(213),()=>castMenu()],basic=[W[24],page(1)],fight=[W[19],page(2)],skills=[W[20],page(3)],magic=[W[21],page(4)],out=[W[15],()=>hideHero()],up=rise?[['NEW LEVEL',()=>statusRise(h)]]:[];
  const L=ST.page===1?[[W[69],rename],use,drop,talent,cast,fight,skills,magic,...(ill?[[W[25],()=>ST.deck.tell(illLine(h))]]:[]),...up,out]:ST.page===2?[use,drop,talent,cast,basic,skills,magic,...up,out]:ST.page===3?[talent,basic,fight,magic,cast,...up,out]:[cast,basic,fight,skills,[t(214),page(ST.page===4?5:4)],...up,out];
  const i=await ST.deck.ask('',L.map(v=>v[0]));if(i>=0){await L[i][1]();drawStatus();}}
const illLine=h=>{const k=Math.max(1,Math.min(7,(h.ill[0].kind||h.ill[0].id||1)));return fillIn(ST.words[25+k],[P.shown(h),h.female?'HER':'HIS']);};
async function rename(){const h=ST.who;if(h.npc)return ST.deck.tell(ST.words[71]);const n=await ST.deck.word(ST.words[70],'',15);if(n&&n.trim())h.alias=n.trim();}
async function talentMenu(h){if(!P.alive(h)||!T.skills)return;const L=[46,45,44,...(HT.recipes&&H.recipesOf(h,HT).length?[32]:[])],i=await ST.deck.ask(texts[218],L.map(k=>texts[48+k]));if(i<0)return;if(L[i]===32)return brewMenu(h);const t=await pickHero(texts[637],others(h).map(v=>v[1]).filter(P.alive));if(t)await statusTell(H.treat(S,h,t,L[i],0,T,T,items).map(line).join('\n'));}
async function brewMenu(h){const L=H.recipesOf(h,HT),i=await ST.deck.ask(texts[48+32],L.map(b=>items[b.makes].name));if(i<0)return;const b=L[i];if(!h.items.some(e=>e.item===47))return statusTell(['s42']);const m=H.missing(h,b);if(m)return statusTell(['s49',items[m].name]);if(h.astral<b.astral&&b.astral)return statusTell([607,P.shown(h)]);P.pass(S,b.hours*60,true);const ok=H.brew(h,b,T,items);await statusTell([ok?731:732,P.shown(h),items[b.makes].name]);}
async function castMenu(){const who=await pickHero('WHICH CHARACTER WILL USE MAGIC?',S.heroes.filter(g=>g.class>=7&&P.alive(g)&&(g.group||0)===(S.group||0)));if(!who)return;const groups=STAT_SPELLS.flat().map(([head,,,first,n])=>[texts[head==100?200:head],MT.spells.filter(s=>s.id>=first&&s.id<first+n&&(s.where===0||s.where===-1)&&M.knows(who,s.id))]).filter(g=>g[1].length);if(who.class===9)groups.push(['CHARGE THE WAND',null]);
  if(!groups.length)return ST.deck.tell(texts[215]);const g=await ST.deck.ask(texts[216],groups.map(v=>v[0]));if(g<0)return;if(!groups[g][1]){const r=M.chargeWand(who,MT,S);return statusTell(r.ok?[339,r.number]:r.why==='done'?[335]:r.why==='short'?[337]:[338]);}
  const i=await ST.deck.ask(texts[217],groups[g][1].map(s=>MT.names[s.id].toUpperCase()+' ('+(s.cost<0?'?':s.cost)+')'));if(i<0)return;const s=groups[g][1][i];if(s.cost>who.astral)return statusTell([607,P.shown(who)]);let target,ask,entry;
  if(s.target>1){target=await pickHero(texts[637],S.heroes.filter(P.alive));if(!target)return;}
  if(M.ASKS[s.id]){ask=await ST.deck.number(line(['s'+M.ASKS[s.id],P.shown(who),target?P.shown(target):'']),99);if(ask<0)return;}
  if(M.WITH_ITEM.includes(s.id)){const L=S.heroes.flatMap(g=>g.items.map(e=>[g,e])),k=await ST.deck.ask(P.shown(who),L.slice(0,20).map(([g,e])=>items[e.item].name));if(k<0)return;entry=L[k][1];}
  const said=castNow(who,s,target,ask,entry);if($('status').hidden)return;await statusTell(said);}

// ---------- a new level, step by step ----------
async function statusRise(h){const W=ST.words,D=ST.deck,A=k=>h.attributes[R.ATTRIBUTES[k]].normal,left=()=>h.tries&&(h.tries.skills>0||h.tries.spells>0);if(!HT.rise||!T.skills||!MT.spells)return;
  if(H.due(h,HT)&&!left()){await D.tell(fillIn(texts[411],[P.shown(h)]));const ups=GOODS.filter(k=>A(k)<20),downs=POOR.filter(k=>A(k)>2);let up=-1,down=-1;if(ups.length){while(up<0){const i=await D.ask(W[35],ups.map(k=>texts[412+k]));if($('status').hidden)return;if(i>=0)up=ups[i];}}if(downs.length){const i=await D.ask(W[36],downs.map(k=>texts[412+k]));if(i>=0)down=downs[i];}
    const magic=h.class>=7,points=h.points||(h.points=roll(1,6)+(magic?2:0));let life;if(magic){life=await D.number(fillIn(W[39],[points]),points);if(life<0)life=points>>1;}const convert=h.class===9&&await D.ask(W[40],['YES','NO'])===0,r=H.rise(h,{up,down,points,life,convert},HT);delete h.points;
    if(down>=0)await D.tell(r.lowered?W[37]:W[48]);if(!magic)await D.tell(fillIn(W[38],[r.life]));if(r.resistance!==null)await D.tell(fillIn(W[41],[r.resistance]));}
  while(left()&&!$('status').hidden){const magic=h.class>=7&&h.tries.spells>0,kinds=[...(h.tries.skills>0?[['skills',W[20]+' ('+h.tries.skills+')']]:[]),...(magic?[['spells',W[21]+' ('+h.tries.spells+')']]:[]),['all','LET THE GAME CHOOSE'],['stop',W[15]]],i=await D.ask(P.shown(h),kinds.map(v=>v[1])),kind=i<0?'stop':kinds[i][0];
    if(kind==='stop'){if(await D.ask(W[42],['YES','NO'])!==0)continue;h.kept=h.tries;h.tries={skills:0,spells:0};return;}if(kind==='all'){H.spend(h,HT,T,MT,HT.plans||[]);return;}
    ST.page=kind==='skills'?3:4;const groups=kind==='skills'?STAT_SKILLS:STAT_SPELLS.flat();for(;;){const g=await D.ask(texts[216],groups.map(v=>texts[v[0]]));if(g<0)break;ST.page=kind==='skills'?3:g<8?4:5;const [,,,first,n]=groups[g],k=await D.ask(texts[kind==='skills'?218:217],Array.from({length:n},(_,i)=>texts[(kind==='skills'?48:106)+first+i]+' '+(kind==='skills'?h.skills[first+i]:h.spells[first+i-1])));if(k<0)continue;
      let side;if(kind==='skills'&&first+k<7)side=await D.ask(texts[48+first+k],['ATTACK','PARRY'])===1?'parry':'attack';const r=H.raise(h,kind,first+k,HT,T,MT,Math.random,side);await D.tell(r.ok?W[37]:r.why==='tries'?W[44]:r.why==='roll'?'NOT THIS TIME.':W[43]);if(!(h.tries[kind]>0))break;}}}

// ---------- hands and keys ----------
const statusDo=go=>ST.deck.run(async()=>{await go();if(Sheet.who&&!$('status').hidden)drawStatus();});
const slotAt=(x,y)=>{if(ST.page>2)return -1;const i=ST.places.findIndex(([a,b])=>x>=a-1&&x<a+17&&y>=b-1&&y<b+17);if(i>=0)return i;const k=EYES.findIndex(([a,b])=>x>=a&&x<a+18&&y>=b&&y<b+18);return k<0?-1:23+k;};
function pressSlot(slot){ST.at=slot;if(ST.held)return void statusDo(async()=>{await putThing(slot);ST.at=slot<23?slot:7;});if(slot>22)return;const e=thingAt(ST.who,slot);if(e)ST.held={hero:ST.who,entry:e,slot};drawStatus();}
$('spage').onmousemove=e=>ST.deck.over(...pointOf($('spage'),e));
$('spage').onclick=e=>{const [x,y]=pointOf($('spage'),e);if(ST.deck.click(x,y))return;if(ST.deck.busy)return;if(y>=42&&y<52&&x>=15&&x<51)return turnHero(x<33?-1:1);const s=slotAt(x,y);if(s>=0)return pressSlot(s);if(ST.held){ST.held=null;return drawStatus();}void statusDo(statusMenu);};
$('spage').oncontextmenu=e=>{e.preventDefault();if(ST.deck.box)ST.deck.close(-1);else void statusDo(statusMenu);};
$('spage').onkeydown=e=>{const k=e.key;let used=true;if(ST.deck.key(k)){}else if(ST.deck.busy)used=false;else if(k==='ArrowRight'||k==='ArrowLeft')turnHero(k==='ArrowRight'?1:-1);
  else if(k==='ArrowUp'||k==='ArrowDown'){if(ST.page<3){const n=ST.held?25:23;ST.at=(ST.at+(k==='ArrowDown'?1:n-1))%n;drawStatus();}}else if(k==='Enter'||k===' '){if(ST.page<3)pressSlot(ST.at);}else if(k==='PageUp')void statusDo(statusMenu);else if(k==='Escape'){if(ST.held){ST.held=null;drawStatus();}else hideHero();}else used=false;if(used){e.preventDefault();e.stopPropagation();}};
$('smenu').onclick=()=>{if(!ST.deck.box)void statusDo(statusMenu);$('spage').focus({preventScroll:true});};$('sleave').onclick=()=>hideHero();
Object.assign(window.lab,{ST,drawStatus});
