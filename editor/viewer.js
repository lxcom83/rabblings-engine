'use strict';
const THREE=window.THREE;
let MAP=null, dirty=false, cur=0;              // cur = active storey index
const el=id=>document.getElementById(id);
const layers={surface:true,walls:true,things:true,events:false,heights:false,grid:true};
let paintCeil=false, heightsDirty=false;
let mode='plan', tool='move', paintSurf=1, hover=null;
let hiLite=true;                               // highlight the top shown level
let selThing=null;                             // object-browser selection (a thing/event on the active storey)
let walkStart=null;                            // {x,y,s} square the walkthrough starts from
let checkSet=new Set();
// level slicer — now stack-wide: slices by ABSOLUTE height (storey.base + cell height) across all storeys
let levels=[], bandLo=-1e9, bandHi=1e9, idxLo=0, idxHi=0, slDrag=null, sliceBy='floor';
const cellH=(s,i)=>(sliceBy==='ceiling'?s.ceiling[i]:s.floor[i])||0;
const absH=(s,i)=>(s.base||0)+cellH(s,i);
const inBand=(s,i)=>{if(tool==='raise'||tool==='lower'||tool==='slope')return true;const v=absH(s,i);return v>=bandLo-1e-6&&v<=bandHi+1e-6;};
const active=()=>MAP.storeys[cur];
// the storey directly below the active one (largest base less than active.base) — drawn as a ghost
function belowStorey(){const st=active(),b=(st.base||0);let r=null;for(const s of MAP.storeys){if(s===st)continue;const sb=(s.base||0);if(sb<b&&(!r||sb>(r.base||0)))r=s;}return r;}

// ---- thing styling ----
const THING={ start:{c:'#ff5a4a',r:0.44}, monster:{c:'#ff8a3a',r:0.42}, door:{c:'#c08a3a',r:0.3},
  prop:{c:'#7cdc8c',r:0.22}, place:{c:'#ffd860',r:0.34}, event:{c:'#a877e8',r:0.26} };
const kindOf=t=>THING[t.kind]?t.kind:'prop';
const isEvent=t=>t.kind==='event';

// ---- surface colours ----
function hsl(h,s,l){return `hsl(${h},${s}%,${l}%)`;}
function surfColor(sid){ if(sid===0)return null; const s=MAP.surfaces[sid]; if(!s)return null; const n=(s.name||'').toUpperCase();
  if(/WAT|BRUN|BUOY|RIVER|SEA|WELL|DWATER|SEWER/.test(n))return '#3f6fa0';
  if(/TREE|BUSH|GARD|HERB|GRASS/.test(n))return '#5f9158';
  if(/LAVA|SCORCH|KILN/.test(n))return '#b4502a';
  if(/WALL|HOUS|BLOCK|PALIS|TOWER|GATE|DOOR|HAUS/.test(n))return hsl((sid*47)%360,12,52);
  if(s.blocks)return hsl((sid*47)%360,14,58);
  return hsl(34+(sid*53)%46,30,70); }

