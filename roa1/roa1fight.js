// ---------- the battle on the game's own screen: the list of actions, aiming, the portraits ----------
// Texts from FIGHTTXT.LTX and TEXT.LTX; places and order as measured in the original. FORMATS.md, "The battle screen".
'use strict';
const TILE_YELLOW=202,TILE_BLUE=203,EDGE=204,BAR_LIFE=205,BAR_ASTRAL=206;
let fightWords=null;
const BD=boxDeck({low:true,screen:()=>SF,parts:()=>TR.parts,draw:()=>{if(BF)paintField(null,BF.marks);},says:t=>{$('bsays').textContent=t;},field:$('btype'),focus:()=>$('field').focus({preventScroll:true})});
const fieldOn=()=>!!SF&&framed()&&readyTrade();
const FW=(n,...fill)=>fillIn((fightWords=fightWords||R.readTexts(G.arc.get('FIGHTTXT.LTX')))[n],fill);
function closeField(){if(BF&&BF.aim)BF.aim.done(null);BD.close(-1);}
// The picture of the field with the one who acts, the one aimed at, what a step costs and the green box
function fieldPicture(v,tick){const p=v.palette,F=SF,set=(i,...c)=>p.set(c,3*i),faces=[];SC.boxColours(p,SC.findBox(G.exe));set(255,243,243,243);set(YELLOW,195,195,0);set(TILE_YELLOW,195,195,0);set(TILE_BLUE,0,0,195);set(EDGE,178,178,48);set(BAR_LIFE,0,243,32);set(BAR_ASTRAL,178,0,0);
  const px=v.pixels,edge=(y,h)=>{for(let x=1;x<=34;x++)px[y*320+x]=px[(y+h)*320+x]=EDGE;for(let r=y;r<=y+h;r++)px[r*320+1]=px[r*320+34]=EDGE;},text=(s,x,y)=>writePage(F,px,s,x,y,{colour:255,under:0});
  const who=(u,low)=>{text(u.name,1,low?193:1);if(u.hero){const y=low?157:9;edge(y,33);faces.push([faceOf(u.hero),y+1]);if(!low)[[u.hero.life,u.hero.lifeMax,BAR_LIFE],[u.hero.astral,u.hero.astralMax,BAR_ASTRAL]].forEach(([now,max,c],i)=>{if(!max||now<=0)return;const n=now>=max?30:Math.max(1,Math.trunc(30*now/max));for(let r=42-n;r<=42;r++)px.fill(c,r*320+36+4*i,r*320+39+4*i);});}
    else{const y=low?149:9,q=fart.get(u.figure,0,1);edge(y,41);for(let r=0;r<40;r++)for(let c=0;c<32;c++)px[(y+1+r)*320+2+c]=q&&r<q.h&&c<q.w?q.pixels[r*q.w+c]:0;}};
  const u=BF.actor,a=BF.aim;if(u&&!BF.b.over)who(u,false);if(a){const t=B.unitAt(BF.b,a.x,a.y);if(a.moving){if(a.moved)text(destination(u,a.x,a.y).text,5,190);}else if(t&&t!==u)who(t,true);}
  if(!tick)BD.paint(px);const o=R.toRGBA(v);for(const [f,y] of faces)if(f){const c=R.toRGBA({w:32,h:32,pixels:f,palette:headColours()});for(let r=0;r<32;r++)o.set(c.subarray(128*r,128*r+128),4*((y+r)*320+2));}return o;}

// ---------- aiming ----------
// Where a step would lead: {text, path} or {text, why}
function destination(u,x,y){const b=BF.b;if(x===u.x&&y===u.y)return {text:FW(12,0),path:[]};const out=B.cell(b,x,y)<0;if(!out&&B.blocked(b,x,y,u))return {text:FW(30),why:49};
  const p=B.way(b,u,(a,c)=>a===x&&c===y);if(!p||out&&x<0&&!(b.field.back>3))return {text:FW(48),why:50};if(p.length>u.move)return {text:FW(32),why:50};return {text:out?FW(13):FW(12,p.length),path:p,out};}
