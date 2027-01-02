/* Rabblings engine: MechWarrior 2, which of its games was brought and the rules that go with it. Our own code.
   MechWarrior 2: 31st Century Combat has its rules in rulesets/mechwarrior2; the expansion Ghost Bear's Legacy has only
   what differs, in rulesets/mechwarrior2-gbl, laid over the first by id (mod/mods.js). Mods are laid over the result.
     MWTITLES.which(prj) -> 'mechwarrior2' | 'mechwarrior2-gbl', from what the player's own MW2.PRJ holds
     await MWTITLES.load(id, read) -> {file: data} for the game; read(path) gives the text of a file under rulesets/
     MWTITLES.mods(id, mods) -> those meant for this game (a mod that names no game is for both)
     MWTITLES.rules(files) -> the one set of rules the rest of the code asks */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,Y=node?require('../mod/yaml.js'):root.RabYaml,M=node?require('../mod/mods.js'):root.RabMods;
const BASE='mechwarrior2',GBL='mechwarrior2-gbl',FILES=['rules.yaml','weapons.yaml','missions.yaml','lab.yaml','shell.yaml','behaviour.yaml'];
const TITLES={[BASE]:{id:BASE,name:'MechWarrior 2',full:'MechWarrior 2: 31st Century Combat',over:[]},[GBL]:{id:GBL,name:'Ghost Bear\'s Legacy',full:'MechWarrior 2: Ghost Bear\'s Legacy',over:['rules.yaml','weapons.yaml','missions.yaml','lab.yaml','shell.yaml']}};
/* the expansion's own first mission is in no other game */
const which=prj=>prj.find('BWD','BASSBRF2')?GBL:BASE;
async function load(id,read){const T=TITLES[id]||TITLES[BASE],out={};const get=async p=>{try{return Y.parse(await read(p));}catch(e){throw new Error('The game\'s rules (rulesets/'+p+') could not be read: '+e.message);}};
  const all=await Promise.all(FILES.map(f=>get(BASE+'/'+f))),more=await Promise.all(T.over.map(f=>get(T.id+'/'+f)));
  FILES.forEach((f,i)=>{out[f]=all[i];});T.over.forEach((f,i)=>{out[f]=M.merge(out[f],more[i]);});return out;}
const mods=(id,list)=>(list||[]).filter(m=>!m.meta||m.meta.game==null||String(m.meta.game)===id);
/* `order` is a list of ids: what it does not name comes last, as it stood */
const sorted=(list,order)=>{if(!Array.isArray(order))return list;const at=new Map(order.map((id,i)=>[id,i])),n=x=>at.has(x.id)?at.get(x.id):order.length;return list.map((x,i)=>[x,i]).sort((a,b)=>n(a[0])-n(b[0])||a[1]-b[1]).map(x=>x[0]);};
function rules(files){const R=files['rules.yaml'],Q=files['missions.yaml'],L=files['lab.yaml'],lists=new Set(Q.lists.map(l=>l.id));
  return {...R,weapons:files['weapons.yaml'].weapons,lists:Q.lists,missions:Q.missions.filter(m=>lists.has(m.list)),mechs:Q.mechs,lab:{...L,arms:sorted(L.arms,L.arms_order),chassis:sorted(L.chassis,L.chassis_order)},shell:files['shell.yaml'],behaviour:files['behaviour.yaml'],version:R.version};}
const api={BASE,GBL,FILES,TITLES,which,load,mods,rules};
if(node)module.exports=api;else root.MWTITLES=api;
})(typeof window!=='undefined'?window:globalThis);
