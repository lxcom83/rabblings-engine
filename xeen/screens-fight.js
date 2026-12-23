/* Classic mode's fights, as the original runs and draws them: up to three monsters fill the view, everyone acts in order of speed, and the right-hand
   side turns into the fight's own buttons. Read by us from the player's CD program: the loop 2667:28ef, whose go 2667:1fc3, the words 2667:2543,
   running 2667:2490, quick fight 2667:213e and its options 2e24:0776, splashes on whoever is struck 09cc:1b52 and 2667:1646, what the party finds
   1b98:30e8. Where the monsters stand was measured in DOSBox. The rules are in fight-rules.js; the world is what the page hands to run(). Our own code. */
(function(root){
'use strict';
const TICK=1000/18.2,X=[10,45,81,117,153,189],FACES=X.map((x,i)=>[x,150,32,32,'F'+(i+1)]),VIEW=[8,8,216,132];
/* where one, two or three stand, and where a splash lands on each */
const AT=[[],[-5],[31,-36],[-5,-67,58]],SPLASH=[102,36,161];
const ICONS=[[0,235,75,'F'],[2,260,75,'C'],[4,286,75,'A'],[6,235,96,'U'],[8,260,96,'R'],[10,286,96,'B'],[12,235,117,'O'],[14,260,117,'I'],[16,286,117,'Q'],
 [20,235,148,'ArrowLeft'],[22,260,148,0],[24,286,148,'ArrowRight'],[26,235,169,0],[28,260,169,0],[30,286,169,0]];
/* which splash each kind of harm makes on a hero: plain, magic, fire, electricity, cold, poison, energy */
const SPLAT=[0,6,1,2,3,4,5];
const QUICK=['Attack','Cast','Block','Run'];
function create(H){
 const s=H.screen,FR=root.XeenFightRules,W=(a,b)=>H.word(a,b),F=root.XeenProgram.fmt;let live=null;
 /* ---------- the picture ---------- */
 function clearView(){for(let y=VIEW[1];y<VIEW[1]+VIEW[3];y++){s.px.fill(0,y*320+8,y*320+224);s.mask.fill(0,y*320+8,y*320+224);}}
 function paint(st){const o=st.world,foes=st.foes,n=Math.min(3,foes.length),at=AT[n];clearView();
  for(const i of [1,2,0])if(i<n){const L=o.look(foes[i]);s.draw(L.file,L.frame,at[i],2,{box:VIEW,look:L.look,back:o.behind()});}
  for(const i of [1,2,0]){const h=i<n&&st.hits.get(foes[i]);if(h&&h.until>performance.now()){const k=h.dmg<10?11/16:h.dmg<100?1:2,c=s.sprite('charpow.icn'),f=c&&c.get(h.kind);if(f)s.draw('charpow.icn',h.kind,Math.round(SPLASH[i]+f.w/2-f.w*k/2),Math.round(73+f.h/2-f.h*k/2),{size:k,box:VIEW});}}
  H.ornaments(s,{});}
 function heroes(st){H.townScreen.faces();for(const [m,h] of st.hurt)if(h.until>performance.now()){const i=H.party().indexOf(m);if(i>=0)s.draw('charpow.icn',h.kind,X[i],150);}
  if(st.hero)H.townScreen.chosen(H.party().indexOf(st.hero));}
 function panel(st){for(const [f,x,y] of ICONS)s.draw('combat.icn',f,x,y);s.open(2);s.edge(2);
  const row=(i,y)=>{const f=st.foes[i];if(!f)return '';const max=f.st.hp;return F(W(y+'\x0c%2u%s','\n\x0b'+y+'\x0c%2u%s\x0cd'),f.hp>=max?15:f.hp<(max>>2)?32:9,f.name);};
  s.text(2,F(W('Combat%s','\r\x0c00\x03c\x0b000\t000\x02Combat%s%s%s\x01'),row(0,'020'),row(1,'030'),row(2,'040')));if(st.foes.length)s.draw('combat.icn',32,233,27+10*st.pick);}
 const BUTTONS=[...ICONS.filter(i=>i[3]).map(([f,x,y,k])=>[x,y,24,20,k]),[239,27,73,10,'1'],[239,37,73,10,'2'],[239,47,73,10,'3'],[109,137,13,10,'Tab'],...FACES];
 function draw(st){st.foes=st.last||st.world.foes().slice(0,3);if(st.pick>=st.foes.length)st.pick=0;paint(st);panel(st);heroes(st);s.setButtons(st.hero?BUTTONS:[]);s.show();}
 async function pause(st,ms){const end=performance.now()+ms;for(;;){draw(st);const left=end-performance.now();if(left<=0||!st.world.still())return;await new Promise(r=>setTimeout(r,Math.min(TICK*2,left)));}}
 /* ---------- blows ---------- */
 async function monsterGo(st,f,far){const o=st.world;if(f.held()||f.hp<=0)return true;if(!far)o.attackLook(f);o.voice(f);await pause(st,far?120:260);
  for(let a=0;a<Math.max(1,f.st.attacks|0);a++){const here=st.heroes(),T=FR.targets(f.st,here,H.rnd);if(!T.length)return false;
   for(const m of T){const B=o.strike(f,m,st.block.has(m));if(!B.length){H.fx(6);continue;}for(const b of B)st.hurt.set(m,{kind:SPLAT[b.kind|0]|0,until:performance.now()+320});}
   await pause(st,180);if(o.fallen())return true;}
  return true;}
 /* those hit show it, the fallen for the last time */
 async function struck(st,L,kind,glow){if(glow!==undefined)for(const [f] of L)st.world.glow(f,glow);const foes=st.foes.slice(),gone=L.some(([f])=>f.hp<=0),ms=L.length?270:160;for(const [f,d] of L)if(d>0){st.world.hurtLook(f,ms);st.hits.set(f,{kind,dmg:d,until:performance.now()+ms});}
  st.last=gone?foes:null;await pause(st,ms);st.last=null;}
 async function heroGo(st,m,k){const o=st.world,f=st.foes[st.pick];
  if(k==='F'){k=['A','C','B','R'][m.quickDo|0];if(k==='C'){const q=H.ready(m);if(!q||H.cannotPay(m,q.name))k='A';else return spell(st,m,q.name,f);}}
  if(k==='A'){if(!f)return false;const d=o.hit(m,f);await struck(st,d?[[f,d]]:[],0);return true;}
  if(k==='B'){st.block.add(m);return true;}
  if(k==='R'){if(H.rnd(1,100)<o.runChance()){st.out.add(m);o.ran(m);}return true;}
  if(k==='C'){const r=await H.magicScreen.cast(H.party().indexOf(m),{fight:true});if(!r)return false;return spell(st,m,r.spell,f);}
  if(k==='U'){const r=await H.heroScreen.items(H.party().indexOf(m),'fight');if(!r||!r.use)return false;const r2=await o.use(m,r.g,f);if(Array.isArray(r2))await struck(st,r2,o.kindOf,o.harm);return !!r2;}
  return false;}
 async function spell(st,m,n,f){const r=await st.world.cast(m,n,f);if(Array.isArray(r))await struck(st,r,st.world.kindOf|0,st.world.harm|0);return !!r;}
 /* what a hero does on F. N goes to the next, Escape is done */
 async function options(st,m){s.open(10);for(;;){s.text(10,F(W('QuickFight Options','\r\x0cd\x03c\x0b000\t000QuickFight Options\n\n%s\x03l\n\nCurrent\x03r\n\t000%s\x02\x03c\x0b122\t021\x0c37N\x0c04ext\t060Exit\x01'),m.name,QUICK[m.quickDo|0]));s.draw('train.icn',0,281,108);s.draw('train.icn',2,242,108);
   s.setButtons([[281,108,24,20,'Escape'],[242,108,24,20,'N'],...FACES]);H.townScreen.faces();H.townScreen.chosen(H.party().indexOf(m));s.show();const k=await s.key();if(k===null||k==='Escape'||k==='Enter')break;if(k==='N'||k==='T')m.quickDo=((m.quickDo|0)+1)%4;const f=/^F([1-6])$/.exec(k);if(f&&H.party()[f[1]-1])m=H.party()[f[1]-1];}
  s.close(10);}
 /* ---------- a whole fight. Gives 'won', 'fled' or 'fallen' ---------- */
 async function run(world){const st=live={world,pick:0,hero:null,hits:new Map(),hurt:new Map(),block:new Set(),out:new Set(),acted:new Set(),foes:[]};st.heroes=()=>H.party().filter(m=>!st.out.has(m));world.fighting=st.heroes;
  s.start();s.setButtons([]);let end='';
  const next=()=>{const L=[...st.heroes().map(m=>({m,hero:true,speed:H.stat(m,4)})),...world.foes().slice(0,3).map(f=>({f,key:f.sp,speed:f.st.speed|0}))];return FR.order(L).find(x=>!st.acted.has(x.hero?x.m:x.key)&&(!x.hero||H.able(x.m)));};
  try{while(!end&&world.still()){
    draw(st);
    if(world.fallen()){end='fallen';break;}
    if(world.fallen(st.heroes())){end='fled';break;}   /* (game) whoever did not get away lies there: the fight is over (24f7:1201 in Swords' program) */
    if(!world.foes().length){await world.pass(1);if(!world.foes().length){end='won';break;}}
    const x=next();
    if(!x){st.acted.clear();st.block.clear();const shots=await world.round();for(const f of shots)if(!await monsterGo(st,f,true)){end='down';break;}continue;}
    if(!x.hero){st.acted.add(x.key);st.hero=null;if(!await monsterGo(st,x.f))end='down';continue;}
    st.hero=x.m;let idle=0;
    for(;;){draw(st);const k=await s.key(TICK*3);if(!world.still())break;if(k===null){if(++idle===5&&st.foes[st.pick])H.fx(st.foes[st.pick].st.growl);continue;}
     const f=/^F([1-6])$/.exec(k);
     if(/^[123]$/.test(k)){if(st.foes[k-1])st.pick=k-1;continue;}
     if(k==='ArrowLeft'||k==='ArrowRight'){await world.turn(k==='ArrowLeft'?-1:1);const shots=await world.round();for(const q of shots)if(!await monsterGo(st,q,true)){end='down';break;}if(end||world.fallen()||!world.foes().length)break;continue;}
     if(f){if(H.party()[f[1]-1])await H.heroScreen.sheet(f[1]-1);continue;}
     if(k==='O'){await options(st,x.m);continue;}if(k==='I'){await H.heroScreen.info();continue;}if(k==='Q'){await H.heroScreen.quick();continue;}
     if(k==='Tab'){const r=await H.heroScreen.panel();if(r){end=r;break;}continue;}
     if(/^[FACURB]$/.test(k)&&await heroGo(st,x.m,k)){st.acted.add(x.m);break;}}
    st.hero=null;}
   if(end==='down')end=st.out.size?'fled':'fallen';}
  finally{live=null;world.fighting=null;s.close(2);s.setButtons([]);s.stop();}
  return {end,left:H.party().filter(m=>!st.out.has(m)),ran:[...st.out]};}
 /* ---------- monsters who shoot at a party that is not in a fight ---------- */
 async function shots(world,list){const st={world,pick:0,hero:null,hits:new Map(),hurt:new Map(),block:new Set(),out:new Set(),foes:[]};st.heroes=()=>H.party();s.start();
  const show=async ms=>{s.wipe();for(const [m,h] of st.hurt){const i=H.party().indexOf(m);if(h.until>performance.now()&&i>=0){H.townScreen.faces();break;}}for(const [m,h] of st.hurt){const i=H.party().indexOf(m);if(h.until>performance.now()&&i>=0)s.draw('charpow.icn',h.kind,X[i],150);}s.show();await new Promise(r=>setTimeout(r,ms));};
  try{for(const f of list){if(!world.still())break;world.voice(f);await show(150);
    for(let a=0;a<Math.max(1,f.st.attacks|0);a++){const T=FR.targets(f.st,H.party(),H.rnd);if(!T.length)return false;for(const m of T)for(const b of world.strike(f,m,false))st.hurt.set(m,{kind:SPLAT[b.kind|0]|0,until:performance.now()+320});await show(220);}
    if(world.fallen())return false;}}finally{s.stop();}return true;}
 /* harm outside a fight: a splash of its kind over each face it struck */
 async function splash(L){L=L.map(([m,k])=>[H.party().indexOf(m),SPLAT[k]|0]).filter(([i])=>i>=0);if(!L.length)return;s.start();try{s.wipe();H.townScreen.faces();for(const [i,k] of L)s.draw('charpow.icn',k,X[i],150);s.show();await new Promise(r=>setTimeout(r,220));}finally{s.stop();}}
 /* ---------- "The Party Found": gold and gems, then each thing with the hero who takes it ---------- */
 async function found(L,first){if(L.gold||L.gems)H.fx(54);s.start();s.open(10);s.text(10,'\r\x0cd'+F(W('The Party Found:','\x03cThe Party Found:\n\n\x03r\t000%lu Gold\n%lu Gems'),L.gold||0,L.gems||0));s.show();
  const room=(cat)=>FR.finder(H.party(),cat,first);let lost=false;
  const hold=ms=>s.key(ms);
  for(const cat of ['weapons','armour','jewellery','other'])for(const g of L.items.filter(x=>x.cat===cat)){const i=room(cat);if(i<0){lost=true;continue;}const m=H.party()[i];m.gear=m.gear||[];m.gear.push(Object.assign({},g,{worn:0}));
    H.fx(20);s.text(10,W('04077\n','\x03l\x0b060\t000'+'\x04077\n'.repeat(5)+'\x04077'));s.show();await hold(60);s.text(10,F(W('%s found: %s','\x0b060\t000\x03c%s found: %s'),m.name,H.baseName(g)));s.show();await hold(1100);}
  for(const v of L.special||[]){H.fx(20);const i=Math.max(0,H.party().findIndex(m=>H.able(m)));s.text(10,'\x03l\x0b060\t000'+'\x04077\n'.repeat(5)+'\x04077');s.text(10,F(W('%s found: %s','\x0b060\t000\x03c%s found: %s'),H.party()[i].name,'\x0c04 * \x0cd'+v));s.show();await hold(1100);}
  if(lost){s.text(10,W('Warning!  BackPacks Full','\x0b007\x0c12Warning!  BackPacks Full!\x0cd\nPress a Key'));}
  s.text(10,W('37Hit a key','\x03l\x0b120\t000\x04077\x03c\x0c37Hit a key\x0cd'));s.setButtons([]);s.show();await s.anyKey();s.close(10);s.stop();return !lost;}
 return {run,shots,splash,found,redraw:()=>live&&draw(live),get on(){return !!live;},get state(){return live;}};}
root.XeenFightScreen={create};
})(window);
