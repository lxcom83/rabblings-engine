/* Star Trail's side of the Rabblings battle interface (ui/battlehud.js). Shown only with Rabblings combat on
   (Options); Classic keeps the original controls. Reads the lab's battle state (battle, bsel, BV, SET and the rest,
   which live in roa2lab.html) and turns the player's choices into the battle engine's moves (roa2battle.js).

   Saved per hero name: how often each spell is cast and which are pinned (rabblings-spells), so each hero's
   quick three are their pinned spells, then their most used, then their surest. */
(function(){
'use strict';
const lastAct={};let hud=null,mode=null,spellOpen=null,preview=null,banner=null,peekT=0,logOpen=false,padLook=-1,helpOpen=false,autoAll=false,autoT=0,magicToo=true,fightNow=null;
const SPEEDS=[['slow','Slow'],['normal','Normal'],['fast','Fast'],['faster','Faster'],['off','Off']],speedNow=()=>SET.aspeed||'normal';
const KEYS={m:'move',a:'attack',s:'spell',g:'guard',t:'wait',i:'item',r:'repeat',w:'weapon',d:'drop',v:'values',f:'flee',c:'computer',l:'log',h:'help','?':'help',e:'end',Enter:'end',Escape:'cancel',' ':'recentre','+':'quicker','=':'quicker','-':'slower'};
const keyFor=id=>{const k=Object.keys(KEYS).find(x=>KEYS[x]===id&&x!=='?');return k?({' ':'Space',Escape:'Esc'}[k]||(k.length===1?k.toUpperCase():k)):'';};
const KEY='rabblings-spells';
const book=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{};}catch(e){return {};}};
const saveBook=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}};
const on=()=>!!(battle&&SET.fight==='r'&&!(window.ROA2ARENA&&ROA2ARENA.on()));
const S=()=>ROA2BATTLE;
// ---- pictures: a hero's portrait (CHEADS, through the roster), otherwise the head of their battle figure
const faces=new Map();
let rosterA=null;
function heroRecord(u){if(u.hero)return u.hero;const list=[...((battle&&battle.team)||[]),...(heroes||[]),...(typeof createdParty!=='undefined'?createdParty:[])];return list.find(h=>h&&h.name===u.name)||null;}
function figureHead(u){const set=figures(u.figure);if(!set)return null;const sq=S().pose(set,u,'stand',1);const fr=sq&&sq.frames[0];if(!fr)return null;
  const src=fr.c,w=src.width,h=Math.min(src.height,Math.max(8,Math.round(w*1.05)));const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(src,0,0,w,h,0,0,w,h);return c;}
function face(u){const h0=u.monster==null?heroRecord(u):null;const k=(u.side||'')+'|'+u.name+'|'+u.figure+'|'+(h0&&h0.picture);if(faces.has(k))return faces.get(k);let c=null;
  if(h0){try{if(!artHeads)artHeads=ROA2ART.heads(star);
      if(!rosterA)rosterA=ROA2ROSTER.adapter({rules,heads:()=>artHeads,figures:()=>artFigs,modPortraits:()=>modPortraits,ready:[],skillTests:()=>skillTests});
      const h=h0;if(h&&h.picture!=null)c=rosterA.portrait(h);}catch(e){c=null;}}
  if(!c)c=figureHead(u);faces.set(k,c);return c;}
// ---- spells: cost, what it does and its kind, from our battle spell rules (roa2spells.js; stand-ins where the
// game's own numbers are not found yet)
function spellView(u,s,used,pins){const R=(ROA2SPELLS.BATTLE_SPELLS||{})[s.id]||{};const b=battle;
  let cost=s.cost>0?s.cost+' AE':'varies',does=ROA2SPELLS.describe(s,u)||'';
  if(R.does==='fire'||R.cost)cost='varies';
  const kind=ROA2SPELLS.kindOf(s);
  const chance=Math.round(100*b.S.chance(u,s,0,(b.spellRules||{}).cast_bonus));
  return {id:s.id,name:s.name,cost,chance,kind,does,pinned:pins.includes(s.id),pins:!b.instant,used:used[s.id]||0};}
function spellLists(u){const b=battle;if(!b||!b.S||!u)return null;const all=S().spellsOf(b,u),can=b.S.castable(b,u,all);
  const bk=book(),me=bk[u.name]||{},used=me.use||{},pins=me.pins||[];
  const views=can.map(s=>spellView(u,s,used,pins));
  const order=[...views].sort((a,c)=>(c.pinned-a.pinned)||(c.used-a.used)||(c.chance-a.chance));
  const top=order.filter(v=>v.chance>0).slice(0,3);
  const groups=[['Harm',views.filter(v=>v.kind==='harm')],['Heal',views.filter(v=>v.kind==='heal')],['Control',views.filter(v=>v.kind==='control')]];
  return {top,groups,views};}
