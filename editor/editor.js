/* The Rabblings map editor: the screen. The document and its rules are in model.js, the 3D view in orbit.js, the test play in play.js. */
(function(){
'use strict';
const E=RabMap,Pieces=RabPieces,$=id=>document.getElementById(id),ART='../art/ascension/demo/',KEY='rabblings-editor',OLD='rabblings-builder';
const el=(tag,props,...kids)=>{const n=document.createElement(tag);for(const k in props||{}){if(k==='on')Object.assign(n,Object.fromEntries(Object.entries(props.on).map(([e,f])=>['on'+e,f])));else if(k==='css')n.style.cssText=props.css;else if(k in n)n[k]=props[k];else n.setAttribute(k,props[k]);}n.append(...kids.flat().filter(c=>c!=null&&c!==false));return n;};
const btn=(text,f,cls,title)=>el('button',{textContent:text,className:cls||'',title:title||'',onclick:f});
let art={};fetch(ART+'manifest.json').then(r=>r.json()).then(j=>{art=j;refresh();}).catch(()=>{});
const store={get(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}},del(k){try{localStorage.removeItem(k);}catch(e){}},keys(){try{return Object.keys(localStorage);}catch(e){return [];}}};

// ---------- tools ----------
const svg=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
/* A map meant for Ascension is all drawn rooms: the tools that work on the square grid are put away while one is open. */
const GRIDONLY=new Set(['area','piece','room','wall','door','stairs','floor','erase','gate','raise','lower','slope','hole','ladder','half','secret','diag']),ASC=()=>!!M&&M.game==='ascension';
const ASCTHINGS=[['Monsters',['gnawling','hollowed','kilnborn','cinderling','weaveleech','bloatmaw','tallyman','warden','kilnking']],['To take',['crystal','mana','health','shrine','ward-stone red','ward-stone yellow','ward-stone blue']],['To use',['lever']],['Others',['brazier','rift']]];
const ASCHELP={gnawling:'Small, fast, bites.',hollowed:'Shoots from a distance.',kilnborn:'Slow and strong.',cinderling:'Floats and throws fire.',weaveleech:'Floats, fast, bites.',bloatmaw:'Walks up and bursts. Sets off others near it.',tallyman:'Stands still, shoots, blinks about.',warden:'Big and tough.',kilnking:'The boss.',
  crystal:'Up to five. The rift opens when all are taken.',mana:'Mana for spells.',health:'Heals.',shrine:'Fills mana to the top.','ward-stone red':'Opens doors that need it.','ward-stone yellow':'Opens doors that need it.','ward-stone blue':'Opens doors that need it.',lever:'Pulled with E. Give it a trigger name, then say what it does in Draw.',brazier:'Lights the walls round it.',rift:'Where the map ends. Every map needs one.'};
const ASCHINT={thing:'Pick one in the panel, then click inside a room.',start:'Click inside a room where the player begins. Click the same spot again to turn them.',look:'Click a thing to change it, or drag it to move it. Rooms are changed with Draw.'};
const TOOLS=[   // name, words, key, picture, help, advanced, group
 ['look','Select','V','<path d="M6 3l12 9-6 1 3 7-3 1-3-7-4 4z"/>','Click something to see and change it. Drag a thing to move it. Delete removes it.',0,'Choose'],
 ['area','Area','A','<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/>','Click inside a room to pick all of it, or drag round some squares. Then copy, turn, raise or fill it, or drag it somewhere else.',0,'Choose'],
 ['pan','Move','H','<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>','Drag to move the view. The wheel, or two fingers, zooms.',0,'Choose'],
 ['piece','Pieces','Q','<path d="M4 10h6V4h10v10h-6v6H4z"/>','Pick a ready-made piece in the panel, then click where it goes. R turns it, M mirrors it.',0,'Build'],
 ['room','Room','R','<rect x="4" y="5" width="16" height="14"/>','Drag from corner to corner to make a room with walls round it.',0,'Build'],
 ['draw','Draw','N','<path d="M5 18L4 7l9-3 7 6-3 9z"/><circle cx="5" cy="18" r="1.6" fill="currentColor"/><circle cx="4" cy="7" r="1.6" fill="currentColor"/><circle cx="13" cy="4" r="1.6" fill="currentColor"/><circle cx="20" cy="10" r="1.6" fill="currentColor"/><circle cx="17" cy="19" r="1.6" fill="currentColor"/>','Rooms of any shape. Click corner after corner and click the first one again to close the room. The panel has ready shapes, and ways to change and split rooms.',0,'Build'],
 ['wall','Wall','W','<path d="M3 7h18M3 12h18M3 17h18M9 7v5M15 12v5"/>','Click the side of a square for one wall, or drag for a straight run. The same again takes it away.',0,'Build'],
 ['door','Door','D','<path d="M6 21V4h12v17M3 21h18M14 12v1"/>','Click the side of a square to put a door there, or to take it away.',0,'Build'],
 ['stairs','Stairs','E','<path d="M4 20v-4h4v-4h4V8h4V4h4"/>','Drag from the bottom step the way the stairs should climb. If there is no storey above, one is added. The opening and the railings are made for you.',0,'Build'],
 ['floor','Floor','F','<path d="M4 4h7v7H4zM13 13h7v7h-7z" fill="currentColor"/><path d="M13 4h7v7h-7zM4 13h7v7H4z"/>','Paint squares. Hold Shift and drag to fill a rectangle.',0,'Build'],
 ['erase','Erase','X','<path d="M4 16l9-10 7 6-8 8H7zM12 20h8"/>','Click a thing, a wall or a square to remove it. Drag to remove more of the same.',0,'Build'],
 ['thing','Things','T','<circle cx="12" cy="7" r="4"/><path d="M5 21c0-5 3-7 7-7s7 2 7 7"/>','Monsters, signs, keys, levers and more. Pick one in the panel, then click a square.',0,'Fill'],
 ['gate','Gate','G','<path d="M5 21V4h14v17M9.500 4v17M14.500 4v17M5 12h14"/>','A locked gate. A key, a lever or a pressure plate opens it.',0,'Fill'],
 ['start','Start','S','<path d="M6 21V4l12 5-12 5"/>','Click where the party begins. Click again to turn them.',0,'Fill'],
 ['raise','Raise','U','<path d="M4 19h16M12 15V4M7 9l5-5 5 5"/>','Click or paint to lift squares one step. In 3D, press on the floor and pull it up or down.',1,'Shape'],
 ['lower','Lower','J','<path d="M4 5h16M12 9v11M7 15l5 5 5-5"/>','Click or paint to lower squares one step. In 3D, press on the floor and pull it up or down.',1,'Shape'],
 ['slope','Slope','L','<path d="M3 19h18V6z"/>','Click near a side to lift that side into a ramp, or near a corner to lift the corner. Shift lowers.',1,'Shape'],
 ['hole','Opening','O','<path d="M3 8h18v10H3z"/><path d="M8 11h8v4H8z" fill="currentColor"/>','Drag to open the floor of this storey, so people can see and fall to the one below. Railings are added.',1,'Shape'],
 ['ladder','Ladder','Y','<path d="M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8"/>','Click a square for a ladder up to the storey above.',1,'Shape'],
 ['half','Half wall','B','<path d="M3 12h18v7H3zM9 12v7M15 12v7"/>','A low wall or railing: you see over it but cannot cross it. Drag for a run.',1,'Shape'],
 ['secret','Secret','K','<path d="M6 21V4h12v17M10 9a2 2 0 1 1 2 3v1M12 16v.500"/>','A secret door: it looks like a wall and can be walked through.',1,'Shape'],
 ['diag','Diagonal','I','<path d="M4 20L20 4M4 4h16v16H4z"/>','A wall from corner to corner. Click again for the other way, and again to take it away.',1,'Shape']];
const EDGE_OF={wall:'#',door:'D',gate:'G',half:'h',secret:'S'},KINDS=['monster','prop','sign','doorway','key','lever','plate','spawner','teleport','lamp'],WALLS=['Cracked stone','Brick','Kiln oven','Earth','Carved'];
const LOOK={monster:['#ff8a5a',.2],prop:['#7cdc8c',.15],sign:['#e2c08a',.15],doorway:['#6ab7ff',.2],key:['#ffd860',.14],lever:['#e09050',.15],plate:['#c8c0b0',.15],spawner:['#ff5f7a',.2],teleport:['#b08aff',.2],place:['#ffd860',.2],door:['#d0943f',.15],event:['#c77dff',.15],lamp:['#ffb347',.18],ladder:['#d8a860',.2],block:['#8f8aa0',.2]},lookOf=t=>LOOK[t.kind]||['#ccc',.15];
const LETTER={monster:'M',prop:'O',sign:'S',doorway:'D',key:'K',lever:'L',plate:'P',spawner:'+',teleport:'T',lamp:'*',place:'P',door:'d',event:'e',ladder:'H'};
const hsl=(h,s,l)=>'hsl('+h+','+s+'%,'+l+'%)';
function colour(m,sid){const s=m.surfaces[sid];if(!sid||!s)return null;if(E.HUE.test(s.color||''))return s.color;const n=(s.name||'').toUpperCase();
  if(/^SNOW/.test(n))return '#cfd8e0';if(/ROAD|CROAD/.test(n))return '#9a8468';if(/DESERT/.test(n))return '#c9ab6a';if(/SWAMP/.test(n))return '#5a6a3c';if(/MOUNT|MNT/.test(n))return '#6d6258';if(/TREE/.test(n))return '#3d6b3a';if(/SOLID ROCK/.test(n))return '#2a2438';if(/WAT|BRUN|BUOY|RIVER|SEA|WELL|SEWER/.test(n))return '#3f6fa0';if(/TREE|BUSH|GARD|HERB|GRASS/.test(n))return '#5f9158';if(/LAVA|SCORCH|KILN/.test(n))return '#b4502a';
  if(s.blocks||/WALL|HOUS|BLOCK|PALIS|TOWER|GATE|DOOR|HAUS/.test(n))return hsl((sid*47)%360,14,48);return hsl(34+(sid*53)%46,30,58);}

// ---------- the document ----------
let P=null,M=null,s=0,tool='room',tab='tool',mode='plan',area=null,piece=Pieces.get('room'),pieceId='room',adv=!!store.get(KEY+':advanced'),sel=null,pick=null,issues=[],bad=new Set(),surf=1,kind='monster',who='',changed=false;
let awho='gnawling';   /* the Ascension thing the Things tool places next */
let levels=[0],lo=0,hi=0,view={x:0,y:0,z:26},find='';
let hist=null;
const st=()=>M.storeys[s],absH=(q,i)=>(M.storeys[q].base||0)+(M.storeys[q].floor[i]||0),shown=(q,i)=>{const v=absH(q,i);return v>=levels[lo]-1e-6&&v<=levels[hi]+1e-6;};
const flat=()=>mode!=='3d',three=()=>mode!=='plan';
// rooms of any shape (drawn.js), and the tool that makes them (drawtool.js)
/* this map, as it stands, played in Rabblings Ascension in a new tab: nothing is saved or sent anywhere but that tab */
function playAscension(){if(!Dr.has(M))return toast('Ascension plays drawn rooms. Draw some first.');const level=E.mapFile(P,M);if(P.start.map!==M.id||Dr.locate(M,P.start.x+.5,P.start.y+.5)<0)return toast('Pick Start and click inside a room first.');
  const w=window.open('../ascension/demo/index.html?embed=1');if(!w)return toast('The browser stopped the new tab. Allow pop-ups for this page and try again.');
  const on=e=>{if(w.closed)return removeEventListener('message',on);if(e.source!==w||e.origin!==location.origin||!e.data||e.data.type!=='ready')return;w.postMessage({type:'level',level},location.origin);};addEventListener('message',on);}   /* it asks again each time "Try again" reloads it */
const Dr=window.RabDrawn,DT=window.RabDrawTool.create({asc:()=>ASC(),play:()=>playAscension(),map:()=>M,surf:()=>surf,setSurf:k=>{surf=k;},colour:(m,k)=>colour(m,k),zoom:()=>view.z,toast:t=>toast(t),el,field:(n,q)=>field(n,q),number:(...a)=>number(...a),words:(...a)=>words(...a),choice:(...a)=>choice(...a),pretty:k=>pretty(k),
  changed:()=>done(),dragBegin:()=>hist.begin(),dragEnd:c=>{if(hist.end()){if(c)swap(hist.undo());else saveSoon();}refresh();},redraw:()=>look(),repanel:()=>refresh()});
function openGame(p,keep){area=null;P=p;hist=E.history(()=>P);M=P.maps.find(m=>m.id===P.start.map)||P.maps[0];s=Math.min(P.start.storey||0,M.storeys.length-1);sel=pick=null;changed=!!keep;surf=E.floorOf(M);slices(true);if(keep)saveSoon();$('filebox').style.display='none';fit();refresh();}
let saveT=0;function saveNow(){clearTimeout(saveT);if(!P||!changed)return;const ok=store.set(KEY+':'+P.id,{saved:Date.now(),game:P})&&store.set(KEY+':last',P.id);$('saved').textContent=ok?'Saved in this browser':'Not saved: this browser is full';
  if(!ok&&!saveNow.told){saveNow.told=true;toast('This browser could not save your work. Use Files, Save a copy.');}}
function saveSoon(){changed=true;clearTimeout(saveT);saveT=setTimeout(saveNow,400);}
addEventListener('pagehide',saveNow);
function done(){if(hist.commit())saveSoon();refresh();}            // after any single change
function swap(p){if(!p)return;DT.reset();P=p;M=P.maps.find(m=>m.id===M.id)||P.maps[0];s=Math.min(s,M.storeys.length-1);sel=area=null;endPick();saveSoon();refresh();}
const undo=()=>swap(hist.undo()),redo=()=>swap(hist.redo());
function goto(map,q){if(map!==M){M=map;s=0;area=null;sel=pick?sel:null;surf=Math.min(surf,M.surfaces.length-1);slices(true);fit();}if(q!=null)s=Math.min(q,M.storeys.length-1);refresh();}
let toastT=0;function toast(t){$('toast').textContent=t;$('toast').style.display='block';clearTimeout(toastT);toastT=setTimeout(()=>{$('toast').style.display='none';},4500);}

// ---------- the plan ----------
const cv=$('plan'),g=cv.getContext('2d');let W=0,H=0;
function fit(){const r=cv.getBoundingClientRect(),[w,h]=M.size;if(!r.width){if(three())orbit().frame();return;}const left=r.width>560?118:r.width>300?100:30;view.z=Math.max(4,Math.min(64,Math.min((r.width-left-24)/w,(r.height-96)/h)));view.x=left+(r.width-left-12-w*view.z)/2;view.y=26+Math.max(0,(r.height-96-h*view.z)/2);if(three())orbit().frame();draw();}
function zoomAt(f,px=W/2,py=H/2){if(!flat())return orbit().zoom(1/f);const z=Math.max(3,Math.min(120,view.z*f));view.x=px-(px-view.x)*z/view.z;view.y=py-(py-view.y)*z/view.z;view.z=z;draw();}
let raf=0;const draw=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint();});};
function paint(){if(!flat()||!M)return;const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);const z=view.z,[w,h]=M.size,X=x=>view.x+x*z,Y=y=>view.y+y*z,S=st();
  const cells=(q,ghost)=>{const Q=M.storeys[q];for(let i=0;i<w*h;i++){const x=i%w,y=i/w|0;if(X(x+1)<0||X(x)>W||Y(y+1)<0||Y(y)>H)continue;if(!Q.surface[i]||(!ghost&&!shown(q,i)))continue;g.fillStyle=colour(M,Q.surface[i]);g.globalAlpha=ghost?.18:1;g.fillRect(X(x),Y(y),z+.5,z+.5);
      if(!ghost){const f=Q.floor[i]||0;if(f){g.fillStyle='#fff';g.globalAlpha=Math.min(.4,.04+f*.03);g.fillRect(X(x),Y(y),z+.5,z+.5);}}}g.globalAlpha=1;};
  g.fillStyle='#17131f';g.fillRect(X(0),Y(0),w*z,h*z);if(s>0)cells(s-1,true);cells(s);
  if(Dr&&(Dr.has(M)||tool==='draw'))DT.paint(g,X,Y,z,over,tool==='draw');
  if(bad.size&&tab==='check'){g.fillStyle='rgba(255,90,74,.42)';for(const k of bad){const [q,i]=k.split(':').map(Number);if(q===s)g.fillRect(X(i%w),Y(i/w|0),z,z);}}
  if(z>8){g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=1;g.beginPath();for(let x=0;x<=w;x++){g.moveTo(X(x),Y(0));g.lineTo(X(x),Y(h));}for(let y=0;y<=h;y++){g.moveTo(X(0),Y(y));g.lineTo(X(w),Y(y));}g.stroke();}
  // slopes, and heights as numbers while working on them
  if(S.corners)for(const k in S.corners){const c=S.corners[k],i=+k;if(!c||!shown(s,i))continue;const x=i%w,y=i/w|0,dx=(c[1]+c[2]-c[0]-c[3]),dy=(c[2]+c[3]-c[0]-c[1]),n=Math.hypot(dx,dy)||1,cx=X(x+.5),cy=Y(y+.5),a=dx/n*z*.32,b=dy/n*z*.32;g.strokeStyle='#fff';g.globalAlpha=.8;g.lineWidth=Math.max(1,z*.06);g.beginPath();g.moveTo(cx-a,cy-b);g.lineTo(cx+a,cy+b);g.moveTo(cx+a-(a-b)*.5,cy+b-(b+a)*.5);g.lineTo(cx+a,cy+b);g.lineTo(cx+a-(a+b)*.5,cy+b-(b-a)*.5);g.stroke();g.globalAlpha=1;}
  if(adv&&['raise','lower','slope'].includes(tool)&&z>13){g.fillStyle='#fff';g.font=Math.min(13,z*.42)+'px system-ui';g.textAlign='left';g.textBaseline='top';const cl=opt.what==='ceiling';for(let i=0;i<w*h;i++)if(S.surface[i]&&(cl||S.floor[i]))g.fillText(cl?S.ceiling[i]:S.floor[i],X(i%w)+3,Y(i/w|0)+3);}
  // walls
  const t=Math.max(2,Math.min(7,z*.16)),line=(x,y,d,ch,ghost)=>{const hz=d===0||d===2,ax=x+(d===1?1:0),ay=y+(d===2?1:0),px=X(ax),py=Y(ay);const bar=(a,b,c)=>{g.fillStyle=c;if(hz)g.fillRect(px+z*a,py-t/2,z*(b-a),t);else g.fillRect(px-t/2,py+z*a,t,z*(b-a));};
    if(ch==='#')bar(-.02,1.02,'#e9e3f5');else if(ch==='D'){bar(0,.2,'#e9e3f5');bar(.8,1,'#e9e3f5');g.fillStyle='#ffa938';const T=t*2.1;if(hz)g.fillRect(px+z*.18,py-T/2,z*.64,T);else g.fillRect(px-T/2,py+z*.18,T,z*.64);}else if(ch==='G'){bar(0,.1,'#e9e3f5');bar(.9,1,'#e9e3f5');for(let k=0;k<4;k++)bar(.14+k*.19,.27+k*.19,'#f0604c');}else if(ch==='h')bar(0,1,'#6fd0a8');else if(ch==='S'){bar(0,1,'#e9e3f5');bar(.3,.7,'#a877e8');}else if(ghost)bar(0,1,'#ff6a5a');};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!shown(s,E.at(M,x,y)))continue;for(let d=0;d<4;d++){const X2=x+E.DIRS[d][0],Y2=y+E.DIRS[d][1];if((d===1||d===2)&&E.inside(M,X2,Y2)&&shown(s,E.at(M,X2,Y2)))continue;const e=E.getEdge(M,s,x,y,d);if(e!=='.')line(x,y,d,e);}}
  if(S.diag){const gone={nw:0,ne:1,se:2,sw:3};for(const k in S.diag){const v=S.diag[k];if(gone[v]===undefined||!shown(s,+k))continue;const x=k%w,y=k/w|0,c=[[0,0],[1,0],[1,1],[0,1]],q=[c[(gone[v]+3)%4],c[gone[v]],c[(gone[v]+1)%4]];g.fillStyle='#17131f';g.beginPath();q.forEach(([a,b],n)=>g[n?'lineTo':'moveTo'](X(x+a),Y(y+b)));g.fill();}
    g.strokeStyle='#e9e3f5';g.lineWidth=t;for(const k in S.diag){const x=k%w,y=k/w|0,f=['/','nw','se'].includes(S.diag[k]);g.beginPath();g.moveTo(X(x),Y(y+(f?1:0)));g.lineTo(X(x+1),Y(y+(f?0:1)));g.stroke();}}
  // things
  const here=(o)=>o&&o.map===M.id&&(o.storey||0)===s;
  for(const q of S.things){if(!shown(s,E.at(M,q.x,q.y))||(q.kind==='event'&&!adv&&S.things.length>150))continue;if(q.kind==='block'){g.strokeStyle='#c8c0dd';g.lineWidth=1;g.strokeRect(X(q.x+(q.ox||0)),Y(q.y+(q.oy||0)),(q.w||1)*z,(q.deep||1)*z);continue;}const [c,r]=lookOf(q),cx=X(q.x+.5+(q.dx||0)),cy=Y(q.y+.5+(q.dy||0)),R=Math.max(3,z*(r+.14));g.fillStyle=c;g.beginPath();if(q.kind==='monster'||q.kind==='prop'||q.kind==='key')g.arc(cx,cy,R,0,7);else g.rect(cx-R,cy-R,R*2,R*2);g.fill();g.strokeStyle='#0009';g.lineWidth=1;g.stroke();
    if(z>16){g.fillStyle='#1a1424';g.font='700 '+Math.round(R*1.25)+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(LETTER[q.kind]||'?',cx,cy+1);}}
  if(here(P.start)){const cx=X(P.start.x+.5+(P.start.dx||0)),cy=Y(P.start.y+.5+(P.start.dy||0)),R=z*.36;g.save();g.translate(cx,cy);g.rotate(E.SIDES.indexOf(P.start.facing)*Math.PI/2);g.fillStyle='#78f09a';g.strokeStyle='#0b2414';g.lineWidth=1.5;g.beginPath();g.moveTo(0,-R);g.lineTo(R*.75,R*.8);g.lineTo(0,R*.4);g.lineTo(-R*.75,R*.8);g.closePath();g.fill();g.stroke();g.restore();}
  // what the selected thing works on
  if(sel&&sel.t&&sel.s===s){const q=sel.t,to=q.target||(q.kind==='teleport'&&(q.ts|0)===s?{x:q.tx,y:q.ty}:null);if(to){g.strokeStyle='#ffd860';g.setLineDash([5,4]);g.lineWidth=2;g.beginPath();g.moveTo(X(q.x+.5),Y(q.y+.5));g.lineTo(X(to.x+.5),Y(to.y+.5));g.stroke();g.strokeRect(X(to.x)+2,Y(to.y)+2,z-4,z-4);g.setLineDash([]);}}
  if(S.stair)for(const k in S.stair){const x=k%w,y=k/w|0,d=S.stair[k]-1;if(!shown(s,+k))continue;g.strokeStyle='rgba(20,14,30,.75)';g.lineWidth=Math.max(1,z*.05);g.beginPath();for(let q=1;q<4;q++){const t=q/4;if(d%2){g.moveTo(X(x+t),Y(y));g.lineTo(X(x+t),Y(y+1));}else{g.moveTo(X(x),Y(y+t));g.lineTo(X(x+1),Y(y+t));}}g.stroke();}
  if(area&&area.s===s){g.strokeStyle='#ffd860';g.lineWidth=2;g.setLineDash([7,5]);g.strokeRect(X(area.x0),Y(area.y0),(area.x1-area.x0+1)*z,(area.y1-area.y0+1)*z);g.setLineDash([]);}
  if(sel&&sel.s===s){g.strokeStyle='#ffd860';g.lineWidth=2.5;g.strokeRect(X(sel.x)+1,Y(sel.y)+1,z-2,z-2);}
  for(const q of plans())if(q.s===s){if(q.d!=null){g.globalAlpha=.7;line(q.x,q.y,q.d,q.ch,true);g.globalAlpha=1;}else{g.fillStyle=q.soft?'rgba(200,182,255,.10)':'rgba(200,182,255,.22)';g.strokeStyle=q.warn?'#ffb06a':'#d9c9ff';g.lineWidth=q.soft?1.5:2;g.fillRect(X(q.x),Y(q.y),q.w*z,q.h*z);g.strokeRect(X(q.x)+1,Y(q.y)+1,q.w*z-2,q.h*z-2);
      if(q.text){g.fillStyle='#fff';g.font='600 13px system-ui';g.textAlign='center';g.textBaseline='bottom';g.fillText(q.text,X(q.x+q.w/2),Y(q.y)-4);}}}
  if(z>11){g.fillStyle='#a79fc4';g.font='11px system-ui';g.textAlign='center';g.textBaseline='middle';const every=z>22?1:z>15?2:5;for(let x=0;x<w;x+=every)g.fillText(x,X(x+.5),Y(h)+10);g.textAlign='right';for(let y=0;y<h;y++)if(E.gameY(M,y)%every===0)g.fillText(E.gameY(M,y),X(0)-6,Y(y+.5));}
  g.fillStyle='#a79fc4';g.textAlign='center';g.textBaseline='bottom';g.font='600 12px system-ui';g.fillText('North',X(w/2),Y(0)-6);}