const lineUp=(u,x,y,far)=>{const dx=Math.abs(x-u.x),dy=Math.abs(y-u.y);return far?!dx||!dy:dx+dy<=1;};
// Lets the player point at a square; null if called off
function aim(u,o){return new Promise(done=>{const me=BF;me.aim={x:u.x,y:u.y,...o,done(v){if(!me.aim)return;me.aim=null;fieldMarks(u);done(v);}};fieldMarks(u);$('bsays').textContent=o.moving?destination(u,u.x,u.y).text:u.name;$('field').focus({preventScroll:true});});}
function fieldMarks(u){const a=BF&&BF.aim;if(!BF)return;BF.marks=[{x:u.x,y:u.y,colour:TILE_YELLOW,tile:true}];if(a)BF.marks.push({x:a.x,y:a.y,colour:TILE_BLUE,tile:true});paintField(null,BF.marks);}
function pointTo(x,y){const a=BF.aim,u=BF.actor;if(x<-1||y<-1||x>=B.N||y>B.N||a.x===x&&a.y===y||x<0&&(y<0||y>=B.N))return;if(!a.moving&&(x<0||y<0||y>=B.N||!lineUp(u,x,y,a.far)))return;a.x=x;a.y=y;a.moved=true;fieldMarks(u);const t=B.unitAt(BF.b,x,y);$('bsays').textContent=a.moving?destination(u,x,y).text:t?t.name:'';}
const fieldPoint=e=>{const r=$('field').getBoundingClientRect();return [(e.clientX-r.left)*320/r.width,(e.clientY-r.top)*200/r.height];};
const fieldSquare=(px,py)=>{const s=(px-10)/10,d=(py-116)/5;return [Math.round((s+d)/2),Math.round((s-d)/2)];};
// The square meant by a point: somebody's body counts as the square below it when a target is wanted
function pointAt(e){const a=BF.aim,s=!a.moving&&squareOf(e),t=s&&B.unitAt(BF.b,s.x,s.y);if(t&&lineUp(BF.actor,s.x,s.y,a.far))pointTo(s.x,s.y);else pointTo(...fieldSquare(...fieldPoint(e)));}

// ---------- hands and keys ----------
function fieldClick(e){if(!BF||!fieldOn())return false;if(BD.box){BD.click(...fieldPoint(e));return true;}if(BF.aim){pointAt(e);BF.aim.done([BF.aim.x,BF.aim.y]);return true;}if(BF.auto){leadAgain();return true;}return false;}
function fieldOver(e){if(!fieldOn())return false;if(BD.box){BD.over(...fieldPoint(e));return true;}if(BF.aim){pointAt(e);return true;}return false;}
function fieldKey(e){if(!BF||!fieldOn()||e.altKey||e.ctrlKey||e.metaKey)return false;const k=e.key,a=BF.aim;let used=true;
  if(BD.box)used=BD.key(k);else if(a){const i={ArrowRight:0,ArrowDown:1,ArrowLeft:2,ArrowUp:3}[k];if(i!==undefined)pointTo(a.x+B.STEP[i][0],a.y+B.STEP[i][1]);else if(k==='Enter'||k===' ')a.done([a.x,a.y]);else if(k==='Escape')a.done(null);else used=false;}
  else if(BF.auto&&(k==='Escape'||k==='Enter'||k===' '))leadAgain();else if((k==='PageUp'||k==='Enter'||k===' ')&&mine()&&!BD.busy)void fieldTurn(mine());else used=false;if(used){e.preventDefault();e.stopPropagation();}return used;}
$('field').oncontextmenu=e=>{if(!BF||!fieldOn())return;e.preventDefault();if(BF.aim)BF.aim.done(null);else if(BD.box)BD.close(-1);else if(mine()&&!BD.busy)void fieldTurn(mine());};
function leadAgain(){BF.auto=false;autoLabel();$('bsays').textContent='You lead the heroes again.';}

// ---------- the list of actions ----------
const fieldTell=t=>BD.tell(t),fieldSure=async t=>await BD.ask(t,[texts[2],texts[3]])===0;
// Goes on until the hero has done something, or the player puts the list away to look at the field and click there
async function fieldTurn(u){const me=BF,b=me.b;if(BD.busy)return;let then=null;await BD.run(async()=>{const left=x=>BF!==me||b.now!==x||me.busy;
    while(!left(u)){fieldMarks(u);const right=u.x+u.y<15,L=fieldActions(u),i=await BD.ask(FW(18,u.move),L.map(v=>v[0]),{cx:right?250:70,cy:right?71:131,tint:Object.fromEntries(L.map((v,k)=>[k,v[2]?129:0]).filter(v=>v[1]))});if(left(u))return;
      if(i<0){me.marks=[...marksOf(b,u).filter(m=>m.x!==u.x||m.y!==u.y),{x:u.x,y:u.y,colour:TILE_YELLOW,tile:true}];paintField(null,me.marks);return;}
      me.fresh=null;then=await L[i][1]();if(left(u))return;if(then)return;}});
  if(BF===me&&then)then();}
