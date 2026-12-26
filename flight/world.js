/* Rabblings Engine, shared by the flight games: a Rabblings level (levels/level.js) drawn as a world to fly over. Our own
   code and our own art (flight/art/), with no game's files.

     RabFlyWorld.build(THREE, level, o) -> W: {group, land, heightAt(x, z), groundAt(x, z), targets, places, update(camera, dt, look),
                                               tint(colour), stats(), dispose()}
       level   a level with land (levels/level.js); x east, y north on the map, the world is x east, y up, z = -y
       o       {trees: true, far: metres to draw trees within (3500)}
     heightAt  the land's own height, as drawn (flight/land.js's triangles); groundAt the same with the buildings' roofs on it,
               so a plane can hit a hangar (and land on nothing taller than the grass)
     targets   every building as a ground target for flight/mission.js (map metres, with a box and a strength), knocked flat when destroyed
     update    once a frame, between frames: the land's pieces near the camera, the trees about it, the water's ripples

   The ground: the land types' colours in a picture one pixel a cell (fields vary block by block), smoothed between cells and
   their edges broken up by noise, lit by the sun, with our ground pictures worked into it near the plane (flight/art.js
   groundGLSL, the same as the older games' Rabblings ground). Water is one sheet at the level's water height. Runways are
   our concrete (flight/art.js runways); roads and railways ribbons laid on the land; towns and airfields are separate
   buildings (boxes with roofs for now: placeholders for models to come), trees drawn about the camera from the level's
   scatter, the same trees every time from its seed. */
