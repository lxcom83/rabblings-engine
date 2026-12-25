/* The map editor's document, with no screen in it, so it can be tested in node.

   A game is { format:'rabblings-mod', version, id, name, author, start:{map,storey,x,y,facing}, maps:[...] } and each map is a
   rabblings-map/1 grid (docs: size, grid, step, surfaces, storeys[] of floor, ceiling, surface, edges, corners, diag, things)
   with four fields of a game's own: style, wall, links and id.

   In memory rows run from the north down (y 0 is the top row of the plan), as in every rabblings-map/1 file. In the YAML of a
   game, and in what the editor shows people, y counts up from the south. gameY() turns one into the other. The one exception is
   a doorway: its arrival square (tx, ty) is on another map, so it is kept as people see it. */
(function(root){
'use strict';
const RabYaml=root.RabYaml||(typeof require!=='undefined'?require('../mod/yaml.js'):null);
// rooms of any shape, beside the squares (editor/drawn.js); looked up when wanted, since that file may load after this one
const Dr=()=>root.RabDrawn||(typeof require!=='undefined'?require('./drawn.js'):null);
// which drawn room a square's middle is in (or a thing's own spot), or -1
const drawnAt=(m,x,y,t)=>{const d=m.drawn&&Dr();return d?d.locate(m,x+.5+(t&&t.dx||0),y+.5+(t&&t.dy||0)):-1;};
const FLOORS={'.':['Floor','#6b5a48'],'~':['Water','#2f5f9a'],'L':['Lava','#c4441c'],'"':['Grass','#3f7a2f'],'#':['Solid rock','#222']};
const creatures=art=>Object.keys(art||{}).filter(k=>!['textures','hands','fx'].includes(k));
const foesIn=art=>{const l=creatures(art).filter(k=>art[k]&&art[k].walk);return l.length?l:creatures(art);};
const BIG=128,TALL=41,STEP=0.25,GRID=2,CEIL=10,FORMAT='rabblings-map/1';
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]],SIDES=['north','east','south','west'];
const clone=o=>JSON.parse(JSON.stringify(o));
const gameY=(m,y)=>m.size[1]-1-y;
const newId=p=>p+Math.random().toString(36).slice(2,8);

// ---------- maps ----------
const surfacesOf=()=>[{id:0,name:'Nothing',blocks:false},...Object.keys(FLOORS).map((ch,i)=>({id:i+1,name:FLOORS[ch][0],blocks:ch==='#',ch,color:FLOORS[ch][1]}))];
const storeyOf=(id,base,n,surf)=>({id,base,floor:Array(n).fill(0),ceiling:Array(n).fill(CEIL),surface:Array(n).fill(surf),edges:Array(n).fill('....'),things:[]});
function newMap(name,w=16,h=16){const m={format:FORMAT,model:'grid',game:'rabblings',id:newId('map'),name,style:'dungeon',wall:1,links:{north:'',east:'',south:'',west:''},grid:GRID,step:STEP,size:[w,h],surfaces:surfacesOf(),storeys:[storeyOf('ground',0,w*h,1)]};
  room(m,0,0,0,w-1,h-1,1);return m;}
function newGame(w,h){const m=newMap('First map',w,h);return {format:'rabblings-mod',version:1,id:newId('game'),name:'My adventure',author:'',start:{map:m.id,storey:0,x:1,y:m.size[1]-2,facing:'north'},maps:[m]};}
const at=(m,x,y)=>y*m.size[0]+x,inside=(m,x,y)=>x>=0&&y>=0&&x<m.size[0]&&y<m.size[1];
// a wall belongs to both squares it stands between, so both sides are always written
function setEdge(m,s,x,y,d,ch){const st=m.storeys[s],put=(X,Y,D)=>{if(!inside(m,X,Y))return;const i=at(m,X,Y),e=st.edges[i].split('');e[D]=ch;st.edges[i]=e.join('');};put(x,y,d);put(x+DIRS[d][0],y+DIRS[d][1],(d+2)%4);}
function getEdge(m,s,x,y,d){const st=m.storeys[s];const a=inside(m,x,y)?st.edges[at(m,x,y)][d]:'.';if(a!=='.')return a;const X=x+DIRS[d][0],Y=y+DIRS[d][1];return inside(m,X,Y)?st.edges[at(m,X,Y)][(d+2)%4]:'.';}
// a rectangle of floor with walls round it; walls inside it go
// Openings in the floor (the top of some stairs, a gallery) stay open: a room drawn round them keeps them and their railings.
const opening=(m,s,x,y)=>{if(s<1||!inside(m,x,y)||m.storeys[s].surface[at(m,x,y)])return false;const dn=m.storeys[s-1],i=at(m,x,y);return !!dn.surface[i]&&(dn.base||0)+(dn.ceiling[i]||0)>(m.storeys[s].base||0);};
// floor over an opening closes it, except over stairs: false when the square has to stay open
function pave(m,s,x,y,surf){const st=m.storeys[s],i=at(m,x,y);if(opening(m,s,x,y)){const dn=m.storeys[s-1];if(dn.stair&&dn.stair[i])return false;dn.ceiling[i]=Math.max((dn.floor[i]||0)+1,(st.base||0)-(dn.base||0)-(ROOM-CEIL));for(let d=0;d<4;d++)if(getEdge(m,s,x,y,d)==='h')setEdge(m,s,x,y,d,'.');}st.surface[i]=surf;return true;}
function room(m,s,x0,y0,x1,y1,surf){const st=m.storeys[s],[a,b]=[Math.min(x0,x1),Math.max(x0,x1)],[c,e]=[Math.min(y0,y1),Math.max(y0,y1)];
  for(let y=c;y<=e;y++)for(let x=a;x<=b;x++){if(!inside(m,x,y))continue;const open=opening(m,s,x,y);if(!open)st.surface[at(m,x,y)]=surf;if(st.diag)delete st.diag[at(m,x,y)];
    for(let d=0;d<4;d++){const X=x+DIRS[d][0],Y=y+DIRS[d][1];const within=X>=a&&X<=b&&Y>=c&&Y<=e;if(within&&(open||opening(m,s,X,Y))){if(open!==opening(m,s,X,Y)&&getEdge(m,s,x,y,d)==='#')setEdge(m,s,x,y,d,'h');continue;}setEdge(m,s,x,y,d,within?'.':'#');}}
  rails(m,s,a,c,b,e);}
// a railing on every open side of an opening, except where stairs come out onto the floor
function rails(m,s,a,c,b,e){if(s<1)return;const dn=m.storeys[s-1];for(let y=c;y<=e;y++)for(let x=a;x<=b;x++){if(!opening(m,s,x,y))continue;const w=dn.stair&&dn.stair[at(m,x,y)];for(let d=0;d<4;d++){const X=x+DIRS[d][0],Y=y+DIRS[d][1];if(inside(m,X,Y)&&m.storeys[s].surface[at(m,X,Y)]&&getEdge(m,s,x,y,d)==='.'&&w!==d+1)setEdge(m,s,x,y,d,'h');}}}
function clearSquare(m,s,x,y){const st=m.storeys[s],i=at(m,x,y);st.surface[i]=0;for(let d=0;d<4;d++)setEdge(m,s,x,y,d,'.');st.things=st.things.filter(t=>t.x!==x||t.y!==y);for(const k of ['corners','diag','stair'])if(st[k])delete st[k][i];st.floor[i]=0;st.ceiling[i]=CEIL;if(st.walls)for(let d=0;d<4;d++)delete st.walls[i*4+d];}
// Bigger or smaller: the south-west corner stays put, so every square keeps the numbers people know it by.
function resize(P,m,w,h){w=Math.max(4,Math.min(BIG,w|0));h=Math.max(4,Math.min(BIG,h|0));const [ow,oh]=m.size,dy=h-oh;if(w===ow&&!dy)return false;
  const inn=(x,y)=>x>=0&&y>=0&&x<w&&y<h;
  for(const st of m.storeys){const n=storeyOf(st.id,st.base,w*h,0);for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){const Y=y+dy;if(!inn(x,Y))continue;const i=y*ow+x,j=Y*w+x;for(const k of ['floor','ceiling','surface','edges'])n[k][j]=st[k][i];}
    const move=o=>{const r={};for(const k in o||{}){const x=k%ow,y=(k/ow|0)+dy;if(inn(x,y))r[y*w+x]=o[k];}return r;};
    for(const k of ['corners','diag','stair'])if(st[k])n[k]=move(st[k]);if(st.walls){n.walls={};for(const k in st.walls){const c=k>>2,x=c%ow,y=(c/ow|0)+dy;if(inn(x,y))n.walls[(y*w+x)*4+(k&3)]=st.walls[k];}}
    n.things=st.things.filter(t=>inn(t.x,t.y+dy)).map(t=>{t=clone(t);t.y+=dy;if(t.target)t.target={x:Math.min(w-1,t.target.x),y:Math.max(0,Math.min(h-1,t.target.y+dy))};if(t.kind==='teleport'){t.tx=Math.min(w-1,t.tx);t.ty=Math.max(0,Math.min(h-1,t.ty+dy));}return t;});
    for(const k of Object.keys(st))delete st[k];Object.assign(st,n);}
  if(m.drawn&&Dr())Dr().shift(m,0,dy);
  m.size=[w,h];if(P.start.map===m.id){P.start.y+=dy;P.start.x=Math.min(w-1,P.start.x);P.start.y=Math.max(0,Math.min(h-1,P.start.y));}return true;}
function deleteMap(P,id){if(P.maps.length<2)return false;P.maps=P.maps.filter(m=>m.id!==id);
  for(const m of P.maps){for(const d of SIDES)if(m.links[d]===id)m.links[d]='';for(const st of m.storeys)st.things=st.things.filter(t=>!(t.kind==='doorway'&&t.to===id));}
  if(P.start.map===id){const m=P.maps[0];P.start={map:m.id,storey:0,x:1,y:m.size[1]-2,facing:'north'};}return true;}