// Each: its words, what it does, true if in red. An action answers with what is to follow, or nothing to go back to the list
function fieldActions(u){const b=BF.b,c=b.rules,h=u.hero,w=B.weaponOf(b,u),short=n=>u.move<n&&(void 0,fieldTell(FW(17,u.name))),pack=()=>h.items.filter(e=>e.slot>=P.SLOT.PACK),last=(BF.last=BF.last||{})[u.id];
  const need=(n,go)=>async()=>{if(u.move<n){await short(n);return null;}return go();},done=()=>()=>void did(true),keep=(kind,more)=>{BF.last[u.id]={kind,...more};};
  const attack=need(c.cost_attack,async()=>{const far=!!(w&&w.far);if(far&&!B.ammo(b,u)){await fieldTell(FW(w.item.id===9?8:w.item.id===12?9:10,u.name));return null;}const at=await aim(u,{far});if(!at)return null;const t=B.unitAt(b,...at);if(t===u){await fieldTell(FW(3));return null;}
    if(!t){await fieldTell(FW(b.units.some(v=>v.dead&&v.x===at[0]&&v.y===at[1])?29:28));return null;}if(!B.targets(b,u).includes(t)){await fieldTell(far&&Math.abs(t.x-u.x)+Math.abs(t.y-u.y)<2?texts[508]:FW(28));return null;}
    let stance=0;if(!far){let k=-1;while(k<0){k=await BD.ask(texts[584],[texts[585],texts[586],texts[587]]);if(BF===null||b.now!==u)return null;}stance=[2,0,-2][k];}keep('attack',{target:t,stance});return ()=>void did(B.act.attack(b,u,t,stance)!==null,'');});
  const list=async(text,L)=>{const i=await BD.ask(text,L.map(e=>items[e.item].name+(e.flags&P.FLAG.BROKEN&&items[e.item].weapon?' '+texts[478]:'')),{wide:6});return i<0?null:L[i];};
  const L=[[FW(19),need(1,async()=>{const at=await aim(u,{moving:true});if(!at||at[0]===u.x&&at[1]===u.y)return null;const to=destination(u,...at);if(!to.path){await fieldTell(FW(to.why));return null;}if(to.out&&!await fieldSure(FW(35)))return null;const before=u.tied;const ok=to.out?!u.tied&&B.walk(b,u,to.path):B.act.move(b,u,...at);if(!ok){await fieldTell(before?FW(7,u.name):FW(50));return null;}return done();})],
    [FW(20),attack],
    [FW(21),need(c.cost_guard,async()=>{keep('guard');B.act.guard(b,u);return done();})],
    [FW(22),async()=>{if(!M.caster(h)){await fieldTell(texts[215]);return null;}return need(c.cost_cast,()=>fieldSpell(u))();}],
    [FW(23),need(c.cost_use,()=>fieldUse(u))],
    [FW(46),need(1,async()=>{const L=pack();if(!L.length){await fieldTell(fillIn(texts[750],[u.name]));return null;}const e=await list(FW(47),L);if(!e)return null;const m=H.drop(h,e,Math.max(1,e.count),items);if(m){await fieldTell(line(m));return null;}B.act.spend(b,u,1);return done();}),P.load(h,items)>=110*h.attributes.strength.normal],
    [FW(24),need(c.cost_change,async()=>{const L=pack().filter(e=>items[e.item].weapon),now=h.items.find(e=>e.slot===P.SLOT.RIGHT);if(!L.length){await fieldTell(FW(1,u.name));return null;}const e=await list(now?FW(2,u.name,'THE '+items[now.item].name):FW(60,u.name),L);return e?swap(u,e,P.SLOT.RIGHT):null;}),!w],
    [FW(16),need(c.cost_change,async()=>{const L=pack(),now=h.items.find(e=>e.slot===P.SLOT.LEFT);if(!L.length){await fieldTell(fillIn(texts[750],[u.name]));return null;}const e=await list(now?FW(31,u.name,'THE '+items[now.item].name):FW(60,u.name),L);return e?swap(u,e,P.SLOT.LEFT):null;})],
    [FW(26),async()=>{await fieldTell(fieldValues(u));return null;}],
    [FW(25),async()=>{keep('wait');B.act.wait(b,u);return done();}],
    [FW(34),async()=>{const k=await BD.ask(FW(53),[texts[2],texts[3]]);if(k<0)return null;b.autoMagic=k===0;$('fmagic').checked=k===0;BF.auto=true;autoLabel();$('bsays').textContent='The computer fights. A click or a key takes over again.';return ()=>void rounds();}],
    [FW(51),async()=>{if(!await fieldSure(FW(52)))return null;return quitField;}]];
  if(BF.fresh===u)L.push([FW(27),async()=>{if(!last){await fieldTell(FW(45));return null;}const t=last.target;if(last.kind==='guard'){B.act.guard(b,u);return done();}if(last.kind==='wait'){B.act.wait(b,u);return done();}if(!B.fighting(t)){await fieldTell(FW(29));return null;}
      if(last.kind==='attack')return B.targets(b,u).includes(t)?()=>void did(B.act.attack(b,u,t,last.stance)!==null,''):(await fieldTell(FW(45)),null);
      if(!B.castTargets(b,u,last.spell).includes(t)){await fieldTell(FW(45));return null;}return castNow2(u,last.spell,t,last.ask);}]);
  return L;}
