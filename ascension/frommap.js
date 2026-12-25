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
const PICS=['KCRACK','KBRICK','KOVEN','KDIRT','KCARVE','KLAVA','KASH','KMOUTH','KDOOR','KGATE','KIRON','KROOF'];
const FLOOR=[[/lava/i,'KLAVA'],[/oven|iron|metal/i,'KIRON'],[/brick/i,'KBRICK'],[/carved|tile|marble/i,'KCARVE'],[/ash|cinder|dirt|earth|mud|grass/i,'KASH']];
const floorPic=n=>{for(const [re,p] of FLOOR)if(re.test(n||''))return p;return /crack/i.test(n||'')?'KCRACK':'KBRICK';};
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
  const sectors=R.map(r=>{const door=r.moves==='door';return {floor:r.floor*gz,ceil:door?r.floor*gz:r.ceiling*gz,floorTex:floorPic((surf[r.surface]||{}).name),ceilTex:r.sky?'F_SKY1':pic(r.roof,'KROOF'),
    light:Number.isFinite(+r.light)?Math.max(0,Math.min(255,+r.light)):176,special:GLOW[r.glow]||0,tag:0};});
  const wall=i=>pic(R[i].wall,'KBRICK');
  /* every side, walked so that its own room is on the right */
  const dir=new Map();
  R.forEach((r,i)=>{[r.pts,...(r.holes||[])].forEach((l,n)=>{let L=l.slice();const a=area(L.map(k=>vertices[k]));if(n===0?a>0:a<0)L.reverse();
    for(let k=0;k<L.length;k++)dir.set(L[k]+'>'+L[(k+1)%L.length],i);});});
  /* How the walls are dressed. Plain pictures are laid by where the wall stands, so they run on unbroken round a room and
     from room to room. A feature picture (the oven mouths) is not wallpaper: it is one row standing at the floor people
     walk on, a whole number of mouths to each straight wall, with plain brick under and over; low rooms, short walls,
     steps and lintels get plain brick. A door's face is the one place a feature picture is used whole. (ours) */
  const FEATURE={KOVEN:{plain:'KBRICK',row:'KMOUTH',wide:288,tall:288}},plain=p=>FEATURE[p]?FEATURE[p].plain:p;
  const beside=R.map(()=>new Set());for(const [k,r1] of dir){const [a,b]=k.split('>'),r2=dir.get(b+'>'+a);if(r2!==undefined&&r2!==r1)beside[r1].add(r2);}
  const baseOf=i=>{const fl=sectors[i].floor;if(!lava(R[i]))return fl;const up=[...beside[i]].filter(o=>!lava(R[o])&&sectors[o].floor>fl&&R[o].moves!=='lift').map(o=>sectors[o].floor);return up.length?Math.min(...up):fl;};
  const solid=(a,b)=>!dir.has(b+'>'+a)||(D.walls||{})[a<b?a+'-'+b:b+'-'+a]==='wall';
  const runs=new Map();   /* 'a>b' of a bare wall -> where it lies along its straight run, and how long the run is */
  R.forEach((r,i)=>{[r.pts,...(r.holes||[])].forEach((l,n)=>{let L=l.slice();const ar=area(L.map(k=>vertices[k]));if(n===0?ar>0:ar<0)L.reverse();const N=L.length,E=[];
    for(let k=0;k<N;k++){const a=L[k],b=L[(k+1)%N],A=vertices[a],B=vertices[b],len=Math.hypot(B.x-A.x,B.y-A.y)||1;E.push({a,b,len,ux:(B.x-A.x)/len,uy:(B.y-A.y)/len,solid:solid(a,b)});}
    const joins=k=>{const p=E[(k+N-1)%N],q=E[k];return p.solid&&q.solid&&Math.abs(p.ux*q.uy-p.uy*q.ux)<1e-6&&p.ux*q.ux+p.uy*q.uy>0;};
    let s0=0;while(s0<N&&joins(s0))s0++;if(s0===N)s0=0;
    for(let c=0;c<N;){const k=(s0+c)%N;if(!E[k].solid){c++;continue;}let m=1;while(m<N-c&&joins((k+m)%N))m++;let tot=0;for(let j=0;j<m;j++)tot+=E[(k+j)%N].len;let off=0;for(let j=0;j<m;j++){const e=E[(k+j)%N];runs.set(e.a+'>'+e.b,{off,len:e.len,total:tot});off+=e.len;}c+=m;}});});
  /* rooms that move: the pictures on their faces ride with them, and are not laid by where the wall stands */
  const moves=new Set();R.forEach((r,i)=>{if(['door','lift','crusher'].includes(r.moves))moves.add(i);});for(const t of D.triggers||[])for(const d of t.does||[])if(d.act==='floor'||d.act==='ceiling')for(const id of d.rooms||[])if(idx.has(id))moves.add(idx.get(id));
  const ride=(d,a,b)=>{const A=vertices[a],B=vertices[b],len=Math.hypot(B.x-A.x,B.y-A.y)||1;d.world=false;d.xoff=(A.x*(B.x-A.x)+A.y*(B.y-A.y))/len;};
  const sides=[],lines=[],blocks=[],leaves=[],done=new Set();
  const side=(sec,o,a,b)=>{const d={xoff:0,yoff:0,upper:'-',lower:'-',middle:'-',sector:sec,world:true,base:0};
    if(o<0){const w=wall(sec),F=FEATURE[w],run=runs.get(a+'>'+b);d.middle=plain(w);
      if(F&&run){const base=baseOf(sec),n=Math.round(run.total/F.wide);if(n>=1&&run.total>=F.wide*.55&&sectors[sec].ceil-base>=F.tall*.55)d.band={pic:F.row,base,fit:[run.off/run.total*n,(run.off+run.len)/run.total*n]};}
      if(!d.band&&d.middle==='KBRICK'&&!lava(R[sec])&&!moves.has(sec)&&sectors[sec].ceil-sectors[sec].floor>=96)d.foot='KFOOT';}   /* blackened blocks and drifted ash where a plain brick wall meets the floor */
    else if(R[o].moves==='door'&&R[o].hidden){d.upper=plain(wall(sec));d.lower=plain(wall(o));ride(d,a,b);}   /* a door made to look like the wall it is in */
    else if(R[o].moves==='door'){d.upper=R[o].held?'KGATE':'KDOOR';d.lower=plain(wall(o));d.world=false;d.center=true;}   /* the door's face: its picture whole, centred, riding with the door */
    else{d.upper=plain(wall(sec));d.lower=plain(wall(o));if(d.lower==='KBRICK'&&R[o].moves!=='crusher')d.lip='KRISER';if(moves.has(sec)||moves.has(o))ride(d,a,b);}sides.push(d);return sides.length-1;};
  for(const [k,r1] of dir){const [a,b]=k.split('>').map(Number);if(done.has(k))continue;done.add(k);const back=b+'>'+a,r2=dir.has(back)?dir.get(back):-1;
    if(r2<0||r2===r1){lines.push({v1:a,v2:b,flags:1,special:0,tag:0,front:side(r1,-1,a,b),back:-1});continue;}
    done.add(back);const kind=(D.walls||{})[a<b?a+'-'+b:b+'-'+a]||'open',A=vertices[a],B=vertices[b];
    if(kind==='wall'){lines.push({v1:a,v2:b,flags:1,special:0,tag:0,front:side(r1,-1,a,b),back:-1},{v1:b,v2:a,flags:1,special:0,tag:0,front:side(r2,-1,b,a),back:-1});blocks.push({x1:A.x,y1:A.y,x2:B.x,y2:B.y,solid:true});continue;}
    const f=side(r1,r2,a,b),bk=side(r2,r1,b,a);
    if(kind==='door')leaves.push({x1:A.x,y1:A.y,x2:B.x,y2:B.y,a:r1,b:r2,lo:Math.max(sectors[r1].floor,sectors[r2].floor),hi:Math.min(sectors[r1].ceil,sectors[r2].ceil)});   /* a side marked Door: a door leaf standing in the opening, opened by using it */
    if(kind==='rail'){sides[f].middle='KRAIL';ride(sides[f],a,b);lines.push({v1:a,v2:b,flags:4|1|16,special:0,tag:0,front:f,back:bk});blocks.push({x1:A.x,y1:A.y,x2:B.x,y2:B.y,solid:false});}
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
  const hex=c=>/^#[0-9a-f]{6}$/i.test(c||''),md=D.mood&&typeof D.mood==='object'?D.mood:{},mood={};if(hex(md.fog))mood.fog=md.fog;if(+md.far>=8&&+md.far<=400)mood.far=+md.far;if(md.storm)mood.storm=true;if(md.sky==='kiln')mood.sky='kiln';else if(Array.isArray(md.sky)&&md.sky.length>=2&&md.sky.every(hex))mood.sky=md.sky.slice(0,4);
  const info={map,things,start,parts,triggers,blocks,leaves:leaves.filter(d=>d.hi-d.lo>=40),mood:Object.keys(mood).length?mood:null,
    actions:moving.size?[{action:'floor',trigger:'none',sectors:[...moving],line:-1}]:[],
    sectors:R.map((r,i)=>({index:i,secret:!!r.secret,damage:lava(r)?5:0,light:'steady',surface:lava(r)?'lava':'solid',sky:!!r.sky,floorSky:false,name:r.name||''})),
    report:{name:map.name,format:'rabblings',game:'rabblings',rooms:R.length,walls:lines.length,enemies:things.filter(t=>t.role==='enemy').length,
      warnings:left.length?[left.length+(left.length===1?' thing was':' things were')+' left out, because Ascension does not know '+(left.length===1?'it':'them')+': '+[...new Set(left)].slice(0,6).join(', ')+'.']:[]}};
  return {map,info};}

