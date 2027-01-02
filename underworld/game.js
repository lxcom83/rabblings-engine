/* Ultima Underworld I and II, the game itself: the player, things, creatures, fights, magic, traps, talking and saving.
   No graphics and no page here (index.html and view.js draw it), so tests can play it. Rules come from the YAML ruleset. Our own code.
   ui: {msg(text), sound(name, x, y, z) (x, y, z: where it happened, or nothing when it is the player's own), fx(kind,x,y,z), changed(what), flash(colour), talk(who), ending(name), film([names]) -> promise, log(text)} */
(function(root){
'use strict';
const need=(n,g)=>typeof require!=='undefined'?require(n):root[g];
const {World,TOP}=need('./world.js','UWWorld'),{RUNES}=need('./rules.js','UWRules'),{talk}=need('./conv.js','UWTalk');
/* the first game's blow strengths (in UW.EXE, read by the creature's wind-up count 0-15; 128 = the full damage roll) */
const BLOW=[50,60,70,80,90,100,110,120,130,140,155,170,185,205,230,255];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=n=>Math.floor(Math.random()*n),die=n=>1+rnd(Math.max(1,n)),TAU=Math.PI*2;
const Z=z=>z/32;
const RUSE1=152;   /* the first game's "You cannot use that." (block 1) */
const isTrap=i=>i>=384&&i<416,isTrig=i=>i>=416&&i<448,isDoor=i=>i>=320&&i<336,isNpc=o=>!!o.npc;
const TOUCH=new Set(['bleed','fear','smite_undead','charm','poison','paralyse','smite_foe','study']),TOUCH2=new Set(['dispel_rune','mend','remove_trap','identify','open','detect_trap','enchant','gate']);
const T_USE=[418,434],T_LOOK=[419,435],T_PICK=[417,433];
const WEAR=['head','body','hands','legs','feet','ring1','ring2','shoulder1','shoulder2','weapon','shield'],LIGHT_SLOTS=['shoulder1','shoulder2','weapon','shield'];

class Game{
  constructor(G,R,ui){this.G=G;this.R=R;this.ui=Object.assign({msg(){},sound(){},fx(){},changed(){},flash(){},talk(){},ending(){},film(){return Promise.resolve();},log(){}},ui);
    this.levels=new Map();this.P=null;this.shots=[];this.clock=0;this.frozen=0;this.lastTile=-1;this.charging=0;this.conv=null;this.handles=[];this.uid=2000;}
  t1(i,...a){return this.G.text.get(1,i).replace(/\\\d/g,'').replace(/\0/g,'').trim();}

  /* ---------- making a character ---------- */
  newPlayer(o){this._scd=null;const R=this.R,c=R.classes.find(x=>x.id===o.cls)||R.classes[0];
    const P=this.P={name:o.name||'Avatar',female:!!o.female,left:!!o.left,cls:c.id,easy:!!o.easy,face:o.face||0,str:c.strength,dex:c.dexterity,int:c.intelligence,skills:{},level:1,exp:0,points:0,hunger:R.survival.hunger_start,fatigue:64,unfed:64,drink:0,poison:0,
      x:0,y:0,z:0,vz:0,yaw:0,pitch:0,runes:[],shelf:[],spells:[],quest:{},vars:new Array(256).fill(0),xclock:new Array(32).fill(0),globals:{},wear:{},pack:[],drawn:false,time:this.G.uw2?300:1140,/* five in the morning; the first game seven in the evening (UW.EXE 0x6C866, UW2.EXE 0x79EFD) */swim:0,hp:1,mana:0,seen:{},notes:{}};
    for(const s of R.skills)P.skills[s.id]=0;
    if(this.G.uw2)this.newVoidPuzzle();
    const r=o.rolled||this.roll1(c.id,o.skills);P.str=r.str;P.dex=r.dex;P.int=r.int;Object.assign(P.skills,r.skills);
    this.derive();P.hp=P.maxhp;P.mana=P.maxmana;
    for(const id of R.start.items||[]){const n=R.num(id);if(n)P.pack.push(this.make(n));}
    /* the map as the game's own files start it (the second game's castle is mapped and labelled); notes are kept in our
       768-wide square over the map's 192 pixels from (7, 4), their place the left and foot of the words (the letters' tops at screen y = 199 - y, measured) */
    if(this.G.startMap)for(let n=0;n<this.G.levels;n++){const m=this.G.startMap(n);if(m.seen.length){const s=P.seen[n]={};for(const i of m.seen)s[i]=1;}
      if(m.notes.length)P.notes[n]=m.notes.map(k=>[(k.x-7)/192*768,(200-k.y)/192*768,k.text]);}
    const S=R.start;this.enter(S.level,S.square[0]+.5,S.square[1]+.5,S.facing*Math.PI/180);return P;}
  /* making a character, a step at a time as the original shows it: roll1(class) gives the stats and the automatic skills,
     then pickSkill(r, skill) for each choice. With picks given, all of it at once. */
  roll1(cls,picks){const R=this.R,c=R.classes.find(x=>x.id===cls)||R.classes[0],r={cls:c.id,str:c.strength,dex:c.dexterity,int:c.intelligence,skills:{},order:[]};
    for(let i=0;i<c.spare;i++)r[['str','dex','int'][rnd(3)]]++;
    for(const s of (R.skill_roll&&R.skill_roll.always)||[])this.pickSkill(r,s);c.skills.forEach(l=>{if(l.length===1)this.pickSkill(r,l[0]);});
    if(picks)c.skills.forEach((l,i)=>{if(l.length>1){const s=picks[i]||l[0];this.pickSkill(r,s);}});
    r.vit=this.vitality(r);return r;}
  choices(cls){const c=this.R.classes.find(x=>x.id===cls)||this.R.classes[0];return c.skills.filter(l=>l.length>1);}
  pickSkill(r,s){this.rollSkill(s,r);if(!r.order.includes(s))r.order.push(s);}
  vitality(r){const V=this.R.vitality;return V.base+Math.floor(r.str/V.per);}
  /* the program's skill test (UW.EXE 0x3419C, UW2.EXE 0x34FF9): 2 very good, 1 good, 0 not, -1 badly wrong */
  test(skill,hard){const r=(skill|0)-hard+rnd(31);return r>28?2:r>15?1:r>2?0:-1;}
  skillStat(s,P){const sk=this.R.skills.find(x=>x.id===s);return sk?{k:{strength:0,dexterity:1,intelligence:2}[sk.stat]|0,v:P[{strength:'str',dexterity:'dex',intelligence:'int'}[sk.stat]]|0}:null;}
  /* a skill given while a character is made (UW.EXE 0x8141F, UW2.EXE 0x9AF01): 3 for a new one, 1 for one you have; + the stat / 9
     or / 13; + 0 to 2, or 0 to 1; + three, or two, skill tests of the stat against 20; 30 at most */
  rollSkill(s,P){P=P||this.P;const q=this.skillStat(s,P);if(!q)return;const had=P.skills[s]|0,n=had?2:3;let v=had+(had?1:3)+Math.floor(q.v/(had?13:9))+rnd(n);for(let i=0;i<n;i++)v+=this.test(q.v,20);P.skills[s]=clamp(v,0,30);}
  /* a skill advanced in play (UW.EXE 0x814E1, UW2.EXE 0x9AFC3): not past 30, nor once it is over twice its stat. 1 more; 1 more
     again if it is a skill of dexterity or intelligence under half the stat; and 1 more by chance while it is under the stat (the
     shortfall against a roll of advance_roll: 25, 40, 10 in the first game, 25, 30, 15 in the second). false: it could not rise */
  advance(s){const P=this.P,q=this.skillStat(s,P);if(!q)return false;let v=P.skills[s]|0;if(2*q.v<v||v>=30)return false;v++;if(q.k&&v<q.v>>1)v++;if(v<q.v&&rnd((this.R.advance_roll||[25,40,10])[q.k])<q.v-v)v++;P.skills[s]=Math.min(30,v);return true;}
  /* several skills at once: the fighting ones, the magic ones or the rest. So many tries, each at any of them (the same may come up
     twice); in the magic ones Mana, while under 8, comes up half the time besides. Gives back those that rose */
  advanceSome(list){const P=this.P,K=this.R.skills.map(x=>x.id),at=K.indexOf(list[0]),n=list.length,rose=[];for(let i=at===0?3:at===7?2:4;i>0;i--){const s=at===7&&(P.skills[list[0]]|0)<8&&rnd(2)?list[0]:list[rnd(n)];if(this.advance(s))rose.push(s);}return rose;}
  /* The first game's own sums (UW.EXE 0x81305, run when a level is gained or a skill raised): vitality 30 + level x strength / 5,
     mana (mana skill + 1) x intelligence / 8, load 20 x strength: ours' numbers already. ON LEVEL 7 the new mana maximum is
     not put in the flask at all but in the place where the maximum is kept aside (player block + 0xB0), whether the orb
     stands or not: with the orb standing your maximum stays 0 and the rise is waiting when you leave; with the orb broken the
     rise is simply not seen until the sum is next done on another level. Ours does the same */
  derive(){const P=this.P,R=this.R;P.maxhp=R.vitality.base+Math.floor(P.str*P.level/R.vitality.per);const nm=Math.floor((P.skills.mana+1)*P.int/R.mana.per);
    if(!this.G.uw2&&this.no===6&&this.L&&P.maxmana!==undefined){P.manaKept=nm;if(P.orbHold){P.maxmana=0;P.mana=0;}}else{P.maxmana=nm;if(P.orbHold){P.manaKept=P.maxmana;P.maxmana=0;P.mana=0;}}
    P.hp=Math.min(P.hp,P.maxhp);P.mana=Math.min(P.mana,P.maxmana);const C=R.carry||{base:300,per:13};P.maxload=C.base+C.per*P.str;}

  /* ---------- levels ---------- */
  level(n){if(this.levels.has(n))return this.levels.get(n);const L=this.G.level(n);if(!L)return null;const T=L.things;
    for(const t of L.tiles){t.list=[];const seen=new Set();for(let i=t.first;i&&!seen.has(i);i=T[i].next){seen.add(i);t.list.push(T[i]);}}
    L.world=new World(L);L.tiles.forEach((t,k)=>{for(const o of t.list){o.tx=k&63;o.ty=k>>6;}});
    /* the second game's one "moving door" (463, level 40 at 18, 31, its lock kept) finishes its move within seconds on DOSBox and is
       then the door 326 with owner 0; ours shows it so from the start */
    if(this.G.uw2)for(const o of T)if(o&&o.id===463&&o.tx!==undefined){o.id=326;o.owner=0;}
    this.levels.set(n,L);
    /* lit torches and open or shut doors start as the map says; creatures get their play numbers */
    for(const t of L.tiles)for(const o of t.list)if(o.npc)this.wake(o,L);
    return L;}
  wake(o){o.fx=o.tx+(o.x+.5)/8;o.fy=o.ty+(o.y+.5)/8;o.fz=Z(o.z);o.face=o.heading*Math.PI/4;const m=this.R.mon.get(o.id);if(!o.npc.hp&&m)o.npc.hp=m.hit_points;o.npc.max=Math.max(o.npc.hp,m?m.hit_points:1);o.act='idle';o.t=Math.random()*4;o.cool=0;}
  /* The first game's orb on level 7, read from UW.EXE. The flag is bit 5 of the player block + 0x60, which is PLAYER.DAT 0x61
     (the block starts at the file's byte 1: the name is at block + 0, vitality at block + 0x35, mana at + 0x37 and its maximum at
     + 0x38). While the flag is clear: arriving on level 7 puts your mana maximum aside (block + 0xB0) and sets the maximum and
     your mana to 0 (0x80D63, called by the level change 0x80C91 for the new level); leaving level 7 gives the maximum back and
     a quarter of it as mana (0x80DA9); and the mages there (race 0x13) cast nothing (rangedTurn). An orb rock (274) used on the
     orb (279), or thrown so that it strikes it (the collision routine 0x2B383 calls the same use routine, 0x365E2 to 0x37164),
     goes to 0x36FF2: "The orb is destroyed!" (string 133), the orb is gone in a burst, the flag is set, the maximum put aside
     comes back with full mana, and Tyball (the creature whose conversation is 231) is left with half his vitality + 1 (0x36FCA).
     On anything else the rock says "It seems to have no effect." (132). A game loaded on level 7 keeps what the save holds (the
     rule runs only on a level change; seen on DOSBox: a save moved to level 7 by hand has its mana). Ours: a level gained while
     the maximum is aside puts the new maximum aside (derive); what the program does then was not read */
  orbMana(was,n){const P=this.P;if(!P||P.orb)return;if(was===6&&P.orbHold){P.orbHold=false;P.maxmana=P.manaKept|0;P.mana=P.maxmana>>2;}
    if(n===6){P.orbHold=true;P.manaKept=P.maxmana|0;P.maxmana=0;P.mana=0;}this.ui.changed('stats');}
  smashOrb(o,h){const P=this.P;this.say(this.t1(133));if(h)this.consume(h);this.ui.fx('fire',o.tx+.5,o.ty+.5,Z(o.z)+.2);this.ui.sound('hit',o.tx+.5,o.ty+.5);this.lift(o);
    P.orb=true;if(P.orbHold||P.manaKept!==undefined){P.orbHold=false;P.maxmana=P.manaKept|0;}P.mana=P.maxmana;this.ui.changed('stats');
    const ty=this.npcs().find(c=>c.npc.whoami===231&&c.act!=='dying');if(ty)ty.npc.hp=(ty.npc.hp>>1)+1;return true;}
  kids(o){if(!o.kids){o.kids=[];if(!o.isq&&o.link&&!isTrap(o.id)&&!isTrig(o.id)&&this.L){const T=this.L.things,seen=new Set();for(let i=o.link;i&&!seen.has(i)&&T[i];i=T[i].next){seen.add(i);o.kids.push(T[i]);}}}return o.kids;}
  enter(n,x,y,yaw){this.pendTp=null;if(this.picHold)this.picHold.clear();const L=this.level(n);if(!L){this.ui.log('there is no level '+(n+1));return false;}
    if(this.P&&this.L){this.landAll();if(n!==this.no&&this.G.uw2)this.fled(false);}const P=this.P,was=this.no;this.L=L;this.no=n;if(!this.G.uw2&&was!==n)this.orbMana(was,n);P.deepest=Math.max(P.deepest|0,n);this.w=L.world;P.x=x;P.y=y;if(yaw!==undefined)P.yaw=yaw;P.vz=0;P.air=false;
    const f=this.w.stand(x,y,TOP,.05,.1,9,this.boxes(x,y));P.z=f===null?this.w.floorH(x,y):this.lowFloor(x,y);this.lastTile=Math.floor(y)*64+Math.floor(x);this.shots=[];if(was!==n)this.ui.changed('level');this.see();if(this.G.uw2&&was!=null&&was!==n&&!this.conv)this.scdRun(1);if(this.G.uw2){/* home from Killorn Keep with both its brain creatures dead: it has fallen */if(P.quest[50]&&!P.quest[54]&&n<8)this.keepFalls(false);this.arrive();}return true;}
  /* arriving on a square, however you came, sets off its enter triggers (UW2.EXE 0x88C40 to 0x1D13B) */
  arrive(){const t=this.L.tiles[this.lastTile],no=this.no;if(!t||this.arriving)return;this.arriving=true;try{for(const o of t.list.slice())if((o.id===422||o.id===438)&&Math.abs(Z(o.z)-this.P.z)<=1.3){this.trigger(o,o);if(!(o.flags&2)){const i=t.list.indexOf(o);if(i>=0)t.list.splice(i,1);}if(this.no!==no)break;}}finally{this.arriving=false;}}
  lowFloor(x,y){const f=this.w.floorH(x,y);let best=f;for(const b of this.boxes(x,y))if(b.bridge&&b.z1<f+3&&b.z1>best&&!this.w.stand(x,y,f,.1,.7,.32,this.boxes(x,y)))best=b.z1;return best;}
  tile(x,y){return this.w.tile(x,y);}
  liquid(x,y){const t=this.tile(x,y);if(!t||!t.type)return '';const k=this.G.terrainF(this.L.tex.floors[t.ftex]??0);return k===0x10||(k&0xc0)===0x40?'water':k===0x20||(k&0xc0)===0x80?'lava':(k&0xc0)===0xc0?'ice':'';}

  /* ---------- things that block or carry you ---------- */
  /* a door or portcullis that stands open in the game's own data is kept three quarters of a square up, and carries how far it has moved in its
     flags (UW.EXE 0x2FD48); its frame stands on the floor all the same, also once it is shut */
  doorUp(o,t){return isDoor(o.id)&&(o.flags&7)&&o.z>=t.floor*8+24?24:0;}
  boxes(x,y){const out=[],X=Math.floor(x),Y=Math.floor(y);
    for(let j=Y-1;j<=Y+1;j++)for(let i=X-1;i<=X+1;i++){if(i<0||j<0||i>63||j>63)continue;const t=this.L.tiles[j*64+i];if(!t.type)continue;
      for(const o of t.list){const c=this.R.obj.get(o.id);if(!c)continue;const z=Z(o.z-this.doorUp(o,t)),cx=i+(o.x+.5)/8,cy=j+(o.y+.5)/8;
        if(isDoor(o.id)){const alongX=!(o.heading&2),z1=z+.8125,d=.05,open=o.id>=328||o.moving;
          const seg=(a,b,z0,zz,sight)=>out.push(alongX?{x0:i+a,x1:i+b,y0:cy-d,y1:cy+d,z0,z1:zz,o,sight}:{x0:cx-d,x1:cx+d,y0:j+a,y1:j+b,z0,z1:zz,o,sight});
          seg(0,.25,z,TOP,true);seg(.75,1,z,TOP,true);seg(.25,.75,z1,TOP,true);if(!open)seg(.25,.75,z,z1,(o.id&7)!==6);}
        else if(o.id===356)out.push({x0:i,x1:i+1,y0:j,y1:j+1,z0:z-.03,z1:z+.0625,o,bridge:true});
        else if(o.id===367){const along=!(o.heading&2),d=.03;out.push(along?{x0:i,x1:i+1,y0:cy-d,y1:cy+d,z0:z,z1:z+1,o,sight:true}:{x0:cx-d,x1:cx+d,y0:j,y1:j+1,z0:z,z1:z+1,o,sight:true});}
        else if(o.id===365&&this.G.uw2&&o.z<127)out.push({x0:i,x1:i+1,y0:j,y1:j+1,z0:z,z1:z+1.5,o});   /* a force field, until a switch lifts it away */
        else if(o.id===352)out.push({x0:cx-.08,x1:cx+.08,y0:cy-.08,y1:cy+.08,z0:z,z1:TOP,o});
        else if(((o.id>=336&&o.id<352)||o.id===359||o.id===360)&&![337,338,342,346].includes(o.id)&&c.height){const r=c.radius/16+.03;out.push({x0:cx-r,x1:cx+r,y0:cy-r,y1:cy+r,z0:z,z1:z+c.height/32,o});}
        else if(o.id===365&&!o.invis)out.push({x0:i,x1:i+1,y0:j,y1:j+1,z0:z,z1:TOP,o});}}
    return out;}
  npcs(){const out=[];for(const t of this.L.tiles)for(const o of t.list)if(o.npc)out.push(o);return out;}
  tileOf(o){return this.L.tiles[o.ty*64+o.tx];}
  put(o,x,y,z){x=clamp(x,.05,63.95);y=clamp(y,.05,63.95);o.tx=Math.floor(x);o.ty=Math.floor(y);o.x=clamp(Math.floor((x-o.tx)*8),0,7);o.y=clamp(Math.floor((y-o.ty)*8),0,7);if(z!==undefined)o.z=clamp(Math.round(z*32),0,127);this.L.tiles[o.ty*64+o.tx].list.push(o);if(o.npc){this.wake(o);o.fx=x;o.fy=y;if(z!==undefined)o.fz=z;}this.ui.changed('things');}
  lift(o){const t=o.tx===undefined?null:this.tileOf(o),k=t?t.list.indexOf(o):-1;if(k>=0)t.list.splice(k,1);if(o.id===425||o.id===441)o.gone=true;this.ui.changed('things');}
  make(id,q){return {i:this.uid++,id,flags:0,enchant:0,doordir:0,invis:0,isq:0,tex:0,z:0,heading:0,x:3,y:3,quality:q===undefined?40:q,next:0,owner:0,link:0,kids:[]};}
  copy(o){const n=Object.assign({},o,{i:this.uid++});this.kids(o);n.kids=o.kids.map(k=>isTrap(k.id)||isTrig(k.id)?k:this.copy(k));if(o.npc)n.npc=Object.assign({},o.npc);return n;}

  /* ---------- words ---------- */
  count(o){return o.isq&&o.link>0&&o.link<512?o.link:1;}
  plain(o,n){const b=this.G.text.get(4,o.id),p=b.split('&'),q=n===undefined?this.count(o):n;if(q>1){const pl=(p[1]||p[0].replace(/^[a-zA-Z]*_/,'')+'s').trim();return q+' '+pl;}return p[0].replace('_',' ').trim();}
  enchantOf(o){/* which spell a thing carries */if(!o||!this.R.obj.get(o.id))return null;
    let v=-1;if(o.isq&&o.enchant&&o.link>=512)v=o.link-512;else{const k=this.kids(o).find(k=>k.id===288);if(k&&k.isq)v=k.link-512;if(v<0)return null;if(v<64)v+=256;else v+=144;return this.bySpell(v);}
    if(o.id<64||(o.id>=48&&o.id<60)){if(v>=192&&v<208){const n=v-192+(o.id>=32?464:448);return {plus:true,num:n,name:this.G.text.get(6,n),kind:n<456?'accuracy':n<464?'damage':n<472?'protection':'toughness',power:(n%8)+1};}return this.bySpell(v);}
    if(o.id===457||o.id===302)return this.bySpell(v);
    return this.bySpell(v<64?v+256:v+144);}
  bySpell(n){const s=this.R.spellNum.get(n),name=this.G.text.get(6,n);return s||name?{num:n,name:name||s.name,spell:s||null}:null;}
  describe(o){const R=this.R,c=R.obj.get(o.id)||{};
    if(o.npc){const m=this.mood(o),nm=o.npc.whoami?this.G.text.get(7,o.npc.whoami+16):'';const b=this.plain(o,1).split(' ');return this.t1(260-(-this.seeShift()))+' '+(/^[aeiou]/.test(m)?'an ':'a ')+m+' '+b.slice(1).join(' ')+(nm?' named '+nm:'')+'.';}
    let s=this.plain(o);
    if(c.shows_quality&&c.quality_type<14&&this.count(o)===1){const w=this.G.text.get(5,c.quality_type*6+(this.G.uw2?Math.min(5,Math.floor(o.quality*6/64)):this.qualityStep(o.quality)));if(w){const b=s.split(' ');const art=/^(a|an|the|some)$/.test(b[0]);s=(art?(b[0]==='the'||b[0]==='some'?b[0]:/^[aeiou]/.test(w)?'an':'a')+' ':'')+w+' '+(art?b.slice(1):b).join(' ');}}
    const e=(o.known||this.P.skills.lore+die(20)>22)&&!isDoor(o.id)?this.enchantOf(o):null;if(e&&e.name){o.known=true;s+=' of '+e.name;}
    if(o.id>=256&&o.id<271&&o.id!==257){const k=this.G.text.get(5,100+o.owner).trim();if(k)s+='. '+k.replace(/\.$/,'');}
    /* the owner's race is the low five bits of the owner field (DOSBox, level 1: the meat at 22, 8 has owner 36 and the original says "belonging to a rat", string 370 + 4); ours had skipped owners of 30 and over */
    if(c.owned&&(o.owner&31)&&(o.owner&31)<29){const w=this.t1(370+(o.owner&31));if(w)s+=' belonging to '+w;}
    return this.t1(this.G.uw2?276:260)+' '+s+'.';}
  seeShift(){return this.G.uw2?-16:0;}
  mood(o){return ['hostile','upset','mellow','friendly'][clamp(o.npc.attitude,0,3)];}

  /* ---------- looking, using, taking ---------- */
  look(o){const P=this.P;if(!o)return;
    if(isDoor(o.id)&&(o.id&7)===7&&o.id<328){if(P.skills.search+die(20)>14){o.found=true;this.say('You see a secret door.');}else this.lookWall(o.tx,o.ty);this.fire(o,T_LOOK);return;}
    if(o.id===357||o.id===358){const t=this.G.text.get(8,o.link-512)||'';this.say((this.G.text.get(8,(o.id===357?352:368)+(o.tex&7))||'').trim()+(t?'\n“'+t.trim()+'”':''));}
    else if(o.id===356)this.say(this.t1(this.G.uw2?186:171));
    else if(o.id===366||o.id===367)this.lookWallTex(this.L.tex.walls[o.owner]);
    else if((this.R.obj.get(o.id)||{}).use==='read')this.read(o);
    else this.say(this.describe(o));
    this.fire(o,T_LOOK);}
  lookWall(tx,ty){const t=this.L.tiles[ty*64+tx];if(t)this.lookWallTex(this.L.tex.walls[t.wtex]);}
  lookWallTex(n){const s=this.G.text.get(10,n);if(s)this.say(this.t1(this.G.uw2?276:260)+' '+s.trim()+'.');}
  lookFloor(tx,ty){const t=this.L.tiles[ty*64+tx];if(!t)return;const n=this.L.tex.floors[t.ftex],s=this.G.text.get(10,this.G.uw2?256+n:510-n);if(s)this.say(this.t1(this.G.uw2?276:260)+' '+s.trim()+'.');}
  say(s){s=String(s||'').replace(/\\\w/g,'').trim();if(s)this.ui.msg(s);}
  fire(o,kinds){for(let k of this.kids(o).slice())if(kinds.includes(k.id)){
      /* a switch with two triggers: turned on (its second picture) it sets off the second, turned off the first (UW2.EXE 0xA1322) */
      if(kinds===T_USE&&o.id>=368&&o.id<384&&(o.id&15)>7&&k.next){const q=this.kids(o).find(j=>j.i===k.next);if(q&&isTrig(q.id))k=q;}
      this.trigger(k,o);if(!(k.flags&2)){const i=o.kids.indexOf(k);if(i>=0)o.kids.splice(i,1);}return true;}return false;}
  near(o,r){const P=this.P,x=o.fx??o.tx+(o.x+.5)/8,y=o.fy??o.ty+(o.y+.5)/8;return Math.hypot(x-P.x,y-P.y)<(r||this.R.movement.reach)*(this.on('telekinesis')?4:1);}
  /* the first game's program writes "Use " + the thing's name + " on what?" (its own words in UW.EXE, seen on DOSBox with a key:
     "Use key on what?", and a lockpick: "Use lockpick on what?"); its strings' "Use key on..." is not what it shows. The second game keeps ours' words until compared */
  /* the first game's word for a thing's state: quality 0 the first word, then one word for each 16 (1-15, 16-31, 32-47, 48-63),
     read on DOSBox from a door on level 1 set to 0, 1, 11-17, 22, 27, 31, 32, 40, 47, 48 and 63 (ours had 6 bands of 10-11) */
  qualityStep(q){return q<=0?0:Math.min(5,1+(q>>4));}
  /* both games (DOSBox; the second game: a key used from the pack in the castle) say "Use key on what?", not the second game's
     string 7 ("Use key on...") */
  useOnWhat(o,c){return 'Use '+c.name+' on what?';}
  use(o){const R=this.R,c=R.obj.get(o.id)||{},P=this.P;
    if(o.npc)return this.talkTo(o);
    if(this.G.uw2&&!this.holding){if(o.id===278){this.say(this.t1(141));return true;}   /* the stopper; the horn needs the air daemon's breath (UW2.EXE 0x952B3) */
      {const e=!c.use&&o.enchant&&o.isq&&this.enchantOf(o);if(e&&e.num===208&&e.spell){this.effect(e.spell,{free:true});return true;}}
      if(o.id===273){const r=(P.xclock[3]|0)>=6;if(r)this.ui.sound('horn');this.say(this.t1(r?354:353));return true;}}
    if(this.holding&&this.holding!==o){const h=this.holding;this.holding=null;this.ui.changed('hold');if(this.useOn(h,o))return true;}
    switch(c.use){
      case 'door':return this.door(o);
      case 'switch':return this.flip(o);
      case 'container':return this.ui.open?this.ui.open(o):0;
      case 'rune_bag':return this.ui.runes&&this.ui.runes();
      case 'rune':return this.runeIn(o);
      case 'light':return this.toggleLight(o);
      /* the first game eats or drinks only from the pack: Use on food lying on the floor does nothing and says nothing (DOSBox, level 1:
         the rat's meat at 22, 8 and the loaf at 3, 34, hunger unchanged in the save after). Classic does the same; the Rabblings view
         keeps ours' eating from the floor (a Rabblings improvement) */
      case 'eat':case 'drink':if(!this.G.uw2&&!this.has(o)&&this.ui.classic&&this.ui.classic())return false;return this.eat(o,c);
      case 'potion':case 'wand':return this.magicItem(o,c);
      case 'read':return this.read(o);
      case 'map':this.say(this.t1(this.G.uw2?142:151));return this.ui.map&&this.ui.map();
      case 'bedroll':return this.sleep(1);case 'bed':return this.sleep(this.G.uw2?2:1);
      case 'plant':return this.plant(o);
      case 'silver_tree':return this.pickTree(o);
      case 'fountain':{const e=this.enchantOf(o);P.hp=Math.min(P.maxhp,P.hp+10);this.say(this.t1(this.G.uw2?264:249));if(e&&e.spell)this.effect(e.spell,{free:true});return true;}
      case 'shrine':return this.ui.shrine&&this.ui.shrine();
      case 'leeches':if(P.poison){P.poison=0;P.hp=Math.max(1,P.hp-3);}this.say(this.t1(this.G.uw2?239:224));return this.consume(o);
      case 'instrument':this.say(this.t1(this.G.uw2?267:250).split('(')[0]);return this.ui.tune&&this.ui.tune();
      case 'fishing_pole':{const f=[0,1,2,3].some(k=>this.liquid(P.x+Math.sin(k*1.57),P.y+Math.cos(k*1.57))==='water');if(!f)this.say(this.t1(this.G.uw2?114:101));else if(rnd(3)===0){this.give(this.make(182));this.say(this.t1(this.G.uw2?112:99));}else this.say(this.t1(this.G.uw2?113:100));return true;}
      case 'key_gem':case 'key':case 'lockpick':case 'oil':case 'rock_hammer':case 'spike':case 'anvil':case 'pole':this.holding=o;this.ui.changed('hold');this.say(c.use==='lockpick'&&this.G.uw2?this.t1(8):this.useOnWhat(o,c));return true;}
    if(!this.G.uw2&&o.id===274){this.holding=o;this.ui.changed('hold');this.say(this.useOnWhat(o,c));return true;}   /* the orb rock: "Use orb rock on what?" (UW.EXE 0x371EF) */
    if(this.fire(o,T_USE))return true;
    if(R.wear.has(o.id)||R.weapon.has(o.id)||R.missile.has(o.id))return this.equip(o);
    if((R.combine||[]).some(k=>R.num(k.a)===o.id||R.num(k.b)===o.id)){this.holding=o;this.ui.changed('hold');this.say(this.useOnWhat(o,c));return true;}
    this.say(this.t1(this.G.uw2?166:152));return false;}
  /* whether letting go of h on o in the pack makes something (a recipe, or a key gem on the portal gem) rather than changing places */
  combines(h,o){const R=this.R;if((R.obj.get(h.id)||{}).use==='key_gem'&&(R.obj.get(o.id)||{}).use==='portal_gem')return true;
    return (R.combine||[]).some(k=>{const a=R.num(k.a),b=R.num(k.b);return (a===h.id&&b===o.id)||(a===o.id&&b===h.id);});}
  useOn(h,o){const R=this.R,G=this.G,u=(R.obj.get(h.id)||{}).use,P=this.P,uw2=G.uw2,lock=isDoor(o.id)||this.kids(o).some(k=>k.id===271)?this.kids(o).find(k=>k.id===271):null;
    if(!uw2&&h.id===274){if(o.id===279)return this.smashOrb(o,h);this.say(this.t1(132));return true;}   /* see orbMana */
    if(u==='key_gem'&&(R.obj.get(o.id)||{}).use==='portal_gem'){this.fuse(h);return true;}
    for(const k of R.combine||[]){const a=R.num(k.a),b=R.num(k.b);if((a===h.id&&b===o.id)||(a===o.id&&b===h.id)){const A=a===h.id?h:o,B=A===h?o:h,own=this.has(o);if(k.uses_a)this.consume(A);if(k.uses_b)this.consume(B);const n=this.make(R.num(k.makes));if(own)this.give(n);else this.put(n,P.x,P.y,P.z);this.say('You make '+this.plain(n)+'.');return true;}}
    if(u==='key'){if(!lock)this.say(this.t1(3));else if((lock.link&63)===h.owner){const was=lock.flags&1;lock.flags^=1;this.say(this.t1(was?5:4));this.ui.sound('lock');if(was)this.fire(o,[422,424,440].slice(uw2?1:0,uw2?3:1));}else this.say(this.t1(2));return true;}
    if(u==='lockpick'){if(!lock||!(lock.flags&1))this.say(this.t1(uw2?136:122));else if(P.skills.picklock+1+rnd(16)>lock.z+(lock.z>14?99:3)){lock.flags&=~1;this.say(this.t1(uw2?135:121));}else this.say(this.t1(uw2?133:120));return true;}
    if(u==='spike'){if(isDoor(o.id)&&o.id<328){o.owner|=2;this.consume(h);this.say(this.t1(129));}else this.say(this.t1(128));return true;}
    if(u==='oil'){const l=R.light.get(o.id);if(l&&!l.on&&/lantern|torch/.test(l.id)){o.quality=63;this.consume(h);this.say(this.t1(uw2?(l.id==='torch'?198:194):(l.id==='torch'?183:179)));}else if(o.id===204||o.id===205){this.consume(o);this.consume(h);this.give(this.make(R.num('torch'),63));this.say(this.t1(uw2?196:181));}else this.say(this.t1(uw2?192:177));return true;}
    if(u==='rock_hammer'&&o.id>=339&&o.id<=342){this.lift(o);if(o.id<342)for(let i=0;i<2;i++)this.put(this.make(o.id===341?342:341),o.tx+.3+i*.3,o.ty+.5,Z(o.z));this.say(this.t1(uw2?149:135));return true;}
    if(u==='anvil'||(R.obj.get(o.id)||{}).use==='anvil'){const it=u==='anvil'?o:h;if(!R.weapon.has(it.id)&&!R.wear.has(it.id)){this.say(this.t1(uw2?156:142));return true;}const r=P.skills.repair+die(20);if(r>18){it.quality=63;this.say(this.t1(uw2?159:145)+' '+R.obj.get(it.id).name+'.');}else if(r>9){it.quality=Math.min(63,it.quality+10);this.say(this.t1(uw2?158:144)+' '+R.obj.get(it.id).name+'.');}else{it.quality=Math.max(1,it.quality-5);this.say(this.t1(uw2?155:141)+' '+R.obj.get(it.id).name+'.');}return true;}
    if(u==='pole'&&(R.obj.get(o.id)||{}).use==='switch'){this.say(this.t1(uw2?171:157));this.flip(o);return true;}
    return false;}
  door(o){const lock=this.kids(o).find(k=>k.id===271),uw2=this.G.uw2;
    if(o.id>=328){this.setDoor(o,false);return true;}
    /* the first game's portcullis opens by hand like a door once it is not locked (DOSBox: level 2, 54, 41, its lock taken off in the
       save: Use raised it); the second game's are left to their levers as before */
    if((o.id&7)===6&&uw2){this.say('The portcullis will not move.');return false;}
    if(o.owner&2){this.say(uw2?'The door is spiked.':this.t1(131));return false;}
    /* a locked door: ours tries the right key you carry (a Rabblings help); the first game in Classic does not, it says
       "The door is locked." even with the key in the pack (DOSBox, level 1, 57, 6) */
    if(lock&&(lock.flags&1)){const key=!uw2&&this.ui.classic&&this.ui.classic()?null:this.all().find(k=>(this.R.obj.get(k.id)||{}).use==='key'&&k.owner===(lock.link&63));if(key)return this.useOn(key,o)&&this.setDoor(o,true);this.say('The '+(this.R.obj.get(o.id)||{name:'door'}).name+' is locked.');this.ui.sound('locked');return false;}
    this.setDoor(o,true);this.fire(o,uw2?[426,442]:[421]);return true;}
  setDoor(o,open){if(open===(o.id>=328))return;if(!open){const P=this.P;if(Math.floor(P.x)===o.tx&&Math.floor(P.y)===o.ty)return;o.id-=8;}else o.id+=8;o.swing=1;this.ui.sound('door',o.tx+.5,o.ty+.5);this.ui.changed('doors');if(!open&&this.G.uw2)this.fire(o,[427,443]);return true;}
  flip(o,quiet){const w=quiet?'':o.id>=368?this.t1((this.G.uw2?209:194)+(o.id-368)):'You move the lever.';
    /* In the original a used switch keeps its old picture until you next move (DOSBox, level 1: the button at 49, 2). Classic does
       the same (the page sets lazySwitch); Rabblings shows the new picture at once (a Rabblings upgrade) */
    if(this.lazySwitch){this.picHold=this.picHold||new Map();if(!this.picHold.has(o))this.picHold.set(o,{id:o.id,flags:o.flags,tex:o.tex});}
    if(o.id===353||o.id===354){o.flags=(o.flags+1)&7;o.tex=(o.tex&~7)|o.flags;}else if(o.id>=368)o.id^=8;
    // Neither game says anything when a switch is used (checked on DOSBox: the first game's pull chain and button on level 1; the second's
    // lever at 28, 31 in the castle, whose portcullis opens with no line in the scroll). The Rabblings view keeps the second game's words
    if(this.G.uw2&&!(this.ui.classic&&this.ui.classic()))if(w)this.say(w);this.ui.sound('switch');this.ui.changed('things');this.lever=o;this.flipping=true;try{this.fire(o,T_USE);}finally{this.flipping=false;}return true;}
  /* the first game (DOSBox, from the pack): a spell scroll is used up with no words, its spell begins (Daylight: the sun among
     the spell pictures); a scroll or a book with writing says "You read the scroll..." (or book) and then its text, in the
     scroll at the bottom, not in a page of its own. Classic does the same; the Rabblings view keeps ours' words and book page */
  read(o){if(this.G.uw2&&o.link>=512&&(o.link&511)===6)this.P.quest[106]=1;const t=o.link>=512?this.G.text.get(3,o.link-512):'';const e=o.enchant?this.enchantOf(o):null,cl=!this.G.uw2&&this.ui.classic&&this.ui.classic();
    if(e&&e.spell&&o.id>=304){if(!cl)this.say('You read the '+(this.R.obj.get(o.id)||{}).name+': '+e.name+'.');this.consume(o);if(cl&&this.needsMark(e.spell)){this.aiming={spell:e.spell};this.ui.changed('aim');return true;}this.effect(e.spell,{free:true});return true;}
    if(cl&&t&&o.id>=304&&o.id<320){this.say('You read the '+((this.R.obj.get(o.id)||{}).name||'scroll')+'...');this.say(t);this.fire(o,T_LOOK);return true;}
    if(this.ui.book&&t.length>60)this.ui.book(this.describe(o),t);else this.say(t||this.describe(o));this.fire(o,T_LOOK);return true;}
  /* the first game (DOSBox, things put in the pack by editing the save): a potion says "You quaff the potion in one gulp." and
     nothing more unless its spell has its own words; a wand says nothing and, with a spell that needs a mark (Magic Arrow), turns
     the pointer into the target and takes its charge only when the right button is pressed in the window (22 to 21). Classic does
     the same; the Rabblings view keeps ours' "You attempt to use the wand." and fires at once */
  magicItem(o,c){const e=this.enchantOf(o),uw2=this.G.uw2,cl=!!(this.ui.classic&&this.ui.classic());   /* both games (the second's wand of Magic Arrow on DOSBox: no words, the red ring, its charge taken at the mark, 12 to 11) */if(c.use==='potion')this.say(this.t1(uw2?255:240));else if(!cl)this.say(this.t1(uw2?230:215));
    if(c.use==='wand'&&!uw2){/* the first game's wand, read from UW.EXE (0x37401, 0x384E4, the spell's record 0x38B5C, the charge 0x38D03): used again
         within 765 clock steps (about a second and a half) it only makes a sound; with no charges left it does nothing 4 times in
         10, and otherwise still casts; after a cast a charge goes, or with none left the spell is lost 4 times in 10 and the wand
         cracks ("With a loud <SNAP!>, the wand cracks.", string 125) and becomes the broken wand. Before: it cracked at once at 0 */
      const s=this.kids(o).find(k=>k.id===288);if((this.wandAt||0)>this.clock){this.ui.sound('click');return true;}this.wandAt=this.clock+765/512;
      if(s&&s.quality<=0&&rnd(10)<4)return true;
      if(cl&&!o.spoiled&&e&&e.spell&&this.needsMark(e.spell)){this.aiming={spell:e.spell,wand:s||null};this.ui.changed('aim');return true;}
      if(e&&e.spell)this.effect(e.spell,{free:true});else this.say(this.t1(132));
      if(s){if(s.quality>0)s.quality--;else if(rnd(10)<4){o.id+=4;const i=this.kids(o).indexOf(s);if(i>=0)this.kids(o).splice(i,1);this.say(this.t1(125));this.ui.changed('inv');}}
      return true;}
    if(c.use==='wand'){const s=this.kids(o).find(k=>k.id===288);if(s&&s.quality<=0){o.id+=4;this.say(this.t1(uw2?139:125));this.ui.changed('inv');return true;}
      if(cl&&!o.spoiled&&e&&e.spell&&this.needsMark(e.spell)){this.aiming={spell:e.spell,wand:s||null};this.ui.changed('aim');return true;}if(s)s.quality--;}
    if(o.spoiled){this.P.poison=Math.min(15,(this.P.poison|0)+10);this.ui.changed('stats');}else if(e&&e.spell)this.effect(e.spell,{free:true});else this.say(this.t1(uw2?146:132));
    return c.use==='potion'?this.consume(o):true;}
  /* the first game lights a light only where it gives light, on a shoulder or in a hand: Use on a torch lying on the floor says
     "Lights may only be used if equipped." and leaves it there (DOSBox, level 1: the torch at 26, 12). Use on an unlit light in the
     pack puts it on a free shoulder (or hand, below) and lights it, with no words (DOSBox: the same torch, put in the pack's first slot, went to the
     left shoulder lit). Classic does the same; the Rabblings view keeps ours' help (takes it up from the floor, lights it in the pack) */
  toggleLight(o){const l=this.R.light.get(o.id);if(!l)return false;
    if(!this.G.uw2&&!l.on&&this.ui.classic&&this.ui.classic()&&!LIGHT_SLOTS.some(k=>this.P.wear[k]===o)){
      /* from the pack, with both shoulders taken it goes to a free hand, the right one first (DOSBox: the map and the rune bag on
         the shoulders, the torch went to the right hand, lit); with the hands full too, "Your hands are full." and it stays */
      if(!this.has(o)){this.say(this.t1(123));return false;}
      const free=LIGHT_SLOTS.find(k=>!this.P.wear[k]);
      if(!free){this.say(this.t1(246));return false;}
      if(!this.equip(o,free)||this.P.wear[free]!==o){this.say(this.t1(123));return false;}}
    if(!this.has(o)){if(l.on){o.id=l.other;this.ui.changed('things');return true;}return this.take(o);}
    if(!l.on&&o.quality<=0&&l.minutes){this.say(this.t1(this.G.uw2?138:124));return false;}
    if(this.count(o)>1){const one=this.split(o,1);one.id=l.other;this.give(one);}else o.id=l.other;this.ui.changed('inv');return true;}
  runeIn(o){const P=this.P,k=RUNES[o.id-232];if(!this.all().some(x=>x.id===143)){if(!this.has(o))return this.take(o);this.say('You need a rune bag to keep the stones in.');return false;}
    if(!P.runes.includes(k)){P.runes.push(k);P.runes.sort();}this.consume(o);this.say('You put '+this.plain(o,1)+' in the rune bag.');return true;}

  /* ---------- carrying ---------- */
  all(){const out=[],go=l=>{for(const o of l)if(o){out.push(o);if(o.kids&&!o.npc)go(o.kids.filter(k=>!isTrig(k.id)&&!isTrap(k.id)&&k.id!==288&&k.id!==271));}};go(WEAR.map(s=>this.P.wear[s]));go(this.P.pack);return out;}
  has(o){return this.all().includes(o);}
  mass(o){const c=this.R.obj.get(o.id)||{mass:0};let m=c.mass*this.count(o);if(o.kids&&(this.R.hold.has(o.id)))for(const k of o.kids)m+=this.mass(k);return m;}
  load(){return WEAR.map(s=>this.P.wear[s]).concat(this.P.pack).filter(Boolean).reduce((s,o)=>s+this.mass(o),0);}
  canTake(o){const c=this.R.obj.get(o.id);return !!c&&c.take&&!o.npc&&!isDoor(o.id);}
  take(o){const uw2=this.G.uw2;if(!this.canTake(o)){this.say(this.t1(uw2?109:96));return false;}
    if(this.load()+this.mass(o)>this.P.maxload){this.say(this.t1(uw2?108:95));return false;}
    this.kids(o);if((this.R.obj.get(o.id)||{}).owned&&(this.G.uw2?o.owner&&o.owner<30:(o.owner&31)&&(o.owner&31)<29))this.theft(o);
    if(uw2&&o.id===312&&o.doordir&&o.tx!==undefined){this.P.quest[106]=1;this.theft({owner:28});}   /* Mors Gotha's spellbook (UW2.EXE 0x28806): Nystul asks for it, and its owners are angry */
    if(o.id===294&&this.P.stones){const i=this.P.stones.indexOf(this.no);if(i>=0)this.P.stones.splice(i,1);}
    this.lift(o);this.fire(o,T_PICK);if(this.R.hold.has(o.id))this.unpackKids(o);this.give(o);this.ui.sound('take');return true;}
  unpackKids(o){for(const k of this.kids(o))if(!isTrig(k.id)&&!isTrap(k.id))this.unpackKids(k);}
  /* taking a thing that belongs to a race: each of that race who sees it thinks less of you. The first game (DOSBox, level 1: the rat's
     cheese at 22, 8 with a giant rat beside it, attitude 1) names the nearest of them and says how it takes it by its new mood:
     "a giant rat is angered by your action." (strings 225 angered, 226 annoyed, 227 notes); its owner field's race is the low five
     bits (36 = rat). Ours had named the race ("a rat") and always said annoyed. The second game keeps ours' words until compared */
  theft(o){const race=this.G.uw2?o.owner:o.owner&31;let near=null;for(const n of this.npcs()){const m=this.R.mon.get(n.id);if(m&&m.race===race&&this.dist(n)<6&&this.sees(n)){n.npc.attitude=Math.max(0,n.npc.attitude-1);if(!near||this.dist(n)<this.dist(near))near=n;if(!n.npc.attitude)n.npc.goal=5;}}
    if(near)this.say(this.G.uw2?(this.t1(370+o.owner)||'Somebody')+' '+this.t1(241):this.plain(near,1)+' '+this.t1(225+Math.min(2,near.npc.attitude)));o.owner=0;}
  same(a,b){return a.id===b.id&&!a.enchant&&!b.enchant&&a.quality===b.quality&&a.owner===b.owner&&!(a.kids&&a.kids.length)&&!(b.kids&&b.kids.length)&&(a.isq?a.link<512:!a.link)&&(b.isq?b.link<512:!b.link)&&!this.R.hold.has(a.id)&&!(a.id>=256&&a.id<288)&&a.id>=16;}
  give(o,into){const list=into?this.kids(into):this.P.pack;o.tx=undefined;if((this.R.obj.get(o.id)||{}).use==='rune'&&this.all().some(x=>x.id===143)&&!into)return this.runeIn(Object.assign(o,{given:true}));
    for(const k of list)if(this.same(k,o)){const n=this.count(k)+this.count(o);if(n<256){k.isq=1;k.link=n;this.ui.changed('inv');return k;}}
    list.push(o);this.ui.changed('inv');return o;}
  remove(o){const P=this.P;for(const s of WEAR)if(P.wear[s]===o){P.wear[s]=null;this.ui.changed('inv');return true;}
    const go=l=>{const i=l.indexOf(o);if(i>=0){l.splice(i,1);return true;}return l.some(k=>k.kids&&!isTrig(k.id)&&go(k.kids));};
    if(go(P.pack)||WEAR.some(s=>P.wear[s]&&P.wear[s].kids&&go(P.wear[s].kids))){this.ui.changed('inv');return true;}return false;}
  split(o,n){if(this.count(o)<=n){this.remove(o);return o;}const c=this.copy(o);c.isq=1;c.link=n;o.link=this.count(o)-n;return c;}
  consume(o){if(this.count(o)>1){o.link--;this.ui.changed('inv');return true;}if(!this.remove(o))this.lift(o);if(this.holding===o)this.holding=null;return true;}
  /* Letting a thing go over the 3D window, both games, read from the programs (UW2.EXE 0x296C9 with its pointer test 0x2929C,
     the point ahead 0x36AEE, the place test 0x2B161 with 0x2A4C5, 0x2AD4E, 0x2ABB8 and 0x2B018; UW.EXE the same at 0x27AB5,
     0x2776D, 0x38E1D, 0x29498) and tried on DOSBox. xw is the pointer's place across the window, yw its rows ABOVE the window's
     bottom edge (second game 208 by 128, first 172 by 113).
     Under 42 rows up (first game 37) the thing is PUT DOWN: the place is found in eighths of a square from your own, first
     (your radius 2 + the thing's radius + 1) eighths ahead along your heading and then 3 more (each offset is sine or cosine
     x the distance, cut to a whole number and pushed one further from 0), 7 eighths for a small thing; BOTH places must pass
     the place test, or it stays in the hand with "There is no space to drop that.".
     From 42 rows up it is THROWN as a missile: heading yours + (across - half the window) x 5 / 13 + 1 256ths of a turn,
     climb (rows up - 64, first game 56) / 6, speed 15 (x 47 256ths of a square a second, 2.75 squares a second), starting 7
     eighths ahead at your height + 19 + 2 x the climb; in the air the climb falls by one every sixteenth of a second
     (0x2C9A0: the fall of -4 times the turn's 16, the climb being 64 a unit), which is 4 squares a second each second.
     If the missile's first place fails the place test it is put down instead, as above.
     The place test (placeFree): the thing's own box (its radius either side) must lie in open squares whose floor is not above
     the height given + the reach; of the things about, only those that can be bumped into (common-object byte 6 bit 0) and
     are not flat things lying still (height 0 and not a creature) count; each is a box of its radius about its place (a
     radius of 4 fills its square) from its height to its height + its tallness (a flat one 1); a thing wholly below is
     only something to rest on, one that overlaps in height BLOCKS. That is what refuses a drop in the second game's start
     room: the secret door in the north wall (tall, radius 3, on the wall's line) reaches 3 eighths into the room, and from
     19.3 or 19.9, 49.5 both places lie inside it (seen under the debugger: one thing gathered, top 224, bottom 96).
     Your look up or down also adds to the climb in the original (a word / 768); ours leaves that out.
     Measured on DOSBox, second game, level 4, let go at rows 130, 95 and 60: 0.94, 2.19 and 3.31 squares ahead; this rule
     gives 0.94, 1.9 and 3.2 (the original's things also bounce and slide a little, not ported).
     Before: a fitted distance by the row, and only walls stopped it */
  k8(v,r){const q=Math.trunc(Math.trunc(Math.trunc(32767*v)/128)*r/256);return q+Math.sign(q);}
  placeFree(it,x8,y8,zu,reach){const c=this.G.com[it.id]||{},rad=c.radius|0,ht=c.height|0;if(x8<0||y8<0||x8>511||y8>511)return false;if(ht!==128&&zu+ht>127)return false;
    for(const [i,j] of [[0,0],[-rad,-rad],[rad,-rad],[-rad,rad],[rad,rad]]){const x=(x8+i+.5)/8,y=(y8+j+.5)/8;if(!this.w.open(x,y))return false;if(Math.round(this.w.floorH(x,y)*32)>zu+reach)return false;}
    const X=x8>>3,Y=y8>>3;for(let j=Y-1;j<=Y+1;j++)for(let i=X-1;i<=X+1;i++){if(i<0||j<0||i>63||j>63)continue;for(const o of this.L.tiles[j*64+i].list){if(o===it||isTrap(o.id)||isTrig(o.id))continue;const k=this.G.com[o.id];if(!k||!(k.b6&1))continue;
        const h2=k.height|0;if(!h2&&!o.npc)continue;const r2=k.radius|0,ox=o.npc?Math.floor(o.fx*8):i*8+o.x,oy=o.npc?Math.floor(o.fy*8):j*8+o.y;
        const x0=r2===4?i*8:ox-r2,x1=r2===4?i*8+7:ox+r2,y0=r2===4?j*8:oy-r2,y1=r2===4?j*8+7:oy+r2;if(x1<x8-rad||x0>x8+rad||y1<y8-rad||y0>y8+rad)continue;
        const bot=o.npc?Math.round(o.fz*32):o.z|0,top=bot+(h2||1);if(top<=zu)continue;if(bot<zu+ht+(ht?0:1))return false;}}
    return true;}
  letGo(o,xw,yw){const P=this.P,uw2=this.G.uw2,c=this.G.com[o.id]||{},q=TAU/256,h=Math.round((((P.yaw%TAU)+TAU)%TAU)/q)&255,px=Math.floor(P.x*8),py=Math.floor(P.y*8),pz=Math.round(P.z*32);
    xw=clamp(xw,0,uw2?208:172);yw=clamp(yw,0,uw2?128:113);
    if(yw>=(uw2?42:37)){const hh=(h+Math.trunc((xw-(uw2?104:86))*5/13)+1+256)&255,climb=Math.trunc((yw-(uw2?64:56))/6)+Math.trunc((P.pitch||0)/(Math.PI/8)*4096/768)/* your look, 1024 a step up or down (UW2.EXE 0x29303) */,a=hh*q,sx=px+this.k8(Math.sin(a),7),sy=py+this.k8(Math.cos(a),7),sz=pz+19+2*climb;
      if(this.placeFree(o,sx,sy,sz,0)){const it=this.split(o,this.count(o));this.ui.changed('inv');const s={x:(sx+.5)/8,y:(sy+.5)/8,z:sz/32,yaw:a,pitch:0,speed:15*47/256,power:0,picture:'object',id:it.id,thing:it,grav:4,thrown:true,rad:(c.radius|0)/8};this.shoot(s);s.vz=climb/4;this.ui.sound('swing');return 'thrown';}}
    const r=2+(c.radius|0)+1,a=h*q;let x8=px+this.k8(Math.sin(a),r),y8=py+this.k8(Math.cos(a),r);if(!this.placeFree(o,x8,y8,pz,r))return false;
    x8+=this.k8(Math.sin(a),3);y8+=this.k8(Math.cos(a),3);if(!this.placeFree(o,x8,y8,pz,r))return false;
    return this.drop(o,0,{x:(x8+.5)/8,y:(y8+.5)/8})?'dropped':false;}
  /* put down in front of you; with at = {x, y} (Classic's Get, first game) exactly there or not at all (false: no room) */
  drop(o,n,at){const P=this.P,d=.45;let x=P.x+Math.sin(P.yaw)*d,y=P.y+Math.cos(P.yaw)*d;if(at){x=at.x;y=at.y;if(this.w.stand(x,y,P.z,.04,.1,.4,this.boxes(x,y))===null)return false;}
    const it=this.split(o,n||this.count(o));if(!at&&this.w.stand(x,y,P.z,.04,.1,.4,this.boxes(x,y))===null){x=P.x;y=P.y;}
    return this.land(it,x,y,at);}
  /* a thing comes to rest at x, y (put down, or at the end of its flight from height z0) */
  land(it,x,y,at,z0){const P=this.P,zz=z0===undefined?P.z:z0;
    const f=this.w.stand(x,y,zz,.02,.05,.4,this.boxes(x,y));const lq=this.liquid(x,y);/* First game, DOSBox (level 8, from a start save with the cup in the pack): the cup dropped or thrown onto the lava at 32, 20 and in
       the Chamber of Virtue (32, 31 and 32, 32) stays where it lands, with no words, and the talisman count (PLAYER.DAT 0x6E, 8) is
       unchanged; a torch dropped there is gone. What lets the original take a talisman was not found (most likely a later story
       state). Classic: a talisman stays on the lava outside the Chamber of Virtue (30-34, 31-34), where ours still takes it so the
       ending can be reached */
    const keep=!this.G.uw2&&lq==='lava'&&this.no===7&&this.isTalisman(it)&&!(Math.floor(x)>=30&&Math.floor(x)<=34&&Math.floor(y)>=31&&Math.floor(y)<=34)&&!!(this.ui.classic&&this.ui.classic());
    /* the second game: basilisk oil (the spell number 211 on a flask) let go over mud soaks into it, a step on the way to holding the air daemon (UW2.EXE 0x2D5FC) */
    if(this.G.uw2){const t=this.tile(x,y),e=t&&(this.L.tex.floors[t.ftex]??0)===193&&this.enchantOf(it);if(e&&e.num===211){this.say(this.t1(332));if((P.xclock[3]|0)<2)P.xclock[3]=2;}}
    if(!keep&&(lq==='water'||lq==='lava')&&f!==null&&f<=this.w.floorH(x,y)+.01){this.ui.fx('splash',x,y,f);this.ui.changed('inv');this.sunk(it,lq);return true;}
    /* an orb rock thrown at the orb breaks it as using it does (see orbMana); the rock stays */
    if(!this.G.uw2&&it.id===274&&at){let orb=null;for(let j=-1;j<=1&&!orb;j++)for(let i=-1;i<=1&&!orb;i++){const t=this.w.tile(x+i,y+j);if(t)orb=t.list.find(q=>q.id===279&&Math.hypot(q.tx+(q.x+.5)/8-x,q.ty+(q.y+.5)/8-y)<.6)||null;}
      if(orb){this.put(it,x,y,f===null?zz:f);this.ui.changed('inv');this.smashOrb(orb,null);return true;}}
    if(it.id===294){P.stones=P.stones||[];P.stones.push(this.no);if(P.stones.length>2)P.stones.shift();}   /* where your moonstones lie (player block + 0x5E), for Gate Travel */
    this.put(it,x,y,f===null?zz:f);this.ui.changed('inv');return true;}
  /* the talismans: the strings after "You see " (first game's block 1, 261-269) name them in this order: book, taper, lit taper,
     wine, standard, shield, cup, sword, ring (the ring is the iron ring, 54, the level 5 puzzle's reward) */
  isTalisman(it){return [10,54,55,147,151,174,191,276,287,280,50,51].includes(it.id);}
  sunk(it,lq){if(!this.G.uw2&&lq==='lava'&&this.no===7){if(this.isTalisman(it)){const q=this.P.quest;q[36]=(q[36]===undefined?8:q[36])-1;this.say('The '+(this.R.obj.get(it.id)||{}).name+' is swallowed by the fire.');}}}
  slotFor(o){const a=this.R.wear.get(o.id);if(a){if(a.slot==='finger')return this.P.wear.ring1?'ring2':'ring1';return a.slot;}if(this.R.weapon.has(o.id)||this.R.missile.has(o.id))return 'weapon';return null;}
  equip(o,slot){const P=this.P;if(!this.has(o)&&!this.take(o))return false;slot=slot||this.slotFor(o);if(!slot)return false;
    const a=this.R.wear.get(o.id);const fits={weapon:true,shield:true,shoulder1:true,shoulder2:true}[slot]||(a&&(a.slot===slot||(a.slot==='finger'&&/^ring/.test(slot))));if(!fits){this.say(this.t1(this.G.uw2?263:248));return false;}
    if(P.wear[slot]===o)return false;this.remove(o);const old=P.wear[slot];P.wear[slot]=o;if(old)P.pack.push(old);this.ui.changed('inv');return true;}
  unequip(slot){const o=this.P.wear[slot];if(!o)return;this.P.wear[slot]=null;this.P.pack.push(o);this.ui.changed('inv');}
  worn(kind){let n=0;for(const s of WEAR){const o=this.P.wear[s];if(!o||s.startsWith('shoulder'))continue;const e=this.enchantOf(o);if(!e)continue;if(e.plus?e.kind===kind:e.spell&&e.spell.does===kind)n+=e.plus?e.power:(e.spell.power||1);}return n;}

  /* ---------- magic ---------- */
  on(does){const s=this.P.spells.find(s=>s.does===does);let p=s?s.power||1:0;return Math.max(p,this.worn(does));}
  cast(spell){const P=this.P,uw2=this.G.uw2,s=spell||this.R.spellRune.get(P.shelf.join(''));if(!s){this.say(this.t1(uw2?227:212));return false;}
    /* the second game: in Britannia (the castle and what lies under it) nothing above the third circle works; asked before all else (UW2.EXE 0x8DA24) */
    if(uw2&&this.no<8&&s.circle>(this.R.britannia_circle??3)){this.say(this.t1(228));return false;}
    if(Math.ceil(P.level/2)<s.circle){this.say(this.t1(uw2?225:210));return false;}const cost=s.circle*3;if(P.mana<cost){this.say(this.t1(uw2?226:211));return false;}
    if((this.castWait||0)>0){this.say(uw2?this.t1(11):'You are not yet ready to cast another spell.');return false;}
    /* The cast's skill test, read from the programs (the rune cast UW.EXE 0x78EC8 and UW2.EXE 0x8D9E4; the skill test 0x3419C /
       0x34FF9: skill less difficulty plus a roll of 0-30; over 15 it works, 3 to 15 it fails, 2 or under it goes badly wrong).
       First game: casting skill + 5 against twice the circle; second game: casting skill against three times the circle.
       Failing: "The incantation failed." and no mana lost. Going wrong: "The spell backfires.", the mana is spent and you lose
       (half the circle) dice of eight, but never below 3 vitality (0x34813). "Casting was not successful." is kept for a
       spell that passes the test and then cannot happen. Before: skill + a die of 30 less three times the circle, under 4
       failing with "Casting was not successful." */
    const roll=(uw2?(P.skills.casting|0)-3*s.circle:(P.skills.casting|0)+5-2*s.circle)+rnd(31);this.castWait=1.2;
    if(roll<=2){this.say(this.t1(uw2?229:214));P.mana-=cost;let d=s.circle>>1;for(let i=s.circle>>1;i>0;i--)d+=rnd(8);if(P.hp>3&&d>0){P.hp=Math.max(3,P.hp-d);this.ui.flash('#ff2020');}this.ui.changed('stats');return false;}
    if(roll<=15){this.say(this.t1(uw2?227:212));return false;}
    P.mana-=cost;this.ui.sound('cast');
    /* the first game: a spell that needs a mark (Magic Arrow, OJ) turns the pointer into the red target when cast, and goes off where
       the right button is next pressed in the window; its mana is gone at the cast (DOSBox: 30 to 27). Classic does the same */
    if(this.ui.classic&&this.ui.classic()&&this.needsMark(s)){this.aiming={spell:s};this.ui.changed('aim');return true;}
    this.effect(s,{});return true;}
  /* DOSBox (level 16, runes cast): Poison (NM), Paralyze (AEP) and Ally (IMR) go off at once with no target ring, their mana
     taken; only the missiles (Magic Arrow checked) wait for the mark */
  /* Smite Undead waits for a creature (DOSBox, second game: its wand turns the pointer into the blue-white cross, CURSORS.GR 10, and
     a right click on a bare wall leaves it waiting); the missiles for any mark (the red ring, 9) */
  /* the first game's too (DOSBox, level 4, the game's own wand of Smite Undead, spell link 537 as on level 6 at 16, 10): the pointer
     turns to the red cross and waits; a right click on a wall says "You cannot use that." and it goes on waiting. On a skeleton a
     square off it did nothing either (no words, no charge, the pointer still the cross; twice): what it needs was not found (ours fires) */
  /* CORRECTED in the twenty-third pass: the first game's Smite Undead does NOT wait for a creature. The wand the note above was
     tried with had been put in the save with its spell record lacking flag bit 2, which the program takes as "no spell"
     (UW.EXE 0x38B5C, 0x384E4), so nothing could happen. With the record made as the game's own (flags 4), a left click on the
     wand in the pack fires at once with no words and takes a charge (12 to 11); from three squares off, facing them, one of the
     two skeletons on level 4 was gone. What it strikes: see area1 */
  /* the second game's spells on one creature or one thing (class 7, UW2.EXE 0x9E030) all wait for the pointer */
  needsMark(s){return s.does==='missile'||!!this.G.uw2&&(TOUCH.has(s.does)||TOUCH2.has(s.does));}
  markKind(s){return s&&this.G.uw2&&TOUCH.has(s.does)?'creature':s&&this.G.uw2&&TOUCH2.has(s.does)?'thing':'ring';}
  /* The first game's area spells, read from UW.EXE (the block 0x35017, the scan 0x34D67, the point ahead 0x38E1D with the sine
     table at 5624:04E0; nothing from another project). The block is six squares by six: its middle is 4 squares ahead of the
     caster along the heading (the heading in 256ths of a turn; each of the two offsets is sine or cosine x 4 cut to a whole
     number and then pushed one further from 0 when it is not 0: 4 and 0 straight, 3 and 3 on a diagonal, 4 and 2 between),
     and it runs from 2 squares before that middle (to the west and south) to 3 past it (to the east and north). So facing north
     or east it begins two squares in front of the caster, facing south or west one square in front; the caster's own square
     and a creature beside or behind the caster are never in it (seen on DOSBox: the wand used with both skeletons standing
     beside you took its charge and hurt neither). The squares are taken column by column from the west, each from
     the south.
     tiles false (classes 6 and 7 with no flag: Smite Undead, Poison, Paralyze, Ally, Cause Fear, Confusion): every creature in
     each square but the caster, in the square's own order, until `count` of them have taken it (the callback says whether
     one did).
     tiles true (flag 0x40: Sheet Lightning, Flame Wind): each open square rolls 0 to (the block's squares + 2) under the
     count left; a struck square takes one off the count, and the block is gone over up to five times while any are left. */
  /* The second game's scan (UW2.EXE 0x9DB46) is the same with the middle and size given for each spell (the seven-byte rows at
     DS:1B0C), and a third way, 'all' (flag 0x80: Reveal, Mass Confusion, Flame Wind, Shockwave, Frost): each open square is offered
     first by itself, then everything in it, things as well as creatures. */
  area1(sx,sy,yaw,self,count,tiles,cb,dist,rad){dist=dist===undefined?4:dist;rad=rad===undefined?2:rad;const h=Math.round((((yaw%TAU)+TAU)%TAU)/TAU*256)&255,th=h*TAU/256,
      k=v=>{const q=Math.trunc(Math.trunc(Math.trunc(32767*v)/128)*dist/256);return q+Math.sign(q);};
    let x0=Math.floor(sx)+k(Math.sin(th))-rad,y0=Math.floor(sy)+k(Math.cos(th))-rad,w=2*rad+1,hh=2*rad+1;
    if(x0>=64||x0+w<0||y0>=64||y0+hh<0)return;if(x0<0){w+=x0;x0=0;}else if(x0+w>=64)w-=x0+w-64;if(y0<0){hh+=y0;y0=0;}else if(y0+hh>64)hh-=y0+hh-64;if(w<=0||hh<=0)return;
    const all=tiles==='all';for(let pass=0;pass<(tiles&&!all?5:1);pass++)for(let x=x0;x<=x0+w;x++)for(let y=y0;y<=y0+hh;y++){if(x>63||y>63)continue;const t=this.L.tiles[y*64+x];if(!t)continue;
        if(all){if(t.type&&cb(x,y,null)&&--count<=0)return;for(const o of t.list.slice())if(o.act!=='dying'&&cb(x,y,o)&&--count<=0)return;continue;}
        if(tiles){if(!t.type||!(rnd(w*hh+3)<count))continue;if(cb(x,y,null)&&--count<=0)return;}
        else for(const o of t.list.slice())if(o.npc&&o!==self&&o.act!=='dying'&&cb(x,y,o)&&--count<=0)return;}}
  /* Sheet Lightning (kind 2) and Flame Wind (kind 1), first game (UW.EXE 0x3515A, the callbacks 0x34A0E and 0x34A9B, the
     square's hurt 0x35BCA with its numbers at DS:09D3): three dice of four squares of the block are struck. Lightning hurts
     everything in the struck square by six dice of five (6-30, magic); a flame hurts everything in its square AND in the four
     squares beside it by ten dice of six (10-60, fire and magic). What a creature shrugs off is in its common-object byte 8
     (0x25EAF): magic by a roll of 0-2 under its low two bits, fire outright with bit 3. You are hurt the same way if you stand
     in a struck square. The flash on each square stands for the original's lightning and flame pictures (objects 453, 450).
     Before: ours' own fan of five missiles for you, and for a creature a die of a third of the power within 4 squares */
  areaWind(sx,sy,yaw,from,kind){const P=this.P,nd=(n,s)=>{let v=n;for(let i=0;i<n;i++)v+=rnd(s);return v;},type=kind===1?0x0b:3;
    const hit=(x,y)=>{const t=this.L.tiles[y*64+x];if(!t||x<0||y<0||x>63||y>63)return;
      const dmg=b=>{const d=kind===1?nd(10,6):nd(6,5);if((type&3)&&rnd(3)<(b&3))return 0;return (b&type&0xfc)?0:d;};
      for(const o of t.list.slice())if(o.npc&&o.act!=='dying'){const d=dmg((this.G.com[o.id]||{}).scale|0);if(d){if(!from)this.anger(o);this.wound(o,d);}}
      if(Math.floor(P.x)===x&&Math.floor(P.y)===y){const d=dmg((this.G.com[127]||{}).scale|0);if(d){this.ui.flash(kind===1?'#ff6020':'#a0c0ff');this.hurt(d,'spell');}}};
    this.area1(sx,sy,yaw,from,nd(3,4),true,(x,y)=>{this.ui.fx(kind===1?'fire':'lightning',x+.5,y+.5,this.w.floorH(x+.5,y+.5)+.4);hit(x,y);if(kind===1){hit(x+1,y);hit(x-1,y);hit(x,y+1);hit(x,y-1);}return true;});}
  /* What a spell's touch may do to a creature at all (UW.EXE 0x25EAF, UW2.EXE 0x27BD3): magic is shrugged off on a roll of 0-2 under the
     low two bits of its common-object byte 8, the rest outright by the matching bit */
  resists(n,type){const b=(this.G.com[n.id]||{}).scale|0;return !!((type&3)&&rnd(3)<(b&3)||(b&type&0xfc));}
  /* Reveal, both games (UW.EXE 0x34963, UW2.EXE 0x9F4F5): everything in the block ahead that hides something to be found by looking is
     looked at as if your search skill were 45 */
  revealIn(t){const P=this.P,was=P.skills.search;let n=0;for(const o of t.list.slice()){if(isTrap(o.id)||isTrig(o.id))continue;const look=this.kids(o).some(k=>k.id===419);if(isDoor(o.id)&&(o.id&7)===7){o.found=true;n++;}if(!look)continue;P.skills.search=45;try{this.fire(o,T_LOOK);}finally{P.skills.search=was;}n++;}return n;}
  /* Confusion (UW.EXE 0x34D13) and Mass Confusion (UW2.EXE 0x9D4EE): what does not resist goes wandering (goal 2) and bears you no more ill will than unease */
  confused(n){if(!this.resists(n,3)){n.npc.goal=2;n.npc.gtarg=1;n.npc.attitude=1;n.hunting=0;n.keep=undefined;this.ui.fx('magic',n.fx,n.fy,n.fz+.4);}return true;}
  /* The second game's area spells (UW2.EXE 0x9DF43 and its callbacks): count, distance ahead, reach each way */
  area2(kind){const P=this.P,c=P.skills.casting|0,nd=(n,d)=>{let v=n;for(let i=0;i<n;i++)v+=rnd(d);return v;};
    const burn=(x,y,o,d,type)=>{if(o===P){if(!this.resists({id:127},type)){this.ui.flash(type&8?'#ff6020':'#a0c0ff');this.hurt(d,'spell');}return;}if(o.npc){if(!this.resists(o,type)){this.anger(o);this.wound(o,d);}}},
      square=(x,y,dice,type)=>{for(const o of this.L.tiles[y*64+x].list.slice())if(o.npc&&o.act!=='dying')burn(x,y,o,nd(...dice),type);if(Math.floor(P.x)===x&&Math.floor(P.y)===y)burn(x,y,P,nd(...dice),type);},
      fx=(k,x,y)=>this.ui.fx(k,x+.5,y+.5,this.w.floorH(x+.5,y+.5)+.4),run=(n,mode,cb,d,r)=>this.area1(P.x,P.y,P.yaw,null,n,mode,cb,d,r);
    if(kind==='lightning')run(6,true,(x,y)=>{fx('lightning',x,y);square(x,y,[6,5],3);return true;},4,2);
    else if(kind==='fire'){let last=-1,k=0;run(10,'all',(x,y,o)=>{const at=y*64+x,who=o&&o.npc;if(at===last||k>=5||!who&&rnd(3))return false;last=at;if(who)k++;fx('fire',x,y);square(x,y,[10,6],11);return true;},4,2);}
    else if(kind==='rock')run(50,'all',(x,y,o)=>{if(!o){fx('rock',x,y);return false;}if(!o.npc)return false;burn(x,y,o,(c>>1)+15,3);return true;},0,1);
    else if(kind==='ice')run(5,'all',(x,y,o)=>{if(!o){fx('ice',x,y);return false;}if(!o.npc)return false;burn(x,y,o,10,0x23);return true;},3,1);
    else if(kind==='confuse')run(12,'all',(x,y,o)=>!!(o&&o.npc&&this.confused(o)),4,2);
    else if(kind==='terror'){let sum=0;run(50,false,(x,y,o)=>{if(this.resists(o,0x80)||c*10<sum)return false;sum+=o.npc.hp;if(o.npc.goal===6)burn(x,y,o,c,3);else{o.npc.goal=6;o.npc.gtarg=1;o.scared=60;}this.ui.fx('magic',o.fx,o.fy,o.fz+.4);return true;},4,2);}}
  /* the mark given (Classic): aim = {yaw, pitch} through the pointer, o = the creature under it if any */
  fireAimed(aim){const a=this.aiming;if(!a)return false;const mk=this.markKind(a.spell);if(mk==='creature'&&!(aim&&aim.o&&(aim.o.npc||a.spell.does==='study'||a.spell.does==='smite_undead'&&aim.o.id===19))||mk==='thing'&&!(aim&&aim.o)){if(!this.G.uw2)this.say(this.t1(RUSE1));return false;}this.aiming=null;this.ui.changed('aim');if(a.wand){if(a.wand.quality>0)a.wand.quality--;}
    this.effect(a.spell,{aim});return true;}
  effect(s,o){if(this.G.uw2&&s.id==='iron_flesh'&&this.P.xclock[3]===4){this.P.xclock[3]=5;this.say(this.t1(335));}   /* the baked mud hardens (0x9CBD7) */
    const P=this.P,R=this.R,uw2=this.G.uw2,add=()=>{P.spells=P.spells.filter(x=>x.id!==s.id&&x.does!==s.does);if(P.spells.length>=3)P.spells.shift();P.spells.push({id:s.id,name:s.name,does:s.does,power:s.power||1,left:s.seconds||120,all:s.seconds||120});this.ui.changed('spells');this.ui.flash('#4060ff');};
    const foe=()=>o&&o.aim?(o.aim.o&&o.aim.o.npc&&this.dist(o.aim.o)<8?o.aim.o:null):this.aimed(8);const nearby=r=>this.npcs().filter(n=>this.dist(n)<r&&this.sees(n));const undead=n=>/skeleton|ghost|ghoul|lich|spectre|haunt|reaper/.test((R.mon.get(n.id)||{}).name||'');
    /* the first game's touch spells (class 7: Cause Fear, Smite Undead, Ally, Poison, Paralyze) take the first creature of the block ahead, not the one under the pointer (UW.EXE 0x351A0; see area1) */
    const near1=()=>{let f=null;this.area1(P.x,P.y,P.yaw,null,1,false,(x,y,n)=>{f=n;return true;});return f;};
    switch(s.does){
      case 'heal':P.hp=Math.min(P.maxhp,P.hp+(s.power_range?s.power_range[0]+rnd(s.power_range[1]-s.power_range[0]+1):s.power));this.ui.flash('#40c060');if(uw2&&o&&o.free)this.say(this.t1(292));break;   /* second game's potions (DOSBox): "You are healed." after the quaff line; the first game says nothing more */
      case 'mana':P.mana=Math.min(P.maxmana,P.mana+(s.share?Math.round(P.maxmana*(Array.isArray(s.share)?s.share[0]+Math.random()*(s.share[1]-s.share[0]):s.share)):s.power));this.ui.flash('#4060ff');break;
      case 'restore':P.hp=P.maxhp;P.poison=0;this.ui.flash('#40c060');break;
      case 'cure_poison':P.poison=0;this.ui.flash('#40c060');break;
      case 'feed':P.hunger=clamp(P.hunger+s.power,0,R.survival.hunger_max);break;
      case 'create':{const l=(s.makes||[]).map(R.num).filter(Boolean);if(l.length)this.put(this.make(l[rnd(l.length)],55),P.x+Math.sin(P.yaw)*.4,P.y+Math.cos(P.yaw)*.4,P.z);this.say(uw2?'Food appears before you.':'Food appears before you.');break;}
      case 'light':case 'armour':case 'stealth':case 'slow_fall':case 'levitate':case 'fly':case 'speed':case 'leap':case 'water_walk':case 'fireproof':case 'missile_shield':case 'telekinesis':case 'luck':case 'valor':case 'poison_weapon':case 'poison_proof':case 'regen':case 'mana_regen':add();break;
      /* the first game's hallucination potion: "Your vision distorts and you feel light headed." and the walls' pictures change (DOSBox) */
      case 'hallucinate':add();this.say(this.t1(uw2?243:228));break;   /* both games say it (DOSBox, second game: the green potion, link 581) */
      case 'freeze_time':this.frozen=s.seconds;add();break;
      case 'missile':{const row={magic_arrow:7,lightning:5,fireball:4,acid:6,deadly_seeker:11}[s.id];if(row!==undefined&&(this.G.obj||{}).ranged&&this.G.com&&this.G.com[16+row]){if(!this.loose(row,{picture:s.picture||'magic',burst:s.burst||0,homing:s.homing},o&&o.aim))this.say(this.t1(uw2?271:255));break;}this.shoot({x:P.x,y:P.y,z:P.z+R.movement.eye_height-.08,...(o&&o.aim?{yaw:o.aim.yaw,pitch:o.aim.pitch}:this.line()),speed:7,power:s.power,burst:s.burst||0,picture:s.picture||'magic',mine:true,homing:s.homing});break;}
      case 'wind':if(uw2){this.area2(s.picture);break;}if(!uw2&&s.picture!=='rock'){this.areaWind(P.x,P.y,P.yaw,null,s.picture==='fire'?1:2);break;}for(let i=-2;i<=2;i++)if(s.picture!=='rock')this.shoot({x:P.x,y:P.y,z:P.z+.5,yaw:P.yaw+i*.22,pitch:P.pitch,speed:6,power:Math.round(s.power*.6),burst:.8,picture:s.picture,mine:true});if(s.picture==='rock'){for(const n of nearby(5))this.wound(n,die(s.power));this.ui.flash('#806040');}break;
      /* the spells on one creature, both games (UW.EXE 0x34C29-0x34D66; UW2.EXE 0x9D293-0x9DB45 and the table at DS:1B4B). Poison: five dice of four at once,
         of the poison kind. Cause Fear: what does not shrug off magic runs (goal 6). Paralyze: the first game leaves it standing, calm (goal 7); the second holds
         all but the undead for 16 turns and a roll of 0-15 times a third of your casting more (goal 15, a turn a quarter second), and then it wanders.
         Ally / Charm: in the second game only those the game marks as weak to it (strings 350 and 351, by number) */
      case 'poison':{const n=uw2?foe():near1();if(!n){this.nothing();break;}let d=5;for(let i=0;i<5;i++)d+=rnd(4);this.ui.fx('magic',n.fx,n.fy,n.fz+.4);this.touch(n,d,0x13);break;}
      case 'bleed':case 'smite_foe':{const n=foe();if(!n){this.nothing();break;}const raw=this.craw(n);if(raw&&!(raw[8]>>3&3)){this.say(this.t1(299));break;}const c=P.skills.casting|0;this.ui.fx('blood',n.fx,n.fy,n.fz+.4);this.touch(n,s.does==='bleed'?(c>>1)+10:c*3+110,4);break;}
      case 'terror':this.area2('terror');break;
      case 'paralyse':{const n=uw2?foe():near1();if(!n){this.nothing();break;}if(this.resists(n,uw2?0x80:3))break;this.ui.fx('magic',n.fx,n.fy,n.fz+.4);n.npc.attitude=1;n.npc.gtarg=1;n.hunting=0;n.swing=undefined;n.cast=undefined;
        if(uw2){n.npc.goal=15;n.held=(rnd(16)*Math.floor((P.skills.casting|0)/3)+16)/4;}else n.npc.goal=7;break;}
      case 'charm':{const n=uw2?foe():near1();if(!n){this.nothing();break;}if(this.resists(n,3))break;this.ui.fx('magic',n.fx,n.fy,n.fz+.4);
        if(uw2){const w=n.npc.whoami|0,t=w<140?this.t1(350):this.t1(351);if(t[w<140?w:w-140]!=='+')break;n.npc.goal=8;n.npc.gtarg=0;}else{if(!(n.npc.hunger&64)){n.npc.goal=2;n.npc.gtarg=0;}n.npc.hunger|=64;}n.npc.attitude=3;n.held=0;n.hunting=0;break;}
      case 'fear':{const n=uw2?foe():near1();if(!n){if(uw2)this.nothing();break;}if(s.undead&&!undead(n)||this.resists(n,3))break;if(uw2)n.npc.attitude=1;n.npc.goal=6;n.npc.gtarg=1;n.scared=60;this.ui.fx('magic',n.fx,n.fy,n.fz+.4);break;}
      case 'confuse':if(uw2)this.area2('confuse');else{let c=3;for(let i=0;i<3;i++)c+=rnd(4);this.area1(P.x,P.y,P.yaw,null,c,false,(x,y,n)=>this.confused(n));}break;
      case 'smite_undead':{if(!uw2){/* first game (UW.EXE 0x34B8A): the first creature in the block ahead that carries the undead bit takes 255, unless its magic bits save it; no words either way */
          this.area1(P.x,P.y,P.yaw,null,1,false,(x,y,n)=>{const b=(this.G.com[n.id]||{}).scale|0;if(!(b&0x80))return false;if(!(rnd(3)<(b&3))){this.anger(n);this.wound(n,255);}return true;});break;}
        /* the second game (0x9D293): only the undead bit counts; 255, but a lich loses only half of what it has left. A lich's skull (19) falls to bones */
        if(o&&o.aim&&o.aim.o&&o.aim.o.id===19){const k=o.aim.o;k.id=195;this.ui.changed('things');break;}
        const n=foe();if(!n){this.nothing();break;}if(((this.G.com[n.id]||{}).scale|0)&0x80){const lich=(this.craw(n)||[])[9]===0x17;this.touch(n,lich?n.npc.hp>>1:255,3);}break;}
      /* Study Monster (0x9EAD8), in the game's own words */
      case 'study':{const th=o&&o.aim?o.aim.o:this.aimThing,n=foe();if(!n&&!(th&&(th.id===19||th.id===461))){this.nothing();break;}
        const un=n?(this.resists(n,0x80)?2:0):th.id===19?2:0,f=(n&&n.npc.fierce?1:0)|un;const sp=i=>this.t1(i)+' ';let t=sp(309+f);
        if(!n){this.say(t+'the '+this.plain(th).replace(/^(an?|some) /,'')+'.');this.say(sp(313)+((th.quality&63)|3)+'.');this.say(sp(317)+this.t1(326)+', '+this.t1(327)+'.');break;}
        const raw=this.craw(n)||[],hide=n.npc.whoami===100;this.say(t+this.plain(n)+'.');this.say(sp(313)+(hide?30:n.npc.hp)+'.');if(raw[15])this.say(this.t1(316).trim());
        const l=[3,4,8,16,32,64].map((ty,i)=>this.resists(n,ty)&&!(ty===8&&raw[9]===0x17)?this.t1(326+i):'').filter(Boolean);if(l.length)this.say(sp(317)+l.join(', ')+'.');break;}
      case 'detect':{const l=this.npcs().filter(n=>this.dist(n)<12);const k=uw2?63:59;if(!l.length)this.say(this.t1(k+3));else{const n=l.sort((a,b)=>this.dist(a)-this.dist(b))[0],a=(Math.round(Math.atan2(n.fx-P.x,n.fy-P.y)/(Math.PI/4))+8)%8;this.say(this.t1(k+(l.length===1?0:l.length<5?1:2))+' '+this.t1((uw2?40:36)+a)+'.');}break;}
      case 'open':{const d=o&&o.aim?o.aim.o:this.aimThing;if(d&&this.near(d,4)){const l=this.kids(d).find(k=>k.id===271);if(l&&(l.flags&1)){l.flags&=~1;this.say(this.t1(uw2?286:270));}else if(!uw2&&isDoor(d.id)&&d.id<328&&(d.id&7)!==6)this.setDoor(d,true);else this.nothing();}else this.nothing();break;}
      case 'spike_door':{const d=this.aimThing;if(d&&isDoor(d.id)&&d.id<328)d.owner|=2;else this.nothing();break;}
      case 'identify':{if(uw2){const k=o&&o.aim?o.aim.o:this.aimThing;if(!k){this.nothing();break;}if(!k.npc)k.known=true;this.say(this.describe(k));break;}const l=this.all();let n=0;for(const x of l)if(!x.known&&this.enchantOf(x)){x.known=true;n++;this.say(this.describe(x));}if(!n)this.nothing();break;}
      /* Mending (0x9F470): one weapon, piece of armour, wand, door or thing of the 176-191 row is made whole */
      case 'mend':{const k=o&&o.aim?o.aim.o:this.aimThing||(!(o&&o.aim)&&P.wear.weapon);if(k&&!k.npc&&(k.id<64||k.id>=144&&k.id<160||k.id>=176&&k.id<192||k.id>=320&&k.id<336)){this.say(this.t1(303)+' '+this.plain(k).replace(/^(an?|some) /,'')+'.');k.quality=63;this.ui.changed('inv');}else this.say(this.t1(322));break;}
      case 'dispel_rune':{const k=o&&o.aim?o.aim.o:this.aimThing;if(k&&(k.id===414||k.id===415)){this.lift(k);this.ui.changed('things');}else this.say(this.t1(302));break;}
      case 'remove_trap':case 'detect_trap':case 'reveal':{let n=0;if(uw2&&s.does!=='reveal'){/* on the thing pointed at (0x9C510, 0x9C5A7 with a skill of 45, which cannot fail): a trigger of the trapped kind (432-447) in it, and its trap */
          const k=o&&o.aim?o.aim.o:this.aimThing,t=k&&this.kids(k).find(q=>q.id>=432&&q.id<448);if(s.does==='detect_trap'){this.say(this.t1(t?304:305));break;}
          if(t){const tr=this.L.things[t.link],nm=!tr?'trap':(tr.id&63)===15?'trap':tr.id===384&&tr.owner?'poison trap':this.plain(tr).replace(/^(an?|some) /,'');const i=k.kids.indexOf(t);if(i>=0)k.kids.splice(i,1);this.say('The '+nm+' on the '+this.plain(k).replace(/^(an?|some) /,'')+' '+this.t1(360));this.ui.changed('things');}break;}if(s.does==='reveal'){if(uw2)this.area1(P.x,P.y,P.yaw,null,100,'all',(x,y,o)=>{if(!o)n+=this.revealIn(this.L.tiles[y*64+x]);return false;},1,2);else this.area1(P.x,P.y,P.yaw,null,3+rnd(4)+rnd(4)+rnd(4),'all',(x,y,o)=>{const k=o?0:this.revealIn(this.L.tiles[y*64+x]);n+=k;return k>0;});if(!n)this.nothing();this.ui.changed('things');break;}const X=Math.floor(P.x),Y=Math.floor(P.y);for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const t=this.w.tile(X+i,Y+j);if(!t)continue;for(const o of t.list.slice()){if(isDoor(o.id)&&(o.id&7)===7)o.found=true;if(o.id===416&&this.L.things[o.link]&&[384,386,390].includes(this.L.things[o.link].id)){n++;if(s.does==='remove_trap')this.lift(o);}if(s.does==='reveal'&&o.invis&&o.id<384)o.invis=0;}}this.say(n?(s.does==='remove_trap'?'You disarm a trap.':this.t1(uw2?304:98).split('!')[0]+'!'):this.t1(uw2?110:97));this.ui.changed('things');break;}
      /* Altara's ring (the spell number 208; UW2.EXE 0xA02B1, 0xA030A): the nearest of the Guardian's marks (a signet ring nobody can see, flags 2 and
         4) within two squares each way is broken. Quest 128 keeps a mark for each world done (the castle has none), quest 52 the Ice Caverns', and all eight set quest 14 */
      case 'break_line':{const X=Math.floor(P.x),Y=Math.floor(P.y);let hit=null;for(let i=-2;i<=2&&!hit;i++)for(let j=-2;j<=2&&!hit;j++){const t=this.w.tile(X+i,Y+j);hit=t&&t.list.find(q=>q.id===53&&q.doordir&&q.invis)||null;}
        if(!hit){this.say(this.t1(322));break;}const b=1<<(this.no>>3)-1;this.ui.fx('magic',hit.tx+(hit.x+.5)/8,hit.ty+(hit.y+.5)/8,Z(hit.z));this.ui.flash('#a0a0ff');this.lift(hit);this.ui.changed('things');
        if(!((P.quest[128]|0)&b)){P.quest[128]=(P.quest[128]|0)|b;if((P.quest[128]&255)===255)P.quest[14]=1;if(this.no>>3===3)P.quest[52]=1;this.ui.shake&&this.ui.shake(.05);this.ui.sound('rumble');}break;}
      case 'map_area':{const X=Math.floor(P.x),Y=Math.floor(P.y),r=Math.min(20,s.power);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const t=this.w.tile(X+i,Y+j);if(t&&t.type)this.mark(X+i,Y+j);}this.ui.map&&this.ui.map();break;}
      case 'locate':this.say(uw2?this.t1(298):'You are at '+Math.floor(P.x)+', '+Math.floor(P.y));this.ui.map&&this.ui.map();break;
      /* Gate Travel: to the moonstone you let go of. The second game (0x9E28E): cast on a moonstone, it takes you to the other one */
      case 'gate':{const k=o&&o.aim?o.aim.o:this.aimThing,here=uw2&&k&&k.id===294?k:null;if(uw2&&!here){this.say(this.t1(323));break;}
        const lv=(P.stones||[]).filter(v=>v!==undefined),other=lv.find(v=>v!==this.no),find=n=>{const L=this.level(n);if(!L)return null;for(const t of L.tiles)for(const q of t.list||[])if(q.id===294&&q!==here)return q;return null;};
        let n=uw2?(other!==undefined?other:this.no):lv[lv.length-1],q=n===undefined||!lv.length?null:find(n);if(!q){this.say(this.t1(uw2?289:273));break;}
        this.enter(n,q.tx+(q.x+.5)/8,q.ty+(q.y+.5)/8);this.ui.flash('#a060ff');break;}
      case 'ward':this.put(Object.assign(this.make(uw2?414:455),{ward:s.power||12,quality:63}),P.x+Math.sin(P.yaw)*.6,P.y+Math.cos(P.yaw)*.6,P.z);this.say(uw2?'The rune is placed.':this.t1(276));break;
      case 'summon':{const l=[...R.mon.values()].filter(m=>m.level<=P.level+2&&m.level>0&&m.speed);const m=l[rnd(l.length)];if(m)this.spawn(m.num,P.x+Math.sin(P.yaw),P.y+Math.cos(P.yaw),0);break;}
      case 'curse':this.hurt(die(8),'spell');this.say('You feel cursed.');break;
      case 'armageddon':for(const n of this.npcs())this.wound(n,9999);this.ui.flash('#ff4020');break;
      case 'enchant':{const w=P.wear.weapon;if(w&&!w.enchant&&!this.kids(w).length){w.enchant=1;w.isq=1;w.link=512+192+rnd(uw2?4:3);w.known=true;this.say(this.t1(uw2?301:26)+' '+R.obj.get(w.id).name+'.');}else this.nothing();break;}
      default:this.ui.log('spell effect "'+s.does+'" is not known');}
    this.ui.changed('stats');}
  /* a spell's hurt on one creature: nothing if it shrugs that kind off */
  touch(n,d,type){this.anger(n);if(!this.resists(n,type))this.wound(n,d);}
  nothing(){this.say(this.t1(this.G.uw2?287:271));}

  /* ---------- fights ---------- */
  dist(n){return Math.hypot((n.fx??n.tx+.5)-this.P.x,(n.fy??n.ty+.5)-this.P.y);}
  sees(n){const P=this.P,h=Z((this.R.obj.get(n.id)||{height:20}).height)*.8;return this.w.clear(n.fx,n.fy,n.fz+Math.max(.15,h),P.x,P.y,P.z+.55,(x,y)=>this.boxes(x,y));}
  aimed(r,wide){const P=this.P;let best=null,bs=9;for(const n of this.npcs()){if(n.act==='dying')continue;const d=this.dist(n);if(d>r)continue;const a=Math.abs(((Math.atan2(n.fx-P.x,n.fy-P.y)-P.yaw+Math.PI*3)%TAU)-Math.PI);if(a>(wide||.35)+.25/Math.max(.4,d))continue;if(Math.abs(n.fz-P.z)>1.2&&!wide&&r<3)continue;const s=a+d*.12;if(s<bs&&this.sees(n)){bs=s;best=n;}}return best;}
  weapon(){const o=this.P.wear.weapon;return o&&(this.R.weapon.has(o.id)||this.R.missile.has(o.id))?o:null;}
  /* the arm draws back by the weapon's own speed out of 100 every sixteenth of a second (UW.EXE 0x2574B) */
  drawRate(){const o=this.weapon(),w=o&&this.R.weapon.get(o.id)||this.R.weapon.get(15);return Math.max(.05,w.charge_speed*.16);}
  /* how far a blow reaches: it is tried in a box (the weapon's width + 3) eighths ahead of you and (its width + 1) eighths to each side (0x24876) */
  reach(n){const o=this.weapon(),C=this.G.com||{},r=(C[o?o.id:15]||{}).radius,t=n&&(C[n.id]||{}).radius;return r===undefined?this.R.combat.player_reach:(2*r+4+(t||1))/8;}
  /* your blow's strength (UW.EXE 0x25406 and 0x24CB5, UW2.EXE 0x26D02 and 0x26543 the same): with a weapon its damage for the swing and a ninth of your
     strength; bare hands 4, a sixth of your strength and two fifths of your skill. That many pips of dice (sixes, and one die of what is left), times the
     charge (the weapon's least to its most) over 128 */
  blowPips(w,how){const P=this.P;return Math.max(2,(w.skill==='unarmed'?4+Math.floor(P.str/6)+Math.floor(P.skills.unarmed*2/5):w[how]+Math.floor(P.str/9))+this.worn('damage')+this.on('poison_weapon'));}
  blowRoll(pips,w,charge){let d=0;for(let i=0;i<Math.floor(pips/6);i++)d+=die(6);if(pips%6)d+=die(pips%6);return Math.floor(d*(w.charge_min+Math.trunc((w.charge_max-w.charge_min)*Math.round(charge*100)/100))/128);}
  /* the weapon that struck a hard thing, or that you fumbled, loses condition by its make; at nothing it breaks */
  wearWeapon(o,d){const q=((this.G.com&&this.G.com[o.id]||{qclass:3}).qclass|0);if(q===3)return;const h=d>>q;if(h<1)return;o.quality=Math.max(0,o.quality-h);if(!o.quality){const P=this.P;this.say('Your '+this.R.obj.get(o.id).name+' breaks.');for(const k of ['weapon','shield'])if(P.wear[k]===o)P.wear[k]=null;}this.ui.changed('inv');}
  /* hold to draw the arm back, let go to strike; high in the view bashes, middle slashes, low stabs */
  strike(charge,how,ray){const P=this.P,R=this.R,o=this.weapon();
    const mw=o&&R.missile.get(o.id);if(mw){const am=this.all().find(x=>x.id===R.num(mw.ammo));if(!am){this.say('You have no '+(R.objId.get(mw.ammo)||{name:'missiles'}).name+'s left.');return false;}
      /* the arrow's own row gives its hurt, the bow's gives the speed, 15 for every one; how long you held it does not come into it (UW.EXE 0x277FF, UW2.EXE the same) */
      if(!this.loose(am.id-16,{speed:(((this.G.obj||{}).ranged||[])[o.id-16]||{}).speed||15,power:mw.damage,picture:'object',id:am.id,drops:am.id},ray)){this.say(this.t1(this.G.uw2?270:254));return false;}this.consume(am);this.ui.sound('swing');return true;}
    const w=o?R.weapon.get(o.id):R.weapon.get(15);this.ui.sound('swing');let n=this.aimed(2.2,.5);if(n&&this.dist(n)>this.reach(n))n=null;if(!n){const d=this.aimThing;if(d&&isDoor(d.id)&&d.id<326&&this.near(d,1.3)){d.quality-=1+Math.floor(w.bash*charge/3);this.ui.sound('hit',d.tx+.5,d.ty+.5);if(d.quality<=0&&!(this.kids(d).find(k=>k.id===271)||{z:0}).z){this.setDoor(d,true);d.owner&=~2;this.say('The door breaks open.');}}
      else if(this.G.uw2&&d&&!d.npc&&!isDoor(d.id)&&d.tx!==undefined&&!isTrig(d.id)&&!isTrap(d.id)&&this.near(d,1.3)&&((this.G.com&&this.G.com[d.id]||{qclass:3}).qclass|0)!==3){
        const q=this.blowRoll(this.blowPips(w,how),w,charge),h=Math.round(q)>>(this.G.com[d.id].qclass|0);
        if(h>0){this.ui.sound('hit',d.tx+.5,d.ty+.5,Z(d.z));d.quality=Math.max(0,(d.quality|0)-h);if(!d.quality)this.broken(d);}}return false;}
    this.anger(n);const m=R.mon.get(n.id)||{defence:5,armour:[0,0,0]};
    /* your aim: half your attack, your skill with what you hold, a seventh of your dexterity, 7 on Easy, and up to 4 for striking from behind; a skill
       test against its defence (0x24AC9). Very good, and the blow is as likely as not doubled; very bad, on a hard creature, and your weapon suffers */
    const h8=v=>Math.round(((v%TAU)+TAU)%TAU/(Math.PI/4))&7;let back=(h8(P.yaw)-h8(n.face||0)+4)&7;if(back>4)back=8-back;const raw=this.craw(n);
    const r=this.test(Math.floor(P.skills.attack/2)+P.skills[w.skill]+Math.floor(P.dex/7)+(P.easy?7:0)+this.worn('accuracy')+this.on('valor')+back,m.defence);
    if(r<1){this.ui.sound('miss');if(r<0&&o&&raw&&!(raw[10]&1))this.wearWeapon(o,2+rnd(3)+rnd(3));return true;}
    let pips=this.blowPips(w,how);if(r===2&&rnd(2))pips*=2;const ch=(this.G.com&&this.G.com[n.id]||{height:20}).height|0||20,lo=Math.floor(P.z*32+23*({stab:0,slash:1,bash:2}[how]|0)/3),rad=(this.G.com&&this.G.com[o?o.id:15]||{radius:2}).radius|0;
    /* its armour where the blow lands: the first four bytes of its table row, 255 standing for the first; two thirds more on the fierce (0x24DA0) */
    const at=this.bodyPlace(lo,lo+(2*rad+1)*4,Math.round(n.fz*32),ch);let ar=raw?raw[at]===255?raw[0]:raw[at]:(m.armour||[0])[0]|0;if(n.npc.fierce)ar=Math.trunc(ar*5/3);
    const d=this.blowRoll(pips,w,charge)+back-ar;if(d>0){this.wound(n,d);this.ui.sound('hit',n.fx,n.fy,n.fz);}else this.ui.sound('block');
    return true;}
  /* the creature table's raw 48 bytes for a creature (null with hand-made data) */
  craw(n){const G=this.G,c=G.obj&&G.obj.critters&&G.obj.critters[n.id&63];return c&&c.raw&&c.raw.length>=48?c.raw:null;}
  /* A creature struck or angered by you turns hostile and comes for you. Its kin join by hearing, as the original has it (UW2.EXE:
     the blow is recorded at 0x1BA8A: the struck one's race, square and the time; each creature's turn tests it at 0x1B108; UW.EXE
     has the same test at 0x1BA71): for 2 seconds after the blow, every other creature of the same race (table byte 9) whose
     distance from the struck one's square, in whole squares across + whole squares down, is under its own hearing (low half of
     table byte 0x1E) turns hostile, counts as having noticed you, and (unless it is fleeing or already shooting) makes for the
     place. Every creature gets a turn inside those 2 seconds, so ours does it at once. A creature struck from more than a
     square and a half off that cannot answer with a spell (no spell flag, or it stands on a no-magic square) is marked (bit 5 of
     its byte 0x19, 0x1B35F): it then never gives up the chase (see stepNpcs). Before: any friendly creature of the race within
     5 squares */
  anger(n){if(n.act==='dying')return;const P=this.P,m=this.R.mon.get(n.id)||{},raw=this.craw(n),tx=Math.floor(n.fx),ty=Math.floor(n.fy);
    if(n.g0===undefined)n.g0=n.npc.goal;n.npc.attitude=0;n.npc.goal=5;n.held=0;n.hunting=6;
    {const dx=Math.floor(P.x)-tx,dy=Math.floor(P.y)-ty,t=this.w&&this.w.tile(n.fx,n.fy);if(dx*dx+dy*dy>2&&(!(raw&&raw[0x2d]&1)||(t&&t.nomagic)))n.far=true;}
    for(const k of this.npcs()){if(k===n||k.act==='dying')continue;const km=this.R.mon.get(k.id)||{},kr=this.craw(k);if(km.race!==m.race||m.race===undefined)continue;
      const near=kr?Math.abs(Math.floor(k.fx)-tx)+Math.abs(Math.floor(k.fy)-ty)<(kr[0x1e]&15):Math.hypot(k.fx-n.fx,k.fy-n.fy)<5;
      if(near){if(k.g0===undefined)k.g0=k.npc.goal;k.npc.attitude=0;if(k.npc.goal!==9&&k.npc.goal!==6)k.npc.goal=5;k.hunting=6;k.lx=n.fx;k.ly=n.fy;}}}
  wound(n,d){if(n.act==='dying')return;const m=this.R.mon.get(n.id)||{};n.npc.hp-=d;n.hurt=.25;this.ui.fx('blood',n.fx,n.fy,n.fz+.4,d);if(n.npc.hp<=0){if(this.fallen(n,false))this.kill(n,m);else n.npc.hp=Math.max(1,n.npc.hp);}else if(n.npc.hp<n.npc.max*.2&&m.intelligence>6&&rnd(4)===0)n.scared=8;}
  kill(n,m){n.act='dying';n.t=0;this.gain(this.worth(n,m));this.ui.sound('die',n.fx,n.fy,n.fz);const G=this.G,nm=n.npc.whoami?G.text.get(7,n.npc.whoami+16):'';
    if(!G.uw2){const q=this.P.quest;if(n.id===102&&this.no===1)q[4]=1;if(nm==='Tyball'){q[37]=1;this.tyball();}}}
  /* Tyball's last words, then Arial's: she takes her amulet of travel home, so she leaves the Abyss */
  tyball(){const F=this.R.films||{},G=this.G;this.ui.ending('tyball');this.ui.film([F.tyball_dies,F.arial_thanks]).then(()=>{
    for(const n of this.npcs())if(n.npc.whoami&&G.text.get(7,n.npc.whoami+16)==='Arial'){this.lift(n);}this.ui.changed('things');});}
  bury(n){const m=this.R.mon.get(n.id)||{};this.fallen(n,true);this.lift(n);for(const k of this.kids(n))if(!isTrig(k.id)&&!isTrap(k.id)&&this.R.obj.get(k.id))this.put(k,n.fx+(Math.random()-.5)*.4,n.fy+(Math.random()-.5)*.4,n.fz);
    else if(isTrig(k.id))this.trigger(k,n);
    const c=m.remains&&this.R.num(m.remains);if(c)this.put(this.make(c),n.fx,n.fy,n.fz);}
  /* Experience, as the programs keep it (UW.EXE 0x341D8, UW2.EXE 0x35035): in tenths of what the character page shows. Deep down the
     levels count full; where you are stronger than the place (your level over twice the level's number + 2; in the second game the
     world's) only half, + 1. The second game halves everything first. A skill point comes every skill_point_every of it and with each
     level; the levels come at level_at (each 500). No more is given past 96000 */
  gain(x){const P=this.P,uw2=this.G.uw2,R=this.R;x=Math.trunc(x);if(P.xp===undefined){P.xp=Math.round((P.exp||0)*10);P.xpPoints=Math.floor(P.xp/(R.skill_point_every||3000));}
    if(uw2&&x>0)x=(x+rnd(2))>>1;if(x<0){P.xp=Math.max(0,P.xp+x);P.exp=Math.floor(P.xp/10);this.ui.changed('stats');return;}if(!x||P.xp>96000)return;
    if((uw2?this.no>>3:this.no+1)*2+2<P.level)x=(x>>1)+1;const pt=Math.floor((P.xp+x)/(R.skill_point_every||3000));if(pt>(P.xpPoints|0)){P.points=(P.points|0)+pt-(P.xpPoints|0);P.xpPoints=pt;}
    P.xp+=x;P.exp=Math.floor(P.xp/10);const T=R.level_at||[],n=Math.floor(P.xp/500);let up=0;while(P.level+up<16&&T[P.level+up]<=n)up++;
    if(up){P.level+=up;P.points=(P.points|0)+up;const h=P.maxhp;this.derive();P.hp+=P.maxhp-h;this.say(this.t1(uw2?161:147)+String(P.level).padStart(2)+'.');this.ui.sound('level');}this.ui.changed('stats');}
  /* what a creature's fall is worth (UW.EXE 0x25B35, UW2.EXE 0x276B7): four times its number in the table, + 2 and two rolls under it,
     and half again to three times that for a fierce one */
  worth(n,m){const e=(m.experience|0)||1;let x=4*e+2+rnd(e)+rnd(e);if(n.npc.fierce)x=Math.floor(x*(24+rnd(24))/16);return x;}
  /* INSAHN (UW.EXE 0x816FD to 0x853AB): where the Cup of Wonder is, at 24, 45 on the third level: a direction when it is more than 4
     squares off, and how far above or below */
  cupIs(){const P=this.P,dx=24-Math.floor(P.x),dy=45-Math.floor(P.y),lv=this.no+1;let t=this.t1(35),far=Math.abs(dx)+Math.abs(dy)>4;if(far)t+=this.t1(36+((Math.round(Math.atan2(dx,dy)/(Math.PI/4))+8)&7));
    if(lv!==3)t+=(far?' and ':'')+this.t1(51+lv-3);else if(!far)t+='very near';return t+'.';}
  chant(text){const P=this.P,uw2=this.G.uw2,m=(this.R.mantras||[]).find(x=>x.id===String(text).trim().toLowerCase());
    if(!m){const q=String(text).trim().toUpperCase();if(!uw2&&q==='INSAHN')this.say(this.cupIs());else if(!uw2&&q==='FANLO'){if(!this.all().some(o=>o.id===225)&&!P.quest.truth){P.quest.truth=1;this.give(this.make(225));this.say(this.t1(136));}}else this.say(this.t1(uw2?29:25));return;}
    /* read from UW.EXE 0x816FD: one skill's mantra tries it twice and takes the point only if it rose; a mantra of several always does */
    const o=uw2?4:0,nm=s=>this.R.skills.find(x=>x.id===s).name;if((P.points|0)<=0){this.say(this.t1(24+o));return;}
    if(m.skills.length===1){const a=this.advance(m.skills[0]),b=this.advance(m.skills[0]);if(a||b){this.say(this.t1(26+o));P.points--;this.say(this.t1(28+o)+nm(m.skills[0])+'.');}else this.say(this.t1(27+o));}
    else{const l=this.advanceSome(m.skills).map(nm);P.points--;if(l.length)this.say(this.t1(29+o)+l.map((x,i)=>(i?i===3||i===l.length-1?' and ':', ':'')+x).join('')+'.');else this.say(this.t1(30+o));}
    this.derive();this.ui.changed('stats');}
  hurt(d,why,asis){const P=this.P;if(P.dead||d<=0)return;/* (Easy halves blows and missiles only, where they are worked out: UW.EXE 0x24E3F) */P.hp-=d;this.ui.flash('#c02020');this.ui.sound('hurt');this.ui.changed('stats');if(P.hp<=0){P.hp=0;P.dead=true;this.died();}}
  /* death: in the first game a planted silver tree brings you back beside it; in the second, dying away from Britannia
     wakes you by the great blackrock gem. Otherwise the death film, then the end. The rules file can turn either off. */
  died(){const P=this.P,F=this.R.films||{},S=this.R.story||{},uw2=this.G.uw2;
    if(!uw2&&P.sapling&&S.silver_tree!==false){const t=P.sapling;this.ui.film([F.sapling]).then(()=>{this.gain(-Math.floor((P.xp??P.exp*10)/8));this.revive(t.no,t.x,t.y);if(S.silver_tree==='once'){const L=this.level(t.no),tl=L&&L.tiles[Math.floor(t.y)*64+Math.floor(t.x)];if(tl){const k=tl.list.findIndex(o=>o.id===458);if(k>=0)tl.list.splice(k,1);}P.sapling=null;}});return;}
    if(uw2&&this.no>=8&&S.gem_returns!==false){const g=this.gemRoom();if(g){this.ui.film([F.death]).then(()=>{this.gain(-Math.floor((P.xp??P.exp*10)/9));this.revive(g.no,g.x,g.y);this.say(this.t1(361));});return;}}
    this.ui.film([F.death],true).then(()=>this.ui.ending('death'));}   /* true: in the original's window */
  revive(no,x,y){const P=this.P;P.inDream=null;P.dream=0;P.dead=false;P.hp=P.maxhp;P.mana=Math.max(P.mana,0);P.poison=0;this.enter(no,x,y);this.ui.changed('stats');}
  gemRoom(){for(let n=0;n<8;n++){const L=this.level(n);if(!L)continue;for(let i=0;i<4096;i++)for(const o of L.tiles[i].list)if(o.id===360){const x=i%64+.5,y=(i>>6)+.5;
      for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]]){const tt=L.world.tile(x+dx,y+dy);if(tt&&tt.type===1)return {no:n,x:x+dx,y:y+dy};}return {no:n,x,y};}}return null;}
  /* A creature's blow on the player, as the first game's own code works it (UW.EXE, read under the debugger: 230C:15DE sets the
     blow up, 230C:06B9 and 32E4:000C roll to hit, 230C:08A5 rolls the damage, 1796:3622 takes it off):
     aim = the blow's to-hit + the creature's to-hit / 2; strength = the blow's damage + the creature's strength / 5; a creature
     with bit 10 of its word at 0x0D set adds 7-12 to the aim and 4-15 to the strength. A blow from behind adds 0-4 (eighths of a turn
     between the two facings, 0 face to face, 4 from straight behind) to the aim and to the damage. The roll: aim - your defence
     skill + 0..30; over 28 a telling blow (its strength doubled half the time), over 15 a hit, else a miss. The damage: strength
     (at least 2) / 6 six-sided dice and one die of the rest (each die 1 up), times the creature's own blow strength (a table of 16
     100 here, see below) / 128, plus the blow-from-behind bonus, less the armour. The second
     game has its own, read from UW2.EXE (fightTick2, notice2 and the second-game lines in strikePlayer below). */
  pickAttack(m){let r=rnd(100),a=m.attacks&&m.attacks[0];for(const k of m.attacks||[]){if(r<k.chance){a=k;break;}r-=k.chance;}return a;}
  /* the first game's swing, read from UW.EXE (1796:0AFF and 1796:2990): a creature in reach takes a fighting step every tick; on
     each it starts a swing one time in four (choosing its attack by the creature's three chances), and otherwise winds up, its
     blow strength (the top four bits of its word at 0x0F) going up by one, to 15 at most. A swing lands on the fifth tick after
     it starts, with the strength from the table below, and the strength goes back to 0. So the wait between blows is not fixed:
     on average 9 ticks, and the longer a creature waits the harder it hits. The tick is 0.25 s, read from UW.EXE in the
     nineteenth pass (the same sixteenth-second turn clock as the second game: 0x1C518, 0x1B8C8, the 4 at 0x19A87); the earlier
     0.155 s was fitted to timings that counted the saves' own time */
  fightTick(n,m){if(this.G.uw2)return this.fightTick2(n,m);if(n.swing!==undefined){if(n.swing<4){n.swing++;return;}const a=n.swingA,q=BLOW[n.wind||0];n.swing=undefined;n.wind=0;
      this.blow(n,m,a,q);return;}   /* where it lands: as the second game (UW.EXE 0x24876, 0x2521C) */
    if(rnd(4)===0){const a=this.pickAttack(m);if(!a)return;n.swing=0;n.swingA=a;n.act='attack'+((m.attacks.indexOf(a)%3)+1);n.t=0;}
    else n.wind=Math.min(15,(n.wind||0)+1);}
  /* the second game's swing, read from UW2.EXE (the fighting step at file offset 0x190F7, the swing in the creature's turn at
     0x1ACC5-0x1AE00, the turn clock at 0x1BCAC and 0x1AF45). A creature's turn comes every 4 sixteenths of a second while it fights
     (creature_tick 0.25). In reach, each turn is a fighting step: one time in four it starts a swing, choosing among its three
     attacks by their chances; otherwise it winds up (blow strength + 1, to 15 at most). In a swing the counter goes up by one a
     turn: the blow lands on the turn the counter stands at 3 (the fourth turn after the start), and the swing ends on the turn the
     counter stands at the attack picture's last frame (its frame count from CR.AN, 6 for most: the seventh turn), when the wind-up
     goes back to 0. The next turn is a fighting step again. A swing whose picture has fewer than 4 frames never lands. */
  swingPick(n,m){const G=this.G,c=G.obj&&G.obj.critters&&G.obj.critters[n.id&63],L=m.attacks||[];let k=0,a=null;
    if(c&&c.attacks&&c.attacks.length===3){let r=rnd(100);while(k<2&&c.attacks[k].chance<=r){r-=c.attacks[k].chance;k++;}
      let j=0;for(let i=0;i<k;i++)if(c.attacks[i].chance)j++;a=L[Math.min(j,L.length-1)];}
    else{a=this.pickAttack(m);k=Math.max(0,L.indexOf(a))%3;}
    let f=6;try{const cr=G.crit&&G.crit.get(n.id&63);if(cr&&cr.anim){const l=cr.anim('attack'+(k+1),4);if(l&&l.length)f=l.length;}}catch(e){}
    return {a,k,f};}
  /* where a blow lands, both games (UW2.EXE: the probe set up at 0x26041, the things touching it gathered at 0x2AD4E, the pick at
     0x25C3C; UW.EXE 0x24876): a point 5 eighths of a square ahead of the creature, 3 eighths wide, at a third of the creature's
     height picked by a roll. Of everything that touches it (you, other creatures, doors, solid things; never a trap or trigger,
     never the creature itself) the blow goes to the one NEAREST THE ATTACKER. If that is you, you are struck; if it is another
     creature of the attacker's own side the blow is thrown away (0x26AA1), which is why a crowd does not all hit at once; if it
     is a door or a solid thing, that takes the blow (strikeThing). Returns what was picked, or null. Ours takes your own and a
     creature's half-width as 2 eighths (the reach of 10 eighths), and a thing's place from its solid box */
  lands2(n){const P=this.P,f=n.face!==undefined?n.face:Math.atan2(P.x-n.fx,P.y-n.fy),sx=n.fx+Math.sin(f)*.625,sy=n.fy+Math.cos(f)*.625;let best=null,bd=1e9;
    const take=(o,x,y,r)=>{if(Math.hypot(x-sx,y-sy)>.376+r)return;const d=Math.hypot(x-n.fx,y-n.fy);if(d<bd){bd=d;best=o;}};
    if(Math.abs(n.fz-P.z)<1)take(P,P.x,P.y,.25);
    for(const k of this.npcs())if(k!==n&&k.act!=='dying'&&Math.abs(k.fz-n.fz)<1)take(k,k.fx,k.fy,.25);
    for(const b of this.boxes(sx,sy)){if(b.bridge||!b.o||b.o.npc||b.z0>=n.fz+.6||b.z1<=n.fz||(isDoor(b.o.id)&&b.z1>=TOP))continue;
      const nx=clamp(sx,b.x0,b.x1),ny=clamp(sy,b.y0,b.y1);if(Math.hypot(nx-sx,ny-sy)>.376)continue;
      const d=Math.hypot(clamp(n.fx,b.x0,b.x1)-n.fx,clamp(n.fy,b.y0,b.y1)-n.fy);if(d<bd){bd=d;best=b.o;}}
    return best;}
  blow(n,m,a,q){const t=this.lands2(n);if(t===this.P)this.strikePlayer(n,m,a,q);else if(t&&!t.npc)this.strikeThing(n,m,t,a,q);}
  /* a creature's blow on a door or a thing, by the original's rule for damage to things (UW2.EXE 0x27CF4): the thing's class of
     toughness (COMOBJ.DAT byte 6, bits 2-3) halves the damage that many times, and 3 means it cannot be harmed; what is left
     comes off its quality, and at 0 it breaks (a door bursts open). The damage itself is the blow's dice without the to-hit
     roll (ours: the original's sum for a thing was not followed). A closed door with bit 0 of its owner field set keeps a store in
     the rest of that field (owner >> 1): a blow comes off the store first, and the door's quality is touched only once the store
     is spent (0x27DAF-0x27E01). A thing that breaks spills what it holds (0x27E89 calls 0x36635 with event 4: each thing inside
     whose flags are 0 and whose number is not 8 in its 64 is moved out, 0xA14FC, and off the list, 0xA2F45); ours lays them on
     its square. Where the original puts them was not read */
  /* the second game: a thing whose condition is gone turns into what is left of it (UW2.EXE 0x27810, 0x27B84): a broken weapon, rubble, or a
     pile of debris, in condition 40, and what it held falls out. Breaking the stoppered bottle (278) lets the air daemon out: it kills you,
     unless you carry the glaze (story clock 3 at 5) and stand at its stone in the Ethereal Void, where it goes into you instead */
  broken(o){const P=this.P;if(o.id===278){const c=P.xclock[3]|0,x=Math.floor(P.x),y=Math.floor(P.y);
      if(c<5){this.say(this.t1(369));this.remove(o);this.lift(o);this.hurt(255,'blast',true);return;}
      this.ui.shake&&this.ui.shake(.03);this.ui.sound('rumble');
      if(this.no===68&&x>=21&&x<=22&&y>=52&&y<=53){P.xclock[3]=6;this.say(this.t1(336));if((P.xclock[1]|0)===13)P.xclock[1]=14;P.quest[105]=1;this.remove(o);this.lift(o);this.ui.changed('things');return;}}
    for(const k of this.kids(o).slice()){if((k.flags|0)||(k.id&63)===8||isTrap(k.id)||isTrig(k.id)||o.tx===undefined)continue;const i=o.kids.indexOf(k);if(i>=0)o.kids.splice(i,1);this.put(k,o.tx+(o.x+.5)/8,o.ty+(o.y+.5)/8,Z(o.z));}
    const w=o.id<16?{sword:200,axe:201,mace:202}[(this.R.weapon.get(o.id)||{}).skill]||200:0;o.id=o.id===3?199:w||(o.id>>4===21?220:214);o.quality=40;o.shown=undefined;
    if(o.tx!==undefined){const x=o.tx+(o.x+.5)/8,y=o.ty+(o.y+.5)/8,z=Z(o.z);this.lift(o);this.put(o,x,y,z);}this.ui.changed('things');}
  strikeThing(n,m,o,a,q){const c=(this.G.com&&this.G.com[o.id])||{},qc=c.qclass|0;if(qc===3||!a)return;
    const st=Math.max(2,(a.damage||0)+Math.floor((m.strength||0)/5));let roll=0;for(let i=0;i<Math.floor(st/6);i++)roll+=die(6);if(st%6)roll+=die(st%6);
    const d=Math.floor(roll*(q===undefined?100:q)/128)>>qc;if(d<=0)return;if(o.tx!==undefined)this.ui.sound('hit',o.tx+.5,o.ty+.5,Z(o.z));else this.ui.sound('hit');
    if(o.id>=320&&o.id<328&&(o.owner&1)&&(o.owner>>1)>0){o.owner=(Math.max(0,(o.owner>>1)-d)<<1)|1;return;}
    o.quality=Math.max(0,(o.quality|0)-d);
    if(this.G.uw2&&!o.quality&&!isDoor(o.id)){this.broken(o);return;}
    if(!o.quality&&!isDoor(o.id)&&o.tx!==undefined){for(const k of this.kids(o).slice()){if((k.flags|0)||(k.id&63)===8||isTrap(k.id)||isTrig(k.id))continue;const i=o.kids.indexOf(k);if(i>=0)o.kids.splice(i,1);this.put(k,o.tx+(o.x+.5)/8,o.ty+(o.y+.5)/8,Z(o.z));}this.ui.changed('things');}
    if(!o.quality&&isDoor(o.id)&&o.id<326&&!(this.kids(o).find(k=>k.id===271)||{z:0}).z){this.setDoor(o,true);o.owner&=~2;this.say('The door breaks open.');}}
  fightTick2(n,m){if(n.swing!==undefined){
      if(n.swing===3)this.blow(n,m,n.swingA,BLOW[n.wind||0]);
      if(n.swing>=n.swingF-1){n.swing=undefined;n.wind=0;n.act='ready';n.t=0;}else n.swing++;return;}
    if(rnd(4)===0){const s=this.swingPick(n,m);if(!s.a)return;n.swing=0;n.swingA=s.a;n.swingF=s.f;n.act='attack'+(s.k+1);n.t=0;}
    else n.wind=Math.min(15,(n.wind||0)+1);}
  /* the second game's senses, read from UW2.EXE (the test at 0x19FFD, called from the standing and wandering goals at 0x18D29; the
     player's side at 0x33147 and 0x96F00). A hostile creature that is not yet after you tests on a turn only when a roll of 0-15 is
     under its awareness (the high half of byte 0x1F of its table entry). Distances are in whole squares, squared. Heard: your
     noise x its hearing (low half of byte 0x1E) / 16, squared; a quarter of that over the distance and it has you at once. Seen:
     your visibility x its sight (high half of 0x1E) / 16, squared, at least the distance, with you within one eighth of a turn of
     where it faces and nothing in the way. Your visibility is 15 - sneak / 5 (0 when invisible); your noise is 0 standing still,
     else speed x 10 / top speed + 13 - sneak / 3 - 5, from 0 to 15 (the original lets it die away a step every 8 frames: not
     kept). A flesh slug (hearing 3, sight 2) so sees you only from the next square, straight or one eighth off: of the two in
     the castle sewer only the one beside you attacks, as on DOSBox. Returns 1 noticed, 2 heard something (half the time it
     comes to look), 0 nothing. */
  senses(){const P=this.P,sn=P.skills.sneak|0,inv=this.on('stealth')?1:0;
    return {vis:inv?0:Math.max(0,15-Math.floor(sn/5)),noise:inv?0:(this.noise|0)};}
  /* your noise, kept from frame to frame as the original keeps it (UW2.EXE 0x33147, called once a frame from 0x32D14; the
     first game's is at 0x7DEA4): the noise you are making now is 0 standing still, else speed x 10 / top speed + 13 - sneak / 3
     - 5; when the frame is a "time passes" step (0x32B30: a quarter second gone in one go with no walking; the caller's flag) it
     is 13 - sneak / 3 + 4 whatever your speed; kept to 0-15. If that is at or over the noise you carry, you carry it at once; if
     it is under, the noise you carry dies away one step every eighth frame. Ours counts a frame as a sixteenth of a second
     (the original's frames are as long as the machine makes them), so a step each half second: stopping dead from a run you
     are still heard for some seconds. this.loud (seconds) stands for the time-passes flag. What sets it in the original: only
     the one-step keys (Shift with a walking key: a fixed step or turn made in one go, 0x1BFE5, with a quarter second added to
     the clock). Seen under the debugger with a stop at 0x32B30 (2FBE:0350): walking, turning, running, a jump, a swing, F8 to
     cast, Use, the options and the panels never reach it; Shift + W does. The first game has the same routine at UW.EXE
     0x30EF4 (its step test 0x1C7E6). Ours has no one-step keys (Shift is ours' careful walk), so nothing sets this.loud */
  noiseStep(dt){const P=this.P,M=this.R.movement,sn=(P.skills&&P.skills.sneak)|0,sp=Math.hypot(P.vx||0,P.vy||0),base=13-Math.floor(sn/3);
    const now=clamp(this.loud>0?base+4:sp<.02?0:Math.floor(sp*10/(M.run||3))+base-5,0,15);if(this.loud>0)this.loud-=dt;
    this.noiseT=(this.noiseT||0)+dt;const eighth=this.noiseT>=.5;if(eighth)this.noiseT-=.5;
    if((this.noise|0)>now){if(eighth)this.noise--;}else this.noise=now;}
  /* Creatures that shoot or cast, both games, read from the programs (UW2.EXE: the attack goal 0x18ED2 and the shoot goal 0x197D9
     call the three starters 0x1954A, 0x195D3 and 0x1970E; UW.EXE: 0x19541 and 0x19F76 call 0x19CA2, 0x19D4F and 0x19EAB).
     On each of its turns (0.25 s) that a creature after you is NOT in reach for a blow:
     - if its spell chance (table byte 0x2D, top seven bits) is over 0: a roll of 0-255 under that chance, with a spell in its
       third place (byte 0x2C not 0xFF) and not standing on a no-magic square, starts that spell at once with no line needed
       (the healers' Heal, the wisp's and Tyball's own); that turn it still walks on. Otherwise, if its ranged flag (byte 0x2D
       bit 0) is set: not on a no-magic square, under 8 squares from you (whole squares, squared, under 64), with a clear line
       from its top to yours and turned to within an eighth of you, it stands still, and a roll of 0-127 under the chance starts
       a spell: its first (byte 0x2A) 11 times in 16, its second (0x2B) 5 in 16.
     - else if it is a thrower (byte 0x20 bits 5-7 = 1): under 4 squares, with a clear line and turned to you, it stands still,
       and a roll of 0-191 at or under its dexterity (byte 6) starts a throw of missile (byte 0x20 bits 1-4) + 16.
     - when none of these held it (no line, too far) it walks toward you as any creature does.
     A spell or throw is a picture state of its own (second game 6; first game 0x0D spell, 5 throw) with the swing's counter: it
     leaves on the turn the counter stands at 3 (second game, 0x1AE18) or 4 (first game, 0x1B75D, 0x1B813), the same turn a
     blow lands; the first game's ends there, the second's on the picture's last frame. A missile flies at the ranged table's
     speed (OBJECTS.DAT 0x82, byte 1 of 3) and a spell at 30, aimed up or down at you, a missile lobbed a little for the distance
     (0x1A5D3). The spell numbers are places in the rune-spell list (under 0x40) or, in the second game, 0x40 + n for the
     creatures' own (0x48 Acid Spit, 0x49 the yeti's snowballs, 0x42 Mind Blast, 0x44 Hallucination).
     Ours: the creature is always turned to you while it is after you, so the turning (an eighth a turn, 0x1A435) is not kept.
     How a missile or spell leaves, flies and hurts, and what each spell does for a creature (Summon Monster, Mind Blast,
     Hallucination; and which do nothing: Tremor, the wisp's teleport, the first game's heals): see release. The first game's rule
     that race 0x13 (the mages) cannot cast on level 7 while the orb stands (0x19CE8, 0x19D6B) is kept: see orbMana.
     How near it comes (UW.EXE 0x19B0D from 0x19793, the walk's last word): a creature with the ranged flag walks toward you
     only while you are over 4 squares off (by whole squares or by eighths), then stands whether it has a line or not; one
     without the flag, and a mage held by the orb (0x1957E), comes on to fight. n.keep is that distance.
     Before: ours' own list of casters, one shot every 2.8 s */
  rangedTurn(n,m){const raw=this.craw(n);if(!raw)return false;const P=this.P,ch=raw[0x2d]>>1,t=this.w.tile(n.fx,n.fy),nomagic=!!(t&&t.nomagic);
    const dx=Math.floor(P.x)-Math.floor(n.fx),dy=Math.floor(P.y)-Math.floor(n.fy),d2=dx*dx+dy*dy;
    const held=!this.G.uw2&&this.no===6&&!P.orb&&raw[9]===0x13;n.keep=(raw[0x2d]&1)&&!held?4:1;
    /* turned to you: its heading in eighths (n.h8, stepped in stepNpcs) within one eighth of the way to you */
    const facing=()=>{if(n.h8===undefined)return true;const w=Math.round(((Math.atan2(P.x-n.fx,P.y-n.fy)%TAU)+TAU)%TAU/(Math.PI/4))&7,r=(w-n.h8+8)&7;return r===0||r===1||r===7;};
    const start=slot=>{let f=6;try{const cr=this.G.crit&&this.G.crit.get(n.id&63);if(cr&&cr.anim){const l=cr.anim(slot?'cast':'shoot',4);if(l&&l.length)f=l.length;}}catch(e){}
      n.cast={slot,c:0,f};n.act=slot?'cast':'shoot';n.t=0;};
    if(ch>0){if(raw[0x2c]!==0xff&&rnd(256)<ch&&!nomagic&&!held){start(3);return false;}
      if(!(raw[0x2d]&1)||nomagic||held||d2>=64||!this.sees(n))return false;
      if(!facing())return true;if(ch>rnd(128))start(rnd(16)<11?1:2);return true;}
    if(raw[0x20]>>5===1){if(d2>=16||!this.sees(n))return false;if(!facing())return true;if(rnd(192)<=raw[6])start(0);return true;}
    return false;}
  castTick(n,m){const c=n.cast,uw2=this.G.uw2;if(c.c===(uw2?3:4)){this.release(n,m,c.slot);if(!uw2){n.cast=undefined;n.act='idle';n.t=0;return;}}
    if(uw2&&c.c>=c.f-1){n.cast=undefined;n.wind=0;n.act='ready';n.t=0;}else c.c++;}
  /* A creature's missile or missile spell leaving, both games, read from the programs and measured (UW.EXE: a spell of the
     missile class goes 0x34418 to 0x3488E, which turns its number 1-4 into missile 7, 5, 4, 6 (magic arrow, lightning, fireball,
     acid; the bytes at DS:09AB) and calls the launch 0x27A11, as a throw does (0x279C2); the missile is made at 0x27EF1.
     UW2.EXE: 0x9D01C with six numbers, 7, 5, 4, 6, 11, 12 (DS:1B0D), the launch 0x29B6A, the place check 0x29F5C).
     - It heads the way the creature faces. Its climb is the aim routine's (0x1AF71; UW2.EXE 0x1A5D3): your height less the
       creature's (in the 128ths of the level's height) x 4 / the eighths between you, kept to -15..15, and for a throw + eighths
       x 3 / the missile's speed (the lob); each step of it is a slope of 1 in 16.
     - It starts 7 eighths ahead of the creature (the two radii, 2 + 1, + 4) at the creature's height + 5/6 of its tallness +
       2 x the climb. If that spot is in a wall or touches you or another creature, NOTHING is launched (0x282B1). So a caster
       you stand 10 eighths from is harmless: it is out of reach for a blow and its missile's first place touches you. Seen on
       DOSBox under the debugger: the level 7 gazer at 10 eighths ran its casting picture again and again, every launch stopped
       at 0x28407 (the "blocked" way out), no vitality lost in 30 s; from 3 squares its lightning flew and took 8 and more.
     - Its speed is the ranged table's byte 1 for that missile (OBJECTS.DAT 0x82, rows of 3: sling stone 15, bolt 26, arrow 22,
       fireball 24, lightning 20, acid 13, magic arrow 15) x 47 / 256 squares a second when it climbs, falls or is thrown, x 41
       / 256 when it flies level (0x2B5DC: speed x 47 or x 41 in 256ths of a square a second; UW2.EXE 0x2CCDD the same). Measured:
       the gazer's lightning (speed 20, climb -3) moved 58 256ths of a square each sixteenth of a second: 3.6 squares a second.
     - Striking you (0x2B2BD, 0x258CF, 0x24CB5) there is no roll to hit: the hurt is the table's byte 0 (stone 5, bolt 10,
       arrow 8, fireball 28, lightning 16, acid 8, magic arrow 8) thrown as a blow's damage is (that many sixths as dice of six +
       a die of the rest), less your armour where it lands; halved on Easy in both games (the first game's Easy is the player
       block + 0xB4, 0x24E3F). See missileHurt.
     Ours: the creature faces you exactly (the original's can be up to an eighth of a turn off and so miss); a thrown thing falls
     by 0.1 x its speed squares a second each second, fitted so that the lob lands (the original's fall was not read); where it
     lands on you is a roll, as for a blow. Before: every spell flew at 7 squares a second and a throw at speed x 9 / 22, started
     0.3 of a square ahead whatever stood there, and hurt by ours' own roll */
  release(n,m,slot){const P=this.P,raw=this.craw(n),d=this.dist(n),a=n.h8!==undefined?n.h8*Math.PI/4:Math.atan2(P.x-n.fx,P.y-n.fy),O=this.R.obj.get(n.id)||{height:20},d8=Math.hypot(P.x-n.fx,P.y-n.fy)*8;
    const launch=(row,extra)=>{const r=(this.G.obj.ranged||[])[row]||{},sp=r.speed||15;
      let climb=d8<1?(P.z>n.fz?15:-15):clamp(Math.trunc((P.z-n.fz)*32*4/d8),-15,15);if(!slot)climb+=Math.floor(d8*3/sp);
      const x=n.fx+Math.sin(a)*.875,y=n.fy+Math.cos(a)*.875,z=n.fz+(Math.floor((O.height||20)*5/6)+2*climb)/32;
      const touch=(ox,oy,oz,oh)=>Math.hypot(ox-x,oy-y)<=.376&&z>=oz&&z<=oz+oh;
      if(!this.w.open(x,y)||this.w.floorH(x,y)>z||z>TOP||touch(P.x,P.y,P.z,.72)||this.npcs().some(c=>c!==n&&c.act!=='dying'&&touch(c.fx,c.fy,c.fz,Z((this.R.obj.get(c.id)||{height:20}).height))))return false;
const falls=!slot||!(((this.G.com||{})[16+row]||{flags:8}).flags&8),q={x,y,z,yaw:a,pitch:0,from:n,speed:sp*(climb||falls?47:41)/256,power:r.damage||5,real:true};if(falls)q.grav=4;this.shoot(Object.assign(q,extra));q.vz=climb/4;return true;};
    if(!slot){const i=(raw[0x20]>>1)&15,sp=((this.G.obj.ranged||[])[i]||{}).speed||15;this.ui.sound('swing',n.fx,n.fy,n.fz);
      launch(i,{picture:'object',id:16+i,drops:16+i,grav:4/* the program's fall, 4 squares a second each second (UW.EXE 0x2C9A0); before a fitted 0.1 x its speed */});return;}
    /* What a creature's spell does, by its class, read from the programs (UW.EXE 0x34418, UW2.EXE 0x9CB19; the caster is passed,
       and no target).
       First game: the missiles (class 5) fly; the area spells (class 6: Sheet Lightning, Flame Wind) go to 0x3515A; Summon Monster
       (class 8, 0x351E5) makes a creature; the healing spells (class 4) are given no target and so do NOTHING (0x344EA wants a
       target; the second game heals the caster instead, 0x9CC27); the enchantments (classes 0-3) and the odd spells (class 11:
       Tremor, the wisp's Local Teleport) are for the player only and do NOTHING for a creature (0x359E5 leaves at once unless
       the caster is you). So ours' trolls and mages no longer heal themselves in the first game, and Tremor and the teleport
       stay as they were: nothing.
       Summon Monster for a creature: the newcomer is creature 64 + v + (a roll under v), v = the level's number x 4 (at least
       2), rolled again while that kind has no vitality in the table, has bit 1 or bit 6 of table byte 0x0A, or is 123 or 124;
       it appears 12 eighths from the caster, up to 13 256ths of a turn either side of the way it faces, if there is room;
       hostile, already aware of you and making for your square.
       Second game's own (class 13, 0x9E44F): 2 Mind Blast: strength = the caster's intelligence less yours + a roll of 0-5 less
       a roll of 0-5, at least 2; you lose half of it in vitality and a quarter in mana. 3 and 4 Hallucination: unless you
       are already seeing things, a skill test of your intelligence against 20; failing it, "Your vision distorts and you feel
       light headed." (string 243) and the potion's state. 8 Acid Spit is the acid missile (row 6); 9 the yeti's is missile row
       12 (hurt 10, speed 15). The skill test is the program's (0x34FF9, read in the twenty-third pass) */
    const v=raw[0x29+slot],uw2=this.G.uw2,num=v<0x40?256+v:((v>>6)+12)*16+(v&63);let e=this.bySpell(num),s=e&&e.spell;
    if(!uw2&&v===0x26){this.ui.sound('cast',n.fx,n.fy,n.fz);const lv=Math.max(2,(this.no+1)*4),C=this.G.obj.critters||[];let id=0;
      for(let k=0;k<200&&!id;k++){const c=64+((lv+rnd(lv))&63),r=(C[c&63]||{}).raw;if(r&&r[4]&&!(r[0x0a]&0x42)&&c!==123&&c!==124)id=c;}
      const h=a+(rnd(27)-13)*TAU/256,x=n.fx+Math.sin(h)*1.5,y=n.fy+Math.cos(h)*1.5;
      if(id&&this.w.open(x,y)&&this.w.stand(x,y,n.fz,.15,.4,.5,this.boxes(x,y))!==null){const c=this.spawn(id,x,y,0,n.fz);c.hunting=6;c.g0=5;c.lx=P.x;c.ly=P.y;this.ui.fx('magic',x,y,c.fz+.3);}return;}
    if(uw2&&v===0x42){this.ui.sound('cast',n.fx,n.fy,n.fz);const st=Math.max(2,(raw[7]|0)-(P.int|0)+rnd(6)-rnd(6));this.ui.flash('#6040a0');this.hurt(st>>1,'spell',true);P.mana=Math.max(0,P.mana-(st>>2));this.ui.changed('stats');return;}
    if(uw2&&(v===0x43||v===0x44)){this.ui.sound('cast',n.fx,n.fy,n.fz);const hs=(this.R.spells||[]).find(q=>q.does==='hallucinate');if(hs&&!this.on('hallucinate')&&(P.int|0)-20+rnd(31)<=15)this.effect(hs,{free:true});return;}   /* the program's skill test of your intelligence against 20 (UW2.EXE 0x9E5B0 to 0x34FF9: over 15 you shake it off); ours' earlier roll was the same sum */
    if(!s&&num===0xd8)s=this.R.spellNum.get(321);
    this.ui.sound('cast',n.fx,n.fy,n.fz);if(uw2&&v===0x49){launch(12,{picture:'ice'});return;}if(!s)return;
    if(s.does==='missile'){const row={magic_arrow:7,lightning:5,fireball:4,acid:6}[s.id];launch(row===undefined?-1:row,Object.assign({burst:s.burst||0,picture:s.picture||'magic'},row===undefined?{power:s.power}:{}));}
    else if(s.does==='wind'&&!uw2&&s.picture!=='rock')this.areaWind(n.fx,n.fy,a,n,s.picture==='fire'?1:2);   /* Sheet Lightning and Flame Wind, first game: the same routine as yours, from where the creature stands along its heading (UW.EXE 0x3515A) */
    else if(s.does==='wind'){if(d<4&&this.sees(n)){this.ui.flash('#806040');this.hurt(die(Math.ceil(s.power/3)),'spell');}}
    else if(s.does==='heal'&&uw2)n.npc.hp=Math.min(m.hit_points||n.npc.hp,n.npc.hp+(s.power|0));}
  /* a wandering creature's turn (UW2.EXE 0x18815, reached from goal 2 and, through 0x18C57, from goals 4 and 8; the first game
     has the same routine): its restlessness is the low half of table byte 0x1F. Standing, at the end of its picture's loop a
     roll of 0-15 under the restlessness sets it walking; walking, a roll over it stops it. Walking, it goes straight ahead: a
     roll of 0-63 under restlessness + 8 turns it by up to an eighth either way, and when the way is shut it turns a quarter,
     left or right. Standing, a roll of 0-127 under the restlessness turns it by up to an eighth. A turn is 4 sixteenths of a
     second walking, 6 standing. Further from its home square than its roaming distance (high half of byte 0x1C; whole squares,
     0x18C98) it walks home instead. A hostile one spends half its turns on its senses alone. Ours counts the picture's loop as
     four turns. Before: a random spot within 2.5 squares of home every 2-8 s */
  wanderTurn(n,hostile){const raw=this.craw(n),nib=raw?raw[0x1f]&15:4,roam=raw?raw[0x1c]>>4:3,turn=()=>(rnd(64)-32)*TAU/256;
    if(n.wh===undefined)n.wh=n.face!==undefined?n.face:(n.heading|0)*Math.PI/4;n.wt=n.wgo?.25:.375;if(hostile&&rnd(2))return;
    const hx=n.npc.xhome-Math.floor(n.fx),hy=n.npc.yhome-Math.floor(n.fy);
    if(hx*hx+hy*hy>roam*roam){n.wh=Math.atan2(n.npc.xhome+.5-n.fx,n.npc.yhome+.5-n.fy);if(n.bump){n.bump=0;n.wh+=(rnd(2)?1:-1)*Math.PI/2;}n.wgo=true;return;}
    n.wk=((n.wk|0)+1)&3;const loop=n.wk===0;
    if(!n.wgo){if(loop&&nib>rnd(16))n.wgo=true;else if(nib>rnd(128))n.wh+=turn();}
    else if(loop&&nib<rnd(16))n.wgo=false;
    else if(n.bump){n.bump=0;n.wh+=(rnd(2)?1:-1)*Math.PI/2;}
    else if(rnd(64)<nib+8)n.wh+=turn();}
  notice2(n){const G=this.G,c=G.obj&&G.obj.critters&&G.obj.critters[n.id&63],raw=c&&c.raw,P=this.P;
    if(!raw||raw.length<32)return this.dist(n)<this.R.combat.notice&&this.sees(n)?1:0;
    if(rnd(16)>=(raw[0x1f]>>4))return 0;
    const S=this.senses(),dx=Math.floor(P.x)-Math.floor(n.fx),dy=Math.floor(P.y)-Math.floor(n.fy),d2=dx*dx+dy*dy;
    const hear=Math.floor(S.noise*(raw[0x1e]&15)/16)**2,see=Math.floor(S.vis*(raw[0x1e]>>4)/16)**2;
    if(Math.floor(hear/4)>d2)return 1;
    if(d2<=see){const h8=v=>Math.round(((v%TAU)+TAU)%TAU/(Math.PI/4))&7,rel=(h8(Math.atan2(P.x-n.fx,P.y-n.fy))-h8(n.face||0))&7;if((rel===0||rel===1||rel===7)&&this.sees(n))return 1;}
    return hear*4>d2?2:0;}
  strikePlayer(n,m,a,q){if(!a){a=this.pickAttack(m);if(!a)return;n.act='attack'+((m.attacks.indexOf(a)%3)+1);n.t=0;}
    /* the blow's probe is a third of the creature's height, which third picked by a roll (see lands2); where that lands on you: bodyPlace */
    const P=this.P,ch=((this.G.com[n.id]||{}).height|0)||20,pk=rnd(3),place=this.bodyPlace(n.fz*32+pk*ch/3,n.fz*32+(pk+1)*ch/3);
    const ar=P.wear[['body','hands',rnd(2)?'legs':'feet','head'][place]],aw=ar&&this.R.wear.get(ar.id);   /* the piece that may wear: of leggings and boots either (ours) */
    const armour=()=>this.armourAt(place)+this.worn('protection')+this.on('armour');let d,easyDone=false;
    {const np=n.npc||{},fierce=np.fierce?1:0,h8=v=>Math.round(((v%TAU)+TAU)%TAU/(Math.PI/4))&7;
      let back=(h8(P.yaw)-h8(n.face!==undefined?n.face:Math.atan2(P.x-n.fx,P.y-n.fy))+4)&7;if(back>4)back=8-back;
      const aim=(a.to_hit||0)+Math.trunc((m.to_hit||0)/2)+(fierce?rnd(6)+7:0)+back,s=aim-P.skills.defence+rnd(31);
      if(s<=15){this.ui.sound('miss',n.fx,n.fy,n.fz);return;}
      let st=(a.damage||0)+Math.floor((m.strength||0)/5)+(fierce?rnd(12)+4:0);if(s>28&&rnd(2))st*=2;st=Math.max(2,st);
      let roll=0;for(let i=0;i<Math.floor(st/6);i++)roll+=die(6);if(st%6)roll+=die(st%6);
      /* the blow's strength q comes from fightTick (the table BLOW by how long the creature wound up); 100 if called without it */
      if(q===undefined)q=100;
      d=Math.floor(roll*q/128)+back-armour();
      /* the first game the same: on Easy (player block + 0xB4) the damage left after armour is halved (UW.EXE 0x24E3F); ours had taken 0.6 of it */
      if(!this.G.uw2&&P.easy&&d>0){d>>=1;easyDone=true;}
      /* the second game, read from UW2.EXE (the blow set up at 0x27549, to hit at 0x262F7, damage at 0x26543): the same sums as the
         first game's, and besides: on Easy (PLAYER.DAT 0x302) the damage left after armour is halved; and a blow that gets
         through the to-hit roll poisons when your poison is under the creature's and a roll of 0 to its poison + 5 is over
         twice the armour where it lands (your poison then becomes the creature's) */
      if(this.G.uw2){if(P.easy&&d>0)d>>=1;
        if(m.poison&&(P.poison|0)<m.poison&&!this.on('poison_proof')&&rnd(m.poison+6)>2*armour()){P.poison=m.poison;this.ui.changed('stats');}
        if(ar&&aw&&aw.durability<255&&rnd(aw.durability*2+8)===0)ar.quality=Math.max(0,ar.quality-2);
        if(d>0)this.hurt(d,'blow',true);else this.ui.sound('block');return;}}
    if(ar&&aw&&aw.durability<255&&rnd(aw.durability*2+8)===0)ar.quality=Math.max(0,ar.quality-2);
    if(d>0){this.hurt(d,'blow',easyDone);if(m.poison&&!this.on('poison_proof')&&rnd(3)===0){P.poison=Math.min(15,P.poison+m.poison);}}else this.ui.sound('block');}
  /* z given: the creature is put there, at that height, and nowhere else (a creature's Summon Monster) */
  spawn(id,x,y,att,z){const o=this.make(id);const m=this.R.mon.get(id)||{hit_points:10,level:1};o.npc={hp:m.hit_points,goal:5,gtarg:1,level:m.level,talked:0,attitude:att||0,xhome:Math.floor(x),yhome:Math.floor(y),hunger:0,whoami:0};const zz=z===undefined?this.P.z:z,f=this.w.stand(x,y,zz,.15,.4,.5,this.boxes(x,y));if(f===null&&z===undefined){x=this.P.x+.7;y=this.P.y;}this.put(o,x,y,f===null?zz:f);return o;}

  /* ---------- flying things: arrows, spells ---------- */
  /* shots go where you look, bent a little toward a creature close to the middle of the view, so low ones can be hit */
  line(){const P=this.P,n=this.aimed(9,.06);if(n){const d=this.dist(n),h=Z((this.R.obj.get(n.id)||{height:20}).height),p=Math.atan2(n.fz+h*.6-(P.z+this.R.movement.eye_height-.08),d);if(Math.abs(p-P.pitch)<.55)return {yaw:Math.atan2(n.fx-P.x,n.fy-P.y),pitch:p};}return {yaw:P.yaw,pitch:P.pitch};}
  /* A missile of your own, arrow or spell (UW.EXE 0x2776D, 0x27EF1, 0x2B5DC; UW2.EXE the same). It starts 7 eighths ahead of you and 5/6 of your height up
     (and 2 more for each step of climb), and if that spot is not free nothing goes. Its speed is its row's x 47 / 256 squares a second (41 flying level),
     its climb a whole number of steps, -15 to 15, of a quarter square a second. Arrows, bolts, stones and acid fall, 4 squares a second each second; the
     other spells do not (flag 8 of the thing's row). In Rabblings it goes where you point, and a shot that falls is lobbed to reach there */
  loose(row,x,aim){const P=this.P,com=this.G.com||{},c=com[16+row]||{flags:0,height:0,radius:1},r=(((this.G.obj||{}).ranged||[])[row])||{},a=aim?{yaw:aim.yaw,pitch:aim.pitch}:this.line(),falls=!((c.flags|0)&8),sp=x.speed||r.speed||15;
    const climb=clamp(Math.trunc(Math.tan(clamp(a.pitch,-1.2,1.2))*16),-15,15),S=sp*(climb||falls?47:41)/256,own=!(this.ui.classic&&this.ui.classic());
    const it={id:16+row},q=TAU/256,h=Math.round((((a.yaw%TAU)+TAU)%TAU)/q)&255,sx=Math.floor(P.x*8)+this.k8(Math.sin(h*q),7),sy=Math.floor(P.y*8)+this.k8(Math.cos(h*q),7),sz=Math.min(Math.round(P.z*32)+19+2*climb,own?124-(c.height|0):999);
    if(!this.placeFree(it,sx,sy,Math.max(sz,Math.round(P.z*32)+1),0))return false;
    const s=Object.assign({x:(sx+.5)/8,y:(sy+.5)/8,z:Math.max(sz,Math.round(P.z*32)+1)/32,yaw:own?a.yaw:h*q,pitch:0,power:r.damage||5,type:(256-(r.durability||0))&255,mine:true,row},x,{speed:S});if(falls)s.grav=4;this.shoot(s);s.vz=climb/4;
    if(own){const n=this.aimed(9,.06),d=n?this.dist(n)-.875:3,t=Math.max(.05,d/S);s.vz=Math.tan(clamp(a.pitch,-1.2,1.2))*S+(falls?2*t:0);if(n&&!aim)s.vz=(n.fz+Z((this.R.obj.get(n.id)||{height:20}).height)*.6-s.z)/t+(falls?2*t:0);}
    return true;}
  /* your missile's hurt (UW.EXE 0x2B2BD, UW2.EXE 0x2C98A): its row's; an arrow, bolt or stone by 3/4 and a 32nd for each point of missile skill, half less on a
     very bad test of that skill against 10 and 3/4 more on a very good one. Thrown as dice, less the armour where it lands; some creatures are proof against it */
  missileLands(s,n){const P=this.P,raw=this.craw(n);let D=s.power|0;if(s.type===0x40){const t=this.test(P.skills.missile,10);D=D*(0xC0+8*P.skills.missile+(t===-1?-0x80:t===2?0xC0:0))>>8;}
    const D2=Math.max(2,D),ch=(this.G.com[n.id]||{height:20}).height|0||20,mh=(this.G.com[16+s.row]||{}).height|0,at=this.bodyPlace(s.z*32,s.z*32+mh,Math.round(n.fz*32),ch);let ar=raw?raw[at]===255?raw[0]:raw[at]:0;if(n.npc.fierce)ar=Math.trunc(ar*5/3);
    const d=this.blowRoll(D2,{charge_min:128,charge_max:128},1)-ar;if(d<1||this.resists(n,s.type)){this.ui.sound('block');return;}this.wound(n,d);}
  /* things still in the air come down where they are: before a save or a change of level, which keep no flights */
  landAll(){const l=this.shots||[];this.shots=[];for(const s of l)if(s.thing)this.land(s.thing,s.x,s.y,{x:s.x,y:s.y},s.z);}
  shoot(s){s.vx=Math.sin(s.yaw)*Math.cos(s.pitch)*s.speed;s.vy=Math.cos(s.yaw)*Math.cos(s.pitch)*s.speed;s.vz=Math.sin(s.pitch)*s.speed;s.age=0;this.shots.push(s);}
  /* A thrown thing's flight, as both programs move it (UW.EXE 0x2B5DC, 0x2C9A0, 0x2CFD7, 0x2D2F0): a turn each sixteenth of a second, speeds in 256ths of
     a square a second. In the air it keeps its speed and falls faster by 64 a turn. On the floor it goes up again by its spring in 15 parts of what it
     came down with, and loses speed by the rest; under 141 it stays down and rolls, 41 parts of 47 left each turn (45 if it is slick), until it has
     two or less (four). Against a wall it keeps its spring in 15 of its speed and turns away from the wall by as much. A hard landing wears it */
  stepThrown(s,dt){const c=this.G.com[s.id]||{},e=c.spring|0,r=s.rad||0;if(s.S===undefined){s.S=s.speed*256;s.V=s.vz*256;s.roll=false;s.acc=0;}s.acc+=dt;
    const free=(x,y)=>this.w.open(x,y)&&this.w.open(x-r,y)&&this.w.open(x+r,y)&&this.w.open(x,y-r)&&this.w.open(x,y+r)&&this.w.floorH(x,y)<=s.z+.03;let knock=0;
    while(s.acc>=1/16){s.acc-=1/16;const u=Math.trunc(s.S/47);
      if(s.roll){if(u<=2*(c.slick|0)+2){s.S=0;break;}s.S=u*(41+4*(c.slick|0));}else{s.S=u*47;s.V=Math.trunc(s.V/64)*64-64;}
      const d=s.S/256/16,n=Math.max(1,Math.ceil(d/.06));
      for(let i=0;i<n&&s.S;i++){const nx=s.x+Math.sin(s.yaw)*d/n,ny=s.y+Math.cos(s.yaw)*d/n,ox=free(nx,s.y),oy=free(s.x,ny);if(ox&&oy&&free(nx,ny)){s.x=nx;s.y=ny;continue;}
        /* the wall runs north and south if going east or west was stopped, and the other way about */
        let t=!ox||oy&&Math.abs(Math.sin(s.yaw))>=Math.abs(Math.cos(s.yaw))?0:Math.PI/2,a=((t-s.yaw+Math.PI)%TAU+TAU)%TAU-Math.PI;if(Math.abs(a)>Math.PI/2){t+=Math.PI;a=((t-s.yaw+Math.PI)%TAU+TAU)%TAU-Math.PI;}
        knock+=s.S*(15-e)/15;s.yaw=Math.abs(a)>Math.PI*3/8?t+a:t+a/15*e;s.S=Math.trunc(s.S*e/15);if(s.V)s.V=Math.trunc(s.V/16)*(e+1);break;}
      const f=this.w.floorH(s.x,s.y);if(s.roll){if(f<s.z-.03){s.roll=false;s.V=0;}else s.z=f;continue;}
      s.z+=s.V/256/16;if(s.z>TOP-.05){s.z=TOP-.05;s.V=Math.min(0,s.V);}
      const top=this.w.stand(s.x,s.y,s.z+Math.max(0,-s.V/256/16)+.05,.02,.05,.4,this.boxes(s.x,s.y)),g=top===null?f:Math.max(f,top);
      if(s.z<=g&&s.V<=0){s.z=g;const k=Math.trunc(-s.V/15);knock+=(15-e)*k;s.V=k*e;s.S=e?s.S-Math.trunc((15-e)*s.S/30):0;const lq=this.liquid(s.x,s.y);if(lq==='water'||lq==='lava'){s.S=0;s.V=0;s.roll=true;break;}if(s.V<141){s.V=0;s.roll=true;}this.ui.fx('hit',s.x,s.y,s.z);if(g>f+.01){s.S=0;}}}
    if(knock>384&&s.thing&&this.G.uw2){let w=knock>>8;const o=s.thing,qc=(this.G.com[o.id]||{}).qclass|0;if((o.quality&63)<32)w<<=2;if(qc!==3&&w>>qc){o.quality=Math.max(0,(o.quality|0)-(w>>qc));if(!o.quality){s.S=0;s.V=0;s.roll=true;s.smash=true;}}}
    return s.roll&&!s.S||s.age>12;}
  stepShots(dt){for(const s of this.shots.slice()){if(!this.shots.includes(s))continue;s.age+=dt;
      if(s.thrown&&s.thing){if(this.stepThrown(s,dt)){this.shots.splice(this.shots.indexOf(s),1);const fr=s.breaks?(this.G.com[s.id]||{}).frag|0:9;if(fr<=8&&rnd(8)<fr)continue;this.land(s.thing,s.x,s.y,{x:s.x,y:s.y},s.z);if(s.smash&&s.thing.tx!==undefined)this.broken(s.thing);}continue;}if(s.grav||s.picture==='object')s.vz-=(s.grav||1.1)*dt;
      if(s.homing){const n=this.aimed(9,.9);if(n){const d=Math.hypot(n.fx-s.x,n.fy-s.y)||1;s.vx+=(n.fx-s.x)/d*12*dt;s.vy+=(n.fy-s.y)/d*12*dt;}}
      const steps=Math.max(1,Math.ceil(s.speed*dt/.08));let gone=s.age>5;
      for(let i=0;i<steps&&!gone;i++){const x=s.x+s.vx*dt/steps,y=s.y+s.vy*dt/steps,z=s.z+s.vz*dt/steps;
        if(s.thrown);/* a thing you threw: it only comes to rest */
        else if(s.mine){for(const n of this.npcs())if(n.act!=='dying'&&n!==s.from&&Math.hypot(n.fx-x,n.fy-y)<.28&&z>n.fz-.1&&z<n.fz+Z((this.R.obj.get(n.id)||{height:20}).height)+.25){this.anger(n);if(s.row!==undefined)this.missileLands(s,n);else this.wound(n,Math.max(1,Math.round(s.power*(.6+Math.random()*.6))));s.hitNpc=true;gone=true;break;}}
        else if(Math.hypot(this.P.x-x,this.P.y-y)<(s.real?.375:.24)&&z>this.P.z&&z<this.P.z+.8){gone=true;if(this.on('missile_shield')&&s.picture==='object'){}else if(s.real)this.missileHurt(s);else{let d=Math.round(s.power*(.5+Math.random()*.6));if(s.picture==='fire'&&this.on('fireproof'))d=Math.ceil(d/3);this.hurt(Math.max(1,d-Math.floor(this.on('armour')/2)),'missile');}}
        if(!gone&&s.rad&&(!this.w.open(x+Math.sign(s.vx)*s.rad,y)||!this.w.open(x,y+Math.sign(s.vy)*s.rad)))gone=true;   /* a thrown thing stops when its own box (its radius) meets a wall: the start room's thing lay at 166 of 168 on DOSBox */
        if(!gone&&(!this.w.open(x,y)||this.w.floorH(x,y)>z||z>TOP||this.boxes(x,y).some(b=>b.o.id!==356&&x>b.x0&&x<b.x1&&y>b.y0&&y<b.y1&&z>b.z0&&z<b.z1)))gone=true;
        if(!gone){s.x=x;s.y=y;s.z=z;}}
      if(gone){this.shots.splice(this.shots.indexOf(s),1);this.ui.fx(s.picture==='object'?'hit':s.picture,s.x,s.y,s.z);
        if(s.burst)for(const n of this.npcs())if(!s.hitNpc&&n.act!=='dying'&&Math.hypot(n.fx-s.x,n.fy-s.y)<s.burst){if(s.mine)this.anger(n);this.wound(n,die(s.power/2));}
        if(s.thing){/* your thrown thing lies where its flight ended; an orb rock that ends at the orb breaks it */this.land(s.thing,s.x,s.y,{x:s.x,y:s.y},s.z);}
        /* an arrow, bolt or stone that met a wall or the floor springs off and rolls as a thrown thing does; where it stops it may break */
        if(s.drops&&!s.hitNpc){const v=Math.hypot(s.vx,s.vy),t={x:s.x,y:s.y,z:s.z,yaw:Math.atan2(s.vx,s.vy),pitch:0,speed:Math.min(v,7),power:0,picture:'object',id:s.drops,thing:this.make(s.drops),thrown:true,breaks:true,rad:((this.G.com[s.drops]||{}).radius|0)/8};this.shoot(t);t.vz=s.vz;}}}}

  /* a creature's missile striking you: see release. No roll to hit; the table's hurt thrown as dice, less the armour where it lands */
  /* Where a blow or a missile lands on a body, both games (UW.EXE 0x2441A, called for a missile from 0x258CF with the missile's
     own height span and for a blow from the target finder 0x24876 with the probe's): take the middle of what strikes and the
     bottom, middle and top of what is struck (heights in z units, 32 to a square; you are 23 tall). Under your bottom + 1: the
     legs (2). Over your top - 1: the head (3). Below your middle: the legs one time in two; at or above it: the head one
     time in three; otherwise the body (0) two times in three and the arms (1) one in three. The number picks one of the four
     armour bytes of the struck one's table row. Which worn piece fills which: armourAt. Before: a roll among six places */
  bodyPlace(sb,st,foot,tall){const P=this.P,a=foot===undefined?Math.round(P.z*32):foot,b=a+(tall||23),mid=(a+b)>>1,sm=(Math.round(sb)+Math.round(st))>>1;let k;
    if(a+1>sm)k=2;else if(b-1<sm)k=3;else if(sm<mid&&rnd(2))k=2;else if(sm>=mid&&rnd(3)===0)k=3;else k=rnd(3)?0:1;
    return k;}
  /* what your armour takes off a blow at a place (UW.EXE 0x7E3ED and the bytes 3, 0, 1, 2, 2 at DS:1AF8; UW2.EXE 0x97432, DS:19AC): the helm guards the
     head, the mail the body, the gloves the arms, the leggings and the boots together the legs; a shield adds to the body and the arms
     only. Each piece gives its protection x its condition / 64, and one more */
  armourAt(k){const W=this.P.wear,v=s=>{const o=W[s],a=o&&this.R.wear.get(o.id);return a?((a.protection|0)*(o.quality&63)>>6)+1:0;};
    return [()=>v('body')+v('shield'),()=>v('hands')+v('shield'),()=>v('legs')+v('feet'),()=>v('head')][k]();}
  missileHurt(s){const P=this.P,D=Math.max(2,s.power|0),mh=((this.G.com[s.id]||{}).height|0),place=this.bodyPlace(s.z*32,s.z*32+mh);
    let roll=0;for(let i=0;i<Math.floor(D/6);i++)roll+=die(6);if(D%6)roll+=die(D%6);
    let d=roll-(this.armourAt(place)+this.worn('protection')+this.on('armour'));if(s.picture==='fire'&&this.on('fireproof'))d=Math.ceil(d/3);
    if(d>0&&P.easy)d>>=1;   /* halved on Easy, as a blow (a 1 halves to nothing) */
    if(d>0)this.hurt(d,'missile',true);else this.ui.sound('block');}

  /* ---------- traps and triggers ---------- */
  trigger(t,src,d){if((d|0)>60)return;const L=this.L,T=L.things,trap=T[t.link];this.ui.log('trigger '+t.id+' at '+t.quality+','+t.owner+' sets off '+(trap?trap.id:'nothing'));if(trap&&trap.id)this.trap(trap,t.quality,t.owner,src,(d|0)+1);
    /* First game, read from the saves on DOSBox: a trigger with flag bit 1 clear goes off once, and the trap it set off is used up
       with it: the trap leaves its square and every link to it is cleared, so other triggers to it then do nothing (level 3: the
       swamp's stench is told once, by whichever of its five entrances; level 1, 3, 36: the creature made once; level 5: the
       variable-34 puzzle's reward made once, and the check's link to the trigger cleared). Traps set off by a lasting trigger stay.
       Second game, the same way (DOSBox, its third level: the two one-shot move triggers at 15, 53 and 16, 53 share the variable trap
       572; walking onto 16, 53 alone took out that trap and both triggers, the one not walked on too): there another one-shot
       trigger to the used-up trap leaves its square as well; a lasting one only loses its link (not seen, kept as the first game) */
    if(!(t.flags&2)&&trap&&isTrap(trap.id)){const i=t.link,uw2=this.G.uw2;t.link=0;
      const out=o=>{if(o.tx===undefined)return;const tl=L.tiles[o.ty*64+o.tx],k=tl?tl.list.indexOf(o):-1;if(k>=0){tl.list.splice(k,1);if(L===this.L)this.ui.changed('things');}};
      out(trap);for(const k of T)if(k&&k.link===i&&(isTrap(k.id)||isTrig(k.id))&&k!==trap){k.link=0;if(uw2&&isTrig(k.id)&&!(k.flags&2))out(k);}
      /* the second game uses up the whole chain the trigger set off, and the switch's link to the trigger is cleared (DOSBox, level 24:
         the lever at 22, 7, its one-shot use trigger 899 and the traps after it, 900 set a variable, 860 check it, 859 the words
         "You hear the faint, distant scraping of stone on stone.", all gone from the save, the lever's link 0) */
      if(uw2){let c=trap.link,n=0;const gone=new Set([t]);while(c&&n++<30){const k=T[c];if(!k||!isTrap(k.id)||k.isq)break;gone.add(k);out(k);c=k.link;k.link=0;}
        if(!(t.flags&2))for(const k of T)if(k&&k.link&&gone.has(T[k.link])&&!k.isq&&!gone.has(k))k.link=0;}
      trap.link=0;}}
  next(o,x,y,src,d){if(o.isq||!o.link||d>40)return;const n=this.L.things[o.link];if(!n)return;if(isTrap(n.id))this.trap(n,x,y,src,d+1);else if(isTrig(n.id))this.trigger(n,src,d+1);}
  /* the other way out of a check: what comes after the thing it is linked to */
  elseGo(o,x,y,src,d){const T=this.L.things,k=T[o.link],q=k&&k.next?T[k.next]:null;if(!q)return;if(isTrig(q.id))this.trigger(q,src,(d|0)+1);else if(isTrap(q.id))this.trap(q,x,y,src,(d|0)+1);}
  trap(o,x,y,src,d){const P=this.P,L=this.L,T=L.things,G=this.G,uw2=G.uw2,tl=L.tiles[(y&63)*64+(x&63)],go=()=>this.next(o,x,y,src,d);
    switch(o.id){
      case 384:if(uw2&&o.owner){P.poison=Math.min(15,P.poison+o.quality);}else if(o.owner)P.hp=Math.min(P.maxhp,P.hp+o.quality);else this.hurt(Math.max(1,Math.round(o.quality*(.5+Math.random()*.5))),'trap');this.ui.changed('stats');return go();
      case 385:{/* First game, DOSBox (level 6, the button at 54, 18): a teleport set off by using a switch waits until you next walk */if(!uw2&&this.flipping){this.pendTp=[o,x,y];return;}const n=o.z?o.z-1:this.no,q=o.quality,w=o.owner;if(n===this.no&&Math.floor(P.x)===q&&Math.floor(P.y)===w)return go();if(!this.level(n)){this.ui.log('level '+(n+1)+' is missing');return;}this.teleporting=true;this.enter(n,q+.5,w+.5);this.ui.flash('#000000');this.ui.sound('teleport');return;}
      case 386:{const id=(o.quality<<5|o.owner)&511,sx=(src&&src.tx!==undefined&&!o.tx?x:x)+(o.x+.5)/8,sy=y+(o.y+.5)/8,c=this.R.obj.get(id)||{name:''},mg=id>=20&&id<24;this.shoot({x:sx,y:sy,z:Z(o.z)+.03,yaw:o.heading*Math.PI/4,pitch:0,speed:5,power:mg?12:8,burst:mg?.8:0,picture:id===20?'fire':id===21?'lightning':id===22||id===23?'magic':'object',id});return go();}
      case 387:return uw2?this.hack2(o,x,y,src,d):this.hack1(o,x,y,src,d);
      case 389:{const ty=(o.quality&1)|(o.heading<<1),ft=o.quality>>1,nf=L.tex.floors.length-(uw2?1:0);for(let j=0;j<=o.y;j++)for(let i=0;i<=o.x;i++){const t=L.tiles[((y+j)&63)*64+((x+i)&63)];t.type=ty>9?1:ty;t.floor=o.z>>3;if(ft<Math.min(nf,uw2?15:10))t.ftex=ft;if(o.owner<(uw2?63:48))t.wtex=o.owner;t.changed=true;for(const k of t.list){if(k.npc)k.fz=Math.max(k.fz,0);}}
        this.ui.changed('tiles');if(Math.hypot(P.x-x,P.y-y)<8)this.ui.sound('rumble',x+.5,y+.5);if(this.w.floorH(P.x,P.y)>P.z)P.z=this.w.floorH(P.x,P.y);return go();}
      case 390:{const e=this.bySpell(((o.quality&15)<<4)|(o.owner&15));if(e&&e.spell){const s=e.spell;if(s.does==='missile')this.shoot({x:x+(o.x+.5)/8,y:y+(o.y+.5)/8,z:Z(o.z)+.1,yaw:o.heading*Math.PI/4,pitch:0,speed:6,power:s.power,burst:s.burst||0,picture:s.picture});else if(s.does==='wind'){this.ui.flash('#806040');this.hurt(die(Math.ceil(s.power/3)),'spell');}else this.effect(s,{free:true});}return go();}
      case 391:{const c=T[o.link];if(!c||rnd(64)<o.quality)return;if(!c.id)return;const n=this.copy(c);if(n.npc)n.npc.made=1;/* brought in by a trap: see special.js fell2 */if(n.npc&&this.npcs().length>140)return;this.put(n,x+(c.x+.5)/8,y+(c.y+.5)/8,Math.max(Z(c.z),0));if(n.npc)n.fz=this.w.floorH(n.fx,n.fy);return;}
      case 392:{const dr=tl&&tl.list.find(k=>isDoor(k.id));if(!dr)return go();const lk=this.kids(dr).find(k=>k.id===271),op=dr.id>=328,want=o.quality===1?true:o.quality===2?false:!op,relock=o.link&&!o.isq&&T[o.link]&&T[o.link].id===271;
        // (DOSBox, level 7, the four door switches used twice each: the door keeps its one lock, never a second copy)
        // First game, checked on DOSBox: a door trap with no lock of its own takes the door's lock away (level 1, the button at 49, 2); one that carries a lock (level 3, the three buttons at 5, 7) leaves the door's lock as it was, so the door is locked again once shut
        if(lk&&!(relock&&!uw2))lk.flags&=~1;else if(!want&&!lk&&o.link&&!o.isq&&T[o.link]&&T[o.link].id===271)dr.kids.push(this.copy(T[o.link]));if(want!==op)this.setDoor(dr,want);return go();}
      case 395:{const t=L.tiles[o.owner*64+o.quality],k=T[o.link];if(t&&k){const i=t.list.indexOf(k);if(i>=0){t.list.splice(i,1);this.ui.changed('things');}}return;}
      case 396:{const id=(o.quality<<5|o.owner)&511;if(this.all().some(k=>k.id===id))return go();return;}
      /* the second game (UW2.EXE 0xA1A60): which mark is z + x x 128 (under 256 a variable, then the quest marks, then the story clocks: scd.js), the number quality x 64 + owner, heading what to do
         with it; a y but 0 moves story clock 15 on as well. Ours had known only the variables, so the levels never moved the story */
      case 397:if(uw2){this.storySet(o.z+o.x*128,o.heading,(o.quality&63)*64+(o.owner&63));if(o.y)P.xclock[15]=(P.xclock[15]|0)+1;return go();}{const v=((o.quality&63)<<8)|((o.owner&31)<<3)|o.y,b=P.vars;if(o.z===0){const w=v>>5,m=1<<(v&31),q=P.bits||(P.bits={});q[w]=o.heading===1?(q[w]|0)&~m:o.heading===5?(q[w]|0)^m:(q[w]|0)|m;}
        else{const a=b[o.z]|0;b[o.z]=[a+v,a-v,v,a&v,a|v,a^v,a<<v,a][o.heading]&63;}return go();}
      /* the second game (0xA1ACE): the marks from z | (x & 3) x 128 on, heading more of them, added up (x over 3) or as octal digits. Right: the chain goes on; wrong: the thing after the linked one goes off */
      case 398:if(uw2){const v=((((o.quality&63)<<5)|(o.owner&63))<<3)|o.y,a=o.z|(o.x&3)<<7;let c=0;for(let i=a;i<=a+o.heading;i++)c=o.x>>2?c+this.storyGet(i):c<<3|(this.storyGet(i)&7);if(c===v)return go();return this.elseGo(o,x,y,src,d);}{const v=((o.quality&63)<<8)|((o.owner&31)<<3)|o.y;let c=0;for(let i=o.z;i<=o.z+o.heading;i++){if(o.x)c+=P.vars[i]|0;else c=c<<3|((P.vars[i]|0)&7);}if(c===v)return go();
        /* the first game, when the sum is wrong: what comes after the trap's own link runs instead (DOSBox, level 3, the three buttons
           at 5, 7: the middle one alone leaves 3, not 51, and a skeleton is made at 1, 8 by the trigger after the check's link; the
           right sum opens the door at 6, 8 and makes no skeleton). Ours had done nothing */
        if(!uw2){const k=T[o.link],n=k&&T[k.next];if(n&&(isTrap(n.id)||isTrig(n.id)))isTrap(n.id)?this.trap(n,x,y,src,d+1):this.trigger(n,src);}return;}
      case 399:return go();
      case 400:this.say(G.text.get(9,o.quality<<5|o.owner));return go();
      case 401:if(uw2)this.gain(((o.quality<<3)+(o.owner&7)-256)*(1<<(o.owner>>3)));return go();
      case 402:P.vz=Math.max(P.vz,o.quality/24*this.R.movement.jump);P.air=true;return go();
      case 394:{if(!uw2)return go();/* a test of you (UW2.EXE 0xA1C33): of a stat (0-2), 15 (3) or a skill (4 on) against three times the owner number: heading 1 by the
             skill test, else it need only be as much. Failed: the chain goes on as usual; passed: the thing after the linked one goes off instead */
        const v=o.quality<3?[P.str,P.dex,P.int][o.quality]:o.quality===3?15:P.skills[(this.R.skills[o.quality-4]||{}).id]|0,hard=o.owner*3;if(o.heading===1?this.test(v,hard)<=0:v<hard)return go();
        return this.elseGo(o,x,y,src,d);}
      /* the second game's others, read from UW2.EXE */
      case 388:if(uw2&&o.quality===4)this.ui.sound('rumble');return go();   /* 0x84A63: the place shakes (quality 2: a noise, not done) */
      case 403:{/* change from ... to ... (0x8443D): in the squares named (all of them when x is 0) each whose wall, floor picture, shape and height are as this says becomes as the "change to" it is linked
           to says; a number at its top (63, 15, 10, 15) is left alone in the one and fits anything in the other */
        const to=T[o.link];if(!uw2||!to||to.id!==404)return go();const f=k=>[k.quality&63,(k.heading&7)+((k.z&16)>>1),k.owner&63,k.z&15],A=f(o),B=f(to),top=[63,15,10,15],all=!o.x,w=all?62:o.x,h=all?62:o.y||o.x,x0=all?1:x,y0=all?1:y;let any=false;
        for(let i=x0;i<x0+w&&i<64;i++)for(let j=y0;j<y0+h&&j<64;j++){const t=L.tiles[j*64+i],c=[t.wtex,t.ftex,t.type,t.floor];if([0,1,2,3].some(k=>B[k]<top[k]&&A[k]!==c[k]&&A[k]!==top[k]))continue;
          if(B[0]<63)t.wtex=B[0];if(B[1]<15)t.ftex=B[1];if(B[2]<10)t.type=B[2];if(B[3]<15)t.floor=B[3];t.changed=true;any=true;}
        if(any)this.ui.changed('tiles');return go();}
      case 404:return go();
      case 406:{if(!uw2)return go();const px=Math.floor(P.x),py=Math.floor(P.y),pz=Math.round(P.z*32);/* are you inside a box of quality by owner squares from here; x 0: and no higher than this; y 0: and higher (0xA1D81) */
        return px>=x&&py>=y&&px-x<=o.quality&&py-y<=o.owner&&(o.x||pz<=o.z)&&(o.y||pz>o.z)?go():this.elseGo(o,x,y,src,d);}
      case 405:{const lo=Math.min(o.quality,o.owner),hi=Math.max(o.quality,o.owner),t=tl;t.up=t.up===undefined?true:t.up;if(t.floor>=hi)t.up=false;if(t.floor<=lo)t.up=true;t.floor=clamp(t.floor+(t.up?1:-1),lo,hi);t.changed=true;this.ui.changed('tiles');return go();}
      case 407:if(uw2){/* (0xA2106) a floor that is up drops to nothing, with the picture quality; one that is down comes up to x + 8 y, with the picture owner; and the square opens or closes */
          const up=!tl.floor,h=up?o.x+8*(o.y&7):0;tl.ftex=(up?o.owner:o.quality)&15;if(h>15)tl.type=0;else{tl.type=1;tl.floor=h;}tl.changed=true;this.ui.changed('tiles');return go();}{const f=o.owner,t=tl;const was=t.floor;t.floor=clamp(o.z>>3,0,15);if(was===t.floor)t.floor=clamp(f,0,15);t.ftex=(o.x|((o.y>>1&1)<<3));t.changed=true;this.ui.changed('tiles');return go();}
      case 408:{const v=[[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1],[-1,0],[-1,1]][o.heading];for(let i=0;i<Math.max(1,o.quality);i++){const X=x+v[0]*i,Y=y+v[1]*i,t=L.tiles[Y*64+X];if(!t)break;const ex=t.list.find(k=>k.id===356&&k.trapBridge===o.i);if(ex)this.lift(ex);else{const b=this.make(356);b.tex=o.owner;b.trapBridge=o.i;this.put(b,X+.45,Y+.45,Z(o.z));}}return go();}
      default:this.ui.log('trap '+o.id+' ('+(G.text.get(4,o.id)||'?')+' q'+o.quality+' o'+o.owner+') does nothing yet');return go();}}
  hack1(o,x,y,src,d){const P=this.P,L=this.L,t=L.tiles[y*64+x];
    switch(o.quality){
      case 2:return this.next(o,x,y,src,d);
      case 3:if(this.lever){t.floor=clamp(this.lever.flags+(o.z>>3)-1,0,15);t.changed=true;this.ui.changed('tiles');this.ui.sound('rumble');}break;
      case 5:for(const n of this.npcs())if((this.R.mon.get(n.id)||{}).race===o.owner&&this.dist(n)<9){n.npc.attitude=0;n.npc.goal=5;}break;
      case 24:{/* the bullfrog puzzle: two levers aim at a square of the pond, two more raise or lower it */const V=P.vars,f={get x(){return V[24]|0},set x(v){V[24]=v},get y(){return V[25]|0},set y(v){V[25]=v}};/* the aim is kept in variables 24 (column) and 25 (row), as the original's save shows */if(this.no!==4&&this.no!==3){this.say(this.t1(191));break;}
        /* DOSBox, level 4: the lever on the west wall (owner 2) moves the aim one square north (the original keeps it in variable 25), so owner 2 is the row and owner 3 the column */if(o.owner===2)f.y=(f.y+1)&7;else if(o.owner===3)f.x=(f.x+1)&7;else if(o.owner===4){for(let j=0;j<8;j++)for(let i=0;i<8;i++)L.tiles[(y+j)*64+x+i].floor=4;this.say(this.t1(193));}
        else{/* each raise or lower takes 1 from variable 26 (DOSBox: 53 to 52 in the start save, for either button) */V[26]=Math.max(0,(V[26]|0)-1);const ox=48,oy=48,c=f.x,r=f.y;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=c+i,Y=r+j;if(X<0||Y<0||X>7||Y>7)continue;const k=L.tiles[(oy+Y)*64+ox+X];const s=(i===0&&j===0?2:1)*(o.owner?-1:1);/* owner 0 raises, owner 1 lowers (DOSBox, level 4: the upper button at 46, 47 lifts the aimed square by 2 and its neighbours by 1, the lower one drops them) */if(k.type){k.floor=clamp(k.floor+s,0,12);k.changed=true;}}}this.ui.changed('tiles');break;}
      case 42:this.talkTo({id:127,tx:x,ty:y,npc:{whoami:25,attitude:2,goal:0,hp:1,level:1,talked:0},kids:[]});break;
      case 63:this.ui.ending('win');break;
      default:if(!this.special(o,x,y,src,d))return;}
    return this.next(o,x,y,src,d);}
  hack2(o,x,y,src,d){const P=this.P,L=this.L,t=L.tiles[y*64+x];
    switch(o.quality){
      case 3:if(this.lever){t.floor=clamp(this.lever.flags+(o.z>>3)-1,0,15);t.changed=true;this.ui.changed('tiles');}break;
      case 5:for(const n of this.npcs())if((this.R.mon.get(n.id)||{}).race===o.owner&&this.dist(n)<9){n.npc.attitude=0;n.npc.goal=5;}break;
      case 54:{/* the gem turns (a timer sets this off; UW2.EXE 0x8715E): variable 6 goes to a face picked at random among those story clock 1
           has reached, never the one it is at nor one already fused; with none left it is 8, no face at all */
        const g=this.R.gem||{},c=this.P.xclock[1]|0,P=this.P,n=((g.count_by_clock||[]).find(k=>c<k[0])||[0,8])[1],v=P.vars[6]|0,f=this.gemFaces();let k=rnd(n),t=0;
        do k=(k+1)%n;while((k===v||f>>k&1)&&t++<8);P.vars[6]=t>=8?8:k;this.ui.changed('gem');break;}
      case 55:this.gemPad();break;
      default:if(!this.special(o,x,y,src,d))return;}
    return this.next(o,x,y,src,d);}
  /* the great blackrock gem, as UW2.EXE has it. Story number 386 (quest 130) keeps a mark for each face a key gem has been fused
     into, which the talks read; variable 6 is the face lit now. The pads round the gem (trap 55, 0x8701B) each belong to one face,
     by which eighth of the circle about it you stand in; you go if that face is fused or lit, or else bounce back (348). Quest 141
     keeps a mark for each world visited (the Pits and the Tomb change places in it). Touching the gem does nothing in the original;
     story.gem_free_choice in the rules lets you pick any world that way. */
  gemFaces(){return this.P.quest[130]|0;}
  gemPad(){const P=this.P,g=this.R.gem||{},[cx,cy]=g.centre||[227,323],dx=Math.floor(P.x*8)-cx,dy=Math.floor(P.y*8)-cy;
    let k=Math.abs(dx)<Math.abs(dy)?1:0;k=dy>0?1-k:k+2;if(dx<0)k=7-k;
    const f=(g.faces||[])[k];if(!f||!(this.gemFaces()>>k&1||((P.vars[6]|0)&7)===k)){this.say(this.t1(348));return true;}
    P.quest[141]=(P.quest[141]|0)|1<<(k===5?6:k===6?5:k);this.ui.film([]).then(()=>this.enter(f[0],f[1]+.5,f[2]+.5,f[3]<0?undefined:f[3]*Math.PI/4));return true;}
  /* a key gem used on it (UW2.EXE 0x94229): only one Nystul has treated (his mark is its owner field) does anything. Story clock 2
     counts them, the room shaking harder each time and saying so (339-346); the fourth key gem (283) moves story clock 1 on */
  fuse(h){const P=this.P,n=h.id-279;if(!h.owner){this.say(this.t1(347));return false;}
    if(n===4)P.xclock[1]=(P.xclock[1]|0)+1;const c=P.xclock[2]|0;this.ui.shake&&this.ui.shake(.02+c*.01);this.ui.sound('rumble');this.say(this.t1(338));P.xclock[2]=c+1;this.say(this.t1(338+P.xclock[2]));
    const k=(n>5&&n<8?13-n:n)-1;P.quest[130]=this.gemFaces()|1<<k;P.vars[6]=k;this.consume(h);this.holding=null;this.ui.flash((P.quest[130]&255)===255?'#ffffff':'#a0a0ff');this.ui.changed('gem');return true;}
  gem(){if((this.R.story||{}).gem_free_choice&&this.ui.gem){this.ui.gem(this.R.worlds||[]);return true;}this.say(this.t1(166));return true;}

  /* ---------- talking ---------- */
  handle(o){let i=this.handles.indexOf(o);if(i<0){this.handles.push(o);i=this.handles.length-1;}return i+1;}
  talkTo(n){const P=this.P,G=this.G;if(this.conv||n.act==='dying')return false;let slot=n.npc.whoami;if(!slot||!G.conv(slot))slot=256+(n.id-64);
    /* who will not talk, in the second game (UW2.EXE 0x7BA80): "You get no response." (block 7, 1) from one fast asleep (goal 15), and from one
       who hates you or is after you (goal 5, 6 or 9 with you for its target), unless it is marked as a talker all the same (bit 6 of its byte
       0x19) or stands still (goal 10). Patterson always talks. Ours had refused everyone with goal 8 and a target ("You cannot talk to that!",
       seen on DOSBox with Nell and Patterson on their way to the speech; the program says that only of what is not a creature), and so the Bishop
       in the Prison Tower, who sets the whole business with Altara going, never spoke */
    if(G.uw2&&slot!==140){const q=n.npc,on=[5,6,9].includes(q.goal)&&q.gtarg===1||q.attitude===0;if(q.goal===15||on&&q.goal!==10&&!(q.hunger&64)){this.say(G.text.get(7,1));return false;}}
    /* someone with no conversation at all: "You get no response." (block 7, 1) in the second game (DOSBox, the brain creature on level 17) */
    if(!G.conv(slot)){this.say(G.uw2?G.text.get(7,1):G.text.get(7,0)||this.t1(156));return false;}
    if(!G.uw2&&n.npc.attitude===0&&n.npc.goal===5&&n.id!==127){this.say(this.t1(156));return false;}
    this.handles=[];const kids=()=>this.kids(n).filter(k=>!isTrig(k.id)&&!isTrap(k.id)&&this.R.obj.get(k.id)&&k.id!==271);
    const C=this.conv={npc:n,slot,name:G.text.get(7,n.npc.whoami+16)||this.plain(n,1).replace(/^an? /,''),mine:[],theirs:[],barter:false,likes:[],dislikes:[],goods:kids};
    /* what the original puts out in the talker's four trade places: their things after the weapon in their hand (the first
       thing, when it is a weapon), four at most in the first game (seen on DOSBox: Shak keeps his axe back and shows four of his other five) */
    C.wares=(k)=>{let l=kids().filter(o=>o.id<464);if(l.length&&this.R.weapon.has(l[0].id))l=l.slice(1);return l.slice(0,k||(this.G.uw2?6:4));};   /* the second game has six places a side */
    /* The bargain, as both programs strike it (UW2.EXE 0x77CCF, 0x78D32, 0x792EB, 0x79355, 0x79B5E, 0x7917B, 0x78EDD; the first game's setting-up at
       0x6A875 has the same numbers). Each trader has, from bytes 13 and 14 of its table row, each bent a little one way or the other and the same
       every time you talk: the gain it wants in hundredths (less twice your charm), its patience (more by half your charm) and how wrong it is about
       what things are worth. A thing is worth its value x how many x its condition / 64, at least 1; to them half as much again if they like its kind, nothing if they do not */
    const raw=this.craw(n)||[],cut=Math.trunc,skew=(v,lo,hi,r)=>v+cut(v*(lo+Math.floor(r*(hi-lo)))/100),sd=k=>{const q=Math.sin((n.i||n.id)*12.9898+k*78.233+this.no)*43758.5453;return q-Math.floor(q);},ch=P.skills.charm|0;
    const B={greed:skew(((raw[14]|0)&15)*6,-25,25,sd(1))-2*ch,patience:skew((raw[14]|0)>>4,-20,100,sd(2))+(ch>>1),wrong:skew((15-((raw[13]|0)>>4))*6,-25,50,sd(3)),last:0,extra:0};C.bargain=B;
    const inl=(l,o)=>l.some(v=>v===o.id||v===1000+(o.id>>4)),err=new Map(),unit=(o,ofYours)=>{let v=(this.G.com[o.id]||{}).value|0;if(ofYours){if(!v||inl(C.dislikes,o))return 0;if(inl(C.likes,o))v=v*3>>1;}v*=this.count(o);const q=o.id===160?63:o.quality&63;return v<=0?v:q?Math.max(1,v*q>>6):0;},
      sum=(l,ofYours,wrong)=>l.reduce((t,o)=>{if(!err.has(o))err.set(o,Math.random());return t+skew(unit(o,ofYours),-wrong,wrong,err.get(o));},0),gain=(a,b)=>b>0?cut((a-b)*100/b):100;

    const give=(o)=>{const i=n.kids.indexOf(o);if(i>=0)n.kids.splice(i,1);C.theirs=C.theirs.filter(k=>k!==o);if(this.load()+this.mass(o)>P.maxload){this.put(o,P.x,P.y,P.z);return 2;}this.give(o);return 1;};
    const list=a=>{const l=[];const m=this.convMem;return l;};
    const VARS={play_hunger:()=>P.hunger,play_health:()=>P.hp,play_hp:()=>P.hp,play_arms:()=>0,play_power:()=>P.str,play_mana:()=>P.mana,play_level:()=>P.level,new_player_exp:()=>0,play_name:()=>P.name,play_poison:()=>P.poison,play_drawn:()=>P.drawn?1:0,play_sex:()=>P.female?1:0,
      npc_xhome:()=>n.npc.xhome,npc_yhome:()=>n.npc.yhome,npc_whoami:()=>n.npc.whoami,npc_hunger:()=>n.npc.hunger,npc_health:()=>n.npc.hp,npc_hp:()=>n.npc.hp,npc_arms:()=>0,npc_power:()=>(this.R.mon.get(n.id)||{}).strength||0,npc_goal:()=>n.npc.goal,npc_attitude:()=>n.npc.attitude,npc_gtarg:()=>n.npc.gtarg,npc_talkedto:()=>n.npc.talked,npc_level:()=>n.npc.level,npc_name:()=>C.name,
      dungeon_level:()=>this.no+1,riddlecounter:()=>P.riddle||0,game_time:()=>Math.floor(P.time),game_days:()=>Math.floor(P.time/1440),game_mins:()=>Math.floor(P.time%1440)};
    const self=this,host={globals:s=>P.globals[s],keep:(s,m)=>{P.globals[s]=m;},getVar:v=>VARS[v]?VARS[v]():0,female:()=>P.female,log:m=>this.ui.log(m),count:o=>this.count(o),handle:o=>this.handle(o),offered:()=>C.mine,
      setVar(v,x){const a={npc_goal:'goal',npc_attitude:'attitude',npc_gtarg:'gtarg',npc_xhome:'xhome',npc_yhome:'yhome'}[v];if(a)n.npc[a]=x;else if(v==='npc_talkedto')n.npc.talked=1;else if(v==='npc_hp'&&x>0)n.npc.hp=x;else if(v==='new_player_exp'){if(x)self.gain(x);}else if(v==='riddlecounter')P.riddle=x;else if(v==='play_hunger')P.hunger=clamp(x,0,255);else if(v==='play_hp'&&x>0&&x<=P.maxhp)P.hp=x;else if(v==='play_mana'&&x>=0)P.mana=Math.min(P.maxmana,x);else if(v==='play_poison')P.poison=Math.max(0,x);},
      giveToNpc(l,q){let ok=false;for(const h of l){const o=self.handles[h-1];if(!o)continue;const it=q>0&&self.count(o)>q?self.split(o,q):o;C.mine=C.mine.filter(k=>k!==it);if(self.remove(it)||it!==o){self.kids(n).push(it);ok=true;}else if(n.kids.includes(o))ok=true;}self.ui.changed('barter');return ok;},
      /* your own view of it: wrong by 50 less one and a half times your appraising, in the game's own words (block 7, 2-16) */
      likes(l,d){C.likes=l;C.dislikes=d;},
      judge(){const A=P.skills.appraise|0,w=50-cut(A*45/30),b=sum(C.theirs,false,w)+B.extra,g=-gain(sum(C.mine,false,w),b),how=A<6?0:A<12?1:A<18?2:A<24?3:4,v=-g,k=v>50?0:v>35?1:v>25?2:v>10?3:v>-10?4:v>-25?5:v>-35?6:v>-50?7:8;return G.text.get(7,3+how)+G.text.get(7,2)+G.text.get(7,8+k);},
      /* the line to say, by its place among the talk's five: 1 nothing there to trade, 2 out of patience, 3 worse than before, 4 not enough, 5 done */
      offer(){if(B.patience<0)return {line:2};if(!C.mine.length||!C.theirs.length)return {line:1};const g=gain(sum(C.mine,true,B.wrong),sum(C.theirs,false,B.wrong));
        if(g>=B.greed){for(const o of C.mine.slice()){self.remove(o);self.kids(n).push(o);}C.mine=[];for(const o of C.theirs.slice())give(o);C.theirs=[];self.ui.changed('barter');return {ok:true,line:5};}
        let line=0;if(B.last||g*2>=B.greed){if(g<B.last){line=3;B.patience-=2;}else if(cut((B.greed-B.last)*3/2)>B.greed-g){line=4;B.patience--;}}else{line=4;B.patience--;}B.last=g;return {line};},
      /* a demand: your level, a drawn weapon, a sixth of your charm and how whole you are, against its own boldness, mood, health and a tenth of what
         you ask for. Too weak, and it attacks. 1 refused, 2 given, 3 nothing asked for */
      demand(){const less=()=>{if(n.npc.attitude>1)n.npc.attitude--;};if(!C.theirs.length){less();return {line:3};}const mx=raw[4]|0,whole=(hp,m)=>m>0?2-cut((m-hp)*2/m):1;
        const mine=(P.level|0)+(P.drawn?1:0)+whole(P.hp,P.maxhp)+cut(ch/6);let its=((raw[13]|0)&15)+(n.npc.hunger&64?-1:n.npc.attitude<2?1:0)+whole(n.npc.hp,mx)+cut(sum(C.theirs,false,B.wrong)/10);if(G.uw2&&(self.no===8||self.no===16))its=cut(its*3/2);
        if(mine>its){for(const o of C.theirs.slice())give(o);C.theirs=[];less();self.ui.changed('barter');return {ok:true,line:2};}n.npc.goal=5;n.npc.gtarg=1;n.npc.attitude=0;return {line:1};},
      call(f,a){const H=i=>self.handles[i-1],match=(o,id)=>o.id===id||(id>=1000&&(o.id>>4)===id-1000);
        switch(f){
          case 'get_quest':return P.quest[a[0]]|0;case 'set_quest':P.quest[a[1]]=a[0];return 0;
          case 'x_skills':{const uw2=self.G.uw2,s=self.R.skills[a[1]];/* 0 to 30 sets it, 9999 only asks, 10000 advances it (Ranthru); in the second game 10001 is a lesson: it takes a skill
               point, and 0 comes back if you have none or it did not rise (UW.EXE 0x69B53, UW2.EXE 0x76EBB). a[1] -1, -2, -3: a whole group */
            const v=a[0];if(uw2&&v>10000){if((P.points|0)<=0)return 0;const K=self.R.skills.map(x=>x.id),l=a[1]>=0?(self.advance(K[a[1]])?[1]:[]):self.advanceSome(a[1]===-1?K.slice(0,7):a[1]===-2?K.slice(7,10):K.slice(10,20));self.derive();self.ui.changed('stats');if(!l.length)return 0;P.points--;return 1;}
            if(!s)return 0;if(v===10000)self.advance(s.id);else if(v>=0&&v<=30)P.skills[s.id]=v;self.derive();self.ui.changed('stats');return P.skills[s.id]|0;}
          case 'x_traps':if(self.G.uw2){if(a[0]>=0&&a[0]<1024)self.storySet(a[1],2,a[0]);return self.storyGet(a[1]);}if(a[0]>=0&&a[0]<=63)P.vars[a[1]]=a[0];return P.vars[a[1]]|0;
          case 'x_clock':if(a[0]>=0&&a[0]<10000)P.xclock[a[1]]=a[0];return P.xclock[a[1]]|0;
          case 'x_exp':self.gain(a[0]);return 0;
          case 'take_from_npc':{let r=1,any=0;for(const o of kids())if(match(o,a[0])){any=1;if(give(o)===2)r=2;if(a[0]<1000)break;}return any?r:1;}
          case 'take_id_from_npc':{const o=H(a[0]);return o?give(o):1;}
          case 'take_from_npc_inv':{const o=kids()[0];return o?self.handle(o):0;}
          case 'find_inv':{const l=a[0]?self.all():kids(),o=l.find(k=>match(k,a[1]));return o?self.handle(o):0;}
          case 'find_barter':{const o=C.mine.find(k=>match(k,a[0]));return o?self.handle(o):0;}
          case 'count_inv':{const o=H(a[0]);return o?self.count(o):0;}
          case 'do_inv_create':{const o=self.make(a[0]);self.kids(n).push(o);return self.handle(o);}
          case 'do_inv_delete':{const k=self.kids(n),i=k.findIndex(o=>match(o,a[0]));if(i>=0)k.splice(i,1);return 0;}
          case 'check_inv_quality':{const o=H(a[0]);return o?o.quality:0;}case 'set_inv_quality':{const o=H(a[1]);if(o)o.quality=a[0]&63;return 0;}
          case 'identify_inv':{const o=H(a[3]);return o?unit(o,false):0;}
          case 'x_obj_stuff':{/* (UW.EXE 0x6A0CA, UW2.EXE 0x7758E) a[7] 1 sets what is not -1, a[7] 0 fills in what is not -1 with what the thing has
               (put by conv.js back where the talk keeps it): quality, the two bits under it in the first word, link, flags, owner, heading */
            const o=H(a[8]);if(!o)return 0;const K=['quality',null,null,'link',null,'owner','heading'];
            if(a[7]){if(a[0]!==-1)o.quality=a[0]&63;if(a[1]!==-1)o.flags=o.flags&6|a[1]&1;if(a[2]!==-1)o.flags=o.flags&5|(a[2]&1)<<1;if(a[3]!==-1){o.link=(a[3]|(self.G.uw2?0:512))&1023;if(o.link>=512)o.isq=1;}
              if(a[4]!==-1){o.flags=a[4]&7;o.enchant=a[4]>>3&1;}if(a[5]!==-1)o.owner=a[5]&63;if(a[6]!==-1)o.heading=a[6]&7;return 0;}
            return {put:a.slice(0,7).map((v,i)=>v===-1?null:K[i]?o[K[i]]|0:i===4?o.flags&7|(o.enchant?8:0):i===1?(o.flags&1)<<9:(o.flags>>1&1)<<10)};}
          case 'place_object':{const o=H(a[2]);if(o){const i=n.kids.indexOf(o);if(i>=0)n.kids.splice(i,1);self.put(o,a[1]+.5,a[0]+.5,self.w.floorH(a[1]+.5,a[0]+.5));}return 0;}
          case 'gronk_door':{const t=self.L.tiles[a[1]*64+a[2]],dr=t&&t.list.find(k=>isDoor(k.id));if(dr){const l=self.kids(dr).find(k=>k.id===271);if(l)l.flags&=~1;self.setDoor(dr,!a[0]);}return dr?1:0;}
          case 'set_attitude':for(const k of self.npcs())if(k.npc.whoami===a[1]){k.npc.attitude=a[0]&3;}return 0;
          case 'set_race_attitude':{const rc=(self.R.mon.get(n.id)||{}).race;for(const k of self.npcs())if((self.R.mon.get(k.id)||{}).race===rc&&Math.hypot(k.fx-(n.fx||P.x),k.fy-(n.fy||P.y))<12)k.npc.attitude=a[0]&3;n.npc.attitude=a[0]&3;return 0;}
          case 'set_likes_dislikes':return 0;
          case 'setup_to_barter':C.barter=true;self.ui.changed('barter');return 0;
          case 'end_barter':case 'do_decline':C.mine=[];C.theirs=[];self.ui.changed('barter');return 0;
          case 'remove_talker':C.leave=true;return 0;
          case 'teleport_talker':if(n.fx!==undefined){self.lift(n);self.put(n,a[1]+.5,a[0]+.5,self.w.floorH(a[1]+.5,a[0]+.5));}return 0;
          case 'teleport_player':C.go=[a[0],a[2],a[1]];return 1;
          case 'transform_talker':if(a[3]>=0)n.id=64+(a[3]&63);if(a[2]>=0)n.npc.whoami=a[2];self.ui.changed('things');return 0;
          case 'switch_pic':C.face=a[0];C.name=G.text.get(7,a[0]+16)||C.name;return 0;
          case 'give_all_stuff':{for(const o of kids())give(o);return 1;}
          case 'babl_hack':return self.G.uw2?self.pitTalk(C,a):0;
          case 'x_obj_pos':case 'add_event':case 'gronk_trigger':case 'set_sequence':self.ui.log('talk: '+f+'('+a.join(', ')+') does nothing yet');return 0;}
        self.ui.log('talk: '+f+' does nothing yet');return 0;}};
    C.host=host;C.run=talk(G,slot,host);this.ui.talk(C);return true;}
  /* the page asks for the next line; answer is the picked choice or typed words */
  talkStep(answer){const C=this.conv;if(!C)return null;const r=C.run.next(answer);if(!r.done)return r.value;this.endTalk();return null;}
  endTalk(){const C=this.conv,P=this.P;if(!C)return;this.conv=null;const n=C.npc;n.npc.talked=1;if(C.leave)this.lift(n);if(C.arena)P.arena=C.arena;if(n.npc.attitude===0&&n.npc.goal!==5&&n.id!==127)n.npc.goal=5;this.ui.changed('stats');this.lastTalker=n;if(C.go)this.enter(C.go[0]?C.go[0]-1:this.no,C.go[1]+.5,C.go[2]+.5);if(this.G.uw2)this.scdRun(1);this.lastTalker=null;
    /* the second game's quest 143 names a film to play when a talk ends, as its number + 1 (the film's octal file name read as a
       number): Lord British's first talk sets 33 (CS040, the Guardian after the speech), Nystul's last talk 3 (CS002, the ending,
       read from his script and seen on DOSBox); it is cleared once played */
    if(this.G.uw2&&(P.quest[143]|0)>0){const n=(P.quest[143]|0)-1;P.quest[143]=0;const name=n.toString(8).padStart(3,'0'),F=this.R.films||{};
      if(name===String(F.ending))this.ui.ending('win');else this.ui.film([name]);}}

  /* ---------- time ---------- */
  /* the silver seed: planted on open ground it grows into a tree you come back to if you die */
  plant(o){const P=this.P;if(this.G.uw2)return false;const x=P.x+Math.sin(P.yaw)*.5,y=P.y+Math.cos(P.yaw)*.5,lq=this.liquid(x,y),t=this.tile(x,y);
    if(!t||t.type!==1&&!(t.type>=2&&t.type<=5)||lq||Math.abs(this.w.floorH(x,y)-P.z)>.3){this.say(this.t1(10));return true;}
    if(P.sapling){const L=this.level(P.sapling.no),tl=L&&L.tiles[Math.floor(P.sapling.y)*64+Math.floor(P.sapling.x)];if(tl){const k=tl.list.findIndex(q=>q.id===458);if(k>=0)tl.list.splice(k,1);}}
    this.consume(o);const tree=this.make(458);this.put(tree,x,y,this.w.floorH(x,y));P.sapling={no:this.no,x,y};this.say(this.t1(12));this.ui.changed('things');return true;}
  pickTree(o){const P=this.P;this.lift(o);P.sapling=null;this.give(this.make(290));this.say(this.t1(9));return true;}
  condition(){const P=this.P,uw2=this.G.uw2,h=(uw2?117:104)+clamp(Math.floor(P.hunger/30),0,8),f=(uw2?131:118)-clamp(Math.floor(P.fatigue/23),0,5),hr=Math.floor(P.time%1440/120),d=Math.floor(P.time/1440);
    return [this.t1(uw2?68:64)+' '+this.t1(h)+(uw2?' and ':' and ')+this.t1(f)+'.',uw2?'':this.t1(65)+' '+this.t1(411+this.no)+' '+this.t1(66),this.t1(uw2?69:67)+' '+this.t1(411+Math.min(d,60))+' '+this.t1(uw2?70:68),this.t1(uw2?72:70)+' '+this.t1((uw2?84:71)+hr)+'.',P.poison?this.t1(uw2?104:91)+' '+this.t1((uw2?97:84)+clamp(Math.floor(P.poison/4),0,4))+' '+this.t1(uw2?105:92):''].filter(Boolean).join('\n');}
  /* as in the original, a light only shines from a hand or a shoulder; one put away in the pack goes out */
  light(){let b=0;for(const s of LIGHT_SLOTS){const o=this.P.wear[s],l=o&&this.R.light.get(o.id);if(l&&l.on)b=Math.max(b,l.brightness);}return clamp(Math.max(b,this.on('light')),0,7);}
  douse(){const held=new Set(LIGHT_SLOTS.map(s=>this.P.wear[s]).filter(Boolean));let n=0;const walk=l=>{for(const o of l){const L=this.R.light.get(o.id);if(L&&L.on&&!held.has(o)){o.id=L.other;n++;}if(o.kids)walk(o.kids);}};walk(this.P.pack);for(const s of WEAR){const o=this.P.wear[s];if(o&&!held.has(o)){const L=this.R.light.get(o.id);if(L&&L.on){o.id=L.other;n++;}}}if(n)this.ui.changed('inv');return n;}
  mark(x,y){const k=this.no,s=this.P.seen[k]||(this.P.seen[k]={});s[y*64+x]=1;}
  see(){const P=this.P,seen=P.seen[this.no]||{};let fresh=0;const X=Math.floor(P.x),Y=Math.floor(P.y);for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const t=this.w.tile(X+i,Y+j);if(t&&t.type&&(Math.abs(i)+Math.abs(j)<2||this.w.clear(P.x,P.y,P.z+.6,X+i+.5,Y+j+.5,Math.max(this.w.floorH(X+i+.5,Y+j+.5)+.3,P.z+.3),(x,y)=>this.boxes(x,y)))){if(!seen[(Y+j)*64+X+i])fresh++;this.mark(X+i,Y+j);}}
    /* squares seen for the first time are worth experience: so many at once x the level's number / 10, the rest dropped (the second game: the world's number); none in the
       first game's Void (UW.EXE 0x21400, UW2.EXE 0x22BFC; the program counts by the picture drawn, ours by this look round) */
    if(fresh&&P.level<16&&(this.G.uw2||this.no!==8))this.gain(Math.floor(fresh*(this.G.uw2?((this.no+1)>>3)+1:this.no+1)/10));}

  /* one step of play. inp: {fwd, side, turn, run, jump, up, down} each -1..1 or true */
  step(dt,inp){const P=this.P,M=this.R.movement;if(!P||P.dead||this.conv)return;dt=Math.min(dt,.05);this.clock+=dt;if(this.castWait>0)this.castWait-=dt;this.noiseStep(dt);
    P.time+=dt/60;                                         /* the game's clock keeps real time: 256 of its parts a second, 3600 x 256 to an hour (UW.EXE 0x82030) */
    /* In water you swim, but, as in the original, only once you have moved there: a game loaded (or a player put) in water
       stands upright at the usual eye height until the first step (seen on DOSBox in the first level's water channel). */
    const boxes=(x,y)=>this.boxes(x,y).concat(this.bodies(x,y)),lq=P.z<=this.w.floorH(P.x,P.y)+.03?this.liquid(P.x,P.y):'',swim=lq==='water'&&!this.on('water_walk')&&(!!P.swimming||!!this.movedLast),fly=this.on('fly'),lev=fly||this.on('levitate');
    P.swimming=swim;P.yaw=(P.yaw+(inp.turn||0)*M.turn*dt+TAU)%TAU;
    const walking=inp.walk||(inp.run===false);/* how fast you go by what you are in (UW.EXE 0x1D3DC and the seven bytes at DS:D4; UW2.EXE the same with its own): tenths of a run in water 3, in lava 5 (7 in the
       second game), and in the air flying 7, levitating 1 and falling slowly 2 */
    const W=M.parts||{},hot=lq==='lava'&&!lev;let sp=(swim?M.run*(W.water??.3):(walking?M.walk:M.run)*(hot?W.lava??.5:P.air&&fly?W.fly??.7:P.air&&lev?W.levitate??.1:P.air&&this.on('slow_fall')?W.slow_fall??.2:1))*(this.on('speed')?1.5:1);if(this.load()>P.maxload*.9)sp*=.7;let f=inp.fwd||0,s=inp.side||0;const l=Math.hypot(f,s);if(l>1){f/=l;s/=l;}if(f<0)f*=Math.min(1,(M.back||M.run*.6)/(walking&&!swim?M.walk:M.run));   /* the same share of your speed backwards whatever you are in */
    if(P.stun>0){P.stun-=dt;f=s=0;}
    if(this.pendTp&&(f||s)){const [o,x,y]=this.pendTp;this.pendTp=null;this.trap(o,x,y,null,0);if(this.teleporting){this.teleporting=false;return;}}
    const want={x:(Math.sin(P.yaw)*f+Math.cos(P.yaw)*s)*sp,y:(Math.cos(P.yaw)*f-Math.sin(P.yaw)*s)*sp},g=P.air&&!lev?2.2:lq==='ice'?1.5:14;P.vx=(P.vx||0)+(want.x-(P.vx||0))*Math.min(1,g*dt);P.vy=(P.vy||0)+(want.y-(P.vy||0))*Math.min(1,g*dt);
    const ox=P.x,oy=P.y,slow=walking&&!P.air&&!lev&&l>0,p={x:P.x,y:P.y,z:P.z};
    const mv=()=>this.w.move(p,P.vx*dt,P.vy*dt,M.body_radius,M.body_height,P.air?.12:M.step_up,boxes);mv();
    /* walking slowly you stop at a ledge, as in the game; running takes you over */
    if(slow&&p.floor!==undefined&&p.floor<P.z-.55&&!swim){p.x=ox;p.y=oy;p.floor=undefined;P.vx=P.vy=0;}
    P.x=p.x;P.y=p.y;const fl=this.w.stand(P.x,P.y,P.z,M.body_radius,M.body_height,P.air?.12:M.step_up,boxes(P.x,P.y))??this.w.floorH(P.x,P.y);
    if(lev){P.vz=((inp.up||inp.jump?1:0)-(inp.down?1:0))*1.4;P.z=clamp(P.z+P.vz*dt,fl,TOP-M.body_height);P.air=P.z>fl+.02;}
    else{if(inp.jump&&!P.air&&!swim){P.vz=M.jump*(this.on('leap')?1.45:1);P.air=true;}
      if(P.air||P.z>fl+.02){const sl=this.on('slow_fall');P.air=true;P.vz-=(sl?2:M.gravity)*dt;if(sl)P.vz=Math.max(P.vz,-1);const nz=P.z+P.vz*dt;if(P.vz>0&&this.w.stand(P.x,P.y,nz,M.body_radius,M.body_height,.05,boxes(P.x,P.y))===null)P.vz=0;else P.z=nz;
        if(P.z<=fl){const v=-P.vz;P.z=fl;P.vz=0;P.air=false;const lq2=this.liquid(P.x,P.y);if(lq2==='water'&&v>2)this.ui.fx('splash',P.x,P.y,P.z);else if(v>5.2){const d=Math.round((v-5.2)*7-P.skills.acrobat/3);if(d>0)this.hurt(d,'fall');}else if(v>1.5)this.ui.sound('land');}}
      else{P.z+=(fl-P.z)*Math.min(1,16*dt);if(Math.abs(fl-P.z)<.004)P.z=fl;}}
    this.movedLast=Math.hypot(P.x-ox,P.y-oy)>1e-4;if(this.movedLast&&this.picHold&&this.picHold.size){this.picHold.clear();this.ui.changed('things');}P.walk=(P.walk||0)+Math.hypot(P.x-ox,P.y-oy);if(!P.air&&Math.floor(P.walk/.75)!==this.foot){this.foot=Math.floor(P.walk/.75);if(l>0)this.ui.sound(swim?'swim':'step');}
    if(lq==='lava'&&!lev&&this.G.uw2&&P.xclock[3]===3){P.xclock[3]=4;this.say(this.t1(334));}   /* the oily mud bakes on (UW2.EXE 0x3332A) */
    /* lava: one picture drawn in five takes one point, as fire does, unless you wear the dragon skin boots (UW.EXE 0x315EC, UW2.EXE 0x332F5). By the picture, so the
       original's depends on the computer; ours takes sixteen pictures a second */
    if(lq==='lava'&&!lev){this.lavaT=(this.lavaT||0)+dt;while(this.lavaT>=1/16){this.lavaT-=1/16;const b=P.wear.feet;if(rnd(5)===0&&!(b&&b.id===47)&&!this.on('fireproof')&&!P.dead)this.hurt(1,'lava',true);}}
    /* the count of how worn out swimming has made you starts at 96 in the water, and is 16 out of it (UW.EXE 0x1C5DD) */if(swim){if(!this.wasSwim)P.swim=0x60;}else P.swim=0x10;this.wasSwim=swim;
    const k=Math.floor(P.y)*64+Math.floor(P.x);if(k!==this.lastTile){const was=this.lastTile;this.lastTile=k;this.see();if(this.G.uw2&&was>=0)this.leave(was);this.tread(k);}
    /* a move trigger at the bottom of a pit (the first level's way down at 47, 53): the square is entered at the top, out of the
       trigger's height, so it goes off as you fall past its height (in the original you fall into the pit and arrive on level 2, unhurt) */
    else if(this.missed===k){this.missed=-1;this.tread(k);}
    if(this.G.uw2)this.timers(dt);else if(l>0)this.push(dt);
    if(this.frozen>0)this.frozen-=dt;else{this.stepNpcs(dt);}
    this.stepShots(dt);this.slowTick(dt);}
  /* creatures get in the way */
  bodies(x,y){const out=[];for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const t=this.w.tile(x+i,y+j);if(!t)continue;for(const o of t.list)if(o.npc&&o.act!=='dying'&&Math.hypot(o.fx-this.P.x,o.fy-this.P.y)>.2)out.push({x0:o.fx-.12,x1:o.fx+.12,y0:o.fy-.12,y1:o.fy+.12,z0:o.fz,z1:o.fz+Z((this.R.obj.get(o.id)||{height:20}).height),o});}return out;}
  tread(k){const t=this.L.tiles[k],P=this.P;for(const o of t.list.slice()){if(![416,432,422,438,420,436].includes(o.id))continue;if([420,436].includes(o.id)&&P.air)continue;if(Math.abs(Z(o.z)-P.z)>1.3){if(Z(o.z)<P.z)this.missed=k;continue;}
      this.trigger(o,o);if(!(o.flags&2)){const i=t.list.indexOf(o);if(i>=0)t.list.splice(i,1);}if(this.teleporting){this.teleporting=false;return;}}}
  /* the second game's exit and pressure-release triggers go off when you step off their square */
  leave(k){const t=this.L.tiles[k],P=this.P;if(!t)return;for(const o of t.list.slice()){if(![423,439,421,437].includes(o.id))continue;if(Math.abs(Z(o.z)-P.z)>1.3)continue;
      this.trigger(o,o);if(!(o.flags&2)){const i=t.list.indexOf(o);if(i>=0)t.list.splice(i,1);}if(this.teleporting){this.teleporting=false;return;}}}
  /* Timer triggers, the second game (UW2.EXE 0x37D39, called from the frame routine at 0x32CB5 with the clock's quarter seconds): one count for the whole game,
     0 to 127 and round again; a timer goes off each time the count passes a multiple of its height + 1, and only while you are under 8 squares from it both ways.
     Checked on DOSBox: the sixteen moving floors of level 3 stood as this says after 40 and 92 seconds, and did not move with you far off */
  timers(dt){const L=this.L;if(!L.timers){L.timers=[];for(let i=0;i<4096;i++)for(const o of L.tiles[i].list)if(o.id===425||o.id===441)L.timers.push(o);}
    this.tmAcc=(this.tmAcc||0)+dt;while(this.tmAcc>=.25){this.tmAcc-=.25;const c=this.tmC|0;this.tmC=(c+1)&127;if(this.on('freeze_time'))continue;const X=Math.floor(this.P.x),Y=Math.floor(this.P.y);
      for(const o of L.timers){if(o.gone||!(o.flags&2)||Math.abs(o.tx-X)>=8||Math.abs(o.ty-Y)>=8)continue;const p=(o.z&127)+1;if(Math.floor((c+1)/p)>Math.floor(c/p)){this.trigger(o,o);if(this.teleporting){this.teleporting=false;return;}}}}}
  /* stairs in the second game are a picture on a wall: the trigger sits in the solid square behind it and goes off when you walk into it */
  push(dt){if((this.pushWait=(this.pushWait||0)-dt)>0)return;const P=this.P,X=Math.floor(P.x),Y=Math.floor(P.y);
    for(const [i,j] of [[0,1],[0,-1],[1,0],[-1,0]]){const t=this.w.tile(X+i,Y+j);if(!t||t.type)continue;if((i?(i>0?X+1-P.x:P.x-X):(j>0?Y+1-P.y:P.y-Y))>.24||(Math.sin(P.yaw)*i+Math.cos(P.yaw)*j)<.35)continue;
      for(const o of t.list.slice())if([416,432].includes(o.id)&&Math.abs(Z(o.z)-P.z)<1){this.pushWait=1.5;this.trigger(o,o);this.teleporting=false;return;}}}
  slowTick(dt){this.slow=(this.slow||0)+dt;if(this.slow<1)return;this.slow-=1;const P=this.P;
    for(const s of P.spells)s.left-=1;const n=P.spells.length;P.spells=P.spells.filter(s=>s.left>0);if(P.spells.length!==n)this.ui.changed('spells');
    this.douse();this.sec20=(this.sec20||0)+1;if(this.sec20>=(this.G.uw2?20:21)){this.sec20=0;this.turn20();}
    this.ui.changed('stats');}

  /* ---------- creatures ---------- */
  stepNpcs(dt){const P=this.P,C=this.R.combat;
    for(const n of this.npcs()){const m=this.R.mon.get(n.id);n.t+=dt;if(n.hurt>0)n.hurt-=dt;
      if(n.act==='dying'){if(n.t>1.1)this.bury(n);continue;}
      const d=this.dist(n);if(!m||d>14)continue;if(n.cool>0)n.cool-=dt;
      if(n.poisoned>0){n.poisonT=(n.poisonT||0)+dt;if(n.poisonT>1.5){n.poisonT=0;n.poisoned-=2;this.wound(n,3);if(n.act==='dying')continue;}}
      if(n.npc.goal===15&&!(n.held>0))n.npc.goal=2;   /* no longer held: it wanders */
      if(n.held>0){n.held-=dt;n.act='idle';continue;}
      if(n.swing!==undefined){n.tick=(n.tick||0)+dt;while(n.tick>=C.creature_tick&&n.swing!==undefined){n.tick-=C.creature_tick;this.fightTick(n,m);}this.fightMove(n,m,dt);/* it keeps the walk its last fighting step set all through the swing (see fightMotion) */if(n.swing!==undefined||n.t<.7)continue;n.act='ready';n.t=0;}   /* a swing under way runs to its blow (first game) */
      if(n.cast){n.tick=(n.tick||0)+dt;while(n.tick>=C.creature_tick&&n.cast){n.tick-=C.creature_tick;this.castTick(n,m);}if(n.cast)continue;}   /* a spell or throw under way runs on wherever you go (UW2.EXE 0x1AE03) */
      if(/^attack/.test(n.act)){if(n.t>.7){n.act='ready';n.t=0;}continue;}
      const hostile=n.npc.attitude===0||n.npc.goal===5||n.npc.goal===9;n.look=(n.look||0)-dt;
      if(n.look<=0&&!(n.hunting>0)&&!(n.hurt>0)){n.look=C.creature_tick;   /* both games: the original's senses, one test a turn (see notice2; UW.EXE has the same test at file offset 0x1A99B) */
        const k=hostile?this.notice2(n):0;n.seen=k===1;if(n.seen){if(!(this.clock-n.nt<5))this.ui.sound('notice',n.fx,n.fy,n.fz);n.nt=this.clock;n.hunting=6;n.lx=P.x;n.ly=P.y;}else if(k===2&&rnd(2)===0){n.wx=P.x;n.wy=P.y;n.wait=4;}}
      /* a creature after you, both games (UW2.EXE the attack goal 0x18ED2; UW.EXE 0x19541): it makes for the square you are in
         (0x190E3), whether it can see you or not, and does not tire. It gives the chase up only by this rule (0x19056): you are
         more than 2 squares from it, it was a wanderer before (its earlier goal, kept in the low four bits of its word 0x0D, is 4:
         the set-goal routine 0x1B88F keeps it), it was not struck from afar (anger), and it is further from its home square
         than twice its roaming distance (whole squares). Then it forgets you and wanders home, and must notice you afresh.
         Before: it gave up 6 s after losing a clear line to you */
      if(n.look<=0){n.look=C.creature_tick;n.seen=hostile&&this.sees(n);n.lx=P.x;n.ly=P.y;if(hostile)n.hunting=6;
        const raw=this.craw(n),hx=n.npc.xhome-Math.floor(n.fx),hy=n.npc.yhome-Math.floor(n.fy),roam=raw?raw[0x1c]>>4:4,g0=n.g0===undefined?n.npc.goal:n.g0;
        if(hostile&&d>2&&!n.far&&n.swing===undefined&&(g0===4||g0===8||n.npc.level===4)&&hx*hx+hy*hy>4*roam*roam){n.hunting=0;n.seen=false;n.hurt=0;n.stand=false;if(n.npc.goal===5&&n.g0!==undefined&&n.g0!==5)n.npc.goal=n.g0;}}
      const sp=m.speed/12*2.5;let tx,ty,go=0,jump=0;
      if(n.scared>0||n.npc.goal===6){if(n.scared>0)n.scared-=dt;tx=n.fx*2-P.x;ty=n.fy*2-P.y;go=1;}
      else if(hostile&&n.hunting>0){const reach=C.creature_reach,face0=n.face;n.face=Math.atan2(P.x-n.fx,P.y-n.fy);
        /* the original measures reach in whole eighths of a square (the two fine places), so ours does: seen on DOSBox under the
           debugger, the level 7 gazer at 39, 2 (fine 4, 2) and you at 39.5, 3.5 are 10 eighths apart, which is NOT under 10, so it
           does not bite; ours' unrounded distance had it at 9.5 and biting */
        const d8=Math.hypot(Math.floor(P.x*8)-Math.floor(n.fx*8),Math.floor(P.y*8)-Math.floor(n.fy*8))/8;
        /* the fighting step, both games (UW.EXE the attack goal 0x19541 and the step 0x197AF; UW2.EXE 0x18ED2, 0x190F7): taken when
           the two are under 10 eighths apart (squared, 0x195EA) OR stand in the same square, and less than a square apart in
           height (z / 8 differing by under 4) unless the creature flies (table byte 0x0A bit 7). See fightMotion for the walk */
        const rw=this.craw(n),ex=Math.floor(P.x*8)-Math.floor(n.fx*8),ey=Math.floor(P.y*8)-Math.floor(n.fy*8),e2=ex*ex+ey*ey,same=Math.floor(P.x)===Math.floor(n.fx)&&Math.floor(P.y)===Math.floor(n.fy);
        if((d8<reach||same)&&((rw&&(rw[0x0a]&0x80))||Math.abs(Math.floor(n.fz*4)-Math.floor(P.z*4))<4)){if(n.seen){n.tick=(n.tick||0)+dt;while(n.tick>=C.creature_tick&&n.swing===undefined){n.tick-=C.creature_tick;this.fightMotion(n,rw,e2);this.fightTick(n,m);}}else n.mvS=0;
          if(n.swing===undefined&&!/^attack/.test(n.act))n.act='ready';this.fightMove(n,m,dt);}
        else{/* out of reach: shoot, cast, or close in (rangedTurn). Standing off, it turns toward you an eighth of a turn each turn
           (UW2.EXE 0x1A435, 0x1A22C) and keeps that heading in eighths (n.h8); a cast or throw that needs a line starts only within
           an eighth of you and leaves along it (release), so it can miss by up to an eighth; walking sets the heading afresh */
          const h8=v=>Math.round(((v%TAU)+TAU)%TAU/(Math.PI/4))&7;if(n.h8===undefined)n.h8=h8(face0===undefined?n.face:face0);
          n.tick=(n.tick||0)+dt;while(n.tick>=C.creature_tick&&!n.cast){n.tick-=C.creature_tick;const df=(h8(n.face)-n.h8+8)&7;if(df)n.h8=(n.h8+(df<=4?1:7))&7;n.stand=this.rangedTurn(n,m);}
          n.mvS=0;if(n.keep===undefined){/* its standing distance is known before its first ranged turn, or it would walk back in for a moment */const kr=this.craw(n);n.keep=kr&&(kr[0x2d]&1)&&!(!this.G.uw2&&this.no===6&&!P.orb&&kr[9]===0x13)?4:1;}if(n.cast||n.stand||(n.keep===4&&d<=4)){if(!n.cast)n.act='ready';n.face=n.h8*Math.PI/4;}else{tx=n.lx;ty=n.ly;go=1;n.h8=undefined;}}}
      else{/* wander (wanderTurn), go to look at a noise, or stand */const still=[0,7,11,12].includes(n.npc.goal)||!m.speed;
        /* goal 1, second game: on the way to its place (the castle's people, special.js 36) */
        if(this.G.uw2&&n.npc.goal===1&&!hostile&&m.speed&&(Math.floor(n.fx)!==n.npc.xhome||Math.floor(n.fy)!==n.npc.yhome)){const p=this.stepTo(n,n.npc.xhome,n.npc.yhome);if(p){tx=p[0];ty=p[1];go=.45;}}
        else if(!still){if(n.wx!==undefined){n.wait=(n.wait||0)-dt;if(n.wait<=0||Math.hypot(n.wx-n.fx,n.wy-n.fy)<=.3)n.wx=undefined;else{tx=n.wx;ty=n.wy;go=.45;}}
          else{n.wt=(n.wt||0)-dt;if(n.wt<=0)this.wanderTurn(n,hostile);if(n.wgo){tx=n.fx+Math.sin(n.wh)*2;ty=n.fy+Math.cos(n.wh)*2;go=.45;}else if(n.wh!==undefined)n.face=n.wh;}}}
      if(go){const a=Math.atan2(tx-n.fx,ty-n.fy)+(n.dizzy>0?(n.dizzy-=dt,Math.sin(n.t*3)*1.5):0)+(n.side||0),st=jump||sp*go*dt;n.face=a;const q={x:n.fx,y:n.fy,z:n.fz},fly=m.kind==='flying'||m.kind==='ethereal';
        const solids=(x,y)=>this.boxes(x,y).concat(this.near2(n,x,y));const before=q.x*1e3+q.y;let ok=this.w.move(q,Math.sin(a)*st,Math.cos(a)*st,.16,Math.min(.6,Z((this.R.obj.get(n.id)||{height:16}).height)),fly?1:.3,solids);
        const lq=ok?this.liquid(q.x,q.y):'';if(ok&&((m.kind==='swimming')!==(lq==='water'))&&!fly&&m.kind!=='ethereal')ok=false;if(ok&&lq==='lava'&&!/fire|golem/.test(m.name)&&!fly)ok=false;if(ok&&q.floor<n.fz-.6&&!fly&&!(n.hunting>0))ok=false;
        if(ok){this.moveNpc(n,q.x,q.y,q.floor);n.act='walk';n.stuck=0;if(n.side)n.side*=.96;}
        else{n.act=hostile&&n.hunting>0?'ready':'idle';n.stuck=(n.stuck||0)+1;n.bump=1;if(n.hunting>0)n.side=(n.stuck%2?1:-1)*(.8+Math.random());n.wx=undefined;const dr=hostile&&n.hunting>0&&m.intelligence>6&&this.boxes(q.x,q.y).find(b=>isDoor(b.o.id)&&b.o.id<326&&Math.hypot(b.o.tx+.5-n.fx,b.o.ty+.5-n.fy)<1.1);if(dr&&!(this.kids(dr.o).find(k=>k.id===271&&(k.flags&1)))&&!(dr.o.owner&2))this.setDoor(dr.o,true);}}
      else if(!/^attack|ready|cast|shoot/.test(n.act)||!(n.hunting>0))n.act='idle';
      const fly=m.kind==='flying',fh=this.w.floorH(n.fx,n.fy);let f=fh;/* a flier keeps the height it has (the brain creature on level 17 of the second game stays at z 48, 24 over its floor, seen in saves on DOSBox; ours held all fliers at 0.45); after you it keeps 14 z units above you (UW.EXE 0x19999). Ours' gentle bob is Rabblings only */if(fly||m.kind==='ethereal'){if(n.hov===undefined)n.hov=n.fz-fh>=.2?Math.min(n.fz-fh,3):fly?.45:0;if(n.hov>0)f=(n.hunting>0?Math.max(fh,this.P.z+14/32):fh+n.hov)+(this.ui.classic&&this.ui.classic()?0:Math.sin(n.t*2)*.08);}   /* an ethereal one (the brain creature) too, when its record has it off the floor */const br=this.boxes(n.fx,n.fy).find(b=>b.bridge&&Math.floor(n.fx)===b.x0&&Math.floor(n.fy)===b.y0&&b.z1<=n.fz+.3);const aim=br?Math.max(f,b2(br)):f;n.fz+=clamp(aim-n.fz,-4*dt,3*dt);}}
  /* the next spot on the way to a square: the shortest way over the open squares, one height step at a time, shut doors that are not locked
     opened on coming to them; worked out afresh when the place changes or the way is blocked. null: there is no way, or it is there (ours:
     the program's own way-finding was not followed) */
  stepTo(n,X,Y){const x0=Math.floor(n.fx),y0=Math.floor(n.fy),to=Y*64+X,at=y0*64+x0;if(!n.way||n.way.to!==to||(n.stuck|0)>40||!n.way.on.has(at)){n.stuck=0;
      const from=new Map([[to,-1]]),q=[to],W=this.w;for(let h=0;h<q.length&&!from.has(at);h++){const k=q[h],x=k&63,y=k>>6,a=W.tile(x,y);for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){const i=x+dx,j=y+dy,b=W.tile(i,j),c=j*64+i;if(i<0||j<0||i>63||j>63||!b||!b.type||from.has(c)||Math.abs(b.floor-a.floor)>1||this.liquid(i+.5,j+.5))continue;
          const dr=b.list.find(o=>isDoor(o.id)&&o.id<328);if(dr&&this.kids(dr).some(o=>o.id===271&&(o.flags&1)))continue;from.set(c,k);q.push(c);}}
      n.way={to,on:from};}
    const k=n.way.on.get(at);if(k===undefined||k<0)return null;const x=k&63,y=k>>6;for(const t of [this.L.tiles[at],this.L.tiles[k]]){const dr=t.list.find(o=>isDoor(o.id)&&o.id<328);if(dr&&!this.kids(dr).some(o=>o.id===271&&(o.flags&1)))this.setDoor(dr,true);}
    return [x+.5,y+.5];}
  /* how a creature moves while it fights, both games (UW.EXE 0x19814-0x19988; UW2.EXE 0x19131-0x19210), set afresh on each
     fighting step from the squared distance in eighths of a square and the heading toward you in eighths of a turn:
     under 49 (7 eighths) it backs straight off at speed 2, or one time in four steps to one side (a quarter turn left or right)
     at two thirds of its table walking speed (byte 0x0B); over 81 (9 eighths) it closes in at speed 2; between, a roll of 0-63
     under its dexterity (byte 6) sends it at speed 1 in one of the eight directions at random, else it stands.
     The walk is NOT stopped when a swing starts: the creature's turn (UW.EXE 0x1B384) moves it by the speed and heading its
     record holds before anything else, so it goes on backing off, closing in or drifting all through the swing, and that is
     what carries a creature out past 10 eighths (seen on DOSBox: the level 7 gazer drifted 2 eighths during one swing at
     speed 1, 0.31 of an eighth a turn; in the saves it stood 10 eighths off 4 s after loading and still at 30 s). A speed of
     1 is 41 256ths of a square a second on the level (0x2B5DC). Before: ours stood still through a swing and stepped whole
     eighths by a roll */
  fightMotion(n,rw,e2){const P=this.P,q=Math.PI/4,x=Math.floor(P.x*8)-Math.floor(n.fx*8),y=Math.floor(P.y*8)-Math.floor(n.fy*8),
      /* the heading toward you in eighths of a turn, as the program works it out from the two offsets (UW.EXE 0x18302): the
         straight headings take all that is steeper than 2 in 1, so they are wider than the diagonals */
      h=y>2*x?(x>-2*y?(y>-2*x?0:7):(x>2*y?5:6)):(x>-2*y?(x>2*y?2:1):(y>-2*x?3:4));
    if(e2<49){if(rnd(4)===0){n.mvA=(h+(rnd(2)*2-1)*2)*q;n.mvS=(((rw?rw[0x0b]:6)*2/3)|0)&0x7f;}else{n.mvA=(h+4)*q;n.mvS=2;}}
    else if(e2>81){n.mvA=h*q;n.mvS=2;}
    else if(rnd(64)<(rw?rw[6]:0)){n.mvA=rnd(8)*q;n.mvS=1;}
    else n.mvS=0;}
  fightMove(n,m,dt){if(!n.mvS)return;const st=n.mvS*41/256*dt,a=n.mvA,q={x:n.fx,y:n.fy,z:n.fz},fly=m.kind==='flying'||m.kind==='ethereal';
    let ok=this.w.move(q,Math.sin(a)*st,Math.cos(a)*st,.16,Math.min(.6,Z((this.R.obj.get(n.id)||{height:16}).height)),fly?1:.3,(x,y)=>this.boxes(x,y).concat(this.near2(n,x,y)));
    const lq=ok?this.liquid(q.x,q.y):'';if(ok&&((m.kind==='swimming')!==(lq==='water'))&&!fly)ok=false;if(ok&&lq==='lava'&&!/fire|golem/.test(m.name)&&!fly)ok=false;if(ok&&q.floor<n.fz-.6&&!fly)ok=false;
    if(ok)this.moveNpc(n,q.x,q.y,q.floor);}
  near2(n,x,y){const out=[],P=this.P;if(Math.hypot(P.x-x,P.y-y)<1)out.push({x0:P.x-.15,x1:P.x+.15,y0:P.y-.15,y1:P.y+.15,z0:P.z,z1:P.z+.75,o:P});for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const t=this.w.tile(x+i,y+j);if(t)for(const o of t.list)if(o.npc&&o!==n&&o.act!=='dying'&&Math.hypot(o.fx-n.fx,o.fy-n.fy)>.2)out.push({x0:o.fx-.1,x1:o.fx+.1,y0:o.fy-.1,y1:o.fy+.1,z0:o.fz,z1:o.fz+.6,o});}return out;}
  moveNpc(n,x,y,fl){const tx=Math.floor(x),ty=Math.floor(y);if(tx!==n.tx||ty!==n.ty){const t=this.tileOf(n),i=t.list.indexOf(n);if(i>=0)t.list.splice(i,1);n.tx=tx;n.ty=ty;this.tileOf(n).list.push(n);for(const w of this.tileOf(n).list.slice())if(w.ward&&n.npc.attitude===0){this.lift(w);this.wound(n,w.ward);this.say(this.t1(this.G.uw2?260:245).trim()+'.');}}n.fx=x;n.fy=y;n.x=clamp(Math.floor((x-tx)*8),0,7);n.y=clamp(Math.floor((y-ty)*8),0,7);}

  /* ---------- saving: the player whole, and for each visited level only what has changed ---------- */
  save(){this.landAll();const P=this.P,F=['id','flags','enchant','doordir','invis','isq','tex','z','heading','y','x','quality','owner','link'],pack=o=>{const r={i:o.i,f:F.map(k=>o[k]|0)};if(o.npc)r.n=Object.assign({},o.npc);if(o.npc)r.p=[+o.fx.toFixed(2),+o.fy.toFixed(2),+o.fz.toFixed(2)];if(o.known)r.k=1;if(Number.isInteger(o.place))r.pl=o.place;if(o.found)r.s=1;if(o.ward)r.w=o.ward;if(o.kids&&(o.kids.length||o.link||o.i>=1024))r.c=o.kids.map(k=>isTrap(k.id)||isTrig(k.id)?k.i:pack(k));return r;};
    const out={v:1,game:this.G.uw2?'uw2':'uw1',no:this.no,uid:this.uid,P:Object.assign({},P,{pack:P.pack.map(pack),wear:Object.fromEntries(Object.entries(P.wear).filter(([,o])=>o).map(([k,o])=>[k,pack(o)]))}),L:{}};
    for(const [n,L] of this.levels){const raw=this.G.level(n),S={t:[],l:[]};L.tiles.forEach((t,k)=>{const r=raw.tiles[k];if(t.type!==r.type||t.floor!==r.floor||t.ftex!==r.ftex||t.wtex!==r.wtex)S.t.push([k,t.type,t.floor,t.ftex,t.wtex]);
        const ids=[];const seen=new Set();for(let i=r.first;i&&!seen.has(i);i=raw.things[i].next){seen.add(i);ids.push(i);}
        const same=ids.length===t.list.length&&t.list.every((o,j)=>{const w=raw.things[ids[j]];return o.i===w.i&&!o.npc&&!(o.kids&&o.link&&!isTrap(o.id)&&!isTrig(o.id))&&F.every(f=>(o[f]|0)===(w[f]|0));});
        if(!same)S.l.push([k,t.list.map(o=>isTrap(o.id)||isTrig(o.id)?o.i:pack(o))]);});/* a trigger or trap used up (its link cut): kept apart, since those inside things are kept by number only */const u=[];L.things.forEach((o,i)=>{const w=raw.things[i];if(w&&o&&(isTrap(w.id)||isTrig(w.id))&&o.id===w.id&&(o.link|0)!==(w.link|0))u.push([i,o.link|0]);});if(u.length)S.u=u;out.L[n]=S;}
    return JSON.stringify(out);}
  restore(text){const S=JSON.parse(text);this.scdForget&&this.scdForget();if(S.v!==1||S.game!==(this.G.uw2?'uw2':'uw1'))throw new Error('this save is for another game');const F=['id','flags','enchant','doordir','invis','isq','tex','z','heading','y','x','quality','owner','link'];
    this.levels.clear();this.conv=null;this.shots=[];this.uid=S.uid;
    const un=(r,L)=>{if(typeof r==='number')return L?L.things[r]:null;let o=L&&r.i<1024&&r.i>=0?L.things[r.i]:null;if(!o||!L)o={i:r.i,next:0};F.forEach((k,j)=>{o[k]=r.f[j];});if(r.n)o.npc=Object.assign({},r.n);if(r.k)o.known=true;if(r.pl!==undefined)o.place=r.pl;if(r.s)o.found=true;if(r.w)o.ward=r.w;if(r.c)o.kids=r.c.map(k=>un(k,L)).filter(Boolean);else if(o.i>=1024)o.kids=[];return o;};
    for(const [n,D] of Object.entries(S.L)){const L=this.level(+n);if(!L)continue;for(const [k,a,b,c,d] of D.t)Object.assign(L.tiles[k],{type:a,floor:b,ftex:c,wtex:d,changed:true});for(const [i,l] of D.u||[]){const o=L.things[i];if(o&&(isTrap(o.id)||isTrig(o.id)))o.link=l|0;}
      for(const [k,l] of D.l){const t=L.tiles[k];t.list=l.map(r=>{const o=un(r,L);if(!o)return null;o.tx=k&63;o.ty=k>>6;if(o.npc){this.wake(o);if(r.p)[o.fx,o.fy,o.fz]=r.p;}return o;}).filter(Boolean);}}
    const P=S.P;P.vars=P.vars||new Array(256).fill(0);P.xclock=P.xclock||new Array(32).fill(0);P.quest=P.quest||{};P.pack=P.pack.map(r=>un(r,null));for(const k in P.wear)P.wear[k]=un(P.wear[k],null);
    /* saves from before 2 January 2027: the key gems used on the great gem were kept apart, with the Tomb and the Pits the other way round, and the story was not told of them */
    if(P.faces){const f=P.faces;let n=0;for(let i=0;i<8;i++)n+=f>>i&1;P.quest[130]=(P.quest[130]|0)|(f&~96)|(f&32)<<1|(f&64)>>1;P.xclock[2]=Math.max(P.xclock[2]|0,n);if(f&8)P.xclock[1]=(P.xclock[1]|0)+1;}
    delete P.faces;P.poison=Math.min(15,P.poison|0);   /* (poison went to 20 in those, and was milder) */
    this.P=P;this.L=this.levels.get(S.no)||this.level(S.no);this.no=S.no;this.w=this.L.world;this.lastTile=Math.floor(P.y)*64+Math.floor(P.x);P.dead=false;P.vx=P.vy=P.vz=0;P.swimming=false;this.movedLast=false;   /* a loaded game stands in water until the first step */
    this.ui.changed('level');this.ui.changed('inv');this.ui.changed('stats');}
}
const b2=b=>b.z1;
need('./special.js','UWSpecial').install(Game);need('./survive.js','UWSurvive').install(Game);
need('./scd.js','UWScd').install(Game);
const api={Game,WEAR,isDoor,isTrap,isTrig,isNpc};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWGame=api;
})(typeof self!=='undefined'?self:this);
