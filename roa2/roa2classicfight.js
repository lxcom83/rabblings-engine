/* Star Trail's own battle screen, for the Classic view: the whole field on one 320 x 200 picture, the fighter whose turn
   it is at the top left, whoever is pointed at or struck at the bottom left, the original's brown menus, its damage star
   and line of commentary, and the Computer Combat window with its shadow fighters. The Rabblings battle screen
   (roa2hud.js) is a separate thing and untouched: this one takes over when Options, Combat is set to the original.

   Places, colours, words and timing were measured from the original in DOSBox (24 Dec 2026, CD version, the ambush
   FST000 on the road from Kvirasim); roa2/FORMATS.md, "The battle screen", lists them. What was not seen there is marked
   OUR READING. All pictures and words come from the player's own STAR.DAT. The rules are roa2battle.js. It uses the game
   page's own state (roa2lab.html) and the boxes of roa2classic.js, so it is loaded after both. */
(function(){
'use strict';
const S=ROA2BATTLE,C=CL.kit,txt=C.txt,fillIn=C.fillIn;
const WHITE=[255,255,255],RED=[255,0,0],GREEN=[0,255,0],YELLOW=[255,255,0],BLUE=[0,0,255],GREY=[81,81,81],DARKGREEN=[20,81,4],DARKRED=[162,20,4];
// the damage star's colours, as filmed; the armour's was not seen, only read about (the manual: light red). A fumble is
// BLUE there, and our rules have none yet
const STAR_COL={hero:RED,monster:GREEN,parry:YELLOW,miss:[8,32,125],armour:[255,138,138]};
// time: one picture of a figure's film is 4/30 of a second (most walk three to a square); the star and its line stay about a second
const STEP=1000*4/30,SHOW=970,FILM=1000/6;
const F={mode:null,u:null,at:null,near:null,show:null,win:null,pic:null,life:new Map(),auto:null,raf:0,run:0,pick:null,last:new Map()};
const on=()=>!!battle&&F.b===battle&&!$('battle').hidden;
const G=S.GRID,cellOf=(c,r)=>c>=0&&r>=0&&c<G.columns&&r<G.rows?battle.field.cells[r*G.columns+c]:S.OFF_FIELD;
const unitAt=(c,r)=>battle.units.find(u=>u.column===c&&u.row===r&&S.alive(battle,u))||null;
const itemName=x=>((rules.items[x.item-1]||{}).name||'item')+(x.broken?' (broken)':'');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const quick=()=>{const v=SET.aspeed||'normal';return v==='off'?0:v==='faster'?2.5:v==='fast'?1.6:v==='slow'?.65:1;};
const idle=async run=>{while(F.run===run&&ROA2ANIM.busy)await wait(15);};
const screen=()=>{if(!PS)PS=ROA2SCREEN.make(star);return PS;};

// ---------- on the ground, under the figures ----------
// an outline square, two pixels to a step as in the original: n 5 is the full square (22 x 11), n 4 the red ones (18 x 9)
function square(bx,c,r,n,col){const p=S.screenOf(c,r),x=p.x-1,y=p.y;bx.fillStyle='rgb('+col+')';
  for(let k=-n;k<=n;k++){const d=2*(n-Math.abs(k));bx.fillRect(x-d,y+k,2,1);bx.fillRect(x+d,y+k,2,1);}}
function lineTo(a,b){const out=[],n=Math.max(Math.abs(b.c-a.c),Math.abs(b.r-a.r));for(let k=1;k<=n;k++)out.push({c:Math.round(a.c+(b.c-a.c)*k/n),r:Math.round(a.r+(b.r-a.r)*k/n)});return out;}
function ground(bx){if(!battle||F.win)return;const u=F.u,busy=ROA2ANIM.busy,sh=F.show;
  if(F.near&&!busy)for(const q of F.near)square(bx,q.c,q.r,4,RED);
  if(u&&!busy||sh&&sh.who&&!sh.walk){const w=busy?sh.who:u,v=ROA2ANIM.visual(w);if(S.alive(battle,w)||v)square(bx,v?v.c:w.column,v?v.r:w.row,5,YELLOW);}
  if(busy){if(sh&&sh.mark){const v=ROA2ANIM.visual(sh.mark);square(bx,v?v.c:sh.mark.column,v?v.r:sh.mark.row,5,BLUE);}return;}
  if(F.at&&F.mode){if(F.mode.line&&u)for(const q of lineTo({c:u.column,r:u.row},F.at))square(bx,q.c,q.r,5,BLUE);else square(bx,F.at.c,F.at.r,5,BLUE);}}

// ---------- over the picture ----------
const hurt=u=>u.life>0?F.lifeOf(u)<u.lifeMax/3:true;   // the wounded faces (CHEADS2.NVF) show below about a third (OUR READING: 8 of 36 did, 17 of 36 did not)
F.lifeOf=u=>{const v=F.life.get(u.id);return v&&ROA2ANIM.busy?v.life:Math.max(0,u.life);};
F.astralOf=u=>{const v=F.life.get(u.id);return v&&ROA2ANIM.busy?v.astral:Math.max(0,u.astral||0);};
function headOf(u){const k=u.hero&&u.hero.picture;if(k==null)return null;const n=pics2(hurt(u)).length;return n?pics2(hurt(u))[((k%n)+n)%n]:null;}
const pics2=bad=>{const a=C.pics(bad?'CHEADS2.NVF':'CHEADS.NVF');return a.length?a:C.pics('CHEADS.NVF');};
const figPics=new WeakMap(),pixels=c=>{if(!figPics.has(c)){const d=c.getContext('2d').getImageData(0,0,c.width,c.height);figPics.set(c,{w:c.width,h:c.height,rgba:d.data});}return figPics.get(c);};
function figure(u){const set=figures(u.figure);if(!set)return null;const v=ROA2ANIM.visual(u),q=S.pose(set,u,'stand',v?v.facing:u.facing),c=q&&q.frames[0]&&q.frames[0].c;if(!c)return null;
  return pixels(c);}
// what flies, from FIGHTDIV.ACE, one picture for each facing: arrows 204, knives and stars 241, spears 245; a spell's spark is 239
const MISSILE={4:204,5:241,6:245};
function frameBox(g,x,y,w,h){g.fill(x,y,w,h,[0,0,0]);g.fill(x,y,w,1,RED);g.fill(x,y+h-1,w,1,RED);g.fill(x,y,1,h,RED);g.fill(x+w-1,y,1,h,RED);}
// a fighter's picture: heroes their portrait with a green bar for life and a red one for astral points, others their figure
function fighter(g,u,low){const hero=u.monster==null&&u.hero,h=hero?34:42,y=low?191-h:9;
  g.text(u.name,1,low?192:1,WHITE);frameBox(g,1,y,34,h);
  if(hero){g.fill(36,y,3,33,[0,0,0]);g.fill(40,y,3,33,[0,0,0]);const p=headOf(u);if(p)g.put(p,2,y+1);const bar=(x,v,m,col,dim)=>{const n=m>0?Math.max(0,Math.min(31,Math.round(31*v/m))):0;g.fill(x,y+32-n,3,1,dim);if(n)g.fill(x,y+33-n,3,n,col);};
    bar(36,F.lifeOf(u),u.lifeMax,GREEN,DARKGREEN);if(u.astralMax)bar(40,F.astralOf(u),u.astralMax,RED,DARKRED);return;}
  const p=figure(u);if(!p)return;const W=Math.min(32,p.w),H=Math.min(40,p.h),sx=(p.w-W)>>1,o=new Uint8ClampedArray(W*H*4);
  for(let j=0;j<H;j++)o.set(p.rgba.subarray((j*p.w+sx)*4,(j*p.w+sx+W)*4),j*W*4);g.put({w:W,h:H,rgba:o},2+((32-W)>>1),y+1+40-H);}
// the damage star, corner by corner as measured (x 8-83, y 146-194)
const CORNERS=[[8,146],[42,163],[45,157.5],[49,162.5],[68.5,151.5],[61,168],[65.5,170],[62.5,172],[83.5,194.5],[49,178],[46,182.5],[42,178],[22.5,189],[30.5,172.5],[25.5,170],[29,167]];
function starShape(g,col){for(let y=146;y<=194;y++){const X=[];for(let i=0;i<CORNERS.length;i++){const a=CORNERS[i],b=CORNERS[(i+1)%CORNERS.length];if((a[1]<=y)===(b[1]<=y))continue;X.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));}
    X.sort((p,q)=>p-q);for(let i=0;i+1<X.length;i+=2){const p=Math.round(X[i]),q=Math.round(X[i+1]);g.fill(p,y,Math.max(1,q-p+1),1,col);}}}