/* What the map editor's Check tab says about a map meant for Ascension: check(map, start) -> [{bad, text, x, y}].
   start is the game's start if it is on this map ({x, y, dx, dy} in squares), or null. bad: the map cannot be played or
   finished as it stands. x, y: the square to show, when the note is about one place. */
const NAMES={monsters:['gnawling','hollowed','kilnborn','cinderling','weaveleech','bloatmaw','tallyman','warden','kilnking'],take:['crystal','mana','health','shrine','ward-stone red','ward-stone yellow','ward-stone blue'],use:['lever'],other:['brazier','rift']};
function check(m,start){const out=[],D=m&&m.drawn,add=(bad,text,t)=>out.push(Object.assign({bad,text},t?{x:t.x,y:t.y}:null));
  if(!D||!D.rooms||!D.rooms.length){add(true,'There are no rooms yet. Pick Draw and click corner after corner to make one.');return out;}
  const inside=(l,x,y)=>{let c=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const a=D.points[l[i]],b=D.points[l[j]];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
  const roomAt=(x,y)=>D.rooms.findIndex(r=>inside(r.pts,x,y)&&!(r.holes||[]).some(h=>inside(h,x,y)));
  const at=t=>roomAt(t.x+.5+(t.dx||0),t.y+.5+(t.dy||0));
  if(!start)add(true,'The start is not on this map. Pick Start and click inside a room.');else if(at(start)<0)add(true,'The start is not inside a room. Pick Start and click inside one.',start);
  const T=((m.storeys||[])[0]||{}).things||[],known=[],ids=new Set(),groups=new Set();let rifts=0,crystals=0;
  for(const t of T){if(t.kind==='start'||t.kind==='place'||t.kind==='sign')continue;const n=String(t.name||'').toLowerCase(),k=ALIAS[n]||n;
    if(!THINGS[k]){add(false,'"'+(t.name||t.kind)+'" is not something Ascension knows, so the game leaves it out. Select it and choose another.',t);continue;}
    if(at(t)<0){add(false,'A '+k+' is outside every room. Move it into one.',t);continue;}
    known.push(k);if(k==='rift')rifts++;if(k==='crystal')crystals++;const d=t.data||{};if(d.id)ids.add(d.id);if(d.group&&THINGS[k]<21010)groups.add(d.group);}
  if(!rifts)add(true,'There is no rift, so the map cannot be finished. Pick Things and place a rift where the map should end.');
  if(rifts>1)add(false,'There are '+rifts+' rifts. Any one of them ends the map.');
  if(crystals>5)add(false,'There are '+crystals+' crystals. The game counts five.');
  for(const t of D.triggers||[]){const nm=t.name?'"'+t.name+'"':'Something that happens';
    if((t.when==='use'||t.when==='take')&&t.thing&&!ids.has(t.thing))add(false,nm+' waits for a thing called "'+t.thing+'", and nothing on the map has that trigger name.');
    if(t.when==='clear'&&t.group&&!groups.has(t.group))add(false,nm+' waits for the group "'+t.group+'" to be beaten, and no monster is in that group.');
    for(const d of t.does||[])if((d.act==='summon'||d.act==='wake')&&d.group&&!groups.has(d.group))add(false,nm+' calls the group "'+d.group+'", and no monster is in that group.');}
  return out;}
const api={level,check,NAMES,THINGS,PICS,UNIT,floorPic};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAscMap=api;
})(typeof window!=='undefined'?window:globalThis);
