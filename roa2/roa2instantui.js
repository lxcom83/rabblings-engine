/* The Instant Battle screen of Star Trail's start menu: fill two armies with heroes and creatures, see both sides' points
   and the chance to win, and fight. While the screen is open the computer plays the very match-up shown many times over
   behind the scenes, so the chance is measured rather than only worked out. The heroes that fight are copies: nothing
   that happens here touches a saved game or the roster.
   What fights and points are is in roa2instant.js and roa2points.js; this uses the game page's own state (roa2lab.html). */
(function(){
'use strict';
const I=ROA2INSTANT,S=ROA2BATTLE,TOP=20;
// an army is a list of {p: one of the pool, level} and {id: a creature, n}
const st={pool:null,armies:[[],[]],tab:'heroes',level:0,rivals:'creatures',place:'',sort:'points',find:'',note:'',grounds:null,cache:new Map(),units:new Map(),tests:new Map(),timer:0,busy:0};
const FIGHTS=300;
const book=()=>ROA2POINTS[SET.fight==='r'?'rabblings':'original'];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const btn=(text,fn,cls,title)=>{const b=el('button',cls,text);b.onclick=fn;if(title)b.title=title;return b;};
const copy=h=>JSON.parse(JSON.stringify(h));
const seedOf=t=>{let v=7;for(const c of t)v=(v*31+c.charCodeAt(0))>>>0;return v;};
// everyone who can fight: the ready-made heroes, the player's own, the party of the saved game, the ones who join on the way
function pool(){const out=[],add=(h,from)=>{try{h=copy(h);if(typeof h.name!=='string'||!h.name)return;if(!h.items||!h.items.length){h.items=[];ROA2CHARS.giveKit(h,rules);}h.life=h.lifeMax;h.astral=h.astralMax;
    if(!(h.level>0&&h.lifeMax>0&&heroScore(h)>0)||!isFinite(heroScore(h)))return;classOf(h);out.push({h,from});}catch(e){console.warn('hero left out',e);}};   // a damaged hero is left out, the rest stay
  const ready=((window.CL&&CL.ready&&CL.ready.length)?CL.ready:heroes.filter(h=>h.from==='ready-made'));ready.forEach(h=>add(h,'Ready-made'));
  try{const v=JSON.parse(localStorage.getItem('rabblings-heroes')||'null');for(const x of (v&&v.heroes)||[])if(x&&x.game==='startrail'&&x.hero)try{add(x.hero,'Your hero');}catch(e){}}catch(e){}
  try{const g=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(g&&goodSave(g))for(const h of g.party)add(h,'Saved game');}catch(e){}
  heroes.filter(h=>h.from==='joins on the way').forEach(h=>add(h,'Joins later'));return out;}
// a hero raised to a level the way the game does it by itself; the same hero and level always come out alike
function raised(p,level){const key=p.id+'|'+level;if(!st.cache.has(key)){const h=copy(p.h),rng=ROA2FIGHT.seeded(seedOf(h.name+h.class));
    while(h.level<level){h.experience=Math.max(h.experience||0,ROA2LEVELS.forLevel(h.level+1));if(!ROA2LEVELS.levelUp(h,ROA2LEVELS.defaultChoice(h),{rng,tests:skillTests||[]}))break;}
    h.life=h.lifeMax;h.astral=h.astralMax;st.cache.set(key,h);}return st.cache.get(key);}
// a hero ready to fight, with their battle spells weighed; kept, as the screen asks for the same ones again and again
const ruleKey=()=>SET.fight+$('rulesel').value;
function fighter(h){const key=ruleKey();if(st.units.key!==key){st.units=new Map();st.units.key=key;}if(!st.units.has(h)){const f=heroUnit(h,fightCtx());f.magic=spellBook?I.magicOf(f,spellBook.spells,(u,s,hard)=>ROA2SPELLS.chance(u,s,hard,spellRules().cast_bonus||0)):{};st.units.set(h,f);}return st.units.get(h);}
const heroScore=h=>I.heroPoints(fighter(h),book().hero);
const foeScore=id=>book().points[id]||(monsters[id-1]?I.heroPoints(I.typical(monsters[id-1]),book().hero):0);
const real=()=>monsters.filter(m=>m.life.count||m.life.plus);
const hero=e=>raised(e.p,e.level),size=a=>a.reduce((n,e)=>n+(e.p?1:e.n),0);
// the army as the battle takes it: heroes as fighters, creatures by their number
const list=a=>a.flatMap(e=>e.p?[fighter(hero(e))]:Array(e.n).fill(e.id));
const member=x=>typeof x==='number'?I.creatureMember(monsters[x-1],foeScore(x)):I.heroMember(x,book().hero);
const points=a=>I.armyPoints(list(a).map(member),book().hero),mine=()=>points(st.armies[0]).all,theirs=()=>points(st.armies[1]).all;
const battleKit=()=>({fight:ROA2FIGHT,monsters,fields,rules:fightRules(),options:{spellRules:spellRules(),spellsModule:ROA2SPELLS,spells:spellBook&&spellBook.spells,
  monsterSpells:spellBook&&spellBook.monster_spells&&spellBook.monster_spells.length?{spells:spellBook.monster_spells,lists:spellBook.spell_lists}:null,items:rules.items}});
const places=()=>st.grounds.filter(g=>st.place===''||g.kind===+st.place);
function picture(m){const set=figures(m.picture),q=set&&S.pose(set,{monster:m.id},'stand',1),f=q&&q.frames[0];const c=el('canvas','ib-fig');c.width=48;c.height=48;
  if(f&&f.c){const k=Math.min(1.5,46/f.c.width,46/f.c.height),w=Math.round(f.c.width*k),h=Math.round(f.c.height*k),g=c.getContext('2d');g.imageSmoothingEnabled=k<1;g.drawImage(f.c,(48-w)>>1,47-h,w,h);}return c;}
let roster=null;function face(h){if(!roster){if(!artHeads)loadCharArt();roster=ROA2ROSTER.adapter({rules,heads:()=>artHeads,figures:()=>artFigs,modPortraits:()=>modPortraits,ready:[],skillTests:()=>skillTests});}
  const w=el('span','ib-face');try{const p=roster.portrait(h);if(p)w.appendChild(p);}catch(e){}return w;}
const classOf=h=>(ROA2CHARS.describeHero(h,rules)||{}).class||'';
const num=n=>Math.round(n).toLocaleString('en-AU');

// ---- the measured chance: the match-up on screen, played by the computer a little at a time
const said=A=>I.chance(points(A[0]).all,points(A[1]).all,book().steep);
const matchKey=A=>JSON.stringify([ruleKey(),st.place,A.map(a=>a.map(e=>e.p?[e.p.id,e.level]:[e.id,-e.n]))]);
function score(A=st.armies){const key=matchKey(A);let t=st.tests.get(key);if(!t){if(st.tests.size>60)st.tests.clear();const [a,b]=A.map(list);t={won:0,n:0,said:said(A),a,b};st.tests.set(key,t);}return t;}
const odds=()=>{const t=score();return I.measured(t.won,t.n,t.said);};
function play(t,n,kit){const P=places();for(let k=0;k<n;k++){let y=null;for(let q=0;q<20&&y==null&&P.length;q++)y=I.trial(kit,t.a,t.b,P[Math.floor(Math.random()*P.length)].fight,Math.random);if(y==null){t.n=t.n||0;t.full=true;return;}t.won+=y;t.n++;}}
const showing=()=>$('ginst').classList.contains('on')&&!battle;
function measure(){clearTimeout(st.timer);if(!st.armies[0].length||!st.armies[1].length)return;const kit=battleKit();let last=0;
  const step=()=>{if(!showing()||st.busy)return;const t=score(),t0=performance.now();if(t.n>=FIGHTS||t.full){tell();return;}
    try{do play(t,1,kit);while(performance.now()-t0<12&&t.n<FIGHTS&&!t.full);}catch(e){console.error('trial fight',e);t.full=true;}
    if(performance.now()-last>150||t.n>=FIGHTS){last=performance.now();tell();}st.timer=setTimeout(step,6);};
  st.timer=setTimeout(step,120);}
const pct=v=>v>.99?'99%+':v<.01?'under 1%':Math.round(100*v)+'%';
function tell(){const w=$('ginst').querySelector('.ib-win'),f=$('ginst').querySelector('.ib-bar i');if(!w)return;const both=st.armies[0].length&&st.armies[1].length;
  if(st.busy){w.textContent='Finding a match\u2026';f.style.width='50%';return;}if(!both){w.textContent='Fill both sides';f.style.width='50%';return;}
  const t=score(),v=odds();w.textContent=pct(v)+' to win';f.style.width=100*v+'%';w.title=t.n?'The computer has played this very fight '+t.n+' times, for both sides, and your side won '+Math.round(t.won)+'. By points alone: '+pct(t.said)+'.':'By the points of both sides.';}

// ---- filling the armies
// a change stops a search; if that leaves nobody to fight, as on a fresh screen, the search starts again for the changed army
function change(fn){const searching=st.busy&&!st.armies[1].length;st.note='';st.busy=0;fn();if(searching&&st.armies[0].length&&!st.armies[1].length)match(.5);else draw();}
function put(k,x){const a=st.armies[k];if(size(a)>=I.MOST)return;if(x.p)a.push({p:x.p,level:x.level});else{const e=a.find(e=>e.id===x.id);if(e)e.n++;else a.push({id:x.id,n:1});}}
const pooled=l=>{const a=[];for(const c of l){if(c.p)a.push({p:c.p,level:c.level});else{const e=a.find(e=>e.id===c.id);if(e)e.n++;else a.push({id:c.id,n:1});}}return a.sort((x,y)=>!!y.p-!!x.p);};
// everybody who could be hired for an army of a kind; its heroes are all of about one level
function hire(kind,again){const out=[];if(kind!=='heroes')for(const m of real())out.push({...I.creatureMember(m,foeScore(m.id)),id:m.id});
  if(kind!=='creatures'){const at=1+Math.floor(Math.random()*TOP);for(const p of st.pool){const level=Math.max(p.h.level,at);out.push({...I.heroMember(fighter(raised(p,level)),book().hero),p,level,once:!again});}}return out;}
function gather(kind,target){let best=null;for(let k=0;k<(kind==='creatures'?1:9);k++){if(k>5&&best&&best.off<.1)break;let r=I.muster(hire(kind,k>5),target,book().hero,Math.random);if(!r)continue;const h=r.list.some(c=>c.p),c=r.list.some(c=>!c.p);r.off+=kind==='mixed'&&!(h&&c)?.3:0;if(!best||r.off<best.off)best=r;if(best.off<.02)break;}return best&&pooled(best.list);}
// rivals for our side who give about this chance to win: picked by points, tried out, and picked again a little stronger or
// weaker until the fights agree
function match(win,done){const all=mine();if(!all)return;clearTimeout(st.timer);const id=st.busy=Math.random(),kit=battleKit(),steep=book().steep,t0=performance.now(),lift=v=>v/(1-v);let target=all*Math.pow(1/win-1,1/steep),best=null,tries=0;st.note='';
  const next=()=>{if(st.busy!==id||!showing())return;const a=gather(st.rivals,target);if(!a){st.busy=0;draw();return;}const t=score([st.armies[0],a]);
    const run=()=>{if(st.busy!==id||!showing())return;const s0=performance.now();try{while(t.n<60&&!t.full&&performance.now()-s0<14)play(t,1,kit);}catch(e){console.error('trial fight',e);t.full=true;}
      if(t.n<60&&!t.full){setTimeout(run,4);return;}
      const v=I.measured(t.won,t.n,t.said),off=Math.abs(v-win);if(!best||off<best.off)best={off,a};tries++;
      if(off<.06||tries>=10||performance.now()-t0>5000){st.armies[1]=best.a;st.busy=0;if(best.off>.15)st.note='No closer match.';draw();if(done)done();return;}
      target*=Math.max(.75,Math.min(1.35,Math.pow(lift(Math.max(.03,Math.min(.97,v)))/lift(win),1/steep)));setTimeout(next,4);};run();};
  draw();setTimeout(next,20);}
const START=()=>st.pool.slice(0,6).map(p=>({p,level:p.h.level}));
function open(){applySet('fight');if(!st.pool||st.stale){const old=st.pool,at=x=>x.key,seen={};st.pool=pool().map((x,i)=>({...x,id:i,key:x.from+'|'+x.h.name+'|'+(seen[x.from+x.h.name]=(seen[x.from+x.h.name]||0)+1)}));st.cache.clear();st.units=new Map();st.tests.clear();st.stale=false;
    // whoever was picked before stays picked, as they are now
    st.armies=st.armies.map(a=>a.flatMap(e=>{if(!e.p)return [e];const p=st.pool.find(q=>at(q)===at(e.p));return p?[{p,level:Math.max(p.h.level,e.level)}]:[];}));if(!old)st.armies[0]=START();}
  if(!st.grounds)st.grounds=I.grounds(fights,fields);$('ginst').classList.add('on');if(!st.armies[1].length&&st.armies[0].length)match(.5);else draw();}
function close(){$('ginst').classList.remove('on');clearTimeout(st.timer);st.busy=0;st.stale=true;st.note='';}

function fight(){if(st.busy||!st.armies.every(a=>a.length))return;const P=places();applySet('fight');clearTimeout(st.timer);const win=odds(),kit=battleKit(),seen=new Map();
  // copies, by name: the same hero twice, on either side, gets a number
  const [ours,foes]=st.armies.map(a=>a.flatMap(e=>{if(!e.p)return Array(e.n).fill(e.id);const h=copy(hero(e)),n=(seen.get(h.name)||0)+1;seen.set(h.name,n);if(n>1)h.name+=' '+n;const f=heroUnit(h,fightCtx());f.magic=fighter(hero(e)).magic;return [f];}));
  let d=null;for(let k=0;k<40&&!d&&P.length;k++)d=I.deploy(kit,ours,foes,P[Math.floor(Math.random()*P.length)].fight,Math.random);if(!d){st.note='No room for that many there.';draw();return;}
  // the same kinds on both sides: rings show whose is whose
  d.fight.tellApart=ours.some(x=>typeof x==='number'?foes.includes(x):foes.some(y=>typeof y!=='number'));
  const box=$('ginst'),team=ours.filter(x=>x.hero).map(x=>x.hero);box.classList.remove('on');document.body.classList.remove('booting');document.body.classList.add('instant');
  startBattle(d.fight,team,b=>{document.body.classList.remove('instant');document.body.classList.add('booting');running=false;MIX.stopMusic();
    const up=b.units.filter(u=>(u.home||u.side)==='party'&&!/^c/.test(u.id)&&S.alive(b,u)&&!(u.status&&/petrified|toadstool/.test(u.status.kind))).length;st.note=(b.over==='party'?'Victory! '+up+' of '+ours.length+' still standing.':b.over==='monsters'?'Defeat.':b.over==='fled'?'You got away.':'You left the fight.')+' Your chance was '+pct(win)+'.';
    box.classList.add('on');draw();},{instant:true,fighters:d.team});}

// ---- the screen
const about=h=>{const q=fighter(h);return 'Attack '+q.attack+', parry '+q.parry+', armour '+q.armour+', life '+q.lifeMax+(q.astralMax?', astral '+q.astralMax:'')+'. '+q.weapon.replace('lab stand-in','lent')+', '+ROA2FIGHT.diceText(q.damage)+(q.missile?', shoots at '+q.missile.value:'')+'.';};
const aboutM=m=>'Attack '+m.attack+', parry '+m.parry+', armour '+m.armour+', life '+ROA2FIGHT.diceText(m.life)+', damage '+ROA2FIGHT.diceText(m.damage)+(m.attacks>1?', '+m.attacks+' attacks a round':'')+(m.spell_list!=null?', casts spells':'')+'.';
const who=(name,small)=>{const w=el('span','ib-who');w.append(el('b',null,name),el('small',null,small));return w;};
function stepper(text,title,down,up,noDown,noUp){const s=el('span','ib-step'),a=btn('\u2212',down),b=btn('+',up);s.title=title;a.disabled=noDown;b.disabled=noUp;s.append(a,el('span',null,text),b);return s;}
const choose=(opts,v,fn,title)=>{const s=el('select');s.title=title;for(const [k,t] of opts){const o=el('option',null,t);o.value=k;s.appendChild(o);}s.value=v;s.onchange=()=>fn(s.value);return s;};
function army(k){const a=st.armies[k],box=el('div','ib-col ib-side'+k),n=size(a),p=points(a),h=el('h3'),tools=el('span','ib-all'),heroes=a.filter(e=>e.p);
  h.append(el('span',null,(k?'Theirs ':'Yours ')+n+'/'+I.MOST));if(heroes.length)tools.append('Levels ',btn('\u2212',()=>change(()=>heroes.forEach(e=>e.level=Math.max(e.p.h.level,e.level-1))),null,'All heroes here down a level'),btn('+',()=>change(()=>heroes.forEach(e=>e.level=Math.max(e.level,Math.min(TOP,e.level+1)))),null,'All heroes here up a level'));
  const clear=btn('Clear',()=>{st.busy=0;change(()=>{st.armies[k]=[];});});clear.disabled=!n;tools.append(clear);h.appendChild(tools);box.appendChild(h);const l=el('div','ib-list');box.appendChild(l);
  if(!n)l.appendChild(el('p','ib-empty','Nobody yet'));
  if(p.bonus){const r=el('div','ib-row');r.title='Fighters in front, with archers and spellcasters behind them, are worth more together than one by one.';r.append(who('Teamwork','Front line and back line'),el('b','ib-pts','+'+num(p.bonus)));l.appendChild(r);}
  let at=0;a.forEach(e=>{const r=el('div','ib-row'),here=e.p?p.each[at++]:p.each.slice(at,at+=e.n).reduce((x,y)=>x+y,0);if(e.p){const q=hero(e);r.title=about(q);r.append(face(q),who(q.name,classOf(q)),stepper('L'+q.level,'Level: raised the way the game raises heroes by itself',()=>change(()=>e.level--),()=>change(()=>e.level++),e.level<=e.p.h.level,e.level>=TOP),el('b','ib-pts',num(here)),btn('\u00d7',()=>change(()=>a.splice(a.indexOf(e),1)),'ib-x','Take out'));}
    else{const m=monsters[e.id-1];r.title=aboutM(m)+' '+num(foeScore(e.id))+' points each.';r.append(picture(m),who(m.name,'Level '+m.level),stepper('\u00d7'+e.n,'How many',()=>change(()=>{if(--e.n<1)a.splice(a.indexOf(e),1);}),()=>change(()=>e.n++),false,n>=I.MOST),el('b','ib-pts',num(here)),btn('\u00d7',()=>change(()=>a.splice(a.indexOf(e),1)),'ib-x','Take out'));}l.appendChild(r);});
  return box;}
function shelf(){const box=el('div','ib-col ib-shelf'),h=el('h3'),tabs=el('span','ib-tabs'),tools=el('span','ib-all'),H=st.tab==='heroes';box.appendChild(h);
  for(const [k,t] of [['heroes','Heroes'],['creatures','Creatures']])tabs.appendChild(btn(t,()=>{st.tab=k;st.scroll=0;draw();},st.tab===k?'on':''));
  const find=el('input');find.type='search';find.placeholder='Find';find.value=st.find;find.oninput=()=>{st.find=find.value;fill();};tools.appendChild(find);
  if(H)tools.appendChild(choose([[0,'Own level'],...[1,3,5,8,10,12,15,18,20].map(n=>[n,'Level '+n])],st.level,v=>{st.level=+v;draw();},'The level heroes join at (never below their own)'));
  else tools.appendChild(btn(st.sort==='points'?'By points':'By name',()=>{st.sort=st.sort==='points'?'name':'points';draw();},null,'Sort the list'));
  h.append(tabs,tools);const l=el('div','ib-list');box.appendChild(l);const full=st.armies.map(a=>size(a)>=I.MOST);
  const adds=x=>[0,1].map(k=>{const b=btn(k?'Theirs':'Yours',()=>change(()=>put(k,x)),'ib-add'+k,k?'Add to their side':'Add to your side');b.disabled=full[k];return b;});
  function fill(){l.innerHTML='';const q=st.find.trim().toLowerCase(),hit=t=>!q||t.toLowerCase().includes(q);
    if(H)for(const p of st.pool){const level=Math.max(p.h.level,st.level),x=raised(p,level),c=classOf(x);if(!hit(x.name+' '+c))continue;const r=el('div','ib-row');r.title=about(x);r.append(face(x),who(x.name,'L'+x.level+' '+c+' \u00b7 '+p.from),el('b','ib-pts',num(heroScore(x))),...adds({p,level:x.level}));l.appendChild(r);}
    else for(const m of real().filter(m=>hit(m.name)).sort((x,y)=>st.sort==='points'?foeScore(x.id)-foeScore(y.id):x.name.localeCompare(y.name)||x.level-y.level)){const r=el('div','ib-row');r.title=aboutM(m);r.append(picture(m),who(m.name,'Level '+m.level),el('b','ib-pts',num(foeScore(m.id))),...adds({id:m.id}));l.appendChild(r);}
    if(!l.children.length)l.appendChild(el('p','ib-empty','Nobody by that name'));}
  fill();return box;}
function draw(){const box=$('ginst'),typing=document.activeElement&&document.activeElement.type==='search'&&box.contains(document.activeElement)?document.activeElement.selectionStart:-1,keep=[...box.querySelectorAll('.ib-list')].map(l=>l.scrollTop),at=box.scrollTop;if(st.scroll===0&&keep.length)keep[2]=0;delete st.scroll;box.innerHTML='';const A=el('div','ib');box.appendChild(A);
  const both=st.armies.every(a=>a.length);
  const head=el('div','ib-head');head.append(btn('Back',close),el('h2',null,'Instant Battle'));A.appendChild(head);if(st.note)A.appendChild(el('p','ib-note',st.note));
  const sc=el('div','ib-score'),us=el('b','ib-us',num(mine())),them=el('b','ib-them',num(theirs()));us.title=them.title='Points: equal points are about an even fight. An ordinary Orc is 100.';sc.append(us,el('span','ib-win'),them);
  const bar=el('div','ib-bar');bar.appendChild(el('i'));A.append(sc,bar);
  const go=el('div','ib-go');go.appendChild(choose([['creatures','Creatures'],['heroes','Heroes'],['mixed','Mixed']],st.rivals,v=>{st.rivals=v;},'Who comes against you with Easy, Even, Hard and Random'));
  for(const [t,w,d] of [['Easy',.8,'Rivals you should beat about 8 times in 10'],['Even',.5,'Rivals you should beat about half the time'],['Hard',.25,'Rivals you should beat about 1 time in 4']]){const b=btn(t,()=>match(w),null,d);b.disabled=!st.armies[0].length;go.appendChild(b);}
  go.append(btn('Random',()=>{change(()=>{st.armies[0]=gather(['creatures','heroes','mixed'][Math.floor(Math.random()*3)],500*Math.pow(12,Math.random()))||START();});match(.5);},null,'Two new armies, about even'),btn('Swap',()=>change(()=>st.armies.reverse()),null,'Change sides'));
  go.appendChild(choose([['','Any place'],...[...new Set(st.grounds.map(g=>g.kind))].sort().map(k=>[k,I.KIND[k]])],st.place,v=>change(()=>{st.place=v;}),'Where the fight is'));
  const f=btn('Fight!',fight,'go');f.disabled=!both||!!st.busy;go.appendChild(f);A.appendChild(go);
  const cols=el('div','ib-cols');cols.append(army(0),army(1),shelf());A.appendChild(cols);
  [...box.querySelectorAll('.ib-list')].forEach((l,i)=>{if(keep[i])l.scrollTop=keep[i];});box.scrollTop=at;if(typing>=0){const f=box.querySelector('input[type=search]');f.focus();f.setSelectionRange(typing,typing);}tell();if(!st.busy)measure();}
window.ROA2INSTANTUI={open,close,state:st,heroScore,foeScore,match,fight,mine,theirs,odds,score,put,change,draw,raised,gather};
})();
