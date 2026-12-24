/* Test play for the map editor: walks a game (editor/model.js) in first person, with its heights, slopes and storeys.
   No 3D set-up of its own: it uses render/view3d.js. Positions are in squares, x east and y south, with angle 0 north,
   turning clockwise.
     const T=RabPlay.create({parent, game:()=>P, art:()=>manifest, artBase, ask(text,yesno)->Promise, onWhere(text), onEnd()})
     T.begin({map,storey,x,y,facing}); T.stop(); T.key(code,down); T.turn(radians) */
(function(root){
'use strict';
const E=root.RabMap,Shape=root.RabShape,Dr=root.RabDrawn,T3=root.THREE;
const EYE=1.3,GAP=.15,SPEED=4,TURN=2.3,DOOR=0x8a5a2a,GATE=0x6a2a22;
const DOT={place:0xffd860,door:0xc08a3a,event:0xa877e8,prop:0x7cdc8c,monster:0xff8a3a};
/* what gives light on a map: colour, how far (metres), how strong, how it flickers, how high it hangs */
const LAMPS={torch:{name:'Torch',colour:'#ff9a48',range:9,power:1.5,flicker:.3,up:1.5,fx:'torch'},fire:{name:'Fire',colour:'#ff8a38',range:12,power:1.8,flicker:.35,up:.7,fx:'fire'},lantern:{name:'Lantern',colour:'#ffd08c',range:10,power:1.5,flicker:.04,up:2},crystal:{name:'Blue crystal',colour:'#6ab0ff',range:8,power:1.4,flicker:.03,up:.6,fx:'spell'},glow:{name:'Green glow',colour:'#7dff7a',range:7,power:1.2,flicker:.08,up:.5}};
function create(o){
  const V=root.RabView3D.create({parent:o.parent,fov:72,near:.05,far:600,pixelRatio:'device',antialias:true,onError:e=>o.onWhere('The view stopped: '+e.message)});V.renderer.outputEncoding=T3.sRGBEncoding;
  const tex={},load=new T3.TextureLoader(),pic=(src,rep)=>{const k=src+(rep?'*':'');if(!tex[k]){const t=load.load(o.artBase+src);t.encoding=T3.sRGBEncoding;t.magFilter=T3.NearestFilter;if(rep)t.wrapS=t.wrapT=T3.RepeatWrapping;t.userData={keep:true};tex[k]=t;}return tex[k];};
  const flat=c=>new T3.Color(c).convertSRGBToLinear();
  let looks=null,parts3=null,lit=false,lamps=[];
  /* real light and shadow (render/looks.js), chosen with the Light button; otherwise the plain picture as before */
  function light(v){lit=!!v;if(lit&&!looks&&root.RabLooks){looks=root.RabLooks.attach(V,{unit:1});if(root.RabParticles)parts3=root.RabParticles.create(V);}if(!looks){lit=false;return false;}looks.set({on:lit});if(m)build();return lit;}
  function lightUp(){if(parts3)for(const f of lamps.fx||[])f.remove();lamps.fx=[];if(!lit){if(looks)looks.lamps([]);return;}const dungeon=m.style==='dungeon';looks.preset(dungeon?'dungeon':'town').set({on:true,ambient:dungeon?.3:.6,torch:dungeon?(lamps.length?.5:1.1):0});looks.sun(dungeon?null:{dir:[.5,.75,.4],colour:'#fff0d0',power:1.05,reach:34});V.setFog(null);looks.lamps(lamps.map((q,i)=>({key:m.id+i,x:q.x,y:q.y+q.L.up,z:q.z,colour:q.L.colour,range:q.L.range,power:q.L.power,flicker:q.L.flicker})));if(parts3)for(const q of lamps)if(q.L.fx)lamps.fx.push(parts3.at(q.L.fx,{x:q.x,y:q.y+q.L.up-.1,z:q.z}));looks.touch();}
  let m=null,s=0,world=null,p={x:0,y:0,a:0,h:0,r:null},keys={},on=false,busy=false,lastSq='',closeAsk=null,bump=0,st=null;
  /* rooms of any shape (editor/drawn.js): W walks them, p.r is the one the walker is in (null on the squares), gap says
     which sides of squares let onto one */
  let W=null,gap=null;const drawnMap=()=>{const d=Dr&&Dr.has(m);W=d?Dr.walker(m,E.walkOf(m)):null;gap=d?Dr.gaps(m):null;};
  const floorOf=(q,t)=>{const r=E.drawnAt(m,t.x,t.y,t);return r>=0?m.drawn.rooms[r].floor*m.step:E.floorAt(m,q,t.x,t.y);};
  // the storey whose floor a walker at this height could stand on at x,y on the squares, or null
  const squaresAt=(x,y)=>{const X=Math.floor(x),Y=Math.floor(y);if(!E.inside(m,X,Y))return null;let best=null,bd=Infinity;m.storeys.forEach((S,q)=>{if(E.solid(m,q,X,Y))return;const f=E.floorAt(m,q,X,Y),d=Math.abs(f-p.h);if(f-p.h<=E.walkOf(m).climb+1e-6&&d<bd){bd=d;best=q;}});return best;};
  // a side that lets onto the squares: can the squares just across it from the walker be stood on?
  const beyond=(e,x,y)=>{const ex=e.b[0]-e.a[0],ey=e.b[1]-e.a[1],l=Math.hypot(ex,ey)||1,t=Math.max(0,Math.min(1,((x-e.a[0])*ex+(y-e.a[1])*ey)/(l*l))),side=ex*(y-e.a[1])-ey*(x-e.a[0])>=0?1:-1;
    return squaresAt(e.a[0]+ex*t+ey/l*side*.3,e.a[1]+ey*t-ex/l*side*.3)!=null;};
  const fresh=()=>({open:new Set(),keys:0,taken:new Set(),used:new Set(),spawned:new Set(),off:new Set(),extra:[]});
  const id=t=>m.id+':'+s+':'+m.storeys[s].things.indexOf(t);
  const edgeId=(x,y,d)=>d===1?edgeId(x+1,y,3):d===2?edgeId(x,y+1,0):m.id+':'+s+':'+x+','+y+','+d;
  const openGate=(q,x,y,d)=>{const S=s;s=q;const r=E.getEdge(m,q,x,y,d)==='G'&&st.open.has(edgeId(x,y,d));s=S;return r;};
  // where the next square's floor is from here, at the very spot the walker crosses; null when it cannot be done
  const next=(x,y,d,at)=>E.step(m,s,x,y,d,{gate:openGate,at});
  // ---------- drawing ----------
  function build(){drawnMap();{const f=lamps.fx;lamps=[];lamps.fx=f;}if(world)V.dispose(world);world=V.group();const G=m.grid,[w,h]=m.size,dungeon=m.style==='dungeon';V.scene.background=flat(dungeon?0x000000:0x7aa8d8);if(dungeon)V.setFog(0x000000,4,32);else V.setFog(null);
    const parts={},NAME={diag:'wall',secret:'wall',half:'wall'};
    if(W)for(const f of Dr.faces(m)){if(f.k==='ceil'&&f.sky)continue;const k=f.k==='floor'?'f'+f.surf:f.k==='half'?'wall':f.k,q=parts[k]||(parts[k]={p:[],u:[]});for(const v of [0,1,2,0,2,3]){q.p.push(...f.p[v]);q.u.push(...f.uv[v]);}}
    for(const f of Shape.faces(m,{gate:openGate,gap})){if(f.k==='ceil'&&!dungeon&&!m.storeys.some((q,k)=>k!==f.s&&(q.base||0)>(m.storeys[f.s].base||0)&&q.surface[f.i]))continue;
      const k=f.k==='tread'||f.k==='riser'?f.k:f.k==='floor'?'f'+m.storeys[f.s].surface[f.i]:NAME[f.k]||f.k,q=parts[k]||(parts[k]={p:[],u:[]});for(const v of [0,1,2,0,2,3]){q.p.push(...f.p[v]);q.u.push(...f.uv[v]);}}
    const wall='textures/items_0'+(m.wall??1)+'.png',mat=k=>{const x={side:T3.DoubleSide};if(k==='wall')x.map=pic(wall,true);else if(k==='step')Object.assign(x,{map:pic(wall,true),color:0xb0a8a0});else if(k==='door')Object.assign(x,{color:flat(DOOR),transparent:true,opacity:.85});else if(k==='gate')x.color=flat(GATE);else if(k==='tread'||k==='riser')Object.assign(x,{map:pic('textures/items_03.png',true),color:k==='tread'?0xffffff:0x8f8a9a}),x.color=k==='tread'?new T3.Color(2.1,2,1.8):new T3.Color(1.1,1.05,1);else if(k==='ceil')Object.assign(x,{map:pic('textures/items_00.png',true),color:0x6a6058});
      else{const S=m.surfaces[+k.slice(1)]||{};if(S.ch==='.')Object.assign(x,{map:pic('textures/items_03.png',true),color:0xb8a890});else x.color=flat(o.colour(m,+k.slice(1))||'#777777');}return new T3.MeshBasicMaterial(x);};
    for(const k of Object.keys(parts)){const q=V.mesh(parts[k].p,parts[k].u,mat(k));q.frustumCulled=false;world.add(q);}
    m.storeys.forEach((S,q)=>{const list=S.things.map((t,i)=>[t,m.id+':'+q+':'+i]).concat(st.extra.filter(e=>e.map===m.id&&e.s===q).map(e=>[e,'']));
      for(const [t,k] of list){if(!E.inside(m,t.x,t.y)||(t.kind==='key'&&st.taken.has(k)))continue;const x=(t.x+.5+(t.dx||0))*G,z=(t.y+.5+(t.dy||0))*G,f=floorOf(q,t),mark=(col,r)=>{const g=new T3.Mesh(new T3.PlaneGeometry(r,r),new T3.MeshBasicMaterial({color:flat(col)}));g.rotation.x=-Math.PI/2;g.position.set(x,f+.03,z);world.add(g);};
        if(t.kind==='monster'||t.kind==='prop'||t.kind==='key'){const A=o.art(),who=t.kind==='key'?'crystals':t.name,set=A[who]&&(A[who].walk||A[who].angles);
          if(set){const z0=t.kind==='monster'?1.6:t.kind==='key'?.6:1.1;world.add(V.sprite(pic(who+'/'+set[0]),{x,y:f+z0/2,z,w:z0,h:z0}));}else{const b=new T3.Mesh(new T3.SphereGeometry(t.kind==='monster'?.35:.2,10,8),new T3.MeshBasicMaterial({color:flat(DOT[t.kind])}));b.position.set(x,f+.5,z);world.add(b);}}
        else if(t.kind==='lamp'){const L=LAMPS[t.name]||LAMPS.torch,c=new T3.Mesh(new T3.CylinderGeometry(.1,.07,.16,8),new T3.MeshBasicMaterial({color:flat(L.fx==='torch'||L.fx==='fire'?0x5a4632:L.colour)}));c.position.set(x,f+L.up-.14,z);c.userData.noShadow=true;world.add(c);if(!lit){const g=new T3.Mesh(new T3.SphereGeometry(.07,8,6),new T3.MeshBasicMaterial({color:flat(L.colour)}));g.position.set(x,f+L.up,z);world.add(g);}lamps.push({x,y:f,z,L});}
        else if(t.kind==='teleport')mark(st.off.has(k)?0x403050:0x9a70ff,G*.6);else if(t.kind==='plate')mark(st.used.has(k)?0x5a5448:0xb0a890,G*.6);
        else if(t.kind==='lever'){mark(st.used.has(k)?0x70d070:0xd08040,G*.4);const b=new T3.Mesh(new T3.BoxGeometry(.08,.7,.08),new T3.MeshBasicMaterial({color:flat(0x8a6a40)}));b.position.set(x,f+.35,z);b.rotation.z=st.used.has(k)?-.6:.6;world.add(b);}
        else if(t.kind==='ladder'){const up=m.storeys[q+1],H=up?((up.base||0)-(m.storeys[q].base||0))*m.step:3;for(const k of [-.25,.25]){const b=new T3.Mesh(new T3.BoxGeometry(.07,H,.07),new T3.MeshBasicMaterial({color:flat(0x8a6a40)}));b.position.set(x+k,f+H/2,z-G*.38);world.add(b);}for(let k=.25;k<H;k+=.3){const b=new T3.Mesh(new T3.BoxGeometry(.5,.05,.05),new T3.MeshBasicMaterial({color:flat(0x9a7a4a)}));b.position.set(x,f+k,z-G*.38);world.add(b);}}
        else if(t.kind==='block'){const b=new T3.Mesh(new T3.BoxGeometry((t.w||1)*G,t.high*m.step,(t.deep||1)*G),new T3.MeshBasicMaterial({map:pic('textures/items_04.png',true)}));b.position.set((t.x+(t.ox||0)+(t.w||1)/2)*G,((m.storeys[q].base||0)+t.low+t.high/2)*m.step,(t.y+(t.oy||0)+(t.deep||1)/2)*G);world.add(b);}
        else if(t.kind==='sign'){const b=new T3.Mesh(new T3.BoxGeometry(.7,.45,.06),new T3.MeshBasicMaterial({color:flat(0xb98d4e)}));b.position.set(x,f+.9,z);const c=new T3.Mesh(new T3.BoxGeometry(.08,.7,.08),new T3.MeshBasicMaterial({color:flat(0x7a5a30)}));c.position.set(x,f+.35,z);world.add(b,c);}}});
    lightUp();where();}
  // ---------- moving ----------
  const sq=()=>[Math.floor(p.x),Math.floor(p.y)];
  function place(map,storey,x,y){m=map;s=m.storeys[storey]?storey:0;p.x=x+.5;p.y=y+.5;{const g=m.storeys[s].diag&&m.storeys[s].diag[E.at(m,x,y)];if(g){const o={nw:[1,1],ne:[-1,1],se:[-1,-1],sw:[1,-1]}[g]||(g==='/'?[1,1]:[-1,1]);p.x+=o[0]*.22;p.y+=o[1]*.22;}}drawnMap();p.r=W&&E.solid(m,s,x,y)?W.locate(p.x,p.y):null;if(p.r!=null)s=0;p.h=p.r!=null?W.floor(p.r):E.floorAt(m,s,x,y);lastSq=m.id+':'+s+':'+x+','+y;build();}
  const crosses=(x0,y0,x1,y1)=>{const [cx,cy]=[Math.floor(x0),Math.floor(y0)],g=m.storeys[s].diag&&m.storeys[s].diag[E.at(m,cx,cy)];if(!g)return false;const side=(x,y)=>g==='/'||g==='nw'||g==='se'?(x-cx)+(y-cy)-1:(x-cx)-(y-cy);const a=side(x0,y0),b=side(x1,y1);return a*b<0||Math.abs(b)<.12&&Math.abs(b)<Math.abs(a);};
  function move(dx,dy){
    if(W){if(p.r!=null){const q=W.move(p,dx,dy,p.h,beyond);if(q.stuck)return;if(q.r==null){const g=squaresAt(q.x,q.y);if(g==null)return;p.r=null;if(g!==s){s=g;where();}}else p.r=q.r;p.x=q.x;p.y=q.y;return;}
      if(W.locate(p.x+dx,p.y+dy)!=null){const q=W.move({x:p.x,y:p.y,r:null},dx,dy,p.h);if(!q.stuck&&q.r!=null){p.x=q.x;p.y=q.y;p.r=q.r;if(s){s=0;where();}}return;}}
    const [cx,cy]=sq(),nx=p.x+dx,ny=p.y+dy;if(crosses(p.x,p.y,nx,ny))return;const d=dx>0?1:dx<0?3:dy>0?2:0,X=Math.floor(nx),Y=Math.floor(ny);
    if(X!==cx||Y!==cy){const at=[d===1?1:d===3?0:Math.max(0,Math.min(1,p.x-cx)),d===2?1:d===0?0:Math.max(0,Math.min(1,p.y-cy))],n=next(cx,cy,d,at);if(!n)return touch(cx,cy,d);if(p.h>E.floorAt(m,s,cx,cy,...at)+.9&&!n.link)return;
      if(n.link){const to=o.game().maps.find(q=>q.id===m.links[E.SIDES[d]]);if(!to)return;const [ax,ay]=E.arrive(m,to,d,cx,cy),q=to.storeys[s]&&!E.solid(to,s,ax,ay)?s:0;if(E.solid(to,q,ax,ay)){if(!busy&&performance.now()-bump>1500){bump=performance.now();ask('The way is blocked on the other side.',false);}return;}place(to,q,ax,ay);return;}
      if(inBlock(nx,ny))return;if(n.s!==s){s=n.s;where();}}
    else if(inBlock(nx,ny))return;
    p.x=nx;p.y=ny;const [x,y]=sq(),fx=p.x-x,fy=p.y-y,shut=k=>{if(gap&&gap(x,y,k))return false;if(next(x,y,k,[k===1?1:k===3?0:fx,k===2?1:k===0?0:fy]))return false;if(E.getEdge(m,s,x,y,k)==='G')touch(x,y,k);return true;};
    if(fx<GAP&&shut(3))p.x=x+GAP;if(fx>1-GAP&&shut(1))p.x=x+1-GAP;if(fy<GAP&&shut(0))p.y=y+GAP;if(fy>1-GAP&&shut(2))p.y=y+1-GAP;}
  // blocks: walk on top of a low one, and never through one
  const blocks=()=>m.storeys[s].things.filter(t=>t.kind==='block'),over=(t,x,y,r)=>{const X=t.x+(t.ox||0),Y=t.y+(t.oy||0);return x+r>X&&x-r<X+(t.w||1)&&y+r>Y&&y-r<Y+(t.deep||1);},tall=t=>[((m.storeys[s].base||0)+t.low)*m.step,((m.storeys[s].base||0)+t.low+t.high)*m.step];
  const inBlock=(x,y)=>blocks().some(t=>{const [a,b]=tall(t);return over(t,x,y,.12)&&b>p.h+E.walkOf(m).climb&&a<p.h+E.HEAD&&!over(t,p.x,p.y,.12);});
  const ground=(x,y)=>{let g=E.floorAt(m,s,x,y,p.x-x,p.y-y);for(const t of blocks()){const b=tall(t)[1];if(over(t,p.x,p.y,0)&&b>g&&b<=p.h+E.walkOf(m).climb)g=b;}return g;};
  const where=()=>o.onWhere(m.name+(m.storeys.length>1?' · '+(m.storeys[s].id||'storey '+s):'')+(st.keys?' · keys '+st.keys:''));
  async function touch(x,y,d){if(E.getEdge(m,s,x,y,d)!=='G'||st.open.has(edgeId(x,y,d))||busy||performance.now()-bump<1500)return;bump=performance.now();
    if(st.keys>0){if(await ask('The gate is locked. Use a key?',true)&&on){st.keys--;st.open.add(edgeId(x,y,d));build();}}else await ask('The gate is shut. A lever, a plate or a key might open it.',false);bump=performance.now();}
  function ask(text,yesno){busy=true;keys={};route=null;return new Promise(res=>{const done=v=>{if(closeAsk!==done)return;closeAsk=null;busy=false;res(v);};closeAsk=done;o.ask(text,yesno,done);});}
  // ---------- things ----------
  function work(g){const said=[];let n=0;for(let d=0;d<4;d++)if(E.getEdge(m,s,g.x,g.y,d)==='G'){const k=edgeId(g.x,g.y,d);if(st.open.has(k))st.open.delete(k);else st.open.add(k);n++;}
    if(n)said.push('You hear a gate grind.');for(const t of m.storeys[s].things.filter(t=>t.x===g.x&&t.y===g.y)){if(t.kind==='spawner'&&spawn(t))said.push('Something stirs!');if(t.kind==='teleport'){const k=id(t);if(st.off.has(k))st.off.delete(k);else st.off.add(k);said.push('The air hums.');}}
    build();return said.join(' ');}
  function spawn(t){const k=id(t);if(st.spawned.has(k))return false;st.spawned.add(k);const n=Math.max(1,Math.min(6,t.count||1));for(let q=0;q<n;q++){const a=q/n*Math.PI*2,r=n>1?.28:0;st.extra.push({kind:'monster',name:t.name,map:m.id,s,x:t.x,y:t.y,dx:Math.cos(a)*r,dy:Math.sin(a)*r});}return true;}
  async function enter(){const [x,y]=sq(),k=m.id+':'+s+':'+x+','+y;if(k===lastSq)return;lastSq=k;const here=m.storeys[s].things.filter(t=>t.x===x&&t.y===y);
    for(const t of here){
      if(t.kind==='sign')await ask(t.text||'',false);
      else if(t.kind==='key'&&!st.taken.has(id(t))){st.taken.add(id(t));st.keys++;build();await ask('You pick up the '+(t.name||'key')+'.',false);}
      else if(t.kind==='lever'){if(await ask(t.words||'Pull the lever?',true)&&on){const q=id(t);if(st.used.has(q))st.used.delete(q);else st.used.add(q);const w=work(t.target||t);if(w)await ask(w,false);}}
      else if(t.kind==='plate'&&!st.used.has(id(t))){st.used.add(id(t));const w=work(t.target||t);await ask((t.words||'Click! A plate sinks under your feet.')+(w?' '+w:''),false);}
      else if(t.kind==='spawner'&&!m.storeys[s].things.some(q=>(q.kind==='lever'||q.kind==='plate')&&q.target&&q.target.x===t.x&&q.target.y===t.y)&&spawn(t)){build();await ask('Monsters burst out!',false);}
      else if(t.kind==='teleport'&&!st.off.has(id(t))){if(E.inside(m,t.tx,t.ty))place(m,t.ts|0,t.tx,t.ty);return;}
      else if(t.kind==='doorway'){if(await ask(t.ask||'Go through?',true)&&on){const to=o.game().maps.find(q=>q.id===t.to);if(to)place(to,t.ts|0,Math.min(to.size[0]-1,t.tx|0),Math.max(0,Math.min(to.size[1]-1,E.gameY(to,t.ty|0))));return;}}
      if(!on)return;}
    for(const [q,up] of [[s,true],[s-1,false]])if(m.storeys[q]&&m.storeys[q].things.some(t=>t.kind==='ladder'&&t.x===x&&t.y===y)&&m.storeys[q+1]){if(await ask(up?'Climb up the ladder?':'Climb down the ladder?',true)&&on)place(m,up?q+1:q,x,y);return;}}
  // walking there by itself: the shortest way over the squares, across storeys, through whatever is open
  let route=null;
  function walkTo(x,y,q=s){route=null;if(!on||busy||!E.inside(m,x,y)||E.solid(m,q,x,y))return false;const [cx,cy]=sq(),key=(a,b,c)=>a+','+b+','+c,from=new Map([[key(s,cx,cy),null]]),Q=[[s,cx,cy]];
    for(let k=0;k<Q.length;k++){const [a,b,c]=Q[k];if(a===q&&b===x&&c===y){const out=[];for(let n=Q[k];n;n=from.get(key(...n)))out.unshift(n);route={m,list:out.slice(1),t:0};return true;}for(let d=0;d<4;d++){const n=E.step(m,a,b,c,d,{gate:openGate});if(!n||n.link||from.has(key(n.s,n.x,n.y)))continue;from.set(key(n.s,n.x,n.y),Q[k]);Q.push([n.s,n.x,n.y]);}}return false;}
  function follow(dt){if(!route||route.m!==m||!route.list.length||(route.t+=dt)>20){route=null;return;}const [q,x,y]=route.list[0],dx=x+.5-p.x,dy=y+.5-p.y,far=Math.hypot(dx,dy);if(s===q&&far<.12){route.list.shift();route.t=0;return;}
    const want=Math.atan2(dx,-dy),turn=((want-p.a+Math.PI*3)%(Math.PI*2))-Math.PI;p.a+=Math.max(-5*dt,Math.min(5*dt,turn));const v=Math.min(far,SPEED*1.3*Math.min(dt,.05)/m.grid);if(Math.abs(turn)<1){const X=dx/far*v,Y=dy/far*v;if(X)move(X,0);if(Y&&!busy)move(0,Y);}}
  function tick(dt){if(parts3)parts3.update(dt);if(!on)return;const K=(...c)=>c.some(k=>keys[k]);
    if(!busy){if(K('ArrowLeft','KeyQ','Ttl'))p.a-=TURN*dt;if(K('ArrowRight','KeyE','Ttr'))p.a+=TURN*dt;const f=K('KeyW','ArrowUp','Tfwd')-K('KeyS','ArrowDown','Tback'),r=K('KeyD','Tright')-K('KeyA','Tleft'),go=f||r,v=SPEED*(K('ShiftLeft','ShiftRight')?2:1)*Math.min(dt,.05)/m.grid;
      if(go)route=null;else if(route)follow(dt);
      if(f||r){const S=Math.sin(p.a),C=Math.cos(p.a),n=Math.hypot(f,r),dx=(S*f+C*r)/n*v,dy=(-C*f+S*r)/n*v;if(dx)move(dx,0);if(dy&&!busy)move(0,dy);}if(!busy)enter();}
    const [x,y]=sq(),g=p.r!=null?W.floor(p.r):ground(x,y),room=(p.r!=null?W.ceil(p.r):E.ceilAt(m,s,x,y))-g;if(p.h>g+.7){p.v=(p.v||0)+12*dt;p.h=Math.max(g,p.h-p.v*dt);}else{p.v=0;p.h+=(g-p.h)*Math.min(1,dt*12);}
    V.camera.position.set(p.x*m.grid,p.h+Math.max(.4,Math.min(EYE,room-.2)),p.y*m.grid);V.camera.rotation.set(0,-p.a,0);}
  return {V,light,get lit(){return lit;},begin(at){st=fresh();route=null;on=true;busy=false;closeAsk=null;keys={};const map=o.game().maps.find(q=>q.id===at.map)||o.game().maps[0];p.a=Math.max(0,E.SIDES.indexOf(at.facing))*Math.PI/2;place(map,at.storey||0,at.x,at.y);if(at.dx||at.dy){p.x+=at.dx||0;p.y+=at.dy||0;if(W&&p.r!=null){p.r=W.locate(p.x,p.y,p.r);if(p.r!=null)p.h=W.floor(p.r);}}V.fit();V.start(tick);},
    stop(){on=false;keys={};if(closeAsk)closeAsk(false);V.stop();},key(c,down){keys[c]=down;},clear(){keys={};},walkTo,get walking(){return !!route;},turn(a){if(on&&!busy){p.a+=a;route=null;}},get at(){return {map:m,storey:s,x:p.x,y:p.y,a:p.a,h:p.h};},get state(){return st;},get busy(){return busy;}};}
root.RabPlay={create,LAMPS};
})(window);