// ---------------- PLAN VIEW ----------------
const pc=el('plan'),px=pc.getContext('2d');
let view={s:14,ox:40,oy:60},drag=null,painting=false,lastCell=-1;
function drawPlan(){ if(!MAP)return; const [w,h]=MAP.size,st=active(),s=view.s;
  pc.width=pc.clientWidth;pc.height=pc.clientHeight; px.fillStyle='#1b1e26';px.fillRect(0,0,pc.width,pc.height);
  px.save();px.translate(view.ox,view.oy);
  // ghost of the storey below, so you can line a balcony up with the hall beneath it
  const gh=MAP.storeys.length>1?belowStorey():null;
  if(gh){px.globalAlpha=0.16;px.fillStyle='#9fb4d8';for(let i=0;i<gh.surface.length;i++){if(!gh.surface[i])continue;const x=i%w,y=(i/w|0);px.fillRect(x*s,y*s,s,s);}px.globalAlpha=1;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x; if(!inBand(st,i))continue; const c=surfColor(st.surface[i]);
    if(layers.surface&&c){px.fillStyle=c;px.fillRect(x*s,y*s,s,s);}}
  if(checkSet.size){px.fillStyle='rgba(255,90,74,.42)';for(const i of checkSet){if(!inBand(st,i))continue;const x=i%w,y=(i/w|0);px.fillRect(x*s,y*s,s,s);}}
  // highlight the top shown level so it stands out from the ones below
  if(hiLite&&layers.surface&&levels.length>1){px.save();px.fillStyle='rgba(255,216,96,.15)';px.strokeStyle='#ffd860';px.lineWidth=2;
    for(let i=0;i<st.surface.length;i++){if(!st.surface[i]||!inBand(st,i))continue;if(Math.abs(absH(st,i)-bandHi)>1e-6)continue;const x=i%w,y=(i/w|0);px.fillRect(x*s,y*s,s,s);px.strokeRect(x*s+1,y*s+1,s-2,s-2);}px.restore();}
  if(layers.grid){px.strokeStyle='rgba(255,255,255,.05)';px.lineWidth=1;px.beginPath();
    for(let x=0;x<=w;x++){px.moveTo(x*s,0);px.lineTo(x*s,h*s);}for(let y=0;y<=h;y++){px.moveTo(0,y*s);px.lineTo(w*s,y*s);}px.stroke();}
  if(layers.walls){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const e=st.edges[y*w+x];if(!inBand(st,y*w+x))continue;
    const X=x*s,Y=y*s;const seg=(c,x1,y1,x2,y2)=>{if(c==='.')return;px.setLineDash(c==='h'?[3,3]:[]);px.strokeStyle=c==='D'?'#c08a3a':c==='h'?'#6fb89a':'#c9d2e2';px.lineWidth=c==='D'?3:2.2;px.beginPath();px.moveTo(x1,y1);px.lineTo(x2,y2);px.stroke();px.setLineDash([]);};
    if(e!=='....'){seg(e[0],X,Y,X+s,Y);seg(e[1],X+s,Y,X+s,Y+s);seg(e[2],X,Y+s,X+s,Y+s);seg(e[3],X,Y,X,Y+s);}
    const dg=st.diag&&st.diag[y*w+x];if(dg){px.setLineDash([]);px.strokeStyle='#c9d2e2';px.lineWidth=2.4;px.beginPath();if(dg==='/'){px.moveTo(X,Y+s);px.lineTo(X+s,Y);}else{px.moveTo(X,Y);px.lineTo(X+s,Y+s);}px.stroke();}}}
  for(const t of st.things){ const ev=isEvent(t); if(ev?!layers.events:!layers.things)continue; if(!inBand(st,t.y*w+t.x))continue;
    const k=kindOf(t),s2=THING[k],X=t.x*s+s/2,Y=t.y*s+s/2;
    px.fillStyle=s2.c;px.beginPath();px.arc(X,Y,Math.max(2,s*s2.r),0,7);px.fill();
    if(t.kind==='start'){const a=(t.angle||0)*Math.PI/180,dx=Math.sin(a)*s*0.6,dy=-Math.cos(a)*s*0.6;px.strokeStyle=s2.c;px.lineWidth=2;px.beginPath();px.moveTo(X,Y);px.lineTo(X+dx,Y+dy);px.stroke();}
    if(t.kind==='place'&&s>=12){px.fillStyle='#ffe';px.font=Math.round(s*0.7)+'px system-ui';px.fillText(t.name||'',X+s*0.5,Y+s*0.3);} }
  if((layers.heights||tool==='raise'||tool==='lower')&&s>=11){px.font='bold '+Math.round(s*0.4)+'px system-ui';px.textAlign='center';px.textBaseline='middle';
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!st.surface[i]||!inBand(st,i))continue;const fz=st.floor[i]||0;
      px.fillStyle='rgba(16,19,26,.85)';px.fillText(String(fz),x*s+s/2+0.6,y*s+s/2+0.6);px.fillStyle='#fff';px.fillText(String(fz),x*s+s/2,y*s+s/2);}
    px.textAlign='left';px.textBaseline='alphabetic';}
  if(st.corners&&(layers.heights||tool==='slope')){const CP=[[0.15,0.15],[0.85,0.15],[0.85,0.85],[0.15,0.85]];
    for(const k in st.corners){const cn=st.corners[k];if(!cn)continue;const i=+k;if(!inBand(st,i))continue;const x=i%w,y=(i/w|0);
      let mn=0,mx=0;for(let q=1;q<4;q++){if(cn[q]<cn[mn])mn=q;if(cn[q]>cn[mx])mx=q;}
      const a=CP[mn],b=CP[mx];px.strokeStyle='#4ad6ff';px.lineWidth=2;px.beginPath();px.moveTo((x+a[0])*s,(y+a[1])*s);px.lineTo((x+b[0])*s,(y+b[1])*s);px.stroke();
      px.fillStyle='#4ad6ff';px.beginPath();px.arc((x+b[0])*s,(y+b[1])*s,Math.max(1.5,s*0.12),0,7);px.fill();}}
  if(hover&&tool!=='move'){px.strokeStyle='#fff';px.lineWidth=1.5;px.strokeRect(hover.x*s+0.5,hover.y*s+0.5,s-1,s-1);
    if((tool==='wall'||tool==='door')&&hover.edge>=0){const X=hover.x*s,Y=hover.y*s;px.strokeStyle='#ffe15a';px.lineWidth=3;px.beginPath();
      const E=[[X,Y,X+s,Y],[X+s,Y,X+s,Y+s],[X,Y+s,X+s,Y+s],[X,Y,X,Y+s]][hover.edge];px.moveTo(E[0],E[1]);px.lineTo(E[2],E[3]);px.stroke();}}
  // object-browser selection ring
  if(selThing&&st.things.includes(selThing)){const X=selThing.x*s+s/2,Y=selThing.y*s+s/2;
    px.strokeStyle='#ffe15a';px.lineWidth=2.5;px.beginPath();px.arc(X,Y,Math.max(6,s*0.72),0,7);px.stroke();
    px.strokeStyle='rgba(255,225,90,.45)';px.lineWidth=1;px.strokeRect(selThing.x*s+0.5,selThing.y*s+0.5,s-1,s-1);}
  // walkthrough start marker
  if(walkStart&&walkStart.s===cur){const X=walkStart.x*s+s/2,Y=walkStart.y*s+s/2;px.strokeStyle='#c77dff';px.lineWidth=2.5;
    px.beginPath();px.arc(X,Y,Math.max(5,s*0.4),0,7);px.stroke();px.beginPath();px.moveTo(X-s*0.55,Y);px.lineTo(X+s*0.55,Y);px.moveTo(X,Y-s*0.55);px.lineTo(X,Y+s*0.55);px.stroke();}
  px.restore(); }

function screenToCell(e){ const r=pc.getBoundingClientRect(),gx=(e.clientX-r.left-view.ox)/view.s,gy=(e.clientY-r.top-view.oy)/view.s;
  const x=Math.floor(gx),y=Math.floor(gy),[w,h]=MAP.size; if(x<0||y<0||x>=w||y>=h)return null;
  const fx=gx-x,fy=gy-y,d=[fy,1-fx,1-fy,fx],edge=d.indexOf(Math.min(...d)); return {x,y,fx,fy,edge}; }

function applyTool(cell){ if(!cell)return; const [w,h]=MAP.size,st=active(),i=cell.y*w+cell.x; checkSet.clear();
  if(tool==='floor'){ st.surface[i]=paintSurf; }
  else if(tool==='erase'){ st.surface[i]=0; st.edges[i]='....'; st.things=st.things.filter(t=>!(t.x===cell.x&&t.y===cell.y)); if(st.corners)delete st.corners[i]; if(st.diag)delete st.diag[i]; }
  else if(tool==='wall'||tool==='door'||tool==='halfwall'){ const ch=tool==='door'?'D':tool==='halfwall'?'h':'#'; const e=st.edges[i].split(''); e[cell.edge]=(e[cell.edge]===ch)?'.':ch; st.edges[i]=e.join(''); }
  else if(tool==='diag'){ if(!st.diag)st.diag={}; const d=st.diag[i]; const nx=d==='/'?'\\':d==='\\'?null:'/'; if(nx)st.diag[i]=nx; else delete st.diag[i]; }
  else if(tool==='thing'){ const kind=el('thingKind').value; if(kind==='start')st.things=st.things.filter(t=>t.kind!=='start');
    st.things.push({x:cell.x,y:cell.y,kind,name:kind,...(kind==='start'?{angle:0}:{})}); }
  else if(tool==='raise'||tool==='lower'){ const d=tool==='raise'?1:-1;
    if(paintCeil){ st.ceiling[i]=Math.max((st.floor[i]||0)+1,(st.ceiling[i]||0)+d); }
    else if(st.corners&&st.corners[i]){ const cn=st.corners[i]; for(let q=0;q<4;q++)cn[q]=Math.max(0,cn[q]+d); reflow(st,i); }
    else { st.floor[i]=Math.max(0,(st.floor[i]||0)+d); if((st.ceiling[i]||0)<=st.floor[i])st.ceiling[i]=st.floor[i]+1; }
    heightsDirty=true; }
  else if(tool==='slope'){ const corner=cell.fx<0.5?(cell.fy<0.5?0:3):(cell.fy<0.5?1:2); const d=paintCeil?-1:1;
    if(!st.corners)st.corners={}; const f=st.floor[i]||0; if(!st.corners[i])st.corners[i]=[f,f,f,f];
    st.corners[i][corner]=Math.max(0,st.corners[i][corner]+d); reflow(st,i); heightsDirty=true; }
  dirty=true; if(tool==='thing'||tool==='erase'){ if(selThing&&!active().things.includes(selThing)){selThing=null;showNote(null);} buildBrowser(); } drawPlan(); }
