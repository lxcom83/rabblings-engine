// ---------- Blade of Destiny: battles on the game's own battlefields ----------
// Our own code from our own notes (FORMATS.md, "Battles"). The numbers of weapons, armour and figures come from tables
// in the player's own program, found by what they look like. No DOM here; the page draws what paint() returns.
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,R=node?require('./roa1.js'):root.ROA1,P=node?require('./roa1places.js'):root.ROA1PLACES,M=node?require('./roa1magic.js'):root.ROA1MAGIC;
const s8=v=>v>127?v-256:v,u16=(b,o)=>b[o]|b[o+1]<<8,s16=(b,o)=>(u16(b,o)<<16)>>16,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,trunc=Math.trunc;
const seq=n=>Array.from({length:n},(_,i)=>i);

// ---------- the program's tables ----------
const SPRITES=41,HALF=22,FAR=99;
function findBattle(exe){
  const b=exe instanceof Uint8Array?exe:new Uint8Array(exe),out={},at=(o,L)=>L.every((v,i)=>s8(b[o+i])===v),find=(L,from=0)=>{for(let i=from;i+L.length<=b.length;i++)if(b[i]===(L[0]&255)&&at(i,L))return i;return -1;};
  // bows and throwing weapons (up to 9 rows of 8, a row FF ends), weapons (65 of 7, the last starts FF), armour (25 of 2, same)
  const weapon=o=>{const v=seq(7).map(k=>s8(b[o+k]));return v[0]>=0&&v[0]<=6&&v[1]>=0&&v[1]<=30&&v[2]>=0&&v[2]<=99&&v[3]>=-99&&v[3]<=20&&v[4]>=-1&&v[4]<=8&&Math.abs(v[5])<=9&&Math.abs(v[6])<=9;};
  for(let p=72;p+505<=b.length;p++){if(b[p+448]!==255||b[p-8]!==255||!weapon(p)||b[p]===0||b[p+2]<8)continue;
    if(!seq(64).every(i=>weapon(p+7*i))||seq(64).filter(i=>b[p+7*i+2]>=10&&b[p+7*i]>0).length<40)continue;
    const a=p+455;let n=0;while(n<60&&b[a+2*n]!==255&&b[a+2*n]<=12&&b[a+2*n+1]<=12)n++;if(b[a+2*n]!==255||n<10)continue;
    out.weapons=seq(64).map(i=>{const o=p+7*i;return {dice:b[o],add:s8(b[o+1]),strength:s8(b[o+2]),breaks:s8(b[o+3]),ranged:s8(b[o+4]),attack:s8(b[o+5]),parry:s8(b[o+6])};});
    out.ranged=seq(8).map(i=>({bands:seq(7).map(k=>s8(b[p-72+8*i+k])),harder:s8(b[p-65+8*i])}));
    out.armours=seq(n).map(i=>({armour:s8(b[a+2*i]),burden:s8(b[a+2*i+1])}));break;}
  // which pictures a figure uses: 5 sets for each of 41 figures; an unused row, then 1 2 3 4 -, 5 6 7 8 -, ...
  const f=find([-1,-1,-1,-1,-1,1,2,3,4,-1,5,6,7,8,-1]);
  if(f>=484){const row=(o,n)=>seq(n).map(k=>s8(b[o+k])),words=(o,n)=>seq(n).map(k=>s16(b,o+2*k)),two=(o,n)=>seq(n).map(k=>[s8(b[o+2*k]),s8(b[o+2*k+1])]);
    out.figures=seq(SPRITES).map(i=>({sets:row(f+5*i,5),offsets:two(f+625+10*i,5)}));
    const dead=words(f+1875,HALF),out1=words(f-220,HALF);
    seq(HALF).forEach(i=>Object.assign(out.figures[i],{dead:dead[i],faint:out1[i],faintOffsets:two(f-176+8*i,4),aiming:i?seq(3).map(k=>row(f-484+12*(i-1)+4*k,4)):null}));
    // a list of films per figure, reached through far pointers; then the figures that fill two squares and the weapons' films
    const films=f+1875+44+38;let p=-1;for(let q=films+1000;q<films+6000;q++)if(u32(b,q)===0&&u32(b,q+4)&&u32(b,q+44)===0&&u32(b,q+48)===u32(b,q+4)&&u32(b,q+88)===0){p=q;break;}
    if(p>0){const base=films-u16(b,p+4);out.figures.forEach((g,i)=>{const o=u16(b,p+4*i);if(o)g.films=words(base+o,65);});
      let q=p+4*SPRITES;out.large=[];while(b[q]!==255&&out.large.length<9)out.large.push(b[q++]);q++;out.weaponFilms=words(q,72);out.weaponKind=row(q+144,HALF);
      // the 32 battle colours: black, then skin; a little later in the program
      for(let c=q+166;c<q+700;c++)if(at(c,[0,0,0,60])&&b.subarray(c,c+96).every(v=>v<64)&&b[c+93]===60&&b[c+94]===60&&b[c+95]===60){out.colours=b.slice(c,c+96);break;}}}
  // 20 bright colours for spells and stars: black, red, green, blue, yellow, ...
  const c=find([0,0,0,63,0,0,0,63,0,0,0,63,63,63,0]);if(c>=0)out.bright=b.slice(c,c+60);
  // things on the field: where the picture goes (63 sideways, 63 down), after a corner of the field that is closed
  for(let i=0;i+34<=b.length&&!out.things;i++){if(b[i]||b[i+1]!==16||b[i+28]!==255||b[i+29]!==0)continue;const L=two2(b,i,14);if(!L.every(([x,y])=>x<24&&y<24))continue;
    let o=i+30;if(u16(b,o)<100)o+=2;out.corner=L;out.things=seq(63).map(k=>({x:s16(b,o+2*k),y:s16(b,o+126+2*k)}));if(!out.things.every(t=>Math.abs(t.x)<200&&Math.abs(t.y)<200))delete out.things;}
  // things one can shoot across: a list of thing numbers 23, 24, 25, ... ending in FFFF
  const n=find([23,0,24,0,25,0,26,0]);if(n>=0){out.low=[];for(let o=n;u16(b,o)!==0xffff&&out.low.length<63;o+=2)out.low.push(u16(b,o));}
  return out;}
const two2=(b,o,n)=>seq(n).map(k=>[s8(b[o+2*k]),s8(b[o+2*k+1])]);

// ---------- battlefields ----------
// SCENARIO.LST: u16 count, then 621 bytes each: name (20), background, 25 x 24 squares row by row; the 25th column is unused.
// 0 open ground, 50 and up a thing from FIGHTOBJ.NVF (value - 50), 80h and up: off the field, where fighters can flee.
const N=24,STEP=[[1,0],[0,-1],[-1,0],[0,1]];           // column, row for each way of facing: down right, down left, up left, up right
const BACKS=['KDBACK.DAT','KCBACK.DAT','KLBACK.DAT','KSBACK.DAT','KDLBACK.DAT','KCLBACK.DAT','KLLBACK.DAT','KSLBACK.DAT'];
// Some things stand on more than one square: thing number -> further squares, from its own.
const DOWN=seq(6).map(i=>[0,i+1]),ALONG=seq(6).map(i=>[i+1,0]),BLOCK=[[0,1],[-1,1],[-1,0]],TALL=[[0,1]];
const FOOT={9:[[1,0],[0,-1]],56:BLOCK,57:BLOCK,62:BLOCK,60:DOWN,61:ALONG};for(const k of [43,44,48,49,50,51,52,53,54,55])FOOT[k]=TALL;
function readField(arc,index,tables){
  const b=arc.get('SCENARIO.LST'),o=2+621*index;if(o+621>b.length)throw new Error('This battlefield is not in SCENARIO.LST.');
  const f={index,name:R.readTexts(b.subarray(o,o+20))[0],back:b[o+20],cells:new Int16Array(N*N),things:[]},put=(x,y,v,over)=>{if(x>=0&&y>=0&&x<N&&y<N&&(over||f.cells[y*N+x]<=0))f.cells[y*N+x]=v;};
  const L=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const v=b[o+21+25*y+x];if(v>127)put(x,y,-1,true);
    else if(v>=108&&v<=111){f.things.push({x,y,pic:v-50,floor:true});put(x,y,-3,true);}                      // the ship's hull lies under everybody
    else if(v>=50)L.push({x,y,pic:v-50});}
  if(f.back<=3&&tables&&tables.corner)for(const [x,y] of tables.corner)put(x,y,50,true);
  L.sort((a,b)=>a.x-b.x||a.y-b.y);
  for(const t of L){f.things.push(t);if(f.cells[t.y*N+t.x]>0)continue;for(const [dx,dy] of FOOT[t.pic]||[])put(t.x+dx,t.y+dy,t.pic+50,true);put(t.x,t.y,t.pic+50,true);}
  return f;}

