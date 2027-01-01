/* Star Trail's rules as YAML (rulesets/startrail/): writing the files, and laying them over the tables the game runs on.
   The page reads every file at each start; a mod's files go over them the same way, entry by entry by id. Numbers, names
   and rules only: descriptions, story and talk are read from the player's own files. Works in the browser and in node. */
(function(root){
'use strict';
const GAME='star-trail',VERSION=1;
const SIDES={6:1,20:2,3:3,4:4,100:5};
const isDice=v=>v&&typeof v==='object'&&'sides' in v&&'plus' in v&&'code' in v;
const diceOut=v=>v.count?v.count+'d'+v.sides+(v.plus?(v.plus>0?'+':'')+v.plus:''):String(v.plus);
function diceIn(t){const m=/^(\d+)d(\d+)([+-]\d+)?$/.exec(String(t).trim());if(m){if(+m[1]>100)throw new Error('"'+t+'" is more than 100 dice');if(!SIDES[m[2]])throw new Error('dice can be d3, d4, d6, d20 or d100, not d'+m[2]);return {count:+m[1],sides:+m[2],code:SIDES[m[2]],plus:+(m[3]||0)};}
  if(/^-?\d+$/.test(String(t).trim()))return {count:0,sides:0,code:0,plus:+t};throw new Error('"'+t+'" is not dice (write 2d6+1, or a number)');}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const plain=(v,k)=>{if(isDice(v)){let t=null;try{const q=diceOut(v);if(same(diceIn(q),v))t=q;}catch(e){}return t!=null?t:{...v};}   // (a few casters use dice codes whose sides are not known: kept as they are)
  if(Array.isArray(v))return v.map(x=>plain(x));if(v&&typeof v==='object'){const o={};for(const k in v)if(typeof v[k]!=='function'&&v[k]!==undefined)o[k]=plain(v[k],k);return o;}return v;};
const flow=v=>v===null?'null':Array.isArray(v)?'['+v.map(flow).join(', ')+']':typeof v==='object'?'{'+Object.keys(v).map(k=>(/^[A-Za-z_]\w*$/.test(k)?k:JSON.stringify(k))+': '+flow(v[k])).join(', ')+'}':typeof v==='string'?JSON.stringify(v):String(v);
// one line for each field; small lists and groups stay on their line
const entry=(o,ind)=>Object.keys(o).map((k,i)=>(i?ind:'')+k+': '+flow(o[k])).join('\n');

// The tables, file by file. T is what the page runs on (see bind there). kind: list = entries with an id; map = one group of
// fields; names = a plain list of words.
const S=(file,key,kind,get,note)=>({file,key,kind,get,note});
const SECTIONS=[
  S('characters','gods','names',T=>T.rules.gods,'in the order the game numbers them, from 1'),
  S('characters','illnesses','names',T=>T.rules.illnesses),
  S('characters','classes','list',T=>T.rules.classes,'skills and spells: the starting value of each, in the order of the lists below'),
  S('characters','skills','list',T=>T.rules.skills),
  S('characters','skill_tests','list',T=>T.skillTests,'the three attributes a skill is tested on, and the tries to raise it at a new level'),
  S('characters','level_rules','map',T=>T.level),
  S('characters','starting_kit','map',T=>T.kit),
  S('spells','spells','list',T=>T.spells,'test, cost in astral points (-1: it depends), when (-1 outside battles, 0 any time, 1 battles only), what it is aimed at'),
  S('spells','spell_rules','map',T=>T.spellRules,'read from the program (game); auto_min_chance is (ours)'),
  S('spells','battle_spells','keyed',T=>T.battleSpells,'what a spell does in a battle, read from the program (game)'),
  S('spells','monster_spells','list',T=>T.monsterSpells,"the creatures' own fourteen spells: each does what the spell 'as' does, at this cost and with this test"),
  S('spells','spell_lists','list',T=>T.spellLists,"which of them each kind of caster knows (a monster's spell_list)"),
  S('items','items','list',T=>T.rules.items,'type: a sum of 1 armour, 2 weapon, 8 food and drink ...; price in bits (100 to a ducat); weight in ounces'),
  S('items','weapons','rows',T=>T.arms&&T.arms.weapons,"a weapon's numbers; an item points here with its row"),
  S('items','armour','rows',T=>T.arms&&T.arms.armour,"armour's numbers; an item points here with its row"),
  S('items','ranged','rows',T=>T.arms&&T.arms.ranged,'change to the damage in each distance band (-99: out of reach)'),
  S('monsters','monsters','list',T=>T.monsters,'dice as 2d6+1'),
  S('combat','combat','map',T=>T.combat,"the original's rules (Classic)"),
  S('combat','combat_presets','map',T=>T.presets,'the other rule sets the options offer (ours)'),
  S('places','place_rules','map',T=>T.place,'(ours) where the program was not read'),
  S('places','shops','list',T=>T.towns&&T.towns.shops,'price_change in percent; always: item numbers it never runs out of'),
  S('places','inns','list',T=>T.towns&&T.towns.inns),S('places','taverns','list',T=>T.towns&&T.towns.taverns),
  S('places','healers','list',T=>T.towns&&T.towns.healers),S('places','smiths','list',T=>T.towns&&T.towns.smiths),
  S('travel','travel_rules','map',T=>T.travel,'(ours)'),S('travel','camp_rules','map',T=>T.camp,'(ours); the skill numbers are those of characters.yaml'),
  S('travel','needs','map',T=>T.needs,'hunger and thirst, read from the program (game)'),
  S('music','place_songs','map',T=>T.placeSongs,'which of the music files plays in which place')];
const FILES=[...new Set(SECTIONS.map(s=>s.file))];
const classOut=(c,T)=>{const o={...c};for(const [k,L] of [['skills',T.rules.skills],['spells',T.rules.spells]])if(o[k]&&!Array.isArray(o[k]))o[k]=L.map(s=>o[k][s.name]===undefined?null:o[k][s.name]);return o;};
const classIn=(c,T)=>{const o={...c};for(const [k,L] of [['skills',T.rules.skills],['spells',T.rules.spells]])if(Array.isArray(o[k])){const m={};o[k].forEach((v,i)=>{if(v!=null&&L[i])m[L[i].name]=v;});o[k]=m;}return o;};
function write(T){const out={};for(const f of FILES){let t='# Star Trail (Realms of Arkania 2), vanilla ruleset: '+f+'. Read from the game; see README.md.\nformat: "rabblings-ruleset"\nversion: '+VERSION+'\ngame: "'+GAME+'"\n';
    for(const s of SECTIONS.filter(s=>s.file===f)){const v=s.get(T);if(!v)continue;t+='\n'+(s.note?'# '+s.note+'\n':'')+s.key+':';
      if(s.kind==='names')t+=' '+flow(v)+'\n';
      else if(s.kind==='map')t+='\n'+entry(plain(v),'  ').replace(/^/,'  ')+'\n';
      else{const L=s.kind==='keyed'?Object.keys(v).map(k=>({id:+k,...v[k]})):s.kind==='rows'?v.map((x,i)=>x&&({id:i,...x})):[...v];
        t+='\n'+L.filter(Boolean).map(x=>'  - '+entry(plain(s.key==='classes'?classOut(x,T):x),'    ')).join('\n')+'\n';}}
    out[f]=t;}return out;}

// ---------- laying a file over the tables ----------
const BAD=['__proto__','constructor','prototype'];
function safe(v,d=0){if(d>12)throw new Error('too many groups inside groups');if(v&&typeof v==='object')for(const k of Object.keys(v)){if(BAD.includes(k))throw new Error('"'+k+'" cannot be used as a name');safe(v[k],d+1);}}
// a field keeps its kind: a word stays a word, a list a list, a group a group (what a battle spell costs or how long it lasts may be either)
function kind(old,v,where){if(old==null||where.startsWith('battle_spells')&&typeof v!=='object'&&typeof old!=='object')return;
  if(typeof old==='string'&&typeof v!=='string')throw new Error(where+' must be text');if(typeof old==='boolean'&&typeof v!=='boolean')throw new Error(where+' must be true or false');
  if(Array.isArray(old)!==Array.isArray(v)||typeof old==='object'&&(v===null||typeof v!=='object')&&!isDice(old))throw new Error(where+' must be a '+(Array.isArray(old)?'list':'group of fields, or a single value')+' as in the original');}
const revive=(old,v,where)=>{if(isDice(old)&&(typeof v==='string'||typeof v==='number'))return diceIn(v);kind(old,v,where);if(old!=null&&typeof old==='number'&&typeof v!=='number'&&v!==null)throw new Error(where+' must be a number');
  if(Array.isArray(v))return v.map((x,i)=>revive(Array.isArray(old)?old[i]:undefined,x,where));if(v&&typeof v==='object'){const o=old&&typeof old==='object'&&!Array.isArray(old)?{...old}:{};for(const k of Object.keys(v))o[k]=revive(old&&old[k],v[k],where+'.'+k);return o;}return v;};
const assign=(target,src,where)=>{for(const k of Object.keys(src)){if(k==='id'||k==='delete')continue;const o=target[k],v=src[k];if(o&&typeof o==='object'&&!Array.isArray(o)&&!isDice(o)&&v&&typeof v==='object'&&!Array.isArray(v))assign(o,v,where+'.'+k);else target[k]=revive(o,v,where+'.'+k);}};
// returns {changed, errors:[]}; a bad entry is left out and named, the rest still applies
function apply(T,data,name){const errors=[];let changed=0;const known=new Map(SECTIONS.map(s=>[s.key,s]));
  for(const key of Object.keys(data||{})){if(['format','version','game','id','name','author','ruleset'].includes(key))continue;const s=known.get(key),v=data[key];if(!s){errors.push(name+': "'+key+'" is not a part of the rules');continue;}const live=s.get(T);if(!live)continue;
    if(s.kind==='names'){if(Array.isArray(v)){v.forEach((x,i)=>{if(live[i]!==x){live[i]=x;changed++;}});}else errors.push(name+': '+key+' must be a list');continue;}
    if(s.kind==='map'){if(!v||typeof v!=='object'||Array.isArray(v)){errors.push(name+': '+key+' must be a group of fields');continue;}const b=JSON.stringify(live);try{safe(v);assign(live,v,key);}catch(e){errors.push(name+': '+e.message);}if(JSON.stringify(live)!==b)changed++;continue;}
    if(!Array.isArray(v)){errors.push(name+': '+key+' must be a list of entries with an id');continue;}
    for(const x0 of v){if(!x0||typeof x0!=='object'||x0.id==null){errors.push(name+': an entry of '+key+' has no id');continue;}const x=key==='classes'?classIn(x0,T):x0,id=x.id;
      try{safe(x);if(s.kind!=='list'&&!(Number.isInteger(id)&&id>=0&&id<10000))throw new Error(key+' '+id+': the id must be a whole number');let i=s.kind==='list'?live.findIndex(e=>e&&e.id===id):id,cur=live[i];
        if(x.delete===true){if(s.kind==='keyed'){delete live[id];changed++;}else if(i<0||!cur)throw new Error(key+' '+id+' does not exist, so it cannot be deleted');else if(['items','monsters','skills','spells','classes','weapons','armour','ranged'].includes(key))throw new Error(key+' '+id+' is used by number elsewhere in the game; change it instead of deleting it');else{live.splice(i,1);changed++;}continue;}
        if(!cur){if(s.kind==='list'&&typeof id==='number'&&['items','monsters'].includes(key)){if(id<1||id>9999||!Number.isInteger(id))throw new Error(key+' '+id+': the number must be between 1 and 9999');if(id-1!==live.length)throw new Error(key+' '+id+': the next free number is '+(live.length+1));}
          cur=s.kind==='list'?{id}:{};const like=x.like!=null&&live.find(e=>e&&e.id===x.like);if(like)cur={...JSON.parse(JSON.stringify(like)),id};const y={...x};delete y.like;assign(cur,y,key+' '+id);if(s.kind==='list')live.push(cur);else live[id]=cur;changed++;continue;}
        const b=JSON.stringify(cur),c=JSON.parse(b);assign(c,x,key+' '+id);if(JSON.stringify(c)!==b){for(const k of Object.keys(c))cur[k]=c[k];changed++;}}
      catch(e){errors.push(name+(x0.__line?' (line '+x0.__line+')':'')+': '+e.message);}}}
  return {changed,errors};}
const api={GAME,VERSION,FILES,SECTIONS,write,apply,diceIn,diceOut};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2RULES=api;
})(typeof window!=='undefined'?window:globalThis);
