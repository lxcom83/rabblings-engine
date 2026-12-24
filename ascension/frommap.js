/* Rabblings Ascension: a map made in the map editor (drawn rooms), turned into what the game plays.
   No screen and no Three.js here, so it can be tested in node (tests/ascension_map.js).

     RabAscMap.level(map)  ->  {map, info}
   `map` is a Rabblings map as the editor holds it and as its "Save this map" file holds it (rabblings-map, with drawn
   rooms). What comes back has the same shape the game already plays for other maps: points, rooms, sides and lines,
   plus what is ours alone:
     info.parts     rooms that move by themselves: doors, lifts, crushers
     info.triggers  what happens when someone walks in, uses or takes something, or beats a group
     info.blocks    sides nobody can cross though the rooms either side are open (thin walls and railings)
     info.mood      the air: fog colour and reach, the sky's colours, a storm
   One square is m.grid metres and one step m.step metres; the game counts 32 units to the metre.
   (ours) marks a choice of our own. */
(function(root){
'use strict';
const UNIT=32;
/* the pictures a room can name, and the floor a surface's name stands for */
const PICS=['KCRACK','KBRICK','KOVEN','KDIRT','KCARVE','KLAVA'];
const FLOOR=[[/lava/i,'KLAVA'],[/oven|iron|metal/i,'KOVEN'],[/brick/i,'KBRICK'],[/carved|tile|marble/i,'KCARVE'],[/dirt|earth|mud|grass/i,'KDIRT']];
const floorPic=n=>{for(const [re,p] of FLOOR)if(re.test(n||''))return p;return 'KCRACK';};
const pic=(v,d)=>PICS.includes(String(v||'').toUpperCase())?String(v).toUpperCase():d;
/* who and what a thing's name places (the numbers are our own, as in the demo map) */
const THINGS={gnawling:21001,kilnborn:21002,cinderling:21003,warden:21004,weaveleech:21005,tallyman:21006,kilnking:21007,hollowed:21008,bloatmaw:21009,
  crystal:21010,mana:21011,health:21012,shrine:21013,rift:21014,brazier:21015,'ward-stone red':21016,'ward-stone yellow':21017,'ward-stone blue':21018,lever:21019};
const ALIAS={crystals:'crystal',torch:'brazier',lantern:'brazier',lamp:'brazier','mana mote':'mana','healing herb':'health',portal:'rift','rift portal':'rift'};
const GLOW={flicker:17,pulse:8,strobe:3,blink:1};
const FACING={east:0,north:90,west:180,south:270};
const area=p=>{let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=(p[j].x-p[i].x)*(p[j].y+p[i].y);return a/2;};   // above zero: anticlockwise

function level(m){
  const D=m&&m.drawn;if(!D||!Array.isArray(D.rooms)||!D.rooms.length)throw new Error('this map has no drawn rooms to play');
  const gx=(m.grid||2)*UNIT,gz=(m.step||.25)*UNIT,h=m.size[1],surf=m.surfaces||[];
  const vertices=D.points.map(p=>({x:p[0]*gx,y:(h-p[1])*gx}));
  const R=D.rooms,idx=new Map(R.map((r,i)=>[r.id,i]));
  const lava=r=>/lava/i.test((surf[r.surface]||{}).name||'');
  const sectors=R.map(r=>{const door=r.moves==='door';return {floor:r.floor*gz,ceil:door?r.floor*gz:r.ceiling*gz,floorTex:floorPic((surf[r.surface]||{}).name),ceilTex:r.sky?'F_SKY1':pic(r.roof,'KDIRT'),
    light:Number.isFinite(+r.light)?Math.max(0,Math.min(255,+r.light)):176,special:GLOW[r.glow]||0,tag:0};});
  const wall=i=>pic(R[i].wall,'KBRICK');
  /* every side, walked so that its own room is on the right */
  const dir=new Map();
  R.forEach((r,i)=>{[r.pts,...(r.holes||[])].forEach((l,n)=>{let L=l.slice();const a=area(L.map(k=>vertices[k]));if(n===0?a>0:a<0)L.reverse();
    for(let k=0;k<L.length;k++)dir.set(L[k]+'>'+L[(k+1)%L.length],i);});});
  const sides=[],lines=[],blocks=[],done=new Set();
  const side=(sec,o)=>{const d={xoff:0,yoff:0,upper:'-',lower:'-',middle:'-',sector:sec};
    if(o<0)d.middle=wall(sec);else{d.upper=R[o].moves==='door'?pic(R[o].wall,'KOVEN'):wall(sec);d.lower=wall(o);}sides.push(d);return sides.length-1;};
  for(const [k,r1] of dir){const [a,b]=k.split('>').map(Number);if(done.has(k))continue;done.add(k);const back=b+'>'+a,r2=dir.has(back)?dir.get(back):-1;
    if(r2<0||r2===r1){lines.push({v1:a,v2:b,flags:1,special:0,tag:0,front:side(r1,-1),back:-1});continue;}
    done.add(back);const kind=(D.walls||{})[a<b?a+'-'+b:b+'-'+a]||'open',A=vertices[a],B=vertices[b];
    if(kind==='wall'){lines.push({v1:a,v2:b,flags:1,special:0,tag:0,front:side(r1,-1),back:-1},{v1:b,v2:a,flags:1,special:0,tag:0,front:side(r2,-1),back:-1});blocks.push({x1:A.x,y1:A.y,x2:B.x,y2:B.y,solid:true});continue;}
    const f=side(r1,r2),bk=side(r2,r1);
    if(kind==='rail'){sides[f].middle='KRAIL';lines.push({v1:a,v2:b,flags:4|1|16,special:0,tag:0,front:f,back:bk});blocks.push({x1:A.x,y1:A.y,x2:B.x,y2:B.y,solid:false});}
    else lines.push({v1:a,v2:b,flags:4,special:0,tag:0,front:f,back:bk});}
  const map={name:m.name||'A map',format:'rabblings',game:'rabblings',vertices,sectors,sides,lines,things:[],warnings:[]};
  /* things */
  const things=[],left=[];let start=null;
  for(const t of ((m.storeys||[])[0]||{}).things||[]){const x=(t.x+.5+(t.dx||0))*gx,y=(h-(t.y+.5+(t.dy||0)))*gx,d=t.data||{},name=String(t.name||'').toLowerCase();
    if(t.kind==='start'){start={x,y,angle:Number.isFinite(+t.angle)?((90-(+t.angle))%360+360)%360:90,   /* the file counts clockwise from north; the game anticlockwise from east */role:'start',kind:'player',player:1};continue;}
    const known=ALIAS[name]||name,type=THINGS[known];if(!type){if(t.kind!=='place'&&t.kind!=='sign')left.push(t.name||t.kind);continue;}
    things.push({x,y,z:0,angle:Number.isFinite(+d.angle)?+d.angle:270,type,name:known,id:d.id||'',group:d.group||'',ambush:!!d.wait,away:!!d.away,role:type<21010?'enemy':'item',kind:known,skill:{easy:true,normal:true,hard:true},together:false,tid:0});}
  if(m.start&&!start){const s=m.start;start={x:(s.x+.5+(s.dx||0))*gx,y:(h-(s.y+.5+(s.dy||0)))*gx,angle:FACING[s.facing]??90,role:'start',kind:'player',player:1};}
  /* parts and triggers */
  const parts=[],moving=new Set();
  R.forEach((r,i)=>{if(r.moves==='door'){parts.push({s:i,kind:'door',open:r.ceiling*gz,key:r.key||null,held:!!r.held,speed:+r.speed||4});moving.add(i);}
    else if(r.moves==='lift'&&Number.isFinite(+r.low)&&+r.low<r.floor){parts.push({s:i,kind:'lift',top:r.floor*gz,low:+r.low*gz,speed:+r.speed||3});moving.add(i);}
    else if(r.moves==='crusher'){parts.push({s:i,kind:'crusher',top:r.ceiling*gz,low:r.floor*gz+8,speed:+r.speed||3});moving.add(i);}});
  const triggers=[];
  for(const t of D.triggers||[]){const q={id:t.id,name:t.name||'',when:t.when,again:!!t.again,thing:t.thing||'',group:t.group||'',sector:idx.has(t.room)?idx.get(t.room):-1,does:[]};
    if(t.when==='enter'&&q.sector<0)continue;
    for(const d of t.does||[]){const e={act:d.act,sectors:(d.rooms||[]).map(x=>idx.get(x)).filter(x=>x!==undefined),after:+d.after||0,group:d.group||'',text:d.text||'',speed:+d.speed||0};
      if(d.to!==undefined)e.to=d.act==='light'?+d.to:+d.to*gz;if(d.act==='floor'||d.act==='ceiling')for(const s of e.sectors)moving.add(s);q.does.push(e);}
    triggers.push(q);}
  const hex=c=>/^#[0-9a-f]{6}$/i.test(c||''),md=D.mood&&typeof D.mood==='object'?D.mood:{},mood={};if(hex(md.fog))mood.fog=md.fog;if(+md.far>=8&&+md.far<=400)mood.far=+md.far;if(md.storm)mood.storm=true;if(Array.isArray(md.sky)&&md.sky.length>=2&&md.sky.every(hex))mood.sky=md.sky.slice(0,4);
  const info={map,things,start,parts,triggers,blocks,mood:Object.keys(mood).length?mood:null,
    actions:moving.size?[{action:'floor',trigger:'none',sectors:[...moving],line:-1}]:[],
    sectors:R.map((r,i)=>({index:i,secret:!!r.secret,damage:lava(r)?5:0,light:'steady',surface:lava(r)?'lava':'solid',sky:!!r.sky,floorSky:false,name:r.name||''})),
    report:{name:map.name,format:'rabblings',game:'rabblings',rooms:R.length,walls:lines.length,enemies:things.filter(t=>t.role==='enemy').length,
      warnings:left.length?[left.length+(left.length===1?' thing was':' things were')+' left out, because Ascension does not know '+(left.length===1?'it':'them')+': '+[...new Set(left)].slice(0,6).join(', ')+'.']:[]}};
  return {map,info};}

const api={level,THINGS,PICS,UNIT,floorPic};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAscMap=api;
})(typeof window!=='undefined'?window:globalThis);