(function(root){
'use strict';
const LV=()=>root.RabLevel||require('../levels/level.js'),GEN=()=>root.RabLandGen||require('../levels/landgen.js'),ART=()=>root.RabFlyArt||null,FL=()=>root.RabFlyLook||null;
/* the land types' colours, sRGB: near the means of our ground pictures, so the pictures lend detail without changing them */
const COLOUR={grass:[86,100,50],fields:[122,110,72],forest:[44,56,32],mud:[96,82,64],water:[70,86,84],snow:[228,232,236],sand:[176,162,120],concrete:[150,148,142],town:[104,100,72],rock:[112,108,100]};
const CROPS=[[132,118,70],[150,132,78],[96,108,54],[110,92,66],[124,124,64],[104,116,60]];   /* fields block by block: stubble, wheat, green crop, ploughed, rape, grass ley */

/* ---------- the buildings: boxes and roofs, by kind, metres ---------- */
const BRICK=[[188,176,150],[170,120,96],[200,190,170],[150,104,84],[176,168,150]],SLATE=[[96,70,62],[78,80,86],[120,74,58],[90,88,84]];
const KINDS={
  house:{w:8,d:10,h:5,roof:'gable',rh:3.2,walls:BRICK,roofs:SLATE,strength:2000},
  barn:{w:12,d:22,h:6,roof:'gable',rh:4,walls:[[140,110,84],[120,90,70]],roofs:[[70,66,60],[90,60,48]],strength:3000},
  church:{w:11,d:26,h:9,roof:'gable',rh:6,walls:[[170,166,150]],roofs:[[80,82,88]],tower:{w:6,h:20,spire:9},strength:6000},
  hangar:{w:32,d:38,h:9,roof:'arch',rh:7,walls:[[110,112,100],[98,104,92]],roofs:[[92,96,86]],strength:8000},
  tower:{w:7,d:7,h:8,roof:'flat',rh:.6,walls:[[200,198,186]],roofs:[[60,64,70]],glass:true,strength:2500},
  hut:{w:6,d:14,h:.4,roof:'arch',rh:3,walls:[[96,100,88]],roofs:[[96,100,88],[86,92,80]],strength:1200},
  tent:{w:5,d:5,h:.2,roof:'tent',rh:3,walls:[[120,120,96]],roofs:[[128,124,98]],strength:600},
  tank:{w:8,d:8,h:6,roof:'round',rh:.5,walls:[[170,170,160],[150,150,140]],roofs:[[140,140,130]],strength:3000},
  shed:{w:10,d:15,h:4,roof:'gable',rh:1.5,walls:[[120,110,96]],roofs:[[90,90,88]],strength:1500},
  windsock:{w:.3,d:.3,h:7,roof:'flat',rh:.1,walls:[[200,200,200]],roofs:[[230,120,40]],sock:true,strength:200}};

function partGeos(T,k){const K=KINDS[k],out=[];
  const box=(w,h,d,y)=>{const g=new T.BoxGeometry(w,h,d);g.translate(0,y+h/2,0);return g;};
  if(K.roof==='round'){const g=new T.CylinderGeometry(K.w/2,K.w/2,K.h,14);g.translate(0,K.h/2,0);out.push(['walls',g]);const r=new T.CylinderGeometry(K.w*.3,K.w/2,K.rh,14);r.translate(0,K.h+K.rh/2,0);out.push(['roof',r]);return out;}
  out.push(['walls',box(K.w,K.h,K.d,0)]);
  if(K.roof==='gable'){/* a prism along the building's length */const s=new T.Shape();s.moveTo(-K.w/2-.4,0);s.lineTo(K.w/2+.4,0);s.lineTo(0,K.rh);s.lineTo(-K.w/2-.4,0);
    const g=new T.ExtrudeGeometry(s,{depth:K.d+.6,bevelEnabled:false});g.translate(0,K.h,-K.d/2-.3);out.push(['roof',g]);}
  else if(K.roof==='arch'){/* a half cylinder lying along the building, its flat side down */const c=new T.CylinderGeometry(K.w/2,K.w/2,K.d,16,1,false,-Math.PI/2,Math.PI);c.rotateX(-Math.PI/2);c.scale(1,K.rh/(K.w/2),1);c.translate(0,K.h,0);out.push(['roof',c]);}
  else if(K.roof==='tent'){const g=new T.ConeGeometry(K.w*.72,K.rh,4);g.rotateY(Math.PI/4);g.translate(0,K.h+K.rh/2,0);out.push(['roof',g]);}
  else out.push(['roof',box(K.w+.6,K.rh,K.d+.6,K.h)]);
  if(K.tower){const t=K.tower;out.push(['walls',box(t.w,t.h,t.w,0).translate(0,0,K.d/2+t.w/2-.5)]);const sp=new T.ConeGeometry(t.w*.62,t.spire,4);sp.rotateY(Math.PI/4);sp.translate(0,t.h+t.spire/2,K.d/2+t.w/2-.5);out.push(['roof',sp]);}
  if(K.glass)out.push(['glass',box(K.w+.2,1.6,K.d+.2,K.h-1.9)]);
  if(K.sock){const g=new T.ConeGeometry(.45,2.4,8,1,true);g.rotateZ(Math.PI/2);g.translate(1.3,K.h-.6,0);out.push(['roof',g]);}
  return out;}
/* the height of a kind's top, for groundAt and for the target's box */
const topOf=k=>{const K=KINDS[k];return K.h+K.rh+(K.tower?K.tower.h+K.tower.spire-K.h-K.rh:0);};

/* our ground pictures worked into the land's colours by its own types (the weights), each picture divided by its mean so
   it lends detail and keeps the colour: the grass close to, the fields' patchwork from higher up, the woods' crowns, mud */
const ART_GLSL=`
vec3 landArt(vec4 wt,vec2 p,float dist){
  float n1=1.-smoothstep(250.,2400.,dist),n2=1.-smoothstep(2500.,18000.,dist);
  vec3 g=texture2D(uArtGrass,p/42.).rgb/uMGrass,gf=texture2D(uArtGrass,p/23.+.4).rgb/uMGrass;
  vec3 f=(texture2D(uArtFields,p/1300.+.37).rgb+texture2D(uArtFields,mat2(.8,-.6,.6,.8)*p/1730.).rgb)*.5/uMFields;
  vec3 o=texture2D(uArtForest,p/260.).rgb/uMForest,m=texture2D(uArtMud,p/310.).rgb/uMMud;
  vec3 rg=mix(vec3(1.),g,n1)*mix(vec3(1.),f,n2*.25*(1.-n1*.7));
  vec3 rf=mix(vec3(1.),f,n2*.7)*mix(vec3(1.),gf,n1*.5);
  vec3 ro=mix(vec3(1.),o,max(n1,n2*.7)),rm=mix(vec3(1.),m,max(n1*.7,n2*.35));
  float wm=max(0.,1.-wt.r-wt.g-wt.b-wt.a);
  vec3 r=rf*wt.r+ro*wt.g+rg*wt.b+vec3(1.)*wt.a+rm*wm;
  r=pow(r,vec3(1.6));float k=texture2D(uArtGrain,p/9.).g/.37;r*=mix(1.,k,n1*.3*(1.-smoothstep(60.,600.,dist)));
  return clamp(r,vec3(.3),vec3(2.));}`;
function build(THREE,level,o){o=o||{};const T=THREE,L=level,D=L.land,[w,h]=D.size,cell=D.cell,W1=w+1,ox=D.origin[0],oy=D.origin[1],names=D.typeNames||LV().TYPES;
  const group=new T.Group();group.name='rab-world';
  /* ----- the land ----- */
  const colour=new Uint8Array(w*h*4),hash=(a,b)=>{let x=(a*73856093^b*19349663)>>>0;x=(x^x>>>13)*1274126177>>>0;return ((x^x>>>16)>>>0)/4294967296;};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const t=names[D.types[j*w+i]],q=(j*w+i)*4;let c=COLOUR[t]||COLOUR.grass;
    if(t==='fields')c=CROPS[Math.floor(hash(Math.floor(i/7+.3*Math.sin(j*.21)),Math.floor(j/5))*CROPS.length)];
    const v=.94+.12*hash(i,j);colour[q]=Math.min(255,c[0]*v);colour[q+1]=Math.min(255,c[1]*v);colour[q+2]=Math.min(255,c[2]*v);colour[q+3]=t==='water'?0:255;}
  /* which of our ground pictures each cell takes its detail from: fields, forest, grass and water (the rest: mud), smoothed between cells */
  const wts=new Uint8Array(w*h*4),WT={fields:0,forest:1,grass:2,town:2,water:3,sand:-1,mud:-1,concrete:-2,snow:-2,rock:-1};
  for(let k=0;k<w*h;k++){const c=WT[names[D.types[k]]];if(c>=0)wts[k*4+c]=255;else if(c===-2){wts[k*4]=wts[k*4+1]=wts[k*4+2]=wts[k*4+3]=63;}}   /* -2: plain, the colour as it is */
  const wmap=new T.DataTexture(wts,w,h,T.RGBAFormat);wmap.magFilter=T.LinearFilter;wmap.minFilter=T.LinearMipmapLinearFilter;wmap.generateMipmaps=true;wmap.needsUpdate=true;
  const cmap=new T.DataTexture(colour,w,h,T.RGBAFormat);cmap.magFilter=T.LinearFilter;cmap.minFilter=T.LinearMipmapLinearFilter;cmap.generateMipmaps=true;cmap.wrapS=cmap.wrapT=T.ClampToEdgeWrapping;cmap.needsUpdate=true;
  const U={uCol:{value:cmap},uWt:{value:wmap},uMap:{value:new T.Vector4(ox,oy,w*cell,h*cell)},uCell:{value:cell},uDet:{value:FL()?FL().detail(T):null},uCam:{value:new T.Vector3()},uT:{value:0},uArtOn:{value:0},uWater:{value:D.water}};
  const art=ART()&&root.document?ART().textures(T):null;if(art)art.onReady(()=>{U.uArtOn.value=1;});
  const mat=new T.MeshLambertMaterial({color:0xffffff});
  mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U);
    for(const k of ['Grass','Fields','Forest','Mud','Water','Grain'])sh.uniforms['uArt'+k]={value:art?art[k.toLowerCase()]:null};
    for(const k of ['Grass','Fields','Forest','Mud','Water'])sh.uniforms['uM'+k]={value:new T.Vector3(...(ART()?ART().MEAN[k.toLowerCase()]:[.5,.5,.5]))};
    sh.vertexShader='varying vec3 vWp;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader='varying vec3 vWp;uniform sampler2D uCol,uDet,uWt;uniform vec4 uMap;uniform float uCell,uT,uArtOn,uWater;uniform vec3 uCam;\nuniform sampler2D uArtGrass,uArtFields,uArtForest,uArtMud,uArtWater,uArtGrain;uniform vec3 uMGrass,uMFields,uMForest,uMMud,uMWater;\n'+
      ART_GLSL+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`
 {vec2 mp=vec2(vWp.x,-vWp.z);float dist=length(vWp-uCam);
  /* the cell's colour, its edges wandering so the land does not show its grid */
  vec3 n1=texture2D(uDet,mp*.00041).rgb,n2=texture2D(uDet,mp*.0023).rgb;
  vec2 uv=(mp-uMap.xy+(n1.rg-.5)*uCell*2.2+(n2.gb-.5)*uCell*.7)/uMap.zw;
  vec4 c4=texture2D(uCol,uv);vec3 col=pow(c4.rgb,vec3(2.2));
  float shore=smoothstep(uWater+2.5,uWater+.3,vWp.y);col=mix(col,pow(vec3(.47,.42,.33),vec3(2.2)),shore*.8);   /* mud and shingle at the water's edge */
  if(uArtOn>.5)col*=landArt(texture2D(uWt,uv),mp,dist);
  float g=(n2.r-.5)*.22*(1.-smoothstep(2000.,9000.,dist))+(n1.b-.5)*.18;col*=1.+g;
  float cs=smoothstep(.52,.7,texture2D(uDet,(mp+vec2(uT*9.,uT*5.))*.00005).r);col*=1.-cs*.22;   /* cloud shadows drifting over */
  diffuseColor.rgb*=col;}`);};
  mat.customProgramCacheKey=()=>'rab-world-land';
  const land=root.RabFlyLand.build(T,{n:w,nd:h,cell,height:(x,y)=>D.heights[y*W1+x],square:()=>({key:'_',uv:[[0,0],[1,0],[1,1],[0,1]]}),keys:['_'],picture:()=>null,material:()=>mat,chunk:32,near:9000,mid:24000});   /* big pieces: fewer draws (169 for a 40 km map) */
  land.group.position.set(ox,0,-oy);group.add(land.group);
  const heightAt=(x,z)=>land.heightAt(x-ox,z+oy);
  /* ----- the water: one sheet at the water's height, a little beyond the map ----- */
  let water=null;{const g=new T.PlaneGeometry(w*cell+4000,h*cell+4000,1,1);g.rotateX(-Math.PI/2);const m=new T.MeshPhongMaterial({color:0x4d6670,specular:0x3a4a55,shininess:60});
    if(art){m.map=art.water;m.map.repeat&&m.map.repeat.set((w*cell+4000)/240,(h*cell+4000)/240);m.color.setHex(0xa8b8bc);}
    water=new T.Mesh(g,m);water.position.set(ox+w*cell/2,D.water-.15,-(oy+h*cell/2));water.name='rab-water';group.add(water);}
  /* ----- runways ----- */
  const places=L.places||[],fields=places.filter(p=>p.runways&&p.runways.length);
  const runways=[];for(const p of fields){const rs=p.runways.map(r=>({x:r.x,y:r.y,len:r.length,wid:r.width,ang:Math.PI/2-r.heading*Math.PI/180}));
    if(ART()&&root.document){const g=ART().runways(T,rs,{y:heightAt(p.x,-p.y)+.12,colour:0xd0d0cc});g.children.forEach(m=>{m.material.fog=true;});group.add(g);runways.push(g);}}
  /* ----- roads and railways: ribbons on the land ----- */
  {const P=[],C=[],push=(x,z,c)=>{P.push(x,heightAt(x,z)+.35,z);C.push(...c);};
    for(const l of (L.lines||[])){if(l.kind!=='road'&&l.kind!=='rail')continue;const pts=GEN().smooth(l.points,120),hw=(l.width||6)/2,c=l.kind==='rail'?[.24,.21,.19]:[.36,.34,.3];
      for(let k=0;k+1<pts.length;k++){const [ax,ay]=pts[k],[bx,by]=pts[k+1],len=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(len/25));const nx=-(by-ay)/len*hw,ny=(bx-ax)/len*hw;
        for(let s=0;s<n;s++){const t0=s/n,t1=(s+1)/n,x0=ax+(bx-ax)*t0,y0=ay+(by-ay)*t0,x1=ax+(bx-ax)*t1,y1=ay+(by-ay)*t1;
          if(heightAt(x0,-y0)<D.water||heightAt(x1,-y1)<D.water)continue;   /* the bridge carries it over the water */
          push(x0+nx,-(y0+ny),c);push(x1+nx,-(y1+ny),c);push(x1-nx,-(y1-ny),c);push(x0+nx,-(y0+ny),c);push(x1-nx,-(y1-ny),c);push(x0-nx,-(y0-ny),c);}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();
    const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));m.name='rab-roads';m.renderOrder=1;group.add(m);}
  /* ----- bridges: a deck and two piers ----- */
  for(const b of places.filter(p=>p.kind==='bridge')){const a=b.heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),hl=(b.length||150)/2,e1=heightAt(b.x-ux*hl,-(b.y-uy*hl)),e2=heightAt(b.x+ux*hl,-(b.y+uy*hl)),top=Math.max(e1,e2,D.water+4)+.6;
    const g=new T.Group(),stone=new T.MeshLambertMaterial({color:0x8d877a});const deck=new T.Mesh(new T.BoxGeometry(b.width||8,1.2,b.length||150),stone);deck.position.y=top;g.add(deck);
    for(const s of [-.3,0,.3]){const p=new T.Mesh(new T.BoxGeometry((b.width||8)*.7,top-D.water+3,3),stone);p.position.set(0,(top+D.water-3)/2,s*(b.length||150));g.add(p);}
    g.position.set(b.x,0,-b.y);g.rotation.y=-a;g.name='bridge';group.add(g);b.deck=top;}
  /* ----- the buildings ----- */
  const targets=[],byKind=new Map(),solid=new Map(),SC=60,skey=(i,j)=>i*100003+j;
  for(const ob of (L.objects||[])){if(!KINDS[ob.kind])continue;if(!byKind.has(ob.kind))byKind.set(ob.kind,[]);byKind.get(ob.kind).push(ob);}
  const tmpM=new T.Matrix4(),tq=new T.Quaternion(),tp=new T.Vector3(),ts=new T.Vector3(),Y=new T.Vector3(0,1,0),col=new T.Color();
  for(const [k,list] of byKind){const K=KINDS[k],parts=partGeos(T,k);
    const meshes=parts.map(([role,g])=>{const m=new T.InstancedMesh(g,new T.MeshLambertMaterial({color:role==='glass'?0x6f8a9a:0xffffff}),list.length);m.name='rab-'+k+'-'+role;m.userData.role=role;group.add(m);return m;});
    list.forEach((ob,i)=>{const s=ob.scale||1,x=ob.x,y=ob.y,hd=(ob.heading||0)*Math.PI/180,hw=K.w*s/2,hd2=K.d*s/2;
      /* set on the lowest corner of its footprint, so no building hangs over a slope */
      let base=1e9;for(const [a,b] of [[-hw,-hd2],[hw,-hd2],[hw,hd2],[-hw,hd2],[0,0]]){const cx=x+a*Math.cos(hd)+b*Math.sin(hd),cy=y-a*Math.sin(hd)+b*Math.cos(hd);base=Math.min(base,heightAt(cx,-cy));}base-=.3;
      const pick=(arr,salt)=>arr[Math.floor(((Math.abs(Math.sin(x*12.9898+y*78.233+salt))*43758.5453)%1)*arr.length)];
      tq.setFromAxisAngle(Y,-hd);tp.set(x,base,-y);ts.set(s,s,s);tmpM.compose(tp,tq,ts);
      meshes.forEach(m=>{m.setMatrixAt(i,tmpM);const c=m.userData.role==='walls'?pick(K.walls,1):m.userData.role==='roof'?pick(K.roofs,2):[255,255,255];col.setRGB(c[0]/255,c[1]/255,c[2]/255);if(col.convertSRGBToLinear)col.convertSRGBToLinear();m.setColorAt(i,col);});
      const top=base+topOf(k)*s;ob.base=base;
      /* for groundAt: the roof's height over its footprint (a box about its middle, turned) */
      const R=Math.hypot(hw,hd2);for(let a=Math.floor((x-R)/SC);a<=Math.floor((x+R)/SC);a++)for(let b=Math.floor((y-R)/SC);b<=Math.floor((y+R)/SC);b++){const key=skey(a,b);if(!solid.has(key))solid.set(key,[]);solid.get(key).push({x,y,c:Math.cos(hd),s:Math.sin(hd),hw,hd:hd2,top,ob});}
      const hide=()=>{ob.down=true;tq.setFromAxisAngle(Y,-hd);tp.set(x,base,-y);ts.set(s*1.1,s*.12,s*1.1);tmpM.compose(tp,tq,ts);meshes.forEach(m=>{m.setMatrixAt(i,tmpM);m.instanceMatrix.needsUpdate=true;});};
      if(k!=='windsock'&&k!=='tent')targets.push({x,y,h:base,heading:hd,kind:k,name:k,place:ob.place||'',strength:K.strength,box:[-hw,-hd2,0,hw,hd2,topOf(k)*s],hide});});
    meshes.forEach(m=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.computeBoundingSphere&&m.computeBoundingSphere();});}
  function groundAt(x,z){let g=heightAt(x,z);const y=-z,list=solid.get(skey(Math.floor(x/SC),Math.floor(y/SC)));
    if(list)for(const b of list){if(b.ob.down)continue;const dx=x-b.x,dy=y-b.y,a=dx*b.c-dy*b.s,c=dx*b.s+dy*b.c;if(Math.abs(a)<=b.hw&&Math.abs(c)<=b.hd&&b.top>g)g=b.top;}
    for(const b of places)if(b.deck&&Math.abs(x-b.x)<(b.length||150)&&Math.abs(y-b.y)<(b.length||150)){const a=b.heading*Math.PI/180,dx=x-b.x,dy=y-b.y,al=dx*Math.sin(a)+dy*Math.cos(a),ac=dx*Math.cos(a)-dy*Math.sin(a);if(Math.abs(al)<(b.length||150)/2&&Math.abs(ac)<(b.width||8)/2)g=Math.max(g,b.deck+.6);}
    return g;}
  /* ----- trees about the camera, the same every time from the level's scatter ----- */
  const MAXT=o.maxTrees||16000,treeFar=o.far||3500;let trees=null,bush=null,lastAt=null;
  if(o.trees!==false&&(L.scatter||[]).length){const tg=new T.ConeGeometry(3,8,7);tg.translate(0,6.5,0);const trunk=new T.CylinderGeometry(.35,.45,2.6,5);trunk.translate(0,1.3,0);
    /* one geometry for a tree, its crown and trunk coloured apart */
    const merge=(a,b,ca,cb)=>{const ga=a.toNonIndexed(),gb=b.toNonIndexed(),pa=ga.attributes.position.array,pb=gb.attributes.position.array,P=new Float32Array(pa.length+pb.length);P.set(pa);P.set(pb,pa.length);
      const C=new Float32Array(P.length);for(let i=0;i<P.length;i+=3){const c=i<pa.length?ca:cb;C[i]=c[0];C[i+1]=c[1];C[i+2]=c[2];}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('color',new T.BufferAttribute(C,3));g.computeVertexNormals();return g;};
    trees=new T.InstancedMesh(merge(tg,trunk,[1,1,1],[.42,.33,.25]),new T.MeshLambertMaterial({vertexColors:true}),MAXT);trees.name='rab-trees';trees.setColorAt(0,new T.Color(1,1,1));trees.count=0;trees.frustumCulled=false;group.add(trees);
    const bg=new T.IcosahedronGeometry(2.2,0);bg.translate(0,1.4,0);bush=new T.InstancedMesh(bg,new T.MeshLambertMaterial({color:0xffffff}),4000);bush.name='rab-bushes';bush.setColorAt(0,new T.Color(1,1,1));bush.count=0;bush.frustumCulled=false;group.add(bush);}
  const scat=(L.scatter||[]).map(s=>({s,type:names.indexOf(s.on)}));
  function plant(cx,cy){let nt=0,nb=0;const R=treeFar/cell,ci=Math.floor((cx-ox)/cell),cj=Math.floor((cy-oy)/cell),cT=new T.Color();
    for(let j=Math.max(0,cj-Math.ceil(R));j<=Math.min(h-1,cj+Math.ceil(R));j++)for(let i=Math.max(0,ci-Math.ceil(R));i<=Math.min(w-1,ci+Math.ceil(R));i++){const t=D.types[j*w+i],d=Math.hypot(i-ci,j-cj)/R;if(d>1)continue;
      for(const {s,type} of scat){if(type!==t)continue;const r=GEN().rng((s.seed||1)*1000003+j*w+i);let n=Math.floor(s.per_cell)+(r()<s.per_cell%1?1:0);if(d>.6)n=Math.ceil(n*(1-(d-.6)/.4*.6));
        const into=s.kind==='bush'?bush:trees;if(!into)continue;
        for(let q=0;q<n;q++){const x=ox+(i+r())*cell,y=oy+(j+r())*cell,gh=heightAt(x,-y),sc=.7+r()*.7,sh=.85+r()*.3;if(gh<D.water+.5){r();continue;}
          if(into===trees?nt>=MAXT:nb>=4000)break;tq.setFromAxisAngle(Y,r()*6.28);tp.set(x,gh-.2,-y);ts.set(sc,sc*sh,sc);tmpM.compose(tp,tq,ts);
          const g=.75+r()*.45;cT.setRGB(.05*g,.085*g*(.9+r()*.2),.032*g);if(into===trees){trees.setMatrixAt(nt,tmpM);trees.setColorAt(nt,cT);nt++;}else{cT.setRGB(.07*g,.1*g,.04*g);bush.setMatrixAt(nb,tmpM);bush.setColorAt(nb,cT);nb++;}}}}
    if(trees){trees.count=nt;trees.instanceMatrix.needsUpdate=true;if(trees.instanceColor)trees.instanceColor.needsUpdate=true;}
    if(bush){bush.count=nb;bush.instanceMatrix.needsUpdate=true;if(bush.instanceColor)bush.instanceColor.needsUpdate=true;}}
  const lc={position:new T.Vector3()};
  function update(camera,dt,far){const p=camera.position;lc.position.set(p.x-ox,p.y,p.z+oy);land.update(lc,far||60000);U.uCam.value.copy(p);U.uT.value+=dt||0;
    if(water&&water.material.map){water.material.map.offset.x+=(dt||0)*.004;water.material.map.offset.y+=(dt||0)*.0025;}
    const cx=p.x,cy=-p.z;if(trees||bush){const alt=p.y-heightAt(p.x,p.z);if(alt<treeFar*1.2&&(!lastAt||Math.hypot(cx-lastAt[0],cy-lastAt[1])>treeFar*.15)){lastAt=[cx,cy];plant(cx,cy);}
      if(trees)trees.visible=alt<treeFar*1.3;if(bush)bush.visible=alt<treeFar;}}
  /* all of the land near a place at once (at the start, not a piece at a time) */
  function ready(x,z,far){lc.position.set(x-ox,500,z+oy);for(let i=0;i<200;i++)land.update(lc,far||60000,64);}
  function tint(c){for(const g of runways)g.userData.tint(c);}
  function dispose(){group.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material&&m.material!==mat)[].concat(m.material).forEach(x=>x.dispose());});mat.dispose();cmap.dispose();wmap.dispose();}
  return {group,land,heightAt,groundAt,targets,places,update,ready,tint,dispose,water,uniforms:U,size:[w*cell,h*cell],mean:[.36,.39,.22],stats:()=>Object.assign(land.stats(),{trees:trees?trees.count:0,buildings:targets.length})};}

const api={build,KINDS,COLOUR,topOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyWorld=api;
})(typeof window!=='undefined'?window:globalThis);
