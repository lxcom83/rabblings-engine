/* Where World of Xeen and Swords of Xeen keep their games: the engine's shared saves (lib/saves.js), one automatic game and ten named places for each of the two.
   This file only knows what an older version of this page kept under which name, and which copies of the game belong to the same player. Our own code.
     const s=XeenSaves.create({copy(a) -> bytes of the small file a copy is known by (its .CUR), or null; same(a) -> fingerprints of the player's other copies of it;
       old(a) -> names the automatic game had before, newest way first; whole() -> the name before that; ruleset, mods(), storage})     a: 'world' or 'swords'
     s.auto(a), s.putAuto(a,text)     s.list(a), s.put(a,i,name,text,{war,lvl}), s.data(a,slot)     s.foreign(a), s.adopt(a,id)
     s.away(a,text) puts a game aside: {ok, slot, dropped, error}     s.asides(a) lists those     s.loads(a,{auto:false, also:the original's own saves from wox.js}) is what a Load menu shows     s.forget(a) empties the automatic place
     XeenSaves.problem(game) says in words what is wrong with a game read from a file, or null
   Every game has a mark of its own (gid). The automatic place never goes from one game to another without the first being put aside. */
/*   s.exportText(a,slot), s.exportName(a,slot), s.importText(a,text)     s.notes: what the last game read had to say, s.error: why the last one could not be read or kept */
(function(root){
'use strict';
const R=(typeof module!=='undefined'&&module.exports)?require('../lib/saves.js'):root.RabSaves;
const PLACES=10,ASIDES=20,GAME={world:'xeen',swords:'xeen-swords'},place=i=>'place'+(i+1),SIDES=['clouds','dark','swords'];
const thing=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=v=>typeof v==='number'&&isFinite(v),numOr=v=>v==null||num(v),setLike=v=>v==null||(thing(v)&&Array.isArray(v.__set));
/* is this a whole game, as saveText in main.js writes it? A file may come from anywhere, so all that the page leans on is looked at before anything is changed */
function problem(d){const no=t=>'This saved game is damaged: '+t+'.';if(!thing(d)||!thing(d.plays))return no('there is no game in it');
 const deep=(v,n)=>{if(!v||typeof v!=='object')return true;if(n>40)return false;if('__set' in v&&!Array.isArray(v.__set))return false;if('__map' in v&&!(Array.isArray(v.__map)&&v.__map.every(x=>Array.isArray(x)&&x.length===2)))return false;return Object.values(v).every(x=>deep(x,n+1));};
 if(!deep(d,0))return no('its lists are not whole');
 const names=Object.keys(d.plays);if(!names.length||names.some(k=>!SIDES.includes(k)||!thing(d.plays[k])))return no('it names a world this game does not have');
 if(d.done!=null&&!(Array.isArray(d.done)&&d.done.every(x=>typeof x==='string')))return no('the list of what has been done is wrong');
 if(d.side!=null&&!SIDES.includes(d.side))return no('it does not say which world the party is in');
 for(const k of ['map','lx','ly','yaw','at'])if(!numOr(d[k]))return no('the place of the party is wrong');
 const hero=m=>thing(m)&&typeof m.name==='string'&&num(m.hp)&&num(m.level)&&['maxHp','sp','maxSp','exp','born','slot'].every(k=>numOr(m[k]))&&(m.stats==null||Array.isArray(m.stats)&&m.stats.every(s=>thing(s)&&num(s.value)))
  &&(m.gear==null||Array.isArray(m.gear)&&m.gear.every(g=>thing(g)&&typeof g.cat==='string'&&numOr(g.id)&&numOr(g.mat)&&numOr(g.bonus)))&&(m.cond==null||thing(m.cond))&&setLike(m.spells)&&(m.awards==null||Array.isArray(m.awards))&&(m.skills==null||Array.isArray(m.skills)||thing(m.skills));
 let heroes=0;for(const k of names){const P=d.plays[k];if(P.home!=null&&!SIDES.includes(P.home))return no('it does not say where the party set out');
  if(P.party!=null){if(!thing(P.party)||!Array.isArray(P.party.members)||P.party.members.length>8)return no('there is no party in it');if(!P.party.members.every(hero))return no('one of its heroes is not whole');heroes+=P.party.members.length;}
  if(P.roster!=null&&!(Array.isArray(P.roster)&&P.roster.every(hero)))return no('the heroes at the inn are not whole');
  if(P.marks!=null&&!(thing(P.marks)&&Array.isArray(P.marks.__map)&&P.marks.__map.every(([,v])=>thing(v)&&Array.isArray(v.__set))))return no('the marks of its quests are not whole');
  if(P.edits!=null&&!(Array.isArray(P.edits)&&P.edits.every(e=>thing(e)&&(e.side==null||SIDES.includes(e.side)))))return no('the changes to its maps are not whole');
  if(P.pack!=null&&!(Array.isArray(P.pack)&&P.pack.every(x=>thing(x)&&(x.g==null||thing(x.g)))))return no('the pack is not whole');
  for(const f of ['gold','gems','food','day','year','minutes','playedMs','bank','bankGems','exp'])if(!numOr(P[f]))return no('its '+f+' is not a number');
  for(const k of ['loot','found']){const L=P[k];if(L!=null&&!(thing(L)&&numOr(L.gold)&&numOr(L.gems)&&Array.isArray(L.items)&&L.items.every(g=>thing(g)&&typeof g.cat==='string')&&Array.isArray(L.special)&&(L.got==null||Array.isArray(L.got))))return no('what lies there for the party is not whole');}}
 return heroes?null:no('there is nobody in the party');}
/* the mark of a game (games from before there were marks: by when they were saved), and how far along it is */
const gidOf=d=>d&&(d.gid||'old'+(d.at||0)),party=d=>Object.values(d.plays||{}).flatMap(P=>P&&P.party&&P.party.members||[]),sum=(L,f)=>L.reduce((t,m)=>t+(+m[f]||0),0),played=d=>Math.max(0,...Object.values(d.plays||{}).map(P=>+(P&&P.playedMs)||0));
const further=(x,y)=>{const f=d=>[sum(party(d),'level'),sum(party(d),'exp'),played(d)],p=f(x),q=f(y);for(let i=0;i<3;i++)if(p[i]!==q[i])return p[i]-q[i];return 0;};
function create(o){const st=o.storage||localStorage,get=k=>{try{return st.getItem(k);}catch(e){return null;}},open=new Map(),S={notes:[],error:''};
 const bring=v=>{if(typeof v==='string')v=JSON.parse(v);return v&&v.plays?{save:v}:null;};
 /* the store for one adventure and the copy of it that is loaded. Games of older versions come in the first time; the old ones stay where they were */
 function store(a){const b=o.copy(a);if(!b)return null;const id=R.fingerprint(b),mods=o.mods?o.mods():[],key=a+id+mods.map(m=>m.id).join();if(open.has(key))return open.get(key);
  const T=R.open({game:GAME[a],id,version:1,ruleset:o.ruleset?{version:o.ruleset(a)}:null,mods,storage:st});open.set(key,T);
  const has=s=>T.list().some(x=>x.slot===s),kin=new Set(o.same?o.same(a):[]);
  if(!has('auto'))for(const k of o.old?o.old(a):[])if(T.legacy(k,'auto','Automatic',bring))break;
  if(!has('auto')&&o.whole)try{const v=JSON.parse(get(o.whole())||'null');if(v&&v.plays){const mine=k=>(k==='swords'?'swords':'world')===a;if(Object.keys(v.plays).some(mine)){for(const k of Object.keys(v.plays))if(!mine(k))delete v.plays[k];T.save('auto',{save:v},'Automatic');}}}catch(e){}
  let names=[];try{names=JSON.parse(get('xeenlab-slots:'+a)||'[]')||[];}catch(e){}
  for(let i=0;i<PLACES;i++)if(names[i]&&!has(place(i)))T.legacy('xeenlab-slots:'+a+':'+i,place(i),names[i].name,v=>{const d=bring(v);if(d)Object.assign(d,{at:names[i].at,war:names[i].war,lvl:names[i].lvl});return d;});
  if(!has('aside'))T.legacy('xeenlab-backup:'+a,'aside','Put aside',bring);
  for(const x of T.others())if(kin.has(x.id)&&!has(x.slot))T.adopt(x.id,x.slot);   /* the player's other copy of the same game */
  return T;}
 function read(a,slot){const T=store(a);S.notes=[];S.error='';if(!T||!T.list().some(x=>x.slot===slot))return null;const r=T.load(slot);if(!r.ok||!r.data||!r.data.save){S.error=r.error||'That save can\'t be read.';return null;}const bad=problem(r.data.save);if(bad){S.error=bad;return null;}S.notes=r.notes||[];return r.data;}
 const text=d=>d&&JSON.stringify(d.save),write=(a,slot,t,label,more)=>{const T=store(a);if(!T)return false;const r=T.save(slot,Object.assign({save:JSON.parse(t)},more),label);if(!r.ok)S.error=r.error;return r.ok;};
 /* what is in each place: {name, at, war, lvl} or null */
 function list(a){const T=store(a),out=Array(PLACES).fill(null);if(!T)return out;for(const x of T.list()){const m=/^place(\d+)$/.exec(x.slot);if(!m||+m[1]<1||+m[1]>PLACES)continue;const r=x.broken?null:T.load(x.slot),d=r&&r.ok&&r.data||{};
   out[+m[1]-1]={name:x.label||'Unnamed',at:d.at||Date.parse(x.saved)||0,war:d.war,lvl:d.lvl,gid:d.save?gidOf(d.save):null};}return out;}
 /* the games put aside, newest first: {slot, at, lvl, war, save} */
 const about=(slot,d)=>({slot,at:d.at||0,war:Object.values(d.plays||{}).some(P=>P&&P.war)?1:0,lvl:Math.max(1,...party(d).map(m=>m.level|0)),gid:gidOf(d),save:d});
 function asides(a){const T=store(a),out=[];if(T)for(const x of T.list())if(/^aside\d*$/.test(x.slot)&&!x.broken){const r=T.load(x.slot);if(r.ok&&r.data&&!problem(r.data.save))out.push(about(x.slot,r.data.save));}return out.sort((p,q)=>q.at-p.at);}
 /* a game goes aside: into its own place there if it has one, else into a new one. Only when all are taken does the least of them go, and the caller is told which */
 function away(a,t){const T=store(a),d=JSON.parse(t),bad=problem(d);if(!T||bad)return {ok:false,error:bad||'Add your game files first.'};if(d.gid&&!/^old/.test(d.gid)&&played(d)<30000)return {ok:true,slot:null};   /* hardly begun: nothing to keep. Games from older versions were not timed from their beginning, so they always count */
  const L=asides(a),same=L.find(x=>x.gid===gidOf(d));if(same&&further(same.save,d)>0)return {ok:true,slot:same.slot};
  const all=T.list().map(x=>x.slot),free=same?same.slot:['aside',...Array.from({length:ASIDES-1},(_,i)=>'aside'+(i+2))].find(s=>!all.includes(s));let slot=free,dropped=null;
  if(!slot){const least=L.slice().sort((x,y)=>further(x.save,y.save))[0];if(!least)return {ok:false,error:'There is no room to put a game aside.'};dropped=least;if(further(least.save,d)>0)return {ok:true,slot:null,dropped:about(null,d)};slot=least.slot;}
  const r=T.save(slot,{save:d},'Put aside');return r.ok?{ok:true,slot,dropped}:{ok:false,error:r.error};}
 /* the automatic place. Another game in it is put aside first, and if that cannot be done nothing is written */
 function putAuto(a,t){S.error='';S.said='';const T=store(a);if(!T)return false;const d=JSON.parse(t),bad=problem(d);if(bad){S.error=bad;return false;}
  const was=T.list().some(x=>x.slot==='auto')?T.load('auto'):null;
  if(was&&!(was.ok&&was.data&&was.data.save&&!problem(was.data.save)))try{const k='rabsave:'+GAME[a]+':'+R.fingerprint(o.copy(a))+':auto',raw=get(k);if(raw!=null&&get(k+'-damaged')==null)st.setItem(k+'-damaged',raw);}catch(e){S.error='The damaged game kept here could not be moved out of the way, so this one is not being saved.';return false;}   /* never thrown away */
  if(was&&was.ok&&was.data&&was.data.save&&!problem(was.data.save)&&gidOf(was.data.save)!==gidOf(d)){const r=away(a,JSON.stringify(was.data.save));if(!r.ok){S.error='The game kept here before could not be put aside, so this one is not being saved. '+r.error;return false;}
   if(r.dropped)S.said='All the places for games put aside are taken: the least of them, from '+new Date(r.dropped.at).toLocaleString()+', is gone.';}
  return write(a,'auto',t,'Automatic');}
 /* what a Load menu lists: the ten places, and in the empty ones (ours) the automatic game and those put aside. More than ten: the list goes on below */
 function loads(a,o={}){const out=list(a),r=o.auto===false?null:read(a,'auto'),day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),more=[];
  if(r){const x=about('auto',r.save);if(!out.some(p=>p&&p.gid===x.gid&&p.at>=x.at))more.push(Object.assign(x,{name:'Automatic '+day(x.at)}));}
  for(const x of asides(a))if(!more.some(y=>y.gid===x.gid&&y.save&&further(y.save,x.save)>=0))more.push(Object.assign(x,{name:'Aside '+day(x.at)}));
  for(const x of (o.also||[]).map(x=>Object.assign({},x))){const i=x.number-1;if(i>=0&&i<PLACES&&!out[i])out[i]=x;else more.push(x);}   /* the original's own saves, each in its own row where that is free */
  for(const x of more){delete x.save;const i=out.findIndex(p=>!p);if(i>=0)out[i]=x;else out.push(x);}return out;}
 return Object.assign(S,{PLACES,list,auto:a=>text(read(a,'auto')),putAuto,away,asides,loads,gidOf,forget:a=>{const T=store(a);if(T)T.remove('auto');},
  put:(a,i,name,t,more)=>write(a,place(i),t,String(name).slice(0,20),Object.assign({at:Date.now()},more)),data:(a,s)=>text(read(a,typeof s==='number'?place(s):s)),
  /* a game kept with a copy this page has not been told belongs to the same player: {id, saved} of the newest, or null */
  foreign(a){const T=store(a);if(!T)return null;return T.others().filter(x=>x.slot==='auto').sort((p,q)=>String(q.saved).localeCompare(String(p.saved)))[0]||null;},
  adopt(a,id){const T=store(a);if(!T)return false;let ok=false;for(const x of T.others())if(x.id===id&&!T.list().some(y=>y.slot===x.slot)){const r=T.adopt(id,x.slot);if(x.slot==='auto')ok=r.ok;}return ok;},
  exportText:(a,slot)=>{const T=store(a);return T&&T.exportText(slot);},exportName:(a,slot)=>{const T=store(a);return T?T.exportName(slot):'';},
  /* a save file: into the first empty place, or beside them where there is none. {ok, place, error} */
  importText(a,t){const T=store(a);if(!T)return {ok:false,error:'Add your game files first.'};const L=list(a),i=L.findIndex(x=>!x);if(i<0)return {ok:false,error:'All ten places are full. Save over one of them first, or this file has nowhere to go.'};
   const r=T.importText(t,place(i));if(r.ok&&!read(a,place(i))){T.remove(place(i));return {ok:false,error:S.error||'That file is not a saved game of this game.'};}return r.ok?{ok:true,place:i,notes:r.notes}:r;}});}
const XeenSaves={create,PLACES,problem,gidOf};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenSaves;else root.XeenSaves=XeenSaves;
})(typeof self!=='undefined'?self:this);