const cellOf=p=>{const x=Math.floor(p.x),y=Math.floor(p.y);return E.inside(M,x,y)?{x,y}:null;};
const sideOf=p=>{const x=p.x-Math.floor(p.x),y=p.y-Math.floor(p.y);return [[y,0],[1-x,1],[1-y,2],[x,3]].sort((a,b)=>a[0]-b[0])[0][1];},sideGap=p=>{const x=p.x-Math.floor(p.x),y=p.y-Math.floor(p.y);return Math.min(x,y,1-x,1-y);};
const where=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left-view.x)/view.z,y:(e.clientY-r.top-view.y)/view.z};};

// ---------- working on the map ----------
const opt={what:'floor'};
const thingsAt=(x,y)=>st().things.filter(t=>t.x===x&&t.y===y);
const cellTools=['floor','raise','lower','erase'];
// one step of a painting tool on a square; drag remembers what was already done
function dab(p,d,shift){const c=cellOf(p);if(!c)return;const k=c.x+','+c.y,i=E.at(M,c.x,c.y);
  if(tool==='erase'){if(!d.hit){const has=thingsAt(c.x,c.y).length;d.hit=has?'thing':sideGap(p)<.2&&E.getEdge(M,s,c.x,c.y,sideOf(p))!=='.'?'edge':'cell';}
    if(d.hit==='thing'){const l=thingsAt(c.x,c.y);if(l.length&&!d.seen.has(k)){st().things.splice(st().things.indexOf(l[l.length-1]),1);d.seen.add(k);if(sel&&!st().things.includes(sel.t))sel=null;}}
    else if(d.hit==='edge'){if(sideGap(p)<.2)E.setEdge(M,s,c.x,c.y,sideOf(p),'.');}else if(!d.seen.has(k)){if(st().diag&&st().diag[i])delete st().diag[i];else E.clearSquare(M,s,c.x,c.y);d.seen.add(k);sel=null;}}
  else{if(d.seen.has(k))return;d.seen.add(k);if(tool==='floor'){if(!E.pave(M,s,c.x,c.y,surf))toast('That is the top of some stairs, so it stays open.');}else if(st().surface[i])E.raise(M,s,c.x,c.y,(tool==='raise')!==shift?1:-1,opt.what==='ceiling');}
  slices();draw();}
