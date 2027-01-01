/* The map editor's 3D view: the whole map from outside, to look at and to build in. No 3D set-up of its own: it uses
   render/view3d.js, and takes the map's surfaces from shape.js. Distances are in metres; the map's rows run south (z).
     const O=RabOrbit.create({parent, colour(m,sid), thing(t)->[colour,radius], onTurn(theta,phi),
       builds()->true when the left button should build, begin(at,event), move(at,event), end(event,cancelled), hover(at)})
       at: {s, x, y, dy} the storey and the point on it in squares; dy: how far the pointer has gone up since the start
     O.show(m, {storey, shown(s,i), things, sel:{s,x,y}|null, bad:Set, start, frame}); O.ghost(list); O.stop(); O.view(name)
     ghost items: {s,x,y,w,h,high,col} a box over squares, or {s,x,y,d,col} one side of a square */
(function(root){
'use strict';
const E=root.RabMap,Shape=root.RabShape,T=root.THREE,VIEWS={home:[.6,.9],top:[0,.04],front:[0,Math.PI/2-.12],back:[Math.PI,Math.PI/2-.12],right:[Math.PI/2,Math.PI/2-.12],left:[-Math.PI/2,Math.PI/2-.12]};
const WALL={'#':0x9aa1ad,D:0xd0943f,G:0xc4503f,h:0x6fb89a,S:0xa877e8},SHADE=[.78,.62,.78,.62];
function create(o){
  const V=root.RabView3D.create({parent:o.parent,fov:50,near:.1,far:6000,pixelRatio:'device',antialias:true,background:0x12151c}),gl=V.canvas;gl.style.touchAction='none';
  const c={theta:.6,phi:.9,rad:40,tgt:new T.Vector3(),to:null};let m=null,world=null,ghosts=null,solids=[],act=0,drag=null;const pts=new Map();
  const hex=n=>{const k=new T.Color(n);return [k.r,k.g,k.b];};
  function show(map,q){const fresh=q.frame||!m||m.id!==map.id||m.size.join()!==map.size.join();m=map;act=q.storey||0;if(world)V.dispose(world);world=V.group();solids=[];const G=m.grid,[w,h]=m.size,thick=G*.07;
    const bag=()=>({p:[],c:[],n:[]}),floor=bag(),wall=bag(),put=(B,P,col,k,cell)=>{for(const i of [0,1,2,0,2,3]){B.p.push(...P[i]);B.c.push(col[0]*k,col[1]*k,col[2]*k);}B.n.push(cell,cell);},memo={},tint=sid=>memo[sid]||(memo[sid]=hex(o.colour(m,sid)||0x777777)),RED=hex(0xd2503c),STEP=hex(0x74808f);
    for(const f of Shape.faces(m,{shown:q.shown})){const cell=f.s*1e6+f.i,S=m.storeys[f.s],x=f.i%w,y=f.i/w|0;if(f.k==='ceil')continue;
      if(f.k==='floor'||f.k==='tread')put(floor,f.p,q.bad&&q.bad.has(f.s+':'+f.i)?RED:tint(S.surface[f.i]),(f.k==='tread'?1.05:S.corners&&S.corners[f.i]?.86:.92+((x+y)&1)*.08)*(f.s===act?1:.82),cell);
      else if(f.k==='riser')put(floor,f.p,tint(S.surface[f.i]),.62,cell);else if(f.k==='diag')put(wall,f.p,hex(WALL['#']),.7,cell);else if(f.k==='step')put(wall,f.p,STEP,SHADE[f.d],cell);}
    // rooms of any shape (editor/drawn.js): shown here, and made in the plan
    const Dr=root.RabDrawn,drawn=bag(),hi=q.room;if(Dr&&Dr.has(m))for(const f of Dr.faces(m)){if(f.k==='ceil')continue;const R=m.drawn.rooms[f.room];
      if(f.k==='floor')put(drawn,f.p,tint(R.surface),f.room===hi?1.15:.92,0);else{const dx=f.p[1][0]-f.p[0][0],dz=f.p[1][2]-f.p[0][2];put(drawn,f.p,f.k==='step'?STEP:hex(f.k==='door'?WALL.D:f.k==='half'?WALL.h:WALL['#']),.6+.22*Math.abs(dx)/(Math.hypot(dx,dz)||1),0);}}
    // walls with a thickness, so they read well from above
    m.storeys.forEach((S,s)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=E.at(m,x,y);if(S.edges[i]==='....'||!q.shown(s,i))continue;for(let d=0;d<4;d++){const e=E.getEdge(m,s,x,y,d);if(e==='.')continue;const X=x+E.DIRS[d][0],Y=y+E.DIRS[d][1],j=E.inside(m,X,Y)?E.at(m,X,Y):-1;if(j>=0&&S.edges[j][(d+2)%4]!=='.'&&q.shown(s,j)&&(d===1||d===2))continue;
        const v=E.wallSpan(m,s,x,y,d);if(!v||v[1]-v[0]<.02)continue;const K=hex(WALL[e]||WALL['#']),cell=s*1e6+i,[A,B]=E.SIDE[d].map(([a,b])=>[(x+a)*G,(y+b)*G]),nx=E.DIRS[d][0]*thick,nz=E.DIRS[d][1]*thick,P=(p,yy,k)=>[p[0]+nx*k,yy,p[1]+nz*k],[l,t]=v;
        for(const k of [-1,1])put(wall,[P(A,l,k),P(B,l,k),P(B,t,k),P(A,t,k)],K,SHADE[d],cell);put(wall,[P(A,t,-1),P(B,t,-1),P(B,t,1),P(A,t,1)],K,1.05,cell);for(const p of [A,B])put(wall,[P(p,l,-1),P(p,l,1),P(p,t,1),P(p,t,-1)],K,.7,cell);}}
      if(q.things)for(const t of S.things){if(!E.inside(m,t.x,t.y)||(!q.shown(s,E.at(m,t.x,t.y))&&t.kind!=='block'))continue;const cell=s*1e6+E.at(m,t.x,t.y),[col,r]=o.thing(t);let b;
        if(t.kind==='block'){b=new T.Mesh(new T.BoxGeometry((t.w||1)*G,Math.max(.03,t.high*m.step),(t.deep||1)*G),new T.MeshBasicMaterial({color:col}));b.position.set((t.x+(t.ox||0)+(t.w||1)/2)*G,((S.base||0)+t.low+t.high/2)*m.step,(t.y+(t.oy||0)+(t.deep||1)/2)*G);}
        else if(t.kind==='ladder'){const H=m.storeys[s+1]?((m.storeys[s+1].base||0)-(S.base||0))*m.step:3;b=new T.Mesh(new T.BoxGeometry(G*.3,H,G*.06),new T.MeshBasicMaterial({color:col}));b.position.set((t.x+.5)*G,E.floorAt(m,s,t.x,t.y)+H/2,(t.y+.14)*G);}
        else{const dr=E.drawnAt(m,t.x,t.y,t);b=new T.Mesh(new T.SphereGeometry(r*G,10,8),new T.MeshBasicMaterial({color:col}));b.position.set((t.x+.5+(t.dx||0))*G,(dr>=0?m.drawn.rooms[dr].floor*m.step:E.floorAt(m,s,t.x,t.y))+r*G+.1,(t.y+.5+(t.dy||0))*G);}b.userData.n=cell;world.add(b);solids.push(b);}});
    for(const B of [floor,wall,drawn]){if(!B.p.length)continue;const q2=V.mesh(B.p,null,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),{color:B.c});q2.userData.cells=B.n;q2.frustumCulled=false;world.add(q2);if(B!==drawn)solids.push(q2);}
    // the storey being worked on, as a faint sheet with its squares, so there is something to build on where there is no floor yet
    {const Y=(m.storeys[act].base||0)*m.step-.02,p=[],W=w*G,H=h*G;for(let x=0;x<=w;x++)p.push(x*G,Y,0,x*G,Y,H);for(let y=0;y<=h;y++)p.push(0,Y,y*G,W,Y,y*G);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));world.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x8a7ad8,transparent:true,opacity:.22})));}
    const ring=(at,col,r)=>{if(!at||!m.storeys[at.s]||!E.inside(m,at.x,at.y))return;const k=new T.Mesh(new T.TorusGeometry(G*r,G*.05,8,28),new T.MeshBasicMaterial({color:col})),dr=E.drawnAt(m,at.x,at.y,at);k.rotation.x=Math.PI/2;k.position.set((at.x+.5+(at.dx||0))*G,(dr>=0?m.drawn.rooms[dr].floor*m.step:E.floorAt(m,at.s,at.x,at.y))+.15,(at.y+.5+(at.dy||0))*G);world.add(k);return k;};
    ring(q.sel,0xffd860,.46);const f=ring(q.start,0x78f09a,.34);if(f){const a=E.SIDES.indexOf(q.start.facing)*Math.PI/2,b=new T.Mesh(new T.ConeGeometry(G*.16,G*.45,10),new T.MeshBasicMaterial({color:0x78f09a}));b.rotation.set(-Math.PI/2,0,0);const k=new T.Group();k.position.copy(f.position);k.position.y+=.3;k.rotation.y=-a;k.add(b);world.add(k);}
    if(fresh)frame();V.fit();V.start(tick);}
  // what a tool is about to do
  function ghost(list){if(ghosts)V.dispose(ghosts);ghosts=null;if(!list||!list.length||!m)return;ghosts=V.group();const G=m.grid;for(const q of list){const st=m.storeys[q.s]||m.storeys[act],b0=(st.base||0)*m.step;let g,Y;
      if(q.d!=null){const hz=q.d===0||q.d===2,H=1.2;g=new T.BoxGeometry(hz?G:G*.2,H,hz?G*.2:G);Y=E.inside(m,q.x,q.y)&&st.surface[E.at(m,q.x,q.y)]?E.floorAt(m,q.s,q.x,q.y):b0;const b=new T.Mesh(g,new T.MeshBasicMaterial({color:q.col,transparent:true,opacity:.6,depthTest:false}));b.position.set((q.x+.5+E.DIRS[q.d][0]/2)*G,Y+H/2,(q.y+.5+E.DIRS[q.d][1]/2)*G);ghosts.add(b);continue;}
      const H=q.high||.12;Y=q.w===1&&q.h===1&&E.inside(m,q.x,q.y)&&st.surface[E.at(m,q.x,q.y)]?E.floorAt(m,q.s,q.x,q.y):b0;g=new T.BoxGeometry(q.w*G,H,q.h*G);const b=new T.Mesh(g,new T.MeshBasicMaterial({color:q.col,transparent:true,opacity:.28,depthWrite:false}));b.position.set((q.x+q.w/2)*G,Y+H/2+.03,(q.y+q.h/2)*G);ghosts.add(b);
      const l=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:q.col}));l.position.copy(b.position);ghosts.add(l);}}
  function frame(){if(!m)return;const [w,h]=m.size;c.tgt.set(w*m.grid/2,0,h*m.grid/2);const r=gl.getBoundingClientRect(),a=r.height?r.width/r.height:1;c.rad=Math.max(w,h)*m.grid*1.45*Math.max(1,1.15/a);c.theta=VIEWS.home[0];c.phi=VIEWS.home[1];c.to=null;}
  function tick(){if(c.to){c.theta+=(c.to[0]-c.theta)*.2;c.phi+=(c.to[1]-c.phi)*.2;if(Math.abs(c.to[0]-c.theta)+Math.abs(c.to[1]-c.phi)<.004){[c.theta,c.phi]=c.to;c.to=null;}}
    const S=Math.sin(c.phi);V.camera.position.set(c.tgt.x+c.rad*S*Math.sin(c.theta),c.tgt.y+c.rad*Math.cos(c.phi),c.tgt.z+c.rad*S*Math.cos(c.theta));V.camera.lookAt(c.tgt);if(o.onTurn)o.onTurn(c.theta,c.phi);}
  const zoom=f=>{c.rad=Math.max(2,Math.min(Math.max(...m.size)*m.grid*4,c.rad*f));};
  const slide=(dx,dy)=>{const k=c.rad/Math.max(200,gl.clientHeight),S=Math.sin(c.theta),C=Math.cos(c.theta);c.tgt.x+=(-C*dx-S*dy)*k;c.tgt.z+=(S*dx-C*dy)*k;};
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),hitP=new T.Vector3();
  const aim=e=>{const r=gl.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},V.camera);};
  const onPlane=(Y,s)=>{plane.constant=-Y;const p=ray.ray.intersectPlane(plane,hitP);return p?{s,x:p.x/m.grid,y:p.z/m.grid,Y}:null;};
  // what is under the pointer: a surface of the map, or the sheet of the storey being worked on
  function hitAt(e){if(!m)return null;aim(e);const hit=ray.intersectObjects(solids)[0],sheet=onPlane((m.storeys[act].base||0)*m.step,act);
    if(!hit)return sheet&&E.inside(m,Math.floor(sheet.x),Math.floor(sheet.y))?sheet:null;
    const n=hit.object.userData.cells?hit.object.userData.cells[hit.faceIndex]:hit.object.userData.n,s=Math.floor(n/1e6),i=n%1e6,x=i%m.size[0],y=i/m.size[0]|0,cl=v=>Math.max(.01,Math.min(.99,v));
    if(s<act&&sheet&&E.inside(m,Math.floor(sheet.x),Math.floor(sheet.y))&&!m.storeys[act].surface[E.at(m,Math.floor(sheet.x),Math.floor(sheet.y))])return sheet;
    return {s,x:x+cl(hit.point.x/m.grid-x),y:y+cl(hit.point.z/m.grid-y),Y:m.storeys[s].surface[i]?E.floorAt(m,s,x,y):hit.point.y};}   // a drag runs along the floor, even when it began on a wall
  gl.addEventListener('contextmenu',e=>e.preventDefault());
  gl.addEventListener('pointerdown',e=>{try{gl.setPointerCapture(e.pointerId);}catch(x){}pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size>1){if(drag&&drag.build)o.end(e,true);drag=null;return;}const want=e.button===0&&!e.altKey&&o.builds();let at=want?hitAt(e):null;
    if(want&&!at&&m){const q=onPlane((m.storeys[act].base||0)*m.step,act),[w,h]=m.size;if(q&&q.x>-3&&q.y>-3&&q.x<w+3&&q.y<h+3)at={...q,x:Math.max(.01,Math.min(w-.01,q.x)),y:Math.max(.01,Math.min(h-.01,q.y))};else if(o.missed)o.missed();}   // just off the edge still counts
    if(at){at.dy=0;drag={build:true,Y:at.Y,s:at.s,y0:e.clientY};o.begin(at,e);}else drag={pan:e.button===1||(e.button===2&&e.shiftKey),moved:0};});
  gl.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p){if(o.hover)o.hover(e.pointerType==='touch'?null:hitAt(e),e);return;}const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(pts.size===2){const q=[...pts.values()].find(v=>v!==p),a=Math.hypot(p.x-q.x,p.y-q.y),b=Math.hypot(e.clientX-q.x,e.clientY-q.y);if(a>1&&b>1)zoom(a/b);c.to=null;c.theta-=dx*.003;c.phi=Math.max(.04,Math.min(1.54,c.phi-dy*.003));}
    else if(drag&&drag.build){aim(e);const at=onPlane(drag.Y,drag.s);if(at){at.dy=drag.y0-e.clientY;o.move(at,e);}}
    else if(drag){drag.moved+=Math.abs(dx)+Math.abs(dy);c.to=null;if(drag.pan)slide(dx,dy);else{c.theta-=dx*.006;c.phi=Math.max(.04,Math.min(1.54,c.phi-dy*.006));}}p.x=e.clientX;p.y=e.clientY;});
  const up=e=>{if(!pts.delete(e.pointerId))return;const d=drag;if(!pts.size)drag=null;if(d&&d.build)o.end(e,e.type==='pointercancel');};
  gl.addEventListener('pointerup',up);gl.addEventListener('pointercancel',up);gl.addEventListener('pointerleave',()=>{if(o.hover)o.hover(null);});
  gl.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?.88:1/.88);},{passive:false});
  return {V,show,ghost,stop(){V.stop();pts.clear();},frame,zoom,hitAt,view(n){const v=VIEWS[n];if(!v)return;const turn=Math.PI*2;c.theta=((c.theta%turn)+turn)%turn;if(c.theta>Math.PI)c.theta-=turn;let t=v[0];if(t-c.theta>Math.PI)t-=turn;if(c.theta-t>Math.PI)t+=turn;c.to=[t,v[1]];},get at(){return {...c};}};}
root.RabOrbit={create};
})(window);