// an instant battle leaves no trace in what the heroes of a game use most
function countCast(u,id){if(battle&&battle.instant)return;const bk=book(),me=bk[u.name]||(bk[u.name]={});me.use=me.use||{};me.use[id]=(me.use[id]||0)+1;saveBook(bk);}
function togglePin(u,id){if(battle&&battle.instant)return;const bk=book(),me=bk[u.name]||(bk[u.name]={});me.pins=me.pins||[];const i=me.pins.indexOf(id);
  if(i>=0)me.pins.splice(i,1);else{me.pins.push(id);if(me.pins.length>3)me.pins.shift();}saveBook(bk);}
// ---- who acts next: the active hero, the heroes still to act, then the monsters in the order they move
function nextFour(){return S().upNext(battle,4);}
function nextFourOld(){const b=battle,up=u=>S().alive(b,u);const a=bvFocus(b);
  const heroes=b.units.filter(u=>u.side==='party'&&up(u)&&!b.acted.has(u.id)&&u!==a&&!u.status);
  const mons=b.units.filter(u=>u.side==='monsters'&&up(u));
  return [...(a&&a.side==='party'&&!b.acted.has(a.id)?[a]:[]),...heroes,...mons].slice(0,4);}
// ---- the pack: weapons to change to, items to drop (the hero's own item list, so a change lasts after the battle)
const itemOf=x=>rules&&rules.items&&rules.items[x.item-1];
const itemName=x=>{const i=itemOf(x);return i&&i.name;};
function packWeapons(u){if(!u||!u.items)return [];const P=ROA2CHARS.PACK_FIRST;
  return u.items.filter(x=>x.slot>=P&&ROA2CHARS.wornSlot(itemOf(x))===ROA2CHARS.WEAPON_SLOT).map(x=>({slot:x.slot,name:itemName(x)&&itemName(x)+(x.broken?' (broken)':'')})).filter(x=>x.name);}
function refit(u){try{const f=ROA2DIFF.hero(ROA2FIGHT.heroFighter(u.hero||u,fightCtx()),battle.difficulty||diffK());
  for(const k of ['attack','parry','damage','weapon','missile','attacks','armour','swing','farSwing','breakage','magicWeapon','bare'])if(k in f)u[k]=f[k];u.broken=!!u.items.find(x=>x.slot===3&&x.broken);if(window.ROA2SPELLS)ROA2SPELLS.reapply(u);}catch(e){console.warn('refit',e);}}
function changeWeapon(u,slot){const b=battle;banner=null;if(!u||!S().canPay(b,u,'weapon'))return;
  const r=ROA2CHARS.wear(u.hero||u,slot,rules.items);if(!r.ok){say(r.why);return;}
  refit(u);b.mp.set(u.id,S().mpOf(b,u)-S().MP_COST.weapon);b.log.push([b.round,u.name,'takes the '+(u.weapon||'weapon'),null]);say(u.name+' now fights with the '+(u.weapon||'weapon')+'.');}
function dropItem(u,slot){const b=battle;banner=null;if(!u||!S().canPay(b,u,'drop'))return;const i=u.items.findIndex(x=>x.slot===slot);if(i<0)return;
  const [x]=u.items.splice(i,1);(b.dropped||(b.dropped=[])).push({hero:u.name,x});b.mp.set(u.id,S().mpOf(b,u)-S().MP_COST.drop);
  if(slot<ROA2CHARS.PACK_FIRST)refit(u);b.log.push([b.round,u.name,'drops the '+(itemName(x)||'item'),null]);say(u.name+' drops the '+(itemName(x)||'item')+'.');}