// ---------- rules ----------
const RULES={name:'original',attack_bonus:0,parry_bonus:0,second_attack_bonus:2,critical_roll:20,critical_confirm_attack:9,critical_confirm_parry:7,careful:-2,aggressive:2,guard_parry:3,
  hero_moves:8,cost_attack:3,cost_guard:3,cost_change:2,cost_cast:5,cost_use:3,cast_bonus:0,auto_cast_from:11,wake_chance:75,faint_below:5,monster_life_part:5/6,monster_shot_part:8/10,known_monster_part:1/10,max_rounds:200};
const PRESETS={original:RULES,faster:{...RULES,name:'faster',attack_bonus:3,parry_bonus:-4,cast_bonus:2}};
const THROWN=8,SHOT=7,SPEAR=5,ARROW=10,BOLT=13,BOWS={9:ARROW,19:ARROW,12:BOLT},SLING=120,STAVES=[133,69],SPEARS=[5,216];
const BLUNT=[2,20,66,69,71,101,133,140],KNIVES=[4,14,21,139];      // how a weapon is swung: these two kinds have films of their own
// Weapons that hurt some figures more (28 skeleton, 34 zombie, 24 orc); two daggers kill once and turn into plain ones.
const BANE={172:{28:1,34:1},214:{28:4},181:{24:5}},ONCE={193:14,200:109};
const d=(b,n)=>1+Math.floor(b.rnd()*n),between=(b,lo,hi)=>lo+Math.floor(b.rnd()*(hi-lo+1)),throwDice=(b,v)=>{let n=v.add;for(let i=0;i<v.n;i++)n+=d(b,v.die);return n;};
const hand=(u,slot=P.SLOT.RIGHT)=>u.hero.items.find(i=>i.slot===slot);
const broken=e=>!!(e.flags&P.FLAG.BROKEN);
// What a hero holds: null for bare hands or a broken weapon, else its row, kind and, for bows and thrown things, `far`.
function weaponOf(b,u){const e=hand(u),it=e&&b.items[e.item];if(!it||!it.weapon)return null;
  const far=it.group===SHOT||it.group===THROWN||it.group===SPEAR&&!STAVES.includes(it.id);if(broken(e)&&!far)return null;
  return {entry:e,item:it,row:b.T.weapons[it.row],far,magic:!!(e.flags&P.FLAG.MAGIC)};}
function ammo(b,u){const w=weaponOf(b,u);if(!w||!w.far)return null;if(w.item.group!==SHOT)return w.entry;const e=hand(u,P.SLOT.LEFT);return w.item.id===SLING?w.entry:e&&e.item===BOWS[w.item.id]?e:null;}
function worn(b,h){let armour=0,burden=0;for(const e of h.items){const it=b.items[e.item];if(e.slot<P.SLOT.PACK&&it.armour){const a=b.T.armours[it.row];if(a){armour+=a.armour-e.lost;burden+=a.burden;}}}return {armour:armour+(h.armourBonus||0),burden};}
const strength=h=>P.value(h,6);
// Attack and parry of a fighter as they stand now. A hero's burden counts half: rounded up when attacking, down when defending.
function skillOf(b,u,defending){const r=b.rules;let at,pa;
  if(!u.hero){at=u.attack;pa=u.parry;if(u.blind)pa-=5;if(u.tied)pa-=2;else if(u.dancing)pa-=3;if(u.stone||u.busy||u.mushroom||u.tame||u.renegade)pa=0;}
  else{const w=weaponOf(b,u),g=w?w.item.group:0,k=g<7?g:0,{burden}=worn(b,u.hero);
    at=u.hero.attack[k]+u.stance+(w?w.row.attack:0)-(defending?burden>>1:burden+1>>1);pa=u.hero.parry[k]-u.stance+(w?w.row.parry:0)-(burden>>1)+(u.guard?r.guard_parry:0);}
  if(b.dark){at-=4;pa-=4;}return {attack:at+r.attack_bonus,parry:Math.max(0,pa+r.parry_bonus)};}
const armourOf=(b,u)=>u.hero?worn(b,u.hero).armour:u.armour;
const BANDS=[2,4,6,9,15,20],bandOf=n=>{const i=BANDS.findIndex(v=>n<=v);return i<0?6:i;};
const apart=(a,t)=>Math.abs(a.x-t.x)+Math.abs(a.y-t.y);
function damageOf(b,u,t){let n;
  if(u.hero){const w=weaponOf(b,u);
    if(!w)n=d(b,6);
    else{n=w.row.add;for(let i=0;i<w.row.dice;i++)n+=d(b,6);
      if(w.row.ranged>=0&&w.far){const r=b.T.ranged[w.row.ranged],band=bandOf(apart(u,t)),size=t.hero?t.hero.class===3?2:3:t.size;if(!hitsFar(b,u.hero,w.item.group===THROWN?8:7,r.harder+2*band-2*size))return 0;n+=r.bands[band];}
      else n+=Math.max(0,strength(u.hero)-w.row.strength);
      if(u.hero.power)n+=u.hero.power;const bane=!t.hero&&BANE[w.item.id];if(bane&&bane[t.figure])n+=bane[t.figure];
      if(!t.hero&&ONCE[w.item.id]){n=1000;w.entry.item=ONCE[w.item.id];}}
    if(u.doubled)n*=2;n-=armourOf(b,t);if(t.stone||t.magicOnly&&!(w&&w.magic))n=0;return Math.min(n,t.life+1);}
  const roll=u.damage[1].n+u.damage[1].add&&d(b,100)<50?u.damage[1]:u.damage[0];n=throwDice(b,roll)+(u.power||0);if(u.broken)n=trunc(n/2);n-=armourOf(b,t);if(t.stone||t.magicOnly)n=0;
  return n;}
// Missiles: a value of (wisdom + agility + strength) / 4 plus the skill; one d20, 1 always hits and 20 never.
function hitsFar(b,h,skill,harder){const v=trunc((P.value(h,1)+P.value(h,4)+P.value(h,6))/4)+h.skills[skill]-harder+b.rules.attack_bonus,r=d(b,20);return r===1||r<20&&r<=v;}

// ---------- fighters ----------
const SPECIAL={                                          // battles with rules of their own, by number in FIGHT.LST
  64:{waits:{70:5},ends:{70:26}},                        // the druid lets five rounds pass; when he falls all but the demon run
  189:{fleeAfter:[8,12]},191:{fleeLeft:3},94:{coward:56},138:{rounds:10},192:{champion:72,noMagic:true}};