// ---------- heights ----------
function reflow(st,i){const c=st.corners&&st.corners[i];if(!c)return;st.floor[i]=Math.min(...c);if((st.ceiling[i]||0)<=Math.max(...c))st.ceiling[i]=Math.max(...c)+1;if(c.every(v=>v===c[0])){st.floor[i]=c[0];delete st.corners[i];}}
function raise(m,s,x,y,d,ceiling){const st=m.storeys[s],i=at(m,x,y);if(ceiling){st.ceiling[i]=Math.max((st.floor[i]||0)+1,(st.ceiling[i]||0)+d);return;}
  if(st.corners&&st.corners[i]){st.corners[i]=st.corners[i].map(v=>Math.max(0,v+d));reflow(st,i);return;}
  st.floor[i]=Math.max(0,(st.floor[i]||0)+d);if((st.ceiling[i]||0)<=st.floor[i])st.ceiling[i]=st.floor[i]+1;}
function tilt(m,s,x,y,corner,d){const st=m.storeys[s],i=at(m,x,y),f=st.floor[i]||0;(st.corners||(st.corners={}));if(!st.corners[i])st.corners[i]=[f,f,f,f];st.corners[i][corner]=Math.max(0,st.corners[i][corner]+d);reflow(st,i);}

// ---------- walking (the checker and the test play share these) ----------
const solid=(m,s,x,y)=>{if(!inside(m,x,y))return true;const sid=m.storeys[s].surface[at(m,x,y)];return !sid||!!(m.surfaces[sid]&&m.surfaces[sid].blocks);};
// height of the floor in metres at a point inside a square (0..1 east, 0..1 south); slopes are two triangles, as drawn
function floorAt(m,s,x,y,fx=.5,fy=.5){const st=m.storeys[s],i=at(m,x,y),c=st.corners&&st.corners[i];let v=st.floor[i]||0;
  if(c)v=fx>fy?c[0]+(c[1]-c[0])*fx+(c[2]-c[1])*fy:c[0]+(c[2]-c[3])*fx+(c[3]-c[0])*fy;return ((st.base||0)+v)*m.step;}
const CLIMB=0.65,HEAD=1.1,RAIL=1;      // metres: the step a walker can take, the room they need to pass, the height of a half wall; any drop is allowed
const ceilAt=(m,s,x,y)=>{const st=m.storeys[s];return ((st.base||0)+(st.ceiling[at(m,x,y)]||0))*m.step;};
const MID=[[.5,0],[1,.5],[.5,1],[0,.5]],SIDE=[[[0,0],[1,0]],[[1,0],[1,1]],[[1,1],[0,1]],[[0,1],[0,0]]];
/* How far up and down the wall on a square's side goes, in metres: [low, high], or null when that side is open.
   It stands on the higher floor and reaches the higher ceiling, but stops where a storey above has a floor beside it: from
   there up, that storey's own walls decide. A wall may carry its own low and high (st.walls), as Thunderscape's do. */
function wallSpan(m,s,x,y,d){const e=getEdge(m,s,x,y,d);if(e==='.')return null;const X=x+DIRS[d][0],Y=y+DIRS[d][1],st=m.storeys[s],own=wallOf(m,s,x,y,d);
  if(own&&own.high!=null){const b=(st.base||0)*m.step;return [b+own.low*m.step,b+own.high*m.step];}
  let lo=-Infinity,hi=-Infinity;for(const [a,b,k] of [[x,y,d],[X,Y,(d+2)%4]])if(inside(m,a,b)&&st.surface[at(m,a,b)]){lo=Math.max(lo,floorAt(m,s,a,b,...MID[k]));hi=Math.max(hi,ceilAt(m,s,a,b));}
  if(lo===-Infinity)return null;if(e==='h')return [lo,lo+RAIL];
  for(let q=0;q<m.storeys.length;q++){if(q===s)continue;for(const [a,b,k] of [[x,y,d],[X,Y,(d+2)%4]]){if(solid(m,q,a,b))continue;const f=floorAt(m,q,a,b,...MID[k]);if(f>lo+.3&&f<hi)hi=f;}}
  return [lo,hi];}
const wallOf=(m,s,x,y,d)=>{const get=(X,Y,D)=>inside(m,X,Y)&&m.storeys[s].walls&&m.storeys[s].walls[at(m,X,Y)*4+D];return get(x,y,d)||get(x+DIRS[d][0],y+DIRS[d][1],(d+2)%4)||null;};
const passable=(e,opts)=>e==='.'||e==='D'||e==='S'||(e==='G'&&opts.gates);
/* One step to the next square: {s,x,y}, on whichever storey its floor is, {link:true} off the map's edge, or null.
   Stairs, balconies and bridges need nothing special: you go to the highest floor you can step up to that has room to stand,
   so a ramp leads onto the storey above, and an open edge drops you onto the storey below. */
// a game's map can say how its own people move: m.walk = {climb, head, low, high}: the step up, the room overhead, and the part of the body a wall stops
const WALK={climb:CLIMB,head:HEAD,low:.4,high:HEAD},walkOf=m=>m.walk?{...WALK,...m.walk}:WALK;
function step(m,s,x,y,d,opts={}){const X=x+DIRS[d][0],Y=y+DIRS[d][1],W=walkOf(m),own=k=>{const q=m.storeys[k].walls&&wallOf(m,k,x,y,d);return q&&q.high!=null;};
  if(!inside(m,X,Y)){const e=getEdge(m,s,x,y,d);return passable(e,opts)&&m.links&&m.links[SIDES[d]]?{link:true}:null;}
  const p0=opts.at||MID[d],p1=opts.at?[p0[0]-DIRS[d][0],p0[1]-DIRS[d][1]]:MID[(d+2)%4],f=floorAt(m,s,x,y,...p0);let best=null,bg=-Infinity;
  for(let q=0;q<m.storeys.length;q++){if(solid(m,q,X,Y))continue;const g=floorAt(m,q,X,Y,...p1);if(g>f+W.climb||g<=bg)continue;const z=Math.max(f,g);
    if(ceilAt(m,q,X,Y)<z+W.head||ceilAt(m,s,x,y)<z+W.head)continue;
    let shut=false;for(let k=0;k<m.storeys.length&&!shut;k++){if(opts.gate&&opts.gate(k,x,y,d))continue;const e=getEdge(m,k,x,y,d);if(passable(e,opts))continue;const w=wallSpan(m,k,x,y,d);shut=!!w&&w[1]>w[0]+.05&&w[0]<(own(k)?f+W.high:z+W.head)&&w[1]>(own(k)?f:z)+W.low;}
    if(!shut){best={s:q,x:X,y:Y};bg=g;}}
  return best;}
const canStep=(m,s,x,y,d,opts={})=>!!step(m,s,x,y,d,opts);

// ---------- joining storeys ----------
const ROOM=12;                         // steps from one storey's floor to the next, unless they are set otherwise
const FULL='This map already has as many storeys as a map can have ('+TALL+').';
/* gives the new storey's number, or -1 when there is no room for another */
function addStorey(P,m,s,below){if(m.storeys.length>=TALL)return -1;const st=m.storeys[s],n=m.size[0]*m.size[1],k=below?s:s+1;const base=below?(st.base||0)-ROOM:(st.base||0)+ROOM;
  m.storeys.splice(k,0,storeyOf('',base,n,0));m.storeys[k].id=freshName(m,below?'cellar':'storey');shiftStoreys(P,m,k,1);return k;}
const freshName=(m,word)=>{const has=new Set(m.storeys.map(q=>q.id));if(word==='cellar'&&!has.has('cellar'))return 'cellar';for(let k=1;;k++)if(!has.has(word+' '+k))return word+' '+k;};
// what points at storeys by number follows them when one is put in or taken out
function shiftStoreys(P,m,from,by){const fix=t=>{if((t.ts|0)>=from)t.ts=Math.max(0,(t.ts|0)+by);};for(const q of m.storeys)for(const t of q.things)if(t.kind==='teleport')fix(t);
  for(const o of P.maps)for(const q of o.storeys)for(const t of q.things)if(t.kind==='doorway'&&t.to===m.id)fix(t);if(P.start.map===m.id&&(P.start.storey||0)>=from)P.start.storey=Math.max(0,(P.start.storey||0)+by);}
function deleteStorey(P,m,s){if(m.storeys.length<2)return false;m.storeys.splice(s,1);shiftStoreys(P,m,s+(s?0:1),-1);return true;}
// an opening in a storey's floor: the square below reaches up to this storey's ceiling, with a railing where people would fall in
function hole(m,s,x,y,rail=true){if(s<1)return false;const up=m.storeys[s],dn=m.storeys[s-1],i=at(m,x,y);up.surface[i]=0;up.things=up.things.filter(t=>t.x!==x||t.y!==y);if(up.corners)delete up.corners[i];if(up.diag)delete up.diag[i];
  if(!dn.surface[i])dn.surface[i]=floorOf(m);dn.ceiling[i]=(up.base||0)+(up.ceiling[i]||CEIL)-(dn.base||0);
  for(let d=0;d<4;d++){const X=x+DIRS[d][0],Y=y+DIRS[d][1],there=inside(m,X,Y)&&up.surface[at(m,X,Y)];setEdge(m,s,x,y,d,there&&rail?'h':'.');}return true;}
/* Stairs from square a towards square b (in a straight line), up to the storey above, which is made if there is none. They
   take as many squares as were dragged, or as few as can be climbed. Returns {s, x, y} of the landing, or a reason in words. */
function stairs(P,m,s,a,b,surf){const dx=b.x-a.x,dy=b.y-a.y,d=Math.abs(dx)>=Math.abs(dy)?(dx>=0?1:3):(dy>0?2:0),[ux,uy]=DIRS[d];let n=Math.max(Math.abs(dx),Math.abs(dy))+1;
  if(s===m.storeys.length-1&&addStorey(P,m,s)<0)return FULL;const up=m.storeys[s+1],st=m.storeys[s],from=st.floor[at(m,a.x,a.y)]||0,rise=(up.base||0)-(st.base||0)-from;if(rise<=0)return 'The storey above is not higher than this square.';
  n=Math.max(n,Math.ceil(rise*m.step/(m.grid*1.05)));const ex=a.x+ux*(n-1),ey=a.y+uy*(n-1),lx=ex+ux,ly=ey+uy;if(!inside(m,lx,ly))return 'There is no room for the stairs and a landing that way. They need '+n+' squares and one more at the top.';
  for(let k=0;k<n;k++){const x=a.x+ux*k,y=a.y+uy*k,i=at(m,x,y);if(!st.surface[i]||m.surfaces[st.surface[i]].blocks)st.surface[i]=surf||floorOf(m);
    hole(m,s+1,x,y);const l=from+Math.round(rise*k/n),h=from+Math.round(rise*(k+1)/n);(st.corners||(st.corners={}))[i]=d===0?[h,h,l,l]:d===2?[l,l,h,h]:d===1?[l,h,h,l]:[h,l,l,h];st.floor[i]=l;(st.stair||(st.stair={}))[i]=d+1;if(st.diag)delete st.diag[i];
    if(k)setEdge(m,s,x,y,(d+2)%4,'.');st.things=st.things.filter(t=>t.x!==x||t.y!==y||t.kind==='event');}
  const li=at(m,lx,ly);if(!up.surface[li])up.surface[li]=surf||floorOf(m);up.floor[li]=0;setEdge(m,s+1,ex,ey,d,'.');
  for(let k=0;k<n;k++){const x=a.x+ux*k,y=a.y+uy*k;for(const e of [(d+1)%4,(d+3)%4])if(inside(m,x+DIRS[e][0],y+DIRS[e][1])&&up.surface[at(m,x+DIRS[e][0],y+DIRS[e][1])])setEdge(m,s+1,x,y,e,'h');}
  return {s:s+1,x:lx,y:ly,n};}