function potions(u){if(!u||!u.items)return [];return u.items.map(x=>({slot:x.slot,name:itemName(x),inHand:x.slot===S().LEFT_HAND})).filter(x=>x.name&&S().POTIONS[x.name]);}
// the battle log: the newest blows, shots, spells and falls, coloured as the manual's damage stars, each with the dice
// behind it (shown when the log is opened)
function logLines(b){const name=id=>{const u=[...b.units,...(b.fled||[])].find(x=>x.id===id);return u?u.name:'?';},side=id=>{const u=[...b.units,...(b.fled||[])].find(x=>x.id===id);return u&&u.side;};
  const out=[];for(const e of (b.ev||[]).slice(-60)){const a=name(e.id),t=e.tid!=null?name(e.tid):'',D=e.dice||{};let text='',col='#e1cda5',dice='';
    if(e.k==='blow'){const dmg=e.dmg;
      const N=(D.notes||[]).filter(n=>n.t!=='parry fumble'),c0=(id,n)=>side(id)==='party'?'#ff4a3a':'#5ad86a';
      // a fumble and all that came of it, each on a line of its own
      if(e.res==='fumble'||D.paFumble){const say={fumble:n=>[name(n.who)+' fumbles the attack','#5a7bd8'],break:n=>['The weapon of '+name(n.who)+' breaks','#c9b28a'],self:n=>[name(n.who)+' gets hurt: '+n.dmg,c0(n.who)],wound:n=>[name(n.by)+' hits '+name(n.who)+': '+n.dmg,c0(n.who)],nothing:n=>[name(n.who)+' takes no damage','#ff9a8a'],miss:n=>[name(n.who)+' misses','#5a7bd8']};
        if(D.paFumble)out.push({text:t+' fumbles the parry',col:'#5a7bd8',dice:'attack '+D.at+', rolled '+D.atRoll+' · parry '+D.pa+', rolled '+D.paRoll});
        for(const n of N)if(say[n.t]){const [x,y]=say[n.t](n);out.push({text:x,col:y,dice:n.t==='fumble'?'attack '+D.at+', rolled '+D.atRoll:''});}continue;}
      if(e.res==='miss'){text=a+' misses '+t;col='#5a7bd8';}
      else if(e.res==='parry'){text=t+' parries '+a;col='#ffd34a';if(N.some(n=>n.t==='break')){out.push({text,col,dice:''});for(const n of N)if(n.t==='break')out.push({text:'The weapon of '+name(n.who)+' breaks',col:'#c9b28a',dice:''});continue;}}
      else if(e.res==='critical'){text=a+' strikes '+t+' through the armour: '+dmg;col=c0(e.tid);}
      else if(dmg===0){text=a+' hits '+t+', the armour holds';col='#ff9a8a';}
      else{text=a+(e.res==='power'?' lands a power blow on ':e.res==='glance'?' glances off ':' hits ')+t+': '+dmg;col=side(e.tid)==='party'?'#ff4a3a':'#5ad86a';}
      if(D.at!=null)dice='attack '+D.at+', rolled '+D.atRoll+(D.pa!=null?' · parry '+D.pa+', rolled '+D.paRoll:'')+(D.raw!=null?(D.power?' · power blow: '+(D.dmgText||'damage')+' at its most = '+D.raw+', armour ignored':' · '+(D.dmgText||'damage')+' = '+D.raw+(D.armour?' − armour '+D.armour:'')+' = '+dmg):'');}
    else if(e.k==='shot'){text=a+(e.dmg?' shoots '+t+': '+e.dmg:' shoots at '+t+' and misses');col=e.dmg?(side(e.tid)==='party'?'#ff4a3a':'#5ad86a'):'#5a7bd8';}
    else if(e.k==='cast'){text=a+' casts '+(e.spell||'a spell')+' at '+t+(e.dmg?': '+e.dmg:e.heal?': +'+e.heal:'');col='#aa78e6';}
    else if(e.k==='die'){text=a+(e.out?' is knocked out':' falls');col=e.out?'#ff8ad8':'#c9b28a';}
    else if(e.k==='heal'){text=a+' heals '+e.heal;col='#7fe08a';}
    else if(e.k==='flee'){text=a+' flees the fight';col='#c9b28a';}
    else continue;out.push({text,col,dice});}
  return out.slice(-30);}
// Repeat Options (the manual): do what the hero did last round, if it can still be done
function remember(u,a){if(u&&u.side==='party')lastAct[u.id]=a;}
function repeatLast(u){const b=battle,a=u&&lastAct[u.id];if(!a)return;const t=a.tid&&b.units.find(x=>x.id===a.tid);
  if(a.k==='guard'){S().guard(b,u);return;}
  if(a.k==='attack'&&t&&S().alive(b,t)){if(S().foesNextTo(b,u).includes(t))S().attack(b,u,t);else if(S().canShoot&&S().canShoot(b,u,t))S().shoot(b,u,t);else say(t.name+' is out of reach now.');return;}
  if(a.k==='cast'&&t&&S().alive(b,t)){const sp=spellBook&&spellOf(u,a.spell);if(sp&&S().castSpell(b,u,sp,t)!=null)countCast(u,sp.id);else say('That spell cannot be cast at '+t.name+' now.');return;}
  say('Nothing to repeat.');}