function start(o){                                       // {arc, tables, items, monsters, heroes, fight (a row of readFights), number, rules, rnd, state, first: 'foes' or 'party' (who begins each round), most: how many monsters at most, fallen: [monsters killed before]}
  const T=o.tables,b={T,items:o.items,fight:o.fight,number:o.number,rules:o.rules||RULES,rnd:o.rnd||Math.random,field:o.field||readField(o.arc,o.fight.scenario,T),units:[],round:0,M:o.magic||{},autoMagic:o.autoMagic!==false,monsters:o.monsters,poison:o.poison,log:[],film:[],dropped:[],over:null,special:SPECIAL[o.number]||{},state:o.state||{},first:o.first||null};b.dark=b.state.dark>0;
  o.fight.monsters.slice(0,o.most||20).forEach((m,i)=>{const k=o.monsters[m.monster];if(!k||(o.fallen||[]).includes(i))return;const life=trunc(trunc(throwDice(b,k.life)*b.rules.monster_life_part*1.0000001));
    const u={id:'m'+i,row:i,side:'foes',kind:m.monster,name:k.name,figure:k.picture,x:m.column,y:m.row,dir:m.facing,joins:m.round,here:!m.round,life,lifeMax:life,astral:throwDice(b,k.astral),resistance:throwDice(b,k.resistance),
      attack:k.attack,parry:k.parry,armour:k.armour,damage:k.damage,moves:k.move,turns:k.attacks,magicOnly:k.magicOnly,size:k.size,experience:k.experience,shots:k.shots,shotDamage:k.shotDamage,throws:k.throws,throwDamage:k.throwDamage,fleesAt:k.fleesAt,spells:k.spells,level:k.level,attributes:k.attributes.map(v=>throwDice(b,v)),animal:k.animal,large:(T.large||[]).includes(k.picture)};
    if(b.special.coward===m.monster)u.scared=true;if(b.special.champion&&m.monster!==b.special.champion)u.tied=true;b.units.push(u);});
  // in the duel its hero stands in front and the others anywhere behind
  const behind=[1,2,3,4,5,6];o.heroes.slice(0,7).forEach((h,i)=>{const p=o.fight.heroes[b.special.champion&&o.main>=0?(i===o.main?0:behind.splice(Math.floor(b.rnd()*behind.length),1)[0]):i];if(!p)return;const figure=Math.min(h.class,10)+(h.female?11:0);
    b.units.push({id:'h'+i,side:'party',hero:h,name:h.alias||h.name,figure,x:p.column,y:p.row,dir:p.facing,here:true,asleep:p.round>0,life:h.life,lifeMax:h.lifeMax,moves:b.rules.hero_moves,turns:1,stance:0,main:i===o.main,stone:!!h.stone,dead:!P.alive(h),size:h.class===3?2:3});});
  // a square may be taken already: the program skips such a monster's square, we look for the nearest free one
  const seated=[];for(const u of b.units)if(u.here){if(!u.dead&&(blocked(b,u.x,u.y,u,seated)||u.large&&blocked(b,...tail(u),u,seated)))settle(b,u,seated);seated.push(u);}
  for(const u of b.units){rest(b,u);}
  newRound(b);return b;}
const fighting=u=>u.here&&!u.dead&&!u.out&&!u.gone;
const tail=u=>[u.x-STEP[u.dir][0],u.y-STEP[u.dir][1]];
const cell=(b,x,y)=>x<0||y<0||x>=N||y>=N?-9:b.field.cells[y*N+x];
const unitAt=(b,x,y,L=b.units)=>L.find(u=>fighting(u)&&(u.x===x&&u.y===y||u.large&&tail(u)[0]===x&&tail(u)[1]===y));
const blocked=(b,x,y,but,L)=>cell(b,x,y)!==0||!!(L||b.units).find(u=>u!==but&&fighting(u)&&(u.x===x&&u.y===y||u.large&&tail(u)[0]===x&&tail(u)[1]===y));
function settle(b,u,L){const X=u.x,Y=u.y;for(let r=1;r<N;r++)for(let y=Y-r;y<=Y+r;y++)for(let x=X-r;x<=X+r;x++)if(Math.max(Math.abs(x-X),Math.abs(y-Y))===r&&!blocked(b,x,y,u,L)){u.x=x;u.y=y;if(!u.large||!blocked(b,...tail(u),u,L))return true;}u.x=X;u.y=Y;return false;}
const active=u=>fighting(u)&&!u.stone&&!u.renegade&&!u.scared,threat=u=>fighting(u)&&!u.ally&&!u.stone&&!u.tied&&!u.mushroom&&!u.busy;
const canAct=u=>fighting(u)&&!u.asleep&&!u.stone&&!u.dancing&&!u.mushroom&&!u.busy&&!u.tame;
function check(b){if(b.over)return b.over;const H=b.units.filter(u=>u.hero);
  if(b.special.champion&&H.some(u=>u.main&&(u.dead||u.out)))return b.over='lost';
  if(!H.some(active))b.over=H.some(u=>!u.dead&&u.gone)?'fled':H.some(u=>u.scared&&fighting(u))?null:'lost';
  else if(!b.units.some(u=>!u.hero&&threat(u))||b.special.rounds&&b.round>=b.special.rounds||b.ended)b.over='won';
  return b.over;}

// ---------- whose turn ----------
// Each round every fighter gets its turns. The sides alternate; the side with more turns left takes several in a row,
// and who of a side goes next is drawn by lot.
function newRound(b){b.now=null;b.streak=0;b.side=b.first?(b.first==='foes'?'party':'foes'):b.rnd()<.5?'party':'foes'; // the side is changed before the first move
 
  for(const u of b.units){u.left=u.gone||!u.hero&&(u.dead||!u.here)?0:u.turns;u.hit=false;u.guard=false;u.move=u.moves;
    if(u.hero){const s=strength(u.hero)||1,w=P.load(u.hero,b.items);u.move-=(w>=50*s?1:0)+(w>=75*s?2:0)+(w>=100*s?2:0);if(u.hero.quick){u.move+=4;u.left++;}if(w>=110*s)u.move=1;}}}
const left=(b,side)=>b.units.reduce((n,u)=>n+(u.side===side?u.left:0),0);
function next(b){                                        // the fighter whose turn it is, or null when the battle is over
  while(!check(b)){
    const h=left(b,'party'),m=left(b,'foes');
    if(!h&&!m){b.round++;if(b.round>=b.rules.max_rounds){b.over='nobody';break;}
      for(const u of b.units)if(!u.here&&!u.dead&&--u.joins<=0){u.here=true;if(blocked(b,u.x,u.y,u)||u.large&&blocked(b,...tail(u),u))settle(b,u);b.log.push({text:u.name+' joins the battle.'});}
      M.tick(b.units.filter(u=>u.hero).map(u=>u.hero),M.ROUND);newRound(b);continue;}
    if(b.streak<=0){b.side=b.side==='party'?'foes':'party';let a=b.side==='party'?h:m,z=b.side==='party'?m:h;if(!a){b.side=b.side==='party'?'foes':'party';[a,z]=[z,a];}b.streak=a<=z?1:z?trunc(a/z):a;}
    const L=b.units.filter(u=>u.side===b.side&&u.left>0);if(!L.length){b.streak=0;continue;}
    const u=L[Math.floor(b.rnd()*L.length)];u.left--;b.streak--;
    if(u.asleep&&fighting(u)&&u.hero){if(d(b,100)<b.rules.wake_chance)rouse(b,u);}
    if(!canAct(u))continue;if(u.blind){u.blind--;continue;}
    if(u.hero){u.guard=false;if(u.doubled)u.doubled--;}
    b.now=u;return u;}
  b.now=null;return null;}
const rouse=(b,u)=>{u.asleep=false;rest(b,u);};

// ---------- moving ----------
// The way with the fewest steps and, among those, the fewest turns. goal(x,y,dir) says where to stop, open() what may be
// crossed. A large animal needs its tail's square free behind it at each step.
function way(b,u,goal,far=50){
  const seen=new Map(),key=(x,y,k)=>(y+1)*4000+(x+1)*8+k;let ring=[{x:u.x,y:u.y,dir:-1,turns:0,from:null}];
  for(let n=1;n<=far&&ring.length;n++){const nextRing=new Map(),ends=[];
    for(const p of ring)for(let k=0;k<4;k++){const x=p.x+STEP[k][0],y=p.y+STEP[k][1];
      if(u.large&&blocked(b,p.x-STEP[k][0],p.y-STEP[k][1],u))continue;
      const q={x,y,dir:k,turns:p.turns+(p.dir>=0&&p.dir!==k?1:0),from:p};
      if(goal(x,y,k)){ends.push(q);continue;}
      if(blocked(b,x,y,u)||seen.has(key(x,y,5)))continue;const o=nextRing.get(key(x,y,k));if(!o||o.turns>q.turns)nextRing.set(key(x,y,k),q);}
    if(ends.length){let e=ends.sort((a,c)=>a.turns-c.turns)[0];const L=[];for(;e.from;e=e.from)L.unshift(e.dir);return L;}
    ring=[...nextRing.values()];for(const q of ring)seen.set(key(q.x,q.y,5),1);}
  return null;}