function reflow(st,i){ const cn=st.corners&&st.corners[i]; if(!cn)return;
  st.floor[i]=Math.min(...cn); if((st.ceiling[i]||0)<=Math.max(...cn))st.ceiling[i]=Math.max(...cn)+1;
  if(cn.every(v=>v===cn[0])){ st.floor[i]=cn[0]; delete st.corners[i]; } }

pc.addEventListener('pointerdown',e=>{ if(!MAP)return;
  if(tool==='move'){drag=[e.clientX,e.clientY,view.ox,view.oy];return;}
  const c=screenToCell(e); if(!c)return; paintCeil=e.shiftKey; painting=true; lastCell=c.y*MAP.size[0]+c.x; applyTool(c); });
addEventListener('pointerup',()=>{drag=null;painting=false;lastCell=-1;
  if(heightsDirty){heightsDirty=false;buildSlicer();drawPlan();if(mode==='3d')build3D();}});
addEventListener('pointermove',e=>{ if(mode!=='plan'||!MAP)return;
  if(drag&&tool==='move'){view.ox=drag[2]+(e.clientX-drag[0]);view.oy=drag[3]+(e.clientY-drag[1]);drawPlan();return;}
  const c=screenToCell(e); hover=c; paintCeil=e.shiftKey;
  if(painting&&c){ const id=c.y*MAP.size[0]+c.x;
    if(tool==='floor'||tool==='erase'||tool==='raise'||tool==='lower'){ if(id!==lastCell){lastCell=id;applyTool(c);} }
    else { drawPlan(); } }
  else if(tool!=='move') drawPlan(); });
pc.addEventListener('wheel',e=>{e.preventDefault();const f=e.deltaY<0?1.12:1/1.12;const r=pc.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;view.ox=mx-(mx-view.ox)*f;view.oy=my-(my-view.oy)*f;view.s=Math.max(3,Math.min(48,view.s*f));drawPlan();},{passive:false});

// ---------------- CHECK (active storey) ----------------
function walkableAt(st,i){const sid=st.surface[i];return sid!==0&&!(MAP.surfaces[sid]&&MAP.surfaces[sid].blocks);}
function runCheck(){ const [w,h]=MAP.size,st=active(),msgs=[]; checkSet=new Set();
  const start=st.things.find(t=>t.kind==='start');
  if(!start){ msgs.push('⚠ no start on this storey'); }
  else { const si=start.y*w+start.x;
    if(!walkableAt(st,si)) msgs.push('⚠ start is not on walkable ground');
    const seen=new Set([si]),q=[si];
    while(q.length){ const c=q.pop(),cx=c%w,cy=(c/w|0);
      for(const [nx,ny,dir,opp] of [[cx,cy-1,0,2],[cx+1,cy,1,3],[cx,cy+1,2,0],[cx-1,cy,3,1]]){
        if(nx<0||ny<0||nx>=w||ny>=h)continue; const ni=ny*w+nx; if(seen.has(ni)||!walkableAt(st,ni))continue;
        if(st.edges[c][dir]!=='.'||st.edges[ni][opp]!=='.')continue; seen.add(ni);q.push(ni); } }
    let total=0,un=0; for(let i=0;i<w*h;i++)if(walkableAt(st,i)){total++;if(!seen.has(i)){un++;checkSet.add(i);}}
    msgs.push(un? '⚠ '+un+' of '+total+' walkable cells unreachable (shown red)' : '✓ all '+total+' walkable cells reachable'); }
  el('status').textContent=msgs.join('  ·  '); drawPlan(); }

// ---------------- LEVEL SLICER (stack-wide, absolute height) ----------------
function buildSlicer(){ const set=new Set();
  for(const s of MAP.storeys){const a=sliceBy==='ceiling'?s.ceiling:s.floor;for(let i=0;i<a.length;i++){if(s.surface[i])set.add((s.base||0)+(a[i]||0));}}
  levels=[...set].sort((a,b)=>a-b); if(!levels.length)levels=[0];
  idxLo=0; idxHi=levels.length-1; bandLo=levels[idxLo]; bandHi=levels[idxHi];
  const multi=levels.length>1; const sl=el('slicer'); sl.style.display='flex'; sl.classList.toggle('dis',!multi);
  layoutHandles(); updateSlVals(); }
function hpos(i){ const n=levels.length,H=el('slTrack').clientHeight-16; return n<=1?0:(1-i/(n-1))*H; }
function layoutHandles(){ if(!levels.length)return; el('slHi').style.top=hpos(idxHi)+'px'; el('slLo').style.top=hpos(idxLo)+'px';
  const a=hpos(idxHi),b=hpos(idxLo); el('slFill').style.top=(a+8)+'px'; el('slFill').style.height=Math.max(0,b-a)+'px'; }
function updateSlVals(){ const n=levels.length; const fmt=v=>(Math.round(v*100)/100);
  el('slVals').innerHTML = n<=1 ? '1 level<br>(flat)'
    : '⌃ '+fmt(bandHi)+'<br>⌄ '+fmt(bandLo)+'<br>'+(idxHi-idxLo+1)+' / '+n+' levels'; }
function sliceAt(e){ const r=el('slTrack').getBoundingClientRect(),n=levels.length; if(n<=1)return;
  const frac=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)); let i=Math.round((1-frac)*(n-1));
  /* let a handle cross the other instead of jamming: it swaps roles, so they never get stuck together */
  if(slDrag==='lo'){ idxLo=i; if(idxLo>idxHi){const t=idxHi;idxHi=idxLo;idxLo=t;slDrag='hi';} }
  else { idxHi=i; if(idxHi<idxLo){const t=idxLo;idxLo=idxHi;idxHi=t;slDrag='lo';} }
  bandLo=levels[idxLo]; bandHi=levels[idxHi]; layoutHandles(); updateSlVals(); drawPlan(); if(mode==='3d')build3D(); }
el('slLo').addEventListener('pointerdown',e=>{if(levels.length>1){slDrag='lo';e.target.setPointerCapture(e.pointerId);}});
el('slHi').addEventListener('pointerdown',e=>{if(levels.length>1){slDrag='hi';e.target.setPointerCapture(e.pointerId);}});
/* clicking the bar itself grabs the nearer handle and moves it there — so overlapping handles can always be split apart */
el('slTrack').addEventListener('pointerdown',e=>{if(levels.length<2||(e.target&&e.target.classList&&e.target.classList.contains('slH')))return;
  const r=el('slTrack').getBoundingClientRect(),frac=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height)),i=Math.round((1-frac)*(levels.length-1));
  slDrag=Math.abs(i-idxHi)<=Math.abs(i-idxLo)?'hi':'lo';try{el('slTrack').setPointerCapture(e.pointerId);}catch(_){}sliceAt(e);});