function tap(p,shift){const c=cellOf(p);if(!c)return;const i=E.at(M,c.x,c.y),S=st();
  if(pick){const f=pick;endPick();f.done(M,s,c.x,c.y);done();return;}
  if(tool==='pan')return;if(tool==='look'){choose(c);return;}
  if(EDGE_OF[tool]){const d=sideOf(p),e=E.getEdge(M,s,c.x,c.y,d);E.setEdge(M,s,c.x,c.y,d,e===EDGE_OF[tool]?'.':EDGE_OF[tool]);}
  else if(tool==='thing'){if(S.stair&&S.stair[i])return toast('That square is part of some stairs. Pick another one.');place(c);}
  else if(tool==='start'){if(ASC()&&Dr.locate(M,c.x+.5,c.y+.5)<0)return toast('Click inside a room.');const a=P.start;if(a.map===M.id&&(a.storey||0)===s&&a.x===c.x&&a.y===c.y)a.facing=E.SIDES[(E.SIDES.indexOf(a.facing)+1)%4];else{P.start={...a,map:M.id,storey:s,x:c.x,y:c.y};delete P.start.dx;delete P.start.dy;}}
  else if(tool==='slope'){if(!S.surface[i])return;const x=p.x-c.x,y=p.y-c.y,k=shift?-1:1,near=v=>Math.abs(v-.5)>.25;if(near(x)&&near(y))E.tilt(M,s,c.x,c.y,y<.5?(x<.5?0:1):(x<.5?3:2),k);else for(const q of [[0,1],[1,2],[2,3],[3,0]][sideOf(p)])E.tilt(M,s,c.x,c.y,q,k*2);}
  else if(tool==='diag'){const D=S.diag||(S.diag={});if(!S.surface[i])return;D[i]=D[i]==='/'?'\\':D[i]?null:'/';if(!D[i])delete D[i];}
  else if(tool==='ladder'){const had=S.things.find(t=>t.kind==='ladder'&&t.x===c.x&&t.y===c.y);if(had)S.things.splice(S.things.indexOf(had),1);else{const n=M.storeys.length;const no=E.ladder(P,M,s,c.x,c.y,surf);if(no)return toast(no);if(M.storeys.length>n)toast('A new storey was added above.');}}
  else if(tool==='piece'){const o=corner(c),n=M.storeys.length,things=piece.storeys.reduce((a,q)=>a+q.things.length,0);E.pastePiece(P,M,s,o.x,o.y,piece,surf);over=null;toast((pieceId==='copy'?'Copy':piece.name)+' placed on "'+pretty(st().id||'storey')+'"'+(things&&pieceId==='copy'?', with the '+(things===1?'thing':things+' things')+' in it':'')+(M.storeys.length>n?'. '+(M.storeys.length-n===1?'A storey was':(M.storeys.length-n)+' storeys were')+' added above for it':'')+'. Click again for another, or press Esc when you are done.');area={s,x0:Math.max(0,o.x),y0:Math.max(0,o.y),x1:Math.min(M.size[0]-1,o.x+piece.w-1),y1:Math.min(M.size[1]-1,o.y+piece.h-1)};}
  done();}
const corner=c=>({x:Math.max(0,Math.min(Math.max(0,M.size[0]-piece.w),c.x-(piece.w>>1))),y:Math.max(0,Math.min(Math.max(0,M.size[1]-piece.h),c.y-(piece.h>>1)))});   // a piece hangs by its middle
function choose(c){const l=thingsAt(c.x,c.y),same=sel&&sel.s===s&&sel.x===c.x&&sel.y===c.y,k=same&&sel.t?(l.indexOf(sel.t)+1)%l.length:0;sel={map:M.id,s,x:c.x,y:c.y,t:l[k]||null};tab='tool';document.body.classList.toggle('panel',!!l[k]||document.body.classList.contains('panel'));refresh();}
function place(c){if(ASC()){if(Dr.locate(M,c.x+.5,c.y+.5)<0)return toast('Click inside a room.');const mon=ASCTHINGS[0][1].includes(awho),t={x:c.x,y:c.y,kind:mon?'monster':'prop',name:awho};st().things.push(t);sel={map:M.id,s,x:c.x,y:c.y,t};return;}
  const foes=E.foes(art),all=E.creatures(art),t={x:c.x,y:c.y,kind,name:E.NAMES[kind]};
  if(kind==='monster'||kind==='spawner')t.name=foes.includes(who)?who:foes[0]||'gnawling';if(kind==='prop')t.name=all.includes(who)?who:all[0]||'crystals';if(kind==='spawner')t.count=3;if(kind==='sign')t.text='';if(kind==='key')t.name='Iron key';
  if(kind==='doorway'){const to=P.maps.find(m=>m!==M)||M;Object.assign(t,{ask:'Go through?',to:to.id,tx:1,ty:1,ts:0});}if(kind==='teleport')Object.assign(t,{tx:c.x,ty:c.y,ts:s});if(kind==='lever'||kind==='plate')t.target={x:c.x,y:c.y};if(kind==='lamp')t.name='torch';
  st().things.push(t);sel={map:M.id,s,x:c.x,y:c.y,t};if(kind==='lever'||kind==='plate'||kind==='teleport')aim(t);}
function aim(t){const from=[M,s];startPick(t.kind==='teleport'?'Now click where the teleport sends the party.':'Now click the gate, spawner or teleport it works.',(m,q,x,y)=>{if(m!==from[0])return toast('That has to be on the same map.');if(t.kind==='teleport')Object.assign(t,{tx:x,ty:y,ts:q});else if(q===from[1])t.target={x,y};else return toast('That has to be on the same storey.');s=from[1];});}
function startPick(text,f){pick={text,done:f};document.body.classList.remove('panel');hint();}
function endPick(){pick=null;hint();}
function removeSel(){if(!sel||!sel.t)return;const l=M.storeys[sel.s].things,i=l.indexOf(sel.t);if(i>=0)l.splice(i,1);sel.t=null;done();}

// ---------- one drag, the same in the plan and in 3D: begin, move, end ----------
let G=null,over=null,note='';
const span=(a,b)=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1});
const clampCell=p=>({x:Math.max(0,Math.min(M.size[0]-1,Math.floor(p.x))),y:Math.max(0,Math.min(M.size[1]-1,Math.floor(p.y)))});
const inArea=c=>area&&c&&area.s===s&&c.x>=area.x0&&c.x<=area.x1&&c.y>=area.y0&&c.y<=area.y1;
function runOf(a,b){const dx=b.x-a.x,dy=b.y-a.y,[w,h]=M.size,out=[];if(Math.hypot(dx,dy)<.55)return null;
  if(Math.abs(dx)>=Math.abs(dy)){const y=Math.max(0,Math.min(h,Math.round(a.y)));let x0=Math.round(Math.min(a.x,b.x)),x1=Math.round(Math.max(a.x,b.x));if(x1===x0)x1++;for(let x=Math.max(0,x0);x<Math.min(w,x1);x++)out.push(y<h?[x,y,0]:[x,h-1,2]);}
  else{const x=Math.max(0,Math.min(w,Math.round(a.x)));let y0=Math.round(Math.min(a.y,b.y)),y1=Math.round(Math.max(a.y,b.y));if(y1===y0)y1++;for(let y=Math.max(0,y0);y<Math.min(h,y1);y++)out.push(x<w?[x,y,3]:[w-1,y,1]);}return out;}
function stairRun(a,b){const dx=b.x-a.x,dy=b.y-a.y,along=Math.abs(dx)>=Math.abs(dy);return along?{x:b.x,y:a.y}:{x:a.x,y:b.y};}
function begin(p,e,solid3){const c=cellOf(p),q=clampCell(p);if(pick)G={tap:p};
  else if(tool==='draw'){if(solid3)return;G={draw:true};DT.down(p,e);return;}
  else if(tool==='room'||tool==='hole'||(tool==='floor'&&e.shiftKey))G={box:true,a:q,b:q};
  else if(tool==='stairs')G={stairs:true,a:q,b:q};
  else if(tool==='area'){if(inArea(c)){G={shift:true,a:q,b:q,tap0:true};}else{area=null;G={box:true,a:q,b:q};}}
  else if((tool==='raise'||tool==='lower')&&solid3&&c){hist.begin();const l=inArea(c)?cellsOf(area):[c];G={pull:true,live:true,l,done:0};}
  else if(cellTools.includes(tool)){hist.begin();G={live:true,seen:new Set()};dab(p,G,e.shiftKey);}
  else if(tool==='look'&&c){const l=thingsAt(c.x,c.y),t=sel&&l.includes(sel.t)?sel.t:l[0],isStart=P.start.map===M.id&&(P.start.storey||0)===s&&P.start.x===c.x&&P.start.y===c.y;G={tap:p,at:c,carry:t||(isStart?P.start:null)};}
  else G={tap:p,a:p,edge:!!EDGE_OF[tool]};
  look();}
function moveTo(p,e){if(!G)return;if(G.draw){DT.drag(p,e);return;}const c=cellOf(p);if(G.box||G.shift||G.stairs)G.b=clampCell(p);
  else if(G.pull){const want=Math.round((p.dy||0)/14);if(want!==G.done){for(const q of G.l)if(st().surface[E.at(M,q.x,q.y)])E.raise(M,s,q.x,q.y,want-G.done,opt.what==='ceiling');G.done=want;note=(want>0?'Up ':'Down ')+Math.abs(want)+' steps';slices();}}
  else if(G.live){const a=G.last||p,n=Math.max(1,Math.ceil(Math.hypot(p.x-a.x,p.y-a.y)*2));for(let k=1;k<=n;k++)dab({x:a.x+(p.x-a.x)*k/n,y:a.y+(p.y-a.y)*k/n},G,e.shiftKey);G.last=p;}
  else if(G.edge){G.run=runOf(G.a,p);G.off=!!G.run&&G.run.length>0&&G.run.every(([x,y,d])=>E.getEdge(M,s,x,y,d)===EDGE_OF[tool]);}
  else if(G.carry&&c&&(c.x!==G.at.x||c.y!==G.at.y||G.moved)){if(!G.moved){G.moved=true;hist.begin();}G.carry.x=c.x;G.carry.y=c.y;delete G.carry.dx;delete G.carry.dy;sel={map:M.id,s,x:c.x,y:c.y,t:G.carry===P.start?null:G.carry};}
  look();}