const reachTo=(b,u,x,y)=>way(b,u,(a,c)=>a===x&&c===y&&!blocked(b,a,c,u));
// All squares a fighter can still walk to, with the steps.
function reach(b,u){const out=new Map([[u.y*N+u.x,0]]);let ring=[[u.x,u.y]];for(let n=1;n<=u.move;n++){const L=[];for(const [px,py] of ring)for(const [dx,dy] of STEP){const x=px+dx,y=py+dy;if(!out.has(y*N+x)&&!blocked(b,x,y,u)){out.set(y*N+x,n);L.push([x,y]);}}ring=L;}return out;}
const wayOut=(b,u)=>way(b,u,(x,y)=>x<0||y<0||x>=N||y>=N?b.field.back>3||x>=0:cell(b,x,y)<0);
function walk(b,u,path){if(!path||!path.length)return false;const dirs=path.slice(0,Math.max(0,u.move));if(!dirs.length)return false;const list=[];
  for(let i=0;i<dirs.length;i++){const k=dirs[i];list.push(...turnFilms(u,k));u.dir=k;if(dirs[i+1]===k){list.push(12+k);i++;u.move-=2;}else{list.push(8+k);u.move--;}}
  film(b,[{unit:u,list}]);                                       // the film itself moves the fighter's squares
  for(const k of dirs){u.x+=STEP[k][0];u.y+=STEP[k][1];}
  if(cell(b,u.x,u.y)<0){u.gone=true;u.move=0;if(u.hero){u.scared=true;}else u.dead=true;b.log.push({text:u.name+' flees.'});}
  check(b);return true;}
function flee(b,u){u.fleeing=true;const p=wayOut(b,u),ok=p&&walk(b,u,p);end(b,u);return ok;}
const end=(b,u)=>{u.move=0;b.now=null;};

// ---------- blows and shots ----------
const say=(b,text,u,n)=>b.log.push({text,unit:u&&u.id,points:n});
function hurt(b,u,n,turnsBack=true){if(n<=0||u.dead)return;const before=u.life;u.life-=n;b.stars.push({unit:u.id,points:n,hero:!!u.hero});
  if(u.asleep)rouse(b,u);if(!u.hero&&turnsBack)u.renegade=false;
  if(u.life<=0){u.life=0;u.dead=true;say(b,u.name+' dies.',u);if(!u.hero&&b.special.champion===u.kind&&!b.tumult)b.ended=true;
    if(!u.hero&&b.special.ends&&b.special.ends[u.kind])for(const m of b.units)if(!m.hero&&m.figure!==b.special.ends[u.kind])m.scared=true;}
  else if(u.hero&&before>=b.rules.faint_below&&u.life<b.rules.faint_below){u.out=true;say(b,u.name+' faints.',u);}
  if(u.hero){u.hero.life=u.life;if(u.dead){u.hero.dead=true;u.hero.ill=[];u.hero.poisoned=[];}}}
function wearOut(b,e){if(!e||e.wear===-99)return false;e.wear=e.wear||0;if(e.wear>3&&d(b,12)+e.wear>15){e.flags|=P.FLAG.BROKEN;say(b,'The weapon breaks.');return true;}e.wear++;return false;}
const facing=(u,t)=>u.x===t.x?t.y<u.y?1:3:t.x<u.x?2:0;
// One blow. Who is struck a second time in a round cannot parry and is easier to hit; so is a large animal from behind.
function strike(b,u,t,stance){
  if(!fighting(t)||u===t)return null;b.stars=[];if(u.hero&&stance!==undefined)u.stance=stance;
  if(t.asleep&&t.hero&&u.hero)rouse(b,t);if(u.hero)t.renegade=false;
  const r=b.rules,back=t.large&&(tail(t)[0]===u.x&&Math.abs(tail(t)[1]-u.y)===1||tail(t)[1]===u.y&&Math.abs(tail(t)[0]-u.x)===1)&&!nextTo(u,t),turned=t.large&&!back&&t.dir!==facing(t,u)&&!roomToTurn(b,t,facing(t,u));
  const easy=t.hit||back||turned,A=skillOf(b,u,false),D=skillOf(b,t,true);if(!u.hero&&t.hero){if(t.hidden)A.attack-=5;if(t.mirrored)A.attack=trunc(A.attack/2);}
  const at=A.attack+(easy?r.second_attack_bonus:0),can=canDefend(t),roll=d(b,20),out={result:'miss',again:false,riposte:false};let hits=false;
  const w=u.hero&&weaponOf(b,u),tw=t.hero&&weaponOf(b,t);
  if(roll===20&&d(b,20)>at-r.critical_confirm_attack){
    if(!t.hero||can||u.hero){say(b,u.name+' fumbles the attack.',u);out.result='fumble';const n=d(b,6)+d(b,6);
      if(n===2&&w&&w.entry.wear!==-99){w.entry.flags|=P.FLAG.BROKEN;say(b,'The weapon breaks.');}
      else if(n>=3&&n<=8&&(!u.hero||!easy||t.hit)){out.riposte=true;if(d(b,20)<=D.attack)land(b,t,u,damageOf(b,t,u));}
      else if(n>=9&&n<=11)land(b,u,u,d(b,6));}}
  else if(roll<=at){
    if(easy||t.hero&&!can)hits=true;
    else{const p=d(b,20);
      if(p===20&&d(b,20)>D.parry-r.critical_confirm_parry){say(b,t.name+' fumbles the parry.',t);out.result='fumbled parry';const n=d(b,6)+d(b,6);
        if(n>=3&&n<=8){out.again=true;if(d(b,20)<=at)land(b,u,t,damageOf(b,u,t));}else if(n>=9&&n<=11)land(b,t,t,d(b,6));}
      else if(p>D.parry)hits=true;
      else{say(b,t.name+' parries.',t);out.result='parry';if(p===roll){if(w)wearOut(b,w.entry);if(tw)wearOut(b,tw.entry);}}}}
  else say(b,u.name+' misses '+t.name+'.',u);
  if(hits){out.result='hit';land(b,u,t,damageOf(b,u,t));}
  blowFilms(b,u,t,out,easy,w,tw);if(!back&&!turned)t.hit=true;check(b);if(t.asleep&&!t.hero)rouse(b,t);return out;}
function land(b,u,t,n){if(n>0){if(u!==t)say(b,u.name+' hits '+t.name+' for '+n+'.',t,n);else say(b,t.name+' is hurt for '+n+'.',t,n);hurt(b,t,n,!!u.hero);}else say(b,u.name+' hits '+t.name+' but does no harm.',t);}
const canDefend=t=>fighting(t)&&!t.asleep&&!t.stone&&!t.renegade&&!t.scared;
const nextTo=(a,t)=>apart(a,t)===1;
function roomToTurn(b,t,k){return !blocked(b,t.x-STEP[k][0],t.y-STEP[k][1],t);}
// What stands in a line from a square: the first fighter, unless a thing that cannot be shot across comes first.
function inLine(b,u,k,skip=()=>false){let x=u.x,y=u.y;for(;;){x+=STEP[k][0];y+=STEP[k][1];const c=cell(b,x,y);if(c===-9)return null;const t=unitAt(b,x,y);if(t&&t!==u&&!skip(t))return t;if(c>=50&&!(b.T.low||[]).includes(c-50))return null;}}
function shoot(b,u,t){
  const w=weaponOf(b,u),e=ammo(b,u);if(!w||!w.far||!e||!fighting(t)||apart(u,t)<2||u.x!==t.x&&u.y!==t.y||inLine(b,u,facing(u,t))!==t)return null;b.stars=[];
  const n=damageOf(b,u,t),kind=w.item.group===SHOT?3:w.item.group===THROWN?4:5;
  if(e===w.entry&&w.item.id!==SLING){b.dropped.push({...e,count:1});spend(b,u,e);const o=hand(u,P.SLOT.LEFT);if(!hand(u)&&o&&o.item===b.dropped[b.dropped.length-1].item)o.slot=P.SLOT.RIGHT;}else if(e!==w.entry)spend(b,u,e);
  if(n>0)land(b,u,t,n);else say(b,u.name+' shoots at '+t.name+' and misses.',u);
  shotFilms(b,u,t,kind);check(b);return n>0?'hit':'miss';}