function state(){const b=battle,u=bsel||bvFocus(b);let party=b.units.filter(x=>x.side==='party');
  if(b.fight.instant&&party.length>7){const up=party.filter(x=>S().alive(b,x)),k=Math.max(0,up.indexOf(bsel));party=up.slice(Math.max(0,Math.min(k-2,up.length-6))).slice(0,6);}   // a big army: the six round whoever's turn it is
  const sel=bsel;const acted=sel?b.acted.has(sel.id):true,mp=sel?S().mpOf(b,sel):0,pay=w=>!!sel&&!acted&&S().canPay(b,sel,w),C=S().MP_COST;
  const hasSpells=!!(sel&&b.S&&b.S.castable(b,sel,S().spellsOf(b,sel)).length);
  const canAttack=!!(sel&&!acted&&pay('attack')&&(S().foesNextTo(b,sel).length||(S().canShoot&&b.units.some(t=>t.side!==sel.side&&S().alive(b,t)&&S().canShoot(b,sel,t)))));
  const n4=nextFour();
  const sp=spellOpen&&sel?spellLists(sel):null;
  return {round:b.round,
    hero:u?{name:u.name,portrait:face(u),life:Math.max(0,u.life),lifeMax:u.lifeMax,astral:u.astral||0,astralMax:u.astralMax||0,steps:u===sel?mp:(b.acted.has(u.id)?0:u.move),stepsMax:u.side==='party'?u.move:0}:null,
    party:party.map(x=>({id:x.id,name:x.name,portrait:face(x),life:x.life,lifeMax:x.lifeMax,astral:x.astral||0,astralMax:x.astralMax||0,acted:b.acted.has(x.id)||!S().alive(b,x),active:x===sel})),
    order:n4.map((x,k)=>({id:x.id,name:x.name,picture:face(x),side:x.side,now:k===0})),
    log:logLines(b),logOpen,
    side:[{id:'nextspeed',label:'Speed',text:{slow:'½×',normal:'1×',fast:'1½×',faster:'2½×',off:'Off'}[speedNow()]||'1×',hint:'Battle speed (+ and -)'},{id:'help',label:'Controls',text:'?',hint:'Every control, and its key (H)'}],
    controls:helpOpen?controls(b,sel,canAttack,acted,pay,potions(sel)):null,
    actions:[
      {id:'move',label:'Move',enabled:!!(sel&&!acted&&mp>0),on:mode==='move',hint:'Move: 1 point a square. Pick a lit square'},
      {id:'attack',label:'Attack '+C.attack,enabled:canAttack,on:mode==='attack',hint:'Attack ('+C.attack+' points): pick a foe next to you, or one in range of a bow or throw'},
      {id:'spell',icon:'cast',label:'Spell '+C.cast,enabled:!!(pay('cast')&&hasSpells),on:!!spellOpen||!!$('bspell').value,hint:'Cast a spell ('+C.cast+' points)'},
      {id:'guard',label:'Guard',enabled:!!(sel&&!acted),hint:'Guard (no points): ends this hero\'s turn; parry +'+((b.rules.guard_parry||0)+(b.rules.guard_bonus||0))+' and a strike at the first foe who steps next to them'},
      {id:'wait',label:'Wait',enabled:!!(sel&&!acted&&!(b.waited&&b.waited.has(sel.id))),hint:'Wait: act later this round'},'|',
      {id:'item',label:'Item '+C.item,enabled:!!(sel&&!acted&&potions(sel).some(p=>p.inHand?pay('item'):pay('exchange'))),hint:'Use the item in the left hand ('+C.item+' points, ends the turn), or take one from the pack into the left hand ('+C.exchange+' points)'},
      {id:'repeat',icon:'end-turn',label:'Repeat',enabled:!!(sel&&!acted&&lastAct[sel.id]),hint:'Repeat Options: do what this hero did last round'},
      {id:'weapon',icon:'change-weapon',label:'Weapon '+C.weapon,enabled:!!(pay('weapon')&&packWeapons(sel).length),hint:'Change weapon ('+C.weapon+' points)'},
      {id:'drop',label:'Drop '+C.drop,enabled:!!(pay('drop')&&sel&&(sel.items||[]).length),hint:'Drop an item ('+C.drop+' point)'},
      {id:'values',icon:'check-values',label:'Values',enabled:!!u,hint:'Check values'},
      {id:'flee',label:'Flee',enabled:!!(sel&&!acted&&!b.noFlee&&!b.over&&S().atEdge(b,sel)),hint:b.noFlee?'There is no running from this fight':'Flee: step off the edge of the field and leave the fight for good (stand at the edge first)'},
      {id:'computer',label:'Computer',enabled:!!(sel&&!acted),hint:'Let the computer fight: this hero, all heroes, or to the end'}].map(x=>typeof x==='string'?x:{...x,key:keyFor(x.id)}),
    rare:['item','drop','weapon','computer','values','flee','repeat'],
    wheel:['move','attack','spell','guard','wait','item','flee','values'],
    spells:sp?{open:spellOpen,hero:sel.name,astral:(sel.astral||0)+'/'+(sel.astralMax||0),top:sp.top,groups:sp.groups,preview:preview?sp.views.find(v=>v.id===preview):sp.top[0]}:null,
    banner:banner&&banner.first?banner:autoAll&&!b.over?{text:'The computer fights.',buttons:[['cancel','Stop']]}:window.ROA2ANIM&&ROA2ANIM.busy&&ROA2ANIM.focus&&ROA2ANIM.focus.side==='monsters'?{text:'The enemies\' turn'}:b.over?{text:b.over==='party'?'Victory!':b.over==='monsters'?'The party has fallen.':b.over==='fled'?'The party gets away.':'The fight is over.',buttons:[['leave','Leave the battle']]}:banner};}