function end(e,cancelled){const d=G;G=null;note='';if(!d)return;if(d.draw){DT.up(e,cancelled);return;}if(cancelled){if((d.live||d.moved)&&hist.end())swap(hist.undo());return look();}
  if(d.live||d.moved){if(d.pull&&!d.done)for(const q of d.l)E.raise(M,s,q.x,q.y,(tool==='raise')!==e.shiftKey?1:-1,opt.what==='ceiling');if(hist.end())saveSoon();return refresh();}
  if(d.box){const r=span(d.a,d.b);if(tool==='room')E.room(M,s,d.a.x,d.a.y,d.b.x,d.b.y,surf);else if(tool==='area'){const one=r.w===1&&r.h===1&&E.roomAt(M,s,r.x,r.y);if(one&&one.n>1){area={s,x0:one.x0,y0:one.y0,x1:one.x1,y1:one.y1};tab='tool';return refresh();}area={s,x0:r.x,y0:r.y,x1:r.x+r.w-1,y1:r.y+r.h-1};tab='tool';return refresh();}
    else if(tool==='hole'){if(!s){toast('The lowest storey has nothing below it to open onto. Go up a storey first.');return look();}const L=[];for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)L.push([x,y]);for(const [x,y] of L)E.hole(M,s,x,y);}
    else for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)E.pave(M,s,x,y,surf);return done();}
  if(d.stairs){const n=M.storeys.length,r=E.stairs(P,M,s,d.a,stairRun(d.a,d.b),surf);if(typeof r==='string'){toast(r);hist.commit();if(M.storeys.length>n)swap(hist.undo());return look();}toast(M.storeys.length>n?'Stairs built, up to a new storey. Press "'+pretty(M.storeys[s+1].id)+'" in the list on the left to build up there.':'Stairs built, up to "'+pretty(M.storeys[s+1].id)+'".');return done();}
  if(d.shift){const dx=d.b.x-d.a.x,dy=d.b.y-d.a.y;if(dx||dy)moveArea(dx,dy);else{const c=d.a,one=E.roomAt(M,s,c.x,c.y);if(one&&one.n>1)area={s,x0:one.x0,y0:one.y0,x1:one.x1,y1:one.y1};refresh();}return;}
  if(d.edge&&d.run&&d.run.length){for(const [x,y,k] of d.run)E.setEdge(M,s,x,y,k,d.off?'.':EDGE_OF[tool]);return done();}
  if(d.tap)tap(d.tap,e.shiftKey);}
// what the current tool would do, as boxes and sides, for the plan and the 3D view alike
function plans(){const out=[],ch=EDGE_OF[tool];if(note)out.push();
  if(G&&(G.box||G.stairs)){const b=G.stairs?stairRun(G.a,G.b):G.b;let r=span(G.a,b),text=r.w+' × '+r.h;if(G.stairs){const need=Math.ceil(E.ROOM*M.step/(M.grid*1.05)),d=Math.abs(b.x-G.a.x)>=Math.abs(b.y-G.a.y)?(b.x>=G.a.x?1:3):(b.y>G.a.y?2:0),n=Math.max(need,r.w,r.h),[ux,uy]=E.DIRS[d];r=span(G.a,{x:G.a.x+ux*(n-1),y:G.a.y+uy*(n-1)});text='up to the '+E.SIDES[d];}out.push({s,...r,text,high:tool==='room'?E.CEIL*M.step:G.stairs?E.ROOM*M.step:0});}
  else if(G&&G.shift){const dx=G.b.x-G.a.x,dy=G.b.y-G.a.y;out.push({s,x:area.x0+dx,y:area.y0+dy,w:area.x1-area.x0+1,h:area.y1-area.y0+1,high:1});}
  else if(G&&G.run)for(const [x,y,d] of G.run)out.push({s,x,y,d,ch:G.off?'.':ch});
  else if(over&&!G){const c=cellOf(over);if(!c)return out;if(pick)out.push({s,...c,w:1,h:1,warn:true});else if(ch){const d=sideOf(over);out.push({s,...c,d,ch:E.getEdge(M,s,c.x,c.y,d)===ch?'.':ch});}
    else if(tool==='piece'){const o=corner(c),r={x:Math.max(0,o.x),y:Math.max(0,o.y)};out.push({s,...r,w:Math.min(M.size[0],o.x+piece.w)-r.x,h:Math.min(M.size[1],o.y+piece.h)-r.y,text:piece.name,high:Math.max(1,(piece.storeys.length-1)*E.ROOM+E.CEIL)*M.step});}
    else if(tool!=='pan'&&tool!=='draw')out.push({s,...c,w:1,h:1,soft:true});}
  if(area&&area.s===s&&!(G&&G.shift)&&three())out.push({s,x:area.x0,y:area.y0,w:area.x1-area.x0+1,h:area.y1-area.y0+1,mark:true});return out.filter(q=>!(q.mark&&cur3===false));}
let cur3=false,solidT=0;
const TINT={'#':0xffffff,D:0xe39a3b,G:0xf0604c,h:0x6fd0a8,S:0xa877e8,'.':0xff6a5a};
function look(){draw();if(!three())return;cur3=true;const l=plans().map(q=>({...q,col:q.d!=null?TINT[q.ch]||0xffffff:q.warn?0xffb06a:q.mark?0xffd860:0xc8b6ff}));cur3=false;orbit().ghost(l);if(G&&(G.live||G.moved)&&!solidT)solidT=requestAnimationFrame(()=>{solidT=0;solid();});}
// ---------- areas ----------
const cellsOf=a=>{const l=[];for(let y=a.y0;y<=a.y1;y++)for(let x=a.x0;x<=a.x1;x++)l.push({x,y});return l;};
const tall=()=>opt.all&&s<M.storeys.length-1;
const takeArea=()=>area&&E.copyArea(M,area.s,area.x0,area.y0,area.x1,area.y1,tall());
function wipe(a){for(let q=a.s;q<(tall()?M.storeys.length:a.s+1);q++)E.clearArea(M,q,a.x0,a.y0,a.x1,a.y1);}
function moveArea(dx,dy){const p=takeArea(),a=area;p.open=true;wipe(a);E.pastePiece(P,M,a.s,a.x0+dx,a.y0+dy,p);if(P.start.map===M.id&&(P.start.storey||0)===a.s&&P.start.x>=a.x0&&P.start.x<=a.x1&&P.start.y>=a.y0&&P.start.y<=a.y1){P.start.x=Math.max(0,Math.min(M.size[0]-1,P.start.x+dx));P.start.y=Math.max(0,Math.min(M.size[1]-1,P.start.y+dy));}
  const cl=(v,m)=>Math.max(0,Math.min(m-1,v));area={s:a.s,x0:cl(a.x0+dx,M.size[0]),x1:cl(a.x1+dx,M.size[0]),y0:cl(a.y0+dy,M.size[1]),y1:cl(a.y1+dy,M.size[1])};done();}
function changeArea(f){const a=area,p=f(takeArea());wipe(a);E.pastePiece(P,M,a.s,a.x0,a.y0,p);area={s:a.s,x0:a.x0,y0:a.y0,x1:Math.min(M.size[0]-1,a.x0+p.w-1),y1:Math.min(M.size[1]-1,a.y0+p.h-1)};done();}
function copy(){if(!area)return toast('Pick a room or some squares with the Area tool first.');piece=Object.assign(takeArea(),{name:'What you copied'});pieceId='copy';setTool('piece');toast('Copied. Click where it goes.');}
const mine=()=>{const l=store.get(KEY+'-pieces');return Array.isArray(l)?l:[];};
function choosePiece(id){pieceId=id;piece=id.startsWith('my:')?E.clone(mine()[+id.slice(3)]):Pieces.get(id);tool='piece';refresh();}
function spin(mirror){piece=E.turnPiece(piece,mirror);look();panel();}

// ---------- pointer, on the plan ----------
const pts=new Map();let pinch=false,panning=false;
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId);}catch(x){}if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===2){end(e,true);panning=false;pinch=true;return;}if(pts.size>2)return;if(e.button===1||e.button===2||space||(tool==='pan'&&!pick)){panning=true;return;}begin(where(e),e,false);});
cv.addEventListener('pointermove',e=>{const q=pts.get(e.pointerId),p=where(e);over=e.pointerType==='touch'?null:p;const c=cellOf(p);$('pos').textContent=note||(c?'Square '+c.x+', '+E.gameY(M,c.y):'');
  if(q&&pinch){if(pts.size===2){const o=[...pts.values()].find(v=>v!==q),r=cv.getBoundingClientRect(),a=Math.hypot(q.x-o.x,q.y-o.y),b=Math.hypot(e.clientX-o.x,e.clientY-o.y);view.x+=(e.clientX-q.x)/2;view.y+=(e.clientY-q.y)/2;q.x=e.clientX;q.y=e.clientY;if(a>5&&b>5)zoomAt(b/a,(e.clientX+o.x)/2-r.left,(e.clientY+o.y)/2-r.top);draw();}return;}
  if(q&&panning){view.x+=e.clientX-q.x;view.y+=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;return draw();}
  if(q&&G)moveTo(p,e);else look();});
function lift(e){if(!pts.delete(e.pointerId))return;if(pinch){if(!pts.size)pinch=false;return;}if(panning){panning=false;return draw();}end(e,e.type==='pointercancel');}
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);cv.addEventListener('pointerleave',()=>{over=null;$('pos').textContent='';look();});
cv.addEventListener('wheel',e=>{e.preventDefault();const r=cv.getBoundingClientRect();zoomAt(e.deltaY<0?1.15:1/1.15,e.clientX-r.left,e.clientY-r.top);},{passive:false});

// ---------- which heights are shown ----------
function slices(all){const set=new Set();M.storeys.forEach((S,q)=>{for(let i=0;i<S.floor.length;i++)if(S.surface[i])set.add(absH(q,i));});const was=[levels[lo],levels[hi]],full=all||(lo===0&&hi===levels.length-1);levels=[...set].sort((a,b)=>a-b);if(!levels.length)levels=[0];
  if(full){lo=0;hi=levels.length-1;}else{lo=Math.max(0,levels.findIndex(v=>v>=was[0]));hi=levels.length-1;while(hi>lo&&levels[hi]>was[1])hi--;}
  $('slicer').classList.toggle('many',levels.length>1);const n=levels.length,TH=$('slTrack').clientHeight-16,Y=i=>n<2?0:(1-i/(n-1))*TH;$('slHi').style.top=Y(hi)+'px';$('slLo').style.top=Y(lo)+'px';$('slFill').style.top=Y(hi)+8+'px';$('slFill').style.height=Math.max(0,Y(lo)-Y(hi))+'px';
  $('slVals').textContent=lo===0&&hi===n-1?'All':(levels[lo]*M.step).toFixed(2)+' to '+(levels[hi]*M.step).toFixed(2)+' m';}
let sl=null;$('slTrack').addEventListener('pointerdown',e=>{$('slTrack').setPointerCapture(e.pointerId);const i=slAt(e);sl=e.target.id==='slHi'?'hi':e.target.id==='slLo'?'lo':Math.abs(i-hi)<=Math.abs(i-lo)?'hi':'lo';slMove(e);});
const slAt=e=>{const r=$('slTrack').getBoundingClientRect();return Math.round((1-Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)))*(levels.length-1));};
function slMove(e){if(!sl)return;const i=slAt(e);if(sl==='lo'){lo=i;if(lo>hi){[lo,hi]=[hi,lo];sl='hi';}}else{hi=i;if(hi<lo){[lo,hi]=[hi,lo];sl='lo';}}const a=lo,b=hi,l=levels;slices();levels=l;lo=a;hi=b;slices();draw();if(three())solid();}
$('slTrack').addEventListener('pointermove',slMove);for(const k of ['pointerup','pointercancel'])$('slTrack').addEventListener(k,()=>{sl=null;});

// ---------- 3D ----------
let O=null;function orbit(){if(!O){const onto=h=>{if(h&&h.s!==s&&!['room','floor','piece','stairs','hole','area'].includes(tool)&&!G){s=h.s;refresh();}return h;};
    O=RabOrbit.create({parent:$('solid'),colour,thing:lookOf,builds:()=>!!pick||!['pan','draw'].includes(tool),begin(h,e){if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();begin(onto(h),e,true);},move:moveTo,end,missed(){toast('Start on the map to build. Dragging out here turns the view.');},hover(h){over=h;const c=h&&cellOf(h);$('pos').textContent=c?'Square '+c.x+', '+E.gameY(M,c.y):'';look();},
      onTurn(a,b){$('vcIn').style.transform='translateZ(-23px) rotateX('+(b*180/Math.PI-90).toFixed(1)+'deg) rotateY('+(-a*180/Math.PI).toFixed(1)+'deg)';}});}return O;}