async function swap(u,e,slot){const m=H.wear(u.hero,e,slot,HT,items);if(m){await fieldTell(line(m));return null;}B.act.spend(BF.b,u,BF.b.rules.cost_change);return ()=>void did(true);}
function fieldValues(u){const b=BF.b,h=u.hero,w=B.weaponOf(b,u),row=w&&w.row,near=B.skillOf(b,u,false),low=row?row.dice+row.add:1,high=row?6*row.dice+row.add:6;
  return FW(0,u.name,texts[(h.female?593:9)+h.class],h.level,near.attack,B.skillOf(b,u,true).parry,B.worn(b,h).armour,w?w.item.name:'BARE HANDS',low,high,u.life,u.lifeMax,h.astral,h.astralMax,h.poisoned.length?FW(36):'',u.tied?FW(38):'').replace(/[\xf0-\xf3]/g,'');}
async function fieldUse(u){const b=BF.b,h=u.hero,e=h.items.find(v=>v.slot===P.SLOT.LEFT);if(!e){await fieldTell(FW(28).replace(/.*/,u.name+' HAS NOTHING IN THE LEFT HAND.'));return null;}
  if(B.HURLED.includes(e.item)){const at=await aim(u,{far:true}),t=at&&B.unitAt(b,...at);if(!at)return null;if(!t||t===u){await fieldTell(FW(28));return null;}return ()=>void did(B.act.hurl(b,u,t)!==null,'');}
  let r=H.use(useContext(),h,e);if(r.needs){const L=b.units.filter(v=>v.hero&&!v.dead&&v.here&&!v.gone),i=await BD.ask(texts[637],L.map(v=>v.name));if(i<0)return null;r=H.use({...useContext(),target:L[i].hero},h,e);}
  const said=r.text||['s'+r.spell.line,...r.spell.fill],t=Array.isArray(said)?line(said):said;if(t)await fieldTell(t);B.act.used(b,u);return ()=>void did(true);}
async function fieldSpell(u){const b=BF.b,all=B.spellsOf(b,u),groups=STAT_SPELLS.flat().map(([head,,,first,n])=>[texts[head===100?200:head],all.filter(s=>s.id>=first&&s.id<first+n)]).filter(g=>g[1].length);if(!groups.length){await fieldTell(texts[592]);return null;}
  const g=await BD.ask(texts[216],groups.map(v=>v[0]));if(g<0)return null;const L=groups[g][1],i=await BD.ask(texts[217],L.map(s=>MT.names[s.id].toUpperCase()+' ('+(s.cost<0?'?':s.cost)+')'));if(i<0)return null;const s=L[i],id=s.id;if(s.cost>u.hero.astral){await fieldTell(texts[337]);return null;}
  const may=B.castTargets(b,u,id);let t=u;if(id===23){if(!may.length){await fieldTell(FW(28));return null;}t=may[0];}else if(s.target){const at=await aim(u,{far:s.far});if(!at)return null;t=B.unitAt(b,...at);if(!t){await fieldTell(FW(4));return null;}if(!may.includes(t)){await fieldTell(FW(t.hero&&s.target===1?5:!t.hero&&s.target===2?6:28));return null;}}
  let ask;if(M.ASKS[id]){ask=await BD.number(line(['s'+M.ASKS[id],u.name,t.name]),99);if(ask<0)return null;}return castNow2(u,id,t,ask);}
async function castNow2(u,id,t,ask){const b=BF.b,r=B.act.cast(b,u,id,t,ask,u.hero.items.find(e=>e.slot>=P.SLOT.PACK));if(!r||r.why==='short'||r.why==='unknown'){await fieldTell(r&&r.why==='short'?texts[337]:FW(28));return null;}
  BF.last[u.id]={kind:'spell',spell:id,target:t,ask};const n=b.log.length;castNews(r);const news=b.log.slice(n).map(v=>v.text).join('@');return ()=>void(news?fieldTell(news).then(()=>did(true)):did(true));}
// Leaves the battle and takes up the saved game again
function quitField(){const spot=BF.spot;let saved=null;try{saved=localStorage.getItem('roa1lab');}catch(e){}if(spot&&!saved){$('bsays').textContent='There is no saved game.';void fieldTell('THERE IS NO SAVED GAME IN THIS BROWSER.').then(()=>{const u=mine();if(u)void fieldTurn(u);});return;}
  leaveBattle();draw();if(!spot)return;if(spot.done)spot.done({won:false,over:true});setTimeout(()=>$('loadbtn').click(),200);}
Object.assign(window.lab,{BD,fieldTurn});