/* everything the original's menus offer in a fight, in its own order, and what is ours: nothing has to be found by accident */
function controls(b,sel,canHit,acted,pay,drinks){const can=!!(sel&&!acted&&!b.over),R=(id,name,o)=>({icon:id,name,key:keyFor(id),enabled:can,buttons:[[id,'Do it']],...o}),busy=!!(window.ROA2ANIM&&ROA2ANIM.busy),mode0=sel&&sel.mode||'normal';
  const rows=['This hero',R('move','Move',{buttons:[['move','Pick a square']]}),R('attack','Attack',{enabled:can&&canHit,buttons:[['attack','Pick a foe']]}),R('spell','Cast a spell',{icon:'cast',enabled:can&&pay('cast')&&!!(b.S&&sel.astralMax),buttons:[['spell','Spells']]}),
    R('item','Use an item',{enabled:can&&!!drinks.length,buttons:[['item','Items']]}),R('drop','Drop an item',{enabled:can&&pay('drop')&&!!(sel.items||[]).length,buttons:[['drop','Items']]}),R('values','Check values',{icon:'check-values',enabled:true,buttons:[['values','Show']]}),
    {icon:'attack',name:'Attack mode',enabled:can,what:'Aggressive hits easier and parries worse; Careful the other way round.',buttons:[['normal','Normal'],['aggressive','Aggressive'],['careful','Careful']].map(([k,t])=>['mode:'+k,t,mode0===k])},
    R('weapon','Change weapon',{icon:'change-weapon',enabled:can&&pay('weapon')&&!!packWeapons(sel).length,buttons:[['weapon','Weapons']]}),R('guard','Guard'),R('repeat','Repeat last',{icon:'end-turn',enabled:can&&!!lastAct[sel.id]}),R('wait','Wait',{enabled:can&&!(b.waited&&b.waited.has(sel.id))}),
    R('flee','Flee',{enabled:can&&!b.noFlee&&S().atEdge(b,sel),what:'From the edge of the field.'}),R('end','End turn',{icon:'end-turn'}),
    'The fight',{icon:'computer',name:'Computer fights',key:'C',enabled:can,buttons:[['auto:one','This hero'],['auto:all','All heroes'],['auto:end','To the end']]},{name:'Its spells',what:'Whether the computer may cast spells for your heroes.',enabled:!b.over,buttons:[['magic:1','Yes',magicToo],['magic:0','No',!magicToo]]},
    {name:'Battle speed',key:'+  -',enabled:true,buttons:SPEEDS.map(([k,t])=>['speed:'+k,t,speedNow()===k])},{icon:'flee',name:b.instant?'End this fight':'Back to last save',enabled:true,buttons:[['quit',b.instant?'End fight':'Load']]},
    'The view',{icon:'recentre',name:'Centre on the hero',key:'Space',enabled:true,buttons:[['recentre','Show']]},{name:'Whole field',key:'Tab',enabled:true,buttons:[['whole',BV.whole?'Close view':'Show',BV.whole]]},{icon:'inspect',name:'Battle log',key:'L',enabled:true,buttons:[['log',logOpen?'Less':'More',logOpen]]},{name:'Cancel, go back',key:'Esc',enabled:true,buttons:[['cancel','Right click']]},{icon:'buttons/menu-badge-letter',name:'Rabblings menu',key:'F10',enabled:true,buttons:[['menu','Open']]}];
  return {rows:busy?rows.map(r=>typeof r==='string'||/^(The view|Battle speed|Its spells|End this fight|Back to last|Battle log|Cancel|Rabblings)/.test(r.name)?r:{...r,enabled:false}):rows};}