addEventListener('pointermove',e=>{if(slDrag)sliceAt(e);});
addEventListener('pointerup',()=>{slDrag=null;});

// ---------------- STOREY STRIP ----------------
function buildStoreyStrip(){ const host=el('storeys'); if(!host)return; host.innerHTML='';
  const cap=document.createElement('div');cap.className='cap';cap.textContent='Storeys';host.appendChild(cap);
  const add=document.createElement('button');add.className='stAdd';add.textContent='+ storey above';add.title='Add a storey above';add.onclick=addStorey;host.appendChild(add);
  // highest base first so the top storey sits at the top and the ground floor sits at the bottom
  const order=MAP.storeys.map((s,i)=>i).sort((a,b)=>(MAP.storeys[b].base||0)-(MAP.storeys[a].base||0));
  for(const i of order){ const s=MAP.storeys[i]; const b=document.createElement('button'); b.className='stBtn'+(i===cur?' on':'');
    b.innerHTML=(s.id||('storey '+i))+'<small>base '+(s.base||0)+'</small>'; b.onclick=()=>selectStorey(i); host.appendChild(b); }
  if(MAP.storeys.length>1){const del=document.createElement('button');del.className='stDel';del.textContent='× delete active';del.onclick=delStorey;host.appendChild(del);}
}
function selectStorey(i){ cur=i; selThing=null; showNote(null); buildStoreyStrip(); buildBrowser(); drawPlan(); }
function addStorey(){ const N=MAP.size[0]*MAP.size[1]; const base=Math.max(...MAP.storeys.map(s=>(s.base||0)+Math.max(...s.ceiling,3)))+1;
  MAP.storeys.push({id:'storey'+MAP.storeys.length,base,floor:new Array(N).fill(0),ceiling:new Array(N).fill(3),surface:new Array(N).fill(0),edges:new Array(N).fill('....'),things:[]});
  cur=MAP.storeys.length-1; dirty=true; buildStoreyStrip(); buildSlicer(); drawPlan(); if(mode==='3d')build3D(); }
function delStorey(){ if(MAP.storeys.length<=1)return; if(!confirm('Delete the active storey and everything on it?'))return;
  stopWalk();
  MAP.storeys.splice(cur,1); cur=Math.min(cur,MAP.storeys.length-1); dirty=true; buildStoreyStrip(); buildSlicer(); drawPlan(); if(mode==='3d')build3D(); }

// ---------------- SAVE ----------------
function openSave(){ el('saveName').textContent=MAP.id||MAP.name||'map'; el('saveText').value=JSON.stringify(MAP,null,1); el('save').style.display='flex'; el('saveText').select(); }

