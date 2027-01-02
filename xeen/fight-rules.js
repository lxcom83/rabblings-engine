/* How a World of Xeen fight is decided: who acts when, whom a monster goes for, what its blow does, who shares what a win teaches, what is left
   lying there, and how monsters move about. Read by us from the player's CD program (WORLD/XEEN.DAT, segment:offset): order 2667:26b5, a monster's
   go 2667:19d9, its blow and what comes with it 2667:14fd, a hero's blow 2667:0b72, 21a8, 22af, 00c8, experience 2667:0882, spoils 2667:0650 (chances at
   47f9:0) and 1b98:30e8, a whole turn of monsters walking and shooting 1813:25d1, 2402, 24a1. No page, no pictures: dice and heroes are handed in. Our own code. */
(function(root){
'use strict';
const HL=()=>root.XeenHealth||(typeof require!=='undefined'&&require('./health.js'));
/* fastest first; heroes before monsters when they are as fast. list: [{speed, hero}] in party order, monsters after */
const order=list=>list.map((x,i)=>[x,i]).sort((a,b)=>b[0].speed-a[0].speed||a[1]-b[1]).map(x=>x[0]);
/* a monster picks from heroes who are not paralysed, down, dead or stone; many have a class they go for first, a few go for everybody (15) */
const HATES=['Knight','Paladin','Archer','Cleric','Sorcerer','Robber','Ninja','Barbarian','Druid','Ranger'];
function targets(st,heroes,rnd){const h=st.hates|0;if(h===15)return heroes.slice();const ok=heroes.filter(m=>{const w=HL().worst(m);return w<11||w===16;});if(!ok.length)return [];
 if(h!==1){const x=ok.find(m=>h===12?m.race==='Dwarf':HATES[h]===m.cls);if(x)return [x];}
 const m=heroes[rnd(0,heroes.length-1)];return [ok.includes(m)?m:ok[rnd(0,ok.length-1)]];}
/* one attack of a monster on a hero. o: {rnd, ac, level, luck(), resists(kind), guard(kind), shield, blocking, scale}. Gives the blows that land:
   [{dmg, special}], and wakes a sleeper. Plain blows roll against armour (a 1 misses, a 20 lands as well); the rest always arrive */
const BUFF=[null,null,'fire','electricity','cold','poison'];
function strike(st,m,o){const out=[],type=st.dmgType|0,asleep=!!(m.cond&&m.cond.asleep);
 const blow=()=>{if(m.cond)delete m.cond.asleep;let d=0;if((st.damage|0)===1)d=st.strikes|0;else for(let i=0;i<(st.strikes|0);i++)d+=o.rnd(1,Math.max(1,st.damage|0));
  if(type){if(o.luck())d>>=1;if(BUFF[type])d-=o.guard(BUFF[type]);while(d>0&&o.resists(type))d>>=1;}
  d-=o.shield|0;if(d<1)d=0;else if(o.scale&&o.scale!==1)d=Math.max(1,Math.round(d*o.scale));
  out.push({dmg:d,special:d&&st.special&&!o.luck()?st.special|0:0,kind:type});};
 if(type||asleep){blow();return out;}
 const v=o.rnd(1,20),hc=st.hitChance|0;if(v===20)blow();else if(v===1)return out;
 if(v+(hc>>2)+o.rnd(1,Math.max(1,hc))>=(o.ac|0)+(o.blocking?((o.level|0)>>1)+15:10))blow();
 return out;}
/* what comes with a wound (the numbers are the monster list's own). Gives the condition's name, or '' */
const BRINGS={5:'poisoned',7:'diseased',8:'insane',9:'asleep',13:'cursed',14:'paralysed',15:'unconscious',16:'confused',18:'weak',19:'eradicated',21:'dead',22:'stone'};
function brings(m,n){const c=m.cond||(m.cond={}),up=k=>{c[k]=Math.min(255,Number(c[k]||0)+1);},gear=(f,cats)=>{for(const g of (m.gear||[]))if((!cats||cats.includes(g.cat))&&!(g.cat==='weapons'&&g.id===34))f(g);};
 if(n===10){gear(g=>{g.v=g.v||2;g.bonus=(g.bonus||0)|64;});return 'cursed goods';}
 if(n===12){m.sp=0;return 'drained';}
 if(n===17){gear(g=>{if(g.worn&&g.id){g.v=g.v||2;g.bonus=(g.bonus||0)|128;g.worn=0;}},['weapons']);return 'broken weapon';}
 if(n===20){m.ageAdd=Math.min(255,(m.ageAdd|0)+1);return 'older';}
 const k=BRINGS[n];if(!k)return '';up(k);
 if(k==='eradicated')gear(g=>{g.v=g.v||2;g.bonus=(g.bonus||0)|128;if(g.cat==='weapons'||g.cat==='armour'||g.cat==='jewellery')g.worn=0;});
 if((k==='eradicated'||k==='dead'||k==='stone')&&m.hp>0)m.hp=0;return k;}
/* what a win teaches: an even share for everyone who is not dead, stone or gone, twice over below level 15 */
function share(exp,heroes){const ok=heroes.filter(m=>!HL().gone(m));if(!ok.length)return 0;const n=Math.floor(exp/ok.length);for(const m of ok)m.exp=(m.exp||0)+n*((m.level|0)<15?2:1);return n;}
/* what a fallen monster leaves: {gold, gems, item level or 0} */
const LEAVES=[10,20,50,100,100,100];
function leaves(st,rnd){const d=st.drop|0;return {gold:st.gold|0,gems:st.gems|0,item:d&&rnd(1,100)<=(LEAVES[d-1]||0)?d:0};}
/* who gets a thing found: the hero who opened it, then the first who can act, then anyone with room; -1: nobody has room */
function finder(heroes,cat,first){const n=m=>(m.gear||[]).filter(g=>g.cat===cat).length,ok=m=>{const w=HL().worst(m);return n(m)<9&&(w<8||w===9||w===10||w===16);};
 if(first>=0&&heroes[first]&&ok(heroes[first]))return first;const i=heroes.findIndex(ok);return i>=0?i:heroes.findIndex(m=>n(m)<9);}
/* ---------- a turn of the monsters, square by square ----------
   o: {x,y,f (0 north, 1 east ...), list:[{x,y,awake,held,ranged,here}], open(m,x,y,dx,dy) may m step that way, line(m) nothing between m and the party}
   A monster within three squares that has once been in view comes a square nearer; which way it tries first depends on how the party stands. Three to a
   square at most, the party's own included. move(m,x,y) is called for each step; the answer is the list of those who shoot. */
function turn(o){const key=(x,y)=>x+','+y,count=new Map(),moved=new Set(),shots=[],aimed=new Set();for(const m of o.list){const k=key(m.x,m.y);count.set(k,(count.get(k)||0)+1);}
 const go=(m,dx,dy)=>{const k=key(m.x+dx,m.y+dy);if((count.get(k)||0)>=3||m.held||(!dx&&!dy))return;count.set(k,(count.get(k)||0)+1);const was=key(m.x,m.y);count.set(was,count.get(was)-1);m.x+=dx;m.y+=dy;moved.add(m);o.move(m,m.x,m.y);};
 for(let pass=0;pass<2;pass++)for(let wy=3;wy>=-3;wy--)for(let wx=-3;wx<=3;wx++)for(const m of o.list){
  if(m.x!==o.x+wx||m.y!==o.y+wy||!m.awake||moved.has(m)||(!wx&&!wy))continue;
  if((!wx||!wy)&&m.ranged&&!aimed.has(m)&&!m.held&&o.line(m)){aimed.add(m);shots.push(m);}
  const sx=-Math.sign(wx),sy=-Math.sign(wy),a=wx?[sx,0]:[0,sy],b=wy?[0,sy]:[sx,0],tries=o.f===0||o.f===2?[a,b]:[b,a];
  const t=tries.find(([dx,dy])=>o.open(m,m.x,m.y,dx,dy));if(t)go(m,...t);}
 return shots;}
/* (game) 0da2:1326 and 384c, tables 650 and 710: the squares of the view, up to three ahead. What walls hide of them is view-classic.js, spots() */
function inSight(dx,dy,f){const [fx,fy]=[[0,1],[1,0],[0,-1],[-1,0]][f],a=dx*fx+dy*fy,s=Math.abs(dx*fy-dy*fx);return a>=0&&a<=3&&s<=[0,1,1,2][a];}
/* which of its pictures a monster shows: some run round and round, others sway there and back (09cc:14c0) */
const picture=(n,step,sways)=>{n=Math.max(1,n);if(!sways||n<2)return step%n;const k=step%(2*n-2);return k<n?k:2*n-2-k;};
/* Swords of Xeen: the Source's guards (Annihilator, Autobot, GuardBots 1 to 3) shrug off every spell and every weapon but the Elder ones (and the Slayer), and those cut 30 deeper; a shot, even an Elder one, brings the 30 alone.
   (its own program, 24f7:00c4) */
const GUARDS=[2,3,145,146,147],sourceGuard=(side,index)=>side==='swords'&&GUARDS.includes(index);
const onGuard=(dmg,weapon,shot)=>weapon>=34?(shot?0:dmg)+30:0;
/* (game) 09cc:1481: whoever is held stands still in the picture he was caught in. u: the monster's own record here */
const stands=(u,step)=>{if(!(u.held>0)){u.caught=null;return step;}if(u.caught==null)u.caught=step;return u.caught;};
const XeenFightRules={sourceGuard,onGuard,picture,stands,order,targets,strike,brings,share,leaves,finder,turn,inSight,HATES};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenFightRules;else root.XeenFightRules=XeenFightRules;
})(typeof self!=='undefined'?self:this);