/* all heroes left to the computer: the next one goes as soon as the last has finished, until the player stops it */
function autoNext(){clearTimeout(autoT);if(!autoAll)return;autoT=setTimeout(()=>{const b=battle;if(!autoAll||!on()||!b||b.over){autoAll=false;return;}if(window.ROA2ANIM&&ROA2ANIM.busy)return;const u=S().current(b);if(u&&S().own(u)){bsel=u;act('auto:one');}},60);}
/* a new fight starts with nothing left over from the last one */
function fresh(){fightNow=battle;mode=spellOpen=preview=banner=null;helpOpen=autoAll=false;magicToo=true;padLook=-1;clearTimeout(autoT);if($('bspell'))$('bspell').value='';}
function refresh(){if(battle!==fightNow)fresh();const bt=$('battle');const want=on();bt.classList.toggle('hud',want);
  if(!hud&&want){hud=RabBattleHUD.create($('battle'),{onAction:act,onHero:pickHero,onFocus:peek,onSpell:pickSpell,onPin:pin,onClose:()=>{spellOpen=null;refresh();}});}
  if(!hud)return;if(hud.shown!==want)hud.show(want);
  // whose turn it is comes from the round's turn order (the sides take turns, as in STAR.EXE)
  if(want&&!battle.over&&!(window.ROA2ANIM&&ROA2ANIM.busy)){const n=S().current(battle);if(n&&n.side==='party')bsel=n;}
  if(!want||battle.over){autoAll=false;helpOpen=helpOpen&&want;}if(!want){helpOpen=false;}
  if(want){hud.update(state());autoNext();}}
function say(t){if(hud)hud.say(t);}
function setSpeed(k){if(!SPEEDS.some(x=>x[0]===k))return;SET.aspeed=k;saveSet();say('Battle speed: '+SPEEDS.find(x=>x[0]===k)[1]);}
// ---- the player's choices
function act(id,arg){const b=battle;if(!b)return;const AN=window.ROA2ANIM;
  if(AN&&AN.busy){if(b.over&&['confirm','end','leave'].includes(id)){AN.stop();banner=null;leaveBattle();return;}if(id==='cancel'&&autoAll){autoAll=false;refresh();return;}if(!/^(whole|recentre|log|help|nextspeed|slower|quicker|speed:.*|magic:.*|menu)$/.test(id)&&!(id==='cancel'&&(helpOpen||banner&&banner.first))&&!/^quit(yes)?$/.test(id)&&!(id==='ok'&&banner&&banner.first))return;act0(id,arg);return;}
  const sn=AN&&!['end','leave','confirm'].includes(id)&&AN.snap(b),was=S().current(b);act0(id,arg);
  if(!battle||!sn)return;if(id==='auto:end'&&battle.over){AN.stop();drawBattle();return;}   // played out unseen: straight to how it ended
  if(!battle.over&&was&&(battle.acted.has(was.id)||S().current(battle)!==was))proceed(sn);else if(!AN.busy)AN.run(battle,sn);}