// ---------------- 3D VIEW (all storeys, stacked by base) ----------------
let R3=null, keys={}, walk=null, needFrame=true;
const HINT3D='3D: left-drag orbit · right/middle/Shift-drag pan · wheel zoom · click a tile to set the walk start · G to walk';
function buildStorey3D(st,w,h,U,step,floorGroup,wallGroup,thingGroup,eventGroup,hiGroup){
  const baseY=(st.base||0)*step;
  const byCol={};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,sid=st.surface[i];if(!sid)continue;if(!inBand(st,i))continue;if(st.corners&&st.corners[i])continue;const c=surfColor(sid);if(!c)continue;(byCol[c]=byCol[c]||[]).push([x,y,st.floor[i]||0]);}
  const quad=new THREE.PlaneGeometry(U,U);
  for(const c in byCol){const m=new THREE.MeshLambertMaterial({color:c});const g=new THREE.InstancedMesh(quad,m,byCol[c].length);
    const d=new THREE.Object3D();byCol[c].forEach(([x,y,fz],k)=>{d.position.set((x+0.5)*U,baseY+fz*step,(y+0.5)*U);d.rotation.x=-Math.PI/2;d.updateMatrix();g.setMatrixAt(k,d.matrix);});floorGroup.add(g);}
  // top-level accent — a glowing overlay on cells at the highest shown level
  if(hiGroup&&hiLite&&levels.length>1){const hv=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!st.surface[i]||!inBand(st,i))continue;if(Math.abs(absH(st,i)-bandHi)>1e-6)continue;hv.push([x,y,st.floor[i]||0]);}
    if(hv.length){const hm2=new THREE.MeshBasicMaterial({color:0xffd860,transparent:true,opacity:0.5,side:THREE.DoubleSide});const g=new THREE.InstancedMesh(quad,hm2,hv.length);
      const d=new THREE.Object3D();hv.forEach(([x,y,fz],k)=>{d.position.set((x+0.5)*U,baseY+fz*step+0.04,(y+0.5)*U);d.rotation.x=-Math.PI/2;d.updateMatrix();g.setMatrixAt(k,d.matrix);});hiGroup.add(g);}}
  // sloped cells → tilted quads
  if(st.corners){const sv=[],sc=[];
    for(const k in st.corners){const cn=st.corners[k];if(!cn)continue;const i=+k;if(!st.surface[i]||!inBand(st,i))continue;const x=i%w,y=(i/w|0);
      const col=new THREE.Color(surfColor(st.surface[i])||'#888888');
      const P=[[x*U,baseY+cn[0]*step,y*U],[(x+1)*U,baseY+cn[1]*step,y*U],[(x+1)*U,baseY+cn[2]*step,(y+1)*U],[x*U,baseY+cn[3]*step,(y+1)*U]];
      for(const p of [P[0],P[1],P[2],P[0],P[2],P[3]]){sv.push(p[0],p[1],p[2]);sc.push(col.r,col.g,col.b);}}
    if(sv.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(sv,3));g.setAttribute('color',new THREE.Float32BufferAttribute(sc,3));g.computeVertexNormals();
      floorGroup.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));}}
  // walls — full walls, doors, and half-walls/railings (reduced height, char 'h')
  const RAIL=1; const wsegs=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const e=st.edges[y*w+x];if(e==='....')continue;if(!inBand(st,y*w+x))continue;
    const fz=(st.floor[y*w+x]||0),full=Math.max(0.5,((st.ceiling[y*w+x]||3)-fz)*step);
    const addE=(ch,cx,cz,horiz)=>{if(ch==='.')return;const half=ch==='h';const hh=half?Math.min(full,RAIL*step):full;wsegs.push([cx,cz,horiz,baseY+fz*step+hh/2,hh,ch==='D',half]);};
    addE(e[0],x*U+U/2,y*U,true);addE(e[2],x*U+U/2,(y+1)*U,true);addE(e[3],x*U,y*U+U/2,false);addE(e[1],(x+1)*U,y*U+U/2,false);}
  const wallGeo=new THREE.BoxGeometry(1,1,1),wm=new THREE.MeshLambertMaterial({color:0x8a919d}),dm=new THREE.MeshLambertMaterial({color:0xc08a3a}),hm=new THREE.MeshLambertMaterial({color:0x6fb89a});
  const mk=(filt,mat)=>{const segs=wsegs.filter(filt);if(!segs.length)return;const m=new THREE.InstancedMesh(wallGeo,mat,segs.length);let k=0,o=new THREE.Object3D();
    for(const [cx,cz,horiz,cy,hh] of segs){o.position.set(cx,cy,cz);o.scale.set(horiz?U:0.18,hh,horiz?0.18:U);o.updateMatrix();m.setMatrixAt(k++,o.matrix);}wallGroup.add(m);};
  mk(s=>!s[5]&&!s[6],wm); mk(s=>s[5],dm); mk(s=>s[6],hm);
  // diagonal walls — vertical quad across the cell, floor to ceiling
  if(st.diag){const dv=[];for(const k in st.diag){const d=st.diag[k];if(!d)continue;const i=+k;if(!st.surface[i]||!inBand(st,i))continue;const x=i%w,y=(i/w|0);
      const y0=baseY+(st.floor[i]||0)*step,y1=baseY+(st.ceiling[i]||3)*step;
      let ax,az,bx,bz; if(d==='/'){ax=x*U;az=(y+1)*U;bx=(x+1)*U;bz=y*U;}else{ax=x*U;az=y*U;bx=(x+1)*U;bz=(y+1)*U;}
      for(const p of [[ax,y0,az],[bx,y0,bz],[bx,y1,bz],[ax,y0,az],[bx,y1,bz],[ax,y1,az]])dv.push(p[0],p[1],p[2]);}
    if(dv.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(dv,3));g.computeVertexNormals();
      wallGroup.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x8a919d,side:THREE.DoubleSide})));}}
  // auto-risers between adjacent cells of different floor height
  const risers=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!st.surface[i]||!inBand(st,i))continue;const f=st.floor[i]||0;
    if(x+1<w){const j=i+1;if(st.surface[j]&&inBand(st,j)){const f2=st.floor[j]||0;if(f2!==f){const lo=Math.min(f,f2),hh=Math.abs(f2-f)*step;risers.push([(x+1)*U,y*U+U/2,false,baseY+lo*step+hh/2,hh]);}}}
    if(y+1<h){const j=i+w;if(st.surface[j]&&inBand(st,j)){const f2=st.floor[j]||0;if(f2!==f){const lo=Math.min(f,f2),hh=Math.abs(f2-f)*step;risers.push([x*U+U/2,(y+1)*U,true,baseY+lo*step+hh/2,hh]);}}}}
  if(risers.length){const ri=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0x5b6675}),risers.length);let rk=0,ro=new THREE.Object3D();
    for(const [cx,cz,horiz,cy,hh] of risers){ro.position.set(cx,cy,cz);ro.scale.set(horiz?U:0.1,hh,horiz?0.1:U);ro.updateMatrix();ri.setMatrixAt(rk++,ro.matrix);}floorGroup.add(ri);}
  // things
  const matCache={};
  for(const t of st.things){if(!inBand(st,t.y*w+t.x))continue;const k=kindOf(t),stl=THING[k];const mm=matCache[stl.c]||(matCache[stl.c]=new THREE.MeshBasicMaterial({color:stl.c}));
    const sp=new THREE.Mesh(new THREE.SphereGeometry(stl.r,8,6),mm);const fz=(st.floor[t.y*w+t.x]||0)*step;sp.position.set(t.x*U+U/2,baseY+fz+0.6,t.y*U+U/2);(isEvent(t)?eventGroup:thingGroup).add(sp);}
}
function makeScene(){ const [w,h]=MAP.size,U=MAP.grid,step=MAP.step;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x12151c);
  scene.add(new THREE.HemisphereLight(0xcfe0ff,0x20242c,1.0));const key=new THREE.DirectionalLight(0xffffff,0.7);key.position.set(1,2,1);scene.add(key);
  const floorGroup=new THREE.Group(),wallGroup=new THREE.Group(),thingGroup=new THREE.Group(),eventGroup=new THREE.Group(),hiGroup=new THREE.Group();
  for(const s of MAP.storeys) buildStorey3D(s,w,h,U,step,floorGroup,wallGroup,thingGroup,eventGroup,hiGroup);
  scene.add(floorGroup,wallGroup,thingGroup,eventGroup,hiGroup);
  if(R3&&R3.marker){R3.marker.parent&&R3.marker.parent.remove(R3.marker);scene.add(R3.marker);}
  return {scene,floorGroup,wallGroup,thingGroup,eventGroup,hiGroup,w,h,U};
}
// --- raycast the ground plane of the active storey, so a click maps to a cell ---
function groundPick(e){ if(!R3)return null; const r=el('gl').getBoundingClientRect();
  const nx=((e.clientX-r.left)/r.width)*2-1, ny=-((e.clientY-r.top)/r.height)*2+1;
  const ray=new THREE.Raycaster(); ray.setFromCamera({x:nx,y:ny},R3.cam);
  const base=(active().base||0)*MAP.step, pl=new THREE.Plane(new THREE.Vector3(0,1,0),-base), p=new THREE.Vector3();
  return ray.ray.intersectPlane(pl,p)?p:null; }
function cellFromWorld(p){ if(!p)return null; const U=MAP.grid,[w,h]=MAP.size,x=Math.floor(p.x/U),y=Math.floor(p.z/U); return (x<0||y<0||x>=w||y>=h)?null:{x,y}; }
// --- view cube snap targets (theta, phi) ---
const VIEWS={ home:[0.6,0.9], top:[0,0.04], bottom:[0,Math.PI-0.04], front:[0,Math.PI/2], back:[Math.PI,Math.PI/2], right:[Math.PI/2,Math.PI/2], left:[-Math.PI/2,Math.PI/2] };
function snapView(name){ const v=VIEWS[name]; if(!v||!R3||walk)return; const c=R3.ctl; c.tTheta=v[0]; c.tPhi=v[1]; c.tRad=c.rad; c.anim=true; }
function updateCube(ctl){ const vi=el('vcIn'); if(!vi)return; const ph=walk?Math.PI/2:ctl.phi, th=walk?walk.yaw:ctl.theta;
  vi.style.transform='translateZ(-30px) rotateX('+((ph*180/Math.PI)-90).toFixed(1)+'deg) rotateY('+(-th*180/Math.PI).toFixed(1)+'deg)'; }
// --- walkthrough start marker ---
function ensureMarker(){ if(!R3)return; if(!R3.marker){const U=MAP.grid;const g=new THREE.Mesh(new THREE.TorusGeometry(U*0.4,U*0.07,8,20),new THREE.MeshBasicMaterial({color:0xc77dff}));g.rotation.x=Math.PI/2;R3.marker=g;}
  if(R3.S&&R3.S.scene&&R3.marker.parent!==R3.S.scene)R3.S.scene.add(R3.marker); }