function over(g){if(F.pic){g.put(F.pic,0,0);if(CL.m)CL.draw(g);return;}
  if(F.win){windowPic(g);if(CL.m)CL.draw(g);return;}
  const sh=F.show,busy=ROA2ANIM.busy,who=busy&&sh?sh.who:F.u||battle.over&&F.was;if(who){F.was=who;fighter(g,who,false);}
  if(busy&&sh){if(sh.star){starShape(g,sh.star);if(sh.num!=null)g.text(String(sh.num),42,167,WHITE);}else if(sh.target)fighter(g,sh.target,true);
    if(sh.text)g.text(sh.text,1,192,WHITE,318);
    if(sh.flies){const [id,c,r]=sh.flies,q=(battleFx()||[]).find(x=>x.id===id),f=q&&q.frames[0],at=S.screenOf(c,r);if(f)g.put(pixels(f.c),at.x+q.x+f.x,at.y+q.y+f.y);}}
  else if(F.mode&&F.at){const t=F.mode.move?null:unitAt(F.at.c,F.at.r);if(t)fighter(g,t,true);if(F.mode.note)g.text(F.mode.note(F.at.c,F.at.r),1,192,WHITE,318);}
  if(CL.m)CL.draw(g);
}

// ---------- the Computer Combat window ----------
// FI_CBACK.NVF at 54,45; two shadow fighters over it (FI_CALC.ACE while it goes on, FI_DEAD1 when the heroes win,
// FI_DEAD2 when they fall); the heroes' small heads along the top, 28 apart, with their bars; the monsters' life below
const films2=new Map();
function shadow(name){if(!films2.has(name)){let v=null;try{const a=S.readACE(star.get(name)),s=a.sequences[0];v=s.frames.map(f=>{const o=new Uint8ClampedArray(f.w*f.h*4);for(let i=0;i<f.w*f.h;i++)if(f.pixels[i])o[4*i+3]=255;return {x:f.x,y:f.y,w:f.w,h:f.h,rgba:o};});}catch(e){}films2.set(name,v);}return films2.get(name);}
const small=new WeakMap();
function half(p,n){if(!p)return null;if(!small.has(p)){const o=new Uint8ClampedArray(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const s=(Math.floor((y+.99)*p.h/n)*p.w+Math.floor((x+.99)*p.w/n))*4;for(let k=0;k<4;k++)o[(y*n+x)*4+k]=p.rgba[s+k];}small.set(p,{w:n,h:n,rgba:o});}return small.get(p);}
// a creature on the player's side has no portrait: the top of its figure stands in (ours)
const busts=new WeakMap();function bust(u){const p=figure(u);if(!p)return null;if(!busts.has(p)){const n=Math.min(p.w,p.h);busts.set(p,{w:p.w,h:n,rgba:p.rgba.slice(0,p.w*n*4)});}return busts.get(p);}
function windowPic(g){const w=F.win,b=battle;g.clear();const back=C.pics('FI_CBACK.NVF')[0];if(back)g.put(back,w.x,w.y);
  const f=shadow(w.film);if(f&&f.length){const q=f[Math.min(f.length-1,w.loop?w.i%f.length:w.i)];if(q&&q.w)g.put(q,w.fx+q.x,w.fy+q.y);}
  w.party.forEach((u,j)=>{const x=63+28*j,box=(p,y)=>{g.fill(x,y,18,18,GREY);g.fill(x+1,y+1,16,16,[0,0,0]);if(p)g.put(p,x+1,y+1);};
    box(half(u.hero?headOf(u):bust(u),16),25);const gone=!b.units.includes(u);
    if(u.life<=0)box(half(C.pics('CHEADS.NVF')[123],16),6);else if(!S.alive(b,u)||u.status||gone)box(half(screen().gfx.icons[2],16),6);   // dead: a skull; out of it: a figure crossed out
    const bar=(bx,v,m,col,dim)=>{if(!(m>0))return;const n=Math.max(0,Math.min(36,Math.round(36*Math.max(0,v)/m)));g.fill(bx,42-n,3,1,dim);if(n)g.fill(bx,43-n,3,n,col);};
    bar(x+19,u.life,u.lifeMax,GREEN,DARKGREEN);if(u.astralMax)bar(x+23,u.astral,u.astralMax,RED,DARKRED);});
  const m=b.units.filter(u=>u.side==='monsters'),now=m.reduce((a,u)=>a+Math.max(0,u.life),0),n=Math.round(200*now/Math.max(1,w.most));if(n)g.fill(64,160,n,6,GREEN);
  const a=m.reduce((s,u)=>s+Math.max(0,u.astral||0),0),am=m.reduce((s,u)=>s+(u.astralMax||0),0);if(am&&a)g.fill(64,167,Math.round(200*a/am),3,RED);}   // (the manual's red line; not seen: OUR READING)