function ladder(P,m,s,x,y,surf){if(s===m.storeys.length-1&&addStorey(P,m,s)<0)return FULL;const i=at(m,x,y),st=m.storeys[s],up=m.storeys[s+1];if(!st.surface[i])st.surface[i]=surf||floorOf(m);if(!up.surface[i])up.surface[i]=surf||floorOf(m);
  if(!st.things.some(t=>t.kind==='ladder'&&t.x===x&&t.y===y))st.things.push({x,y,kind:'ladder',name:'Ladder'});}

// ---------- areas: copy, move, turn, mirror, and the ready-made pieces ----------
// A piece is a block of squares on one or more storeys: {w,h,storeys:[{dz, cells:[{surface,floor,ceiling,corners,diag,stair,edges}|null], things}]}
function copyArea(m,s,x0,y0,x1,y1,all){const w=x1-x0+1,h=y1-y0+1,out={w,h,storeys:[]};for(let q=s;q<(all?m.storeys.length:s+1);q++){const st=m.storeys[q],o={dz:(st.base||0)-(m.storeys[s].base||0),cells:[],things:[]};
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=at(m,x,y),c={surface:st.surface[i],floor:st.floor[i]||0,ceiling:st.ceiling[i],edges:[0,1,2,3].map(d=>getEdge(m,q,x,y,d)).join('')};for(const k of ['corners','diag','stair'])if(st[k]&&st[k][i])c[k]=clone(st[k][i]);o.cells.push(q>s&&!c.surface&&c.edges==='....'?(st.surface[i]?c:null):c);}
    o.things=st.things.filter(t=>t.x>=x0&&t.x<=x1&&t.y>=y0&&t.y<=y1).map(t=>{t=clone(t);t.x-=x0;t.y-=y0;if(t.target){t.target.x-=x0;t.target.y-=y0;}if(t.kind==='teleport'){t.tx-=x0;t.ty-=y0;t.ts=(t.ts|0)-s;}return t;});out.storeys.push(o);}return out;}
const DIAG_TURN={'/':'\\','\\':'/',nw:'ne',ne:'se',se:'sw',sw:'nw'},DIAG_FLIP={'/':'\\','\\':'/',nw:'ne',ne:'nw',se:'sw',sw:'se'};
function turnPiece(p,mirror){const W=mirror?p.w:p.h,H=mirror?p.h:p.w,to=mirror?(x,y)=>[p.w-1-x,y]:(x,y)=>[p.h-1-y,x],ed=mirror?[0,3,2,1]:[1,2,3,0],co=mirror?[1,0,3,2]:[1,2,3,0];   // where each side and corner goes
  return {...p,w:W,h:H,storeys:p.storeys.map(o=>{const cells=Array(W*H).fill(null);o.cells.forEach((c,i)=>{if(!c)return;const [x,y]=to(i%p.w,i/p.w|0),n=clone(c),e=[];[...c.edges].forEach((ch,d)=>{e[ed[d]]=ch;});n.edges=e.join('');if(c.corners){n.corners=[];c.corners.forEach((v,k)=>{n.corners[co[k]]=v;});}if(c.diag)n.diag=(mirror?DIAG_FLIP:DIAG_TURN)[c.diag];if(c.stair)n.stair=ed[c.stair-1]+1;cells[y*W+x]=n;});
    const mv=(o,a,b)=>{const [x,y]=to(o[a],o[b]);o[a]=x;o[b]=y;};return {...o,cells,things:o.things.map(t=>{t=clone(t);mv(t,'x','y');if(t.target)mv(t.target,'x','y');if(t.kind==='teleport')mv(t,'tx','ty');return t;})};})};}
// put a piece down with its top left corner on x0,y0; storeys it needs above are made. Outer sides keep a wall if either has one.
function pastePiece(P,m,s,x0,y0,p,surf){p.storeys.forEach((o,k)=>{let q=s+k;while(q>=m.storeys.length)if(addStorey(P,m,m.storeys.length-1)<0)return;const st=m.storeys[q];
    o.cells.forEach((c,i)=>{const x=x0+i%p.w,y=y0+(i/p.w|0);if(!c||!inside(m,x,y))return;const j=at(m,x,y);st.surface[j]=c.surface===-1?(surf||floorOf(m)):Math.min(c.surface,m.surfaces.length-1);st.floor[j]=c.floor;st.ceiling[j]=c.ceiling;for(const f of ['corners','diag','stair']){if(st[f])delete st[f][j];if(c[f])(st[f]||(st[f]={}))[j]=clone(c[f]);}
      for(let d=0;d<4;d++){const X=x+DIRS[d][0]-x0,Y=y+DIRS[d][1]-y0,mine=X>=0&&Y>=0&&X<p.w&&Y<p.h;if(mine&&c.edges[d]==='.'&&!inside(m,x+DIRS[d][0],y+DIRS[d][1]))continue;setEdge(m,q,x,y,d,mine?c.edges[d]:c.edges[d]!=='.'?c.edges[d]:p.open?'.':getEdge(m,q,x,y,d));}
      st.things=st.things.filter(t=>t.x!==x||t.y!==y);});
    for(const t0 of o.things){const t=clone(t0);t.x+=x0;t.y+=y0;if(!inside(m,t.x,t.y))continue;if(t.target){t.target.x+=x0;t.target.y+=y0;if(!inside(m,t.target.x,t.target.y))t.target={x:t.x,y:t.y};}if(t.kind==='teleport'){t.tx=Math.max(0,Math.min(m.size[0]-1,t.tx+x0));t.ty=Math.max(0,Math.min(m.size[1]-1,t.ty+y0));t.ts=Math.max(0,t.ts+s);}st.things.push(t);}});}
function clearArea(m,s,x0,y0,x1,y1){for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)clearSquare(m,s,x,y);}

// ---------- the older builder's game (thin walls in two lists, y counting up) and back: the YAML is written from it ----------
const CODE=['.','#','D','G'],codeOf=ch=>ch==='#'||ch==='h'?1:ch==='D'||ch==='S'?2:ch==='G'?3:0;
const chOf=(m,sid)=>{const s=m.surfaces[sid];if(!sid||!s)return '#';if(s.ch)return s.ch;if(s.blocks)return '#';const n=(s.name||'').toUpperCase();return /WAT|RIVER|SEA|SEWER/.test(n)?'~':/LAVA/.test(n)?'L':/GRASS/.test(n)?'"':'.';};
function thingFromOld(t,h){const y=h-1-t.y,b={x:t.x,y};switch(t.type){
  case 'monster':return {...b,kind:'monster',name:t.who};case 'object':return {...b,kind:'prop',name:t.art};case 'sign':return {...b,kind:'sign',name:'Sign',text:t.text};
  case 'door':return {...b,kind:'doorway',name:'Doorway',ask:t.ask,to:t.to,tx:t.tx,ty:t.ty,ts:t.ts|0};case 'key':return {...b,kind:'key',name:t.name};
  case 'lever':case 'plate':{const g=t.target||t;return {...b,kind:t.type,name:t.type==='lever'?'Lever':'Pressure plate',target:{x:g.x,y:h-1-g.y},...(t.words?{words:t.words}:{})};}
  case 'spawner':return {...b,kind:'spawner',name:t.who,count:t.count||1};case 'teleport':return {...b,kind:'teleport',name:'Teleport',tx:t.tx,ty:h-1-t.ty,ts:t.ts|0};}return null;}
function thingToOld(t,h){const b={x:t.x,y:h-1-t.y};switch(t.kind){
  case 'monster':return {...b,type:'monster',who:t.name};case 'prop':return {...b,type:'object',art:t.name};case 'sign':return {...b,type:'sign',text:t.text||''};
  case 'doorway':return {...b,type:'door',ask:t.ask,to:t.to,tx:t.tx,ty:t.ty,ts:t.ts|0};case 'key':return {...b,type:'key',name:t.name};
  case 'lever':case 'plate':return {...b,type:t.kind,target:{x:t.target.x,y:h-1-t.target.y},words:t.words};
  case 'spawner':return {...b,type:'spawner',who:t.name,count:t.count||1};case 'teleport':return {...b,type:'teleport',tx:t.tx,ty:h-1-t.ty,ts:t.ts|0};}return null;}
function mapFromOld(o){const m=newMap(o.name,o.w,o.h),st=m.storeys[0],{w,h}=o;m.id=o.id;m.style=o.style;m.wall=o.wall;m.links={north:'',east:'',south:'',west:'',...o.links};
  const surf={};m.surfaces.forEach((s,i)=>{if(s.ch)surf[s.ch]=i;});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const g=h-1-y,i=y*w+x;st.surface[i]=surf[o.floor[g*w+x]]||1;st.edges[i]=[o.hw[(g+1)*w+x],o.vw[g*(w+1)+x+1],o.hw[g*w+x],o.vw[g*(w+1)+x]].map(v=>CODE[v]||'.').join('');}
  st.things=o.things.map(t=>thingFromOld(t,h)).filter(Boolean);if(o.detail)readDetail(m,o.detail);return m;}