function solid(){const start=P.start.map===M.id?{s:P.start.storey||0,x:P.start.x,y:P.start.y,facing:P.start.facing}:null;orbit().show(M,{storey:s,shown:(q,i)=>shown(q,i)&&(opt.above||q<=s),things:true,sel,start:start&&(opt.above||start.s<=s)?start:null,bad:tab==='check'?bad:null});}
function setView(v){if(v!=='plan')try{orbit();}catch(e){toast(e.message);v='plan';}mode=v;const c=document.body.classList;c.toggle('solid',v!=='plan');c.toggle('both',v==='both');c.toggle('only3',v==='3d');for(const [id,k] of [['v2','plan'],['vb','both'],['v3','3d']])$(id).classList.toggle('on',v===k);if(v==='plan'&&O)O.stop();$('pos').textContent='';store.set(KEY+':view',v);fit();refresh();}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>orbit().view(b.dataset.view));

// ---------- the panel ----------
const field=(name,node)=>el('label',{},name,node),choice=(list,v,f)=>{const q=el('select',{onchange:()=>f(q.value)});for(const [k,t] of list)q.append(el('option',{value:k,textContent:t,selected:String(k)===String(v)}));if(!list.some(([k])=>String(k)===String(v)))q.append(el('option',{value:v,textContent:v||'(nothing)',selected:true}));return q;};
const words=(v,f,big)=>{const q=el(big?'textarea':'input',{value:v==null?'':v,onchange:()=>f(q.value)});return q;},number=(v,a,b,f)=>{const q=el('input',{type:'number',value:v,min:a,max:b,onchange:()=>f(Math.max(a,Math.min(b,Math.round(+q.value)||0)))});return q;};
const pretty=k=>String(k).replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
const titleOf=t=>['monster','prop','spawner'].includes(t.kind)?pretty(t.name):t.kind==='sign'?(t.text||'Sign with no words').slice(0,40):t.kind==='doorway'?'To '+((P.maps.find(m=>m.id===t.to)||{}).name||'nowhere'):t.name||E.NAMES[t.kind]||t.kind;
/* a thing on an Ascension map: which one it is, and what "What happens" can call it by */
function ascThingPanel(t){const all=ASCTHINGS.flatMap(g=>g[1]),d=t.data||{},mon=n=>ASCTHINGS[0][1].includes(n),dset=(k,v)=>{const q=t.data||(t.data={});if(v===''||v===false)delete q[k];else q[k]=v;if(!Object.keys(q).length)delete t.data;done();};
  const known=all.includes(String(t.name).toLowerCase()),out=[el('h2',{textContent:pretty(t.name||'A thing')}),el('p',{className:'small',textContent:known?(ASCHELP[String(t.name).toLowerCase()]||''):'Ascension does not know this one, so the game leaves it out. Choose another.'})];
  out.push(field('Which one',choice([...(known?[]:[[t.name,pretty(t.name)+' (not known)']]),...all.map(k=>[k,pretty(k)])],known?String(t.name).toLowerCase():t.name,v=>{t.name=v;t.kind=mon(v)?'monster':'prop';done();})));
  if(mon(String(t.name).toLowerCase()))out.push(field('At the start',choice([['','Comes at a noise'],['wait','Lies in wait'],['away','Comes in later, with its group']],d.away?'away':d.wait?'wait':'',v=>{const q=t.data||(t.data={});delete q.wait;delete q.away;if(v)q[v]=true;if(!Object.keys(q).length)delete t.data;done();})),field('Group',words(d.group||'',v=>dset('group',v.trim().slice(0,40)))));
  out.push(field('Trigger name',words(d.id||'',v=>dset('id',v.trim().slice(0,40)))),el('p',{className:'small',textContent:'A group or a trigger name lets "What happens" in the Draw tool use it: bring a group in, or set something off when this is taken or used.'}),btn('Remove it',removeSel,'wide'));return out;}
function thingPanel(t){if(ASC()&&['monster','prop','lamp','key','lever'].includes(t.kind))return ascThingPanel(t);const set=(k,v)=>{t[k]=v;done();},own=(M.game&&M.game!=='rabblings')||Dr.has(M),out=[el('h2',{textContent:E.NAMES[t.kind]||pretty(t.kind)}),el('p',{className:'small',textContent:'On square '+t.x+', '+E.gameY(M,t.y)+'. Drag it with Select to move it.'})];
  const names=l=>l.map(k=>[k,pretty(k)]);
  if(['monster','spawner','prop'].includes(t.kind))out.push(field('Which one',own?words(t.name,v=>set('name',v)):choice(names(t.kind==='prop'?E.creatures(art):E.foes(art)),t.name,v=>{who=v;set('name',v);})));else if(['key','place','door','event'].includes(t.kind)||!E.NAMES[t.kind])out.push(field('Name',words(t.name,v=>set('name',v))));
  if(t.kind==='spawner')out.push(field('How many (1 to 6)',number(t.count||1,1,6,v=>set('count',v))),el('p',{className:'small',textContent:'They appear when the party steps here, or when a lever or plate works this square.'}));
  if(t.kind==='lamp')out.push(field('What sort of light',choice(Object.entries(RabPlay.LAMPS).map(([k,v])=>[k,v.name]),t.name,v=>set('name',v))),el('p',{className:'small',textContent:'Press Light in the test play to see it with real light and shadow.'}));
  if(t.kind==='sign')out.push(field('What it says',words(t.text,v=>set('text',v),true)));
  if(t.kind==='doorway'){const to=P.maps.find(m=>m.id===t.to);out.push(field('What it asks',words(t.ask,v=>set('ask',v))),field('Leads to',choice(P.maps.map(m=>[m.id,m.name]),t.to,v=>{t.ts=0;set('to',v);})),el('p',{className:'small',textContent:'The party arrives on square '+t.tx+', '+t.ty+(t.ts?' of storey '+t.ts:'')+'.'}),
    to&&btn('Pick the square on the map',()=>{const from=[M,s];goto(to,t.ts|0);startPick('Click where the party arrives on "'+to.name+'".',(m,q,x,y)=>{Object.assign(t,{to:m.id,tx:x,ty:E.gameY(m,y),ts:q});M=from[0];s=from[1];sel={map:M.id,s,x:t.x,y:t.y,t};slices(true);fit();});},'wide'));}
  if(t.kind==='lever'||t.kind==='plate')out.push(field(t.kind==='lever'?'What it asks (empty: Pull the lever?)':'What it says when stepped on',words(t.words||'',v=>{if(v)t.words=v;else delete t.words;done();})),el('p',{className:'small',textContent:t.target.x===t.x&&t.target.y===t.y?'It does not work anything yet.':'It works square '+t.target.x+', '+E.gameY(M,t.target.y)+'.'}),btn('Pick what it works',()=>aim(t),'wide'));
  if(t.kind==='teleport')out.push(el('p',{className:'small',textContent:'It sends the party to square '+t.tx+', '+E.gameY(M,t.ty)+(M.storeys.length>1?' on '+(M.storeys[t.ts|0]||{}).id:'')+'.'}),btn('Pick where it goes',()=>aim(t),'wide'));
  if(Dr.has(M)&&['monster','prop','lamp','key','lever'].includes(t.kind)){out.push(el('p',{className:'small',textContent:'Ascension knows these names. Monsters: gnawling, hollowed, kilnborn, cinderling, weaveleech, bloatmaw, tallyman, warden, kilnking. Things: crystal, mana, health, shrine, lever, brazier, rift, ward-stone red, ward-stone yellow, ward-stone blue.'}));const d=t.data||{},dset=(k,v)=>{const q=t.data||(t.data={});if(v===''||v===false)delete q[k];else q[k]=v;if(!Object.keys(q).length)delete t.data;done();};   /* what "What happens" in the Draw tool can name */
    out.push(field('Trigger name (so using or taking it can set something off)',words(d.id||'',v=>dset('id',v.trim().slice(0,40)))));
    if(t.kind==='monster')out.push(field('Group',words(d.group||'',v=>dset('group',v.trim().slice(0,40)))),field('At the start',choice([['','It is there, and comes at a noise'],['wait','It is there, and lies in wait'],['away','It comes in later, when its group is brought in']],d.away?'away':d.wait?'wait':'',v=>{const q=t.data||(t.data={});delete q.wait;delete q.away;if(v)q[v]=true;if(!Object.keys(q).length)delete t.data;done();})));}
  out.push(field('Note to yourself',words(t.note,v=>{if(v)t.note=v;else delete t.note;done();},true)),btn('Remove it',removeSel,'wide'));return out;}
function piecePanel(){const groups=[...new Set(Pieces.list.map(q=>q.group))],m=mine();
  return [el('h2',{textContent:'Ready-made pieces'}),el('div',{className:'row'},btn('Turn (R)',()=>spin(false)),btn('Mirror (M)',()=>spin(true))),pieceId==='copy'&&el('div',{className:'chips'},btn('What you copied',()=>{},'on')),
   ...groups.flatMap(q=>[el('label',{textContent:q}),el('div',{className:'pieces'},Pieces.list.filter(k=>k.group===q).map(k=>{const b=btn('',()=>choosePiece(k.id),k.id===pieceId?'on':'',k.name);b.append(thumb(Pieces.get(k.id)),el('span',{textContent:k.name}));return b;}))]),
   el('label',{textContent:'Yours'}),m.length?el('div',{className:'pieces'},m.map((k,n)=>{const b=btn('',()=>choosePiece('my:'+n),'my:'+n===pieceId?'on':'',k.name);b.append(thumb(k),el('span',{textContent:k.name}));return b;})):el('p',{className:'small',textContent:'Select an area and press Keep as a piece to add your own here.'}),
   pieceId.startsWith('my:')&&btn('Forget this one',()=>{const l=mine();l.splice(+pieceId.slice(3),1);store.set(KEY+'-pieces',l);choosePiece('room');},'wide')].filter(Boolean);}
// a small picture of a piece: its floors, walls, doors and stairs, the highest storey on top
function thumb(p){const z=Math.max(3,Math.floor(46/Math.max(p.w,p.h))),c=el('canvas',{width:p.w*z+4,height:p.h*z+4}),q=c.getContext('2d');q.translate(2,2);p.storeys.forEach((o,k)=>{o.cells.forEach((v,i)=>{if(!v||!v.surface)return;const x=i%p.w*z,y=(i/p.w|0)*z;q.fillStyle=v.stair?'#d9c9ff':v.surface===2?'#3a78c0':v.surface===3?'#c4441c':v.surface===5?'#2a2438':['#5a4c40','#8a745c','#b89a78'][Math.min(k,2)];q.fillRect(x,y,z,z);});
    o.cells.forEach((v,i)=>{if(!v)return;const x=i%p.w*z,y=(i/p.w|0)*z;[...v.edges].forEach((e,d)=>{if(e==='.')return;q.fillStyle=e==='D'?'#e39a3b':e==='h'?'#6fd0a8':'#efe9fa';if(d===0)q.fillRect(x-1,y-1,z+2,2);if(d===2)q.fillRect(x-1,y+z-1,z+2,2);if(d===1)q.fillRect(x+z-1,y-1,2,z+2);if(d===3)q.fillRect(x-1,y-1,2,z+2);});});});return c;}