// yes, no, or back (null)
async function magic(u){const i=await CL.list(txt('FIGHT',47),[C.fix(txt('GLOBLTXT',446)),C.fix(txt('GLOBLTXT',447))],place(u));return i<0?null:i===0;}
async function computerCombat(run){const b=battle,m=await magic();if(m==null||F.run!==run)return;b.noMagic=!m;
  const w=F.win={x:54,y:45,fx:62,fy:52,film:'FI_CALC.ACE',loop:true,i:0,t:performance.now(),party:b.units.filter(u=>b.instant?S.own(u):u.monster==null),most:b.units.concat(b.waiting||[]).filter(u=>u.side==='monsters').reduce((a,u)=>a+u.lifeMax,0)};
  w.party.sort((p,q)=>+p.id.slice(1)-+q.id.slice(1));w.party.splice(7);let stop=false;F.break=()=>{stop=true;};F.u=null;
  const len=()=>(shadow(w.film)||[]).length;
  b.quick=true;while(F.run===run&&!stop&&(!b.over||w.i<len()-1)){await wait(FILM/3);w.i=Math.floor((performance.now()-w.t)/FILM);
    for(let k=0;k<4&&!b.over;k++){const u=S.current(b);if(!u)S.newRound(b);else{S.autoTurn(b,u);b.acted.add(u.id);}}}
  b.quick=false;
  if(F.run===run&&!stop){w.film=b.over==='party'?'FI_DEAD1.ACE':'FI_DEAD2.ACE';w.loop=false;w.t=performance.now();w.i=0;
    while(F.run===run&&!stop&&w.i<len()+6){await wait(30);w.i=Math.floor((performance.now()-w.t)/FILM);}}
  if(F.run!==run)return;F.win=null;F.break=null;b.noMagic=false;b.ev.length=0;F.life.clear();bsel=null;}

// ---------- the menus ----------
// the box stands on the side the fighter is not on (measured: up to x 319 with its middle at y 70, or from x 0 with its middle at y 130)
function place(u){u=u||F.u;const p=u?S.screenOf(u.column,u.row):{x:0};return p.x<160?{edge:319,at:[0,70]}:{edge:-1,at:[0,130]};}
const words=t=>{const [a,b]=String(t).split('~');return [C.fix(a).trim(),b?b.trim():''];};
async function menu(title,rows,u){const list=rows.filter(Boolean),i=await CL.list(title,list.map(r=>words(r.t)[0]),{...place(u),costs:list.map(r=>words(r.t)[1]),off:list.map(r=>!!r.off)});return i<0?null:list[i].id;}
const asks=u=>fillIn(txt('FIGHT',18),S.mpOf(battle,u));   // the same question stands over every one of these menus
const say=(t,u)=>CL.say(t,place(u));
const caster=u=>!!(u.astralMax&&battle.S&&battle.S.castable(battle,u,S.spellsOf(battle,u)).length);
const enough=async(u,what)=>{if(S.canPay(battle,u,what))return true;await say(fillIn(txt('FIGHT',17),u.name),u);return false;};
const inHand=u=>(u.items||[]).find(x=>x.slot===S.LEFT_HAND);
const usable=u=>{const x=inHand(u);return x&&S.POTIONS[itemName(x)]?x:null;};
const pack=u=>(u.items||[]).filter(x=>x.slot>=ROA2CHARS.PACK_FIRST);
const isWeapon=x=>ROA2CHARS.wornSlot(rules.items[x.item-1])===ROA2CHARS.WEAPON_SLOT;

