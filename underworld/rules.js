/* Reads the Underworld ruleset files (rulesets/underworld/<game>/*.yaml) and any mods laid over them. Our own code.
   load(texts) takes the YAML texts in order (the game's own first, then mods); an entry with an id already there changes only the
   fields it names. */
(function(root){
'use strict';
const FILES=['objects','equipment','creatures','spells','characters','rules','models'];
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
function load(texts,parse,game){const R={},notes=[];
  for(const [name,text] of texts){let d;try{d=parse(text);}catch(e){throw new Error(name+', '+e.message);}
    if(!d||d.format!=='rabblings-ruleset')throw new Error(name+' is not a ruleset file (it should say format: "rabblings-ruleset")');
    if(d.game&&d.game!==game){notes.push(name+' is for '+d.game+', so it was left out');continue;}
    for(const [k,v] of Object.entries(d)){if(['format','version','game','name'].includes(k))continue;
      if(Array.isArray(v)&&v.some(x=>isObj(x)&&x.id!==undefined)){const l=R[k]||(R[k]=[]);
        for(const e of v){if(!isObj(e)||e.id===undefined){notes.push(name+': an entry in '+k+' has no id');continue;}const i=l.findIndex(x=>x.id===e.id);if(i>=0)l[i]=Object.assign({},l[i],e);else l.push(Object.assign({},e));}}
      else if(isObj(v))R[k]=Object.assign({},R[k],v);else R[k]=v;}}
  return index(R,notes);}
function index(R,notes){const by=(l,f)=>new Map((l||[]).map(e=>[e[f],e]));
  R.notes=notes;R.obj=by(R.objects,'num');R.objId=by(R.objects,'id');R.mon=by(R.creatures,'num');
  const join=l=>{const m=new Map();for(const e of l||[]){const o=R.objId.get(e.id);if(o)m.set(o.num,e);else notes.push('no object is called "'+e.id+'"');}return m;};
  R.weapon=join(R.weapons);R.missile=join(R.missile_weapons);R.wear=join(R.armour);R.hold=join(R.containers);
  R.light=new Map();for(const e of R.lights||[]){const a=R.objId.get(e.id),b=R.objId.get(e.lit);if(a&&b){R.light.set(a.num,Object.assign({on:false,other:b.num},e));R.light.set(b.num,Object.assign({on:true,other:a.num},e));}}
  R.spellId=by(R.spells,'id');R.spellRune=new Map((R.spells||[]).filter(s=>s.runes).map(s=>[s.runes,s]));
  R.spellNum=new Map();for(const s of R.spells||[])for(const n of s.enchant||[])if(!R.spellNum.has(n))R.spellNum.set(n,s);
  R.num=id=>{const o=R.objId.get(id);return o?o.num:0;};
  R.model=by(R.models,'num');
  for(const need of ['objects','weapons','creatures','spells','classes','skills','movement','combat','survival','start'])if(!R[need])throw new Error('the ruleset has no "'+need+'" part');
  return R;}
const RUNES='ABCDEFGHIJKLMNOPQRSTUVWY'.split('');      /* the 24 rune stones, in the order of their object numbers from 232 */
/* the Step 2 mods for one game: a mod whose metadata.yaml names the other game is left out; a mod file made the older
   way still carries its own header (format, version, game), so a file naming the other game is left out and the header
   is never laid over the game's own */
function forGame(mods,g){const notes=[];
  const out=(mods||[]).filter(m=>!(m.meta&&m.meta.game&&m.meta.game!==g)).map(m=>{const yaml={};
    for(const [n,d] of Object.entries(m.yaml||{})){if(isObj(d)&&d.game&&d.game!==g){notes.push((m.name||'a mod')+': '+n+' is for '+d.game+', so it was left out');continue;}
      const o=Object.assign({},d);for(const k of ['format','version','game','name'])delete o[k];yaml[n]=o;}
    return Object.assign({},m,{yaml});});
  return {mods:out,notes};}
const api={FILES,load,RUNES,forGame};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWRules=api;
})(typeof self!=='undefined'?self:this);