function mapToOld(m){const [w,h]=m.size,st=m.storeys[0],o={id:m.id,name:m.name,style:m.style,wall:m.wall,w,h,links:m.links,floor:Array(w*h),hw:Array(w*(h+1)).fill(0),vw:Array((w+1)*h).fill(0),things:foreign(m)?[]:st.things.map(t=>thingToOld(t,h)).filter(Boolean)};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const g=h-1-y;o.floor[g*w+x]=chOf(m,st.surface[y*w+x]);const e=d=>codeOf(getEdge(m,0,x,y,d));o.hw[(g+1)*w+x]=e(0);o.vw[g*(w+1)+x+1]=e(1);o.hw[g*w+x]=e(2);o.vw[g*(w+1)+x]=e(3);}
  const d=writeDetail(m);if(d)o.detail=d;return o;}
const fromOld=p=>{const P={format:'rabblings-mod',version:1,id:p.id,name:p.name,author:p.author||'',start:{storey:0,...p.start},maps:p.maps.map(mapFromOld)};const m=P.maps.find(x=>x.id===P.start.map)||P.maps[0];
  P.start.map=m.id;P.start.y=m.size[1]-1-P.start.y;if(!m.storeys[P.start.storey])P.start.storey=0;return P;};
function toOld(P){const m=P.maps.find(x=>x.id===P.start.map),s=P.start;return {id:P.id,name:P.name,author:P.author,start:{map:s.map,x:s.x,y:m.size[1]-1-s.y,facing:s.facing,...(s.storey?{storey:s.storey}:{})},maps:P.maps.map(mapToOld)};}

// ---------- what the grid picture cannot say: heights, storeys, half walls, slopes, other surfaces, comments ----------
// Rows are written north first, like the picture; squares inside entries count y from the south, like the rest of the file.
const rows=(a,w,j=' ')=>{const r=[];for(let i=0;i<a.length;i+=w)r.push(a.slice(i,i+w).join(j));return r;};
// another game's things carry that game's own numbers (data), so they are all written in full
const foreign=m=>!!m.game&&m.game!=='rabblings';
const KEEP=['monster','prop','sign','doorway','key','lever','plate','spawner','teleport'];
function writeStorey(m,s,whole){const st=m.storeys[s],[w,h]=m.size,o={};
  if(whole){o.id=st.id;o.base=st.base||0;}
  if(whole||st.floor.some(v=>v))o.floor=rows(st.floor.map(v=>v||0),w);if(whole||st.ceiling.some(v=>v!==CEIL))o.ceiling=rows(st.ceiling.map(v=>v||0),w);
  if(whole||st.surface.some(sid=>!sid||!(m.surfaces[sid]&&m.surfaces[sid].ch)))o.surface=rows(st.surface,w);
  if(whole)o.edges=rows(st.edges,w);else{const l=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let d=0;d<4;d++){const e=getEdge(m,s,x,y,d);if((e==='h'||e==='S')&&(d===0||d===3||!inside(m,x+DIRS[d][0],y+DIRS[d][1])))l.push([x,h-1-y,SIDES[d],e==='h'?'half':'secret'].join(' '));}if(l.length)o.edges=l;}
  const list=(q,f)=>Object.keys(q||{}).filter(k=>q[k]).map(k=>(k%w)+' '+(h-1-(k/w|0))+' '+f(q[k]));
  const c=list(st.corners,v=>v.join(' ')),g=list(st.diag,v=>v==='/'?'rising':v==='\\'?'falling':(v==='nw'||v==='se'?'rising ':'falling ')+v),sr=list(st.stair,v=>SIDES[v-1]);if(sr.length)o.stairs=sr;if(st.walls){const l=Object.keys(st.walls).map(k=>{const c=k>>2,q=st.walls[k];return {at:(c%w)+' '+(h-1-(c/w|0))+' '+SIDES[k&3],...q};});if(l.length)o.walls=l;}if(st.layers)o.layers=clone(Object.fromEntries(Object.entries(st.layers).map(([k,a])=>[k,rows(a,w)])));if(c.length)o.slopes=c;if(g.length)o.diagonals=g;
  const flip=t=>{const q={...t,y:h-1-t.y};if(q.target)q.target={x:q.target.x,y:h-1-q.target.y};if(q.kind==='teleport')q.ty=h-1-q.ty;if(q.data&&typeof q.data==='object')q.data=JSON.stringify(q.data);return q;};
  const T=st.things.filter(t=>whole||foreign(m)||!KEEP.includes(t.kind)).map(flip);if(T.length)o.things=T;
  if(!whole&&!foreign(m)){const seen={},N=[];for(const t of st.things){if(!KEEP.includes(t.kind))continue;const k=[t.x,h-1-t.y,t.kind].join(' ');seen[k]=(seen[k]||0)+1;if(t.note)N.push({at:k+' '+seen[k],note:t.note});}if(N.length)o.notes=N;}
  return o;}
function writeDetail(m){const g=writeStorey(m,0,false),o={};if(m.grid!==GRID)o.grid=m.grid;if(m.step!==STEP)o.step=m.step;if((m.storeys[0].base||0)!==0)g.base=m.storeys[0].base;
  if(m.storeys[0].id!=='ground')g.id=m.storeys[0].id;
  if(m.game&&m.game!=='rabblings')o.game=m.game;if(m.walk)o.walk=m.walk;const own=surfacesOf();if(JSON.stringify(m.surfaces)!==JSON.stringify(own))o.surfaces=m.surfaces.slice(1).map(s=>{const q={...s};delete q.id;return q;});
  if(Object.keys(g).length)o.ground=g;if(m.storeys.length>1)o.storeys=m.storeys.slice(1).map((st,i)=>writeStorey(m,i+1,true));{const d=m.drawn&&Dr()&&Dr().write(m);if(d)o.drawn=d;}return Object.keys(o).length?o:null;}