// point at a square: resolves with {c,r} or null (Escape, right click)
function pick(mode){return new Promise(res=>{F.mode=mode;F.at=F.at&&mode.keep?F.at:{c:F.u.column,r:F.u.row};F.pick=v=>{F.pick=null;F.mode=null;res(v);};});}
async function move(u,run){const b=battle,far=S.reach(b,u,999),mp=()=>S.mpOf(b,u),key=(c,r)=>r*G.columns+c;
  // stepping off the field: the edge square next to it, one step more
  const exit=(c,r)=>{if(b.noFlee||cellOf(c,r)!==S.OFF_FIELD)return null;let best=null;for(const [x,y] of [[0,1],[0,-1],[1,0],[-1,0]]){const q=far.get(key(c+x,r+y));if(q&&q.c===c+x&&q.r===r+y&&(!best||q.d<best.d))best=q;}return best;};
  const note=(c,r)=>{const e=exit(c,r);if(e)return C.fix(txt('FIGHT',e.d+1<=mp()?13:32));if(cellOf(c,r)===S.OFF_FIELD)return C.fix(txt('FIGHT',42));const q=c>=0&&c<G.columns&&far.get(key(c,r));
    return !q?C.fix(txt('FIGHT',30)):q.d>mp()?C.fix(txt('FIGHT',32)):fillIn(txt('FIGHT',12),q.d);};
  const at=await pick({move:true,note});if(!at||F.run!==run)return;
  const e=exit(at.c,at.r);if(e&&e.d+1<=mp()){if(await C.yesNo(txt('FIGHT',35),place(u))&&F.run===run){act(()=>{if(e.d)S.moveTo(b,u,e.c,e.r);if(S.alive(b,u))S.flee(b,u);});}return;}
  let q=cellOf(at.c,at.r)===S.OFF_FIELD?e:far.get(key(at.c,at.r));if(!q||!q.d)return;while(q&&q.d>mp())q=far.get(q.from);   // too far: as near as the points allow
  if(q&&q.d)act(()=>{S.moveTo(b,u,q.c,q.r);F.near=null;if(S.mpOf(b,u)<=0)b.acted.add(u.id);});}
async function strikeAt(u,run){const b=battle;if(!await enough(u,'attack'))return;const at=await pick({line:!!u.missile});if(!at||F.run!==run)return;const t=unitAt(at.c,at.r);
  if(!t||t.side===u.side&&!t.turned)return;attackOn(u,t);}
function attackOn(u,t){const b=battle;if(S.foesNextTo(b,u).includes(t)){F.last.set(u.id,{k:'attack',t:t.id});F.near=null;act(()=>S.attack(b,u,t));}
  else if(S.canShoot(b,u,t)){F.last.set(u.id,{k:'attack',t:t.id});F.near=null;act(()=>S.shoot(b,u,t));}
  else F.near=[[0,1],[0,-1],[1,0],[-1,0]].map(([x,y])=>({c:t.column+x,r:t.row+y})).filter(q=>cellOf(q.c,q.r)===0&&!unitAt(q.c,q.r));}   // too far off: the squares to strike from
async function cast(u,run){const b=battle;if(!await enough(u,'cast'))return;const all=S.spellsOf(b,u),can=b.S.castable(b,u,all),groups=Array.from({length:12},(_,i)=>i);
  for(;;){const g=await CL.list(txt('GLOBLTXT',263),groups.map(i=>C.fix(txt('GLOBLTXT',219+i))),{...place(u),off:groups.map(i=>!can.some(s=>groupOf(s)===i))});if(g<0||F.run!==run)return;
    const list=all.filter(s=>groupOf(s)===g),k=await CL.list(txt('GLOBLTXT',346),list.map(s=>s.name),{...place(u),off:list.map(s=>!can.includes(s))});if(F.run!==run)return;if(k<0)continue;
    await castAt(u,list[k],await pick({line:true,spell:list[k]}),run);return;}}
// the twelve groups in the program's order, by the number of each one's first spell (the printed list, PRINTER.LTX, agrees)
const FIRST=[1,6,18,24,27,33,38,45,49,58,60,76],groupOf=s=>{let g=0;while(g<11&&s.id>=FIRST[g+1])g++;return g;};
async function castAt(u,s,at,run){const b=battle;if(!at||F.run!==run)return;const t=b.units.find(x=>x.column===at.c&&x.row===at.r&&b.S.canTarget(b,u,s,x));
  if(!t){const v=unitAt(at.c,at.r);await say(txt('FIGHT',!v?4:v.side==='party'?5:6),u);return;}
  F.last.set(u.id,{k:'cast',spell:s.id,t:t.id});F.near=null;act(()=>{if(S.castSpell(b,u,s,t)!=null)b.acted.add(u.id);});}