function act0(id,arg){const b=battle;if(!b)return;
  if(id==='leave'){banner=null;leaveBattle();return;}
  if(b.over){if(id==='confirm'||id==='end'){banner=null;leaveBattle();return;}if(!/^(whole|recentre|log|help|menu|speed:.*|nextspeed|slower|quicker)$/.test(id))return;}
  const u=bsel;if(helpOpen&&!(autoAll&&id==='auto:one')&&!/^(help|speed:|magic:|mode:|whole|recentre|log|nextspeed|slower|quicker)/.test(id)){helpOpen=false;if(id==='cancel'){drawBattle();return;}}
  switch(id){
  case 'move':mode='move';spellOpen=null;say('Pick a lit square to move to.');break;
  case 'attack':mode='attack';spellOpen=null;say('Pick a foe next to you, or one in range.');break;
  case 'spell':mode=null;spellOpen=spellOpen?null:'quick';break;
  case 'more':case 'help':spellOpen=null;banner=null;helpOpen=!helpOpen;break;
  case 'nextspeed':case 'quicker':case 'slower':{const L=SPEEDS.map(x=>x[0]),i=Math.max(0,L.indexOf(speedNow())),n=id==='nextspeed'?(i+1)%L.length:Math.max(0,Math.min(L.length-1,i+(id==='quicker'?1:-1)));setSpeed(L[n]);break;}
  case 'menu':if(window.ROA2MENU)ROA2MENU.open('how');return;
  case 'quit':autoAll=false;banner={first:true,text:b.instant?'End this fight?':'Go back to your last save?',buttons:[['quityes','Yes'],['ok','No']]};break;
  case 'quityes':banner=null;if(window.ROA2ARENA)Promise.resolve(ROA2ARENA.reload(say)).then(()=>{if(battle===b)refresh();});return;
  case 'guard':banner=null;$('bspell').value='';if(u&&S().guard(b,u)){say(u.name+' guards.');remember(u,{k:'guard'});}break;
  case 'wait':banner=null;$('bspell').value='';if(u&&S().wait(b,u))say(u.name+' waits.');break;
  case 'item':if(u){const list=potions(u);banner={text:'Items:',buttons:[...list.map(x=>x.inHand?['item:'+x.slot,'Drink the '+x.name+' ('+S().MP_COST.item+')']:['hand:'+x.slot,'Take the '+x.name+' in hand ('+S().MP_COST.exchange+')']),['ok','None']]};}break;
  case 'repeat':repeatLast(u);break;
  case 'weapon':if(u){const list=packWeapons(u);banner={text:'Change '+u.name+'\'s weapon to:',buttons:[...list.map(x=>['weapon:'+x.slot,x.name]),['ok','Keep it']]};}break;
  case 'drop':if(u){const list=(u.items||[]).map(x=>({slot:x.slot,name:itemName(x)})).filter(x=>x.name);banner={text:'Drop which item?',buttons:[...list.slice(0,10).map(x=>['drop:'+x.slot,x.name]),['ok','Keep all']]};}break;
  case 'values':{const x=u||bvFocus(b);if(x)banner={modes:x.side==='party',text:x.name+': attack '+x.attack+', parry '+x.parry+(x.weapon?', '+x.weapon:'')+(x.armour!=null?', armour '+x.armour:'')+', life '+Math.max(0,x.life)+'/'+x.lifeMax+(x.astralMax?', astral '+x.astral+'/'+x.astralMax:'')+(x.missile?', shoots at '+x.missile.value:''),buttons:x.side==='party'&&x===u?[['mode:aggressive',(u.mode==='aggressive'?'● ':'')+'Aggressive'],['mode:normal',(!u.mode||u.mode==='normal'?'● ':'')+'Normal'],['mode:careful',(u.mode==='careful'?'● ':'')+'Careful'],['ok','Close']]:[['ok','Close']]};break;}
  case 'flee':if(u&&!b.noFlee)banner={text:'Flee? '+u.name+' leaves the fight for good.',buttons:[['fleeyes','Flee'],['ok','Stay']]};break;
  case 'fleeyes':banner=null;if(u&&S().flee(b,u))say(u.name+' flees.');break;
  case 'log':logOpen=!logOpen;break;
  case 'ok':banner=null;break;
  case 'computer':banner={text:'The computer fights for:',buttons:[['auto:one','This hero'],['auto:all','All heroes'],['auto:end','To the end'],[magicToo?'magic:0':'magic:1',magicToo?'Spells: yes':'Spells: no'],['ok','Back']]};break;
  default:if(/^speed:/.test(id))setSpeed(id.slice(6));else if(/^magic:/.test(id)){magicToo=id==='magic:1';if(banner)act0('computer');}
    else if(/^auto:/.test(id)){banner=null;$('bspell').value='';mode=null;const spells=b.noMagic;b.noMagic=!magicToo;try{
        if(id==='auto:end'){for(let n=0;n<4000&&!b.over;n++){const x=S().current(b);if(!x)S().newRound(b);else{S().autoTurn(b,x);b.acted.add(x.id);}}bsel=null;if(b.ev)b.ev.splice(0,Math.max(0,b.ev.length-80));}
        else if(u&&!b.acted.has(u.id)){S().autoTurn(b,u);b.acted.add(u.id);bsel=null;autoAll=autoAll||id==='auto:all';}}finally{b.noMagic=spells;}}
    else if(/^weapon:\d+$/.test(id))changeWeapon(u,+id.split(':')[1]);else if(/^drop:\d+$/.test(id))dropItem(u,+id.split(':')[1]);
    else if(/^hand:\d+$/.test(id)){banner=null;const x=u&&u.items.find(y=>y.slot===+id.split(':')[1]);if(x&&S().exchangeItem(b,u,x))say(u.name+' takes the '+itemName(x)+' in hand.');}
    else if(/^item:\d+$/.test(id)){banner=null;const x=u&&u.items.find(y=>y.slot===+id.split(':')[1]);const t=x&&S().useItem(b,u,x,itemName(x));if(t)say(u.name+' drinks: '+t+'.');}
    else if(/^mode:/.test(id)&&u){u.mode=id.slice(5);banner=null;say(u.name+' attacks '+({aggressive:'aggressively',careful:'carefully'}[u.mode]||'normally')+' now.');}break;
  case 'end':spellOpen=null;mode=null;banner=null;$('bspell').value='';battleTurn(false);return;
  case 'recentre':BV.peek=null;break;
  case 'whole':BV.whole=arg==null?!BV.whole:!!arg;break;
  case 'prevhero':case 'nexthero':{const list=b.units.filter(x=>S().alive(b,x));if(!list.length)break;padLook=(padLook+(id==='nexthero'?1:list.length-1))%list.length;peek(list[padLook].id);return;}
  case 'cursor':{const h=BV.hover||(u?{c:u.column,r:u.row}:{c:10,r:10});const G=S().GRID,c=Math.max(0,Math.min(G.columns-1,h.c+arg[0])),r=Math.max(0,Math.min(G.rows-1,h.r+arg[1]));
    BV.hover={c,r,unit:b.units.find(x=>x.column===c&&x.row===r&&S().alive(b,x))||null};drawBattleFrame();hoverUnit(BV.hover.unit);break;}
  case 'confirm':if(BV.hover)battleClickAt(BV.hover.c,BV.hover.r);return;
  case 'cancel':say('');if(autoAll){autoAll=false;}else if(spellOpen||$('bspell').value){spellOpen=null;$('bspell').value='';banner=null;}else if(banner)banner=null;else{mode=null;}break;}
  drawBattle();}