const spend=(b,u,e)=>{if(b.items[e.item].stacks&&e.count>1)e.count--;else u.hero.items.splice(u.hero.items.indexOf(e),1);};
function monsterShot(b,u,t){b.stars=[];const bow=u.shots>0;if(bow)u.shots--;else u.throws--;let n=throwDice(b,bow?u.shotDamage:u.throwDamage);if(t.hero)n=trunc(n*b.rules.monster_shot_part);
  land(b,u,t,n-armourOf(b,t));shotFilms(b,u,t,bow?3:4);check(b);}

// ---------- what a hero can do ----------
// Two fight, the others watch. If one of the party steps in, everybody does.
function meddle(b,u){if(!b.special.champion||b.tumult||u.main||!b.units.some(t=>t.main))return;b.tumult=true;for(const t of b.units)if(!t.hero)t.tied=false;say(b,'The duel is broken, and all the orcs take up their arms!');}
const HURLED=[238,239];
const act={
  move(b,u,x,y){const p=reachTo(b,u,x,y);if(!p||p.length>u.move)return false;if(u.tied){if(P.testAttribute(u.hero,0,2,b.rnd)<=0)return false;u.tied=false;}u.hidden=false;return walk(b,u,p);},
  attack(b,u,t,stance=0){if(u.move<b.rules.cost_attack||!fighting(t))return null;const w=weaponOf(b,u);let r=null;if(w&&w.far||touches(u,t))meddle(b,u);
    if(w&&w.far)r=shoot(b,u,t);else if(touches(u,t))r=strike(b,u,t,stance);if(r)end(b,u);return r;},
  guard(b,u){if(u.move<b.rules.cost_guard)return false;u.guard=true;end(b,u);return true;},
  // What the left hand holds is thrown at somebody: a poisonous mist or Hylailic fire
  hurl(b,u,t){const e=hand(u,P.SLOT.LEFT);if(u.move<b.rules.cost_use||!e||!HURLED.includes(e.item)||!fighting(t))return null;meddle(b,u);const fire=e.item===HURLED[1],n=fire?20:4+d(b,6);b.stars=[];hurt(b,t,n);say(b,t.name+(fire?' burns: ':' stands in a poisonous mist: ')+n+' life.',t,n);P.take(u.hero,e,1,b.items);end(b,u);check(b);return n;},
  used(b,u){if(u.move<b.rules.cost_use)return false;for(const t of b.units)if(t.hero){t.life=t.hero.life;if(t.out&&t.life>=b.rules.faint_below){t.out=false;rest(b,t);}}end(b,u);return true;},
  spend(b,u,n){if(u.move<n)return false;u.move-=n;rest(b,u);return true;},
  change(b,u,entry){const it=b.items[entry.item],slot=it.weapon&&!(entry.item===ARROW||entry.item===BOLT)?P.SLOT.RIGHT:P.SLOT.LEFT;if(u.move<b.rules.cost_change||entry.slot<P.SLOT.PACK||!(it.weapon||it.group===9&&it.armour))return false;P.wear(u.hero,entry,slot);u.move-=b.rules.cost_change;rest(b,u);return true;},
  cast:(b,u,id,t,ask,entry)=>{meddle(b,u);return castSpell(b,u,id,t,ask,entry);},wait(b,u){end(b,u);return true;},flee};
const touches=(u,t)=>nextTo(u,t)||t.large&&Math.abs(tail(t)[0]-u.x)+Math.abs(tail(t)[1]-u.y)===1;
// Whom a fighter could strike or shoot from where it stands.
function targets(b,u){const enemy=t=>foeOf(u,t);
  if(u.hero){const w=weaponOf(b,u);if(w&&w.far)return ammo(b,u)?seq(4).map(k=>inLine(b,u,k)).filter(t=>t&&enemy(t)&&apart(u,t)>1):[];}
  return b.units.filter(t=>enemy(t)&&touches(u,t));}

// ---------- magic ----------
const foeOf=(u,t)=>t!==u&&fighting(t)&&(u.hero&&u.renegade?!!t.hero:t.side!==u.side);
const straight=(b,u,t,far)=>t===u||(far?seq(4).some(k=>inLine(b,u,k)===t):touches(u,t));
// Whom a spell can be cast at from where the hero stands; [u] for spells without a target, [] if there is nobody.
function castTargets(b,u,id){const s=b.M.spells&&b.M.spells[id];if(!s)return [];
  if(id===23)return b.units.filter(t=>!t.hero&&t.dead&&!t.gone&&t.here&&nextTo(u,t)&&!blocked(b,t.x,t.y));
  if(!s.target)return [u];return b.units.filter(t=>fighting(t)&&(s.target===3||s.target===1===!t.hero)&&(t!==u||s.target>1)&&straight(b,u,t,s.far));}
const spellsOf=(b,u)=>u.hero&&b.M.spells?M.usable(u.hero,b.M,true):[];
function casting(b,u,t,ask,entry){return {T:b.M,state:b.state,items:b.items,armours:b.T.armours,poison:b.poison,rnd:b.rnd,hero:u.hero,unit:u,target:t,ask,entry,bonus:b.rules.cast_bonus,
  hurt(t,n){hurt(b,t,n,!!u.hero);},mend(t,n){t.life+=n;if(t.hero){t.hero.life=t.life;if(t.out&&t.life>=b.rules.faint_below){t.out=false;rest(b,t);}}},lifeOf:t=>t.life,parry:t=>skillOf(b,t,true).parry,
  zombie(t){const k=b.monsters[16];if(!k)return;const n=trunc(throwDice(b,k.life)*b.rules.monster_life_part);Object.assign(t,{dead:false,ally:true,renegade:true,name:k.name,kind:16,figure:k.picture,life:n,lifeMax:n,attack:k.attack,parry:k.parry,armour:k.armour,damage:k.damage,moves:k.move,move:0,turns:k.attacks,left:0,spells:-1,shots:0,throws:0,animal:false,large:false,experience:0});rest(b,t);},
  knot(){const x=u.x+STEP[u.dir][0],y=u.y+STEP[u.dir][1];if(cell(b,x,y)!==0||blocked(b,x,y))return false;b.field.cells[y*N+x]=127;b.field.things.push({x,y,shot:24});return true;}};}
const spoken=(b,r)=>{if(r.line!==null&&r.line!==undefined&&b.M.lines){let k=0;const F=r.fill;b.log.push({spell:r.line,text:M.phrase(b.M.lines,b.M.words,r.line,F)});}};
function castSpell(b,u,id,t,ask,entry){                  // returns what M.cast returns, or null if it can not be tried
  const s=(u.hero?b.M.spells:b.M.foes)[id];if(!s||u.move<b.rules.cost_cast||!fighting(u))return null;if(u.hero&&!castTargets(b,u,id).includes(t))return null;b.stars=[];
  const astral=u.hero?u.hero.astral:u.astral,before=u.hero&&b.number===192;if(t!==u)u.dir0=facing(u,t);
  if(t!==u&&!u.hero&&t.hero&&t.hidden)t.hidden=false;
  if(before){hurt(b,u,u.life+1);say(b,u.name+' casts a spell, and it turns on its caster.',u);b.stars=[];film(b,[{unit:u,list:[20]}]);check(b);return {ok:false,why:'failed'};}
  const r=M.cast(casting(b,u,t,ask,entry),id);if(r.why==='short'||r.why==='unknown')return r;
  if(b.onCast)try{b.onCast(u,id,r);}catch(e){}   // the page's hook (a Rabblings option speaks the spell)
  const name=u.hero&&b.M.names?b.M.names[id]:null;say(b,u.name+(name?' casts '+name:' casts a spell')+(t!==u&&t.name?' at '+t.name:'')+(r.why==='failed'?', but it fails.':'.'),u);
  if(r.ok||r.why==='nothing'){spoken(b,r);if(r.dead)say(b,'Nothing happens.',u);}for(const x of b.stars)say(b,unitById(b,x.unit).name+' loses '+x.points+' life.',unitById(b,x.unit),x.points);
  u.hidden=u.hidden&&r.ok;castFilms(b,u,t,s,r.ok);u.move=u.hero?0:Math.max(0,u.move-b.rules.cost_cast);if(u.hero)b.now=null;check(b);return r;}
