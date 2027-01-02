/* Rabblings Engine: a game's progress.yaml, read and checked, and the figures the progress page shows (docs/PROGRESS.md).
   Our own code. Used by the website's progress page and by tests/progress.js, so both read the files the same way.

     RabProgress.CHECKS             [{key, label, tip}] the twelve checks, in the page's order
     RabProgress.STAGES             [{n, name, keys, about}] the four stages and the checks in each
     RabProgress.GROUPS             the groups a game may be in
     RabProgress.GAMES              the game folders that keep a progress.yaml
     RabProgress.check(data, folder) -> [] or the problems, in words
     RabProgress.value(v)           -> null (does not apply), or 0 to 100
     RabProgress.parked(data, key)  -> '' or why what is left of that check is parked for later
     RabProgress.sum(data)          -> {score, stages:[{n, name, score|null, done, parked}], stage, finished, todo:[{key, label, value, parked}]}
     RabProgress.word(v)            -> 'Done', 'Not started', 'About 40% done' or 'Doesn't apply'
   Needs nothing but itself; the YAML is read with mod/yaml.js. */
(function(root){
'use strict';
const CHECKS=[
 {key:'files',label:'Reads the files',tip:'Every file of the game is read exactly, and the release is recorded'},
 {key:'plays',label:'Plays like the original',tip:'Plays from start to finish by the original\'s rules'},
 {key:'compared',label:'Checked side by side',tip:'Compared with the original at a fixed list of points, every difference fixed or listed'},
 {key:'extras',label:'Rabblings extras',tip:'Our modern features, each one optional'},
 {key:'yaml',label:'Rules in YAML',tip:'The game\'s rules published as YAML, with a README'},
 {key:'mods',label:'Mods load',tip:'Mods load from the loading screen and change the rules'},
 {key:'saves',label:'Saves',tip:'Saved in the browser, and to a .rabsave file and back'},
 {key:'origsaves',label:'Original saves',tip:'The original game\'s own saves load, and are written back where possible'},
 {key:'menu',label:'Rabblings menu',tip:'The Rabblings badge and the shared menu'},
 {key:'touch',label:'Touch',tip:'Full touch on every Rabblings screen'},
 {key:'screens',label:'Wide and tall screens',tip:'Laid out for wide and tall screens'},
 {key:'controller',label:'Controller',tip:'A controller works in play and on every menu'}];
const STAGES=[
 {n:1,name:'Reads the files',keys:['files'],about:'The game\'s own files are read exactly as the original reads them, from the copy you own. Nothing of the game is kept by us.'},
 {n:2,name:'Plays like the original',keys:['plays','compared'],about:'The game plays from start to finish by the original\'s own rules, and has been checked side by side with the original, screen by screen.'},
 {n:3,name:'Extras, mods and saves',keys:['extras','yaml','mods','saves','origsaves'],about:'Modern improvements you can switch on or off, rules you can mod, and saves you can keep in a file, the original\'s own saves too.'},
 {n:4,name:'Menus, touch, screens and controllers',keys:['menu','touch','screens','controller'],about:'The shared Rabblings menu, full touch, layouts for wide and tall screens, and game controllers.'}];
const GROUPS=['Theatres of War','Older games','Our own worlds'];
const GAMES=['redbaron','aotd','battletech','aces','xeen','underworld','thunder','entomorph','quarantine','doom','mw2','roa2','deep','skies','edefence','ascension'];
const FIELDS=['name','group','listed','status','tested','play','checks','parked','notes'];
const text=v=>typeof v==='string'&&v.trim().length>0;
function check(d,folder){const p=[],at=folder?folder+'/progress.yaml: ':'';
 if(!d||typeof d!=='object'||Array.isArray(d))return [at+'it is not a set of fields (name, group, listed, ...)'];
 for(const k of Object.keys(d))if(!FIELDS.includes(k))p.push(at+'"'+k+'" is not one of the fields ('+FIELDS.join(', ')+')');
 if(!text(d.name))p.push(at+'name is missing');
 if(!GROUPS.includes(d.group))p.push(at+'group must be one of: '+GROUPS.join(', '));
 if(typeof d.listed!=='boolean')p.push(at+'listed must be true or false');
 if(!text(d.status))p.push(at+'status is missing');else if(d.status.length>110)p.push(at+'status is too long for one short line ('+d.status.length+' letters; 110 at most)');
 if(d.listed===true){if(!text(d.tested))p.push(at+'a listed game needs tested (the release it was tested with)');if(!text(d.play))p.push(at+'a listed game needs play (its page)');}
 for(const k of ['tested','play'])if(d[k]!=null&&!text(d[k]))p.push(at+k+' must be words in quotes');
 if(d.play!=null&&text(d.play)&&(/^[a-z]+:|^\/|\.\./i.test(d.play)))p.push(at+'play must be a page inside the engine, such as "redbaron/index.html"');
 const c=d.checks;
 if(!c||typeof c!=='object'||Array.isArray(c))p.push(at+'checks is missing');
 else{for(const {key} of CHECKS)if(!(key in c))p.push(at+'checks.'+key+' is missing');
  for(const [k,v] of Object.entries(c)){if(!CHECKS.some(x=>x.key===k)){p.push(at+'checks.'+k+' is not one of the twelve checks');continue;}
   if(!(v==='done'||v==='none'||v==='n/a'||(Number.isInteger(v)&&v>=1&&v<=99)))p.push(at+'checks.'+k+' is '+JSON.stringify(v)+': it must be done, none, n/a or a whole number from 1 to 99');}
  if(CHECKS.every(x=>c[x.key]==='n/a'))p.push(at+'every check is n/a');}
 if(d.parked!=null){if(typeof d.parked!=='object'||Array.isArray(d.parked))p.push(at+'parked must name checks, each with a line in quotes');
  else for(const [k,v] of Object.entries(d.parked)){if(!CHECKS.some(x=>x.key===k)){p.push(at+'parked.'+k+' is not one of the twelve checks');continue;}
   if(!text(v))p.push(at+'parked.'+k+' must say in quotes what is parked');
   const n=value(c&&c[k]);if(n===null||n>=100)p.push(at+'parked.'+k+': nothing is left of that check to park');}}
 if(d.notes!=null&&!(Array.isArray(d.notes)&&d.notes.every(text)))p.push(at+'notes must be a list of lines in quotes');
 return p;}
const value=v=>v==='n/a'||v==null?null:v==='done'?100:v==='none'?0:+v;
/* what the engine owner has put off on purpose: the check keeps its real figure, but does not hold its stage back */
const parked=(d,k)=>d.parked&&text(d.parked[k])?d.parked[k]:'';
const mean=a=>{const u=a.filter(v=>v!==null);return u.length?Math.round(u.reduce((s,v)=>s+v,0)/u.length):null;};
function sum(d){const c=d.checks||{},v=k=>value(c[k]);
 const stages=STAGES.map(s=>{const score=mean(s.keys.map(v)),done=s.keys.every(k=>v(k)===null||v(k)===100||!!parked(d,k));
  return {n:s.n,name:s.name,score,done,parked:done&&s.keys.some(k=>!!parked(d,k))};});
 const first=stages.find(s=>!s.done);
 return {score:mean(CHECKS.map(x=>v(x.key)))||0,stages,stage:first?first.n:4,finished:!first,
  todo:CHECKS.filter(x=>v(x.key)!==null&&v(x.key)<100).map(x=>({key:x.key,label:x.label,value:v(x.key),parked:parked(d,x.key)}))};}
const word=v=>{const n=value(v);return n===null?'Doesn\u2019t apply':n>=100?'Done':n<=0?'Not started':'About '+n+'% done';};
const api={CHECKS,STAGES,GROUPS,GAMES,check,value,parked,sum,word};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabProgress=api;
})(typeof self!=='undefined'?self:this);