function areaPanel(){if(!area||area.s!==s)return [el('h2',{textContent:'Area'}),el('p',{className:'small',textContent:TOOLS.find(t=>t[0]==='area')[4]})];const a=area,each=f=>{for(const c of cellsOf(a))f(c.x,c.y,E.at(M,c.x,c.y));done();},lift=k=>()=>each((x,y,i)=>{if(st().surface[i])E.raise(M,s,x,y,k,opt.what==='ceiling');}),B=btn;
  return [el('h2',{textContent:(a.x1-a.x0+1)+' × '+(a.y1-a.y0+1)+' squares'}),el('div',{className:'grid2'},B('Copy',copy,'','Ctrl+C'),B('Turn',()=>changeArea(p=>E.turnPiece(p))),B('Mirror',()=>changeArea(p=>E.turnPiece(p,true))),B('Clear',()=>{wipe(a);done();},'','Delete')),
   M.storeys.length>1&&el('label',{},el('input',{type:'checkbox',checked:!!opt.all,onchange:e=>{opt.all=e.target.checked;}}),' Take the storeys above it too'),
   el('label',{textContent:'Height'}),el('div',{className:'grid2'},B('Up a step',lift(1)),B('Down a step',lift(-1)),B('Level it',()=>{const f=st().floor[E.at(M,a.x0,a.y0)]||0;each((x,y,i)=>{if(!st().surface[i])return;for(const k of ['corners','stair'])if(st()[k])delete st()[k][i];st().floor[i]=f;st().ceiling[i]=Math.max(st().ceiling[i],f+1);});})),
   el('label',{textContent:'Fill it with'}),el('div',{className:'chips'},M.surfaces.slice(0,24).map((q,k)=>k?el('button',{onclick:()=>each((x,y,i)=>{st().surface[i]=k;})},el('span',{className:'dot',css:'background:'+colour(M,k)}),pretty(q.name)):null)),
   el('label',{textContent:'Walls'}),el('div',{className:'grid2'},B('Round the outside',()=>{for(let x=a.x0;x<=a.x1;x++){E.setEdge(M,s,x,a.y0,0,'#');E.setEdge(M,s,x,a.y1,2,'#');}for(let y=a.y0;y<=a.y1;y++){E.setEdge(M,s,a.x0,y,3,'#');E.setEdge(M,s,a.x1,y,1,'#');}done();}),B('None inside',()=>{for(const c of cellsOf(a)){if(c.x<a.x1)E.setEdge(M,s,c.x,c.y,1,'.');if(c.y<a.y1)E.setEdge(M,s,c.x,c.y,2,'.');}done();})),
   B('Keep as a piece',()=>{const l=mine(),p=takeArea();p.name='Piece '+(l.length+1);l.push(p);if(store.set(KEY+'-pieces',l))toast('Kept. It is under Pieces, Yours.');else toast('This browser has no room to keep it.');},'wide')].filter(Boolean);}
function toolPanel(){const out=[];if(tool==='piece')return piecePanel();if(tool==='area')return areaPanel();if(tool==='draw')return DT.panel();
  if(sel&&sel.map===M.id&&sel.t){out.push(...thingPanel(sel.t));if(tool!=='thing')return out;}
  else if(sel&&sel.map===M.id&&tool==='look'&&ASC()){out.push(el('h2',{textContent:'Select'}),el('p',{className:'small',textContent:'Click a thing to change it, or drag it to move it. Rooms are changed with Draw.'}));return out;}
  else if(sel&&sel.map===M.id&&tool==='look'){const i=E.at(M,sel.x,sel.y),S=M.storeys[sel.s],sid=S.surface[i];out.push(el('h2',{textContent:'Square '+sel.x+', '+E.gameY(M,sel.y)}),field('Floor',choice(M.surfaces.map((q,k)=>[k,q.name]),sid,v=>{S.surface[i]=+v;done();})));
    if(adv&&sid)out.push(field('Floor height, in steps of '+M.step+' m',number(S.floor[i]||0,0,400,v=>{E.raise(M,sel.s,sel.x,sel.y,v-(S.floor[i]||0));done();})),field('Ceiling height, in the same steps',number(S.ceiling[i]||0,1,400,v=>{E.raise(M,sel.s,sel.x,sel.y,v-(S.ceiling[i]||0),true);done();})));
    out.push(el('div',{className:'row'},btn('Pick the whole room',()=>{const a=E.roomAt(M,sel.s,sel.x,sel.y);if(!a)return;tool='area';area={s:sel.s,x0:a.x0,y0:a.y0,x1:a.x1,y1:a.y1};sel=null;refresh();}),btn('Play from here',()=>play({map:M.id,storey:sel.s,x:sel.x,y:sel.y,facing:P.start.facing}))));return out;}
  const def=TOOLS.find(t=>t[0]===tool);if(tool!=='thing')out.push(el('h2',{textContent:def[1]}),el('p',{className:'small',textContent:def[4]}));
  if(['floor','room','stairs'].includes(tool)){out.push(el('label',{textContent:'What to put down'}),el('div',{className:'chips'},M.surfaces.map((q,k)=>k?el('button',{className:k===surf?'on':'',onclick:()=>{surf=k;refresh();}},el('span',{className:'dot',css:'background:'+colour(M,k)}),pretty(q.name.toLowerCase().replace(/\.3d$/,''))):null)));}
  if(tool==='thing'&&ASC()){out.push(el('h2',{textContent:'Place a thing'}));for(const [head,l] of ASCTHINGS)out.push(el('label',{textContent:head}),el('div',{className:'chips'},l.map(k=>{const b=btn(pretty(k),()=>{awho=k;refresh();},k===awho?'on':'');b.title=ASCHELP[k]||'';return b;})));
    out.push(el('p',{className:'small',textContent:pretty(awho)+': '+(ASCHELP[awho]||'')}),el('p',{className:'small',textContent:'Click inside a room to place it. Use Select to move it or change it.'}));return out;}
  if(tool==='thing'){out.push(el('h2',{textContent:'Place a thing'}),el('div',{className:'chips'},KINDS.map(k=>el('button',{className:k===kind?'on':'',onclick:()=>{kind=k;sel=null;refresh();}},el('span',{className:'dot',css:'background:'+LOOK[k][0]}),E.NAMES[k]))));
    if(['monster','spawner','prop'].includes(kind)){const l=kind==='prop'?E.creatures(art):E.foes(art);if(!l.includes(who))who=l[0]||'';out.push(el('label',{textContent:'Which one'}),el('div',{className:'chips'},l.map(k=>btn(pretty(k),()=>{who=k;refresh();},k===who?'on':''))));}}
  if(tool==='raise'||tool==='lower')out.push(el('label',{textContent:'What to move'}),el('div',{className:'chips'},[['floor','Floor'],['ceiling','Ceiling']].map(([k,t])=>btn(t,()=>{opt.what=k;refresh();},opt.what===k?'on':''))),el('p',{className:'small',textContent:'People can step up '+Math.floor(.65/M.step)+' steps at a time. Anything higher needs a slope.'}));
  return out;}
function mapPanel(){const set=(k,v)=>{M[k]=v;done();},pos=P.maps.indexOf(M),links=E.SIDES.map(d=>field(pretty(d)+' edge',choice([['','Closed'],...P.maps.filter(m=>m!==M).map(m=>[m.id,m.name])],M.links[d],v=>{const opp=E.SIDES[(E.SIDES.indexOf(d)+2)%4],was=P.maps.find(m=>m.id===M.links[d]);if(was&&was.links[opp]===M.id)was.links[opp]='';M.links[d]=v;const to=P.maps.find(m=>m.id===v);if(to)to.links[opp]=M.id;done();})));
  const w=number(M.size[0],4,64,()=>{}),h=number(M.size[1],4,64,()=>{});
  return [el('h2',{textContent:'The game'}),field('Name',words(P.name,v=>{P.name=v.trim()||'My adventure';done();})),field('Made by',words(P.author,v=>{P.author=v;done();})),
   el('h2',{textContent:'Maps'}),...P.maps.map(m=>el('button',{className:'item'+(m===M?' on':''),onclick:()=>goto(m)},m.name,el('span',{className:'co',textContent:m.size.join(' × ')}))),
   el('div',{className:'row'},btn('Add a map',()=>{const m=E.newMap('Map '+(P.maps.length+1));P.maps.push(m);M=m;s=0;sel=null;slices(true);fit();done();}),btn('Copy it',()=>{const m=E.clone(M);m.id=E.newMap('x',4,4).id;m.name=M.name+' copy';for(const d of E.SIDES)m.links[d]='';P.maps.splice(pos+1,0,m);M=m;sel=null;done();}),el('button',{textContent:'Delete it',disabled:P.maps.length<2,onclick:()=>{E.deleteMap(P,M.id);M=P.maps[Math.max(0,pos-1)];s=0;sel=null;slices(true);fit();done();toast('Map deleted. Undo brings it back.');}})),
   el('h2',{textContent:'This map'}),field('Name',words(M.name,v=>set('name',v.trim()||'Map'))),field('Look',choice([['dungeon','Dungeon (with a ceiling)'],['town','Town (open sky)'],['outdoor','Outdoors']],M.style,v=>set('style',v))),field('Walls',choice(WALLS.map((t,k)=>[k,t]),M.wall,v=>set('wall',+v))),
   el('label',{textContent:'Size: squares across and down'}),el('div',{className:'row'},w,h,el('button',{className:'fix',textContent:'Change',onclick:()=>{if(E.resize(P,M,+w.value,+h.value)){sel=null;slices();fit();done();}}})),el('p',{className:'small',textContent:'The bottom left corner stays where it is. Undo brings back anything cut off.'}),
   el('h2',{textContent:'Walking off the edge leads to'}),...links,...storeyPanel()];}
function storeyPanel(){const S=st();
  return [el('h2',{textContent:'This storey'}),field('Name',words(S.id,v=>{S.id=v.trim()||'storey';done();})),field('Height of its floor, in steps of '+(+M.step.toFixed(4))+' m',number(S.base||0,-9999,9999,v=>{S.base=v;slices(true);done();})),
   el('button',{className:'wide',textContent:'Delete this storey',disabled:M.storeys.length<2,onclick:()=>{E.deleteStorey(P,M,s);s=Math.max(0,s-1);sel=area=null;slices(true);done();toast('Storey deleted. Undo brings it back.');}})];}
function strip(){const top=M.storeys.length-1,add=below=>()=>{if(M.storeys.length>=E.TALL)return toast(E.FULL);s=E.addStorey(P,M,below?0:top,below);sel=area=null;slices(true);done();toast(below?'A storey was added underneath.':'An empty storey was added. The one below shows through.');};
  $('strip').replaceChildren(btn('+ Above',add(false),'add','Add a storey above'),...M.storeys.map((q,k)=>btn(pretty(q.id||'Storey '+k),()=>{s=k;sel=area=null;refresh();},k===s?'on':'','Work on this storey')).reverse(),btn('+ Below',add(true),'add','Add a storey below, for a cellar'));
  const a=$('above');a.style.display=s<top?'':'none';a.textContent=opt.above?'Hide the storeys above':'Show the storeys above';a.onclick=()=>{opt.above=!opt.above;refresh();};}
function listPanel(){const box=el('div'),fill=()=>{box.replaceChildren();const q=find.toLowerCase();let n=0;const kinds=[...KINDS,...new Set(M.storeys.flatMap(S=>S.things.map(t=>t.kind)).filter(k=>!KINDS.includes(k)))];
    for(const k of kinds){const rows=[];M.storeys.forEach((S,z)=>{for(const t of S.things)if(t.kind===k&&(!q||(titleOf(t)+' '+(t.note||'')+' '+k).toLowerCase().includes(q)))rows.push(el('button',{className:'item'+(sel&&sel.t===t?' on':''),onclick:()=>{s=z;sel={map:M.id,s:z,x:t.x,y:t.y,t};tab='tool';centre(t.x,t.y);refresh();}},el('span',{className:'dot',css:'background:'+lookOf(t)[0]}),titleOf(t)+(t.note?' ('+t.note.slice(0,30)+')':''),el('span',{className:'co',textContent:t.x+', '+E.gameY(M,t.y)})));});if(rows.length){n+=rows.length;box.append(el('h2',{textContent:(E.NAMES[k]||pretty(k))+' ('+rows.length+')'}),...rows);}}
    if(!n)box.append(el('p',{className:'small',textContent:q?'Nothing matches that.':'Nothing on this map yet. Use the Things tool to place something.'}));};
  const f=el('input',{placeholder:'Find a thing or a note',value:find,oninput:()=>{find=f.value;fill();}});fill();return [f,box];}
function checkPanel(){if(!issues.length)return [el('h2',{textContent:'All good'}),el('p',{className:'small',textContent:ASC()?'It has a start, a way to the end, and nothing the game does not know. Press Play to try it.':'Every square can be reached and nothing is out of place.'})];
  return [el('p',{className:'small',textContent:'Checked as you work. Red ones would go wrong in play; the others are worth a look.'}),...issues.slice(0,80).map(q=>{const m=P.maps.find(k=>k.id===q.map);return el('div',{className:'issue'+(q.bad?' bad':'')},(P.maps.length>1&&m?m.name+': ':'')+q.text,el('div',{className:'row'},m&&btn('Show me',()=>{if(m!==M)goto(m);s=Math.min(q.s||0,M.storeys.length-1);bad=new Set((q.cells||(q.x!=null?[E.at(m,q.x,q.y)]:[])).map(i=>s+':'+i));sel=q.x!=null?{map:m.id,s,x:q.x,y:q.y,t:null}:null;if(q.x!=null)centre(q.x,q.y);document.body.classList.remove('panel');refresh();}),q.fix&&btn(q.fixText,()=>{q.fix();sel=null;bad=new Set();done();},'go')));}),issues.length>80&&el('p',{className:'small',textContent:'And '+(issues.length-80)+' more.'})].filter(Boolean);}