function placeMarker(){ if(!R3)return; if(!walkStart){if(R3.marker)R3.marker.visible=false;return;} ensureMarker(); const U=MAP.grid,st=MAP.storeys[walkStart.s]||active();
  R3.marker.visible=!walk; R3.marker.position.set(walkStart.x*U+U/2,(st.base||0)*MAP.step+0.15,walkStart.y*U+U/2); }

function build3D(){ const S=makeScene(),{w,h,U}=S;
  if(!R3){ const rend=new THREE.WebGLRenderer({canvas:el('gl'),antialias:true});rend.setPixelRatio(Math.min(2,devicePixelRatio));
    const cam=new THREE.PerspectiveCamera(50,1,0.1,8000);
    const ctl={theta:0.6,phi:0.9,rad:10,tgt:new THREE.Vector3(),tTheta:0.6,tPhi:0.9,tRad:10,anim:false};
    R3={rend,cam,ctl,S,marker:null,resize:null};
    const gl=el('gl'); let dn=null;
    gl.addEventListener('contextmenu',e=>e.preventDefault());
    gl.addEventListener('pointerdown',e=>{ if(mode!=='3d')return; try{gl.setPointerCapture(e.pointerId);}catch(_){}
      const pan=(e.button===1||e.button===2||e.shiftKey); dn={x:e.clientX,y:e.clientY,mode:pan?'pan':'orbit',moved:0,button:e.button}; });
    addEventListener('pointermove',e=>{ if(!dn||mode!=='3d')return; const dx=e.clientX-dn.x,dy=e.clientY-dn.y; dn.moved+=Math.abs(dx)+Math.abs(dy); dn.x=e.clientX; dn.y=e.clientY;
      if(walk){ walk.yaw-=dx*0.005; walk.pitch=Math.max(-1.2,Math.min(1.2,walk.pitch-dy*0.005)); return; }
      const c=R3.ctl; c.anim=false;
      if(dn.mode==='orbit'){ c.theta-=dx*0.006; c.phi=Math.max(0.12,Math.min(1.6,c.phi-dy*0.006)); }
      else { const k=c.rad/Math.max(200,gl.clientHeight); const right=new THREE.Vector3(Math.cos(c.theta),0,-Math.sin(c.theta)), fwd=new THREE.Vector3(Math.sin(c.theta),0,Math.cos(c.theta));
        c.tgt.addScaledVector(right,-dx*k); c.tgt.addScaledVector(fwd,dy*k); } });
    addEventListener('pointerup',e=>{ if(dn&&mode==='3d'&&!walk&&dn.moved<5&&dn.button===0){ const cc=cellFromWorld(groundPick(e));
        if(cc){ walkStart={x:cc.x,y:cc.y,s:cur}; placeMarker(); el('hint').textContent='Walk start set at '+cc.x+','+cc.y+' — press ▶ Walk (G)'; drawPlan(); } } dn=null; });
    gl.addEventListener('wheel',e=>{e.preventDefault(); if(walk)return; const c=R3.ctl; c.anim=false; const f=e.deltaY<0?0.88:1/0.88; const P=groundPick(e);
      c.rad=Math.max(2,Math.min(Math.max(w,h)*U*3,c.rad*f)); if(P)c.tgt.lerp(P,(1-f)*0.5);},{passive:false});
    R3.resize=function(){const r=el('stage').getBoundingClientRect();rend.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();};
    addEventListener('resize',R3.resize);
  } else { R3.S=S; }
  if(needFrame){ const c=R3.ctl; c.tgt.set(w*U/2,0,h*U/2); c.rad=Math.max(w,h)*U*0.95; c.theta=c.tTheta=0.6; c.phi=c.tPhi=0.9; c.tRad=c.rad; c.anim=false; needFrame=false; }
  placeMarker(); R3.resize();
}

// --- first-person walkthrough ---
function walkFacing(st,x,y){ const t=st.things.find(t=>t.kind==='start'&&t.x===x&&t.y===y); if(t&&typeof t.angle==='number'){const a=t.angle*Math.PI/180;return {dx:Math.sin(a),dz:-Math.cos(a)};}
  const [w,h]=MAP.size; let dx=w/2-(x+0.5),dz=h/2-(y+0.5); const L=Math.hypot(dx,dz)||1; return {dx:dx/L,dz:dz/L}; }
function startWalk(){ if(mode!=='3d'||!R3)return; let ws=walkStart;
  if(!ws){ const t=active().things.find(t=>t.kind==='start'); ws=t?{x:t.x,y:t.y,s:cur}:{x:MAP.size[0]>>1,y:MAP.size[1]>>1,s:cur}; walkStart=ws; drawPlan(); }
  const st=MAP.storeys[ws.s]||active(), f=walkFacing(st,ws.x,ws.y);
  walk={px:ws.x+0.5,py:ws.y+0.5,s:ws.s,yaw:Math.atan2(f.dx,-f.dz),pitch:0};
  placeMarker(); el('walkBtn').classList.add('on'); el('walkBtn').textContent='■ Exit'; el('hint').textContent='Walkthrough — W/A/S/D move · drag to look · Shift run · Esc exit'; }
function stopWalk(){ if(!walk)return; walk=null; el('walkBtn').classList.remove('on'); el('walkBtn').textContent='▶ Walk'; el('hint').textContent=HINT3D; if(R3)R3.ctl.anim=false; placeMarker(); }
function walkableCell(st,x,y){ const [w,h]=MAP.size; if(x<0||y<0||x>=w||y>=h)return false; const sid=st.surface[y*w+x]; return sid!==0&&!(MAP.surfaces[sid]&&MAP.surfaces[sid].blocks); }
function blockedEdge(st,w,h,cx,cy,dir){ if(cx<0||cy<0||cx>=w||cy>=h)return true; const e=st.edges[cy*w+cx]; return e?e[dir]==='#':false; }
function tryMove(st,w,h,dx,dy){ const r=0.16,cx=Math.floor(walk.px),cy=Math.floor(walk.py);
  if(dx){ const nx=walk.px+dx+Math.sign(dx)*r, ncx=Math.floor(nx);
    if(ncx!==cx&&(blockedEdge(st,w,h,cx,cy,dx>0?1:3)||!walkableCell(st,ncx,cy))) walk.px=cx+(dx>0?1-r:r); else walk.px+=dx; }
  if(dy){ const cx2=Math.floor(walk.px),cy2=Math.floor(walk.py),ny=walk.py+dy+Math.sign(dy)*r, ncy=Math.floor(ny);
    if(ncy!==cy2&&(blockedEdge(st,w,h,cx2,cy2,dy>0?2:0)||!walkableCell(st,cx2,ncy))) walk.py=cy2+(dy>0?1-r:r); else walk.py+=dy; } }
