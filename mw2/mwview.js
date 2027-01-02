/* Rabblings engine: MechWarrior 2, drawing. Our own code: the world-builder over the shared 3D machinery
   (render/view3d.js). It turns the game's models into meshes and colours them the way the game does: every colour is one
   of the 256 of the mission's palette, picked by the face's own ramp, the light on it and how far away it is.
     const S = MWVIEW.create(V, prj, world, {ruleset})   the mission's ground, buildings and sky
     S.unit(unit)                                        a mech, ready to be moved
   One metre is one unit here (the game's own are centimetres); x right, y up, and the game's z ahead is three.js -z. */
(function(root){
'use strict';
/* the picture's focal length in screen heights (game: fitted to the cockpit seen in DOSBox) */
const LENS=2/3;
/* The light is a lamp at a place in the world, or (mode 1) a direction; what faces away from it falls below the ambient
   level (game). vLight runs -1 to 1. */
const VERT=`attribute vec3 face;attribute vec4 ca;attribute vec4 cb;attribute vec4 cc;varying float vRow;varying float vHigh;varying vec3 vFace;varying vec2 vUv;
uniform vec3 relief;uniform vec3 light;uniform float beam;uniform float ambient;uniform float fog;uniform float reach;
/* One shade for a whole face (game): the light falls on its first corner, the haze is that of its farthest corner. */
float depth(vec3 c){return -(modelViewMatrix*vec4(c,1.0)).z;}
/* The game has no depth for every dot: it draws whole faces, the farthest first, each by one distance (game). So here a face lies at
   one depth all over. order: 0 by its farthest corner, 2 by its middle, 4 by its nearest one; +1 before (so behind) all that are not
   marked so; +8 the cockpit, over everything; +16 the one backdrop a world can have, behind everything and never too far to be seen */
uniform float order;uniform float grain;uniform float bare;uniform float skin;attribute vec3 mid;
vec4 laid(vec4 p,float far,float near){float o=mod(order,8.0),first=mod(o,2.0),how=o-first,d=how>1.5&&how<2.5?depth(mid):how>3.5?near:far;
 d=log2(1.0+max(d,0.0)*100.0)/26.0*0.28;d+=order>15.5?0.7:order>7.5?0.0:first>0.5?0.4:0.1;p.z=(2.0*d-1.0)*p.w;return p;}
void main(){vFace=face;vUv=uv;vRow=15.0;vHigh=0.0;
 #ifdef SPRITE
  /* a picture that always faces the viewer: it stands on its point, centred, as tall as it is wide */
  vec4 q=modelViewMatrix*vec4(position,1.0);float k=length(modelMatrix[1].xyz)*face.x;float w=(uv.x-0.5)*k;
  #ifdef HUNG
   w=(uv.x-HUNG)*length(modelMatrix[0].xyz)*face.x;   /* a picture on a square that turns to the viewer: it has a width of its own, and so much of it lies to the left of its point (game) */
  #endif
  q.xy+=vec2(w,(1.0-uv.y)*k);float at=max(-q.z,0.0);
  #ifdef BACK
   at+=BACK;   /* a fire that sticks to a mech burns among its parts, not before all of them (game; how far in is ours) */
  #endif
  gl_Position=laid(projectionMatrix*q,at,at);if(order>1.5&&order<2.5)gl_Position=laid(projectionMatrix*q,depth(position),at);return;
 #endif
 vec4 z=vec4(depth(ca.xyz),depth(vec3(ca.w,cb.xy)),depth(vec3(cb.zw,cc.x)),depth(cc.yzw));float far=max(max(z.x,z.y),max(z.z,z.w)),close=min(min(z.x,z.y),min(z.z,z.w));
 if(relief.x>0.5)vHigh=floor(face.x/16.0)*16.0+clamp(((modelMatrix*vec4(position,1.0)).y*100.0-relief.y)*16.0/relief.z,0.0,15.0);
 else if(face.z>0.5){vec3 n=-(mat3(modelMatrix)*normal);float l=length(n);vec3 to=beam>0.5?light:light-(modelMatrix*vec4(ca.xyz,1.0)).xyz;float d=length(to);
  float on=d>0.0&&l>0.0?dot(n/l,to/d):1.0,lit=ambient+floor(on*127.0*(128.0-ambient)/128.0);
  float s=lit*(bare>0.5&&skin>0.5?skin:face.y)/1088.0;s=s<0.0?ceil(s-0.001):floor(s+0.001);
  vRow=clamp(s-(fog==0.0?0.0:floor(max(0.0,far)*100.0*FOG_STEPS/fog)),0.0,15.0);
  if(face.z>2.5&&face.x>47.5){float low=mod(face.x,16.0);vFace.x=face.x-low+low*(vRow+1.0)/16.0;}}
 gl_Position=laid(projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0),far,close);gl_PointSize=grain;
 /* a face with every corner beyond the world's viewing distance is left out (game) */
 if(reach>0.0&&relief.x<0.5&&close>reach&&order<15.5)gl_Position=vec4(2.0,2.0,2.0,1.0);}`;
/* face.x: the ramp (or the plain colour), face.y: how strongly light shows on it (0 to 127), face.z: 0 plain, 1 shaded, 2 textured,
   3 blended: every corner has a colour of its own (face.x), and the shade squeezes it towards the start of its ramp (game). In the pale
   worlds ramps run from light to dark, so there haze is pale without a rule of its own. */
const FRAG=`precision highp float;varying float vRow;varying float vHigh;uniform vec3 relief;uniform float paint;varying vec3 vFace;varying vec2 vUv;
uniform sampler2D lut;uniform sampler2D tex;uniform vec2 texSize;uniform float alpha;uniform float glow;uniform float night;uniform float bare;uniform float skin;uniform float close;
vec4 pal(float i,float s){return texture2D(lut,vec2((i+0.5)/256.0,(s+0.5)/32.0));}
float soft(float v){vec2 q=mod(floor(gl_FragCoord.xy),2.0);return floor(v+(q.x==q.y?0.5:0.9999));}
void main(){if(gl_FragCoord.w*close>1.0)discard;float row=night>0.5?16.0:0.0,shade=floor(vRow+0.5);
 #ifndef SPRITE
  if(relief.x>0.5&&paint>-1.5){gl_FragColor=paint>-0.5?vec4(pal(paint,15.0+row).rgb,1.0):vec4(pal(soft(vHigh),15.0+row).rgb,1.0);return;}
 #endif
 #ifdef TEXTURED
  /* the small pictures in the corners leave the textures of land and machines out, for their plain colours (game) */
  #ifdef SPRITE
   if(bare>0.5&&skin>0.5)discard;
   vec2 p=clamp(floor(vUv*texSize),vec2(0.0),texSize-1.0);
  #else
   if(bare>0.5&&skin>0.5){gl_FragColor=vec4(pal(vFace.x+shade,15.0+row).rgb,alpha);return;}
   vec2 p=mod(floor(vUv),texSize);
  #endif
 float i=floor(texture2D(tex,(p+0.5)/texSize).a*255.0+0.5);if(i>254.5)discard;
  gl_FragColor=vec4(pal(i,(glow>0.5?15.0:shade)+row).rgb,alpha);
 #else
  float c=vFace.x;
  if(vFace.z>2.5)c=soft(vFace.x);
  else if(vFace.z>0.5)c+=shade;
  gl_FragColor=vec4(pal(c,15.0+row).rgb,alpha);
 #endif
}`;
function create(V,prj,world,opt){opt=opt||{};const T=V.THREE,F=root.MW2,W=root.MWWORLD,M=.01;
  /* ---------- the mission's colours ---------- */
  const DAY=opt.day||{length:86400,start:43200,parts:[]},part0=partOf(opt.time||0),palId=world.palettes?world.palettes[part0.slot]:null,hot=world.palettes?world.palettes[12]:null;
  const colours=id=>F.readPalette(prj.get('PAL',id)||new Uint8Array(768)),PAL=colours(palId),HOT=hot!=null&&prj.get('PAL',hot)?F.readPalette(prj.get('PAL',hot)):PAL;
  const luma=F.readLuma(prj.get('LUMA',world.luma?(prj.get('LUMA',world.luma.id)?world.luma.id:world.luma.name):'STANDARD'));
  const L=new Uint8Array(256*32*4);
  function paint(P,k){for(let s=0;s<16;s++)for(let i=0;i<256;i++){const c=luma[s*256+i],o=((s+k)*256+i)*4;L[o]=P[c*3];L[o+1]=P[c*3+1];L[o+2]=P[c*3+2];L[o+3]=255;}}
  paint(PAL,0);paint(HOT,16);
  const lut=new T.DataTexture(L,256,32,T.RGBAFormat);lut.magFilter=lut.minFilter=T.NearestFilter;lut.needsUpdate=true;
  /* the day goes by: dawn, day, dusk and night have palettes of their own, and one fades into the next (game) */
  function partOf(t){const length=world.planet&&world.planet.day>0?world.planet.day:DAY.length,at=(((world.clock==null?DAY.start:world.clock)+t)%length+length)%length*24/length;let p=DAY.parts.length-1;DAY.parts.forEach((q,i)=>{if(at>=q.from)p=i;});return DAY.parts[p]||{slot:0,fade:1};}
  let shown=PAL,from=PAL,goal=palId,since=0,mixing=false;
  function daylight(t){if(!world.palettes)return;const p=partOf(t),id=world.palettes[p.slot];if(id!==goal){goal=id;from=shown.slice();since=t;mixing=true;}if(!mixing)return;
    const k=Math.max(0,Math.min(1,(t-since)/p.fade)),to=colours(goal);if(k>=1){shown=to;mixing=false;}else{shown=from.slice();for(let i=0;i<768;i++)shown[i]=Math.round(from[i]+(to[i]-from[i])*k);}paint(shown,0);lut.needsUpdate=true;}
  const li=world.light||{light:[0,20000,0],ambient:64,mode:0,fog:0},lv=new T.Vector3(li.light[0],li.light[1],-li.light[2]);if(li.mode){if(lv.lengthSq()<1)lv.set(0,1,0);lv.normalize();}else lv.multiplyScalar(M);
  const shared={lut:{value:lut},light:{value:lv},beam:{value:li.mode?1:0},ambient:{value:li.ambient},fog:{value:li.fog},reach:{value:world.view&&world.view.far>0&&!opt.whole?world.view.far*M:0},night:{value:0},close:{value:0},grain:{value:1},bare:{value:0},relief:{value:new T.Vector3()}};
  /* ---------- textures ---------- */
  const cels=new Map();
  function cel(id){if(cels.has(id))return cels.get(id);const b=prj.get('CEL',id);let t=null;if(b){const c=F.readCel(b);t=new T.DataTexture(new Uint8Array(c.px),c.w,c.h,T.AlphaFormat);t.magFilter=t.minFilter=T.NearestFilter;t.unpackAlignment=1;t.needsUpdate=true;t.userData={w:c.w,h:c.h};}cels.set(id,t);return t;}
  const mats=new Map(),moving=[];
  function material(kind,no,order,skin){order=order||0;skin=skin||0;const k=kind+':'+no+':'+order+':'+skin;if(mats.has(k))return mats.get(k);
    const un={...shared,order:{value:order},skin:{value:skin},paint:{value:-1},alpha:{value:1},glow:{value:kind==='sprite'?1:0},tex:{value:null},texSize:{value:new T.Vector2(1,1)}};
    const m=new T.ShaderMaterial({uniforms:un,vertexShader:VERT,fragmentShader:FRAG,side:kind==='sprite'?T.DoubleSide:opt.side===undefined?T.BackSide:opt.side,defines:{FOG_STEPS:(opt.fogSteps||4).toFixed(2)}});
    if(kind==='tex'||kind==='sprite'){m.defines.TEXTURED=1;if(kind==='sprite')m.defines.SPRITE=1;const set=world.textures.get(no),show=i=>{const t=cel(set.frames[i%set.frames.length]);if(t){un.tex.value=t;un.texSize.value.set(t.userData.w,t.userData.h);}};if(set){show(0);if(set.frames.length>1&&set.ticks)moving.push({set,show});}m.userData={set,show};}
    m.userData.as=[kind,no];mats.set(k,m);return m;}
  /* the same shape, drawn in the order its place in the world asks for */
  function ordered(s,order,skin){if(s&&(order||skin))s.traverse(o=>{const as=o.material&&o.material.userData.as;if(as)o.material=material(as[0],as[1],order,skin);});return s;}
  /* the backdrop: a thing of kind 0x90 that hangs on nothing; of several, the one read last (game: the head of its list) */
  const backdrop=world.nodes.filter(n=>(n.draw&0xf0)===0x90&&!n.parent&&!n.pattern).pop()||null;
  const orderOf=n=>{for(let q=n;q;q=q.parent)if(q===backdrop)return n.flags&7|16;return n.flags&7;};
  /* ---------- models ---------- */
  const models=new Map();
  const model=id=>{if(!models.has(id)){let m=null;const b=prj.get('POLY',id);if(b)try{m=F.readModel(b);}catch(e){}models.set(id,m);}return models.get(id);};
  /* four corners stand for a face when its farthest one is looked for: the first, then each time the one farthest from those taken */
  function corners(P,ix){const at=v=>[P[v*3],P[v*3+1],P[v*3+2]],all=ix.map(at),got=[all[0]];while(got.length<4){let best=got[0],most=0;for(const p of all){const d=Math.min(...got.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])));if(d>most){most=d;best=p;}}got.push(best);}return got.flat();}
  function geometry(blocks,offset,own){const tris=new Map(),lines=[],drawn=new Set();
    const bucket=k=>{if(!tris.has(k))tris.set(k,{p:[],n:[],u:[],f:[],c:[],m:[]});return tris.get(k);};
    for(const bl of blocks){const P=bl.pos,normals=bl.faces.map(({ix})=>{if(ix.length<3)return null;let nx=0,ny=0,nz=0;for(let i=0;i<ix.length;i++){const a=ix[i]*3,b=ix[(i+1)%ix.length]*3;nx+=(P[a+1]-P[b+1])*(P[a+2]+P[b+2]);ny+=(P[a+2]-P[b+2])*(P[a]+P[b]);nz+=(P[a]-P[b])*(P[a+1]+P[b+1]);}const l=Math.hypot(nx,ny,nz)||1;return [nx/l,ny/l,nz/l];});
      bl.faces.forEach(({c,ix},i)=>{const t=c&0x7000;let kind='flat',f=[0,0,0],no=0;
        if(t>=0x5000){let low=c&255;no=0x100+low+((low===0||low===0x14)?offset:0);kind='tex';f=[(c&0xf00)>>4,127,2];}
        else if(t===0x1000)f=[(c&0xf00)>>4,(c&255)>>1,1];
        else if(t===0x4000)f=[0,(c&255)>>1,3];
        else if(t===0x3000){const k=(c>>4)&255,v=[0,1,2].map(j=>[P[ix[j]*3],P[ix[j]*3+1],P[ix[j]*3+2]]);let low=null,high=null;for(const a of v)for(const b of v)if(a!==b&&a[0]===b[0]&&a[2]===b[2]&&a[1]<b[1]){low=a;high=b;}
          if(!low||ix.length!==3)return;const key=k+':'+low;if(drawn.has(key))return;drawn.add(key);const B=bucket('sprite:'+k);for(const [x,y] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){B.p.push(...low);B.n.push(0,1,0);B.u.push(x,y);B.f.push(high[1]-low[1],0,2);}return;}
        else f=[t===0?((c&0xf00)>>4)|((c&255)>>4):(c&0xff0)>>4,0,0];
        if(ix.length<3||t===0x2000){if(ix.length>1)for(let k=0;k<ix.length;k++){const a=ix[k],b=ix[(k+1)%ix.length];if(ix.length===2&&k)break;for(const v of [a,b])lines.push([P[v*3],P[v*3+1],P[v*3+2],f,corners(P,ix)]);}return;}
        const B=bucket(kind+':'+no),n=normals[i],far=corners(P,ix),mid=[0,1,2].map(q=>ix.reduce((s,v)=>s+P[v*3+q],0)/ix.length);
        for(let k=1;k+1<ix.length;k++)for(const v of [ix[0],ix[k],ix[k+1]]){B.p.push(P[v*3],P[v*3+1],P[v*3+2]);B.n.push(n[0],n[1],n[2]);B.u.push(bl.uv[v*2],bl.uv[v*2+1]);if(t===0x4000)B.f.push(bl.uv[v*2],f[1],3);else B.f.push(...f);B.c.push(far);B.m.push(...mid);}});}
    const out=[];for(const [k,B] of tris){const g=new T.BufferGeometry(),[kind,no]=k.split(':');g.setAttribute('position',new T.Float32BufferAttribute(B.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(B.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(B.u,2));g.setAttribute('face',new T.Float32BufferAttribute(B.f,3));
      if(B.c.length)['ca','cb','cc'].forEach((name,at)=>g.setAttribute(name,new T.Float32BufferAttribute(B.c.flatMap(q=>q.slice(at*4,at*4+4)),4)));g.setAttribute('mid',new T.Float32BufferAttribute(B.m.length?B.m:B.p,3));
      if((kind==='tex'||kind==='sprite')&&!world.textures.has(+no))continue;const mesh=new T.Mesh(g,material(kind,+no));if(kind==='sprite')mesh.frustumCulled=false;out.push(mesh);}
    if(lines.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lines.flatMap(l=>l.slice(0,3)),3));g.setAttribute('normal',new T.Float32BufferAttribute(lines.flatMap(()=>[0,0,0]),3));g.setAttribute('uv',new T.Float32BufferAttribute(lines.flatMap(()=>[0,0]),2));g.setAttribute('face',new T.Float32BufferAttribute(lines.flatMap(l=>l[3]),3));spread(g,lines.map(l=>l[4]));out.push(new T.LineSegments(g,material('flat',0)));}
    return out;}
  /* the corners of the face that each point belongs to, for its distance */
  function spread(g,list){['ca','cb','cc'].forEach((name,at)=>g.setAttribute(name,new T.Float32BufferAttribute(list.flatMap(q=>q.slice(at*4,at*4+4)),4)));g.setAttribute('mid',new T.Float32BufferAttribute(list.flatMap(q=>[0,1,2].map(k=>(q[k]+q[3+k]+q[6+k]+q[9+k])/4)),3));}
  const shapes=new Map();
  /* which level of detail shows goes by how deep into the picture the middle of the object's box lies, not by how far off it is (game) */
  const spot=new T.Vector3(),deep=new T.Vector3(),flat=new T.Vector3();
  class Levels extends T.LOD{update(camera){const L=this.levels,m=this.userData.mid;if(L.length<2)return;spot.set(m[0],m[1],m[2]).applyMatrix4(this.matrixWorld);flat.setFromMatrixPosition(camera.matrixWorld);camera.getWorldDirection(deep);const d=spot.sub(flat).dot(deep)/camera.zoom;let k=0;while(k+1<L.length&&L[k+1].distance<=d)k++;L.forEach((l,i)=>{l.object.visible=i===k;});this._currentLevel=k;}}
  /* one model: its levels of detail, each used from its own distance */
  function shape(poly,offset){const k=poly+':'+offset;if(!shapes.has(k)){const m=model(poly);let lv=[];
      if(m){const by=new Map();for(const b of m.blocks){const d=b.near>1?b.near:0;if(!by.has(d))by.set(d,[]);by.get(d).push(b);}lv=[...by].sort((a,b)=>a[0]-b[0]).map(([d,bl])=>({d,bl,meshes:geometry(bl,offset)}));
        if(lv.length>1){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const b of m.blocks)if((b.near>1?b.near:0)===lv[0].d)b.pos.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);});lv.mid=lo.map((v,k)=>(v+hi[k])/2);}}
      shapes.set(k,lv);}
    const lv=shapes.get(k),copy=({meshes:ms,bl})=>{const g=new T.Group();g.userData.blocks=bl;for(const m of ms){const c=m.clone();g.add(c);}return g;};
    if(!lv.length||!lv.some(l=>l.meshes.length))return null;if(lv.length===1)return copy(lv[0]);
    const lod=new Levels();lod.userData.mid=lv.mid;for(const l of lv)lod.addLevel(copy(l),l.d*M*(opt.detail||1));return lod;}
  const mat4=m=>new T.Matrix4().set(m[0],m[1],m[2],m[3],m[4],m[5],m[6],m[7],m[8],m[9],m[10],m[11],0,0,0,1);
  /* how strongly light shows on what goes without its texture: the land 104, a machine 80; the things orders and targets speak of keep
     theirs (game) */
  const LAND=104,MACHINE=80,things=new Set(world.targets.flatMap(t=>t.nodes));
  function tree(nodes,parent,offset){const map=new Map();for(const n of nodes){if(n.rep>0)continue;const g=new T.Group();g.matrixAutoUpdate=false;g.matrix.copy(mat4(W.own(n)));if(n.block)g.matrix.premultiply(mat4(n.block));
      const s=n.poly>=0?ordered(shape(n.poly,offset||n.texture||0),orderOf(n),things.has(n)?0:LAND):null;if(s)g.add(s);g.userData={node:n,shape:s};(n.parent&&map.get(n.parent)||parent).add(g);map.set(n,g);}return map;}
  const base=new T.Group();base.scale.set(M,M,-M);V.scene.add(base);
  let above=false;const ground=tree(world.nodes,base,0);
  /* the colours of the satellite map (game): what can be destroyed by whose it is (0 ours, 1 theirs, 2 nobody's), a few kinds of scenery each
     in one of their own, smoke and the like as they are, and all the rest by its height */
  const MAPS={unit:[14,10,6],thing:[15,11,245]};
  /* on the map a thing with a colour of its own is black, with every edge of its faces drawn in that colour (game) */
  const edges=new Map(),outlined=[];
  function outline(bl){if(!edges.has(bl)){const L=[];for(const b of bl)for(const {ix} of b.faces)if(ix.length>2)for(let i=0;i<ix.length;i++)for(const v of [ix[i],ix[(i+1)%ix.length]])L.push([b.pos[v*3],b.pos[v*3+1],b.pos[v*3+2],corners(b.pos,ix)]);
      const g=new T.BufferGeometry(),flat=(n,f)=>new T.Float32BufferAttribute(L.flatMap(f),n);g.setAttribute('position',flat(3,l=>l.slice(0,3)));g.setAttribute('normal',flat(3,()=>[0,0,0]));g.setAttribute('uv',flat(2,()=>[0,0]));g.setAttribute('face',flat(3,()=>[0,0,0]));spread(g,L.map(l=>l[3]));edges.set(bl,g);}return edges.get(bl);}
  function tint(g,c){paints(g,()=>{const v=c();return v<0?v:0;});g.traverse(o=>{if(o.userData.blocks)outlined.push({o,c,line:null});});}
  function outlines(on){for(const q of outlined){if(on&&!q.line&&q.c()>=0){let as=0;q.o.traverse(m=>{if(m.material&&m.material.uniforms&&m.material.uniforms.order)as=m.material.uniforms.order.value;});q.line=new T.LineSegments(outline(q.o.userData.blocks),material('flat',0,as));q.line.renderOrder=1;paints(q.line,q.c);q.o.add(q.line);}if(q.line)q.line.visible=on;}}
  function paints(g,c){g.traverse(o=>{if(o.isMesh||o.isLine||o.isLineSegments||o.isPoints)o.onBeforeRender=(r,sc,cam,geo,mat)=>{const v=above?c():-1;if(mat.uniforms&&mat.uniforms.paint&&mat.uniforms.paint.value!==v){mat.uniforms.paint.value=v;mat.uniformsNeedUpdate=true;}};});}
  const owned=new Map();for(const t of world.targets)if(t.nodes[0])owned.set(t.nodes[0],world.owner(t));
  for(const [n,g] of ground){const s=g.userData.shape;if(!s)continue;const w=n.draw&0xf0,c=owned.has(n)?MAPS.thing[owned.get(n)]:w===0x40?3:w===0x50?249:w===0x80?255:w===0x10||w===0x20||w===0x60?-2:-1;tint(s,()=>c);}
  const targets=world.targets.map(t=>{const whole=t.nodes[0],ruin=t.nodes[1];if(ruin&&ground.get(ruin))ground.get(ruin).visible=false;return {...t,whole,ruin,g:whole&&ground.get(whole),r:ruin&&ground.get(ruin),hp:t.hits,dead:false};});
  /* shots, blasts and script pictures kept in the world file are patterns to copy, not things standing in the world */
  for(const n of world.nodes)if((world.blasts.has(n.id)&&world.blasts.get(n.id).node===n)||n.pattern||MWWORLD.hidden(n)){const g=ground.get(n);if(!g)continue;/* a carrier is not seen itself, but what it carries is */if((n.draw&0xf0)===0x70&&!n.pattern&&!(world.blasts.has(n.id)&&world.blasts.get(n.id).node===n)){if(g.userData.shape){g.remove(g.userData.shape);g.userData.shape=null;}}else if(!n.parent)g.visible=false;}
  /* the litter on the ground, or the falling snow, that goes with the player (mwmove.js moves it) */
  const litter=world.carpet&&ground.get(world.carpet)?{g:ground.get(world.carpet),n:world.carpet}:null;if(litter)litter.g.visible=true;const laid=n=>{for(let q=litter&&n;q;q=q.parent)if(q===litter.n)return true;return false;};
  /* moving parts take the place the mission gives them; blinking ones run through a list of colours, each face one step
     ahead of the one before (game). A part with a single corner is one point of light. */
  function shift(nodes){for(const n of nodes){const g=ground.get(n);if(g){g.matrix.copy(mat4(W.own(n)));if(n.block)g.matrix.premultiply(mat4(n.block));g.matrixWorldNeedsUpdate=true;}}}
  /* a small light is never less than a whole dot, however far: so the edges of its faces are drawn too */
  const lamps=(opt.lights||[]).flatMap(l=>[[l,false],[l,true]]).map(([l,rim])=>{const g=ground.get(l.node),m=model(l.node.poly);if(!g||!m)return null;const all=m.blocks.flatMap(b=>b.faces.map((f,i)=>({b,f,i})));
    if(!rim&&g.userData.shape)g.remove(g.userData.shape);const p=[],face=[],own=[],reachTo=[],dots=all.every(q=>q.f.ix.length===1);for(const {b,f,i} of all){const at=v=>{p.push(b.pos[v*3],b.pos[v*3+1],b.pos[v*3+2]);own.push(i);face.push(0,0,0);reachTo.push(corners(b.pos,f.ix));};if(dots){if(!rim)at(f.ix[0]);}else if(rim)f.ix.forEach((v,k)=>{at(v);at(f.ix[(k+1)%f.ix.length]);});else for(let k=1;k+1<f.ix.length;k++){at(f.ix[0]);at(f.ix[k]);at(f.ix[k+1]);}}
    if(!p.length)return null;const q=new T.BufferGeometry(),zero=k=>new T.Float32BufferAttribute(new Float32Array(own.length*k),k);q.setAttribute('position',new T.Float32BufferAttribute(p,3));q.setAttribute('normal',zero(3));q.setAttribute('uv',zero(2));q.setAttribute('face',new T.Float32BufferAttribute(face,3));spread(q,reachTo);
    const paint=material('flat',0,orderOf(l.node)),o=rim?new T.LineSegments(q,paint):dots?new T.Points(q,paint):new T.Mesh(q,paint);if(rim&&g.userData.shape){g.userData.shape.add(o);}else{g.add(o);g.userData.shape=o;}return {...l,own,at:-1,face:q.getAttribute('face'),geometry:q};}).filter(Boolean);
  function blink(t){for(const l of lamps){const s=Math.floor(t/l.ticks)%l.list.length;if(s===l.at)continue;l.at=s;for(let i=0;i<l.own.length;i++)l.face.setX(i,l.list[(s+l.own[i])%l.list.length]);l.face.needsUpdate=true;}}
  /* what a target shows once it is destroyed starts hidden: a GT record names the whole thing first, its ruin second */
  /* things that lie wholly beyond the world's own viewing distance are not drawn (game) */
  const reach=world.view&&world.view.far>0&&!opt.whole?world.view.far*M:0,scenery=[];
  if(reach)for(const [n,g] of ground){const s=g.userData.shape;if(!s||orderOf(n)>15||laid(n))continue;const box=new T.Box3();
    s.traverse(m=>{if(m.geometry){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox);}});if(!box.isEmpty())scenery.push({g,s,at:box.getBoundingSphere(new T.Sphere())});}
  const ball=new T.Sphere(),ahead=new T.Vector3();
  /* pictures of smoke and fire that stand about in the world turn on their foot to face the viewer; seen from above they lie half back (game) */
  const facing=[...ground].filter(([n,g])=>((n.draw&0xf0)===0x10||(n.draw&0xf0)===0x60)&&g.userData.shape&&!n.pattern&&!(world.blasts.has(n.id)&&world.blasts.get(n.id).node===n));
  function face(camera){const e=camera.position;for(const [n,g] of facing){const m=g.matrixWorld.elements,way=above?180:Math.atan2(e.x-m[12],m[14]-e.z)*180/Math.PI;g.matrix.copy(mat4(W.local({pos:n.pos,scale:n.scale,rot:[above?-45:0,way,0]})));if(n.block)g.matrix.premultiply(mat4(n.block));g.updateMatrixWorld(true);}}
  /* the picture of a blast hangs in the middle of its place and is seen only while that place itself is in view (game: watched beside it) */
  const place=new T.Vector3();function insight(camera){for(const e of live){place.set(e.at[0],e.at[1],e.at[2]);place.applyMatrix4(base.matrixWorld).project(camera);e.g.visible=!e.over&&Math.abs(place.x)<=1&&Math.abs(place.y)<=1&&place.z<=1&&place.z>=-1;}}
  function hide(camera){insight(camera);face(camera);if(!reach)return;if(above){for(const {s} of scenery)s.visible=true;return;}camera.getWorldDirection(ahead);const e=camera.position;for(const {g,s,at} of scenery){ball.copy(at).applyMatrix4(g.matrixWorld);const c=ball.center;s.visible=c.distanceTo(e)<=reach+ball.radius&&(c.x-e.x)*ahead.x+(c.y-e.y)*ahead.y+(c.z-e.z)*ahead.z-ball.radius<=reach;}}
  /* ---------- sky and ground beyond ---------- */
  const colour=i=>new T.Color(PAL[i*3]/255,PAL[i*3+1]/255,PAL[i*3+2]/255);
  /* The sky is a run of palette colours from the horizon up (238 down to 224), dithered where two meet; below the
     horizon lies one flat colour (239) for ever (game: matched against its screen). A world may name plain colours instead. */
  const P0=world.planet||{},HZ=world.horizon,bands=HZ&&HZ.height>0?HZ.height:36,skyMat=new T.ShaderMaterial({uniforms:{lut:shared.lut,night:shared.night,grain:shared.grain,eye:{value:new T.Matrix4()},bands:{value:bands},lines:{value:100},plain:{value:new T.Vector2(P0.noSky?0:P0.noHaze?224:world.sky>0?world.sky:-1,P0.noGround?0:world.ground>0?world.ground:239)}},depthWrite:false,depthTest:false,
    vertexShader:'varying vec3 vRay;varying float vTall;varying float vLean;uniform float lines;uniform mat4 eye;uniform mat4 bake;void main(){vec4 q=projectionMatrix*vec4(0.0,0.0,-1.0,1.0);vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.0);vRay=mat3(eye)*v;vLean=length(vec2(eye[0][1],eye[1][1]));vTall=projectionMatrix[1][1]*lines;gl_Position=vec4(position.xy,0.999,1.0);}'.replace('uniform mat4 bake;','').replace('vec4 q=projectionMatrix*vec4(0.0,0.0,-1.0,1.0);',''),
    fragmentShader:`precision highp float;varying vec3 vRay;varying float vTall;varying float vLean;uniform sampler2D lut;uniform float night;uniform float grain;uniform float bands;uniform vec2 plain;
     void main(){/* a band is as high all along the horizon: a straight line on the screen, however it leans (game) */float up=vRay.y/max(vLean,0.0001);float c=plain.y;if(up>0.0){if(plain.x>=0.0)c=plain.x;else{float b=up*vTall/bands*15.0;float d=fract(b);vec2 g=mod(floor(gl_FragCoord.xy/grain),2.0);float t=(g.x==g.y?0.25:0.75);b=floor(b)+(d>t+0.2?1.0:0.0);c=238.0-clamp(b,0.0,14.0);}}
      gl_FragColor=vec4(texture2D(lut,vec2((c+0.5)/256.0,(15.5+night*16.0)/32.0)).rgb,1.0);}`});
  const skyMesh=new T.Mesh(new T.PlaneGeometry(2,2),skyMat);skyMesh.frustumCulled=false;skyMesh.renderOrder=-1000;skyMesh.onBeforeRender=(r,sc,cam)=>{shared.grain.value=V.grain||1;skyMat.uniforms.eye.value.copy(cam.matrixWorld);skyMat.uniformsNeedUpdate=true;};V.scene.add(skyMesh);
  /* a fighting mech: every joint where the fight says it is */
  function mech(su){/* a star wears the paint and the emblem of its clan (game: the first word of its `STAR` record) */const clan=Math.max(0,(world.stars[su.star]||{}).texture||0);const who=su.star&&(world.stars[su.star]||{}).enemy>1?2:su.side?1:0;const g=new T.Group();g.matrixAutoUpdate=false;base.add(g);
    const build=(list,own)=>{const h=new T.Group(),map=new Map();h.matrixAutoUpdate=false;g.add(h);for(const n of list){const p=new T.Group();p.matrixAutoUpdate=false;const s=n.poly>=0?ordered(shape(n.poly,clan||n.texture||0),orderOf(n)+(own?8:0),MACHINE):null;if(!s)continue;p.add(s);tint(s,()=>MAPS.unit[who]);h.add(p);map.set(n,p);}return {h,map};};
    const out=build(su.B.fine),pit=su.mine&&su.B.u.pit?build(su.B.u.pit,true):null;
    /* inside: seen by its own pilot, who has a model of his own to sit in */
    const gone=new Set();
    /* what is shot off, and a wreck that breaks up, flies away in pieces (game) */
    const pieces=(sim,all)=>{if(!su.B.anim)return;const T=sim.torn(su),P=sim.pose(su);for(const [n,p] of out.map){if(gone.has(n)||!(all||T.has(n)))continue;gone.add(n);if(su.B.part.get(n.id)==null&&!all)continue;const c=p.clone();c.matrix.copy(mat4(P.get(n)));c.matrixAutoUpdate=true;c.matrix.decompose(c.position,c.quaternion,c.scale);c.visible=true;fx.piece(c);}};
    return {g,map:out.map,su,pieces,update(sim,inside){const T=sim.torn(su),into=inside&&pit?pit:out,P=into===pit?sim.pit(su):sim.pose(su);out.h.visible=into===out;if(pit)pit.h.visible=into===pit;
      for(const [n,p] of into.map){p.matrix.copy(mat4(P.get(n)));p.matrixWorldNeedsUpdate=true;p.visible=!T.has(n);}g.visible=!su.gone;},remove(){base.remove(g);}};}
  /* ---------- shots, flashes and explosions: the game's own models and picture runs ---------- */
  const quad=new T.BufferGeometry();{const p=[],u=[],f=[],n=[];for(const [x,y] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){p.push(0,0,0);n.push(0,1,0);u.push(x,y);f.push(1,0,2);}quad.setAttribute('position',new T.Float32BufferAttribute(p,3));quad.setAttribute('normal',new T.Float32BufferAttribute(n,3));quad.setAttribute('uv',new T.Float32BufferAttribute(u,2));quad.setAttribute('face',new T.Float32BufferAttribute(f,3));}
  const pics=new Map();function pic(id,hung,back){const key=id+':'+hung+':'+!!back;if(!pics.has(key)){const t=cel(id);if(!t){pics.set(key,null);return null;}pics.set(key,new T.ShaderMaterial({uniforms:{...shared,order:{value:0},paint:{value:-1},glow:{value:1},alpha:{value:1},tex:{value:t},texSize:{value:new T.Vector2(t.userData.w,t.userData.h)}},defines:{TEXTURED:1,SPRITE:1,FOG_STEPS:'4.00',...(hung!=null?{HUNG:hung.toFixed(4)}:{}),...(back?{BACK:'1.5'}:{})},vertexShader:VERT,fragmentShader:FRAG,side:T.DoubleSide}));}return pics.get(key);}
  /* every place the game keeps for a blast has a run of pictures of its own, played once through; the place stays taken for as long as the ruleset says, and when all of a group are taken the next blast is neither seen nor heard (game) */
  const FX=opt&&opt.effects||{},chipShapes=[];
  const started=new Set([...world.blasts.values()].map(b=>b.tex)),runs=new Map();for(const b of world.blasts.values()){if(b.sound===FX.chips&&b.node.poly>=0)chipShapes.push(b.node);const S=b.node.scale||[1,1,1],m=model(b.node.poly);
    /* the place names the run it starts, but its shape names the one it shows: where the two differ, the shape's own runs round for ever, or, when it is the run of another place, stands still and nothing is seen (game) */
    let own=b.tex;if(m)for(const bl of m.blocks)for(const {c} of bl.faces)own=(c&0x7000)>=0x5000?0x100+(c&255):(c&0x7000)===0x3000?(c>>4)&255:own;const round=own!==b.tex;if(round&&started.has(own))continue;const t=world.textures.get(own);if(!t)continue;let size=200*S[1],wide=0,hung=null,base=[0,-size/2,0];
    /* three corners: the picture stands on the lowest and is as high as the highest above it, as wide as high; four: a square of its own size (game) */
    if(m&&m.blocks[0]&&m.blocks[0].pos.length>=9){const p=m.blocks[0].pos,C=[];for(let i=0;i<p.length;i+=3)C.push([p[i],p[i+1],p[i+2]]);const low=C.reduce((a,c)=>c[1]<a[1]?c:a),high=C.reduce((a,c)=>c[1]>a[1]?c:a),x=C.map(c=>c[0]),right=Math.max(...x),W=right-Math.min(...x);if(high[1]>low[1]){size=(high[1]-low[1])*S[1];if(C.length===3)base=low.map((v,k)=>v*S[k]);else{base=[0,low[1]*S[1],0];if(W>0){wide=W*S[0];hung=right/W;}}}}
    const ticks=t.ticks||18;if(!runs.has(b.sound))runs.set(b.sound,[]);runs.get(b.sound).push({frames:t.frames,ticks,life:(FX.life||{})['group_'+b.sound]||ticks*t.frames.length,hung,wide,base,size,round,node:b.node});}
  const live=[],flying=new Map(),bits=[],bell=()=>{let n=-6;for(let i=0;i<12;i++)n+=Math.random();return n;};
  /* pieces: thrown up and out by chance, they tumble, fall and bounce lower each time (game) */
  function fling(g,life,rest){if(bits.length>=128)return false;const v=FX.throw||5.5,s=FX.spin||.5;base.add(g);bits.push({g,rest,left:life,v:[bell()*v,(bell()+1)*v,bell()*v],w:[bell()*s,bell()*s,bell()*s]});return true;}
  function tumble(t){const G=(opt&&opt.gravity||1940)/65536;for(let i=bits.length-1;i>=0;i--){const e=bits[i],p=e.g.position;e.left-=t;let done=e.left<=0;
      if(!done&&!e.still){const up=e.v[1]>0;p.x+=e.v[0]*t;p.z+=e.v[2]*t;p.y+=(e.v[1]-G*t/2)*t;e.v[1]-=G*t;e.g.rotation.x+=e.w[0]*t*Math.PI/180;e.g.rotation.y+=e.w[1]*t*Math.PI/180;e.g.rotation.z+=e.w[2]*t*Math.PI/180;
        const h=opt&&opt.height?opt.height(p.x,p.z,p.y+300):0;if(e.v[1]<=0&&p.y<=h){p.y=h;if(up)done=true;else{if(e.v[1]>-.55)e.still=true;e.v[1]*=-.25;if(Math.random()<.5){e.v[1]/=2;e.v[0]/=-2;e.v[2]/=-2;}e.w=e.w.map(q=>-q/2);}}}
      if(done){base.remove(e.g);bits.splice(i,1);if(e.rest)(opt.boom||fx.burst)(e.rest,[p.x,p.y,p.z]);}}}
  const fx={
    chips(at,n){for(let i=0;i<n&&chipShapes.length;i++){const c=chipShapes[Math.floor(Math.random()*chipShapes.length)],m=shape(c.poly,0);if(!m)return;const g=new T.Group();m.scale.set(...(c.scale||[1,1,1]));g.add(m);g.position.set(at[0],at[1],at[2]);if(!fling(g,FX.chips_last||1820))return;}},
    piece(g){fling(g,FX.pieces_last||3640,FX.pieces_end);},
    burst(group,at,big){const r=(runs.get(group)||[]).find(r=>!live.some(e=>e.r===r));if(!r)return;const stuck=(FX.sticks||[]).includes(group),m=pic(r.frames[0],r.hung,stuck);if(!m)return;const g=new T.Mesh(quad,m);g.frustumCulled=false;const s=r.size*(big||1);g.scale.setScalar(s);const z=big||1;if(r.wide)g.scale.x=r.wide*z;g.position.set(at[0]+r.base[0]*z,at[1]+r.base[1]*z,at[2]+r.base[2]*z);base.add(g);live.push({g,r,t:0,at:stuck?at:[at[0],at[1],at[2]],group,stuck});},
    /* the fire at a gun's mouth: a picture that lies across the barrel, in the place and the turn the gun has as it goes off (game) */
    flash(group,gun){const r=gun&&(runs.get(group)||[]).find(r=>!live.some(e=>e.r===r));if(!r||r.node.poly<0)return;const m=shape(r.node.poly,0);if(!m)return;const g=new T.Group(),shows=[];m.scale.set(...(r.node.scale||[1,1,1]));m.traverse(o=>{const d=o.material&&o.material.userData;if(d&&d.show)shows.push(d.show);});g.add(m);g.matrix.copy(mat4(gun));g.matrixAutoUpdate=false;base.add(g);live.push({g,r,t:0,at:[gun[3],gun[7],gun[11]],group,shows});for(const f of shows)f(0);},
    shot(s){const n=world.shots.get(s.rule.shot);if(!n)return;const m=shape(n.poly,0);if(!m)return;const g=new T.Group();m.scale.set(...(n.scale||[1,1,1]));g.add(m);base.add(g);flying.set(s.id,g);fx.aim(g,s);},
    aim(g,s){const v=s.v,l=Math.hypot(v[0],v[1],v[2])||1;g.position.set(s.at[0],s.at[1],s.at[2]);g.rotation.order='YXZ';g.rotation.set(-Math.asin(v[1]/l),Math.atan2(v[0],v[2]),0);},
    update(shots,t){const now=new Set();for(const s of shots){now.add(s.id);let g=flying.get(s.id);if(!g){fx.shot(s);g=flying.get(s.id);}if(g)fx.aim(g,s);}
      for(const [id,g] of flying)if(!now.has(id)){base.remove(g);flying.delete(id);}
      tumble(t);for(let i=live.length-1;i>=0;i--){const e=live[i];e.t+=t;const n=e.r.frames.length,k=e.r.round?Math.floor(ticks/e.r.ticks)%n:Math.floor(e.t/e.r.ticks),one=e.r.frames.length<2;if(e.t>=e.r.life){base.remove(e.g);live.splice(i,1);continue;}e.over=!one&&k>=e.r.frames.length;if(e.shows){for(const f of e.shows)f(one?0:Math.min(k,e.r.frames.length-1));if(e.over)e.g.visible=false;continue;}if(e.stuck)e.g.position.set(e.at[0]+e.r.base[0],e.at[1]+e.r.base[1],e.at[2]+e.r.base[2]);const m=!e.over&&pic(e.r.frames[one?0:k],e.r.hung,e.stuck);if(m)e.g.material=m;if(e.over)e.g.visible=false;}},
    show(id,on){const g=flying.get(id);if(g)g.visible=on;},
    clear(){for(const g of flying.values())base.remove(g);flying.clear();for(const e of live)base.remove(e.g);live.length=0;for(const e of bits)base.remove(e.g);bits.length=0;}};
  function ruin(i){const t=targets[i];if(!t)return;t.dead=true;if(t.g)t.g.visible=false;if(t.r){shift([t.ruin]);t.r.visible=true;}}
  /* the lamp may hang on something that moves (LITO), and in some worlds a big blast near the eye takes its place for as long as
     it burns: no haze then, and ten steps darker where it does not reach (game) */
  const seen=new WeakSet(),lamp0=lv.clone(),eyeAt=new T.Vector3(),at_=new T.Vector3();let flare=null;
  function light(blasts){if(world.lamp&&ground.has(world.lamp)){const g=ground.get(world.lamp);g.updateWorldMatrix(true,false);lamp0.setFromMatrixPosition(g.matrixWorld);if(li.mode)lamp0.normalize();}
    if(world.planet&&world.planet.flash){if(flare&&!blasts.includes(flare.b))flare=null;V.camera.getWorldPosition(eyeAt);const far=p=>Math.hypot(p.x-eyeAt.x,p.z-eyeAt.z);
      for(const b of blasts)if(!seen.has(b)){seen.add(b);if(!(FX.lights||[]).includes(b.g))continue;at_.set(b.at[0]*M,b.at[1]*M,-b.at[2]*M);if(!flare||far(at_)<far(flare.at))flare={b,at:at_.clone()};}}
    shared.light.value.copy(flare?flare.at:lamp0);shared.beam.value=!flare&&li.mode?1:0;shared.ambient.value=flare?(li.ambient<10?64:li.ambient-10):li.ambient;shared.fog.value=flare?0:li.fog;}
  let ticks=0,lineMat=null;
  return {base,hide,shift,blink,fx,ruin,runs,world,shared,colour,PAL,HOT,luma,targets,ground,shape,mat4,M,material,cel,
    /* the small pictures: no textures, and the sky's bands as high as in the big one, line for line (game) */
    small(on){shared.bare.value=on?1:0;skyMat.uniforms.lines.value=on?16:100;},
    /* mark one thing so that a camera set to it draws nothing else */
    alone(g,on){g.traverse(m=>{if(on)m.layers.enable(3);else m.layers.disable(3);});},
    unit(u,offset){const g=new T.Group();base.add(g);const map=tree(u.nodes,g,offset||0);return {g,map,u,remove(){base.remove(g);}};},
    mech,LENS,lines(on){V.scene.overrideMaterial=on?(lineMat=lineMat||new T.MeshBasicMaterial({color:0x0061ff,wireframe:true,side:T.DoubleSide})):null;skyMesh.visible=!on;},night(on){shared.night.value=on?1:0;},/* the satellite map paints the land by its height: from the start of each ramp at the lowest to its end at the highest the world names (game) */
    fromAbove(on,eye){if(on!==above)outlines(on);above=on;const p=world.planet||{},a=(p.high||p.low?p.low:0)-1000,b=p.high||p.low?p.high:6400;shared.relief.value.set(on?1:0,(eye||0)+a,b-a||1);if(litter)litter.g.visible=!on;},
    daylight,light,tick(t){ticks+=t;for(const m of moving)m.show(Math.floor(ticks/m.set.ticks));},
    dispose(){V.scene.overrideMaterial=null;if(lineMat)lineMat.dispose();V.scene.remove(base);V.scene.remove(skyMesh);skyMesh.geometry.dispose();skyMat.dispose();for(const lv of shapes.values())for(const l of lv)for(const m of l.meshes)m.geometry.dispose();for(const l of lamps)l.geometry.dispose();for(const m of mats.values())m.dispose();for(const c of cels.values())if(c)c.dispose();for(const m of pics.values())if(m)m.dispose();quad.dispose();lut.dispose();}};}
root.MWVIEW={create,VERT,FRAG,LENS};
})(typeof window!=='undefined'?window:globalThis);