function centre(x,y){const r=cv.getBoundingClientRect();if(flat()){const px=view.x+(x+.5)*view.z,py=view.y+(y+.5)*view.z;if(px<40||py<40||px>r.width-40||py>r.height-40){view.x=r.width/2-(x+.5)*view.z;view.y=r.height/2-(y+.5)*view.z;}}}
function hint(){const h=$('hint');h.classList.toggle('pick',!!pick);h.textContent=pick?pick.text+' Esc cancels.':(ASC()&&ASCHINT[tool]||TOOLS.find(t=>t[0]===tool)[4])+(three()?(tool==='pan'?' In 3D, drag turns the view.':' In 3D it works the same way; the right button turns the view.'):'');cv.style.cursor=pick?'cell':tool==='pan'?'grab':tool==='look'?'default':'crosshair';}
let checkT=0;function check(){checkT=0;try{issues=E.checkMaps(P,art);}catch(e){issues=[];console.error(e);}if(bad.size){const still=new Set(issues.flatMap(q=>q.cells&&q.map===M.id?q.cells.map(i=>q.s+':'+i):q.x!=null&&q.map===M.id?[q.s+':'+E.at(M,q.x,q.y)]:[]));bad=new Set([...bad].filter(k=>still.has(k)));draw();if(three())solid();}label();if(tab==='check')panel();}
function label(){const b=document.querySelector('[data-t=check]');b.textContent='Check'+(issues.length?' '+issues.length:'');b.style.color=issues.some(q=>q.bad)?'var(--bad)':'';}
function panel(){const p=$('panel'),top=p.scrollTop,was=p.dataset.t;p.replaceChildren(...(tab==='map'?mapPanel():tab==='list'?listPanel():tab==='check'?checkPanel():toolPanel()));p.dataset.t=tab;p.scrollTop=was===tab?top:0;document.querySelectorAll('[data-t]').forEach(b=>b.tagName==='BUTTON'&&b.classList.toggle('on',b.dataset.t===tab));}
function refresh(){if(!P)return;if(ASC()&&GRIDONLY.has(tool))tool='draw';document.body.classList.toggle('asc',ASC());$('playb').title=ASC()?'Play this map in Ascension, in a new tab (P)':'Walk through it from the start (P)';document.body.classList.toggle('adv',adv);$('advb').classList.toggle('on',adv);slices();$('gname').textContent=P.name+(P.maps.length>1?': '+M.name:'');$('undo').disabled=!hist.canUndo;$('redo').disabled=!hist.canRedo;
  document.querySelectorAll('#tools button').forEach(b=>{const d=TOOLS.find(t=>t[0]===b.dataset.tool);b.style.display=d[5]&&!adv?'none':'';b.classList.toggle('on',b.dataset.tool===tool);b.setAttribute('aria-pressed',b.dataset.tool===tool);});document.querySelectorAll('#tools .cap').forEach(q=>{q.style.display=q.dataset.adv&&!adv?'none':'';});
  strip();
  hint();panel();clearTimeout(checkT);checkT=setTimeout(check,200);draw();if(three()){solid();look();}}
function setTool(t){if(ASC()&&GRIDONLY.has(t))return toast('That tool is for grid maps. On this map, Draw makes the rooms.');DT.reset();if(TOOLS.find(q=>q[0]===t)[5]&&!adv)setAdv(true);if(t!==tool){sel=t==='look'?sel:null;if(t!=='area')area=null;}G=null;tool=t;tab='tool';endPick();refresh();}
function setAdv(v){adv=v;store.set(KEY+':advanced',v);if(!v&&TOOLS.find(q=>q[0]===tool)[5])tool='look';refresh();}
TOOLS.forEach(([id,name,key,d,,a,group],i)=>{if(!i||TOOLS[i-1][6]!==group){const c=el('span',{className:'cap',textContent:group});if(a)c.dataset.adv='1';if(TOOLS.filter(q=>q[6]===group).every(q=>GRIDONLY.has(q[0])))c.dataset.grid='1';$('tools').append(c);}const b=el('button',{title:name+' ('+key+')',onclick:()=>setTool(id)});b.dataset.tool=id;if(GRIDONLY.has(id))b.dataset.grid='1';b.innerHTML=svg(d);b.append(el('span',{textContent:name}));$('tools').append(b);});