async function items(u,run){const use=usable(u),id=await menu(asks(u),[{id:'use',t:use?fillIn(txt('FIGHT',92).replace('~','\u0001'),itemName(use)).replace('\u0001','~'):txt('FIGHT',23),off:!use},{id:'drop',t:txt('FIGHT',40)},{id:'change',t:txt('FIGHT',16)}],u);
  if(!id||F.run!==run)return;const b=battle;
  if(id==='use'){if(await enough(u,'item')&&F.run===run)act(()=>S.useItem(b,u,use,itemName(use)));return;}
  if(id==='drop'){const l=u.items||[];if(!l.length){await say(fillIn(txt('FIGHT',59),u.name),u);return;}if(!await enough(u,'drop'))return;const k=await CL.list(txt('FIGHT',41),l.map(itemName),place(u));if(k<0||F.run!==run)return;
    const x=l[k];l.splice(k,1);(b.dropped||(b.dropped=[])).push({hero:u.name,x});b.mp.set(u.id,S.mpOf(b,u)-S.MP_COST.drop);if(x.slot<ROA2CHARS.PACK_FIRST)ROA2HUD.refit(u);spent(u);return;}
  if(!await enough(u,'exchange'))return;const l=pack(u),held=inHand(u);if(!l.length){await say(fillIn(txt('FIGHT',59),u.name),u);return;}
  const k=await CL.list(held?fillIn(txt('FIGHT',31),u.name,itemName(held)):fillIn(txt('FIGHT',48),u.name),l.map(itemName),place(u));if(k<0||F.run!==run)return;S.exchangeItem(b,u,l[k]);spent(u);}
async function options(u,run){const id=await menu(asks(u),[{id:'values',t:txt('FIGHT',26)},{id:'mode',t:txt('FIGHT',93)}],u);if(!id||F.run!==run)return;
  if(id==='values'){const d=u.damage||{count:0,sides:6,plus:0},cls=u.hero?(ROA2CHARS.describeHero(u.hero,rules)||{}).class||'':'';
    await CL.say(fillIn(txt('FIGHT',0),u.name,cls,u.hero?u.hero.level:(monsters[u.monster-1]||{}).level||1,u.attack,u.parry,u.armour,u.weapon,d.plus+d.count,d.plus+d.count*(d.sides||6),Math.max(0,u.life),u.lifeMax,u.astral||0,u.astralMax||0,'',''),{...place(u),wide:5,raw:true});return;}
  const M=['normal','aggressive','careful'],L=[54,53,55].map(n=>C.fix(txt('FIGHT',n))),k=await CL.list(fillIn(txt('FIGHT',52),L[Math.max(0,M.indexOf(u.mode||'normal'))]),L,place(u));if(k>=0)u.mode=M[k];}
async function weapon(u,run){if(!await enough(u,'weapon'))return;const b=battle,l=pack(u).filter(isWeapon),k=await CL.list(fillIn(txt('FIGHT',2),u.name,'the '+(u.weapon||'weapon').replace(/ \(lab stand-in\)/,'')),[...l.map(itemName),'empty hand'],{...place(u),wide:8});if(k<0||F.run!==run)return;
  if(k<l.length){const r=ROA2CHARS.wear(u.hero||u,l[k].slot,rules.items);if(!r.ok){await say(r.why,u);return;}}
  else{const x=u.items.find(q=>q.slot===ROA2CHARS.WEAPON_SLOT);if(!x)return;const s=ROA2CHARS.freePackSlot(u);if(s<0){await say(fillIn(txt('FIGHT',1),u.name),u);return;}x.slot=s;}
  ROA2HUD.refit(u);b.mp.set(u.id,S.mpOf(b,u)-S.MP_COST.weapon);b.log.push([b.round,u.name,'takes the '+(u.weapon||'weapon'),null]);spent(u);}
const spent=u=>{if(S.mpOf(battle,u)<=0)battle.acted.add(u.id);};
async function computer(u,run){const id=await menu(txt('FIGHT',62),[{id:'one',t:txt('FIGHT',63)},{id:'all',t:txt('FIGHT',64)},{id:'window',t:txt('FIGHT',65)}],u);if(!id||F.run!==run)return;
  if(id==='window'){await computerCombat(run);return;}
  const m=await magic(u);if(m==null||F.run!==run)return;battle.noMagic=!m;if(id==='all'){F.auto=true;F.break=()=>{F.auto=null;F.break=null;};}auto(u);}
const auto=u=>act(()=>{S.autoTurn(battle,u);battle.acted.add(u.id);});
function again(u,run){const a=F.last.get(u.id),b=battle;if(!a)return;const t=a.t&&b.units.find(x=>x.id===a.t);if(a.k==='guard'){act(()=>S.guard(b,u));return;}
  if(!t||!S.alive(b,t))return;if(a.k==='attack'&&S.canPay(b,u,'attack'))attackOn(u,t);else if(a.k==='cast'&&S.canPay(b,u,'cast'))return castAt(u,spellOf(u,a.spell),{c:t.column,r:t.row},run);}
async function turn(u,run){F.u=u;const b=battle;if(F.auto){auto(u);return;}b.noMagic=false;
  const id=await menu(asks(u),[{id:'move',t:txt('FIGHT',19)},{id:'attack',t:txt('FIGHT',20)},{id:'cast',t:txt('FIGHT',22),off:!caster(u)},{id:'items',t:txt('FIGHT',25),off:!u.items},{id:'options',t:txt('FIGHT',94)},{id:'quit',t:txt('FIGHT',45)},{id:'computer',t:txt('FIGHT',34)},{id:'weapon',t:txt('FIGHT',24),off:!u.items},{id:'guard',t:txt('FIGHT',21)},{id:'again',t:txt('FIGHT',27)}],u);
  if(!id||F.run!==run)return;
  if(id==='move')await move(u,run);else if(id==='attack')await strikeAt(u,run);else if(id==='cast')await cast(u,run);else if(id==='items')await items(u,run);else if(id==='options')await options(u,run);
  else if(id==='computer')await computer(u,run);else if(id==='weapon')await weapon(u,run);else if(id==='again')await again(u,run);
  else if(id==='guard'){F.last.set(u.id,{k:'guard'});act(()=>S.guard(b,u));}
  else if(id==='quit'&&await C.yesNo(txt('FIGHT',46),place(u))&&F.run===run)await reload();}
