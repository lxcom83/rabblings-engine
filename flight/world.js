/* Rabblings Engine, shared by the flight games: a Rabblings level (levels/level.js) drawn as a world to fly over. Our own
   code and our own art (flight/art/, flight/models/scenery/), with no game's files.

     RabFlyWorld.build(THREE, level, o) -> W: {group, land, heightAt(x, z), groundAt(x, z), targets, places, update(camera, dt, far),
                                               ready(x, z), tint(colour), stats(), dispose(), loaded, scatter, ...damage below}
       level   a level with land (levels/level.js); x east, y north on the map, the world is x east, y up, z = -y
       o       {models: the scenery models' folder (flight/models/scenery/, fetched: none in node), quality() 'high' | 'low',
                near, far: metres for the scenery's near copy and its edge (700, 3500), trees: false for none,
                era: 'ww1' | 'ww2' (optional, the years the level is flown in: see ERA below),
                country: {date, season, rules, seed} (optional): the countryside of world/country.js laid over the level and
                drawn by flight/country.js: real fields with their hedges, gates, tracks and farms, hamlets along the roads,
                stations, every crossing of water by its kind, and in WW1 the trenches, wire and shell holes of the front that
                month. W.country is the drawing (W.country.season(s) changes the season at once), W.plan the layout. A level's
                bridge standing off the way it carries (made from the way's corners, not its drawn course) is moved onto it}
     surfaceAt(x, z)  how the ground rolls under a wheel there, for flight/plane.js: 1 on a hard runway, 1.6 on grass
     heightAt  the land's own height, as drawn (flight/land.js's triangles); groundAt the same with the buildings' roofs and
               the bridges' decks on it, so a plane can hit a hangar (and land on nothing taller than the grass)
     targets   every building and bridge as a ground target for flight/mission.js (map metres, with a box and a strength);
               destroyed, a building becomes its wreck and a bridge drops its middle span (W.onWreck(what) is told)
     loaded    a Promise, settled when the scenery models are in (things stand and can be hit before then)
   Damage, which lasts (a mission may carry it on, a level may hold it as its "damage" layer, docs/LEVEL-FORMAT.md):
     hitScenery(a, b, power)  a round's path through the trees, hedges and anything else not a target (RabScatter.hit)
     blast(p, {radius, crater, all})  a bomb or shell at world place p: a crater, and what stands about it knocked down
                              (all: the targets too, as a crashing plane does; else the mission's own damage does them)
     crater(x, y, r)          a scorched mark on the ground at map x, y. Only a mark: the ground's triangles are 100 m across
     damage() -> {scenery, craters, bridges}   all of it, small enough to keep;  applyDamage(d), repair()

   The ground: the land types' colours in a picture one pixel a cell (fields vary block by block, levels/landgen.js
   fieldBlock), smoothed between cells and their edges broken up by noise, lit by the sun, with our ground pictures worked
   into it near the plane (flight/art.js groundGLSL). Water is one sheet at the level's water height. Runways are our
   concrete (flight/art.js runways); roads, lanes and railways ribbons laid on the land. Everything standing on it is our
   scenery models through flight/scatter.js: the level's buildings and trees where its objects say, and the woods, the
   field hedges and lone trees of its scatter list made piece by piece from its land types and seeds, the same every time,
   looked up where the ground's wandering edges draw them. */