// ---------- files ----------
const pad2=n=>String(n).padStart(2,'0'),when=t=>{const d=new Date(t);return d.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' '+pad2(d.getHours())+':'+pad2(d.getMinutes());},safe=n=>String(n).replace(/[^\w.-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'game';
function hand(blob,name){const a=el('a',{href:URL.createObjectURL(blob),download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
function say(title,list,extra){$('rtitle').textContent=title;const l=n=>el('li',{className:n.bad?'bad':'',textContent:(n.f?n.f+(n.l?', line '+n.l:'')+': ':'')+n.m});$('rbody').replaceChildren(...(extra?[el('p',{textContent:extra})]:[]),el('ul',{},list.map(l)));$('report').style.display='flex';}
function openFiles(files){const l=E.checkGame(files,art),b=l.filter(q=>q.bad);if(b.length)return say('This game did not open',l,b.length+(b.length===1?' problem needs':' problems need')+' fixing first.');
  let p;try{p=E.importFiles(files);}catch(e){return say('This game did not open',[{bad:true,m:e.message}]);}openGame(p,true);if(l.length)say('The game opened, with notes',l);else toast('Opened '+p.name+'.');}
async function openFile(f){try{if(/\.json$/i.test(f.name)){openGame(E.gameOfMap(JSON.parse(await f.text())),true);toast('Opened '+P.name+'.');}else openFiles(await E.readZip(await f.arrayBuffer()));}catch(e){say('That file did not open',[{bad:true,m:e.message}]);}}
const DEMOS=[['../ascension/maps/cinderfall.json','Cinderfall','Ascension\'s show map: drawn rooms, lifts, crushers, doors and triggers','dungeon',true],['roa2.json','A town by the river','42 × 41, from a Realms of Arkania layout','town'],['xeen.json','Open country','32 × 32, from a World of Xeen layout','outdoor'],['thunder.json','A dungeon with heights','64 × 64, from a Thunderscape layout']];
// these three were converted at one metre a square with low ceilings: twice the size, and room to stand in
function roomy(j){j.grid=2;j.step*=2;for(const S of j.storeys)S.ceiling=S.ceiling.map((c,i)=>Math.max(c||0,Math.max(S.floor[i]||0,...((S.corners||{})[i]||[]))+5));}
function showFiles(){saveNow();const mine=$('mine'),rows=[];
  const seen=new Set();for(const k of store.keys()){if(!k.startsWith(KEY+':')||[KEY+':last',KEY+':advanced',KEY+':view'].includes(k))continue;const q=store.get(k);if(!q||!q.game||!Array.isArray(q.game.maps))continue;seen.add(q.game.id);rows.push([q.saved||0,q.game.name,q.game.maps.length,()=>openGame(q.game,true),()=>{store.del(k);if(P&&P.id===q.game.id)changed=false;}]);}
  const old=store.get(OLD)||{};for(const id in old)if(!seen.has(id)&&old[id]&&Array.isArray(old[id].maps))rows.push([0,old[id].name+' (from the older map builder)',old[id].maps.length,()=>{try{openGame(E.fromOld(old[id]),true);}catch(e){toast('That game could not be opened: '+e.message);}},null]);
  rows.sort((a,b)=>b[0]-a[0]);mine.replaceChildren(...(rows.length?rows.map(([t,n,c,go,del])=>{const r=el('div',{className:'row'},el('button',{className:'item',css:'margin:0',onclick:go},n,el('span',{className:'co',textContent:c+(c===1?' map':' maps')+(t?', '+when(t):'')})));if(del){const b=el('button',{className:'fix',textContent:'Delete',onclick:()=>{if(b.textContent==='Delete'){b.textContent='Really delete?';setTimeout(()=>{b.textContent='Delete';},3000);}else{del();showFiles();}}});r.append(b);}return r;}):[el('p',{className:'small',textContent:'None yet. They appear here once you change something.'})]));
  $('exp').disabled=$('expj').disabled=!P;$('filebox').style.display='flex';}
$('demos').append(...DEMOS.map(([f,n,d,look,asis])=>el('button',{onclick:()=>fetch(f).then(r=>r.json()).then(j=>{if(!asis)roomy(j);const p=E.gameOfMap(j);p.name=p.maps[0].name=n;p.maps[0].style=look||'dungeon';openGame(p);}).catch(e=>toast('It did not load: '+e.message))},el('b',{textContent:n}),el('span',{textContent:d}))));
// ---------- maps out of the games people own ----------
const READERS=['../lib/text.js','../import/iso.js','../xeen/xeen.js','../thunder/thunder.js','../roa2/roa2text.js','../roa2/roa2.js','../underworld/uw.js','../import/doom/wad.js','../import/doom/wadmesh.js','games.js'];let ready=null;
const loadReaders=()=>ready||(ready=READERS.reduce((p,u)=>p.then(()=>new Promise((ok,no)=>{const t=el('script',{src:u});t.onload=ok;t.onerror=()=>no(new Error(u+' did not load'));document.head.append(t);})),Promise.resolve()).catch(e=>{ready=null;throw e;}));
async function readGames(list){const files=[...list].map(f=>({path:f.webkitRelativePath||f.name,blob:f}));if(!files.length)return;toast('Reading the game files...');
  try{await loadReaders();const {games,notes}=await RabGames.open(files,window);if(!games.length)return say('No maps were found',notes.map(m=>({bad:true,m})),'Pick the folder of World of Xeen, Star Trail, Thunderscape or Ultima Underworld, or a Doom-engine .wad file. For Thunderscape and Underworld, game.gog alone is enough.');pickMaps(games);}catch(e){say('Those files could not be read',[{bad:true,m:e.message}]);}}
function pickMaps(games){$('rtitle').textContent='Pick a map';const open=async(g,keys)=>{toast('Opening...');try{const p=await g.load(keys);if(keys.length===1)p.name=g.title+': '+p.maps[0].name;$('report').style.display='none';openGame(p,true);if(!adv&&M.storeys.length>1)setAdv(true);}catch(e){say('That map did not open',[{bad:true,m:e.message}]);}};
  const list=el('div'),q=el('input',{placeholder:'Find a map',oninput:()=>fill()});function fill(){const t=q.value.toLowerCase();list.replaceChildren(...games.flatMap(g=>[el('h2',{textContent:g.title}),...[...new Set(g.maps.map(m=>m.group))].flatMap(k=>{const l=g.maps.filter(m=>m.group===k&&(!t||m.name.toLowerCase().includes(t)));return l.length?[el('div',{className:'row'},el('label',{textContent:k}),el('button',{className:'fix',textContent:l.length===1?'Open it':'Open all '+l.length,onclick:()=>open(g,l.map(m=>m.key))})),el('div',{className:'chips'},l.map(m=>btn(m.name,()=>open(g,[m.key]))))]:[];})]));}fill();
  $('rbody').replaceChildren(el('p',{className:'small',textContent:'Read on this device only; nothing is sent anywhere. Open several together to follow the stairs between them. These maps belong to the people who made the games, so keep them to yourself.'}),q,list);$('filebox').style.display='none';$('report').style.display='flex';}
$('gamesb').onclick=()=>$('gamedir').click();$('gamesf').onclick=()=>$('gamefile').click();for(const k of ['gamedir','gamefile'])$(k).onchange=()=>{const l=[...$(k).files];$(k).value='';readGames(l);};
$('files').onclick=showFiles;$('newp').onclick=()=>{openGame(E.newGame());setTool('room');};
/* a new map for Ascension: nothing on it yet, sized and stepped the way the game counts, and straight into Draw */
if($('newa'))$('newa').onclick=()=>{const p=E.newGame(64,48),m=p.maps[0];p.name='My Ascension map';m.name='First map';m.game='ascension';m.grid=2;m.step=.25;m.style='dungeon';m.walk={climb:.76,head:1.75,low:.4,high:1.75};
  for(let y=0;y<m.size[1];y++)for(let x=0;x<m.size[0];x++)E.clearSquare(m,0,x,y);
  for(const [i,name,color] of [[1,'Brick floor','#8a4a34'],[2,'Carved stone','#7d7468'],[4,'Ash','#6a6660']])if(m.surfaces[i]){m.surfaces[i].name=name;m.surfaces[i].color=color;}m.surfaces.push({id:m.surfaces.length,name:'Iron plate',blocks:false,color:'#4a4a52'});   /* the floors Ascension has pictures for */
  p.start={map:m.id,storey:0,x:0,y:0,facing:'east'};openGame(p);tool='draw';tab='tool';DT.reset();DT.mode='draw';DT.heights(0,14);fit();refresh();};
$('sample').onclick=async()=>{try{const d='../builder/samples/kilnworks-road/',l=await (await fetch(d+'files.json')).json(),f={};await Promise.all(l.map(async n=>{f[n]=await (await fetch(d+n)).text();}));openFiles(f);changed=false;clearTimeout(saveT);}catch(e){toast('The sample did not load: '+e.message);}};
$('impb').onclick=()=>$('imp').click();$('imp').onchange=()=>{const f=$('imp').files[0];$('imp').value='';if(f)openFile(f);};
$('exp').onclick=()=>{hand(E.makeZip(E.exportFiles(P)),safe(P.name)+'.zip');};$('expj').onclick=()=>hand(new Blob([JSON.stringify(E.mapFile(P,M))],{type:'application/json'}),safe(M.name)+'.json');
document.querySelectorAll('[data-shut]').forEach(b=>b.onclick=()=>{b.closest('.veil').style.display='none';});
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files[0];if(f&&!playing())openFile(f);});

// ---------- test play ----------
let R=null;const playing=()=>$('play').style.display==='block';
function ask(text,yesno,answer){const box=$('msg'),b=box.querySelector('.b');box.querySelector('.t').textContent=text;const end=v=>{box.style.display='none';answer(v);};b.replaceChildren(...(yesno?[btn('Yes',()=>end(true),'go'),btn('No',()=>end(false))]:[btn('OK',()=>end(true),'go')]));box.style.display='block';b.firstChild.focus();}
function play(at){const m=P.maps.find(q=>q.id===at.map);if(!m||!m.storeys[at.storey||0]||(E.solid(m,at.storey||0,at.x,at.y)&&E.drawnAt(m,at.x,at.y,at)<0))return toast('The start is inside rock or on nothing. Use the Start tool to move it.');saveNow();$('toast').style.display='none';if(O)O.stop();$('play').style.display='block';$('msg').style.display='none';
  try{R=R||RabPlay.create({parent:$('play'),game:()=>P,art:()=>art,artBase:ART,colour,ask,onWhere:t=>{$('where').textContent=t;}});R.light(litNow());showLight();R.begin(at);$('how').style.display='block';clearTimeout(play.t);play.t=setTimeout(()=>{$('how').style.display='none';},14000);mini();}catch(e){$('play').style.display='none';toast(e.message);}}
// a small map while playing: this storey, and where you are
function mini(){if(!playing()||!R)return;clearTimeout(mini.t);mini.t=setTimeout(mini,90);const a=R.at,m=a.map;if(!m)return;const k=$('mini'),q=k.getContext('2d'),[w,h]=m.size,D=k.width,z=Math.max(D/Math.max(w,h),D/22),ox=D/Math.max(w,h)>=D/22?(D-w*z)/2:D/2-a.x*z,oy=D/Math.max(w,h)>=D/22?(D-h*z)/2:D/2-a.y*z,S=m.storeys[a.storey];mini.at=[ox,oy,z];q.fillStyle='#0e0c15';q.fillRect(0,0,D,D);
  if(Dr&&Dr.has(m)){const Pn=m.drawn.points;for(const r of m.drawn.rooms){q.beginPath();for(const l of Dr.loopsOf(r)){l.forEach((i,n)=>q[n?'lineTo':'moveTo'](ox+Pn[i][0]*z,oy+Pn[i][1]*z));q.closePath();}q.fillStyle=colour(m,r.surface)||'#777';q.fill('evenodd');}q.strokeStyle='#e9e3f5';q.lineWidth=1;const Sd=Dr.sides(m);q.beginPath();for(const e of Sd.list)if(Sd.kind(e.a,e.b)==='wall'){q.moveTo(ox+Pn[e.a][0]*z,oy+Pn[e.a][1]*z);q.lineTo(ox+Pn[e.b][0]*z,oy+Pn[e.b][1]*z);}q.stroke();}
  for(let i=0;i<w*h;i++){const x=i%w,y=i/w|0,X=ox+x*z,Y=oy+y*z;if(X<-z||Y<-z||X>D||Y>D)continue;if(S.surface[i]){q.fillStyle=S.stair&&S.stair[i]?'#d9c9ff':colour(m,S.surface[i]);q.fillRect(X,Y,z+.5,z+.5);if(S.stair&&S.stair[i]){q.fillStyle='#4a3a78';const d=S.stair[i]-1;for(let n=1;n<4;n++)d%2?q.fillRect(X+z*n/4,Y,1.5,z):q.fillRect(X,Y+z*n/4,z,1.5);}}
    for(const d of [0,3,1,2]){const e=S.edges[i][d];if(e==='.')continue;q.fillStyle=e==='D'?'#e39a3b':e==='G'?'#f0604c':e==='h'?'#6fd0a8':'#efe9fa';if(d===0)q.fillRect(X-1,Y-1,z+2,2);if(d===2)q.fillRect(X-1,Y+z-1,z+2,2);if(d===1)q.fillRect(X+z-1,Y-1,2,z+2);if(d===3)q.fillRect(X-1,Y-1,2,z+2);}}
  for(const t of S.things){if(t.kind==='event')continue;q.fillStyle=lookOf(t)[0];q.beginPath();q.arc(ox+(t.x+.5)*z,oy+(t.y+.5)*z,Math.max(2,z*.2),0,7);q.fill();}
  q.save();q.translate(ox+a.x*z,oy+a.y*z);q.rotate(a.a);q.fillStyle='#78f09a';q.strokeStyle='#0b2414';q.lineWidth=1.5;q.beginPath();q.moveTo(0,-9);q.lineTo(7,8);q.lineTo(0,4);q.lineTo(-7,8);q.closePath();q.fill();q.stroke();q.restore();}
$('mini').onclick=e=>{if(!R||!mini.at)return;const k=$('mini'),b=k.getBoundingClientRect(),[ox,oy,z]=mini.at,x=Math.floor(((e.clientX-b.left)*k.width/b.width-ox)/z),y=Math.floor(((e.clientY-b.top)*k.height/b.height-oy)/z);if(!R.walkTo(x,y))toast('There is no way to that spot from here.');};
const litNow=()=>{try{return localStorage.getItem('rabblings-editor:light')==='1';}catch(e){return false;}},showLight=()=>{const v=!!(R&&R.lit);$('lightb').setAttribute('aria-pressed',v);$('lightb').textContent=v?'Light: real':'Light: plain';};
$('lightb').onclick=()=>{if(!R)return;const v=R.light(!R.lit);try{localStorage.setItem('rabblings-editor:light',v?'1':'0');}catch(e){}showLight();$('lightb').blur();};
function leave(){if(R)R.stop();$('msg').style.display='none';$('play').style.display='none';refresh();}
$('playb').onclick=()=>ASC()?playAscension():play(P.start);$('back').onclick=leave;$('padbtn').onclick=()=>{RabPad.openSetup();$('padbtn').blur();};
document.querySelectorAll('#touch button').forEach(b=>{const k=b.dataset.k,f=v=>e=>{e.preventDefault();if(R)R.key(k,v);};b.addEventListener('pointerdown',f(true));for(const n of ['pointerup','pointercancel','pointerleave'])b.addEventListener(n,f(false));});
{let q=null;const p=$('play');p.addEventListener('pointerdown',e=>{if(e.target.tagName==='CANVAS')q=e.clientX;});addEventListener('pointermove',e=>{if(q!=null&&playing()){R.turn((e.clientX-q)*.006);q=e.clientX;}});addEventListener('pointerup',()=>{q=null;});}
RabPad.setup({game:'builder',title:'Test play',menus:['#play #msg'],touch:{sel:'#touch',display:'flex'},look:dx=>{if(!R||!playing())return false;R.turn(dx);},active:playing,
 actions:[{id:'fwd',label:'Move forward',key:'KeyW',pad:['a1-','b12']},{id:'back2',label:'Move back',key:'KeyS',pad:['a1+','b13']},{id:'left',label:'Step left',key:'KeyA',pad:['a0-']},{id:'right',label:'Step right',key:'KeyD',pad:['a0+']},{id:'turnL',label:'Turn left',key:'KeyQ',pad:['b14']},{id:'turnR',label:'Turn right',key:'KeyE',pad:['b15']},{id:'leave',label:'Back to the editor',click:'#back',pad:['b9']}]});

// ---------- keys and the rest ----------
let space=false;const typing=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName||'');
addEventListener('keydown',e=>{if(playing()){if(e.code==='Escape'){if($('msg').style.display==='block')$('msg').querySelector('.b').lastChild.click();else leave();e.preventDefault();}else if(e.code==='KeyL'&&!e.repeat)$('lightb').click();else if(R){R.key(e.code,true);if(/^Arrow/.test(e.code))e.preventDefault();}return;}
  const veil=[...document.querySelectorAll('.veil')].reverse().find(v=>v.style.display==='flex');if(veil){if(e.key==='Escape'&&P)veil.style.display='none';return;}if(typing(e))return;const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){if(k==='c'&&area){e.preventDefault();copy();}else if(k==='x'&&area){e.preventDefault();const a=area;copy();wipe(a);area=null;done();}else if(k==='v'&&pieceId==='copy'){e.preventDefault();setTool('piece');}else if(k==='z'){e.preventDefault();e.shiftKey?redo():undo();}else if(k==='y'){e.preventDefault();redo();}else if(k==='s'){e.preventDefault();$('exp').click();}return;}if(e.altKey)return;
  if(tool==='draw'&&!pick&&DT.key(k)){e.preventDefault();return;}
  if(k===' '){if(e.target.tagName!=='BUTTON'){space=true;e.preventDefault();}}else if(k==='escape'){if(pick)endPick();else if(sel||area){sel=area=null;refresh();}else setTool('look');draw();}else if(k==='delete'||k==='backspace'){if(area&&tool==='area'){wipe(area);done();}else removeSel();}else if(tool==='piece'&&(k==='r'||k==='m'))spin(k==='m');else if(k==='pageup')goto(M,Math.min(M.storeys.length-1,s+1));else if(k==='pagedown')goto(M,Math.max(0,s-1));else if(k==='p')$('playb').click();else if(k==='1'||k==='2'||k==='3')setView(['plan','both','3d'][k-1]);else if(k==='0')fit();else if(k==='+'||k==='=')zoomAt(1.2);else if(k==='-')zoomAt(1/1.2);
  else if(/^arrow/.test(k)&&flat()){e.preventDefault();const n=60;view.x+=k==='arrowleft'?n:k==='arrowright'?-n:0;view.y+=k==='arrowup'?n:k==='arrowdown'?-n:0;draw();}else{const t=TOOLS.find(q=>q[2].toLowerCase()===k);if(t)setTool(t[0]);}});
addEventListener('keyup',e=>{if(e.key===' ')space=false;if(R)R.key(e.code,false);});addEventListener('blur',()=>{space=false;if(R)R.clear();});
$('undo').onclick=undo;$('redo').onclick=redo;$('v2').onclick=()=>setView('plan');$('vb').onclick=()=>setView('both');$('v3').onclick=()=>setView('3d');$('advb').onclick=()=>setAdv(!adv);$('zin').onclick=()=>zoomAt(1.25);$('zout').onclick=()=>zoomAt(.8);$('zfit').onclick=fit;
$('more').onclick=()=>document.body.classList.toggle('panel');$('shut').onclick=()=>document.body.classList.remove('panel');document.querySelectorAll('#tabs [data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;if(tab!=='check')bad=new Set();panel();draw();if(three())solid();});
if(window.ResizeObserver)new ResizeObserver(()=>{if(three()&&O)O.V.fit();draw();}).observe($('stage'));

// ---------- start: carry on where they left off ----------
{const last=store.get(KEY+':last'),q=last&&store.get(KEY+':'+last),old=store.get(OLD),oid=(()=>{try{return localStorage.getItem(OLD+':last');}catch(e){return null;}})();let ok=false;
 try{if(q&&q.game){openGame(q.game);ok=true;}else if(old&&old[oid]){openGame(E.fromOld(old[oid]),true);ok=true;}}catch(e){console.error(e);}if(!ok){openGame(E.newGame());showFiles();}changed=false;clearTimeout(saveT);if(ok&&!q)saveSoon();}
{const v=store.get(KEY+':view'),wide=innerWidth>1000;setView(v&&(wide||v!=='both')?v:wide?'both':'plan');}
window.editor={get draw(){return DT;},get game(){return P;},get map(){return M;},get storey(){return s;},get tool(){return tool;},get selected(){return sel;},get issues(){return issues;},get view(){return view;},get player(){return R;},get orbit(){return O;},get area(){return area;},readGames,setStorey(k){goto(M,k);},get mode(){return mode;},get piece(){return piece;},setTool,setView,setAdv,openGame,openFiles,play,undo,redo};
})();