const unitById=(b,id)=>b.units.find(u=>u.id===id);
const GLOW={1:[9,10,11,10,9],2:[27,28,29,28,27]};
function castFilms(b,u,t,s,ok){const stars=b.stars,k=t===u?u.dir:facing(u,t),turns=turnFilms(u,k),list=[...turns,(u.hero&&!t.hero&&b.rnd()<.5?37:29)+k];u.dir=k;
  b.stars=[];film(b,[{unit:u,list}]);b.stars=stars;if(!ok){rest(b,u);return;}
  const path=[],n=t===u?0:apart(u,t),look=[7,18].includes(u.figure)?-1:t.hero&&u.hero?8:(t.hero||b.rnd()<.5?0:4)+k;
  if(look>=0)for(let i=1;i<n;i++)path.push({pic:look,x:u.x+STEP[k][0]*i,y:u.y+STEP[k][1]*i});
  const from=path.length,g=GLOW[s.film];if(g)for(const pic of g)for(let i=0;i<2;i++)path.push({pic,x:t.x,y:t.y});
  const L=t===u?[]:[{unit:t,list:[{hold:from},...(g||s.film===4?[]:[16+t.dir]),...(t.dead?[20]:[])]}];film(b,L.length?L:[{unit:u,list:[]}],{from:0,path});rest(b,u);if(!t.dead)rest(b,t);}
// Does this spell make sense for the computer's hero on this fighter?
const hurtBadly=t=>t.life*3<t.lifeMax*2;
const SENSE={12:t=>t.figure!==28&&!t.scared,33:(t,u)=>!!t.hero&&hurtBadly(t),8:t=>t.figure!==28&&!t.renegade,27:t=>!(t.hero.quick>0)&&!(t.hero.class>=7),46:t=>!t.mirrored,56:t=>!(t.hero.power>0)&&!(t.hero.class>=7),72:t=>!t.stone};
function spellPlan(b,u){const h=u.hero;if(!b.autoMagic||!b.M.auto||!h||!M.caster(h)||h.astral<b.rules.auto_cast_from||u.move<b.rules.cost_cast||b.number===192)return null;
  const L=[];for(const id of b.M.auto){const s=b.M.spells[id];if(!M.knows(h,id)||s.cost>h.astral)continue;
    const T=castTargets(b,u,id).filter(t=>(s.target===1||s.target===3?foeOf(u,t):true)&&(!SENSE[id]||SENSE[id](t,u))&&!(!t.hero&&(t.renegade||t.stone||t.scared)&&!u.renegade)&&M.chance(h,s,s.resisted&&!t.hero?t.resistance:0,b.rules.cast_bonus)>=25);if(T.length)L.push([s,T]);}
  if(!L.length)return null;for(const e of L)if(d(b,100)<=(e[0].far?50:25))return e;return L[Math.floor(b.rnd()*L.length)];}
function foePlan(b,u){if(!b.M.lists||!(u.spells>=0)||u.astral<5||u.move<b.rules.cost_cast)return null;const R=b.M.lists[u.spells];if(!R)return null;
  let id=0;for(const k of R)if(b.M.foes[k].far&&d(b,100)<75){id=k;break;}if(!id)id=R[Math.floor(b.rnd()*R.length)];const s=b.M.foes[id];if(s.cost>u.astral)return null;
  if(!s.whom)return [id,u];
  const good=s.whom===1?t=>t!==u&&!t.hero&&!t.renegade&&fighting(t)&&(id===6?t.life<t.lifeMax:id===1?t.stone||t.mushroom:!t.asleep):t=>(u.renegade?!t.hero&&t!==u:t.hero||t.renegade)&&fighting(t)&&!t.stone&&!(id===2&&t.tame||id===3&&t.renegade||id===4&&t.scared)&&(s.whom===3||t.hero);
  const L=b.units.filter(t=>good(t)&&straight(b,u,t,s.far));if(L.length)return [id,L[0]];
  if(!u.tied&&b.units.some(good)){const p=way(b,u,(x,y)=>!blocked(b,x,y,u)&&b.units.some(t=>good(t)&&(s.far?seq(4).some(k=>inLine(b,{x,y},k,v=>v===u)===t):Math.abs(x-t.x)+Math.abs(y-t.y)===1)));
    if(p&&p.length+b.rules.cost_cast<=u.move)return [id,null,p];}
  return null;}

// ---------- the computer's turns ----------
function auto(b,u=b.now){
  if(!u||b.over)return;if(u.hero)autoHero(b,u);else autoMonster(b,u);b.now=null;}
function autoMonster(b,u){const S=b.special;
  if(S.waits&&b.round<S.waits[u.kind])return;if(S.fleeAfter&&between(b,...S.fleeAfter)<=b.round)u.scared=true;
  if(S.fleeLeft&&b.units.filter(t=>!t.hero&&threat(t)).length<=S.fleeLeft)u.scared=true;if(S.champion&&u.tied)return;
  const prey=t=>u.renegade?!t.hero&&t!==u:t.hero||t.renegade,near=()=>{for(let i=0;i<4;i++){const k=u.dir+i&3,t=unitAt(b,u.x+STEP[k][0],u.y+STEP[k][1]);
      if(t&&prey(t)&&(!u.large||roomToTurn(b,u,k)))return t;}return null;};
  while(u.move>0&&fighting(u)&&!b.over){
    if(u.fleesAt>=u.life)u.scared=true;if(d(b,100)<5)u.tied=false;
    if(u.scared){if(!u.tied)walk(b,u,wayOut(b,u));u.move=0;return;}
    const plan=foePlan(b,u);if(plan){if(plan[2])walk(b,u,plan[2]);else castSpell(b,u,plan[0],plan[1]);if(u.move<3)u.move=0;continue;}
    if(u.shots>0||u.throws>0){let t=null;for(let i=0;i<4&&!t;i++){const v=inLine(b,u,u.dir+i&3,v=>!prey(v)&&!fighting(v));if(v&&prey(v))t=v;}
      if(t){monsterShot(b,u,t);u.move=0;return;}
      const p=!u.tied&&way(b,u,(x,y)=>!blocked(b,x,y,u)&&seq(4).some(k=>{const v=inLine(b,{x,y},k,v=>v===u);return v&&prey(v);}));
      if(p){walk(b,u,p);if(u.move<3)u.move=0;continue;}}
    const t=near();if(t){strike(b,u,t);u.move=0;return;}
    if(u.tied){u.move=0;return;}
    const p=way(b,u,(x,y)=>{const v=unitAt(b,x,y);return !!v&&v!==u&&prey(v)&&v.x===x&&v.y===y;});if(p)p.pop();
    if(!p||!p.length||!walk(b,u,p)||u.move<3)u.move=0;}}
function autoHero(b,u){if(u.scared){flee(b,u);return;}
  if(b.special.champion&&!u.main&&!b.tumult&&b.units.some(t=>t.main)){end(b,u);return;}
  let w=weaponOf(b,u);if(w&&w.far&&!targets(b,u).length||!w){const spare=u.hero.items.filter(e=>{const it=b.items[e.item];return e.slot>=P.SLOT.PACK&&it.weapon&&it.row!==53&&!broken(e)&&(it.group<SPEAR||it.group===6||STAVES.includes(it.id));});
    if((!w||!ammo(b,u)||targets(b,u).length===0&&b.units.some(t=>foeOf(u,t)&&touches(u,t)))&&spare.length&&act.change(b,u,spare[0]))w=weaponOf(b,u);}
  while(u.move>0&&fighting(u)&&!b.over){
    const plan=spellPlan(b,u);if(plan){const [s,T]=plan;T.sort((x,y)=>x.life-y.life);const r=castSpell(b,u,s.id,T[0],s.id===53?Math.min(u.hero.level+1,Math.max(1,trunc(u.hero.astral/4))):s.id===33?trunc((T[0].lifeMax-T[0].life)/2):undefined);if(r)return end(b,u);}
    if(u.move>=b.rules.cost_attack){const L=targets(b,u);if(L.length){L.sort((x,y)=>x.life-y.life);act.attack(b,u,L[0],0);return;}}
    if(u.tied)break;const far=w&&w.far&&ammo(b,u),foe=v=>v&&foeOf(u,v);
    const p=far?way(b,u,(x,y)=>!blocked(b,x,y,u)&&seq(4).some(k=>{const v=inLine(b,{x,y},k,v=>v===u);return foe(v)&&apart({x,y},v)>1;})):way(b,u,(x,y)=>foe(unitAt(b,x,y)));
    if(!far&&p)p.pop();if(!p||!p.length||!walk(b,u,p)||u.move<3)break;}
  end(b,u);}