(function(root){
'use strict';
const CTRY=()=>root.RabCountry||(typeof require!=='undefined'?require('../world/country.js'):null),FCO=()=>root.RabFlyCountry||(typeof require!=='undefined'?require('./country.js'):null);
const LV=()=>root.RabLevel||require('../levels/level.js'),GEN=()=>root.RabLandGen||require('../levels/landgen.js'),ART=()=>root.RabFlyArt||null,FL=()=>root.RabFlyLook||null;
/* the land types' colours, sRGB: near the means of our ground pictures, so the pictures lend detail without changing them */
const COLOUR={grass:[86,100,50],fields:[122,110,72],forest:[44,56,32],mud:[96,82,64],water:[70,86,84],snow:[228,232,236],sand:[176,162,120],concrete:[150,148,142],town:[104,100,72],rock:[112,108,100]};
const CROPS=[[132,118,70],[150,132,78],[96,108,54],[110,92,66],[124,124,64],[104,116,60]];   /* fields block by block: stubble, wheat, green crop, ploughed, rape, grass ley */

/* ---------- the buildings: our scenery models (flight/models/scenery, tools/rabblings_scenery.py), by kind ----------
   box: the model's footprint and height, metres, x across and y along its heading (to its front), z up; strength: how much
   it takes (a round does 100, a bomb up to 4,000: flight/mission.js). tests/scatter.js checks these against the models. */
const KINDS={
  'cottage':{box:[-3.71,-3.95,0,3.71,3.05,6.3],strength:2000},
  'cottage-b':{box:[-3.71,-3.95,0,3.71,3.05,6.3],strength:2000},
  'farmhouse':{box:[-7.21,-3.75,0,7.25,3.75,10.0],strength:3000},
  'barn':{box:[-10.24,-8.5,0,10.24,5.2,9.4],strength:2500},
  'terrace':{box:[-9.2,-4.15,0,9.2,4.15,9.6],strength:4000},
  'church':{box:[-15.35,-4.8,0,18.05,7.89,31.1],strength:7000},
  'shop':{box:[-3.8,-6.6,0,3.8,4.88,9.6],strength:2200},
  'hangar-canvas':{box:[-10.33,-12.08,0,10.33,12.08,8.5],strength:2500},
  'hangar-wood':{box:[-15.7,-15.0,0,15.7,15.0,10.2],strength:5000},
  'nissen':{box:[-2.85,-6.3,0,2.85,6.3,3.4],strength:1500},
  'hangar-steel':{box:[-26.1,-22.0,0,26.1,23.2,12.6],strength:9000},
  'control-tower':{box:[-5.7,-4.7,0,5.7,6.6,9.9],strength:4000},
  'windsock':{box:[-0.14,-0.45,0,3.55,0.45,8.4],strength:200},
  'fuel-tank':{box:[-4.2,-4.2,0,4.2,4.4,7.4],strength:3000},
  'gun-pit':{box:[-3.6,-3.6,0,3.6,3.6,2.34],strength:1500}};
/* The same level flown in other years. An object may say the years it belongs to ("era": "ww1"), and is left out of any
   other. Otherwise, by its kind: in 1917-18 there is no concrete and no steel, so the runways are not drawn (the field is
   its grass), a steel hangar is a canvas Bessonneau, and Nissen huts and the control tower are not there (null). */
const ERA={ww1:{runways:false,kinds:{'hangar-steel':'hangar-canvas','nissen':null,'control-tower':null}}};
/* the older kinds of a level, and the kinds a level may name for a tree */
const ALIAS={house:'cottage',hangar:'hangar-steel',tower:'control-tower',tank:'fuel-tank',hut:'nissen',tent:'hangar-canvas',shed:'barn',bush:'tree-orchard'};
const TREEKINDS=['tree-oak','tree-beech','tree-poplar'];
const kindOf=(k,salt)=>k==='tree'?TREEKINDS[Math.abs(Math.floor(Math.sin(salt*12.9898)*43758.5453))%3]:ALIAS[k]||k;
const topOf=k=>{const K=KINDS[ALIAS[k]||k];return K?K.box[5]:0;};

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
function build(THREE,level,o){o=o||{};let W_loaded=Promise.resolve(null);
  /* the countryside: laid out first, its lanes and buildings joining the level's own */
  let CP=null,K=null;if(o.country&&CTRY()){CP=o.country.plan||CTRY().plan(level,{era:o.era,date:o.country.date,rules:o.country.rules,seed:o.country.seed});
    for(const m of CP.moved){const p=(level.places||[]).find(q=>q.id===m.id);if(p){p.x=m.to[0];p.y=m.to[1];p.heading=m.heading;}}
    level=Object.assign({},level,{lines:(level.lines||[]).concat(CP.lines),objects:(level.objects||[]).concat(CP.objects)});}const T=THREE,L=level,D=L.land,[w,h]=D.size,cell=D.cell,W1=w+1,ox=D.origin[0],oy=D.origin[1],names=D.typeNames||LV().TYPES;
  const group=new T.Group();group.name='rab-world';
  /* ----- the land ----- */
  const colour=new Uint8Array(w*h*4),hash=(a,b)=>{let x=(a*73856093^b*19349663)>>>0;x=(x^x>>>13)*1274126177>>>0;return ((x^x>>>16)>>>0)/4294967296;};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const t=names[D.types[j*w+i]],q=(j*w+i)*4;let c=COLOUR[t]||COLOUR.grass;
    if(t==='fields'){const fb=GEN().fieldBlock(i,j);c=CROPS[Math.floor(hash(fb[0],fb[1])*CROPS.length)];}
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
    if(K)Object.assign(sh.uniforms,K.uniforms,K.cut.uniforms);
    sh.vertexShader='varying vec3 vWp,vWn;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader='varying vec3 vWp,vWn;uniform sampler2D uCol,uDet,uWt;uniform vec4 uMap;uniform float uCell,uT,uArtOn,uWater;uniform vec3 uCam;\nuniform sampler2D uArtGrass,uArtFields,uArtForest,uArtMud,uArtWater,uArtGrain;uniform vec3 uMGrass,uMFields,uMForest,uMMud,uMWater;\n'+
      ART_GLSL+'\n'+(K?K.glsl+'\n'+K.cut.glsl+'\n':'')+sh.fragmentShader.replace('void main() {',K?'void main() {\n if(rabCut(vWp)>.5)discard;':'void main() {').replace('#include <map_fragment>',`
 {vec2 mp=vec2(vWp.x,-vWp.z);float dist=length(vWp-uCam);
  /* the cell's colour, its edges wandering so the land does not show its grid */
  vec3 n1=texture2D(uDet,mp*.00041).rgb,n2=texture2D(uDet,mp*.0023).rgb;
  vec2 uv=(mp-uMap.xy+(n1.rg-.5)*uCell*2.2+(n2.gb-.5)*uCell*.7)/uMap.zw;
  vec4 c4=texture2D(uCol,uv);vec3 col=pow(c4.rgb,vec3(2.2));
  float shore=smoothstep(uWater+2.5,uWater+.3,vWp.y);col=mix(col,pow(vec3(.47,.42,.33),vec3(2.2)),shore*.8);   /* mud and shingle at the water's edge */
  vec3 base=col;if(uArtOn>.5)base*=landArt(texture2D(uWt,uv),mp,dist);
#ifdef RAB_COUNTRY
  base=rabCountry(base,col,mp,dist,uv,vWn);
#endif
  col=base;
  float g=(n2.r-.5)*.22*(1.-smoothstep(2000.,9000.,dist))+(n1.b-.5)*.18;col*=1.+g;
  float cs=smoothstep(.52,.7,texture2D(uDet,(mp+vec2(uT*9.,uT*5.))*.00005).r);col*=1.-cs*.22;   /* cloud shadows drifting over */
  diffuseColor.rgb*=col;}`);};
  mat.customProgramCacheKey=()=>'rab-world-land'+(K?'-c'+Object.keys(K.defines()).join(''):'');
  const land=root.RabFlyLand.build(T,{n:w,nd:h,cell,height:(x,y)=>D.heights[y*W1+x],square:()=>({key:'_',uv:[[0,0],[1,0],[1,1],[0,1]]}),keys:['_'],picture:()=>null,material:()=>mat,chunk:32,near:9000,mid:24000});   /* big pieces: fewer draws (169 for a 40 km map) */
  land.group.position.set(ox,0,-oy);group.add(land.group);
  const heightAt=(x,z)=>land.heightAt(x-ox,z+oy);
  if(CP&&FCO()){K=FCO().create(T,CP,{heightAt,water:D.water,origin:[ox,oy],cell,quality:o.quality||(()=>'high'),season:o.country.season});group.add(K.group);mat.defines=Object.assign({RAB_COUNTRY:''},K.defines());}
  /* ----- the water: one sheet at the water's height, a little beyond the map ----- */
  let water=null;{const g=new T.PlaneGeometry(w*cell+4000,h*cell+4000,1,1);g.rotateX(-Math.PI/2);const m=new T.MeshPhongMaterial({color:0x4d6670,specular:0x3a4a55,shininess:60});
    if(art){m.map=art.water;m.map.repeat&&m.map.repeat.set((w*cell+4000)/240,(h*cell+4000)/240);m.color.setHex(0xa8b8bc);}
    water=new T.Mesh(g,m);water.position.set(ox+w*cell/2,D.water-.15,-(oy+h*cell/2));water.name='rab-water';group.add(water);}
  /* ----- runways ----- */
  const places=L.places||[],fields=places.filter(p=>p.runways&&p.runways.length),era=o.era||null,EK=era&&ERA[era]||null,hard=!(EK&&EK.runways===false);
  const runways=[];if(hard)for(const p of fields){const rs=p.runways.map(r=>({x:r.x,y:r.y,len:r.length,wid:r.width,ang:Math.PI/2-r.heading*Math.PI/180}));
    if(ART()&&root.document){const g=ART().runways(T,rs,{y:heightAt(p.x,-p.y)+.12,colour:0xd0d0cc});g.children.forEach(m=>{m.material.fog=true;});group.add(g);runways.push(g);}}
  /* ----- roads and railways: ribbons on the land ----- */
  if(K){/* with the countryside: each way in its own cross-section, from the edge of its verge to the other: grass verges
     (the season's grass), ditches, worn and muddy edges, a lighter crown; a lane's two wheel tracks with grass between;
     the railway's ballast, sleepers and rails. In pieces of 4 km, so each is culled on its own */
    const lin=c=>c.map(v=>Math.pow(v/255,2.2)),G0=[0,0,0],DITCH=lin([46,44,32]),MUD=lin([92,80,62]),RD=lin([128,122,108]),CR=lin([142,136,122]),LN=lin([116,100,78]),RUT=lin([82,70,54]),BAL=lin([110,104,96]),SL=lin([52,44,36]),RL=lin([120,120,124]);
    const PROF={road:hw=>[[-hw-3.4,G0,1],[-hw-2.5,DITCH,.3],[-hw-1.9,DITCH,.2],[-hw-1.1,G0,1],[-hw-.25,MUD,0],[-hw+.7,RD,0],[0,CR,0],[hw-.7,RD,0],[hw+.25,MUD,0],[hw+1.1,G0,1],[hw+1.9,DITCH,.2],[hw+2.5,DITCH,.3],[hw+3.4,G0,1]],
      lane:hw=>[[-hw-1.6,G0,1],[-hw-.3,LN,.15],[-hw*.6,RUT,0],[-hw*.3,LN,0],[-hw*.1,G0,.8],[hw*.1,G0,.8],[hw*.3,LN,0],[hw*.6,RUT,0],[hw+.3,LN,.15],[hw+1.6,G0,1]],
      rail:hw=>[[-hw-2.4,G0,1],[-hw-1.2,BAL,.1],[-1.2,BAL,0],[-1.05,SL,0],[-.76,RL,0],[-.7,SL,0],[.7,SL,0],[.76,RL,0],[1.05,SL,0],[1.2,BAL,0],[hw+1.2,BAL,.1],[hw+2.4,G0,1]]};
    const chunks=new Map(),h=(x,y)=>{const v=Math.sin(x*12.9898+y*78.233)*43758.5453;return v-Math.floor(v);};
    for(const l of (L.lines||[])){if(l.kind!=='road'&&l.kind!=='rail'&&l.kind!=='lane')continue;const pts=GEN().smooth(l.points,l.kind==='lane'?40:120),hw=(l.width||(l.kind==='lane'?4.5:6))/2,prof=PROF[l.kind](l.kind==='rail'?Math.max(hw,2.2):hw),n=prof.length;
      /* the line every 20 m, its sideways way smoothed through the corners */
      const d=[0];for(let k=1;k<pts.length;k++)d.push(d[k-1]+Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]));const Ln=d[d.length-1],S=[];
      for(let s=0,k=1;s<=Ln+.01;s+=Math.min(20,Math.max(1,Ln-s))||20){while(k<pts.length-1&&d[k]<s)k++;const a=pts[k-1],b=pts[k],t=(s-d[k-1])/((d[k]-d[k-1])||1),x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;S.push([x,y]);if(s>=Ln)break;}
      if(S.length<2)continue;
      for(let k=0;k<S.length;k++){const a=S[Math.max(0,k-1)],b=S[Math.min(S.length-1,k+1)],dx=b[0]-a[0],dy=b[1]-a[1],L2=Math.hypot(dx,dy)||1;S[k].push(-dy/L2,dx/L2);}
      for(let k=0;k+1<S.length;k++){const A=S[k],B=S[k+1];if(heightAt(A[0],-A[1])<D.water||heightAt(B[0],-B[1])<D.water)continue;   /* the bridge carries it over the water */
        const key=Math.floor(A[0]/4000)+','+Math.floor(A[1]/4000);let c=chunks.get(key);if(!c)chunks.set(key,c={P:[],C:[],G:[]});
        const row=(Q,j)=>prof.map(([o,col,g],i)=>{const e=(i===0||i===n-1)?0:(h(Q[0]+i,Q[1])-.5)*(g>.5?.6:.35),x=Q[0]+Q[2]*(o+e),y=Q[1]+Q[3]*(o+e),v=.9+.2*h(x*.7,y*1.3);return [x,heightAt(x,-y)+.3,-y,col.map(q=>q*v),g];});
        const ra=row(A),rb=row(B);
        for(let i=0;i+1<n;i++)for(const q of [ra[i],rb[i],rb[i+1],ra[i],rb[i+1],ra[i+1]]){c.P.push(q[0],q[1],q[2]);c.C.push(...q[3]);c.G.push(q[4]);}}}
    const rm=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    rm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,K.cut.uniforms);sh.uniforms.uCGrass=K.uniforms.uCGrass;sh.uniforms.uCSnow=K.uniforms.uCSnow;
      sh.vertexShader='attribute float aGrass;varying float vGrass;varying vec3 vRW;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vRW=(modelMatrix*vec4(transformed,1.)).xyz;vGrass=aGrass;');
      sh.fragmentShader='varying float vGrass;varying vec3 vRW;uniform vec3 uCGrass;uniform float uCSnow;\n'+K.cut.glsl+'\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(rabCut(vRW)>.5)discard;').replace('#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,uCGrass*1.08,vGrass);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.62,.66),uCSnow*(.45+.4*vGrass));');};
    rm.customProgramCacheKey=()=>'rab-roads-country';
    for(const [k,c] of chunks){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(c.P,3));g.setAttribute('color',new T.Float32BufferAttribute(c.C,3));g.setAttribute('aGrass',new T.Float32BufferAttribute(c.G,1));g.computeVertexNormals();
      const m=new T.Mesh(g,rm);m.name='rab-roads-'+k;m.renderOrder=1;group.add(m);}}
  else{const P=[],C=[],push=(x,z,c)=>{P.push(x,heightAt(x,z)+.35,z);C.push(...c);};
    for(const l of (L.lines||[])){if(l.kind!=='road'&&l.kind!=='rail'&&l.kind!=='lane')continue;const pts=GEN().smooth(l.points,l.kind==='lane'?40:120),hw=(l.width||(l.kind==='lane'?4.5:6))/2,c=l.kind==='rail'?[.09,.08,.07]:l.kind==='lane'?[.2,.17,.13]:[.24,.22,.18];
      for(let k=0;k+1<pts.length;k++){const [ax,ay]=pts[k],[bx,by]=pts[k+1],len=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(len/25));const nx=-(by-ay)/len*hw,ny=(bx-ax)/len*hw;
        for(let s=0;s<n;s++){const t0=s/n,t1=(s+1)/n,x0=ax+(bx-ax)*t0,y0=ay+(by-ay)*t0,x1=ax+(bx-ax)*t1,y1=ay+(by-ay)*t1;
          if(heightAt(x0,-y0)<D.water||heightAt(x1,-y1)<D.water)continue;   /* the bridge carries it over the water */
          push(x0+nx,-(y0+ny),c);push(x1-nx,-(y1-ny),c);push(x1+nx,-(y1+ny),c);push(x0+nx,-(y0+ny),c);push(x0-nx,-(y0-ny),c);push(x1-nx,-(y1-ny),c);   /* wound to face up */}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();
    const rm=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
    if(K){rm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,K.cut.uniforms);sh.vertexShader='varying vec3 vRW;\n'+sh.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n vRW=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader='varying vec3 vRW;\n'+K.cut.glsl+'\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(rabCut(vRW)>.5)discard;');};rm.customProgramCacheKey=()=>'rab-roads-cut';}
    const m=new T.Mesh(g,rm);m.name='rab-roads';m.renderOrder=1;group.add(m);}
  /* ----- bridges: a deck and piers; broken, the middle span is down in the water ----- */
  const stone=new T.MeshLambertMaterial({color:0x8d877a}),bridges=[];
  if(K)for(const c of CP.crossings){const own=c.target?places.find(p=>p.kind==='bridge'&&'bridge:'+(p.id||p.name)===c.id):null;const m=K.bridge(c);group.add(m.group);
      if(own){own.deck=m.top;bridges.push({b:own,whole:m.whole,broken:m.broken,top:m.top,len:m.len,wid:m.wid,a:m.a});}
      else{/* the countryside's own crossings are targets too: a pontoon bridge, a ford, a level crossing (a mission can point at
             them by id, and they stay broken in the damage kept) */
        const place={kind:c.type==='gates'?'level-crossing':c.kind==='ford'?'ford':c.type,id:c.id.replace(/^crossing:/,''),name:c.name,x:c.x,y:c.y,heading:c.heading,length:c.length,width:c.width,deck:m.top,crossing:true};
        bridges.push({b:place,whole:m.whole,broken:m.broken,top:m.top,len:m.len,wid:m.wid,a:m.a,extra:true});}}
  for(const b of places.filter(p=>p.kind==='bridge'&&!K)){const a=b.heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),len=b.length||150,wid=b.width||8,hl=len/2,e1=heightAt(b.x-ux*hl,-(b.y-uy*hl)),e2=heightAt(b.x+ux*hl,-(b.y+uy*hl)),top=Math.max(e1,e2,D.water+4)+.6;
    const whole=new T.Group(),broken=new T.Group(),pier=s=>{const p=new T.Mesh(new T.BoxGeometry(wid*.7,top-D.water+3,3),stone);p.position.set(0,(top+D.water-3)/2,s*len);return p;};
    {const d=new T.Mesh(new T.BoxGeometry(wid,1.2,len),stone);d.position.y=top;whole.add(d);}for(const s of [-.3,0,.3])whole.add(pier(s));
    /* the broken copy: the two end spans stand, the middle third lies tilted in the river, the middle pier snapped short */
    for(const s of [-1,1]){const m=new T.Mesh(new T.BoxGeometry(wid,1.2,len*.34),stone);m.position.set(0,top,s*len*.33);broken.add(m);broken.add(pier(s*.3));}
    {const m=new T.Mesh(new T.BoxGeometry(wid,1.2,len*.34),stone);m.position.set(0,(top+D.water)/2-1,len*.02);m.rotation.x=-.35;broken.add(m);
      const p=new T.Mesh(new T.BoxGeometry(wid*.7,(top-D.water)*.45+3,3),stone);p.position.set(0,D.water-3+((top-D.water)*.45+3)/2,0);p.rotation.z=.12;broken.add(p);
      broken.traverse(n=>{if(n.isMesh)n.material=n.material.clone(),n.material.color.multiplyScalar(.62);});}
    const g=new T.Group();g.add(whole,broken);broken.visible=false;g.position.set(b.x,0,-b.y);g.rotation.y=-a;g.name='bridge';group.add(g);b.deck=top;
    bridges.push({b,whole,broken,top,len,wid,a});}
  /* ----- the scenery: every building and tree of the level, the woods and hedges of its land, through RabScatter ----- */
  const SC=root.RabScatter||(typeof require!=='undefined'?require('./scatter.js'):null);
  const QR=()=>CP?(CP.rules.quality[(o.quality||(()=>'high'))()]||CP.rules.quality.high):null;
  const S=SC.create(T,Object.assign({heightAt,quality:o.quality||(()=>'high'),near:o.near,far:o.far||3500,cell:250},K?{shader:K.scatterShader,
    range:k=>k==='gate'?QR().gates:k==='hedge'?QR().hedges:k==='wall'?Math.min(QR().hedges,1200):null,thin:d=>d<1300?1:Math.max(.3,1-(d-1300)/2600)}:{}));group.add(S.group);
  /* where the ground's drawing looks a place's land type up (its edges wander by our noise picture, as in the shader below),
     so the woods stand where the ground is drawn as woods and the hedges run along its field edges */
  const DET=FL()&&FL().detail?FL().detail(T):null,dd=DET&&DET.image&&DET.image.data;
  const det=(u,v,ch)=>{const N=256,x=u*N-.5,y=v*N-.5,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,at=(a,b)=>dd[(((b%N)+N)%N*N+((a%N)+N)%N)*4+ch]/255;
    return (at(i,j)*(1-fx)+at(i+1,j)*fx)*(1-fy)+(at(i,j+1)*(1-fx)+at(i+1,j+1)*fx)*fy;};
  const warp=dd?(x,y)=>[x+(det(x*.00041,y*.00041,0)-.5)*cell*2.2+(det(x*.0023,y*.0023,1)-.5)*cell*.7,y+(det(x*.00041,y*.00041,1)-.5)*cell*2.2+(det(x*.0023,y*.0023,2)-.5)*cell*.7]:null;
  /* only its broad wander, for the hedges: the fine part ruffles an edge by tens of metres over a few, which no line can follow */
  const warpBroad=dd?(x,y)=>[x+(det(x*.00041,y*.00041,0)-.5)*cell*2.2,y+(det(x*.00041,y*.00041,1)-.5)*cell*2.2]:null;
  /* where no tree or hedge may stand: roads, railways, lanes, runways and their fields, every building (a 10 m grid) */
  const MG=10,mw=Math.ceil(w*cell/MG),mh=Math.ceil(h*cell/MG),mask=new Uint8Array(mw*mh);
  const mark=(x,y,r)=>{const i0=Math.max(0,Math.floor((x-ox-r)/MG)),i1=Math.min(mw-1,Math.floor((x-ox+r)/MG)),j0=Math.max(0,Math.floor((y-oy-r)/MG)),j1=Math.min(mh-1,Math.floor((y-oy+r)/MG));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)mask[j*mw+i]=1;};
  for(const l of (L.lines||[]))if(l.kind==='road'||l.kind==='rail'||l.kind==='lane'||l.kind==='stream'||l.kind==='canal'){const pts=GEN().smooth(l.points,l.kind==='stream'||l.kind==='canal'?40:120),r=(l.width||6)/2+(l.kind==='canal'?7:5);for(let k=0;k+1<pts.length;k++){const [ax,ay]=pts[k],[bx,by]=pts[k+1],n=Math.ceil(Math.hypot(bx-ax,by-ay)/5);for(let s=0;s<=n;s++)mark(ax+(bx-ax)*s/n,ay+(by-ay)*s/n,r);}}
  for(const p of fields)for(const r of p.runways){const a=r.heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a);for(let d=-r.length/2-150;d<=r.length/2+150;d+=8)for(let s=-r.width/2-60;s<=r.width/2+60;s+=8)mark(r.x+ux*d+uy*s,r.y+uy*d-ux*s,5);}
  const avoid=(x,y)=>{const i=Math.floor((x-ox)/MG),j=Math.floor((y-oy)/MG);return i>=0&&j>=0&&i<mw&&j<mh&&mask[j*mw+i]===1;};
  /* the level's own objects: each building a ground target and solid to fly into, each tree a tree */
  const targets=[],solid=new Map(),SG=60,skey=(i,j)=>i*100003+j,placed=[],byId=new Map();
  /* a group object (a farm, a cottage with its garden) is drawn as its members (world/country.js groups) */
  const OBJS=CP?[].concat(...(L.objects||[]).map(ob=>CTRY().expand(ob,CP.rules))):(L.objects||[]);
  OBJS.forEach((ob,i)=>{let k=kindOf(ob.kind,i+ob.x*.001);if(ob.era&&era&&ob.era!==era)return;if(EK&&!ob.era&&k in EK.kinds){k=EK.kinds[k];if(!k)return;}
    const K=KINDS[k],s=ob.scale||1,x=ob.x,y=ob.y,hd=(ob.heading||0)*Math.PI/180,id=ob.id||'obj:'+i;
    if(!K){if(SC.TREES.test(k)||k==='wall')placed.push({id,kind:k,x,z:-y,heading:ob.heading||0,scale:s,shade:.85+.3*((i*7919)%100)/100});return;}
    const B=K.box.map(v=>v*s);
    /* set on the lowest corner of its footprint, so no building hangs over a slope */
    let base=1e9;for(const [a,b] of [[B[0],B[1]],[B[3],B[1]],[B[3],B[4]],[B[0],B[4]],[0,0]]){const cx=x+a*Math.cos(hd)+b*Math.sin(hd),cy=y-a*Math.sin(hd)+b*Math.cos(hd);base=Math.min(base,heightAt(cx,-cy));}base-=.3;
    ob.base=base;const pl={id,kind:k,x,z:-y,y:base,heading:ob.heading||0,scale:s,target:k!=='windsock',place:ob.place||''};placed.push(pl);byId.set(id,ob);
    for(const [a,b] of [[B[0],B[1]],[B[3],B[1]],[B[3],B[4]],[B[0],B[4]]])mark(x+a*Math.cos(hd)+b*Math.sin(hd),y-a*Math.sin(hd)+b*Math.cos(hd),6);mark(x,y,Math.hypot(B[3]-B[0],B[4]-B[1])/2+4);
    const top=base+B[5],R=Math.hypot(Math.max(-B[0],B[3]),Math.max(-B[1],B[4]));
    /* for groundAt: the roof's height over its footprint (a box about its middle, turned) */
    for(let a=Math.floor((x-R)/SG);a<=Math.floor((x+R)/SG);a++)for(let b=Math.floor((y-R)/SG);b<=Math.floor((y+R)/SG);b++){const kk=skey(a,b);if(!solid.has(kk))solid.set(kk,[]);solid.get(kk).push({x,y,c:Math.cos(hd),s:Math.sin(hd),B,top,ob});}
    const hide=(e,by)=>{if(ob.down)return;ob.down=true;const hit=S.destroy(id,'wreck');if(W.onWreck)W.onWreck(Object.assign({x,y:base,z:-y,kind:k,id,size:R,by},hit[0]||{}));};
    if(pl.target)targets.push({id,x,y,h:base,heading:hd,kind:k,name:k,place:ob.place||'',strength:K.strength,box:B,hide});});
  for(const br of bridges){const b=br.b,id='bridge:'+(b.id||b.name);
    targets.push({id,x:b.x,y:b.y,h:br.extra&&b.kind!=='pontoon'?heightAt(b.x,-b.y):br.top-1,heading:br.a,kind:br.extra?b.kind:'bridge',name:b.name||'bridge',place:b.id||'',strength:br.extra?(b.kind==='pontoon'?3000:b.kind==='ford'?2500:1500):8000,
      box:[-br.wid/2,-br.len*.2,0,br.wid/2,br.len*.2,2.4],hide:()=>{breakBridge(br,true);if(br.extra&&b.kind==='ford')crater(b.x,b.y,6);}});}
  S.add(placed);
  /* the trenches: no tree stands in one */
  if(CP)for(const t of CP.trenches)for(let k=0;k<t.points.length;k+=3)mark(t.points[k][0],t.points[k][1],3);
  /* near the front the woods are shattered stumps, and fewer */
  const shell=r=>CP&&CP.front?{id:r.id,fill:(x0,z0,x1,z1,q)=>r.fill(x0,z0,x1,z1,q).filter(p=>{const f=CP.gridShare(2,p.x,-p.z);if(f<.4)return true;if(String(p.id).length%3===0&&f>.6)return false;p.kind='tree-stump';return true;})}:r;
  for(const e of (L.scatter||[])){if(e.kind==='bush'||(CP&&e.kind==='tree'&&e.on==='grass'))continue;   /* with the countryside, the lone trees stand in its hedgerows */
    const en=e.kind==='tree'?Object.assign({},e,{kinds:TREEKINDS}):e;
    if(e.kind==='hedges'&&CP){S.rule({id:'country-hedges',fill:(x0,z0,x1,z1,q)=>CP.hedges({x0,y0:-z1,x1,y1:-z0},q,{warp,avoid}).map(p=>({id:p.id,kind:p.kind,x:p.x,z:-p.y,heading:p.heading,scale:p.scale,shade:p.shade}))});continue;}
    S.rule(shell(SC.fromLand(D,en,{warp:e.kind==='hedges'?warpBroad:warp,avoid})));}
  if(o.trees!==false&&o.models&&root.document)W_loaded=SC.load(T,o.models).then(p=>{if(K)K.pack(p);S.models(p);return p;}).catch(e=>{console.warn('No scenery models:',e.message);});
  function breakBridge(br,fx){if(br.down)return;br.down=true;br.whole.visible=false;br.broken.visible=true;if(fx&&W.onWreck)W.onWreck({x:br.b.x,y:br.top,z:-br.b.y,kind:'bridge',id:'bridge:'+(br.b.id||br.b.name),size:br.len*.3});}
  /* a wheel on a drawn runway rolls on concrete; anywhere else on grass */
  function surfaceAt(x,z){if(hard)for(const p of fields)for(const r of p.runways){const a=r.heading*Math.PI/180,dx=x-r.x,dy=-z-r.y;if(Math.abs(dx*Math.sin(a)+dy*Math.cos(a))<=r.length/2&&Math.abs(dx*Math.cos(a)-dy*Math.sin(a))<=r.width/2)return 1;}return 1.6;}
  function groundAt(x,z){let g=heightAt(x,z);const y=-z,list=solid.get(skey(Math.floor(x/SG),Math.floor(y/SG)));
    if(list)for(const b of list){if(b.ob.down)continue;const dx=x-b.x,dy=y-b.y,a=dx*b.c-dy*b.s,c=dx*b.s+dy*b.c;if(a>=b.B[0]&&a<=b.B[3]&&c>=b.B[1]&&c<=b.B[4]&&b.top>g)g=b.top;}
    for(const br of bridges){const b=br.b;if(br.extra&&b.kind!=='pontoon')continue;if(Math.abs(x-b.x)<br.len&&Math.abs(y-b.y)<br.len){const a=b.heading*Math.PI/180,dx=x-b.x,dy=y-b.y,al=dx*Math.sin(a)+dy*Math.cos(a),ac=dx*Math.cos(a)-dy*Math.sin(a);
      if(Math.abs(al)<br.len/2&&Math.abs(ac)<br.wid/2&&!(br.down&&Math.abs(al)<br.len*.16))g=Math.max(g,b.deck+.6);}}
    return g;}
  /* ----- craters: a scorched round mark on the ground where a bomb fell or a plane came down (one draw for them all).
     The ground's own triangles are 100 m a side, too coarse to dent for a crater of a few metres, so the dent is only
     painted: a dark scorched middle and a lighter thrown-up rim ----- */
  const craters=[],CMAX=600;let cmesh=null;
  function craterMesh(){if(cmesh)return cmesh;const N=64,px=new Uint8Array(N*N*4),r=SC.rng(77);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,d=Math.hypot(u,v)*(1+.12*(r()-.5)),q=(y*N+x)*4,n=.85+.3*r();
      let c=[34,28,22],al=0;if(d<.55){c=[28*n,24*n,20*n];al=235;}else if(d<.82){const t=(d-.55)/.27;c=[(34+60*t)*n,(28+46*t)*n,(22+30*t)*n];al=235;}else if(d<1){const t=(d-.82)/.18;c=[94*n,74*n,52*n];al=235*(1-t*t);}
      px[q]=c[0];px[q+1]=c[1];px[q+2]=c[2];px[q+3]=al;}
    const tx=new T.DataTexture(px,N,N,T.RGBAFormat);tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.generateMipmaps=true;if(T.sRGBEncoding)tx.encoding=T.sRGBEncoding;tx.needsUpdate=true;
    const g=new T.CircleGeometry(1,18);g.rotateX(-Math.PI/2);
    cmesh=new T.InstancedMesh(g,new T.MeshLambertMaterial({map:tx,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),CMAX);cmesh.count=0;cmesh.frustumCulled=false;cmesh.renderOrder=1;cmesh.name='rab-craters';group.add(cmesh);return cmesh;}
  const nrm=new T.Vector3(),cq=new T.Quaternion(),cm=new T.Matrix4(),UPV=new T.Vector3(0,1,0);
  function crater(x,y,r,keep){/* map metres: x east, y north */const m=craterMesh(),z=-y,e=2;nrm.set(heightAt(x-e,z)-heightAt(x+e,z),2*e,heightAt(x,z-e)-heightAt(x,z+e)).normalize();
    cq.setFromUnitVectors(UPV,nrm).multiply(new T.Quaternion().setFromAxisAngle(UPV,(x*7.3+y*3.1)%6.283));cm.compose(new T.Vector3(x,heightAt(x,z)+.25,z),cq,new T.Vector3(r,1,r));
    const i=craters.length%CMAX;m.setMatrixAt(i,cm);m.count=Math.min(CMAX,craters.length+1);m.instanceMatrix.needsUpdate=true;if(keep!==false)craters.push([Math.round(x*10)/10,Math.round(y*10)/10,Math.round(r*10)/10]);}
  /* ----- damage from the game: rounds, bombs, crashes ----- */
  function hitScenery(a,b,power){return S.hit(a,b,power);}
  /* a bomb or a shell going off at a place (world metres): a crater, and trees and hedges about it knocked down (the
     buildings, being the mission's targets, take the bomb's damage there) */
  function blast(p,o2){o2=o2||{};const r=o2.radius||12;crater(p.x,-p.z,o2.crater||r*.45);return S.destroy({x:p.x,z:p.z,radius:r,filter:o2.all?null:q=>!q.target});}
  function damage(){return {scenery:S.state(),craters:craters.slice(-CMAX),bridges:bridges.filter(b=>b.down).map(b=>'bridge:'+(b.b.id||b.b.name))};}
  function applyDamage(d){if(!d)return;for(const g of d.scenery||[]){const ob=byId.get(g.id);if(ob)ob.down=true;}S.restore(d.scenery||[]);
    for(const t of targets)if((d.scenery||[]).some(g=>g.id===t.id))t.down=true;
    for(const c of d.craters||[])crater(c[0],c[1],c[2]);for(const id of d.bridges||[]){const br=bridges.find(b=>'bridge:'+(b.b.id||b.b.name)===id);if(br){breakBridge(br,false);const t=targets.find(t=>t.id===id);if(t)t.down=true;}}}
  function repair(){for(const ob of byId.values())ob.down=false;S.clearDamage();craters.length=0;if(cmesh)cmesh.count=0;for(const br of bridges){br.down=false;br.whole.visible=true;br.broken.visible=false;}for(const t of targets)t.down=false;}
  const lc={position:new T.Vector3()};
  let defKey=K?JSON.stringify(K.defines()):'';
  function update(camera,dt,far,renderer){const p=camera.position;
    if(K){const dk=JSON.stringify(K.defines());if(dk!==defKey){defKey=dk;mat.defines=Object.assign({RAB_COUNTRY:''},K.defines());mat.needsUpdate=true;}K.update(camera,dt||0,renderer||W.renderer||null);}lc.position.set(p.x-ox,p.y,p.z+oy);land.update(lc,far||60000);U.uCam.value.copy(p);U.uT.value+=dt||0;
    if(water&&water.material.map){water.material.map.offset.x+=(dt||0)*.004;water.material.map.offset.y+=(dt||0)*.0025;}
    S.update(camera,dt||0);}
  /* all of the land near a place at once (at the start, not a piece at a time) */
  function ready(x,z,far){lc.position.set(x-ox,500,z+oy);for(let i=0;i<200;i++)land.update(lc,far||60000,64);S.ready(x,z);}
  function tint(c){for(const g of runways)g.userData.tint(c);}
  function dispose(){S.dispose();if(K)K.dispose();group.traverse(m=>{if(m.geometry)m.geometry.dispose();if(m.material&&m.material!==mat)[].concat(m.material).forEach(x=>x.dispose());});mat.dispose();cmap.dispose();wmap.dispose();}
  const W={group,land,heightAt,groundAt,surfaceAt,era,targets,places,update,ready,tint,dispose,water,uniforms:U,size:[w*cell,h*cell],mean:[.36,.39,.22],scatter:S,warp,avoid,
    hitScenery,blast,crater,damage,applyDamage,repair,get loaded(){return W_loaded;},onWreck:null,country:K,plan:CP,renderer:null,
    season:s=>K?K.season(s):'summer',sun:d=>{if(K)K.setSun(d);},
    stats:()=>Object.assign(land.stats(),{scenery:S.stats(),buildings:targets.length,craters:craters.length},K?{country:K.stats()}:{})};
  if(L.damage)applyDamage(L.damage);
  return W;}

const api={build,KINDS,ALIAS,COLOUR,ERA,topOf,kindOf};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyWorld=api;
})(typeof window!=='undefined'?window:globalThis);