function pickHero(id){const b=battle,u=b.units.find(x=>x.id===id);if(!u)return;if(u===S().current(b)){bsel=u;drawBattle();}else peek(id);}
// a short look at any fighter: the camera goes to them and the gold ring shows round them for 3 seconds
function peek(id){const b=battle,u=b.units.find(x=>x.id===id);if(!u)return;BV.peek={u,until:performance.now()+3000};drawBattle();
  clearTimeout(peekT);peekT=setTimeout(()=>{BV.peek=null;if(battle)drawBattle();},3050);}
function pickSpell(id){const u=bsel;if(!u)return;if(id==='all'){spellOpen='all';refresh();return;}
  preview=id;const sp=spellBook&&spellOf(bsel,id);spellOpen=null;$('bspell').value=String(id);
  banner={text:'Pick whom to cast '+(sp?sp.name:'the spell')+' at.',buttons:[['cancel','Cancel']]};drawBattle();}
function pin(id){if(!bsel)return;togglePin(bsel,id);refresh();}
// called by the lab once a spell has been cast, to count it for that hero's quick three
function cast(u,id){countCast(u,id);banner=null;}
// ---- the hover card over a fighter: name, how they are, and the chance to land a blow on them
const stateOf=t=>{const f=t.life/t.lifeMax;return t.life<=0?'down':f>=.99?'unhurt':f>.6?'lightly hurt':f>.3?'wounded':'badly hurt';};
function hitChance(a,t){const b=battle,B=S(),near=B.foesNextTo(b,a).includes(t);if(near||B.canShoot&&B.canShoot(b,a,t)&&a.missile)return Math.round(100*B.chance(b,a,t,!near));return null;}
function hoverUnit(t){if(!hud||!on())return;if(!t){hud.hover(null);return;}const b=battle;
  const Z=bvZoom(),p=S().screenOf(t.column,t.row),box=$('bcanvas').getBoundingClientRect(),root=$('battle').getBoundingClientRect(),k=box.width/320;
  const x=box.left-root.left+(p.x*Z-BV.cam.x)*k,y=box.top-root.top+(p.y*Z-BV.cam.y-30*Z)*k;
  let line=t.side==='party'?'life '+Math.max(0,t.life)+'/'+t.lifeMax+(t.astralMax?', astral '+t.astral+'/'+t.astralMax:''):stateOf(t);
  if(t.status)line+=', '+(t.status.kind||t.status.name||'cannot act');
  const ch=bsel&&t.side!==bsel.side?hitChance(bsel,t):null;
  hud.hover('<b>'+esc(t.name)+'</b><small>'+esc(line)+(ch!=null?' · about '+ch+'% to hit':'')+'</small>',x,y);}
// keys for mouse players (KEYS above; the Controls page lists them all). The right mouse button cancels, as Escape does
addEventListener('keydown',e=>{if(!on()||$('battle').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;if(/INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||''))return;
  const k=KEYS[e.key.length===1?e.key.toLowerCase():e.key];
  if(!k)return;e.preventDefault();e.stopImmediatePropagation();const st=state(),a=st.actions.find(x=>x&&x.id===k);if(a&&a.enabled===false)return;act(k);});
window.ROA2HUD={act,on,get auto(){return autoAll;},refit,remember,logLines,packWeapons,refresh,hoverUnit,cast,peek,clearBanner(){banner=null;},get mode(){return mode;},clearMode(){mode=null;}};
})();
