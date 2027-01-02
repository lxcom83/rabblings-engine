/* Entomorph: writes rulesets/entomorph/*.yaml from the numbers in the player's own PLAGUE.EXE (Windows version 1.0).
     node tools/ento_ruleset.js "<folder with PLAGUE.EXE>" [rulesets/entomorph]
   Only numbers and the short names of things are taken; no program code, picture, sound or story text. */
'use strict';
const fs=require('fs'),path=require('path');
const dir=process.argv[2],out=process.argv[3]||path.join(__dirname,'..','rulesets','entomorph');
if(!dir){console.error('Usage: node tools/ento_ruleset.js "<folder with PLAGUE.EXE>" [where to write]');process.exit(1);}
const file=fs.readdirSync(dir).find(f=>f.toUpperCase()==='PLAGUE.EXE');if(!file){console.error('There is no PLAGUE.EXE in '+dir);process.exit(1);}
const x=fs.readFileSync(path.join(dir,file)),pe=x.readUInt32LE(60),n=x.readUInt16LE(pe+6),opt=x.readUInt16LE(pe+20),base=x.readUInt32LE(pe+52),S=[];
for(let i=0;i<n;i++){const o=pe+24+opt+40*i;S.push({at:base+x.readUInt32LE(o+12),size:x.readUInt32LE(o+16),raw:x.readUInt32LE(o+20)});}
const off=a=>{const s=S.find(q=>a>=q.at&&a<q.at+q.size);if(!s)throw new Error('This is not the version of PLAGUE.EXE this tool knows.');return a-s.at+s.raw;};
const w=a=>x.readInt16LE(off(a)),uw=a=>x.readUInt16LE(off(a)),d=a=>x.readUInt32LE(off(a)),b=a=>x[off(a)],str=a=>{let o=off(a),t='';while(x[o]&&t.length<60)t+=String.fromCharCode(x[o++]);return t;};
if(w(0x46162b)!==0||w(0x46162d)!==-1||w(0x46172f+10*44+6)!==12){console.error('This is not the version of PLAGUE.EXE this tool knows (it knows Windows version 1.0).');process.exit(1);}
const head=(t,notes)=>'# Entomorph: Plague of the Darkfall, vanilla ruleset: '+t+'\n'+notes.map(l=>'# '+l+'\n').join('')+'# Written by tools/ento_ruleset.js from the player\'s own PLAGUE.EXE. Mods override any entry by its id.\nformat: "rabblings-ruleset"\nversion: 1\ngame: "entomorph"\n';
const put=(f,t)=>{fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,f),t);console.log('wrote',path.join(out,f));};
const obj=o=>'{'+Object.entries(o).map(([k,v])=>k+': '+(Array.isArray(v)?JSON.stringify(v).replace(/,/g,', '):typeof v==='string'?JSON.stringify(v):v)).join(', ')+'}';

/* how the picture rows of each kind of moving thing are laid out */
{let t=head('picture rows of moving things',['kinds: a kind of animation table (its number is in the .TBL files). rows: how many rows of pictures it has.','states: [state, first row, ways it can face]. States: 0 walk, 1 stand, 2 to 5 and 21 attacks, 8 push, 9 pull, 11 shoved, 12 all rows in one go,','13 fly, 14 burst, 15 cast, 16 last, 17 and 18 use something high or low, 19 die.'])+'\nkinds:\n';
  for(let c=0;c<27;c++){const st=[];for(let a=0;a<22;a++){const v=w(0x46172f+c*44+2*a);if(v>=0)st.push([a,v]);}const rows=w(0x4616f9+2*c);
    t+='  - '+obj({id:c,rows,states:st.map(([a,v])=>{const nx=Math.min(rows,...st.map(q=>q[1]).filter(q=>q>v));return [a,v,nx-v<=4?4:8];})})+'\n';}
  put('motion.yaml',t);}
/* spells */
const name=id=>{for(let i=0;i<78;i++)if(w(0x4630f8+12*i)===id)return str(d(0x4630f8+12*i+8));return '';};
{let t=head('spells',['id: the number a carried spell goes by. picture: its row in SPELLS. flags: 1 picture while casting, 2 picture on letting go, 4 bursts, 8 works on what it hits,','16 nothing flies, 32 winds up first, 64 and 128 which row the caster plays, 16384 and 32768 its class. *Do: which built-in behaviour the picture has; *Wait: clock steps (14 ms) per picture.','path: 0 straight, 1 follows its target, 2 bounces. radius: of the blast, in pixels. power = powerLevel x level + power; cost = cost + costLevel x level.'])+'\nspells:\n';
  for(let r=0;r<25;r++){const o=0x46279e+52*r,k=w(0x46276c+2*r),id=k===0||k===-1?0:k>0?-k:k;const e={id,name:name(id),gfx:w(o),flags:uw(o+2),castFrame:w(o+4),castDo:w(o+6),castWait:w(o+8),flyDo:w(o+10),path:w(o+12),flyWait:w(o+14),speed:[w(o+16),w(o+18)],life:w(o+20),burstDo:w(o+22),burstWait:w(o+24),radius:w(o+26),trail:[w(o+28),w(o+30),w(o+32)],sounds:[w(o+34),w(o+36),w(o+38)],powerLevel:w(o+44),power:w(o+46),cost:w(o+48),costLevel:w(o+50)};t+='  - '+obj(e)+'\n';}
  put('spells.yaml',t);}
{let t=head('things that can be carried',['In the order the backpack shows them. icon: its row in the pack\'s pictures (spells: in the spell book\'s). spell: true for spells.'])+'\nitems:\n';
  for(let i=0;i<78;i++){const o=0x4630f8+12*i;t+='  - '+obj({id:w(o),name:str(d(o+8)),spell:!!(w(o+2)&1),icon:w(o+4),ground:w(o+6)})+'\n';}
  put('items.yaml',t);}
{const row=(a,k)=>Array.from({length:k},(_,i)=>w(a+2*i)),bytes=(a,k)=>Array.from({length:k},(_,i)=>b(a+i));let t=head('the window, the camera and the look of things',['window: [left, top, right, bottom] of the world on the 640 x 480 screen, one row for each size. quiet: how near the hero may come to the edge before the camera follows: [left, top, right, bottom].','unseen: the colour an unseen thing\'s colours turn into, 256 in all.']);
  t+='\nwindows:\n';for(let m=0;m<3;m++)t+='  - '+obj({id:m,window:[w(0x461d0e+2*m),w(0x461d08+2*m),w(0x461d14+2*m),w(0x461d1a+2*m)],quiet:[w(0x461d26+2*m),w(0x461d20+2*m),w(0x461d2c+2*m),w(0x461d32+2*m)]})+'\n';
  const u=bytes(0x46130c,256);t+='\nunseen:\n';for(let i=0;i<256;i+=32)t+='  - '+JSON.stringify(u.slice(i,i+32)).replace(/,/g,', ')+'\n';
  put('looks.yaml',t);}