function readDetail(m,d){if(!d||typeof d!=='object')return;const [w,h]=m.size,n=w*h,num=(v,a,b,f)=>Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):f;
  if(d.grid)m.grid=num(d.grid,.5,16,GRID);if(d.step)m.step=num(d.step,.001,8,STEP);if(d.game)m.game=String(d.game);if(d.walk&&typeof d.walk==='object')m.walk=Object.fromEntries(Object.entries(clean(d.walk)).filter(([k,v])=>k in WALK&&Number.isFinite(v)));
  if(Array.isArray(d.surfaces))m.surfaces=[surfacesOf()[0],...d.surfaces.filter(s=>s&&typeof s==='object').map((s,i)=>tidySurface({...clean(s),id:i+1,name:String(s.name||'Surface '+(i+1)),blocks:!!s.blocks},i+1))];
  const cells=(r,f,bad)=>{if(!Array.isArray(r))return null;const out=Array(n).fill(bad);r.slice(0,h).forEach((row,y)=>String(row).trim().split(/\s+/).slice(0,w).forEach((v,x)=>{out[y*w+x]=f(v);}));return out;};
  const read=(st,o)=>{if(!o||typeof o!=='object')return;if(o.id!=null)st.id=String(o.id);if(o.base!=null)st.base=num(o.base,-99999,99999,0);
    st.floor=cells(o.floor,v=>num(v,0,99999,0),0)||st.floor;st.ceiling=cells(o.ceiling,v=>num(v,0,99999,CEIL),CEIL)||st.ceiling;st.surface=cells(o.surface,v=>num(v|0,0,m.surfaces.length-1,0),0)||st.surface;
    const xy=l=>{const p=String(l).trim().split(/\s+/),x=+p[0],y=h-1-p[1];return Number.isInteger(x)&&Number.isInteger(y)&&inside(m,x,y)?[x,y,p.slice(2)]:null;},each=(l,f)=>{for(const e of Array.isArray(l)?l:[]){const p=xy(e);if(p)f(...p);}};
    return {each};};
  const rest=(st,o,s,whole)=>{if(!o)return;const {each}=read(st,o)||{};if(!each)return;
    if(whole)st.edges=cells(o.edges,v=>/^[.#DGhS]{4}$/.test(v)?v:'....','....')||st.edges;else each(o.edges,(x,y,[side,k])=>{const d=SIDES.indexOf(side);if(d>=0)setEdge(m,s,x,y,d,k==='half'?'h':'S');});
    each(o.slopes,(x,y,c)=>{if(c.length===4&&c.every(v=>Number.isFinite(+v)))(st.corners||(st.corners={}))[at(m,x,y)]=c.map(Number);});each(o.diagonals,(x,y,[k,c])=>{(st.diag||(st.diag={}))[at(m,x,y)]=['nw','ne','sw','se'].includes(c)?c:k==='rising'?'/':'\\';});each(o.stairs,(x,y,[side])=>{const d=SIDES.indexOf(side);if(d>=0)(st.stair||(st.stair={}))[at(m,x,y)]=d+1;});
    for(const e of Array.isArray(o.walls)?o.walls:[]){if(!e||typeof e!=='object')continue;const p=String(e.at).split(' '),x=+p[0],y=h-1-p[1],d=SIDES.indexOf(p[2]);if(!inside(m,x,y)||d<0||!Number.isInteger(x)||!Number.isInteger(y))continue;const q=clean(e);delete q.at;(st.walls||(st.walls={}))[at(m,x,y)*4+d]=q;}
    if(o.layers&&typeof o.layers==='object')for(const k of Object.keys(clean(o.layers))){const a=cells(o.layers[k],v=>num(v,0,1e9,0),0);if(a)(st.layers||(st.layers={}))[k]=a;}
    for(const t0 of Array.isArray(o.things)?o.things:[]){if(!t0||typeof t0!=='object')continue;const t=clean(t0);t.y=h-1-t.y;if(!Number.isInteger(t.x)||!Number.isInteger(t.y)||!inside(m,t.x,t.y))continue;if(typeof t.data==='string'){try{t.data=clean(JSON.parse(t.data));}catch(e){delete t.data;}}t.kind=String(t.kind||'prop');t.name=String(t.name==null?t.kind:t.name);
      if(t.kind==='teleport')t.ty=h-1-t.ty;if(t.kind==='lever'||t.kind==='plate')t.target=t.target?{x:t.target.x|0,y:h-1-(t.target.y|0)}:{x:t.x,y:t.y};st.things.push(t);}
    for(const e of Array.isArray(o.notes)?o.notes:[]){const p=String(e&&e.at).split(' '),q=st.things.filter(t=>t.x===+p[0]&&h-1-t.y===+p[1]&&t.kind===p[2])[(+p[3]||1)-1];if(q)q.note=String(e.note);}};
  rest(m.storeys[0],d.ground,0,false);
  if(Array.isArray(d.storeys)&&d.storeys.length>TALL-1)throw new Error(m.name+' has '+(d.storeys.length+1)+' storeys, and a map can have at most '+TALL+'.');
  for(const o of Array.isArray(d.storeys)?d.storeys:[]){if(!o||typeof o!=='object')continue;const st=storeyOf('storey '+m.storeys.length,0,n,0);m.storeys.push(st);rest(st,o,m.storeys.length-1,true);}
  if(d.drawn&&Dr())Dr().read(m,clean(d.drawn));}
const clean=o=>{const r={};for(const k of Object.keys(o))if(!k.startsWith('__')&&k!=='constructor'&&k!=='prototype')r[k]=o[k]&&typeof o[k]==='object'&&!Array.isArray(o[k])?clean(o[k]):o[k];return r;};

// a floor from somebody's file: a name that is words, and a colour that is a colour and nothing else
const HUE=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
function tidySurface(q,i){q=q&&typeof q==='object'?q:{};q.name=String(q.name==null?'Floor '+i:q.name).slice(0,80);if(q.color!=null&&!(typeof q.color==='string'&&HUE.test(q.color)))delete q.color;return q;}
// ---------- a single rabblings-map/1 file ----------
function readMap(j){if(!j||typeof j!=='object'||!/^rabblings-map\//.test(j.format||''))throw new Error('it is not a Rabblings map');if(j.model&&j.model!=='grid')throw new Error('it is a "'+j.model+'" map, which this editor cannot open yet');
  const m=clone(j),[w,h]=Array.isArray(m.size)?m.size:[];if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)throw new Error('its size is not usable');if(w>BIG||h>BIG)throw new Error('it is '+w+' by '+h+' squares, and a map can be at most '+BIG+' by '+BIG);const n=w*h;
  if(m.drawn){const d=Dr();if(!d||!d.adopt(m))delete m.drawn;}
  if(!Array.isArray(m.storeys)||!m.storeys.length)throw new Error('it has no storeys');if(m.storeys.length>TALL)throw new Error('it has '+m.storeys.length+' storeys, and a map can have at most '+TALL);
  if(!Array.isArray(m.surfaces)||m.surfaces.length<2)m.surfaces=surfacesOf();m.surfaces=m.surfaces.map((q,i)=>tidySurface(q,i));
  for(const st of m.storeys){for(const [k,v] of [['floor',0],['ceiling',CEIL],['surface',0],['edges','....']]){if(!Array.isArray(st[k])||st[k].length!==n)st[k]=Array.isArray(st[k])?Array.from({length:n},(_,i)=>st[k][i]??v):Array(n).fill(v);}
    st.edges=st.edges.map(e=>/^[.#DGhS]{4}$/.test(e)?e:'....');st.things=(Array.isArray(st.things)?st.things:[]).filter(t=>t&&Number.isInteger(t.x)&&Number.isInteger(t.y)&&inside(m,t.x,t.y));
    for(const t of st.things){const c=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&inside(m,x,y);if((t.kind==='lever'||t.kind==='plate')&&!(t.target&&c(t.target.x,t.target.y)))t.target={x:t.x,y:t.y};if(t.kind==='teleport'&&!t.map&&!c(t.tx,t.ty)){t.tx=t.x;t.ty=t.y;}}}
  m.id=m.id==null?newId('map'):String(m.id);m.name=String(m.name||m.id);m.style=m.style||'dungeon';m.wall=m.wall??1;m.grid=m.grid||GRID;m.step=m.step||STEP;m.links={north:'',east:'',south:'',west:'',...(m.links||{})};
  let start=null;m.storeys.forEach((st,s)=>{const t=st.things.find(t=>t.kind==='start');if(t&&!start)start={map:m.id,storey:s,x:t.x,y:t.y,facing:SIDES[(Math.round((t.angle||0)/90)%4+4)%4]};st.things=st.things.filter(t=>t.kind!=='start');});
  return {map:m,start};}
function mapFile(P,m){const j=clone(m),s=P.start;if(s.map===m.id&&j.storeys[s.storey||0])j.storeys[s.storey||0].things.unshift({x:s.x,y:s.y,kind:'start',name:'start',angle:SIDES.indexOf(s.facing)*90});return j;}
// a sensible start for a map that has none: the square nearest the middle of its largest connected part
function middle(m,s){const [w,h]=m.size,seen=new Uint8Array(w*h);let best=[];for(let i=0;i<w*h;i++){if(seen[i]||solid(m,s,i%w,i/w|0))continue;const q=[i];seen[i]=1;for(let k=0;k<q.length;k++){const x=q[k]%w,y=q[k]/w|0;for(let d=0;d<4;d++){const X=x+DIRS[d][0],Y=y+DIRS[d][1];if(!inside(m,X,Y)||seen[at(m,X,Y)]||(step(m,s,x,y,d,{gates:true})||{}).s!==s)continue;seen[at(m,X,Y)]=1;q.push(at(m,X,Y));}}if(q.length>best.length)best=q;}
  if(!best.length)return null;const far=i=>Math.hypot(i%w-w/2,(i/w|0)-h/2);best.sort((a,b)=>far(a)-far(b));return {map:m.id,storey:s,x:best[0]%w,y:best[0]/w|0,facing:SIDES[Math.max(0,[0,1,2,3].findIndex(d=>canStep(m,s,best[0]%w,best[0]/w|0,d)))]};}
function gameOfMap(j){const {map,start}=readMap(j);let s=start;if(!s)for(let k=0;k<map.storeys.length&&!s;k++)s=middle(map,k);
  for(const d of SIDES)map.links[d]='';return {format:'rabblings-mod',version:1,id:newId('game'),name:map.name,author:'',start:s||{map:map.id,storey:0,x:0,y:0,facing:'north'},maps:[map]};}

// ---------- the live checker ----------
// Every problem as {bad, text, map, s, x, y, fix, fixText}. Reach is followed through doors, gates, links, doorways and teleports.
function checkMaps(P,art){const out=[],known=new Set(creatures(art)),byId=new Map(P.maps.map(m=>[m.id,m]));const add=(bad,text,m,s,x,y,fixText,fix)=>out.push({bad,text,map:m&&m.id,s:s||0,x,y,fixText,fix});
  const seen=new Set(),q=[],go=(m,s,x,y)=>{if(!m||!m.storeys[s]||solid(m,s,x,y))return;const k=m.id+'|'+s+'|'+at(m,x,y);if(!seen.has(k)){seen.add(k);q.push([m,s,x,y]);}};
  const sm=byId.get(P.start.map);
  if(!sm)add(true,'The game has no start point.');else{if(solid(sm,P.start.storey||0,P.start.x,P.start.y)&&drawnAt(sm,P.start.x,P.start.y,P.start)<0)add(true,'The party starts inside solid rock or on nothing.',sm,P.start.storey||0,P.start.x,P.start.y,'Put floor there',()=>{sm.storeys[P.start.storey||0].surface[at(sm,P.start.x,P.start.y)]=floorOf(sm);});go(sm,P.start.storey||0,P.start.x,P.start.y);}
  while(q.length){const [m,s,x,y]=q.pop();for(let d=0;d<4;d++){const n=step(m,s,x,y,d,{gates:true});if(!n)continue;if(!n.link)go(m,n.s,n.x,n.y);else{const to=byId.get(m.links[SIDES[d]]);if(to)go(to,to.storeys[s]&&!solid(to,s,...arrive(m,to,d,x,y))?s:0,...arrive(m,to,d,x,y));}}
    if(s&&m.storeys[s-1].things.some(t=>t.kind==='ladder'&&t.x===x&&t.y===y))go(m,s-1,x,y);
    for(const t of m.storeys[s].things)if(t.x===x&&t.y===y){if(t.kind==='teleport')go(m,t.ts|0,t.tx,t.ty);if(t.kind==='ladder')go(m,s+1,x,y);if(t.kind==='doorway'){const to=byId.get(t.to);if(to)go(to,t.ts|0,Math.min(t.tx,to.size[0]-1),Math.max(0,gameY(to,t.ty)));}}}
  for(const m of P.maps){const lost=[];m.storeys.forEach((st,s)=>{
    const [w,h]=m.size,cut=[];let all=0;for(let i=0;i<w*h;i++){const x=i%w,y=i/w|0;if(solid(m,s,x,y))continue;all++;if(!seen.has(m.id+'|'+s+'|'+i))cut.push(i);}
    if(cut.length&&all&&cut.length===all&&m.storeys.length>1){lost.push([st.id||'storey '+s,s,cut]);}else if(cut.length&&all){const i=cut[0];out.push({bad:false,text:cut.length===all?'Nobody can get to this map. Lead a doorway or an edge of another map here.':cut.length+' of '+all+' squares'+(m.storeys.length>1?' on "'+(st.id||'storey '+s)+'"':'')+' cannot be reached. They may need a door.',map:m.id,s,x:i%w,y:i/w|0,cells:cut,...doorFix(m,s,cut)});}
    for(const t of st.things){const what=NAMES[t.kind]||t.kind,drop=()=>{st.things.splice(st.things.indexOf(t),1);},A=/^[aeiou]/i.test(what)?'An':'A',it=A+' '+what.toLowerCase();
      if(solid(m,s,t.x,t.y)&&drawnAt(m,t.x,t.y,t)<0&&['monster','sign','doorway','key','lever','plate','spawner','teleport','ladder'].includes(t.kind))add(true,it+' is inside solid rock or on nothing.',m,s,t.x,t.y,'Remove it',drop);
      if(m.game==='rabblings'&&known.size&&['monster','prop','spawner'].includes(t.kind)&&!known.has(t.name))add(false,it+' ("'+t.name+'") has no picture in the engine.',m,s,t.x,t.y,'Remove it',drop);
      if(t.kind==='sign'&&!String(t.text||'').trim())add(false,'A sign has no words.',m,s,t.x,t.y,'Remove it',drop);
      if(t.kind==='doorway'){const to=byId.get(t.to);if(!to)add(true,'A doorway leads to a map that is not in the game.',m,s,t.x,t.y,'Remove it',drop);else if(!to.storeys[t.ts|0]||solid(to,t.ts|0,t.tx,gameY(to,t.ty)))add(true,'A doorway puts the party inside solid rock or off the map "'+to.name+'".',m,s,t.x,t.y);}
      if(t.kind==='teleport'&&(!m.storeys[t.ts|0]||solid(m,t.ts|0,t.tx,t.ty)))add(true,'A teleport sends the party into solid rock.',m,s,t.x,t.y);
      if(t.kind==='ladder'&&(!m.storeys[s+1]||solid(m,s+1,t.x,t.y)))add(true,'A ladder leads up to nothing.',m,s,t.x,t.y,'Make a floor above',()=>{ladder(P,m,s,t.x,t.y);});
      if(t.kind==='teleport'&&t.tx===t.x&&t.ty===t.y&&(t.ts|0)===s)add(false,'A teleport leads to its own square.',m,s,t.x,t.y,'Remove it',drop);
      if((t.kind==='lever'||t.kind==='plate')&&!works(m,s,t.target))add(false,it+' is not joined to anything. Select it and pick the gate, spawner or teleport it works.',m,s,t.x,t.y);}});
    if(m.drawn&&Dr()){let l=Dr().check(m,sm===m?drawnAt(m,P.start.x,P.start.y,P.start):-1);const cut=l.filter(q=>/cannot be reached/.test(q.text));
      // a map out of a game has many rooms nobody is meant to reach (ledges, windows, lifts at rest, ornaments): one line for them all
      if(cut.length>5)l=l.filter(q=>!cut.includes(q)).concat({...cut[0],text:cut.length+' drawn rooms cannot be reached from the start. In a map from a game that is usual: ledges, windows, lifts and ornaments are all rooms.'});
      for(const q of l){const c=q.room>=0&&m.drawn.rooms[q.room]?Dr().middle(m,q.room):Dr().middle(m,0);   /* a note about no one room is shown at the first */out.push({bad:q.bad,text:q.text,map:m.id,s:0,x:Math.max(0,Math.min(m.size[0]-1,Math.floor(c[0]))),y:Math.max(0,Math.min(m.size[1]-1,Math.floor(c[1]))),room:q.room});}}
    /* a map meant for Ascension is also checked by Ascension's own rules: a start in a room, a rift to end at, nothing the game does not know */
    if(m.game==='ascension'){const A=root.RabAscMap||(typeof require!=='undefined'?require('../ascension/frommap.js'):null);if(A&&A.check)for(const q of A.check(m,sm===m?P.start:null))out.push({bad:q.bad,text:q.text,map:m.id,s:0,x:q.x,y:q.y,asc:true});}
    if(lost.length){const [,s,c]=lost[0],w=m.size[0],n=lost.map(q=>'"'+q[0].replace(/^./,v=>v.toUpperCase())+'"');out.push({bad:false,text:'Nobody can get to '+(n.length>1?n.slice(0,-1).join(', ')+' or '+n[n.length-1]:n[0])+'. Build stairs or a ladder that can be reached from the start.',map:m.id,s,x:c[0]%w,y:c[0]/w|0,cells:c});}
    for(let d=0;d<4;d++){const to=m.links[SIDES[d]];if(!to)continue;if(!byId.has(to)){add(true,'The '+SIDES[d]+' edge leads to a map that is not in the game.',m,0,undefined,undefined,'Clear it',()=>{m.links[SIDES[d]]='';});continue;}
      let open=false;const n=d%2?m.size[1]:m.size[0];for(let k=0;k<n&&!open;k++){const x=d===1?m.size[0]-1:d===3?0:k,y=d===0?0:d===2?m.size[1]-1:k;open=!solid(m,0,x,y)&&canStep(m,0,x,y,d,{gates:true});}
      if(!open)add(false,'The '+SIDES[d]+' edge leads to "'+byId.get(to).name+'", but it is walled off all the way along.',m,0,d===1?m.size[0]-1:d===3?0:n>>1,d===0?0:d===2?m.size[1]-1:n>>1,'Open a way through',()=>openEdge(P,m,d));}}
  /* an Ascension map has no squares to stand on: the notes about squares say nothing true of it, and the game's own check covers the same ground */
  const asc=new Set(P.maps.filter(m=>m.game==='ascension').map(m=>m.id));
  return out.filter(q=>!asc.has(q.map)||q.asc||q.room!==undefined).sort((a,b)=>b.bad-a.bad);}
// a gap in the outer wall on both maps, as near the middle as there is floor on both sides
function openEdge(P,m,d){const to=P.maps.find(q=>q.id===m.links[SIDES[d]]),n=d%2?m.size[1]:m.size[0],back=(d+2)%4;const ks=[...Array(n).keys()].sort((a,b)=>Math.abs(a-(n>>1))-Math.abs(b-(n>>1)));
  for(const k of ks){const x=d===1?m.size[0]-1:d===3?0:k,y=d===0?0:d===2?m.size[1]-1:k;if(solid(m,0,x,y))continue;const [ax,ay]=arrive(m,to,d,x,y);if(solid(to,0,ax,ay))continue;setEdge(m,0,x,y,d,'.');if(to.links[SIDES[back]]===m.id)setEdge(to,0,ax,ay,back,'.');return true;}return false;}
// a wall with somewhere people can get to on one side and somewhere they cannot on the other: a door there is the repair
function doorFix(m,s,cut){const lost=new Set(cut),w=m.size[0],st=m.storeys[s];for(const i of cut){const x=i%w,y=i/w|0;for(let d=0;d<4;d++){const X=x+DIRS[d][0],Y=y+DIRS[d][1];if(!inside(m,X,Y)||solid(m,s,X,Y)||lost.has(at(m,X,Y))||getEdge(m,s,x,y,d)!=='#'||wallOf(m,s,x,y,d))continue;if(Math.abs(floorAt(m,s,x,y,...MID[d])-floorAt(m,s,X,Y,...MID[(d+2)%4]))>CLIMB)continue;if(st.stair&&(st.stair[i]||st.stair[at(m,X,Y)]))continue;return {fixText:'Add a door',fix:()=>setEdge(m,s,x,y,d,'D')};}}return {};}
// everything on this storey that can be got to from a square without crossing any wall, door or railing: the room it is in
function roomAt(m,s,x,y){const w=m.size[0],seen=new Set([at(m,x,y)]),q=[[x,y]],b=[x,y,x,y];if(!m.storeys[s].surface[at(m,x,y)])return null;while(q.length){const [a,c]=q.pop();b[0]=Math.min(b[0],a);b[1]=Math.min(b[1],c);b[2]=Math.max(b[2],a);b[3]=Math.max(b[3],c);for(let d=0;d<4;d++){const X=a+DIRS[d][0],Y=c+DIRS[d][1],i=Y*w+X;if(!inside(m,X,Y)||seen.has(i)||!m.storeys[s].surface[i]||getEdge(m,s,a,c,d)!=='.')continue;seen.add(i);q.push([X,Y]);}}return {x0:b[0],y0:b[1],x1:b[2],y1:b[3],n:seen.size};}
const NAMES={ladder:'Ladder',block:'Block',monster:'Monster',prop:'Object',sign:'Sign',doorway:'Doorway',key:'Key',lever:'Lever',plate:'Pressure plate',spawner:'Spawner',teleport:'Teleport',lamp:'Light',place:'Place',door:'Door marker',event:'Event'};
const works=(m,s,g)=>!!g&&inside(m,g.x,g.y)&&([0,1,2,3].some(d=>getEdge(m,s,g.x,g.y,d)==='G')||m.storeys[s].things.some(t=>t.x===g.x&&t.y===g.y&&(t.kind==='spawner'||t.kind==='teleport')));
const floorOf=m=>Math.max(1,m.surfaces.findIndex((s,i)=>i&&!s.blocks));
// where you come in when you walk off a map's edge onto the next
function arrive(m,to,d,x,y){const [w,h]=to.size,g=gameY(m,y);return d===1?[0,h-1-Math.min(g,h-1)]:d===3?[w-1,h-1-Math.min(g,h-1)]:d===0?[Math.min(x,w-1),h-1]:[Math.min(x,w-1),0];}

// ---------- undo ----------
// One step for each change; everything between begin() and end() (a drag) is one step together.
function history(get,most=100){let past=[],next=[],last=JSON.stringify(get()),drag=null;return {
  begin(){drag=last;},end(){const d=drag;drag=null;const now=JSON.stringify(get());if(d!==null&&now!==d){past.push(d);if(past.length>most)past.shift();next=[];}last=now;return now!==d;},
  commit(){if(drag!==null)return false;const now=JSON.stringify(get());if(now===last)return false;past.push(last);if(past.length>most)past.shift();next=[];last=now;return true;},
  undo(){if(!past.length)return null;next.push(last);last=past.pop();drag=null;return JSON.parse(last);},redo(){if(!next.length)return null;past.push(last);last=next.pop();drag=null;return JSON.parse(last);},
  reset(){past=[];next=[];drag=null;last=JSON.stringify(get());},get canUndo(){return past.length>0;},get canRedo(){return next.length>0;}};}

// ---------- YAML files of a game ----------
/* the map in YAML: a picture of the walls in text. Corners '+', walls '-' and '|', doors '=' and ':', floors as their letter */
function gridText(m){const rows=[];for(let y=m.h;y>=0;y--){let line='+';for(let x=0;x<m.w;x++)line+=['  ','--','==','XX'][m.hw[y*m.w+x]]+'+';rows.push(line);
  if(y>0){const yy=y-1;let l2='';for(let x=0;x<=m.w;x++){l2+=[' ','|',':','X'][m.vw[yy*(m.w+1)+x]];if(x<m.w)l2+=m.floor[yy*m.w+x]+' ';}rows.push(l2);}}return rows;}
function readGrid(m,rows){const w=m.w,h=m.h;m.hw=Array(w*(h+1)).fill(0);m.vw=Array((w+1)*h).fill(0);m.floor=Array(w*h).fill('.');
 for(let r=0;r<rows.length;r++){const line=rows[r];if(r%2===0){const y=h-r/2;for(let x=0;x<w;x++){const c=line[1+x*3];m.hw[y*w+x]=c==='-'?1:c==='='?2:c==='X'?3:0;}}
  else{const yy=h-1-(r-1)/2;for(let x=0;x<=w;x++){const c=line[x*3];m.vw[yy*(w+1)+x]=c==='|'?1:c===':'?2:c==='X'?3:0;if(x<w){const f=line[x*3+1];m.floor[yy*w+x]=FLOORS[f]?f:'.';}}}}}
/* YAML: mod/yaml.js (shared with the rest of the engine) */
const {parse:parseYaml}=RabYaml;const yaml=(v,ind)=>RabYaml.write(v,ind),yamlObj=(o,ind,inList)=>RabYaml.writeObj(o,ind,inList);
function filesOf(P){const files={};const slug=m=>m.id;
 files['game.yaml']='# '+String(P.name).replace(/\s+/g,' ')+': a Rabblings Engine game (made with the map editor)'+yamlObj({format:'rabblings-mod',version:1,name:P.name,author:P.author||'',start:P.start,maps:P.maps.map(slug)},'',false)+'\n';
 for(const m of P.maps){const events=m.things.filter(t=>t.type==='sign'||t.type==='door'||t.type==='lever'||t.type==='plate').map(t=>t.type==='sign'?{at:[t.x,t.y],steps:[{say:t.text}]}
   :t.type==='lever'?{at:[t.x,t.y],kind:'lever',steps:[{ask:t.words||'Pull the lever?'},{if:'no',then:'stop'},{work:[t.target.x,t.target.y]}]}
   :t.type==='plate'?{at:[t.x,t.y],kind:'plate',once:true,steps:[{say:t.words||'Click! Something shifts.'},{work:[t.target.x,t.target.y]}]}
   :{at:[t.x,t.y],steps:[{ask:t.ask||'Go through?'},{if:'no',then:'stop'},{move:Object.assign({map:t.to,x:t.tx,y:t.ty},t.ts?{storey:t.ts}:{})}]});
  files['maps/'+slug(m)+'.yaml']='# '+String(m.name).replace(/\s+/g,' ')+yamlObj({id:m.id,name:m.name,style:m.style,wall_art:m.wall,size:[m.w,m.h],links:m.links,
   monsters:m.things.filter(t=>t.type==='monster').map(t=>({type:t.who,x:t.x,y:t.y})),objects:m.things.filter(t=>t.type==='object').map(t=>({art:t.art,x:t.x,y:t.y})),
   keys:m.things.filter(t=>t.type==='key').map(t=>({name:t.name||'Key',x:t.x,y:t.y})),spawners:m.things.filter(t=>t.type==='spawner').map(t=>({type:t.who||'gnawling',count:t.count||1,x:t.x,y:t.y})),
   teleports:m.things.filter(t=>t.type==='teleport').map(t=>Object.assign({x:t.x,y:t.y,to:[t.tx,t.ty]},t.ts?{storey:t.ts}:{})),grid:gridText(m),...(m.detail?{detail:m.detail}:{})},'',false)+'\n';
  files['events/'+slug(m)+'.yaml']='# story steps for '+String(m.name).replace(/\s+/g,' ')+yaml(events,'')+'\n';}
 return files;}
function gameOf(files){const game=parseYaml(files['game.yaml']||'');if(!game||game.format!=='rabblings-mod')throw new Error('game.yaml is missing or is not a Rabblings game.');
 const p={format:'rabblings-mod',version:1,id:'game'+Date.now().toString(36),name:game.name||'Imported game',author:game.author||'',start:game.start,maps:[]};
 for(const id of game.maps||[]){const src=files['maps/'+id+'.yaml'];if(!src)throw new Error('maps/'+id+'.yaml is missing.');const d=parseYaml(src);
  const sz=d.size||[16,16],okSize=v=>Number.isInteger(v)&&v>=1&&v<=BIG;if(!okSize(sz[0])||!okSize(sz[1]))throw new Error('maps/'+id+'.yaml: size must be two whole numbers from 1 to '+BIG+'.');
  const m={id:id,name:d.name||id,style:d.style||'dungeon',wall:d.wall_art??1,w:sz[0],h:sz[1],links:Object.assign({north:'',east:'',south:'',west:''},d.links||{}),things:[],detail:d.detail};
  const items=v=>(Array.isArray(v)?v:[]).filter(x=>x&&typeof x==='object');
  readGrid(m,d.grid||[]);for(const x of items(d.monsters))m.things.push({type:'monster',x:x.x,y:x.y,who:x.type});for(const x of items(d.objects))m.things.push({type:'object',x:x.x,y:x.y,art:x.art});
  for(const x of items(d.keys))m.things.push({type:'key',x:x.x,y:x.y,name:String(x.name||'Key')});for(const x of items(d.spawners))m.things.push({type:'spawner',x:x.x,y:x.y,who:x.type,count:Math.max(1,Math.min(6,Math.floor(+x.count)||1))});
  for(const x of items(d.teleports)){const to=x.to||[x.x,x.y];m.things.push({type:'teleport',x:x.x,y:x.y,tx:to[0],ty:to[1],ts:x.storey|0});}
  const ev=files['events/'+id+'.yaml']?parseYaml(files['events/'+id+'.yaml'])||[]:[];
  for(const e of items(ev)){const [x,y]=Array.isArray(e.at)?e.at:[0,0],steps=items(e.steps);const say=steps.find(s=>s.say!==undefined),mv=steps.find(s=>s.move),ask=steps.find(s=>s.ask!==undefined);
   const wk=steps.find(s=>s.work);
   if(wk&&(e.kind==='lever'||e.kind==='plate'))m.things.push({type:e.kind,x,y,target:{x:wk.work[0],y:wk.work[1]},words:e.kind==='lever'?(ask?ask.ask:undefined):(say?say.say:undefined)});
   else if(mv)m.things.push({type:'door',x,y,ask:ask?ask.ask:'Go through?',to:mv.move.map,tx:mv.move.x,ty:mv.move.y,ts:mv.move.storey|0});else if(say)m.things.push({type:'sign',x,y,text:say.say});}
  const inX=v=>Math.max(0,Math.min(m.w-1,Math.floor(+v)||0)),inY=v=>Math.max(0,Math.min(m.h-1,Math.floor(+v)||0));   /* keep everything inside the map */
  m.things=m.things.filter(t=>t.x!==undefined&&t.y!==undefined);for(const t of m.things){t.x=inX(t.x);t.y=inY(t.y);if(t.type==='door'){t.tx=Math.max(0,Math.floor(+t.tx)||0);t.ty=Math.max(0,Math.floor(+t.ty)||0);}if(t.type==='teleport'){t.tx=inX(t.tx);t.ty=inY(t.ty);}if(t.target)t.target={x:inX(t.target.x),y:inY(t.target.y)};}
  p.maps.push(m);}
 if(!p.maps.length)throw new Error('The game has no maps.');if(!p.start||!p.maps.some(m=>m.id===p.start.map))p.start={map:p.maps[0].id,x:1,y:1,facing:'north'};
 {const ids=new Set(p.maps.map(m=>m.id));for(const m of p.maps){for(const k in m.links)if(m.links[k]&&!ids.has(m.links[k]))m.links[k]='';for(const t of m.things)if(t.type==='door'&&!ids.has(t.to))t.to=m.id;}}   /* drop links to maps that are not in the game */
 {const sm=p.maps.find(m=>m.id===p.start.map);p.start={map:sm.id,x:Math.max(0,Math.min(sm.w-1,Math.floor(+p.start.x)||0)),y:Math.max(0,Math.min(sm.h-1,Math.floor(+p.start.y)||0)),facing:['north','east','south','west'].includes(p.start.facing)?p.start.facing:'north',storey:p.start.storey|0};}
 return p;}
/* the checker: reads every file and lists every problem it finds, with the file and line, instead of stopping at the first.
   Errors stop the game loading; warnings are things the editor will change or ignore. */
function checkGame(files,art){const CREATURES=()=>creatures(art),FOES=()=>foesIn(art);const out=[],err=(f,l,m)=>out.push({bad:true,f,l,m}),warn=(f,l,m)=>out.push({bad:false,f,l,m});
 const ln=o=>o&&o.__line||0,isInt=v=>Number.isInteger(v),parse=f=>{try{return parseYaml(files[f]);}catch(e){const m=String(e.message).match(/^line (\d+): (.*)$/);err(f,m?+m[1]:0,m?m[2]:e.message);return undefined;}};
 const lineOfText=(f,re)=>{const t=(files[f]||'').split('\n');for(let k=0;k<t.length;k++)if(re.test(t[k]))return k+1;return 0;};
 if(!files['game.yaml']){err('game.yaml',0,'There is no game.yaml at the top of the zip.');return out;}
 const g=parse('game.yaml');if(g===undefined)return out;if(!g||typeof g!=='object'||Array.isArray(g)){err('game.yaml',1,'game.yaml should be a list of name: value lines.');return out;}
 if(g.format!=='rabblings-mod')err('game.yaml',lineOfText('game.yaml',/^format:/),'format: must be "rabblings-mod".');
 if(!g.name)warn('game.yaml',0,'The game has no name: it will be called "Imported game".');
 const ids=Array.isArray(g.maps)?g.maps.map(String):[];if(!ids.length)err('game.yaml',lineOfText('game.yaml',/^maps:/),'maps: should list at least one map id.');
 const sizes={};const known=new Set(CREATURES()),foes=new Set(FOES());
 for(const f of Object.keys(files))if(/^maps\/.+\.ya?ml$/.test(f)&&!ids.includes(f.replace(/^maps\/|\.ya?ml$/g,'')))warn(f,0,'This map is not listed under maps: in game.yaml, so it is not loaded.');
 for(const id of ids){const mf='maps/'+id+'.yaml',ef='events/'+id+'.yaml';if(!files[mf]){err('game.yaml',lineOfText('game.yaml',new RegExp('- *"?'+id.replace(/[^\w]/g,'.')+'"?\\s*$')),'The map "'+id+'" is listed, but '+mf+' is missing.');continue;}
  const d=parse(mf);if(d===undefined)continue;if(!d||typeof d!=='object'){err(mf,1,'The map file is empty or not name: value lines.');continue;}
  if(d.id!==undefined&&String(d.id)!==id)warn(mf,lineOfText(mf,/^id:/),'id: is "'+d.id+'" but the file is '+mf+'. The file name wins.');
  const sz=d.size||[16,16];if(!Array.isArray(sz)||!isInt(sz[0])||!isInt(sz[1])||sz[0]<1||sz[0]>BIG||sz[1]<1||sz[1]>BIG){err(mf,ln(d.size)||lineOfText(mf,/^size:/),'size: must be two whole numbers from 1 to '+BIG+'.');continue;}
  const [w,h]=sz;sizes[id]=[w,h];
  const grid=d.grid||[];const gl=lineOfText(mf,/^grid:/);const gLines=[];if(gl){const t=files[mf].replace(/\r/g,'').split('\n');for(let k=gl;k<t.length&&gLines.length<400;k++){if(/^\s*#/.test(t[k])||!t[k].trim())continue;if(!/^\s*-/.test(t[k]))break;gLines.push(k+1);}}
  if(!Array.isArray(grid)||!grid.length)warn(mf,gl,'There is no grid: the map will be an empty floor with no walls.');
  else{if(grid.length!==2*h+1)err(mf,gl,'The grid has '+grid.length+' rows; a map '+h+' squares tall needs '+(2*h+1)+' (walls, then squares, then walls...).');
   grid.forEach((row,r)=>{const line=gLines[r]||gl;row=String(row);if(row.length!==3*w+1)err(mf,line,'Grid row '+(r+1)+' is '+row.length+' characters long; it should be '+(3*w+1)+' for a map '+w+' squares wide.');
    else if(r%2===0){for(let x=0;x<w;x++){const c=row.slice(1+x*3,3+x*3);if(!['  ','--','==','XX'].includes(c)){err(mf,line,'Grid row '+(r+1)+', square '+(x+1)+': "'+c+'" is not a wall (use two spaces, --, == or XX).');break;}}}
    else{for(let x=0;x<=w;x++){const c=row[x*3];if(!' |:X'.includes(c)){err(mf,line,'Grid row '+(r+1)+': "'+c+'" is not a wall (use a space, |, : or X).');break;}if(x<w&&!FLOORS[row[x*3+1]]){err(mf,line,'Grid row '+(r+1)+', square '+(x+1)+': "'+row[x*3+1]+'" is not a floor (use . ~ L " or #).');break;}}}});}
  for(const [k,v] of Object.entries(d.links||{})){if(!['north','east','south','west'].includes(k))warn(mf,ln(d.links),'links: "'+k+'" is not north, east, south or west.');else if(v&&!ids.includes(String(v)))warn(mf,ln(d.links),'links: '+k+' leads to "'+v+'", which is not a map in this game. It will be cleared.');}
  const listOf=(v,what,file)=>{const a=Array.isArray(v)?v:[];a.forEach((o,k)=>{if(!o||typeof o!=='object')err(file,ln(v)||0,'Entry '+(k+1)+' under '+what+' is empty or not written as name: value lines.');});return a.filter(o=>o&&typeof o==='object');};
  const inMap=(o,what,file)=>{if(!isInt(o.x)||!isInt(o.y)||o.x<0||o.y<0||o.x>=w||o.y>=h)warn(file,ln(o),what+' at '+o.x+', '+o.y+' is outside the map ('+w+' by '+h+'); it will be moved to the nearest edge square.');};
  for(const o of listOf(d.monsters,'monsters:',mf)){inMap(o,'A monster',mf);if(!foes.has(o.type)&&known.size)warn(mf,ln(o),'Monster "'+o.type+'" is not a creature the engine knows; it will not be drawn.');}
  for(const o of listOf(d.objects,'objects:',mf)){inMap(o,'An object',mf);if(!known.has(o.art)&&known.size)warn(mf,ln(o),'Object art "'+o.art+'" is not a picture the engine knows; it will not be drawn.');}
  for(const o of listOf(d.keys,'keys:',mf))inMap(o,'A key',mf);
  for(const o of listOf(d.spawners,'spawners:',mf)){inMap(o,'A spawner',mf);if(!foes.has(o.type)&&known.size)warn(mf,ln(o),'Spawner creature "'+o.type+'" is not a creature the engine knows.');if(o.count!==undefined&&(!isInt(o.count)||o.count<1||o.count>6))warn(mf,ln(o),'count: should be 1 to 6; it will be kept in that range.');}
  for(const o of listOf(d.teleports,'teleports:',mf)){inMap(o,'A teleport',mf);const t=o.to;if(!Array.isArray(t)||!isInt(t[0])||!isInt(t[1])||t[0]<0||t[1]<0||t[0]>=w||t[1]>=h)warn(mf,ln(o),'A teleport\'s to: should be [x, y] inside the map.');}
  if(files[ef]){const ev=parse(ef);if(ev===undefined)continue;if(ev!==null&&!Array.isArray(ev)){err(ef,1,'The events file should be a list (each entry starts with "- at:").');continue;}
   for(const e of listOf(ev,'the events',ef)){const l=ln(e),at=e.at;if(!Array.isArray(at)||!isInt(at[0])||!isInt(at[1])||at[0]<0||at[1]<0||at[0]>=w||at[1]>=h){warn(ef,l,'at: should be [x, y] inside the map.');continue;}
    const steps=listOf(e.steps,'steps:',ef);if(!steps.length)warn(ef,l,'This entry has no steps, so it does nothing.');
    for(const st of steps){const k=st&&Object.keys(st)[0];if(!['say','ask','if','move','work'].includes(k))warn(ef,ln(st)||l,'The step "'+k+'" is not one the editor knows yet; it is ignored.');
     if(k==='move'){const m=st.move||{};if(!ids.includes(String(m.map)))err(ef,ln(st)||l,'move: leads to the map "'+m.map+'", which is not in this game.');else{const s2=sizes[m.map];if(s2&&(!isInt(m.x)||!isInt(m.y)||m.x<0||m.y<0||m.x>=s2[0]||m.y>=s2[1]))warn(ef,ln(st)||l,'move: square '+m.x+', '+m.y+' is outside the map "'+m.map+'".');}}
     if(k==='work'&&(!Array.isArray(st.work)||!isInt(st.work[0])||!isInt(st.work[1])||st.work[0]<0||st.work[1]<0||st.work[0]>=w||st.work[1]>=h))warn(ef,ln(st)||l,'work: should be [x, y] inside the map.');}
    if(e.kind!==undefined&&e.kind!=='lever'&&e.kind!=='plate')warn(ef,l,'kind: should be "lever" or "plate".');
    if((e.kind==='lever'||e.kind==='plate')&&!steps.some(s=>s&&s.work))warn(ef,l,'A '+e.kind+' needs a work: [x, y] step, or it does nothing.');
    const has=k=>steps.some(s=>s[k]!==undefined);
    if(has('move')&&has('say'))warn(ef,l,'A doorway shows only its ask: question; the say: words here are not shown.');
    if(!has('move')&&!e.kind&&steps.filter(s=>s.say!==undefined).length>1)warn(ef,l,'A sign shows only its first say: words.');}}}
 const st=g.start;if(!st||!ids.includes(String(st.map)))warn('game.yaml',lineOfText('game.yaml',/^start:/),'start: should name one of the maps; the party will start on the first map.');
 else{const s2=sizes[st.map];if(s2&&(!isInt(st.x)||!isInt(st.y)||st.x<0||st.y<0||st.x>=s2[0]||st.y>=s2[1]))warn('game.yaml',ln(st),'start: square '+st.x+', '+st.y+' is outside the map.');if(st.facing!==undefined&&!['north','east','south','west'].includes(st.facing))warn('game.yaml',lineOfText('game.yaml',/^\s+facing:/)||ln(st),'facing: should be north, east, south or west.');}
 return out;}
/* zip: stored files, written by hand (no compression needed for text this small); reading also takes deflated zips */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=b=>{let c=0xFFFFFFFF;for(const v of b)c=CRC[(c^v)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function makeZip(files){const enc=new TextEncoder(),parts=[],cent=[];let off=0;
 for(const [name,text] of Object.entries(files)){const data=enc.encode(text),nm=enc.encode(name),crc=crc32(data);
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nm.length,true);
  parts.push(new Uint8Array(h.buffer),nm,data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  cent.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+data.length;}
 const csize=cent.reduce((a,b)=>a+b.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,cent.length/2,true);e.setUint16(10,cent.length/2,true);e.setUint32(12,csize,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cent,new Uint8Array(e.buffer)],{type:'application/zip'});}
async function readZip(buf){const u=new Uint8Array(buf),dv=new DataView(buf),out={};let e=-1;for(let i=u.length-22;i>=Math.max(0,u.length-70000);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
 if(e<0)throw new Error('That file is not a zip.');let p=dv.getUint32(e+16,true);const n=dv.getUint16(e+10,true),dec=new TextDecoder();
 if(n>500)throw new Error('That zip holds too many files.');let all=0;
 for(let k=0;k<n;k++){const method=dv.getUint16(p+10,true),usz=dv.getUint32(p+24,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
  const name=dec.decode(u.slice(p+46,p+46+nl)).replace(/\\/g,'/').replace(/^.*?\/(?=game\.yaml$|maps\/|events\/)/,'');if(usz>5e6)throw new Error(name+' is too big.');p+=46+nl+xl+cl;
  const ds=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true),raw=u.slice(ds,ds+csz);let data;
  if(method===0)data=raw;else if(method===8&&typeof DecompressionStream!=='undefined'){/* counted as it unpacks: what a zip says of its own size is not to be trusted */const rd=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),parts=[];let got=0;for(;;){const r=await rd.read();if(r.done)break;got+=r.value.length;if(got>5e6||(all+=r.value.length)>4e7){try{await rd.cancel();}catch(e){}throw new Error(name+' is too big once unpacked.');}parts.push(r.value);}data=new Uint8Array(got);let o=0;for(const q of parts){data.set(q,o);o+=q.length;}}else continue;
  if(/\.ya?ml$/i.test(name))out[name]=dec.decode(data);}
 return out;}

const exportFiles=P=>filesOf(toOld(P)),importFiles=f=>fromOld(gameOf(f));
const api={drawnAt,FLOORS,STEP,GRID,CEIL,DIRS,SIDES,NAMES,creatures,foes:foesIn,clone,gameY,newMap,newGame,storeyOf,at,inside,setEdge,getEdge,room,clearSquare,resize,deleteMap,raise,tilt,solid,floorAt,canStep,step,wallSpan,wallOf,walkOf,ceilAt,surfacesOf,addStorey,deleteStorey,opening,pave,roomAt,hole,stairs,ladder,copyArea,turnPiece,pastePiece,clearArea,MID,SIDE,CLIMB,HEAD,RAIL,BIG,TALL,FULL,HUE,ROOM,arrive,fromOld,toOld,readMap,mapFile,gameOfMap,checkMaps,works,floorOf,history,exportFiles,importFiles,checkGame,makeZip,readZip};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMap=api;
})(typeof window!=='undefined'?window:globalThis);