// back to the last saved game, as the original does; with none, the menu stays
async function reload(tell){if(battle.instant){stop();leaveBattle();return;}let ok=false;const t=localStorage.getItem(SAVE_KEY);try{ok=!!t&&goodSave(JSON.parse(t));}catch(e){}if(!ok){await (tell||say)(t?'The saved game cannot be read.':'There is no saved game yet.');return;}const b=battle;stop();if(b)b.onEnd=null;ROA2ANIM.stop();battle=null;$('battle').hidden=true;$('panel').style.display='';loadGame();}

// ---------- the course of the fight ----------
function act(fn){const b=battle,sn=ROA2ANIM.snap(b);keep();fn();ROA2ANIM.run(b,sn);}
const keep=()=>{F.life=new Map(battle.units.map(u=>[u.id,{life:Math.max(0,u.life),astral:Math.max(0,u.astral||0)}]));};
async function play(run){const b=battle;await wait(0);
  while(F.run===run&&!b.over){await idle(run);if(F.run!==run||b.over)break;
    const u=S.current(b);if(!u){S.newRound(b);F.near=null;continue;}
    if(u.status)S.tryRecover(b,u);
    if(S.own(u)&&!u.status){bsel=u;await turn(u,run);}else{bsel=null;F.u=null;auto(u);}}
  await idle(run);if(F.run!==run)return;F.u=null;await ending(b,run);if(F.run!==run)return;stop();leaveBattle();}
async function ending(b,run){F.auto=null;
  if(b.over==='monsters'){try{const a=S.readAIF(star.get('DEATH.AIF'));F.pic=screen().gfx.pic(a,a.palette,false);await pressed(run);}catch(e){}return;}
  if(b.over!=='party')return;
  await spoils(b,run);}
const pressed=run=>new Promise(res=>{F.pressed=()=>{F.pressed=null;res();};});
// what the fallen leave: the things one at a time, until the player has had enough (Escape), then the money. The boxes
// stand at the pointer again, as in the towns.
async function spoils(b,run){b.looted=true;if(!b.team)return;settleBattle(b);const left=b.fight.items.map(id=>({item:id,name:(rules.items[id-1]||{}).name||'item'}));
  // a finger gets a row to leave by, and a tap beside this box does nothing: the rest would be lost
  const touch=matchMedia('(pointer:coarse)').matches;while(left.length){const k=await CL.list(txt('FIGHT',14),[...left.map(x=>x.name),...(touch?['Leave the rest']:[])],{wide:8,stay:touch});if(F.run!==run)return;if(k<0||k>=left.length)break;const h=b.team.find(q=>q.life>0&&ROA2CHARS.freePackSlot(q)>=0);
    if(!h){await CL.say(fillIn(txt('GLOBLTXT',232),left[k].name).split('.')[0]+'.');break;}
    h.items.push({slot:ROA2CHARS.freePackSlot(h),item:left[k].item,extra:0});left.splice(k,1);}
  if(F.run!==run)return;const m=b.fight.money,sum=m.ducats*100+m.silver*10+m.copper;if(!sum)return;
  ROA2TOWNS.earn(b.team,sum);await CL.say(fillIn(txt('FIGHT',15),Math.floor(sum/100)+'D '+Math.floor(sum%100/10)+'S '+sum%10+'B'));}
function start(){F.run++;F.mode=F.u=F.was=F.at=F.near=F.show=F.win=F.pic=F.auto=F.break=F.pick=null;F.last.clear();F.life.clear();
  F.keepM=CL.m;CL.m=null;screen();F.b=battle;
  document.body.classList.add('oldfight');$('battle').classList.add('old');SND.battle();keep();const run=F.run;loop(run);guarded(run);}
// a fault in one turn is reported and the fight goes on; after a few it is ended rather than left stuck
async function guarded(run){for(let k=0;k<5&&F.run===run;k++){try{await play(run);return;}catch(e){console.error('battle',e);ROA2ANIM.stop();CL.m=null;F.mode=F.pick=F.win=F.show=null;const u=battle&&S.current(battle);if(u)battle.acted.add(u.id);}}
  if(F.run===run&&battle){stop();leaveBattle();}}
function stop(){F.run++;F.b=null;cancelAnimationFrame(F.raf);F.show=F.win=F.pic=F.mode=F.pick=F.pressed=F.break=null;CL.m=F.keepM||null;F.keepM=null;document.body.classList.remove('oldfight');$('battle').classList.remove('old');}
let lastDraw=0;function loop(run){const t=performance.now();if(F.run!==run)return;
  if(SET.fight==='r'&&!ROA2ANIM.busy&&battle&&!battle.over){stop();bsel=null;drawBattle();proceed();return;}   // changed to the Rabblings screen in the middle of a fight
  if(t-lastDraw>30){lastDraw=t;try{drawBattleFrame();}catch(e){if(!loop.told){loop.told=1;console.error('battle screen',e);}}}F.raf=requestAnimationFrame(()=>loop(run));}