function walkStep(){ const st=MAP.storeys[walk.s]; if(!st)return; const [w,h]=MAP.size, sp=keys['shift']?0.085:0.045;
  const mvF=(keys['w']||keys['arrowup']?1:0)-(keys['s']||keys['arrowdown']?1:0), mvS=(keys['d']||keys['arrowright']?1:0)-(keys['a']||keys['arrowleft']?1:0);
  if(!mvF&&!mvS)return; const sy=Math.sin(walk.yaw),cy=Math.cos(walk.yaw);
  tryMove(st,w,h,(sy*mvF+cy*mvS)*sp,0); tryMove(st,w,h,0,(-cy*mvF+sy*mvS)*sp); }
function walkEye(){ const st=MAP.storeys[walk.s]; if(!st)return (active().base||0)*MAP.step+MAP.grid*0.5;
  const [w,h]=MAP.size,x=Math.max(0,Math.min(w-1,Math.floor(walk.px))),y=Math.max(0,Math.min(h-1,Math.floor(walk.py))),i=y*w+x;
  const fz=st.floor[i]||0, cz=(st.ceiling&&st.ceiling[i])||fz+3, room=Math.max(1,cz-fz)*MAP.step;
  // eye at ~60% of the room's height (at least ~half a cell), so you stand in the room instead of on the floor
  return ((st.base||0)+fz)*MAP.step + Math.max(MAP.grid*0.45, room*0.6); }

function loop(){requestAnimationFrame(loop); if(mode!=='3d'||!R3)return; const{rend,cam,ctl,S}=R3;
  if(walk){ walkStep(); const U=MAP.grid,ex=walk.px*U,ez=walk.py*U,ey=walkEye();
    if(cam.fov!==72){cam.fov=72;cam.updateProjectionMatrix();}
    cam.position.set(ex,ey,ez); cam.lookAt(ex+Math.sin(walk.yaw)*Math.cos(walk.pitch),ey+Math.sin(walk.pitch),ez-Math.cos(walk.yaw)*Math.cos(walk.pitch)); }
  else { if(cam.fov!==50){cam.fov=50;cam.updateProjectionMatrix();}
    if(ctl.anim){ ctl.theta+=(ctl.tTheta-ctl.theta)*0.18; ctl.phi+=(ctl.tPhi-ctl.phi)*0.18; ctl.rad+=(ctl.tRad-ctl.rad)*0.18;
      if(Math.abs(ctl.tTheta-ctl.theta)<0.002&&Math.abs(ctl.tPhi-ctl.phi)<0.002&&Math.abs(ctl.tRad-ctl.rad)<0.01){ctl.theta=ctl.tTheta;ctl.phi=ctl.tPhi;ctl.rad=ctl.tRad;ctl.anim=false;} }
    cam.position.set(ctl.tgt.x+ctl.rad*Math.sin(ctl.phi)*Math.sin(ctl.theta),ctl.tgt.y+ctl.rad*Math.cos(ctl.phi),ctl.tgt.z+ctl.rad*Math.sin(ctl.phi)*Math.cos(ctl.theta)); cam.lookAt(ctl.tgt); }
  S.floorGroup.visible=layers.surface;S.wallGroup.visible=layers.walls;S.thingGroup.visible=layers.things;S.eventGroup.visible=layers.events; if(S.hiGroup)S.hiGroup.visible=hiLite&&!walk;   // the top-level highlight is an editing aid — hide it in the first-person walk
  if(R3.marker)R3.marker.visible=!!walkStart&&!walk;
  updateCube(ctl); rend.render(S.scene,cam); }

// ---------------- OBJECT BROWSER (feature tree) ----------------
const GROUPS=[['start','Start'],['place','Places'],['door','Doors'],['monster','Monsters'],['prop','Props'],['event','Events']];
let brCollapse={};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const thingLabel=t=>t.name||t.kind;
function buildBrowser(){ if(el('brTree'))renderTree(el('brSearch').value||''); }
function renderTree(q){ const tree=el('brTree'); if(!tree)return; tree.innerHTML=''; q=(q||'').trim().toLowerCase();
  const st=active(), match=t=>!q||thingLabel(t).toLowerCase().includes(q)||(t.note||'').toLowerCase().includes(q)||t.kind.toLowerCase().includes(q);
  let any=false;
  for(const [kind,label] of GROUPS){ const items=st.things.filter(t=>kindOf(t)===kind&&match(t)); if(!items.length)continue; any=true;
    const grp=document.createElement('div'); grp.className='brGrp'; const col=brCollapse[kind];
    const gh=document.createElement('div'); gh.className='gh'; gh.innerHTML='<span class="tw">'+(col?'▸':'▾')+'</span>'+label+'<span class="ct">'+items.length+'</span>';
    gh.onclick=()=>{brCollapse[kind]=!brCollapse[kind];renderTree(el('brSearch').value||'');}; grp.appendChild(gh);
    if(!col)for(const t of items){ const it=document.createElement('div'); it.className='brItem'+(t===selThing?' sel':'')+(t.note?' hasNote':'');
      it.innerHTML='<span class="dot" style="background:'+THING[kindOf(t)].c+'"></span><span class="nm">'+esc(thingLabel(t))+'</span><span class="co">'+t.x+','+t.y+'</span>';
      it.onclick=()=>selectObject(t); grp.appendChild(it); }
    tree.appendChild(grp); }
  if(!any){ const e=document.createElement('div'); e.id='brEmpty'; e.textContent=q?'No matches for “'+q+'”':'No things on this storey'; tree.appendChild(e); } }
function selectObject(t){ selThing=t; jumpTo(t.x,t.y); if(mode==='3d')frame3DTo(t.x,t.y); renderTree(el('brSearch').value||''); showNote(t); drawPlan(); }
function jumpTo(x,y){ const r=pc.getBoundingClientRect(); view.ox=r.width/2-(x+0.5)*view.s; view.oy=r.height/2-(y+0.5)*view.s; drawPlan(); }
function frame3DTo(x,y){ if(!R3)return; const U=MAP.grid,st=active(); R3.ctl.tgt.set((x+0.5)*U,(st.base||0)*MAP.step,(y+0.5)*U); R3.ctl.anim=false; }
function showNote(t){ const box=el('brNote'); if(!box)return; if(!t){box.classList.remove('on');return;} box.classList.add('on');
  el('brNoteTitle').textContent=thingLabel(t)+'  ('+t.kind+' @ '+t.x+','+t.y+')'; el('brNoteInput').value=t.note||''; }

// ---------------- swatches ----------------
function buildSwatches(){ const host=el('swatches');host.innerHTML='';
  const add=(sid,label,color)=>{const b=document.createElement('button');b.className='sw'+(sid===paintSurf?' on':'');b.title=label;b.style.background=color||'#232a3a';
    if(color===null){b.textContent='∅';b.style.color='#9aa6bb';b.style.fontSize='12px';}
    b.onclick=()=>{paintSurf=sid;tool==='move'&&setTool('floor');buildSwatches();};host.appendChild(b);};
  let n=0; for(let i=1;i<MAP.surfaces.length&&n<10;i++){const s=MAP.surfaces[i];const c=surfColor(i);if(!c)continue;add(i,s.name||('surface '+i),c);n++;}
}

