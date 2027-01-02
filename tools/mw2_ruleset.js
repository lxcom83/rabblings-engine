#!/usr/bin/env node
/* Rabblings engine: writes rulesets/mechwarrior2/weapons.yaml from the numbers in the player's own MW2.EXE.
   Usage: node tools/mw2_ruleset.js "<MechWarrior 2 folder>"      (prints the file; redirect it where you want it)
          node tools/mw2_ruleset.js "<Ghost Bear's Legacy folder>" rulesets/mechwarrior2/weapons.yaml
                                                                  (prints only what differs from that file)
   The table is found by its shape (rows that end in a short name), not by a fixed place: 31 rows of 88 bytes in
   MechWarrior 2, 35 rows of 104 in Ghost Bear's Legacy, where four numbers were put before the others. */
'use strict';
const fs=require('fs'),path=require('path');
const SHAPES=[{row:88,rows:31,name:80,skip:0},{row:104,rows:35,name:96,skip:4}];
function table(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);const word=(p,s)=>{for(let i=0;i<s.length;i++)if(b[p+i]!==s.charCodeAt(i))return false;return true;};
  for(const S of SHAPES)for(let p=0;p+S.row*S.rows<=b.length;p++){if(b[p+S.name]!==0x4c||!word(p+S.name,'LRM20')||!word(p+S.name+S.row,'LRM15'))continue;const out=[];
    for(let i=0;i<S.rows;i++){const at=p+i*S.row,g=k=>v.getInt32(at+k*4,true),f=k=>g(k+S.skip);let name='';for(let k=S.name;k<S.name+8&&b[at+k];k++)name+=String.fromCharCode(b[at+k]);
      out.push({type:i,name:name.trim(),lock:f(6)!==0,auto:f(4)!==0,salvo:Math.max(1,f(7)),ammo:f(8),speed:f(11),damage:f(12),heat:Math.round(f(13)/65536*100)/100,burn:Math.round(f(14)/65536*100)/100,drop:f(10),arc:f(15),range:f(16),recycle:f(17),between:Math.max(1,f(18)),life:f(19),shot:f(0),burst:f(1),flash:f(2),sound:f(9)});
      if(S.skip){const w=out[i],bits=g(2);if(bits&2)w.guard=true;if(bits&0x10)w.steer='soft';if(bits&0x20)w.frames=8;if(bits&0x80)w.marks=true;}}
    return out;}
  return null;}
const idOf=w=>(w.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'weapon')+'_'+w.type;
const clean=t=>t.replace(/[^\x20-\x7e]|["\\]/g,'');
/* only what differs from the weapons of another program: the same weapon keeps the id it has there */
function over(rows,base){const out=[];for(const w of rows){const o=base.find(x=>x.type===w.type),q=o?{id:o.id}:{id:idOf(w),type:w.type};
    for(const k of Object.keys(w)){if(k==='type')continue;const was=o?o[k]==null?0:o[k]:undefined;if(o?was!==w[k]:w[k]!==0||!['burn','drop','arc'].includes(k))q[k]=typeof w[k]==='string'?clean(w[k]):w[k];}
    if(Object.keys(q).length>1)out.push(q);}
  return `# MechWarrior 2: Ghost Bear's Legacy (Activision, 1995): what its weapons change. Laid over rulesets/mechwarrior2/weapons.yaml, where the words are explained.
# Every number was read from the weapon table in the expansion's MW2.EXE (game), by tools/mw2_ruleset.js.
# guard: fires by itself at missiles; steer soft: turns after its target slowly; frames: its shot is a run of so many pictures; marks: whoever it hits can be locked at once.
format: "rabblings-ruleset"
version: 1
game: "mechwarrior2-gbl"

weapons:
${out.map(q=>'  - {'+Object.keys(q).map(k=>k+': '+(typeof q[k]==='string'?'"'+q[k]+'"':q[k])).join(', ')+'}').join('\n')}
`;}
function yaml(rows){return `# MechWarrior 2: 31st Century Combat (Activision, 1995), vanilla ruleset: the weapons.
# Every number was read from the weapon table in MW2.EXE (game), by tools/mw2_ruleset.js.
# type: the game's own number for the weapon; lock: once a target is locked its shots follow it; auto: goes on by itself while the trigger is held; salvo: shots per pull of the trigger; ammo: shots in a ton (-1: needs none);
# speed: game units (100 to a metre) in a tick (182 to a second); arc: nearest distance other pilots use it and it locks at, range: farthest, game units; burn: heat it gives whoever it hits; drop: 1 where its shots fall; recycle, between, life: ticks;
# sound: its number in MW2.PRJ; shot, burst, flash: which of the game's own models and picture runs show the shot, the hit and the muzzle.
format: "rabblings-ruleset"
version: 1
game: "mechwarrior2"

weapons:
${rows.map(w=>`  - {id: "${w.name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')||'weapon'}_${w.type}", type: ${w.type}, name: "${w.name.replace(/[^\x20-\x7e]|["\\]/g,'')}", lock: ${w.lock}, auto: ${w.auto}, salvo: ${w.salvo}, ammo: ${w.ammo}, speed: ${w.speed}, damage: ${w.damage}, heat: ${w.heat}, ${w.burn?`burn: ${w.burn}, `:''}${w.drop?`drop: ${w.drop}, `:''}${w.arc?`arc: ${w.arc}, `:''}range: ${w.range}, recycle: ${w.recycle}, between: ${w.between}, life: ${w.life}, shot: ${w.shot}, burst: ${w.burst}, flash: ${w.flash}, sound: ${w.sound}}`).join('\n')}
`;}
if(require.main===module){const dir=process.argv[2];if(!dir){console.error('Usage: node tools/mw2_ruleset.js "<MechWarrior 2 folder>"');process.exit(2);}
  const f=fs.readdirSync(dir).find(n=>/^mw2\.exe$/i.test(n));if(!f){console.error('MW2.EXE is not in that folder.');process.exit(1);}
  const rows=table(new Uint8Array(fs.readFileSync(path.join(dir,f))));if(!rows){console.error('The weapon table was not found: this may be another version of the game.');process.exit(1);}
  const against=process.argv[3];if(!against){process.stdout.write(yaml(rows));process.exit(0);}
  process.stdout.write(over(rows,require('../mod/yaml.js').parse(fs.readFileSync(against,'utf8')).weapons));}
module.exports={table,yaml,over};