// ---------- the events, step by step (roa2anim.js asks for these instead of its own when the original's screen is on) ----------
const theName=u=>u.monster==null?u.name:'the '+u.name,cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
const line=(n,...a)=>cap(fillIn(txt('HLIST',n),...a));
const at=u=>{const v=ROA2ANIM.visual(u);return S.screenOf(v?v.c:u.column,v?v.r:u.row);};
// the poses between two facings: half way to the next one, that one, and so on, the short way round
function turning(from,to){const d=((to-from)%4+4)%4,out=[];if(!d)return out;const way=d===3?-1:1;let f=from;for(let i=0;i<(d===3?1:d);i++){const g=((f+way)%4+4)%4;out.push({turn:way>0?f:g});if(i<(d===3?1:d)-1)out.push({stand:g});f=g;}return out;}
function turnTo(v,set,u,list,k,put){const s=list[Math.min(list.length-1,Math.floor(k))];if(s.stand!=null){v.facing=s.stand;v.sq=null;}else put(v,S.pose(set,u,'turn',s.turn),0);}
// one thing that came of a blow: the star's colour, its number and the original's own line (HLIST.LTX; heroes and monsters have their own)
function told(n,parrying,unit){const w=unit(n.who)||{},by=unit(n.by)||{},hero=w.monster==null,L=(i,...a)=>line(i,...a.map(theName)),hurt=w.side==='party'?STAR_COL.hero:STAR_COL.monster;
  if(n.t==='fumble')return {col:STAR_COL.miss,num:null,text:L(hero?1:3,w)};if(n.t==='parry fumble')return {col:STAR_COL.miss,num:null,text:L(hero?2:4,w)};
  if(n.t==='break')return {col:null,num:null,text:line(6)};if(n.t==='self')return {col:hurt,num:n.dmg,text:L(parrying?(hero?14:16):hero?13:15,w)};
  if(n.t==='wound')return {col:hurt,num:n.dmg,text:L(hero?8:11,by,w)};if(n.t==='parry')return {col:STAR_COL.parry,num:null,text:L(hero?9:12,w)};
  if(n.t==='nothing')return {col:STAR_COL.armour,num:null,text:L(hero?21:22,w)};return {col:STAR_COL.miss,num:null,text:line(5)};}
function steps(b,evs,K){const sp=quick()||1,out=[],unit=id=>[...b.units,...(b.fled||[])].find(x=>x.id===id),show=o=>{F.show=o;};
  const add=(dur,who,at,end)=>out.push({dur:dur/sp,who,at:at||(()=>{}),end:end||(()=>{})});
  evs.forEach(e=>{const u=unit(e.id),v=K.vis.get(e.id);if(!u||!v)return;const set=figures(u.figure);
    if(e.k==='move'){const path=e.path,W=K.gait(set,u,path);add(STEP*W.n,u,t=>{show({who:u,walk:true});K.stride(v,W,t*W.n+.01);},()=>{const z=path[path.length-1];v.c=z[0];v.r=z[1];v.sq=null;v.go=null;});return;}
    if(e.k==='blow'||e.k==='shot'||e.k==='cast'){const t=unit(e.tid),tv=t&&K.vis.get(e.tid);if(!t||!tv)return;const tset=figures(t.figure),shot=e.k==='shot',spell=e.k==='cast',self=t===u;
      // everything on one clock, in steps of a figure: the target shown, both turn to each other, the parry starts one step
      // before the swing, the star comes a step and a third into it (or when the missile arrives)
      const fa=self?v.facing:S.faceOf(tv.c-v.c,tv.r-v.r),ta=spell||shot||self?tv.facing:S.faceOf(v.c-tv.c,v.r-tv.r),turnU=turning(v.facing,fa),turnT=turning(tv.facing,ta),q=S.pose(set,u,shot?'shot':spell?'cast':'swing',fa),nq=q?q.frames.length:3;
      const tq=spell?(e.dmg>0?S.pose(tset,t,'magic',ta):null):e.k==='blow'&&e.dice&&e.dice.pa!=null?S.pose(tset,t,'parry',ta):null;
      const way=(spell||shot)&&!self?lineTo({c:v.c,r:v.r},{c:tv.c,r:tv.r}).slice(0,-1):[],HOP=.58,missile=spell?239:(MISSILE[u.farSwing]||204)+fa;   // it hops from square to square, a little over half a step each
      const most=Math.max(turnU.length,turnT.length),T0=2.7+(most?most+1:0),TS=T0+1,away=TS+nq-.5,arrive=(spell||shot)&&!self?away+way.length*HOP+1.5:TS+1.33,end=Math.max(arrive+SHOW/STEP,TS+nq),total=end+.4;
      const notes=e.k==='blow'&&e.dice&&e.dice.notes||[],first=notes[0],res=e.res,dmg=notes.length?first.dmg:e.dmg||0;let col=null,num=null,text='';
      if(first){const n=told(first,false,unit);col=n.col;num=n.num;text=n.text;}
      else if(dmg>0){col=t.side==='party'?STAR_COL.hero:STAR_COL.monster;num=dmg;text=line(8,theName(u),theName(t));}
      else if(res==='parry'){col=STAR_COL.parry;text=line(12,theName(t));}
      else if(e.k==='blow'&&res!=='miss'){col=STAR_COL.armour;text=line(21,theName(t));}   // stopped by the armour (the manual's light red star; the line is OUR READING)
      else if(!e.heal&&!spell){col=STAR_COL.miss;text=line(5);}
      if(spell&&e.spell&&!dmg)text=fillIn(txt('FIGHT',49),cap(theName(u)),e.spell);
      let paid=false;const put=(w,f,i)=>{w.sq=f;w.frame=f?Math.max(0,Math.min(f.frames.length-1,i)):0;};
      add(total*STEP,u,x=>{const k=x*total,o={who:u,mark:t};
        // the one who strikes
        if(k>=2.7&&k<2.7+turnU.length)turnTo(v,set,u,turnU,k-2.7,put);else{if(k>=2.7)v.facing=fa;if(k>=TS&&k<TS+nq)put(v,q,Math.floor(k-TS));else v.sq=null;}
        // the one who is struck
        if(!self){const tEnd=spell?arrive+(tq?tq.frames.length:0):TS+nq,from=spell?arrive:T0;if(k>=2.7&&k<2.7+turnT.length)turnTo(tv,tset,t,turnT,k-2.7,put);else{if(k>=2.7)tv.facing=ta;if(tq&&k>=from&&k<tEnd)put(tv,tq,Math.floor(k-from));else tv.sq=null;}}
        if(k>=away){const q=way[Math.floor((k-away)/HOP)];if(q)o.flies=[missile,q.c,q.r];}
        if(k>=arrive&&k<end){if(!paid){paid=true;const l=F.life.get(first?first.who:t.id);if(l)l.life=Math.max(0,Math.min(t.lifeMax,l.life-dmg+(e.heal||0)));const m=F.life.get(u.id);if(m&&spell)m.astral=Math.max(0,u.astral||0);}
          o.text=text;if(col){o.star=col;o.num=num;}else if(!self)o.target=t;}
        else if(k<arrive&&!self)o.target=t;show(o);},()=>{v.sq=tv.sq=null;v.facing=fa;tv.facing=ta;});
      // what else came of it: a fumble's blow back, a wound of one's own, a broken weapon, each with its star and line
      let parrying=!!first&&first.t==='parry fumble';notes.slice(1).forEach(n=>{const o=told(n,parrying,unit);if(n.t!=='self')parrying=false;let done=false;
        add(SHOW,u,()=>{if(!done){done=true;const l=F.life.get(n.who);if(l&&n.dmg)l.life=Math.max(0,l.life-n.dmg);}show({who:u,mark:t,text:o.text,...(o.col?{star:o.col,num:o.num}:{target:t})});});});
      return;}
    if(e.k==='heal'){const q=S.pose(set,u,'drink',v.facing),nq=q?q.frames.length:4;add(nq*STEP,u,x=>{v.sq=q;v.frame=Math.min(nq-1,Math.floor(x*nq));show({who:u});const l=F.life.get(u.id);if(l)l.life=Math.max(l.life,Math.min(u.lifeMax,u.life));},()=>{v.sq=null;});return;}
    if(e.k==='die'){const q=S.pose(set,u,'fall'),n1=q?q.frames.length:2,w=F.show&&F.show.who||u;
      add(Math.max(n1*STEP,e.out?SHOW:0),u,x=>{show({who:w,text:e.out&&u.monster==null?line(7,u.name):''});v.sq=q;v.frame=q?Math.min(q.frames.length-1,Math.floor(x*Math.max(n1,e.out?SHOW/STEP:0))):0;},()=>{v.sq=null;v.alive=false;});return;}
    if(e.k==='flee')v.gone=true;});
  if(out.length)out.push({dur:1.5*STEP/sp,who:out[out.length-1].who,at(){},end(){F.show=null;}});
  return out;}