// ---------------- load / switch ----------------
function loadMap(file){ el('title').textContent='loading…';
  fetch(file).then(r=>r.json()).then(m=>{ MAP=m; dirty=false; cur=0; checkSet=new Set(); onMap(); }).catch(()=>{el('title').textContent='Could not load '+file;}); }
function onMap(){ const st=active();
  el('title').textContent=MAP.name+'  ·  '+MAP.size[0]+'×'+MAP.size[1]+'  ·  '+MAP.format;
  const evN=st.things.filter(isEvent).length, thN=st.things.length-evN, hs=new Set(st.floor).size;
  el('sub').textContent=MAP.surfaces.length+' surfaces · '+thN+' things · '+evN+' events'+(hs>1?' · '+hs+' floor heights':'')+(MAP.storeys.length>1?' · '+MAP.storeys.length+' storeys':'')+' · '+MAP.game;
  el('status').textContent='';
  view={s:Math.max(6,Math.min(20,Math.floor(640/Math.max(MAP.size[0],MAP.size[1])))),ox:40,oy:96};
  selThing=null; walkStart=null; needFrame=true; showNote(null);
  paintSurf=Math.min(1,MAP.surfaces.length-1)||1; buildSwatches(); buildStoreyStrip(); buildSlicer(); buildBrowser();
  if(mode==='3d')build3D(); drawPlan(); }

function setTool(t){ tool=t; for(const b of document.querySelectorAll('.tool'))b.classList.toggle('on',b.dataset.tool===t);
  el('hint').textContent = t==='move' ? 'Move tool: drag to pan · scroll to zoom'
    : (t==='wall'||t==='door') ? 'Click a cell edge to toggle a '+t
    : t==='thing' ? 'Click a cell to drop a '+el('thingKind').value
    : t==='raise' ? 'Drag to raise floor a step · hold Shift for ceiling'
    : t==='lower' ? 'Drag to lower floor a step · hold Shift for ceiling'
    : t==='slope' ? 'Click near a cell corner to raise it · Shift to lower (tilts the floor)'
    : t==='halfwall' ? 'Click a cell edge to toggle a half-wall / railing'
    : t==='diag' ? 'Click a cell to add a diagonal wall — cycles / then \\ then off'
    : t==='erase' ? 'Click/drag to clear cells' : 'Click/drag to paint the selected surface';
  drawPlan(); }

function boot(){
  for(const k of ['surface','walls','things','events','heights','grid']){const cb=el('ly-'+k);cb.checked=layers[k];cb.onchange=()=>{layers[k]=cb.checked;drawPlan();};}
  el('adv').onclick=()=>{const on=!document.body.classList.contains('advanced');document.body.classList.toggle('advanced',on);el('adv').classList.toggle('on',on);
    if(!on&&(tool==='raise'||tool==='lower'||tool==='slope'))setTool('move'); if(!on){layers.heights=false;el('ly-heights').checked=false;} drawPlan();};
  el('pick').onchange=()=>{ if(dirty&&!confirm('Discard unsaved edits to this map?')){el('pick').value=lastFile;return;} lastFile=el('pick').value; loadMap(lastFile); };
  el('mPlan').onclick=()=>setMode('plan');el('m3d').onclick=()=>setMode('3d');
  for(const b of document.querySelectorAll('.tool'))b.onclick=()=>setTool(b.dataset.tool);
  el('btnCheck').onclick=runCheck; el('btnSave').onclick=openSave;
  for(const s of document.querySelectorAll('#slMode span'))s.onclick=()=>{sliceBy=s.dataset.m;
    for(const o of document.querySelectorAll('#slMode span'))o.classList.toggle('on',o.dataset.m===sliceBy);
    buildSlicer();drawPlan();if(mode==='3d')build3D();};
  // highlight the top shown level
  el('slTop').onclick=()=>{hiLite=!hiLite;el('slTop').classList.toggle('on',hiLite);drawPlan();if(mode==='3d')build3D();};
  // object browser (feature tree)
  el('objBtn').onclick=()=>{const on=!document.body.classList.contains('browser');document.body.classList.toggle('browser',on);el('objBtn').classList.toggle('on',on);if(on)buildBrowser();};
  el('brClose').onclick=()=>{document.body.classList.remove('browser');el('objBtn').classList.remove('on');};
  el('brSearch').oninput=()=>renderTree(el('brSearch').value||'');
  el('brNoteInput').oninput=()=>{if(!selThing)return;const v=el('brNoteInput').value;if(v)selThing.note=v;else delete selThing.note;dirty=true;renderTree(el('brSearch').value||'');};
  // view cube + quick views + walkthrough
  for(const f of document.querySelectorAll('#cube3d [data-view]'))f.onclick=()=>snapView(f.dataset.view);
  el('walkBtn').onclick=()=>{walk?stopWalk():startWalk();};
  // 3D keyboard (ignored while typing in a field)
  addEventListener('keydown',e=>{const tg=e.target;if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'))return;const k=e.key.toLowerCase();
    if(mode!=='3d')return; if(k==='shift')keys['shift']=true;
    if(walk){keys[k]=true;if(k==='escape')stopWalk();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();return;}
    if(k==='g')startWalk();else if(k==='h')snapView('home');else if(k==='t')snapView('top');else if(k==='f')snapView('front');else if(k==='b')snapView('back');});
  addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key==='Shift')keys['shift']=false;});
  el('saveClose').onclick=()=>el('save').style.display='none';
  el('saveCopy').onclick=()=>{el('saveText').select();try{document.execCommand('copy');el('saveCopy').textContent='Copied';setTimeout(()=>el('saveCopy').textContent='Copy',1200);}catch(e){}};
  el('saveDl').onclick=()=>{try{const b=new Blob([el('saveText').value],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(MAP.id||'map')+'.json';a.click();}catch(e){alert('Download blocked here — use Copy instead.');}};
  lastFile=el('pick').value; loadMap(lastFile); loop(); addEventListener('resize',()=>{drawPlan();layoutHandles();});
}
let lastFile='thunder.json';
function setMode(m){mode=m;el('mPlan').classList.toggle('on',m==='plan');el('m3d').classList.toggle('on',m==='3d');
  document.body.classList.toggle('view3d',m==='3d');
  el('plan').style.display=m==='plan'?'block':'none';el('gl').style.display=m==='3d'?'block':'none';
  el('editbar').style.opacity=m==='plan'?1:.4;el('editbar').style.pointerEvents=m==='plan'?'auto':'none';
  if(m!=='3d'){stopWalk();drawPlan();} else {build3D();R3.resize();el('hint').textContent=HINT3D;}}
boot();