// ---------- after the battle ----------
function finish(b){                                      // {result, items, money, experience}
  for(const u of b.units)if(u.hero){u.hero.life=u.life;u.hero.stone=u.stone;u.hero.tame=u.hero.renegade=false;u.asleep=u.out=u.scared=false;}
  if(b.over!=='won')return {result:b.over,items:[],money:0,experience:0};
  const known=b.state.known=b.state.known||{};let ep=0;const F=b.units.filter(u=>!u.hero),H=b.units.filter(u=>u.hero&&!u.dead).length;
  for(const m of F)ep+=known[m.kind]?Math.max(1,trunc(m.experience*b.rules.known_monster_part+1e-9)):m.experience;for(const m of F)known[m.kind]=1;
  ep=Math.max(H,ep);while(H&&ep%H)ep++;
  return {result:'won',items:[...b.dropped,...b.fight.items.map(id=>({item:id,count:1}))],money:b.fight.money,experience:ep,each:H?ep/H:0};}

// ---------- films ----------
// ANI.DAT and WEAPANI.DAT: u16 count, a length per film, then the films: which set of pictures, steps of 3 bytes, FF.
// A step is picture, sideways, up; or -2 step to another square, -3 turn the standing picture, -4 other set, -5 hold,
// -6 stand as another picture from now on, -7 depth, -9 sound (8 + number is the FX file).
function readFilms(b){const n=u16(b,0),out=[];let p=2+n;for(let i=0;i<n;i++){const len=b[2+i],steps=[];for(let q=p+1;q+2<p+len;q+=3)steps.push([s8(b[q]),s8(b[q+1]),s8(b[q+2])]);out.push({set:b[p],steps});p+=len;}return out;}
function rest(b,u){const g=b.T.figures&&b.T.figures[u.figure];u.set=0;u.pic=u.dir;if(!g||!u.hero)return;
  if(u.dead)u.pic=g.dead;else if(u.out||u.asleep)u.pic=g.faint+u.dir;else{const w=weaponOf(b,u);if(w&&w.far)u.pic=g.aiming[w.item.group===SHOT?0:w.item.group===THROWN?1:2][u.dir];}}
const turnFilms=(u,k)=>{const n=k-u.dir&3;return n===0?[]:n===1?[u.dir]:n===2?[u.dir,u.dir+1&3]:[u.dir+4];};
// Plays lists of films side by side: every entry of b.film is one tick, naming each fighter that is not standing still.
function film(b,parts,shot){const F=b.films;if(!F||!b.T.figures){for(const p of parts)rest(b,p.unit);return;}
  const tracks=parts.map(({unit:u,list,weapon=[],wait=0})=>{const g=b.T.figures[u.figure],s={x:u.fx??u.x,y:u.fy??u.y,set:u.set,pic:u.pic},out=[];let last=null,use=0;
    for(let i=0;i<wait;i++)out.push({...s,base:true});
    const W=weapon.flatMap(n=>(F.weapons[n]||{steps:[]}).steps),from=out.length;let wi=0,armed=false;
    for(const id of list){if(id&&id.weapons){armed=true;continue;}if(id&&id.hold){for(let i=0;i<id.hold;i++)out.push(last?{...last}:{...s,base:true});continue;}
      const f=F.bodies[(g.films||[])[id]];if(!f)continue;use=f.set;
      for(const [a,x,y] of f.steps){let shown=null;
        if(a===-9){out.sound=x-88;continue;}if(a===-7)continue;
        if(a===-2){s.x+=x;s.y+=y;continue;}
        if(a===-4){use=x;continue;}
        if(a===-5)shown=last?{...last}:{...s,base:true};
        else if(a===-3){s.pic+=y;shown={...s,base:true};}
        else if(a===-6){s.set=x;s.pic=y;shown={...s,base:true};}
        else shown={...s,set:use,pic:a,dx:x,dy:y};
        if(armed&&W[wi]){let w=W[wi++];if(w[0]===-9){shown.sound=w[1]-88;w=W[wi++];}if(w&&w[0]>=0)shown.weapon={pic:w[0],dx:w[1],dy:w[2]};}
        if(out.sound){shown.sound=out.sound;out.sound=0;}out.push(shown);last=shown;}
      }
    u.set=s.set;u.pic=s.pic;return {u,out,end:s};});
  const n=Math.max(...tracks.map(t=>t.out.length),shot?shot.from+shot.path.length:0);
  for(let i=0;i<n;i++){const tick={units:{}};for(const t of tracks){const v=t.out[i]||{...t.end,base:true};tick.units[t.u.id]=v;if(v.sound)tick.sound=v.sound;}
    if(shot&&i>=shot.from&&shot.path[i-shot.from])tick.shot=shot.path[i-shot.from];if(i>=n-1||i===(b.starAt??n-1))tick.stars=b.stars;b.film.push(tick);}
  for(const t of tracks)t.u.fx=t.u.fy=undefined;}
function weaponFilm(b,u,w,parry){if(b.T.weaponKind===undefined)return [];let k;if(u.hero){if(!w||w.far||u.hero.class===9||u.hero.class===8)return [];k=BLUNT.includes(w.item.id)?1:KNIVES.includes(w.item.id)?0:2;}
  else{if(u.figure>=22||[8,9,19,20].includes(u.figure))return [];k=2;}
  return [b.T.weaponFilms[(b.T.weaponKind[u.figure]||0)*24+k*8+(parry?4:0)+u.dir]];}
function blowFilms(b,u,t,out,easy,w,tw){
  const swing=(f,wp)=>f.hero?wp&&!(f.hero.class===9&&wp.item.id===133)?21:45:[8,9,19,20].includes(f.figure)?45:21,part=(f,o,wp,first)=>{const k=facing(f,o),turns=turnFilms(f,k),list=[],strikes=first||f===t&&out.riposte,moves=first||!easy&&(f.hero?wasReady(f):true);
    if(!first&&!strikes&&!moves&&!f.dead)return null;let wait=5;if((first||moves||strikes)&&turns.length){list.push({hold:turns.length===1?2:0},...turns,{hold:1});f.dir=k;wait=0;}
    const go=swing(f,wp),guard=go+4,arms=weaponFilm(b,f,wp,!first);list.push({weapons:1});
    if(first)list.push(go+f.dir);else if(moves)list.push(guard+f.dir);
    if(first&&out.again||!first&&out.riposte)list.push((first?go:guard)+f.dir);
    if(f.dead)list.push(20);return {unit:f,list,wait,weapon:out.again&&first||out.riposte&&!first?[...arms,...arms]:arms};};
  const wasReady=f=>!f.asleep&&!f.stone&&!f.out;
  const parts=[part(u,t,w,true),part(t,u,tw,false)].filter(Boolean);film(b,parts);for(const f of [u,t])if(f.out)rest(b,f);}
