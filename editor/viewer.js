'use strict';
const THREE=window.THREE;
let MAP=null, dirty=false, cur=0;              // cur = active storey index
const el=id=>document.getElementById(id);
const layers={surface:true,walls:true,things:true,events:false,heights:false,grid:true};
let paintCeil=false, heightsDirty=false;
let mode='plan', tool='move', paintSurf=1, hover=null;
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
  dirty=true; drawPlan(); }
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
  if(slDrag==='lo'){ idxLo=Math.min(i,idxHi); } else { idxHi=Math.max(i,idxLo); }
  bandLo=levels[idxLo]; bandHi=levels[idxHi]; layoutHandles(); updateSlVals(); drawPlan(); if(mode==='3d')build3D(); }
el('slLo').addEventListener('pointerdown',e=>{if(levels.length>1){slDrag='lo';e.target.setPointerCapture(e.pointerId);}});
el('slHi').addEventListener('pointerdown',e=>{if(levels.length>1){slDrag='hi';e.target.setPointerCapture(e.pointerId);}});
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
function selectStorey(i){ cur=i; buildStoreyStrip(); drawPlan(); }
function addStorey(){ const N=MAP.size[0]*MAP.size[1]; const base=Math.max(...MAP.storeys.map(s=>(s.base||0)+Math.max(...s.ceiling,3)))+1;
  MAP.storeys.push({id:'storey'+MAP.storeys.length,base,floor:new Array(N).fill(0),ceiling:new Array(N).fill(3),surface:new Array(N).fill(0),edges:new Array(N).fill('....'),things:[]});
  cur=MAP.storeys.length-1; dirty=true; buildStoreyStrip(); buildSlicer(); drawPlan(); if(mode==='3d')build3D(); }
function delStorey(){ if(MAP.storeys.length<=1)return; if(!confirm('Delete the active storey and everything on it?'))return;
  MAP.storeys.splice(cur,1); cur=Math.min(cur,MAP.storeys.length-1); dirty=true; buildStoreyStrip(); buildSlicer(); drawPlan(); if(mode==='3d')build3D(); }

// ---------------- SAVE ----------------
function openSave(){ el('saveName').textContent=MAP.id||MAP.name||'map'; el('saveText').value=JSON.stringify(MAP,null,1); el('save').style.display='flex'; el('saveText').select(); }

// ---------------- 3D VIEW (all storeys, stacked by base) ----------------
let R3=null;
function buildStorey3D(st,w,h,U,step,floorGroup,wallGroup,thingGroup,eventGroup){
  const baseY=(st.base||0)*step;
  const byCol={};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,sid=st.surface[i];if(!sid)continue;if(!inBand(st,i))continue;if(st.corners&&st.corners[i])continue;const c=surfColor(sid);if(!c)continue;(byCol[c]=byCol[c]||[]).push([x,y,st.floor[i]||0]);}
  const quad=new THREE.PlaneGeometry(U,U);
  for(const c in byCol){const m=new THREE.MeshLambertMaterial({color:c});const g=new THREE.InstancedMesh(quad,m,byCol[c].length);
    const d=new THREE.Object3D();byCol[c].forEach(([x,y,fz],k)=>{d.position.set(x*U,baseY+fz*step,y*U);d.rotation.x=-Math.PI/2;d.updateMatrix();g.setMatrixAt(k,d.matrix);});floorGroup.add(g);}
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
  const floorGroup=new THREE.Group(),wallGroup=new THREE.Group(),thingGroup=new THREE.Group(),eventGroup=new THREE.Group();
  for(const s of MAP.storeys) buildStorey3D(s,w,h,U,step,floorGroup,wallGroup,thingGroup,eventGroup);
  scene.add(floorGroup,wallGroup,thingGroup,eventGroup);
  return {scene,floorGroup,wallGroup,thingGroup,eventGroup,w,h,U};
}
function build3D(){ const S=makeScene(),{w,h,U}=S;
  if(!R3){ const rend=new THREE.WebGLRenderer({canvas:el('gl'),antialias:true});rend.setPixelRatio(Math.min(2,devicePixelRatio));
    const cam=new THREE.PerspectiveCamera(50,1,0.1,8000),ctl={theta:0.6,phi:0.9,rad:10,tgt:new THREE.Vector3()};
    let d2=null;el('gl').addEventListener('pointerdown',e=>d2=[e.clientX,e.clientY]);addEventListener('pointerup',()=>d2=null);
    addEventListener('pointermove',e=>{if(!d2||mode!=='3d')return;ctl.theta-=(e.clientX-d2[0])*0.006;ctl.phi=Math.max(0.15,Math.min(1.5,ctl.phi-(e.clientY-d2[1])*0.006));d2=[e.clientX,e.clientY];});
    el('gl').addEventListener('wheel',e=>{e.preventDefault();ctl.rad=Math.max(5,ctl.rad*(e.deltaY<0?0.9:1.1));},{passive:false});
    function resize(){const r=el('stage').getBoundingClientRect();rend.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix();}
    addEventListener('resize',resize); R3={rend,cam,ctl,resize,S};
  } else { R3.S=S; }
  const cx=w*U/2,cz=h*U/2;R3.ctl.tgt.set(cx,0,cz);R3.ctl.rad=Math.max(w,h)*U*0.95;R3.ctl.theta=0.6;R3.ctl.phi=0.9;R3.resize();
}
function loop(){requestAnimationFrame(loop);if(mode==='3d'&&R3){const{rend,cam,ctl,S}=R3;
  cam.position.set(ctl.tgt.x+ctl.rad*Math.sin(ctl.phi)*Math.sin(ctl.theta),ctl.tgt.y+ctl.rad*Math.cos(ctl.phi),ctl.tgt.z+ctl.rad*Math.sin(ctl.phi)*Math.cos(ctl.theta));cam.lookAt(ctl.tgt);
  S.floorGroup.visible=layers.surface;S.wallGroup.visible=layers.walls;S.thingGroup.visible=layers.things;S.eventGroup.visible=layers.events;rend.render(S.scene,cam);} }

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
  paintSurf=Math.min(1,MAP.surfaces.length-1)||1; buildSwatches(); buildStoreyStrip(); buildSlicer();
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
  el('saveClose').onclick=()=>el('save').style.display='none';
  el('saveCopy').onclick=()=>{el('saveText').select();try{document.execCommand('copy');el('saveCopy').textContent='Copied';setTimeout(()=>el('saveCopy').textContent='Copy',1200);}catch(e){}};
  el('saveDl').onclick=()=>{try{const b=new Blob([el('saveText').value],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(MAP.id||'map')+'.json';a.click();}catch(e){alert('Download blocked here — use Copy instead.');}};
  lastFile=el('pick').value; loadMap(lastFile); loop(); addEventListener('resize',()=>{drawPlan();layoutHandles();});
}
let lastFile='thunder.json';
function setMode(m){mode=m;el('mPlan').classList.toggle('on',m==='plan');el('m3d').classList.toggle('on',m==='3d');
  el('plan').style.display=m==='plan'?'block':'none';el('gl').style.display=m==='3d'?'block':'none';
  el('editbar').style.opacity=m==='plan'?1:.4;el('editbar').style.pointerEvents=m==='plan'?'auto':'none';
  if(m==='3d'){build3D();R3.resize();}else drawPlan();}
boot();