// ---------- pointer and keys ----------
const place2=e=>{const R=bc.getBoundingClientRect();return [(e.clientX-R.left)*320/R.width,(e.clientY-R.top)*200/R.height];};
const cell=(x,y)=>{const a=(x-10)/10,b=(y-116)/5;return {c:Math.round((a+b)/2),r:Math.round((a-b)/2)};};
function brk(){if(F.break){F.break();return true;}return false;}
bc.addEventListener('pointermove',e=>{if(!on())return;const [x,y]=place2(e);if(CL.m){CL.move(x,y);return;}if(F.mode)F.at=cell(x,y);});
addEventListener('contextmenu',e=>{if(on())e.preventDefault();});
bc.addEventListener('pointerdown',e=>{if(!on())return;e.preventDefault();e.stopPropagation();const [x,y]=place2(e),right=e.button===2;
  const m=CL.m,out=m&&m.options&&!m.stay&&e.pointerType!=='mouse'&&(x<m.x||x>=m.x+m.w||y<m.y||y>=m.y+m.h);   // a finger has no right button: a tap beside the box goes back
  if(m){CL.click(x,y,right||out);return;}if(F.pressed){F.pressed();return;}if((right||e.pointerType!=='mouse')&&brk())return;
  if(F.pick){if(right)F.pick(null);else{F.at=cell(x,y);F.pick(F.at);}}});
addEventListener('keydown',e=>{if(battle&&GAME&&e.key==='F9'&&!$('battle').hidden){e.preventDefault();e.stopPropagation();showSettings();return;}
  if(!on()||psBusy()||e.ctrlKey||e.metaKey||e.altKey||/^F\d/.test(e.key)||/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||''))return;const eat=()=>{e.preventDefault();e.stopPropagation();};
  if(CL.m){if(CL.key(e))eat();return;}
  if(F.pressed){eat();F.pressed();return;}
  if((e.key==='Escape'||e.key==='PageUp')&&brk()){eat();return;}
  if(!F.pick)return;const d={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
  if(d){eat();F.at={c:Math.max(-1,Math.min(G.columns,F.at.c+d[0])),r:Math.max(-1,Math.min(G.rows,F.at.r+d[1]))};}
  else if(e.key==='Enter'||e.key===' '){eat();F.pick(F.at);}else if(e.key==='Escape'){eat();F.pick(null);}},true);
window.ROA2ARENA={reload,on,wanted:()=>GAME&&SET.fight!=='r'&&!!battle&&!battle.over&&!!star,start,stop,ground,over,steps,state:F,square};
})();
