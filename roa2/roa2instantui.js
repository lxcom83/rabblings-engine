/* The Instant Battle screen of Star Trail's start menu: pick heroes and creatures, see both sides' points and the chance
   to win, and fight. The heroes that fight are copies: nothing that happens here touches a saved game or the roster.
   What fights and points are is in roa2instant.js and roa2points.js; this uses the game page's own state (roa2lab.html). */
(function(){
'use strict';
const I=ROA2INSTANT,S=ROA2BATTLE,TOP=20;
const st={pool:null,team:[],foes:new Map(),place:'',sort:'points',find:'',note:'',grounds:null,cache:new Map()};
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
function fighter(h){const f=ROA2FIGHT.heroFighter(h,fightCtx());f.magic=spellBook?I.magicOf(f,spellBook.spells,(u,s,hard)=>ROA2SPELLS.chance(u,s,hard,spellRules().cast_bonus||0)):{};return f;}
const heroScore=h=>I.heroPoints(fighter(h),book().hero),party=()=>I.partyPoints(teamHeroes().map(fighter),book().hero);
const foeScore=id=>book().points[id]||(monsters[id-1]?I.heroPoints(I.typical(monsters[id-1]),book().hero):0);
const real=()=>monsters.filter(m=>m.life.count||m.life.plus);
const teamHeroes=()=>st.team.map(t=>raised(t.p,t.level)),mine=()=>party().all;
const foeIds=()=>[...st.foes].flatMap(([id,n])=>Array(n).fill(id)),theirs=()=>I.total(foeIds().map(foeScore));
function picture(m){const set=figures(m.picture),q=set&&S.pose(set,{monster:m.id},'stand',1),f=q&&q.frames[0];const c=el('canvas','ib-fig');c.width=48;c.height=48;
  if(f&&f.c){const k=Math.min(1.5,46/f.c.width,46/f.c.height),w=Math.round(f.c.width*k),h=Math.round(f.c.height*k),g=c.getContext('2d');g.imageSmoothingEnabled=k<1;g.drawImage(f.c,(48-w)>>1,47-h,w,h);}return c;}
let roster=null;function face(h){if(!roster){if(!artHeads)loadCharArt();roster=ROA2ROSTER.adapter({rules,heads:()=>artHeads,figures:()=>artFigs,modPortraits:()=>modPortraits,ready:[],skillTests:()=>skillTests});}
  const w=el('span','ib-face');try{const p=roster.portrait(h);if(p)w.appendChild(p);}catch(e){}return w;}
const classOf=h=>(ROA2CHARS.describeHero(h,rules)||{}).class||'';
const num=n=>Math.round(n).toLocaleString('en-AU');

function add(id,n){const have=foeIds().length,now=st.foes.get(id)||0,to=Math.max(0,Math.min(now+n,now+I.MOST-have));if(to)st.foes.set(id,to);else st.foes.delete(id);st.note='';draw();}
// creatures to match the party: the points that give about this chance to win
function match(win){const all=mine();if(!all)return;const b=book(),target=all*Math.pow(1/win-1,1/b.steep),pts={};for(const m of real())pts[m.id]=foeScore(m.id);
  const r=I.opponents(pts,target,Math.random);st.foes=new Map();if(r)for(const id of r.ids)st.foes.set(id,(st.foes.get(id)||0)+1);st.note='';draw();}
function open(){applySet('fight');if(!st.pool||st.stale){st.pool=pool().map((x,i)=>({...x,id:i}));st.cache.clear();st.stale=false;st.team=st.pool.slice(0,6).map(p=>({p,level:p.h.level}));}
  if(!st.grounds)st.grounds=I.grounds(fights,fields);$('ginst').classList.add('on');if(!st.foes.size)match(.5);else draw();}
function close(){$('ginst').classList.remove('on');st.stale=true;}

function fight(){const ids=foeIds();if(!ids.length||!st.team.length)return;const of=st.grounds.filter(g=>st.place===''||g.kind===+st.place);if(!of.length)return;
  let f=null;for(let k=0;k<30&&!f;k++){const g=of[Math.floor(Math.random()*of.length)].fight;f=I.setUp(g,fields[g.scenario],ids);}if(!f){st.note='No room for that many there.';draw();return;}
  applySet('fight');const win=I.chance(mine(),theirs(),book().steep),seen=new Map(),team=teamHeroes().map(copy);
  // the battle knows heroes by name: the same hero picked twice gets a number
  for(const h of team){const n=(seen.get(h.name)||0)+1;seen.set(h.name,n);if(n>1)h.name+=' '+n;}
  const box=$('ginst');box.classList.remove('on');document.body.classList.remove('booting');document.body.classList.add('instant');
  startBattle(f,team,b=>{document.body.classList.remove('instant');document.body.classList.add('booting');running=false;MIX.stopMusic();
    const up=team.filter(h=>h.life>0).length;st.note=(b.over==='party'?'Victory! '+up+' of '+team.length+' still standing.':b.over==='monsters'?'Defeat.':b.over==='fled'?'You got away.':'You left the fight.')+' Your chance was '+Math.round(100*win)+'%.';
    box.classList.add('on');draw();},{instant:true});}

function draw(){const box=$('ginst'),keep=[...box.querySelectorAll('.ib-list')].map(l=>l.scrollTop);box.innerHTML='';const A=el('div','ib');box.appendChild(A);
  const a=mine(),b=theirs(),n=foeIds().length,win=I.chance(a,b,book().steep);
  const head=el('div','ib-head');head.append(btn('Back',close),el('h2',null,'Instant Battle'));A.appendChild(head);if(st.note)A.appendChild(el('p','ib-note',st.note));
  // the two scores and the chance
  const sc=el('div','ib-score');sc.title='The two sides\' points. Equal points are an even fight. The points come from thousands of trial fights the computer played against itself; playing well does better, and so do experienced parties.';
  sc.append(el('b','ib-us',num(a)),el('span','ib-win',st.team.length&&n?Math.round(100*win)+'% to win':'Pick both sides'),el('b','ib-them',num(b)));
  const bar=el('div','ib-bar'),fill=el('i');fill.style.width=(a+b?100*a/(a+b):50)+'%';bar.appendChild(fill);A.append(sc,bar);
  const go=el('div','ib-go');go.append(btn('Easy',()=>match(.8),null,'Creatures you should beat about 8 times in 10'),btn('Even',()=>match(.5),null,'Creatures you should beat about half the time'),btn('Hard',()=>match(.25),null,'Creatures you should beat about 1 time in 4'));
  const place=el('select');place.title='Where the fight is';for(const [v,t] of [['','Any place'],...[...new Set(st.grounds.map(g=>g.kind))].sort().map(k=>[k,I.KIND[k]])]){const o=el('option',null,t);o.value=v;place.appendChild(o);}place.value=st.place;place.onchange=()=>{st.place=place.value;};
  const f=btn('Fight!',fight,'go');f.disabled=!st.team.length||!n;go.append(place,f);A.appendChild(go);
  const cols=el('div','ib-cols');A.appendChild(cols);
  // the heroes
  const bonus=party().bonus,L=el('div','ib-col');cols.appendChild(L);const all=el('span','ib-all');all.append('All levels ',btn('\u2212',()=>{st.team.forEach(t=>t.level=Math.max(t.p.h.level,t.level-1));draw();},null,'Everyone down a level'),btn('+',()=>{st.team.forEach(t=>t.level=Math.max(t.level,Math.min(TOP,t.level+1)));draw();},null,'Everyone up a level'));
  const lh=el('h3',null,'Heroes '+st.team.length+'/6');lh.appendChild(all);L.appendChild(lh);const hl=el('div','ib-list');L.appendChild(hl);
  if(bonus){const r=el('div','ib-row on');r.title='Fighters in front, with archers and spellcasters behind them, are worth more together than one by one.';const w=el('span','ib-who');w.append(el('b',null,'Teamwork'));r.append(w,el('b','ib-pts','+'+num(bonus)));hl.appendChild(r);}
  for(const p of [...st.team.map(t=>t.p),...st.pool.filter(p=>!st.team.some(t=>t.p===p))]){const t=st.team.find(x=>x.p===p),h=raised(p,t?t.level:p.h.level),r=el('div','ib-row'+(t?' on':'')),q=ROA2FIGHT.heroFighter(h,fightCtx());
    r.title='Attack '+q.attack+', parry '+q.parry+', armour '+q.armour+', life '+q.lifeMax+(q.astralMax?', astral '+q.astralMax:'')+'. '+q.weapon.replace('lab stand-in','lent')+', '+ROA2FIGHT.diceText(q.damage)+(q.missile?', shoots at '+q.missile.value:'')+'.';
    const who=el('span','ib-who');who.append(el('b',null,h.name),el('small',null,classOf(h)+' \u00b7 '+p.from));r.append(face(h),who);
    if(t){const lv=el('span','ib-step');lv.title='Level: raised the way the game raises heroes by itself';const dn=btn('\u2212',()=>{t.level--;draw();}),upb=btn('+',()=>{t.level++;draw();});dn.disabled=t.level<=p.h.level;upb.disabled=t.level>=TOP;lv.append(dn,el('span',null,'L'+h.level),upb);r.appendChild(lv);}
    else r.appendChild(el('span','ib-step','L'+h.level));
    r.appendChild(el('b','ib-pts',num(heroScore(h))));const pick=btn(t?'Out':'In',()=>{if(t)st.team.splice(st.team.indexOf(t),1);else st.team.push({p,level:p.h.level});st.note='';draw();});pick.disabled=!t&&st.team.length>=6;r.appendChild(pick);hl.appendChild(r);}
  // the creatures
  const R=el('div','ib-col');cols.appendChild(R);const rh=el('h3',null,'Creatures '+n+'/'+I.MOST),tools=el('span','ib-all');const find=el('input');find.type='search';find.placeholder='Find';find.value=st.find;find.oninput=()=>{st.find=find.value;list();};
  const by=btn(st.sort==='points'?'By points':'By name',()=>{st.sort=st.sort==='points'?'name':'points';draw();},null,'Sort the list'),clear=btn('Clear',()=>{st.foes.clear();draw();});clear.disabled=!n;tools.append(find,by,clear);rh.appendChild(tools);R.appendChild(rh);const ml=el('div','ib-list');R.appendChild(ml);
  function list(){ml.innerHTML='';const q=st.find.trim().toLowerCase(),ms=real().filter(m=>!q||m.name.toLowerCase().includes(q)||st.foes.has(m.id)).sort((x,y)=>(st.foes.has(y.id)-st.foes.has(x.id))||(st.sort==='points'?foeScore(x.id)-foeScore(y.id):x.name.localeCompare(y.name)||x.level-y.level));
    for(const m of ms){const c=st.foes.get(m.id)||0,r=el('div','ib-row'+(c?' on':'')),who=el('span','ib-who');who.append(el('b',null,m.name),el('small',null,'Level '+m.level));r.title='Attack '+m.attack+', parry '+m.parry+', armour '+m.armour+', life '+ROA2FIGHT.diceText(m.life)+', damage '+ROA2FIGHT.diceText(m.damage)+(m.attacks>1?', '+m.attacks+' attacks a round':'')+(m.spell_list!=null?', casts spells':'')+'.';
      const s=el('span','ib-step'),dn=btn('\u2212',()=>add(m.id,-1)),upb=btn('+',()=>add(m.id,1));dn.disabled=!c;upb.disabled=n>=I.MOST;s.append(dn,el('span',null,String(c)),upb);r.append(picture(m),who,el('b','ib-pts',num(foeScore(m.id))),s);ml.appendChild(r);}}
  list();[...box.querySelectorAll('.ib-list')].forEach((l,i)=>{if(keep[i])l.scrollTop=keep[i];});}
window.ROA2INSTANTUI={open,close,state:st,heroScore,foeScore,match,fight,mine,theirs};
})();
