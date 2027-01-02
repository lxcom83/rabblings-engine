/* BattleTech: The Crescent Hawk's Inception: the game itself, without a page: walking, houses and their scripts, shops, training, the townsfolk. Our own code;
   the rules are the original's, read in its program; where something is ours it says so. Its words come from the player's copy (btprog.js).
     const g = RabBTGame.create({prog, maps, buildings, film(n) -> bytes|null, art:{border, figures}, amiga}, io)
     await g.run()                     plays until the player quits
     io.show(what)                     the screen has changed ('land' also when the view has moved)
     io.event(ticks) -> Promise        {key}, {click:[x,y]} or null when that many 50ths of a second have gone; ticks 0: waits for ever
     io.way() -> 0-7 or -1             the way the player is holding (north is 0, then by the clock), by key, pad or finger
     io.save(slot, text), io.load(slot) -> text|null
   Places are kept in half tiles over the whole world (0-2047), which is how the original moves. */
(function(root){
'use strict';
const need=n=>typeof module!=='undefined'&&module.exports?require('./'+n+'.js'):null,T=need('btfiles')||root.RabBT,L=need('btland')||root.RabBTLand,SC=need('btscreen')||root.RabBTScreen,RU=need('btrules')||root.RabBTRules,FI=need('btfight')||root.RabBTFight,WO=need('btwork')||root.RabBTWork;
const WAY=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]],NOT_YET={};
/* the world's two words, as scripts hold them, to half tiles */
const wx=v=>(v>>8&15)*128+(v&127),wy=v=>(v>>12&15)*128+(v&127);
/* the order in which a walker tries other ways when his own is shut: turns, each added to the last (tables at 0xf98 of the Amiga's data) */
const TRY=[[0,1,-2,3,-4,5,-6,7],[0,-1,2,-3,4,-5,6,-7]];
function create(D,io){
  const P=D.prog,say=P.say,S=SC.create({windows:P.words('windows',72),menus:P.words('menus',41*8),frames:[24,24,24,12,0].map(n=>P.words('frames',36).slice(n)),border:()=>D.art.border,dos:()=>!D.amiga}),rim=()=>D.amiga?3:14,tint=(amiga,dos)=>D.amiga?amiga:dos,   /* the two versions' own inks, each from its program */
    on=()=>D.amiga?'\x06\x0c\x02\x03':'\x06\x01\x02\x0e';
  const dice=L.random(4,3,2),noise=new Uint8Array(256);for(let i=0;i<256;i++)noise[i]=dice();
  const rules=D.rules||RU.ready(RU.base(P)),places=rules.places.slice(),open=L.create({chart:P.bytes('chart',256),places,patches:P.bytes('patches',1024),wood:P.bytes('wood',64),fliph:P.bytes('fliph',64),flipv:P.bytes('flipv',64),maps:D.maps,noise});
  /* inside: 1 the Star League cache, 2 its map room. The original loads them over the field of the first town and fills the rest with one tile; here they lie over the land */
  let inside=0;const HALL=12,land={...open,
    tile(x,y){if(!inside)return open.tile(x,y);const m=D.maps[inside===2?14:13],u=x-HALL*64,v=y-HALL*64;return u>=0&&v>=0&&u<m.w&&v<m.h?m.tiles[v*m.w+u]:inside===2?241:245;},
    patch:(x,y)=>inside?{kind:200,edge:0}:open.patch(x,y),height:(x,y)=>inside?0:open.height(x,y),deep:(x,y)=>!inside&&open.deep(x,y),place:(x,y)=>inside?14:open.place(x,y)};
  const steps=P.bytes('steps',128),grass=P.bytes('grass',4),menOff=P.bytes('men',16),mechOff=P.bytes('mechs',8),armour=P.bytes('armour',5),scenes=P.bytes('scene',25),fig=D.art.figures,s8=v=>v<<24>>24;
  const six=()=>{for(;;){const r=dice()&7;if(r<=5)return r+1;}};
  /* busy: inside a mission, a fight of the story or the hangar, where (as in the original) there is no menu, so nothing can be saved or loaded half way */
  let busy=false;const alone=async f=>{busy=true;try{return await f();}finally{busy=false;}};
  /* the towns as they came: walls, holes and ruins are made in the maps themselves, and go with a new or loaded game */
  const clean=D.maps.map(m=>m.tiles.slice()),whole=()=>{D.maps.forEach((m,i)=>m.tiles.set(clean[i]));hole=null;inside=0;};let hole=null;
  const G={v:new Uint8Array(100),marks:[],parked:[null,null,null,null],speed:2,places:null};let quit=false,town=null,townNo=0,walkers=[];
  function fresh(){rack=false;G.money=20;G.v.fill(0);G.marks=[];G.parked=[null,null,null,null];whole();G.lost=0;G.places=io.shuffle&&io.shuffle()?RU.shuffle(rules.places,io.roll||(()=>Math.random()*65536|0)):null;G.stock=[0,0,0];G.next=1;G.rate=1;G.films=0;G.alive=true;G.allow=50;G.kit=0;G.surgery=0;G.turns=0;G.seen=new Uint8Array(2048);for(let i=0;i<6;i++)G.seen[0x62c+i*16]=31;
    G.men=Array.from({length:8},()=>null);G.men[0]={name:0,body:8,dex:9,cha:7,skill:[0,0,0,0,0,0,0],weapon:0,in:8,armour:0,points:0,health:80,flags:0,look:150,step:16,way:-1};G.mechs=[null,null,null,null];town=null;townNo=0;walkers=[];places.set(G.places||rules.places);put2(0xc45,0xc019);}
  /* each town's own map says which field it was made for, by its doors. Where the chart has it somewhere else (a mod, a changed program, towns shuffled), its doors and
     every place its scripts name move with it */
  const origin=D.maps.map(m=>{const n=new Map();(m.doorX||[]).forEach((x,i)=>{const y=m.doorY[i];if(x>0&&y>0&&x<2048&&y<2048){const f=(y>>7)*16+(x>>7);n.set(f,(n.get(f)||0)+1);}});return n.size?[...n].sort((a,b)=>b[1]-a[1])[0][0]:-1;});
  const moved=t=>{const o=t>0?origin[t-1]:-1,n=o<0?-1:places.indexOf(t);return n<0?[0,0]:[((n&15)-(o&15))*128,((n>>4)-(o>>4))*128];};
  const real=(x,y)=>{const f=(y>>7)*16+(x>>7),t=origin.findIndex((o,i)=>o===f&&places.includes(i+1))+1,d=moved(t);return [x+d[0],y+d[1]];},put2=(a,b)=>{[G.x,G.y]=real(wx(a),wy(b));visit();};
  const names=i=>P.say(['Jason','Rex','Edward','Russ','Rick','Zeke','Possum','Marco','Rusty','Hunter','Hawk'][i]);
  const V=G;let W=null,K=null,rack=false;   /* rack: the four 'Mechs that stand in the hangar */
  const E={tint,P,G,S,land,dice,six,say,names,toward:(a,b,c,d)=>toward(a,b,c,d),tile:(x,y)=>at(x,y),WAY,wx:v=>wx(v)+moved(townNo)[0],wy:v=>wy(v)+moved(townNo)[1],rules,sunk:(x,y,b)=>sunk(x,y,b),fig:()=>D.art.figures,win:n=>win(n),msg:()=>msg(),tell:s=>tell(s),pause:()=>pause(),event:t=>event(t),hear:(k,h)=>hear(k,h),rows:(...a)=>rows(...a),yesno:a=>yesno(a),amount:()=>amount(),
    look:()=>{nextPhase();draw();S.show(true);io.show('land');},show:()=>show(),back:()=>back(),status:()=>status(true),money:()=>money(),film:(n,h)=>film(n,h),gun:i=>gun(i),coat:i=>coat(i),armour:P.bytes('armour',5),less:P.bytes('less',7),health:m=>say(HEALTH[Math.max(0,Math.min(10,m.health/Math.max(1,m.body)|0))]),ways:null,
    heal:n=>heal(n),give:(a,b,c)=>give(a,b,c),town:()=>crowded(),open:async()=>!V.v[24],hole:on=>breach(on),pressed:()=>io.pressed?io.pressed():false,sheet:()=>D.art.quiz,money10:v=>money10(v),detail:(m,o)=>K.detail(m,o),scavenge:w=>K.scavenge(w),salvage:w=>K.salvage(w),loot:w=>K.loot(w),
    ruin(){const i=places.indexOf(1);if(i>=0){places[i]=11;townNo=0;visit();land.reset();}}};
  E.ways=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'];W=FI.create(E);E.fights=W;K=WO.create(E);
  /* ---- the picture ---- */
  const men=()=>G.men.filter(m=>m&&m.in>=8);
  const at=(x,y)=>land.tile(x+1>>1,y>>1);   /* the tile under a walker */
  const sunk=(x,y,big)=>{const t=at(x,y);if(inside||t>=246||(t&0xf0)>=48)return 0;if(big)return t&(y&1?4:1)?((t&0xf0)===0||(t&0xf0)===32)&&(t&15)===15?16:8:0;const g=grass[((y&1)<<1)|((x&1)^1)];if(!(t&g))return 0;return (t&0xf0)===32?4:2;};
  /* the squares that move: the Arena's crowd and the fences, three pictures each in ANIMATE.ICN, the next one each time the game's main loop goes round and for each picture
     of a fight; not in the town after the attack. Found in the original's program (100b6), the same in both versions */
  const MOVING=[87,88,89,90,91,105,106,107,111,113],moved3=new Map();let phase=0;
  const sheetNo=()=>inside===2?15:townNo;
  function tiles(){const sh=D.art.sheet(sheetNo()),an=D.art.moving;if(!an||!phase||townNo===11||inside)return sh;let l=moved3.get(sh);if(!l){l=[1,2].map(f=>{const c=sh.slice();MOVING.forEach((t,i)=>c.set(an.subarray((1+i*3+f)*256,(2+i*3+f)*256),t*256));return c;});if(moved3.size>3)moved3.clear();moved3.set(sh,l);}return l[phase-1];}
  const nextPhase=()=>{phase=(phase+1)%3;};
  /* the land and all on it, painted w x h dots large with the party's own 8 x 8 cell at cx, cy. bare: only what stands on the land, over colour 16 (see-through).
     stand(id, key, x, y, low, at, way, act): asked for each 'Mech, its feet at x, y; yes: it is shown by other means (btmechs.js) and not painted */
  function paint(px,w,h,cx,cy,bare,stand){const C=W&&W.on?W.cam:G,sh=tiles(),x0=(C.x+1)*8-cx,y0=C.y*8-cy;   /* the land's dot at the picture's left top */
    if(bare)px.fill(16);else for(let ty=y0>>4;ty*16<y0+h;ty++)for(let tx=x0>>4;tx*16<x0+w;tx++){const k=land.tile(tx,ty)*256,X=tx*16-x0,Y=ty*16-y0,u0=Math.max(0,-X),u1=Math.min(16,w-X);for(let v=Math.max(0,-Y);v<16&&Y+v<h;v++)px.set(sh.subarray(k+v*16+u0,k+v*16+u1),(Y+v)*w+X+u0);}
    const put=(f,x,y,low)=>{if(!f)return;for(let v=0;v<f.h-low;v++)for(let u=0;u<f.w;u++){const c=f.px[v*f.w+u],X=x+u,Y=y+v;if(c&&X>=0&&X<w&&Y>=0&&Y<h)px[Y*w+X]=c;}};
    /* fires, holes and wrecks. The original leaves one out when its left top corner is off the picture (Amiga 324c4); so does its own small view here */for(const m of G.marks){if(w===216&&!bare){const a=m[1]-C.x+26,b=m[2]-C.y+12;if(m[1]>>7===C.x>>7?a<13||a>39:a<0||a>127)continue;if(m[2]>>7===C.y>>7?b<0||b>24:b<0||b>127)continue;}const x=cx+(m[1]-C.x)*8,y=cy+(m[2]-C.y)*8;if(!(stand&&x>-40&&y>-40&&x<w+40&&y<h+40&&stand('mark'+((m[0]&126)===124?124:m[0]),m[0]&126,x,y,0,[m[1],m[2]])))put(D.art.figures[m[0]],x,y,0);}
    if(rack)for(let i=0;i<4;i++)put(fig[146],cx+(E.wx(0xd13)+i*4-C.x)*8,cy+(E.wy(0x702c)-C.y)*8,0);
    if(W&&W.on){W.paint(put,x=>Math.round(cx+(x-C.x)*8),y=>Math.round(cy+(y-C.y)*8),w,h,px,stand);return;}
    let j=0;G.men.forEach((m,i)=>{if(!m||m.in<8)return;const dx=s8(menOff[j]),dy=s8(menOff[8+j]),low=sunk(G.x+dx,G.y+dy);j++;if(!(stand&&stand(m.look===150?'hero':'friend','m'+(i+4),cx+dx*8+4,cy+dy*8+7,low,[G.x+dx,G.y+dy],m.way,null)))put(fig[m.look+m.step],cx+dx*8,cy+dy*8,low);});
    walkers.forEach((q,i)=>{if(q.wait)return;const x=cx+(q.x-G.x)*8,y=cy+(q.y-G.y)*8,low=sunk(q.x,q.y);if(!(stand&&x>-40&&y>-40&&x<w+40&&y<h+40&&stand('town','w'+i,x+4,y+7,low,[q.x,q.y],q.way,null)))put(fig[254+q.step],x,y,low);});
    let n=0;for(const [i,m] of G.mechs.entries())if(m){const dx=s8(mechOff[n]),dy=s8(mechOff[4+n]);n++;m.sunk=sunk(G.x+dx,G.y+dy,true);if(!(stand&&stand(m.id,'m'+i,cx+dx*8+4,cy+dy*8+5,m.sunk,[G.x+dx,G.y+dy],m.way,null)))put(fig[m.look+m.step],cx+dx*8-8,cy+dy*8-16,m.sunk);}}
  const draw=()=>{for(const m of G.marks)if((m[0]&126)===124)m[0]^=1;paint(S.land,216,200,104,96);};   /* fires flicker once for each picture, however often it is painted */
  const corner=(cx,cy)=>{const C=W&&W.on?W.cam:G;return [(C.x+1)*8-cx,C.y*8-cy];},sheet=sheetNo,
    /* the towns within a stretch of the world, in tiles: [number, its field's left top, its doors in dots from there; across, the game counts from half a tile further on (as in at and corner)] */
    townsIn=(x0,y0,x1,y1)=>{const l=[];for(let fy=Math.max(0,y0>>6);fy<=y1>>6;fy++)for(let fx=Math.max(0,x0>>6);fx<=x1>>6;fx++){const n=land.place(fx*64+32,fy*64+32);if(!n||!D.maps[n-1])continue;const m=D.maps[n-1],[dx,dy]=moved(n),d=[];(m.doorX||[]).forEach((x,i)=>{const a=(x+dx+1)*8-fx*1024,b=(m.doorY[i]+dy)*8-fy*1024;if(x>0&&a>0&&b>0&&a<1024&&b<1024)d.push([a+4,b+4]);});l.push([n,fx*64,fy*64,d]);}return l;};   /* the land's dot at a picture's left top, and whose tiles are in use */
  const look=()=>{draw();S.show(true);io.show('land');};
  /* ---- windows, waiting and choosing ---- */
  const show=()=>io.show();
  const win=n=>{S.open(n);},msg=()=>{S.open(7);S.frame(0);};
  const event=async t=>{show();return io.event(t||0);};
  /* a noise, and the while the original stands still after it */
  const hear=async(k,how)=>{const n=io.noise?io.noise(k,how):0;if(n)await event(n);};
  async function pause(){await event(25);for(;;){const e=await event(0);if(e)return;}}   /* half a second first, so that a key held for walking does not skip the words */
  async function tell(s){S.print(s);await pause();}
  /* a menu opens on the row chosen last time, and the shops look there for what was wanted */
  const last={};
  async function menu(n,rows,first){const c=S.choices(n,rows);if(first!=null)last[n]=first;let k=last[n]<c.n?last[n]:0;const flip=()=>{S.mark(c.x,c.y+k,c.w);S.bar={x:c.x,y:c.y+k,w:c.w};};flip();
    for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[1]>>3)-c.y,x=e.click[0]>>3;if(x>=c.x&&x<c.x+c.w&&q>=0&&q<c.n){flip();k=q;flip();show();last[n]=k;S.bar=null;return k;}continue;}
      const a=e.key;if(a==='Enter'||a===' '||a==='ok'){last[n]=k;S.bar=null;return k;}   /* the row chosen stays lit, as in the original */if(a==='ArrowUp'||a==='ArrowDown'){flip();k=(k+(a==='ArrowUp'?c.n-1:1))%c.n;flip();}}}
  async function yesno(first){S.bar=null;let yes=first!==0;const w=S.w,ink=w.ink;S.print('\r');const y=w.cy=Math.min(w.cy,w.h-1);const put=()=>{w.cx=0;w.cy=y;S.print(yes?on()+'Yes\x06\x0f\x02\x00 No ':'\x06\x0f\x02\x00Yes '+on()+'No\x06\x0f\x02\x00 ');};put();
    for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[0]>>3)-w.x;if((e.click[1]>>3)===w.y+y&&q>=0&&q<7){yes=q<4;put();break;}continue;}const a=e.key;if(a==='ArrowLeft')yes=true;else if(a==='ArrowRight')yes=false;else if(a==='y'||a==='Y'){yes=true;put();break;}else if(a==='n'||a==='N'){yes=false;put();break;}else if(a==='Enter'||a===' '||a==='ok')break;put();}
    w.ink=ink;show();return yes;}   /* what comes next goes on behind it, on the same line, as in the original */
  /* a sum typed in: seven figures at most, as in the original. Up and down change it by a step, left and right make the step ten times larger or smaller (ours, for a controller) */
  async function amount(){let s='0',by=10;const w=S.w,x=w.cx,y=Math.min(w.cy,w.h-1);w.ink=tint(10,2);for(;;){w.cx=x;w.cy=y;S.print(s);S.rect((w.x+w.cx)*8,(w.y+w.cy)*8,(w.x+w.w)*8-1,(w.y+w.cy)*8+7,0);show();const e=await io.event(0,'number');if(!e)continue;const a=e.key;if(a==='Enter'||a==='ok')break;if(/^\d$/.test(a)&&s.length<7)s=(s==='0'?'':s)+a;else if(a==='Backspace')s=s.slice(0,-1)||'0';else if(a==='Escape')s='0';else if(a==='ArrowUp'||a==='ArrowDown')s=String(Math.max(0,Math.min(9999999,+s+(a==='ArrowUp'?by:-by))));else if(a==='ArrowLeft')by=Math.min(1e6,by*10);else if(a==='ArrowRight')by=Math.max(1,by/10);}w.ink=15;return +s;}
  function status(all){const now=S.now;S.use(3);S.frame(3);if(all)S.clear();S.line('BDC',9,13,15,0);let row=14;
    for(const m of G.men){if(!m||row>20)continue;S.line(names(m.name),1,row,15,0);const bar=(v,c,lost)=>{const x=c*8,y=row*8,line=(a,b,d,e)=>S.rect(a,b,d,e,rim());line(x+1,y,x+5,y);line(x,y+1,x,y+13);line(x+6,y+1,x+6,y+13);line(x+1,y+14,x+5,y+14);S.rect(x+2,y+14-v,x+4,y+13,10);if(lost)S.rect(x+2,y+14-v,x+4,y+14-v+lost,D.amiga?2:4);};
      const h=m.health/10|0;bar(m.body,9,m.body-(h||1));bar(m.dex,10);bar(m.cha,11);row+=2;}
    money();S.use(4);S.frame(4);S.use(now);}
  function money(){const n=S.now;S.use(3);S.at(0,9);S.print(say('\x06\x0fC-Bills:'));S.w.ink=10;S.w.cx=0;S.print(String(G.money).padEnd(10));S.w.ink=15;S.use(n);}
  /* ---- films in the small window ---- */
  async function film(n,how){if(!n&&n!==0)return;const r=dice()&[3,15,63][G.films],run=r===0||how===2||(n!==16&&(n===0||n>7||n===6||n===2));if(!run)return;let b;try{b=D.film(n);}catch(e){return;}if(!b)return;let fr;try{fr=SC.film(b);}catch(e){return;}const old=S.now;let shown=0;
    for(let k=n===8?7:1;k>0;k--)for(const [i,f] of fr.entries()){if(io.reel)io.reel(n,++shown);for(let y=0;y<88;y++)S.px.set(f.px.subarray(y*88,y*88+88),(y+8)*320+8);if(io.film)io.film(n,i,fr.length,f.px);const e=await event(f.ticks);if(e){k=0;break;}}
    if(!how){await event(50);S.open(4);}S.use(old);}
  /* ---- towns and the people in them ---- */
  function visit(){const n=land.place(G.x>>1,G.y>>1);if(!n||n===townNo&&town)return;townNo=n;const map=D.maps[n-1],[dx,dy]=moved(n),by=(l,d)=>l.map(v=>v>0&&v<2048?v+d:v);town={...map,doorX:by(map.doorX,dx),doorY:by(map.doorY,dy),outX:by(map.outX,dx),outY:by(map.outY,dy)};town.doors=town.doorX.map((x,i)=>({x,y:town.doorY[i],name:town.houses[i],building:town.building[i],outX:town.outX[i],outY:town.outY[i]}));
    walkers=Array.from({length:8},(_,i)=>{const a=dice()&7,b=town.walk[a]&15;return {name:town.people[i],from:a,to:b,x:town.doorX[a],y:town.doorY[a],wait:n<=10?1:-1,step:16,pace:0,way:0,walk:-1};});}
  let wind=30,side=0;
  function folk(){if(!town)return;for(const w of walkers){if(w.wait<0)continue;
      if(w.wait>0){w.wait--;if(!w.wait){w.x=town.doorX[w.from];w.y=town.doorY[w.from];}continue;}
      const near=(v,p)=>v>(p&~15)-16&&v<(p|15)+16;if(!near(w.x,G.x)||!near(w.y,G.y))continue;
      const X=town.doorX[w.to],Y=town.doorY[w.to];walk(w,X,Y);
      if(w.walk!==w.way){w.walk=w.way;w.pace=0;}w.step=steps[64+w.way*8+2+w.pace];w.pace=w.pace+1&3;
      if(w.x===X&&w.y===Y){w.wait=(dice()&31)||32;w.from=w.to;w.to=town.walk[w.from]&15;w.x=w.y=-99;}}}
  function toward(x,y,X,Y){const dx=X-x,dy=Y-y,ax=Math.abs(dx),ay=Math.abs(dy);if(!dx&&!dy)return -1;let a=0,b=0;if(dy*2>=ax&&dy>0)b=1;if(-dy*2>=ax&&dy<0)b=-1;if(dx*2>=ay&&dx>0)a=1;if(-dx*2>=ay&&dx<0)a=-1;return WAY.findIndex(w=>w[0]===a&&w[1]===b);}
  function walk(w,X,Y){if(!--wind){wind=30;side^=1;}let d=toward(w.x,w.y,X,Y);if(d<0)return;const t=d-w.way&7;let a=w.way;if(t)a=t<5?a+1&7:a-1&7;for(const q of TRY[side]){a=a+q&7;const x=w.x+WAY[a][0],y=w.y+WAY[a][1];if(at(x,y)<85){w.x=x;w.y=y;w.way=a;return;}}}
  /* ---- the player's own step: true when nothing is in the way ---- */
  async function step(d){const [dx,dy]=WAY[d];let hit=false;G.asked=false;
    const px=G.x>>4,py=G.y>>4,nx=dx<0&&!(G.x&15)?-1:dx>0&&(G.x&15)===15?1:0,ny=dy<0&&!(G.y&15)?-1:dy>0&&(G.y&15)===15?1:0;
    if((nx||ny)&&land.deep(px+nx,py+ny)){G.asked=true;msg();await tell(say('The water is too'));return false;}
    const wall=inside===2?139:inside?33:85,doors=town&&!inside?town.doors:[];
    for(const [i,m] of men().entries()){const x=G.x+s8(menOff[i])+dx,y=G.y+s8(menOff[8+i])+dy;
      if(!G.asked&&town&&!inside&&land.place(x>>1,y>>1)===townNo)for(let k=0;k<12;k++)if(doors[k].x===x&&doors[k].y===y&&doors[k].name){G.asked=true;msg();S.print(say('Will you enter the'));S.print(doors[k].name);S.print('?');if(await yesno(1))await enter(k);break;}
      if(at(x,y)>=wall){hit=true;if(inside)await cache(x,y,at(x,y));break;}}
    /* a 'Mech is two tiles wide, and may miss a door by one to either side */
    let n=0;if(!hit)for(const m of G.mechs){if(!m)continue;const x=G.x+s8(mechOff[n])+dx,y=G.y+s8(mechOff[4+n])+dy;n++;const t=x+1>>1;if(land.tile(t,y>>1)>=wall||land.tile(x&1?t-1:t+1,y>>1)>=wall)hit=true;
      if(!G.asked&&town)for(let k=0;k<12;k++)if(doors[k].name&&doors[k].y===y&&Math.abs(doors[k].x-x)<2){G.asked=true;msg();S.print(say('Will you enter the'));S.print(doors[k].name);S.print('?');if(await yesno(1))await enter(k);break;}
      if(hit)break;}
    if(hit)return false;
    const X=G.x+dx,Y=G.y+dy;if(X>=0&&X<2048)G.x=X;if(Y>=0&&Y<2048)G.y=Y;visit();return true;}
  /* ---- houses: the scripts ---- */
  async function enter(k){V.v[10]=1;G.house=k;let b=k;if(k!==18&&k<22)b=town.building[k];
    if(b===0&&!V.v[20]&&!(await quiz())){/* the quiz was passed or failed: see below */}
    if(b===0&&V.v[20])return back();
    try{await visitHouse(b);}catch(e){if(e!==NOT_YET)throw e;await later();}
    back();if(G.out){G.out=false;}}
  async function visitHouse(b){if(scenes[b])await film(scenes[b],1);await script(D.buildings[b]);V.v[14]=others();
    if(!V.v[50]&&(b===8||b===10)&&V.v[48]&&!V.v[24]&&V.v[14]){win(6);S.print(say('When you get outside'));await tell(say("holoviewer to watch"));await disk();}
    else if(b===19&&V.v[14])await disk();
    if(b===20&&V.v[54]){for(let i=0;i<8;i++)G.seen[(96+i)*16+12]=0;await goIn();}}   /* the map of the first town's field begins anew for the cache */
  /* ---- the Star League cache: a maze of doors, each with a red, a blue and a yellow code; terminals give a code each, the card holds one of each colour. In the map room
     the right stars have to be lit for the white code; then the power, the store and the message to Katrina. Its tables are the player's own program's */
  const C7=v=>v&127,hall=()=>D.maps[13],coded=(n,k)=>P.bytes(n,12)[k]-1&255,CODES=['doorRed','doorBlue','doorYellow'];
  const spent=k=>{for(let d=0;d<11;d++)if(V.v[67+d]&&CODES.some(n=>coded(n,d)===k))return true;return false;};
  const wait=async n=>{look();show();await io.event(n,'walk');};
  async function slide(k,quiet){const m=hall(),x=P.bytes('doorX',12)[k]>>1,y=P.bytes('doorY',12)[k]>>1,f=P.bytes('doorShow',12);if(k===11)V.v[59]=V.v[60]=V.v[61]=255;V.v[67+k]=1;if(!quiet)await hear(14);for(let i=quiet?2:0;i<3;i++){for(let j=0;j<4;j++)m.tiles[y*m.w+x+j]=f[i*4+j];if(!quiet)await wait(20);}}
  async function door(x,y){const X=C7(x+1)&126,Y=C7(y)&126,dx=P.bytes('doorX',12),dy=P.bytes('doorY',12);let k=0;while(k<12&&(dx[k]!==X||dy[k]!==Y))k++;if(k===12)return;
    if(k<11){const ok=CODES.map((n,i)=>V.v[59+i]===coded(n,k));if(ok.includes(false)){msg();['Incorrect RED','Incorrect BLUE','Incorrect YELLOW'].forEach((t,i)=>{if(!ok[i])S.print(say(t));});await pause();G.asked=true;return;}}await slide(k);}
  async function terminal(x,y){const X=C7(x+1),Y=C7(y),tx=P.bytes('termX',33),ty=P.bytes('termY',33);for(let k=0;k<33;k++){if(ty[k]!==Y||X<tx[k]||X>=tx[k]+3)continue;G.asked=true;msg();if(spent(k)){await tell(say("You've already used this terminal"));continue;}
      const c=P.bytes('termKind',33)[k];S.print(say('Security Terminal.'));S.print(P.exact(['RED','BLUE','YELLOW'][c]));S.print(P.exact(' code '));S.w.ink=10;S.print(String(k+1));S.print(say(' on your code key?'));if(await yesno(1))V.v[59+c]=k;}}
  async function cache(x,y,t){const X=C7(x+1),Y=C7(y),says=async s=>{msg();await tell(say(s));G.asked=true;};
    if(inside===2){const m=D.maps[14];if(t===148){msg();await tell(say('You easily scale the ladder'));inside=1;V.v[66]=0;G.x=HALL*128+0x45;G.y=HALL*128+0x39;G.asked=true;look();}
      else if(t>150&&t<241){m.tiles[(Y>>1)*m.w+(X>>1)]^=1;look();await hear(16);}
      else if(t===140||t===141){const right=P.words('password',7).map(v=>{const c=v>>6;return ((c>>2)*8+(v>>3&7))*m.w+(c&3)*8+(v&7);}),lit=[];m.tiles.forEach((v,i)=>{if(v>150&&v<241&&!(v&1))lit.push(i);});msg();
        if(lit.length===7&&right.every(i=>lit.includes(i))){await hear(17);await tell(say('Password accepted.'));V.v[62]=1;}else{await hear(18);await tell(say('Incorrect password.'));for(const i of lit)m.tiles[i]--;}G.asked=true;}
      return;}
    if(t>125&&t<129)await door(x-(t-126)*2,y);
    if(t===245&&C7(x)>0&&C7(x)<5&&Y===0x54){const m=hall(),h=P.bytes('hall',18);for(let v=0;v<6;v++)for(let u=0;u<3;u++)m.tiles[(40+2+v)*m.w+u]=h[v*3+u];look();await says('Part of the hallway here');}
    if(t===182||t===183)await terminal(x,y);
    if(t>245&&!V.v[63])await script(D.buildings[22]);
    if(t===131||t>164&&t<168)await says('These boxes are full of');
    if(t===77&&((X&126)===4&&(Y&126)===4||(X&126)===2&&(Y&126)===14)){if(!V.v[64])await says('It seems the power to');else if(V.v[62]!==1)await says('Incorrect WHITE code.');else if(!V.v[65])await says('You want to radio Katrina');else{await script(D.buildings[25]);G.asked=true;G.won=true;}}
    if((t===58||t===61)&&(X&126)===78&&(Y&126)>=12&&(Y&126)<=17){await says('You have turned on the power');V.v[64]=1;}
    if(t===40){if((X&126)===124&&(Y&126)===4){await script(D.buildings[24]);V.v[65]=1;G.asked=true;}
      if((X&126)===72&&(Y&126)===56){if(V.v[62]===1)return says('You already have the WHITE');msg();await tell(say('You peer down the hole'));S.clear();await tell(say('You climb down the ladder'));D.maps[14].tiles.set(clean[14]);inside=2;V.v[66]=1;G.x=HALL*128+4;G.y=HALL*128+0x22;G.asked=true;look();}}
    if(G.asked)back();}
  /* in through the first door, on foot; also where a game saved in there begins again, with the doors that were open open (the original does the same) */
  async function goIn(){for(const k of [13,14])D.maps[k].tiles.set(clean[k]);inside=1;V.v[58]=1;V.v[66]=0;G.mechs=[null,null,null,null];G.marks=[];for(const m of G.men)if(m)m.in=0;G.x=HALL*128+6;G.y=HALL*128+0x7e;town=null;visit();S.px.fill(0);back();
    await slide(11);for(const m of G.men)if(m)m.in=8;look();await script(D.buildings[23]);for(let k=0;k<11;k++)if(V.v[67+k])await slide(k,true);back();}
  /* the father's message: from then on the inventor's hut is there to be found */
  const disk=async()=>{await script(D.buildings[18]);places[52]=12;land.reset();};
  const back=()=>{S.open(4);S.use(3);status(true);look();};
  async function later(){win(6);S.frame(0);S.print('\x06\x0e(Rabblings) \x06\x0fThis part of the game, its fights and its \'Mechs, is not in here yet.');await pause();}
  const others=()=>G.men.filter((m,i)=>i&&m).length;
  async function script(b){let p=0,left=200000;const w=()=>{const v=b[p]|b[p+1]<<8;p+=2;return v;},jump=yes=>{const v=w();if(yes)p=v;};
    while(left-->0){if(!G.alive)return;if(p<0||p>=b.length)throw new Error('a building\'s script runs off its end');const c=b[p++];
      switch(c){case 255:return;
        case 254:S.use(b[p++]);break;case 253:S.clear();break;case 252:{const e=b.indexOf(0,p);S.print(T.words(b.subarray(p,e),P.pairs));p=e+1;break;}
        case 251:await pause();break;case 250:S.frame(b[p++]);break;
        case 249:{const n=b[p++],k=await menu(n);p=(b[p+k*2]|b[p+k*2+1]<<8);break;}
        case 248:p=w();break;case 247:{const v=V.v[b[p++]];jump(v);break;}case 246:{const y=await yesno(1);jump(y);break;}
        case 245:await special(b[p++]);break;case 244:V.v[b[p]]=b[p+1];p+=2;break;
        case 243:{const v=V.v[b[p++]];p=b[p+v*2]|b[p+v*2+1]<<8;break;}case 242:break;   /* a half-second's wait: the pause after it has it */
        case 241:V.v[b[p]]+=b[p+1];p+=2;break;case 240:S.at(s8(b[p]),s8(b[p+1]));p+=2;break;
        case 239:{const n=w();jump(G.money>=n);break;}case 238:G.money=Math.max(0,G.money-w());money();break;
        case 237:{const s=b[p++],v=b[p++];jump(G.men.some(m=>m&&m.skill[s]>=v));break;}case 236:jump(G.kit);break;case 235:jump(G.surgery);break;
        case 234:await film(b[p],b[p+1]);p+=2;break;case 233:await joins(b[p++]);break;case 232:{const r=dice()&b[p++];jump(r);break;}
        case 231:{const v=w();jump(wx(v)===G.x-moved(townNo)[0]);break;}case 230:{const a=w();put2(a,w());break;}
        case 229:G.money+=w();money();break;case 228:await hear(b[p++]);break;
        default:break;}}
    throw new Error('a building\'s script never ends');}
  /* someone joins the party, good at one thing */
  async function joins(skill){const i=G.men.findIndex(m=>!m);if(i<0)return;const name=G.next;dice.state[0]=dice.state[1]=0;dice.state[2]=name*391>>8&255;G.next++;if(G.next>=10)G.next=2;
    const two=()=>six()+six(),m={name,body:two(),dex:two(),cha:two(),skill:[],weapon:0,in:8,armour:0,points:0,health:0,flags:0,look:0,step:16,way:-1,pace:0};m.health=m.body*10;for(let k=0;k<7;k++)m.skill.push(dice()&1);m.skill[4]=0;m.skill[skill]=3;if(skill===4)m.health-=m.body*2;G.men[i]=m;const seat=G.mechs.findIndex(q=>q&&q.rec[122]===255);if(seat>=0){G.mechs[seat].rec[122]=i;m.in=seat;}
    S.print(say('His name is '));S.print(names(name));S.print(say(' and he will be '));if(seat<0)S.print(say('on foot.'));else S.print(say('riding as a passenger')+names(G.men[G.mechs[seat].rec[121]].name)+say("'s 'Mech."));status();await pause();if(!V.v[38]&&dice()&1){V.v[37]=i;V.v[38]=1;V.v[39]=1;V.v[36]=31;}const d=town&&town.doors[G.house];if(d){G.x=d.outX;G.y=d.outY;}}
  const pick=(...a)=>{for(const s of a)if(P.has(s))return say(s);throw new Error('no message '+a[0]);};
  const money10=(v,x)=>{S.w.ink=tint(10,2);S.print(String(v));S.w.ink=15;};
  const STOCKS=['DefHes','NasDiv','BakPhar'],RANK=['completely unskilled','an amateur','competent','a whiz','a grand master'],FIELD=[' in the use of bows and blades',' when it comes to pistols',' with a rifle or sub'];
  const gun=i=>P.say(['Cudgel','Knife','Sword','VibroBlade','Shortbow','Longbow','Crossbow','Pistol','Rifle','MachineGun','SR Missile','Inferno','LaserPistl','LaserRifle','Flamer'][i]),coat=i=>P.say(['None','Flak Vest','Flak Suit','Lt Env Suit','Hv Env Suit','Ablative'][i]);
  const right=(s,x,y,ink)=>S.line(s,x-s.length,y,ink==null?15:ink,0);
  async function special(n){const A=V.v,J=G.men[0];
    switch(n){
      case 1:return alone(mission);
      case 2:{const k=G.mechs[0]?G.mechs[0].id:'';if(k===rules.loan)S.print(say('Locust, the results'));else{S.print(W.name(G.mechs[0].rec).replace(/^(.)(.*)$/,(m,a,b)=>a+b.toLowerCase()));S.print(say(', the results are all'));}break;}
      case 3:G.mechs[0]=null;J.in=8;if(!A[4])G.marks=G.marks.filter(m=>(m[0]&126)!==124);put2(0xc2e,0xc076);break;
      case 4:for(let i=0;i<3;i++)right(String(J.skill[i]*125+75),39,i+S.w.y+5);break;
      case 5:{const s=A[8],v=J.skill[s];S.print(say('By looking at your'));S.print(say(RANK[Math.min(4,v)]));S.print(say(FIELD[s]));if(v===4){S.print(say("I'm afraid that we here"));A[9]=0;}else if(G.money>=v*125+75){G.money-=v*125+75;J.skill[s]++;A[9]=1;money();}else{S.print(say("\r\rI'm afraid you don't"));S.print(say('Come back when you can afford it.'));A[9]=0;}break;}
      case 6:{const w=S.w;right(String(G.money),39,w.y,tint(10,2));A.held=0;G.held=0;for(let i=0;i<3;i++)if(G.stock[i]){S.print(say(STOCKS[i]));right(String(G.stock[i]),39,w.y+w.cy-1,tint(10,2));G.held++;}if(!G.held)S.print('\r'+say('None'));break;}
      case 7:{if(!G.money){S.print(say('\r\rYou need some cash'));break;}S.clear();S.print(say('Invest in which'));if(S.w.cx)S.print('\r');S.w.cx=0;S.w.cy=1;for(const s of STOCKS)S.print(say(s));const k=await menu(7);S.print(say('\r\rInvest how much'));S.line(say('C-bill account:'),S.w.x,23,15,0);right(String(G.money),39,23,tint(10,2));let v=await amount();if(v>G.money){v=G.money;S.print(say("\r\rYou don't have that much, but you invest"));}
        if(v){S.print(say('\r\rYou have invested'));money10(v);S.print(say('\x06\x0f in '));S.print(say(STOCKS[k]));S.print(say('bringing your balance in that'));G.stock[k]+=v;G.money-=v;money10(G.stock[k]);S.print('.');money();}else{S.print(say('\r\rYou invest'));S.print(say(' nothing this time.'));}break;}
      case 8:{if(!G.held){S.print(say('\r\rYou have no stock'));break;}S.clear();S.print(say('Sell which stock'));S.w.cx=0;S.w.cy=1;for(const s of STOCKS)S.print(say(s));const k=await menu(7);if(!G.stock[k]){S.print(say("\r\rYou can't sell any"));break;}S.print(say('\r\rSell how much'));S.line(say('Stock account:'),S.w.x,23,15,0);right(String(G.stock[k]),39,23,tint(10,2));let v=await amount();if(v>G.stock[k]){v=G.stock[k];S.print(say("\r\rYou don't have that much, but you sell"));}
        if(v){S.print(say('\r\rYou have sold'));money10(v);S.print(say('\x06\x0f of '));S.print(say(STOCKS[k]));S.print(say('stock, bringing your'));G.stock[k]-=v;G.money+=v;money10(G.stock[k]);S.print('.');money();}else{S.print(say('\r\rYou sell'));S.print(say(' nothing this time.'));}break;}
      case 9:{const k=(last[A[10]?13:14]||0)-1;A[11]=0;if(k<0)break;const price=P.longs('armourPrice',5)[k];if(G.money>=price){G.money-=price;A[11]=1;money();await give('armour',k+1,armour[k]);}break;}
      case 10:S.w.ink=tint(10,2);S.print(String(G.money));S.w.ink=15;S.print('.');break;
      case 11:{const k=(A[12]===6?(last[17]||0)+6:A[12]===9?(last[18]||0)+9:last[16]||0)-1;A[11]=0;if(k<0)break;const price=P.longs('weaponPrice',12)[k];if(G.money>=price){G.money-=price;A[11]=1;money();await give('weapon',k+1);}break;}
      case 12:return talk();
      case 13:{const who=[];S.w.cx=0;const y=S.w.cy;G.men.forEach((m,i)=>{if(m){S.print(names(m.name)+'\r');who.push(i);}});const k=await rows(y,who.length);A[14]=who[k];break;}
      case 14:A[14]=others();break;
      case 15:case 21:{const f=n===15?5:6,bit=n===15?1:2,m=G.men[A[14]];if(G.money>=500){G.money-=500;m.skill[f]++;m.flags|=bit;A[14]=1;money();}else A[14]=0;break;}
      case 16:A[15]=G.men[A[14]].flags&1;break;case 22:A[15]=G.men[A[14]].flags&2;break;
      case 17:A[16]=G.mechs.filter(Boolean).length;break;
      case 23:A[25]=G.men.some(m=>m&&m.body*10!==m.health)?1:0;break;
      case 24:{if(A[26]){const c=P.words('healPrice',6)[A[26]-1];if(G.money>=c){G.money-=c;await heal(A[26]);money();}else{S.print('\r');S.print(say('Come back when you can afford it.'));await pause();G.money+=25;money();}}else await heal(0);break;}
      case 25:G.kit=1;break;case 26:G.surgery=1;break;
      case 31:A[31]=G.men[A[14]].armour;break;
      case 32:return mend(G.men[A[14]]);
      case 18:return K.repair();case 19:return K.refitAsk();case 20:return K.refit();case 44:return K.ammo();
      case 27:for(const m of G.mechs)if(m)m.step=0;return K.crews(false);case 39:return K.crews(true);
      case 28:for(let i=0;i<4;i++){if(G.mechs[i])G.parked[i]=G.mechs[i];G.mechs[i]=null;}for(const m of G.men)if(m)m.in=8;break;
      case 46:for(let i=0;i<4;i++)if(G.parked[i]){G.mechs[i]=G.parked[i];}return K.crews(false);
      case 29:A[16]=G.parked.filter(Boolean).length;break;
      case 30:return alone(rescue);case 33:case 34:{const own=n===34;if(own){S.clear();S.print(say("Which 'Mech will you take"));if(S.w.cx)S.print('\r');const k=await K.which();W.taken=k;G.mechs=[G.parked[k],null,null,null];G.parked[k]=null;W.seats=[G.mechs[0].rec[121],G.mechs[0].rec[122]];}else{W.taken=-1;G.mechs=[W.fresh(rules.loan),null,null,null];}
        const m=G.mechs[0];m.rec[121]=0;m.rec[122]=255;m.way=-1;m.pace=m.step=0;W.benched=G.men.slice(1);for(let i=1;i<8;i++)G.men[i]=null;J.in=0;W.arena=!own;break;}
      case 35:return alone(arena);
      case 36:S.print(names(G.men[A[37]]?G.men[A[37]].name:0));break;case 38:S.print(names(G.next));break;
      case 37:G.alive=false;G.lost=0;break;
      case 40:await alone(hangar);if(!G.alive)A[40]=1;break;
      case 41:{const all=others();if(all)for(let i=0;i<=all;i++)await give('weapon',i?13-(dice()&1):13);else{S.clear();S.print(say('Do you want to drop your ')+gun(J.weapon)+say(' and take the Laser'));if(await yesno(1))J.weapon=13;}for(const m of G.men)if(m){const h=((dice()&1)+6)*m.body;if(h<m.health)m.health=h;}break;}
      case 42:walkers.forEach((w,i)=>{w.x=G.x;w.y=G.y;w.wait=i;w.from=w.to=7;});G.y++;break;
      case 43:{const w=walkers[0],d=town.doors;Object.assign(w,{x:d[7].x,y:d[7].y,wait:-1,from:7,to:0});break;}
      case 45:{const p=D.art.picture('ENDMECH');if(p){const keep=S.px.slice();S.look='ENDMECH';S.px.set(p);await pause();S.px.set(keep);S.look='land';}S.clear();break;}
      case 47:if(J.health>5)J.health-=4;break;
      default:throw NOT_YET;}}
  /* the shops' last menu choice: the row under the bar (an item's number in the original) */
  async function rows(y,n,first){const c={x:S.w.x,y:S.w.y+y,w:S.w.w,n};let k=first||0;const flip=()=>{S.mark(c.x,c.y+k,c.w);S.bar={x:c.x,y:c.y+k,w:c.w};};flip();for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[1]>>3)-c.y,x=e.click[0]>>3;if(x>=c.x&&x<c.x+c.w&&q>=0&&q<n){flip();k=q;flip();S.bar=null;return q;}continue;}if(e.key==='Enter'||e.key===' '||e.key==='ok'){S.bar=null;return k;}if(e.key==='ArrowUp'||e.key==='ArrowDown'){flip();k=(k+(e.key==='ArrowUp'?n-1:1))%n;flip();}}}
  /* ---- gear handed on from one to the next ---- */
  async function give(what,k,points){const arm=what==='armour',nm=i=>arm?coat(i):gun(i);
    for(let guard=0;guard<40;guard++){if(!k)return;const who=G.men.map((m,i)=>m?i:-1).filter(i=>i>=0);
      if(who.length<2){const m=G.men[0];if(arm){m.armour=k;m.points=points;}else m.weapon=k;return;}
      S.clear();S.print(say('Give '));S.print(nm(k));S.print(say(' to:'));for(const i of who){const m=G.men[i];S.print(names(m.name));S.w.cx=10;S.print(nm(arm?m.armour:m.weapon)+'\r');}S.print(say(arm?'Drop it\r\r\rArmor':'Drop it'));if(arm)S.print(String(points));
      const c=await menu(4,who.length+1);if(c===who.length)return;const m=G.men[who[c]],old=arm?m.armour:m.weapon,op=m.points;if(arm){m.armour=k;m.points=points;}else m.weapon=k;
      if(old===k){S.at(0,20);await tell(say(arm?'He already has that type':'He already has that weapon'));}k=old;points=op;}}
  async function mend(m){const per=P.bytes('mendPrice',5)[m.armour-1]||0,full=armour[m.armour-1]||0;let lost=full-m.points;if(!lost){await tell(say('Why, this armor'));return;}
    S.print(say('This armor has lost '));if(m.points)S.print(lost+say(' points'));else S.print(say('all'));S.print(say(' of its protective capacity'));S.print(String(per*lost));S.print(say(' C-bills to repair it'));await special(10);S.print(say('  Do you want it'));if(!await yesno(1))return;
    let some=false;while(lost&&G.money>=per){some=true;lost--;G.money-=per;m.points++;}money();if(lost){S.print(say('\r\rYou did not have'));S.print(say(some?'finish the job':'get your armor'));}else S.print(say('\r\rThere you are'));await pause();}
  /* ---- healing ---- */
  const healDice=P.bytes('healDice',32);   /* skill by means: dice to roll; the high half, if any, times over */
  async function heal(by){const hurt=G.men.some(m=>m&&m.body*10!==m.health);if(V.v[41]){msg();await tell(say(hurt?'Your characters need':'Nobody is wounded.'));return;}
    if(!hurt){if(!by){msg();await tell(say('Nobody is wounded.'));}return;}
    let best=0,skill=0;G.men.forEach((m,i)=>{if(m&&m.skill[6]>skill){skill=m.skill[6];best=i;}});S.use(1);S.frame(1);S.clear();let kit=G.kit?2:1;if(skill>=3&&G.surgery)kit=3;if(by){kit=by<=2?2:4;S.print(say('The doctor'));skill=by;}else S.print(names(G.men[best].name));
    if(skill){S.print(say(' uses his '));S.print(say(['First Aid','Adv. First Aid','Field Surgery','Hospital Surgery'][skill>=5?3:skill>=3?skill-2:skill-1]));S.print(say(' skill and his '));S.print(say(['torn cloth','MedKit','Field Surgery Kit','Hospital Facilities'][kit-1]));}else S.print(say(' fumbles with'));S.print(say(' to assist'));S.w.ink=10;
    for(const m of G.men){if(!m||m.health===m.body*10)continue;S.print('\r');S.print(names(m.name));S.print(say(' healing.'));let d=healDice[skill*4+kit-1],by2=1,sum=0;if(d&0xf0){by2=d>>4;d&=15;}while(d--)sum+=six();m.health=Math.min(m.body*10,m.health+sum*by2);}
    S.w.ink=15;S.print('\r'+say('Press a key.').trim());await pause();status();V.v[41]=63;}
  /* ---- talking in a house ---- */
  async function talk(){const b=V.v[13];let h=0;while(h<8&&town.building[h]!==b)h++;S.clear();const here=walkers.filter(w=>w.wait&&w.from===h);if(!here.length){S.print(say('Nobody here seems'));await pause();return;}
    S.print(say('You look around and see'));const y=S.w.cy;for(const w of here)S.print(w.name+'\r');S.print(say('Done'));const k=await rows(y,here.length+1);if(k===here.length)return;if(V.v[45]&&h===7&&!k&&here[0]===walkers[0]){V.v[46]=1;walkers[0].wait=0;return;}V.v[46]=0;S.clear();
    if(!V.v[4]){S.print(say('Hi, Jason, how are'));S.print(say(['go on a training mission','hone some of my','buy me some of that','buy a new pistol','get me one of those','watch the men work','catch up on my sleep','boogie.','','buy a MedKit','watch some good'][b]));S.print(say("  After I'm done here"));S.print(town.houses[here[k].to]);S.print('.');}
    else S.print(say(['Go away, kid','Wait your turn','Back offa me','Excuse me, but',"I don't have time","What's the big idea","Whatcha lookin'",'Know what you need'][dice()&7]));await pause();}
  /* ---- the written test before the first mission ---- */
  const PARTS=['Intercooler','Hip Unit','Foot Unit','Weather Seal','Foot Casting','Foot Actuator','Shoulder Joint','Leg Mainshaft','Balance Strut','Armor Plating','Elbow Actuator','Myomer Bundle','Antennae Mount','Collective Strut','Stabilizer','Torso Mainframe','Jump Jet Intake','Heat Sink','Gyro Housing','Venting'];
  async function quiz(){if(io.skipQuiz&&io.skipQuiz())return true;win(6);S.frame(0);await tell(say('Before you can go on'));S.look='BTSTATS';let wrong=false;const done=[],ax=P.words('quizAt',20),is=P.words('quizIs',10);
    for(let q=0;q<3;q++){S.px.set(D.art.quiz);S.rect(128,0,128,192,9);S.open(8);S.print(say("Identify this 'Mech"));PARTS.forEach((p,i)=>S.line(say(p),0,i+4,15,0));let n;do n=dice()%10;while(done.includes(n));done.push(n);
      const x=ax[n]-3,y=ax[10+n]-3;S.rect(x,y,x+8,y,15);S.rect(x,y+8,x+8,y+8,15);S.rect(x,y,x,y+8,15);S.rect(x+8,y,x+8,y+8,15);S.rect(128,y+2,x,y+6,15);S.w.cy=0;const k=await rows(4,20);if(k!==is[n])wrong=true;}
    S.look='land';S.px.fill(0);status(true);S.open(4);S.frame(4);if(wrong){win(6);S.frame(0);S.print(say('That was miserable'));V.v[20]=255;await pause();}return !wrong;}
  /* ---- the training missions ---- */
  async function mission(){const n=V.v[0],kind=V.v[2],J=G.men[0],all=[...rules.mechs.keys()],mech=W.fresh(kind===0?rules.loan:(rules.trainers[kind-1]||rules.loan));Object.assign(mech,{step:0,way:-1,pace:0});mech.rec[121]=0;mech.rec[122]=255;G.mechs=[mech,null,null,null];J.in=0;townNo=0;put2(0xc3c,0xc04f);await film(0,0);S.show(true);
    for(let k=0;k<4;k++){turnMech(2);look();await event(18);G.x++;}
    if(n>1)return battle(n);
    const m=D.maps[townNo-1],ox=G.x&~127,oy=G.y&~127;let was=0,cell=0,found=false,asked=false,steps=0;
    const sx=P.bytes('rubbleX',8),sy=P.bytes('rubbleY',8);let rx=0,ry=0;if(n===0){rx=61;ry=61;}else{const r=dice()&7;rx=sx[r];ry=sy[r];}cell=ry*m.w+rx;was=m.tiles[cell];m.tiles[cell]=n?80:0;land.reset();
    if(n&&kind===0){msg();await tell(say('Other cadets snicker'));S.show(true);}look();
    for(;;){if(G.x-ox<=0x3c&&G.y-oy>=0x49&&G.y-oy<=0x4f){if(found)break;if(!asked){msg();S.print(say("Don't come back here"));await pause();S.show(true);look();}asked=true;}
      const e=await turn(10);if(e==='menu')continue;steps+=1+(mech.sunk>>3||0);
      if(n===0&&!found&&G.x-ox>=0x78&&G.y-oy>=0x7c){found=true;msg();await tell(say("You've made it to the southeast"));S.show(true);look();}
      if(n===1&&!found){const x=(G.x-ox)>>1,y=(G.y-oy)>>1;if(x>=rx-1&&x<=rx&&y===ry+1){found=true;msg();if(kind===0)S.print(say('You realize your Locust'));else{S.print(say("You use your 'Mech's hands"));m.tiles[cell]=was;land.reset();}await pause();S.show(true);look();}}}
    m.tiles[cell]=was;land.reset();V.v[1]=0;if(n===0){if(kind===0)steps-=50;if(found&&steps<215)V.v[1]=1;}else{if(kind)V.v[1]=1;if(J.skill[4]<3)J.skill[4]++;}}
  /* missions 2 on: a target that stands still, men on foot, then 'Mechs in earnest; and, once, no practice at all */
  const land1=(f)=>{const m=D.maps[townNo-1];if(m)f(m);land.reset();};
  async function battle(n){const J=G.men[0];V.v[1]=0;if(n===2){W.foes(1,0,'field');const r=W.foeMechs[0].rec;r[36]=r[37]=0;r.fill(0,39,51);}else if(n===3)W.foes(0,(dice()&3)+3,'field');
    else{if(n===4)W.locked=true;W.practice=n===7||n===6&&(dice()&1)===1;if(W.practice)land1(m=>{m.tiles.fill(64,62*m.w+56,62*m.w+64);m.tiles.fill(64,63*m.w+56,63*m.w+64);});W.foes(n-3,0,'field');}
    const raid=W.practice,end=await W.fight(1);W.locked=false;const u=W.units[0],f=W.units[4];if(G.mechs[0]){G.x=u.x-s8(mechOff[0]);G.y=u.y-s8(mechOff[4]);}else if(f.on){G.x=f.x;G.y=f.y;}if(!G.alive){W.practice=false;return;}visit();show();
    const ox=G.x&~127,oy=G.y&~127;S.show(true);look();while(!raid&&!quit){if(G.x-ox<=0x3c&&G.y-oy>=0x49&&G.y-oy<=0x4f)break;if(await turn(10)==='menu')continue;}
    if(G.mechs[0]&&!W.fled&&end!=='fled')V.v[1]=1;if(n>4)for(const k of [3,4])if(J.skill[k]<4)J.skill[k]+=dice()&1;if(raid){V.v[4]=1;if(G.mechs[0])V.v[5]=1;world();}W.practice=false;}
  /* ---- the Arena ---- */
  const spot=(m,i)=>((i>>3&7)+((i>>6)>>3)*8)*m.w+(i&7)+(i>>6&7)*8;
  /* one of four layouts of walls, put up before a fight and taken down after it */
  let layout=0;
  function walls(up){const q=[];if(layout===1){q.push([0xc72,up?111:67]);for(let i=0;i<5;i++)q.push([0xc73+i,up?106:-1]);q.push([0xcb0,up?112:66]);}else if(layout===2){q.push([0xa5b,up?111:65]);for(let i=0;i<4;i++)q.push([0xa5c+i,up?106:-1]);for(let i=0;i<6;i++)q.push([0xa98+i,up?106:-1]);q.push([0xa9e,up?112:66]);}else if(layout===3){q.push([0xabc,up?113:64]);for(let i=4;i<60;i+=8)q.push([0xc80+i,up?107:-1]);q.push([0xcbc,up?112:65]);}
    land1(m=>{for(const [i,v] of q)m.tiles[spot(m,i)]=v<0?(dice()&3)+64:v;});}
  /* the hole a wrecked wall leaves in the Arena, until V[55] runs out */
  const broken=P.bytes('hole',38);
  function breach(open){const m=D.maps[1];if(!m)return;if(open){if(!hole)hole=Array.from({length:38},(_,i)=>m.tiles[spot(m,0xc00+i)]);broken.forEach((v,i)=>{if(v)m.tiles[spot(m,0xc00+i)]=v;});}else if(hole){hole.forEach((v,i)=>{m.tiles[spot(m,0xc00+i)]=v;});hole=null;}land.reset();}
  async function arena(){const J=G.men[0],m=G.mechs[0];J.in=0;m.rec[121]=0;await film(0,0);const ox=G.x&~127,oy=G.y&~127;G.x=ox+0x2b;G.y=oy+0x57;visit();S.show(true);layout=dice()&3;walls(true);look();W.foes(1,0,'arena');await W.fight(2);G.marks=G.marks.filter(q=>(q[0]&126)!==124);if(!G.alive){V.v[40]=1;W.arena=false;return;}
    const now=G.mechs[0];if(!V.v[35]){walls(false);home(now);G.x=ox+0x39;G.y=oy+0x5d;}
    else{/* out through the broken wall, and away in whatever is left */walls(false);const u=W.units[0];G.x=ox-0x10;G.y=u.on?u.y:W.units[4].y;G.men=[J,...W.benched];const all=[0,1,2,3].map(i=>G.parked[i]);if(now){if(W.taken>=0)all[W.taken]=now;else{const k=all.findIndex((q,i)=>!q);if(k>=0)all[k]=now;}}G.mechs=all;G.parked=[null,null,null,null];for(const q of G.mechs)if(q){q.rec[121]=q.rec[122]=255;}for(const q of G.men)if(q)q.in=8;breach(true);V.v[14]=others();}
    W.arena=false;visit();look();}
  /* the party as it was; the 'Mech it lent or brought goes back */
  function home(now){G.men=[G.men[0],...W.benched];for(const q of G.men)if(q)q.in=8;if(W.taken>=0&&now){now.rec[121]=W.seats[0];now.rec[122]=W.seats[1];G.parked[W.taken]=now;}G.mechs=[null,null,null,null];}
  /* ---- the walk to the Stinger, alone and on foot, with men after him ---- */
  async function hangar(){const J=G.men[0],friends=G.men.slice(1),kept=G.mechs.slice();for(let i=1;i<8;i++)G.men[i]=null;G.mechs=[null,null,null,null];J.in=8;put2(0xd10,0x7024);rack=true;S.show(true);look();const tried=[0,0,0,0];let steps=0,tries=0;
    for(let done=false;!done&&G.alive&&!quit;){if(await turn(10)==='menu')continue;if(steps++>=80){W.foes(0,8,'hangar');await W.fight(3);steps=0;if(!G.alive)break;S.show(true);look();}
      if(G.y!==E.wy(0x702d))continue;const k=[0,1,2,3].find(k=>G.x===E.wx(0xd14)+k*4);if(k==null||tried[k])continue;tried[k]=1;win(6);S.frame(0);S.print(say('You quickly scramble'));await tell(say('hoping that it will'));S.print(say('You flip the activation'));
      if(tries++===2){await film(0,0);S.use(6);await tell(say("and the 'Mech starts up!"));done=true;}else{await hear(15);S.use(6);await tell(say("but this 'Mech refuses"));}S.show(true);look();}
    rack=false;put2(0xd00,0x7014);G.men=[J,...friends];G.mechs=kept;visit();if(G.alive){const k=G.mechs.findIndex(m=>!m);if(k>=0)G.mechs[k]=Object.assign(W.fresh(rules.hangar),{step:0,way:-1,pace:0});}}
  /* ---- Rex, and the fight to get him and the Commando out ---- */
  async function rescue(){put2(0xa69,0x805e);G.next++;G.men[1]={name:G.next-1,body:12,dex:9,cha:8,skill:[...P.bytes('rescued',7)],weapon:7,in:8,armour:0,points:0,health:120,flags:0,look:0,step:16,way:-1,pace:0};const k=G.parked.findIndex(m=>!m);if(k>=0){/* with four already there is no room for it: the original loses the Commando, not one of yours */const m=Object.assign(W.fresh(rules.rescued),{step:0,way:-1,pace:0});m.rec[121]=1;m.rec[122]=255;G.parked[k]=m;}
    const X=E.wx(0xa72)+(dice()&1),Y=E.wy(0x805d)+(dice()&1),n=(dice()&3)+2,rx=P.bytes('rescueX',8),ry=P.bytes('rescueY',8),l=[];for(let i=0;i<n;i++)l.push([i,s8(rx[i])+X,s8(ry[i])+Y,8]);W.ambush(l);S.show(true);await W.fight(-1);}
  /* ---- one turn of the world ---- */
  const turnMech=d=>{for(const m of G.mechs)if(m){if(m.way!==d){m.way=d;m.pace=0;}m.step=steps[d*8+2+m.pace];m.pace=m.pace+1&3;}},turnMen=d=>{for(const m of G.men)if(m){if(m.way!==d){m.way=d;m.pace=0;}m.step=steps[64+d*8+2+m.pace];m.pace=m.pace+1&3;}};
  let beat=0;
  async function turn(ticks){nextPhase();const d=io.way();let e=null;
    if(d<0){show();resting=!busy&&!rack&&inside!==2&&G.alive;e=await io.event(ticks);const free=resting;resting=false;if(e&&e.load!=null){if(free){await bring(e.load);back();show();}return '';}}   /* load: a place chosen in the Rabblings menu */
    if(e&&(e.key==='menu'||e.key===' '||e.key==='Escape'||e.right)){if(!busy){await mainMenu();look();}return 'menu';}
    let w=d;if(w<0&&e)w=e.way!=null?e.way:-1;
    if(w>=0){const r=busy||V.v[66]?1:G.rate;for(let k=0;k<r;k++){await step(w);if(G.asked||quit)break;}
      turnMech(w);turnMen(w);seen();if(!G.asked){S.use(4);S.w.ink=15;S.print(P.exact(['\rNorth','\rNortheast','\rEast','\rSoutheast','\rSouth','\rSouthwest','\rWest','\rNorthwest'][w]));}}
    time();if(!(dice()&V.v[36])&&V.v[4]&&!V.v[58]&&!busy)await W.fight(0);if(!G.alive)return '';if(++beat===3){beat=0;folk();}look();if(w>=0){show();await io.event(G.pace||5,'step');}return w>=0?'went':'';}
  function time(){const A=V.v;G.turns++;if(A[41])A[41]--;if(A[55]){if(!A[56]--)A[57]--;A[55]=A[56]|A[57];if(!A[55])breach(false);}if(A[29])A[29]--;if(A[20])A[20]--;if(A[21])A[21]--;if(A[22])A[22]--;const due=!A[23];A[23]=A[23]-1&255;
    if(due){const all=G.money+G.stock[0]+G.stock[1]+G.stock[2];if(!A[4]&&all<G.allow)G.money+=15;money();const dr=P.words('drift',6);if(A[4]||all<G.allow)for(let i=0;i<3;i++){const q=dr[3+i];if(dr[i]&dice()){G.stock[i]=Math.floor(G.stock[i]*100/q);if(i===2&&G.stock[i]>18000)G.stock[i]=G.stock[i]>>2;}else G.stock[i]=Math.floor(G.stock[i]*q/110);}}}
  /* ---- the menu on the space bar ---- */
  async function mainMenu(){const mine=G.mechs.some(Boolean),more=(io.rabblings?1:0)+(mine?1:0);Object.assign(S.windows[1],{y:13-more,h:7+more});S.open(1);S.frame(1);S.print(pick('Return to Game\r','Return to game\r'));if(mine)S.print('\r'+"Allocate Men in 'Mechs");S.print(pick('\rInspect Character'));const map=inside!==2;if(map)S.print(say('\rShow Overhead Map'));if(io.rabblings)S.print('\rRabblings');const k=await menu(1,7+more-(map?0:1),0),what=['','settings',...(mine?['crews']:[]),'inspect','heal','load','save',...(map?['map']:[]),'rabblings'][k];
    if(what==='rabblings'){back();io.rabblings();return;}if(what==='settings')await settings();else if(what==='crews'){if(crowded())await note("It would be dangerous");else{await K.crews(false);status(true);}}else if(what==='inspect')await inspect();else if(what==='heal')await heal(0);else if(what==='load')await load();else if(what==='save')await saveGame();else if(what==='map')await overview();back();}
  const note=async s=>{msg();await tell(say(s));};
  /* a town within a patch of here: the original will not let anyone climb down */
  const crowded=()=>{const px=G.x>>4,py=G.y>>4;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++)if(land.height(px+u,py+v)>127)return true;return false;};
  /* what has been walked near stays on the overhead map: a patch each way; with the Mapper, the whole field (a bit for each of a field's eight patches, 16 fields to a row) */
  const seen=()=>{const fx=G.x>>7,py=G.y>>4,px=G.x>>4&7;if(V.v[49]&&!inside){for(let i=0;i<8;i++)G.seen[((G.y>>7)*8+i)*16+fx]=255;return;}let m=0xe0>>Math.max(0,px-1);if(px===7)m=7;if(px===6)m=7;for(const y of [py-1,py,py+1])if(y>=0&&y<128)G.seen[y*16+fx]|=m;};
  async function overview(){const fx=Math.max(0,Math.min(11,(G.x>>7)-2)),fy=Math.max(0,Math.min(13,(G.y>>7)-1)),px=S.px,tiny=D.art.tiny,dots=inside?P.bytes('hallDots',250):P.bytes('dots',256);S.px.fill(0);
    for(let y=0;y<24;y++)for(let x=0;x<40;x++){const X=fx*8+x,Y=fy*8+y;if(inside&&(X>>3!==HALL||Y>>3!==HALL))continue;if(!(G.seen[Y*16+(X>>3)]&128>>(X&7)))continue;const p=land.patch(X,Y);
      if(p.kind>127){for(let v=0;v<8;v++)for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=dots[land.tile(X*8+u,Y*8+v)];}
      else{const n=p.kind===16?64:(p.kind>=32?p.kind-16:p.kind)|p.edge,c=n%40*8,r=(n/40|0)*8;for(let v=0;v<8;v++)for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=tiny[(r+v)*320+c+u];}}
    S.line(say('Press any key to return to'),0,24,15,0);const at=((G.y>>1)-fy*64)*320+Math.min(318,(G.x>>1)-fx*64);
    for(;;){const c=dice()&15;[0,1,320,321].forEach(o=>{px[at+o]=c;});show();const e=await io.event(8);if(e)break;}}
  async function settings(){S.clear();const ear=io.sound?io.sound():null;S.print('Walking speed\rFight speed\r'+(ear==null?'':'Turn sound '+(ear?'off':'on')+'\r')+'Films\rQuit game\rCancel');let k=await rows(0,ear==null?5:6);if(ear!=null){if(k===2){io.sound(!ear);return;}if(k>2)k--;}if(k===1){S.clear();S.print(say('Fastest\rFaster'));G.speed=await rows(0,6,G.speed);return;}if(k)k--;if(k===0){S.clear();S.print('Set Movement Rate to...\rOne step\rTwo steps\rFour steps');const r=await rows(1,3,Math.max(0,[1,2,4].indexOf(G.rate)));G.rate=[1,2,4][r];}else if(k===1){S.clear();S.print(say('Show Outtakes'));G.films=await rows(1,3,G.films>0&&G.films<3?G.films:0);}else if(k===2){S.clear();S.print(say('Quitting will'));S.print(say('Are you sure you want to quit?'));if(await yesno(0))quit=true;}}
  const HEALTH=[' looks like Death',' amazingly, is'," can't take another",' is bleeding pretty',' has definitely been',' is grimacing in',' is showing some',' could use some band',' is starting to get',' is just getting warmed',' is the picture of'];
  async function inspect(){const mine=G.mechs.filter(Boolean);if(mine.length){S.clear();S.print('People\r');for(const m of mine)S.print(W.name(m.rec)+'\r');const k=await rows(0,mine.length+1);if(k)return K.detail(mine[k-1],true);}S.open(6);S.frame(0);let i=0;if(others()){S.print(say('Examine which character'));S.w.cx=0;const y=S.w.cy;const who=[];G.men.forEach((m,j)=>{if(m){S.print(names(m.name)+'\r');who.push(j);}});i=who[await rows(y,who.length)];S.clear();}
    const m=G.men[i],put=(s,x,y)=>{S.w.ink=15;S.at(x,y);S.print(s);};S.w.ink=10;S.print(say('Name  :'));S.print(say('Bow & Blade'));put(names(m.name),8,0);put(gun(m.weapon),8,1);put(coat(m.armour),8,2);
    S.at(8,4);S.w.ink=15;S.w.x+=8;S.w.w-=8;S.at(0,4);S.print(names(m.name));S.print(say(HEALTH[Math.min(10,m.health/m.body|0)]));S.w.x-=8;S.w.w+=8;
    if(V.v[39]&&V.v[37]===i){S.w.ink=tint(3,14);S.at(0,8);S.print(say("You don't like the way"));}else if(m.armour){const full=armour[m.armour-1],lost=full-m.points;put(say('Armor '),0,8);if(!lost)S.print(say('has not been'));else{S.print(say('has lost '));if(m.points){S.w.ink=10;S.print(String(lost));}else S.print(say('all'));S.w.ink=15;S.print(say(' of its '));S.print(String(full));S.print(say(' protective points.'));}}
    m.skill.forEach((v,k)=>put(say(['Unskilled','Amateur','Adequate','Good','Excellent'][Math.min(4,v)]),12,k+13));put(G.kit?'Yes':'No',8,21);put(V.v[49]?'Yes':'No',20,21);put(G.surgery?'Yes':'No',19,22);await pause();}
  /* ---- keeping a game (ours: the original's own are read and written by btsaves.js) ---- */
  const boxed=m=>m&&{id:m.id,look:m.look,step:m.step,way:m.way,pace:m.pace,rec:[...m.rec]},unbox=m=>{if(!m||!Array.isArray(m.rec)||m.rec.length!==125)return null;return {id:String(m.id),look:m.look===0?0:146,step:0,way:m.way>=0&&m.way<8?m.way:-1,pace:0,heat:0,burn:0,hot:0,rec:Uint8Array.from(m.rec,v=>v&255)};};
  const pack=()=>JSON.stringify({game:'battletech',v:2,x:G.x,y:G.y,vars:[...G.v],money:G.money,stock:G.stock,next:G.next,rate:G.rate,films:G.films,alive:G.alive,kit:G.kit,surgery:G.surgery,men:G.men,turns:G.turns,marks:G.marks,speed:G.speed,places:G.places?[...G.places]:null,mechs:G.mechs.map(boxed),parked:G.parked.map(boxed),seen:btoa(String.fromCharCode(...G.seen))});
  /* all of a save is looked at before anything of the game being played is given up */
  function sound(o){const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi,list=(l,n,f)=>Array.isArray(l)&&l.length===n&&l.every(f);if(!o||o.game!=='battletech')return false;
    const man=m=>m===null||m&&int(m.name,0,10)&&int(m.body,0,40)&&int(m.dex,0,40)&&int(m.cha,0,40)&&list(m.skill,7,v=>int(v,0,255))&&int(m.weapon,0,14)&&int(m.in,0,8)&&int(m.armour,0,5)&&int(m.points,0,255)&&int(m.health,0,400)&&int(m.look,0,255)&&int(m.step,0,40);
    if(o.v!==1&&o.v!==2||!int(o.x,0,2047)||!int(o.y,0,2047)||!Array.isArray(o.vars)||o.vars.length<100||!o.vars.every(v=>int(v,0,255))||!list(o.men,8,man)||!o.men[0]||!(o.money>=0)||!list(o.stock,3,v=>v>=0)||!int(o.next,0,20)||![1,2,4].includes(o.rate)||typeof o.seen!=='string')return false;try{if(atob(o.seen).length!==2048)return false;}catch(e){return false;}
    if(o.places!=null&&!(list(o.places,256,v=>int(v,0,15)&&(!v||v<=D.maps.length))&&[1,2,3,4,5,6,7,8,9,10].every(k=>o.places.includes(k))))return false;return o.marks==null||Array.isArray(o.marks)&&o.marks.every(m=>list(m,3,Number.isFinite)&&m[0]>=124&&m[0]<130);}
  function unpack(t){let o=null;try{o=JSON.parse(t);}catch(e){}if(!sound(o))throw new Error('this save is damaged, or not one of this game\'s');fresh();G.v.set(o.vars.slice(0,100));for(const k of ['x','y','money','stock','next','rate','films','alive','kit','surgery','men','turns'])G[k]=o[k];if(o.v===2){G.marks=(o.marks||[]).filter(m=>Array.isArray(m)&&m.length===3);G.speed=Number.isInteger(o.speed)&&o.speed>=0&&o.speed<6?o.speed:2;G.mechs=[0,1,2,3].map(i=>unbox((o.mechs||[])[i]));G.parked=[0,1,2,3].map(i=>unbox((o.parked||[])[i]));G.places=Array.isArray(o.places)&&o.places.length===256?Uint8Array.from(o.places):null;}else G.places=null;if(o.seen)G.seen=Uint8Array.from(atob(o.seen),c=>c.charCodeAt(0));for(const m of G.men)if(m&&m.in<8&&!G.mechs[m.in])m.in=8;townNo=0;town=null;world();visit();}
  const world=()=>{places.set(G.places||rules.places);const home=places.indexOf(1);if(home>=0&&V.v[4])places[home]=11;if(V.v[50]&&!places[52])places[52]=12;if(V.v[55]&&!hole)breach(true);land.reset();};
  let resting=false;
  async function slots(title){S.open(3);S.frame(3);S.print(title);S.w.cx=0;return rows(1,7);}
  async function saveGame(){if(inside===2)return note("You can't save the game inside");const k=await slots(say('Save Game:'));if(k<6){try{await io.save(k,pack());}catch(e){S.clear();S.w.ink=tint(2,4);await tell(say('Save game failed'));}}}
  async function load(){const k=await slots(say('Load Game:'));if(k<6)await bring(k);}
  async function bring(k){{let t=null;try{t=await io.load(k);if(t){unpack(t);if(V.v[58])await goIn();}}catch(e){S.clear();S.w.ink=tint(2,4);S.print('That saved game is damaged and cannot be loaded.');await pause();return;}if(!t){S.clear();S.print('There is no saved game there.');await pause();}}}
  async function picture(name){S.look=name;S.px.set(D.art.picture(name));show();if(name==='BTTITLE'&&io.title)io.title(true);const e=await io.event(name==='INFOCOM'?400:0);if(io.title)io.title(false);return e;}
  async function intro(){await picture('INFOCOM');await picture('BTTITLE');S.look='land';fresh();world();S.px.fill(0);status(true);win(6);S.frame(0);for(const t of ['"BattleTech" is a','(C) 1988 and is used','characters and universe','Computer program by','Is this your first time'])S.print(say(t));if(await yesno(1))return;S.print(say('\r\rYou can load a prev'));if(await yesno(1))await load();}
  async function run(skip){S.look='land';if(!skip)await intro();else{fresh();world();}S.px.fill(0);back();while(!quit){await turn(10);if(!G.alive||G.won){msg();if(!G.alive){S.print(names(G.lost||0)+say(' has died.  You cannot'));await pause();S.clear();}S.print(say('Do you want to play again?'));if(!await yesno(1))return 'over';breach(false);G.won=false;fresh();world();S.px.fill(0);status(true);back();}}return 'quit';}
    /* the pictures have been changed to the other machine's: what shows is drawn again in its colours */
  const repaint=()=>{if(S.look!=='land')return;S.reframe();const now=S.now,w=S.windows.map(q=>({...q}));status();S.use(now);w.forEach((q,i)=>Object.assign(S.windows[i],q));draw();};
  return {G,S,land,amount,goIn,run,repaint,overview,paint,corner,sheet,tiles,townsIn,picture,fresh,special,script,enter,step,folk,draw,look,status,menu,rows,yesno,film,names,others,six,dice,turn,pack,unpack,sound,heal,give,quiz,world,toward,fights:W,work:K,rules,get resting(){return resting;},get town(){return town;},get walkers(){return walkers;},NOT_YET};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTGame=api;
})(typeof self!=='undefined'?self:this);
