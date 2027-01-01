/* BattleTech: The Crescent Hawk's Inception: who fights, where the towns are, and how a mod changes either. Our own code.
   The numbers come from the player's own program: every 'Mech in it is found by the shape of its record, so a program somebody has changed
   (more 'Mechs, moved towns) is read as it is. A mod (MODS/<name>/*.yaml, mod/mods.js) is laid over that; FORMATS.md, "Mods", says how.
     RabBTRules.base(prog)        -> {'mechs.yaml':{mechs:[...]}, 'encounters.yaml':{...}, 'world.yaml':{towns:[...]}}   as plain data
     RabBTRules.ready(rules)      -> {mechs: Map(id -> {id, rec, look}), practice, wild, lent, own, ..., places: 256 bytes, problems:[words]}
     RabBTRules.record(mech)      -> the 125 bytes the game's rules work on;  RabBTRules.plain(rec) -> the same as plain data
     RabBTRules.shuffle(places, dice) -> a chart with the cities changed about among their own places */
(function(root){
'use strict';
/* a 'Mech's record. R: where things lie in it */
const R={tons:16,armour:17,inner:28,left:36,right:37,sinks:38,ammo:39,walk:49,jump:50,slots:51,maxArmour:86,maxInner:97,maxLeft:105,maxRight:106,maxAmmo:107,engine:117,gyro:118,sensors:119,life:120,pilot:121,rider:122,kind:123,refit:124,size:125};
const ARMOUR=['left_arm','left_torso','left_leg','head','center_torso','right_arm','right_torso','right_leg','left_torso_rear','center_torso_rear','right_torso_rear'],INNER=['left_arm','left_torso','left_leg','head','center_torso','right_arm','right_torso','right_leg'];
const SLOTS=[['left_arm',0,7],['left_torso',7,7],['right_arm',14,7],['right_torso',21,7],['left_leg',28,2],['right_leg',30,2],['center_torso',32,2],['head',34,1]];
/* what fills a slot: weapons by their number in the game's own table, and one more */
const WEAPON=['cudgel','knife','sword','vibroblade','shortbow','longbow','crossbow','pistol','rifle','submachine_gun','srm_launcher','inferno','laser_pistol','laser_rifle','man_flamer','small_laser','medium_laser','large_laser','ppc','autocannon_2','autocannon_5','autocannon_10','autocannon_20','machine_gun','flamer','lrm_5','lrm_10','lrm_15','lrm_20','srm_2','srm_4','srm_6'],FREE=new Set([15,16,17,18]),SINK=34;
const clean=s=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
function looks(b,o){if(o+125>b.length||b[o]<65||b[o]>90||b[o+15])return false;let end=false;for(let i=1;i<15;i++){const c=b[o+i];if(c===32)end=true;else if(c<33||c>126||end&&i<14&&c!==32)return false;}
  if(b[o+14]!==32&&!end&&b[o+14]<33)return false;if(b[o+16]<10||b[o+16]>100||b[o+16]%5)return false;for(let i=0;i<11;i++)if(b[o+17+i]>80||b[o+17+i]!==b[o+86+i])return false;for(let i=28;i<36;i++)if(b[o+i]>60)return false;
  for(let i=51;i<86;i++)if(b[o+i]>40)return false;return b[o+49]<16&&b[o+50]<16&&b[o+117]===0&&b[o+118]===0&&b[o+119]===0&&b[o+122]===255;}
/* every 'Mech in a program, by where it lies */
function find(b){const out=[];for(let o=0;o+125<=b.length;o++)if(looks(b,o)){out.push(o);o+=124;}return out;}
function plain(r){let name='';for(let i=0;i<15&&r[i];i++)name+=String.fromCharCode(r[i]);const at=(names,o)=>Object.fromEntries(names.map((n,i)=>[n,r[o+i]])),m={id:clean(name),name:name.trim(),tons:r[R.tons],walk:r[R.walk],jump:r[R.jump],engine_heat_sinks:r[R.sinks],arms:(r[R.maxLeft]>>4)===15?'hands':'guns',armour:at(ARMOUR,R.armour),structure:at(INNER,R.inner),slots:{}};
  let w=0;for(const [n,o,k] of SLOTS){const l=[];for(let i=0;i<k;i++){const v=r[R.slots+o+i]&127;if(!v)continue;if(v>15&&v<33){const a=r[R.maxAmmo+w++];l.push(w<=10&&a!==255?{weapon:WEAPON[v-1],shots:a}:WEAPON[v-1]);}else l.push(v===SINK?'heat_sink':v);}if(l.length)m.slots[n]=l;}
  return m;}
const num=(v,lo,hi,what,bad)=>{if(typeof v!=='number'||!isFinite(v)||v<lo||v>hi){bad.push(what+' must be a number from '+lo+' to '+hi);return Math.max(lo,Math.min(hi,+v||0));}return Math.round(v);};
function record(m,bad){bad=bad||[];const o=asMap;m=o(m);const r=new Uint8Array(125),me=(m.name||m.id)+': ';const nm=String(m.name||m.id).toUpperCase().slice(0,14);r.fill(32,0,15);r[15]=0;for(let i=0;i<nm.length;i++){const c=nm.charCodeAt(i);r[i]=c>31&&c<127?c:63;}r[14]=32;
  r[R.tons]=num(m.tons,10,100,me+'tons',bad);r[R.walk]=num(m.walk,0,15,me+'walk',bad);r[R.jump]=num(m.jump==null?0:m.jump,0,15,me+'jump',bad);r[R.sinks]=num(m.engine_heat_sinks==null?10:m.engine_heat_sinks,0,60,me+'engine_heat_sinks',bad);
  const put=(names,o,v,what)=>names.forEach((n,i)=>{r[o+i]=num(v&&v[n]!=null?v[n]:NaN,0,120,me+what+', '+n,bad);});put(ARMOUR,R.armour,o(m.armour),'armour');put(INNER,R.inner,o(m.structure),'structure');const slots=o(m.slots);
  r[R.left]=r[R.right]=m.arms==='guns'?0xcf:0xff;let w=0;for(const [n,o,k] of SLOTS){const l=slots[n]||[];if(!Array.isArray(l)||l.length>k){bad.push(me+n+' has '+k+' slots'+(k===1?'':', no more'));}
    (Array.isArray(l)?l:[]).slice(0,k).forEach((x,i)=>{const id=x&&typeof x==='object'?x.weapon:x;if(typeof id==='number'){r[R.slots+o+i]=id&127;return;}if(id==='heat_sink'){r[R.slots+o+i]=SINK;return;}const k=WEAPON.indexOf(id);if(k<15){bad.push(me+'no \'Mech weapon is called "'+id+'"');return;}
      if(w>=10){bad.push(me+'ten weapons at most');return;}r[R.slots+o+i]=k+1;r[R.ammo+w++]=FREE.has(k)?255:num(x&&typeof x==='object'&&x.shots!=null?x.shots:NaN,0,254,me+id+', shots',bad);});}
  r.set(r.subarray(R.armour,R.ammo+10),R.maxArmour);r[R.maxLeft]=r[R.left];r[R.maxRight]=r[R.right];r.set(r.subarray(R.ammo,R.ammo+10),R.maxAmmo);r[R.life]=1;r[R.pilot]=0;r[R.rider]=255;r[R.kind]=num(m.refits_as==null?200:m.refits_as,0,255,me+'refits_as',bad);return r;}
/* the program's own rules as plain data. The lists of who turns up are addresses of records in the program */
function base(P){const all=[],byAt=new Map();P.parts.forEach((b,k)=>{for(const o of find(b)){const rec=b.slice(o,o+125),m=plain(rec);let id=m.id,n=2;while(all.some(x=>x.id===id))id=m.id+'_'+n++;m.id=id;m.refits_as=rec[R.kind];m.look=rec[0]===76||rec[0]===74||rec[0]===85?'walker':'man';all.push(m);byAt.set(k+':'+o,id);}});
  const list=(name,n)=>P.pointers(name,n).map(p=>byAt.get(p)).filter(Boolean);const training=list('kinds',11),looksOf=P.bytes('kindLook',11);training.forEach((id,i)=>{if(training.length===11){const m=all.find(x=>x.id===id);if(m)m.look=looksOf[i]?'man':'walker';}});
  const first=(w,d)=>{const m=all.find(x=>x.id.startsWith(w))||all[0];return m?m.id:d;},towns=[],pl=P.bytes('places',256);for(let i=0;i<256;i++)if(pl[i])towns.push({id:pl[i],across:i&15,down:i>>4});
  return {'mechs.yaml':{mechs:all},'encounters.yaml':{practice:[first('locust')],wild:list('wild',3),arena_lent:training.slice(3,7),arena_own:training,lent:first('locust'),trainers:[first('wasp'),first('chameleon')],raiders:[first('jenner')],arena_guards:[first('urbanmech')],hangar:first('stinger'),rescued:first('commando'),crowd:true},'world.yaml':{towns:towns.sort((a,b)=>a.id-b.id)}};}
/* F: the rules with the mods laid over them; B: the program's own, which stand in for anything a mod has spoiled */
const asList=(v,what,bad)=>{if(Array.isArray(v))return v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x));if(v!=null)bad.push(what+' must be a list; it was left out');return [];},asMap=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
function ready(F,B){F=asMap(F);B=asMap(B);const bad=[],M=new Map(),take=(l,b)=>{for(const m of l){if(m.id==null||m.id==='')continue;const id=String(m.id),rec=record(m,b);M.set(id,{id,rec,look:m.look==='walker'?0:146});}};take(asList(asMap(F['mechs.yaml']).mechs,'mechs.yaml: mechs',bad),bad);
  if(!M.size&&B['mechs.yaml']){bad.push('mechs.yaml: no \'Mech is left; the game\'s own were kept');take(B['mechs.yaml'].mechs,[]);}
  const E=asMap(F['encounters.yaml']),one=(v,d,what)=>{const l=(Array.isArray(v)?v:[v]).filter(id=>{const ok=M.has(id);if(!ok&&id!=null)bad.push(what+': no \'Mech has the id "'+id+'"');return ok;});return l.length?l:d;},any=[M.keys().next().value];
  const out={mechs:M,problems:bad};out.practice=one(E.practice,any,'practice');out.own=one(E.arena_own,out.practice,'arena_own');out.lent=one(E.arena_lent,out.own,'arena_lent');out.wild=one(E.wild,out.own,'wild');out.trainers=one(E.trainers,out.own,'trainers');out.raiders=one(E.raiders,out.own,'raiders');out.guards=one(E.arena_guards,out.own,'arena_guards');out.loan=one(E.lent,any,'lent')[0];out.hangar=one(E.hangar,any,'hangar')[0];out.rescued=one(E.rescued,any,'rescued')[0];out.crowd=E.crowd!==false;
  const pl=new Uint8Array(256),seen=new Set();for(const t of asList(asMap(F['world.yaml']).towns,'world.yaml: towns',bad)){const a=t.across,d=t.down,ok=Number.isInteger(t.id)&&t.id>0&&t.id<15&&Number.isInteger(a)&&Number.isInteger(d)&&a>=0&&a<16&&d>=0&&d<16;if(!ok){bad.push('world.yaml: town '+t.id+' needs across and down from 0 to 15');continue;}if(pl[d*16+a]){bad.push('world.yaml: two towns in the same place ('+a+', '+d+')');continue;}pl[d*16+a]=t.id;seen.add(t.id);}
  for(const t of B['world.yaml']?B['world.yaml'].towns:[])if(!seen.has(t.id)){let i=t.down*16+t.across;while(pl[i])i=i+17&255;pl[i]=t.id;seen.add(t.id);if(t.id<11)bad.push('world.yaml: town '+t.id+' was nowhere; the story needs all ten, so it was put back');}
  for(let k=1;k<11;k++)if(!seen.has(k))bad.push('world.yaml: town '+k+' is nowhere; the story needs all ten');out.places=pl;return out;}
/* the cities (2 to 10) change places with one another; the first town, where the story begins, and the hidden places stay */
function shuffle(places,dice){const p=Uint8Array.from(places),at=[];p.forEach((v,i)=>{if(v>1&&v<11)at.push(i);});const ids=at.map(i=>p[i]);for(let i=ids.length-1;i>0;i--){const j=dice()%(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}at.forEach((i,k)=>{p[i]=ids[k];});return p;}
const api={R,ARMOUR,INNER,SLOTS,WEAPON,SINK,find,plain,record,base,ready,shuffle};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTRules=api;
})(typeof self!=='undefined'?self:this);