function shotFilms(b,u,t,kind){const k=facing(u,t),turns=turnFilms(u,k),list=turns.length?[...turns]:[{hold:3}];u.dir=k;list.push((u.hero?{3:33,4:57,5:61}[kind]:33)+k);
  const path=[],n=apart(u,t);for(let i=1;i<n;i++)path.push({kind,dir:k,x:u.x+STEP[k][0]*i,y:u.y+STEP[k][1]*i});
  const stars=b.stars;b.stars=[];film(b,[{unit:u,list}]);b.stars=stars;const L=t.dead?[{unit:t,list:[{hold:n},20]}]:[{unit:t,list:[]}];
  film(b,L,{from:0,path});rest(b,u);if(t.out)rest(b,t);}

// ---------- pictures ----------
// MFIGS, WFIGS and MONSTER hold picture sets one after another; the .TAB files say where each starts.
function openFigures(arc,T){const S=[['MFIGS',1],['WFIGS',45],['MONSTER',89]].map(([n,first])=>{const t=arc.get(n+'.TAB');return {first,data:arc.get(n),starts:seq(t.length>>2).map(i=>u32(t,4*i))};}),cache=new Map();
  const set=n=>{if(!cache.has(n)){let v=null;const s=[...S].reverse().find(s=>n>=s.first);if(s&&n>0&&s.starts[n-s.first]!==undefined)try{v=R.openNVF(s.data.subarray(s.starts[n-s.first],s.starts[n-s.first+1]??s.data.length));}catch(e){}cache.set(n,v);}return cache.get(n);};
  return {set,get(figure,which,pic){const v=set(T.figures[figure].sets[which]);return v&&pic<v.count?v.get(pic):null;},things:R.openNVF(arc.get('FIGHTOBJ.NVF')),weapons:R.openNVF(arc.get('WEAPONS.NVF')),shots:R.openNVF(arc.get('SPELLOBJ.NVF')),
    films:{bodies:readFilms(arc.get('ANI.DAT')),weapons:readFilms(arc.get('WEAPANI.DAT'))},arc,backs:{}};}
const W=320,H=200,spot=(x,y)=>({x:10+10*(x+y),y:118+5*(x-y)});
function background(art,n){if(!art.backs[n]){const p=R.unpack(art.arc.get(BACKS[n]||BACKS[0]));art.backs[n]={pixels:p.subarray(0,W*H),colours:p.subarray(W*H+2,W*H+98)};}return art.backs[n];}
function palette(b,art){const pal=new Uint8Array(768),bg=background(art,b.field.back),set=(from,c)=>{for(let i=0;i<c.length;i++)pal[3*from+i]=(c[i]&63)*255/63|0;};if(b.T.colours)set(0,b.T.colours);set(96,bg.colours);if(b.T.bright)set(128,b.T.bright);return pal;}
function put(out,p,x,y,from=0,to=p.w){for(let r=Math.max(0,-y);r<p.h&&y+r<H;r++)for(let c=Math.max(from,-x);c<to&&x+c<W;c++){const v=p.pixels[r*p.w+c];if(v)out[(y+r)*W+x+c]=v;}}
// The battlefield as a 320 x 200 picture; tick: one entry of b.film, or nothing for how things stand.
function paint(b,art,tick,marks=[]){
  const out=new Uint8Array(W*H);out.set(background(art,b.field.back).pixels);const L=[],O=b.T.things||[];
  for(const t of b.field.things){const p=t.shot?art.shots.get(t.shot):art.things.get(t.pic),s=spot(t.x,t.y),o=O[t.pic]||{x:0,y:0};const go=()=>put(out,p,s.x-(p.w>>1)+o.x,s.y-p.h+o.y);if(t.floor)go();else L.push({x:t.x,y:t.y,z:t.pic>=58&&t.pic<=61?-1:50,go});}
  // tile: the outline the game itself draws round a square, under the feet of whoever stands there
  for(const m of marks)if(m.tile){const s=spot(m.x,m.y);L.push({x:m.x,y:m.y,z:1,go(){for(let r=-5;r<=5;r++){const n=2*(5-Math.abs(r)),y=s.y-2+r;if(y>=0&&y<H)for(const x of [s.x-1-n,s.x-n,s.x-1+n,s.x+n])if(x>=0&&x<W)out[y*W+x]=m.colour;}}});}
  for(const m of marks)if(!m.tile){const s=spot(m.x,m.y);for(let r=-4;r<=4;r++){const n=9-2*Math.abs(r);for(const c of [-n,n]){const i=(s.y-3+r)*W+s.x+c;if(i>=0&&i<out.length&&s.x+c>=0&&s.x+c<W)out[i]=m.colour;}}}
  for(const u of b.units){if(!u.here||u.gone&&!(tick&&tick.units[u.id]))continue;const v=tick&&tick.units[u.id]||{x:u.x,y:u.y,set:u.set,pic:u.pic,base:true},g=b.T.figures&&b.T.figures[u.figure];if(!g)continue;
    if(u.mushroom&&!u.dead){const p=art.shots.get(26),s=spot(v.x,v.y);L.push({x:v.x,y:v.y,z:99,go:()=>put(out,p,s.x-(p.w>>1),s.y-p.h)});continue;}
    const p=art.get(u.figure,v.set,v.pic);if(!p)continue;const s=spot(v.x,v.y);let o=[0,0];
    if(u.hero){if(v.base&&v.pic===g.dead)o=g.offsets[4];else if(v.base&&v.pic>=g.faint&&v.pic<g.faint+4)o=g.faintOffsets[v.pic-g.faint];}else o=v.pic<4&&v.base?g.offsets[v.pic]:v.base?g.offsets[4]:g.offsets[u.dir];
    const x=s.x-(p.w>>1)+o[0]+(v.dx||0),y=s.y-p.h+o[1]-(v.dy||0),z=u.dead||u.out?5:99;
    if(u.large){const k=u.dead?1:u.dir,right=k===0||k===3;L.push({x:v.x,y:v.y,z,go:()=>put(out,p,x,y,right?16:0,right?32:16)},{x:v.x-STEP[k][0],y:v.y-STEP[k][1],z:10,go:()=>put(out,p,x,y,right?0:16,right?16:32)});}
    else L.push({x:v.x,y:v.y,z,go(){put(out,p,x,y);if(v.weapon){const w=art.weapons.get(v.weapon.pic);put(out,w,x+p.w-14+v.weapon.dx,y-v.weapon.dy);}}});}
  L.sort((a,c)=>a.x-c.x||c.y-a.y||a.z-c.z);for(const e of L)e.go();
  if(tick&&tick.shot){const q=tick.shot,p=art.shots.get(q.pic??{3:12,4:16,5:20}[q.kind]+q.dir),s=spot(q.x,q.y);put(out,p,s.x-(p.w>>1),s.y-20-(p.h>>1));}
  return {w:W,h:H,pixels:out,palette:palette(b,art)};}
// A .VOC sound: blocks of type, u24 length; type 1 holds a rate byte, a packing byte (0 = none) and 8 bit samples.
function readVoc(b){let p=u16(b,20),rate=11025;const L=[];while(p<b.length&&b[p]){const len=b[p+1]|b[p+2]<<8|b[p+3]<<16,o=p+4;
    if(b[p]===1&&b[o+1]===0){rate=Math.round(1e6/(256-b[o]));L.push(b.subarray(o+2,o+len));}else if(b[p]===2)L.push(b.subarray(o,o+len));p=o+len;}
  const samples=new Float32Array(L.reduce((n,x)=>n+x.length,0));let i=0;for(const x of L)for(const v of x)samples[i++]=(v-128)/128;return {rate,samples};}
const squareAt=(px,py)=>{let best=null;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const s=spot(x,y),e=Math.abs(px-s.x)/10+Math.abs(py-(s.y-3))/5;if(e<=1.01&&(!best||e<best.e))best={x,y,e};}return best;};

const api={findBattle,readField,readFilms,openFigures,start,next,auto,act,castTargets,spellsOf,strike,shoot,monsterShot,targets,touches,reach,way,wayOut,walk,check,finish,paint,readVoc,squareAt,spot,skillOf,damageOf,weaponOf,ammo,worn,inLine,unitAt,fighting,canAct,tail,cell,blocked,newRound,hurt,rest,bandOf,RULES,PRESETS,STEP,SPECIAL,BACKS,HURLED,N};
if(node)module.exports=api;else root.ROA1BATTLE=api;
})(typeof self!=='undefined'?self:this);
