/* Rabblings Engine: Red Baron 3D, a shape made into something Three.js draws. Our own code.

     RabRBModel.create(THREE, files, {pal}) -> {plane(id, {detail, scheme}) -> {group, info}, schemes(id), texture(name)}
       files is RabRB.layers([...]); pal the palette's 1024 RGBA bytes.
   The game's axes are x across, y forward, z up; ours are x across, y up, z back, so (x, y, z) becomes (x, z, -y).
   A plane's paint parts (fus.bmp, mwt.bmp ...) are its own pictures 03 PP NN SS.bmp: PP the plane, NN the part from the
   game's own table (RabRB.PARTS), SS the paint scheme. Materials flagged 1 see through palette colour 0, as the game does.
   Only the faces whose front is towards the eye are drawn: a wing's top and bottom are two faces in one plane.
     shine(group, on, {phong})   the Rabblings look of a plane (or back to Classic's with on false): the same shape and paint,
       lit per pixel from the shape's own vertex normals (smooth where the shape's makers made it smooth), a gentle sheen on
       the doped fabric and more on the metal, and the pictures filtered smoothly with mipmaps, their see-through colour 0
       kept crisp by an alpha test and its edges filled from the colours beside it so nothing dark bleeds in.
       phong false (Quality Low) keeps the smooth pictures with the cheaper per-vertex light. */
(function(root){
'use strict';
function create(THREE,files,o){const R=root.RabRB||require('./rbfiles.js'),pal=o.pal,tex=new Map();
  const hex=(n,w=2)=>n.toString(16).padStart(w,'0');
  const PAINT=()=>root.RabRBPaint||null,mixed=s=>s&&s.indexOf(';')>0;   /* a paint of the Paint Shop's: a whole one with some parts from others (rbpaint.js) */
  function texture(name,clear,auto){const key=name+(clear?'#':'')+(auto?'*':'');if(tex.has(key))return tex.get(key);let t=null;
    const b=name[0]==='@'?PAINT()&&PAINT().custom(name.slice(1)):files.get(name);if(b){let bm=null;try{bm=R.bitmap(b);}catch(e){bm=null;}
      if(bm){if(auto&&!clear&&bm.px.indexOf(0)>=0)clear=true;   /* colour 0 is see-through in the pictures that are not a plane's paint (struts, windscreen frames, the cockpit's front); in the paint it is dark paint */
        const P=bm.pal||pal,img=bm.rgba?new Uint8Array(bm.rgba):new Uint8Array(bm.w*bm.h*4);if(!bm.rgba)for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];img[i*4]=P[c*4];img[i*4+1]=P[c*4+1];img[i*4+2]=P[c*4+2];img[i*4+3]=clear&&c===0?0:255;}
        t=new THREE.DataTexture(img,bm.w,bm.h,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=clear?THREE.NearestFilter:THREE.LinearMipmapLinearFilter;t.generateMipmaps=!clear;t.flipY=false;t.needsUpdate=true;
        if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;t.userData={w:bm.w,h:bm.h,cut:!!clear};}}
    tex.set(key,t);return t;}
  /* the same picture for the Rabblings look: smooth filtering and mipmaps; under each see-through pixel the colours of the
     pixels beside it, so the smoothing at a cut-out's edge does not pull in the dark of colour 0 */
  function smooth(name,clear,auto){const key=name+(clear?'#':'')+(auto?'*':'')+'~';if(tex.has(key))return tex.get(key);let t=null;const base=texture(name,clear,auto);
    if(base){const {w,h,cut}=base.userData,img=new Uint8Array(base.image.data);
      if(cut){let got=new Uint8Array(w*h);for(let i=0;i<w*h;i++)got[i]=img[i*4+3]?1:0;
        for(let pass=0;pass<4;pass++){const was=got.slice();let left=0;
          for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(was[i])continue;let r=0,g=0,b=0,k=0;
            for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=((y+dy+h)%h)*w+(x+dx+w)%w;if(was[j]){r+=img[j*4];g+=img[j*4+1];b+=img[j*4+2];k++;}}
            if(k){img[i*4]=r/k;img[i*4+1]=g/k;img[i*4+2]=b/k;got[i]=1;}else left++;}
          if(!left)break;}}
      t=new THREE.DataTexture(img,w,h,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.flipY=false;t.needsUpdate=true;
      if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;t.userData={w,h,cut};}
    tex.set(key,t);return t;}
  /* the cockpit for the Rabblings look: its own pictures four times the size, by Scale2x twice (each pixel's stair-steps rounded
     where a clean edge runs through it) and then smoothed, so a mod's painted cockpit is sharp and smooth up close rather than
     blocky or blurred. The same light as Classic: only the picture changes. */
  function up2(img,w,h){const o=new Uint8Array(w*h*16),W=w*2,at=(x,y)=>((y<0?0:y>=h?h-1:y)*w+(x<0?0:x>=w?w-1:x))*4,
      eq=(i,j)=>img[i]===img[j]&&img[i+1]===img[j+1]&&img[i+2]===img[j+2]&&img[i+3]===img[j+3],
      put=(X,Y,i)=>{const k=(Y*W+X)*4;o[k]=img[i];o[k+1]=img[i+1];o[k+2]=img[i+2];o[k+3]=img[i+3];};
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const P=at(x,y),A=at(x,y-1),B=at(x+1,y),C=at(x-1,y),D=at(x,y+1);
      put(2*x,2*y,eq(C,A)&&!eq(C,D)&&!eq(A,B)?A:P);put(2*x+1,2*y,eq(A,B)&&!eq(A,C)&&!eq(B,D)?B:P);
      put(2*x,2*y+1,eq(D,C)&&!eq(D,B)&&!eq(C,A)?C:P);put(2*x+1,2*y+1,eq(B,D)&&!eq(B,A)&&!eq(D,C)?D:P);}
    return o;}
  function soften(img,w,h){const o=new Uint8Array(img.length),K=[1,2,1];   /* a light 3 by 3 blur over the colours; the see-through ones keep out of it */
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!img[i+3]){o[i]=img[i];o[i+1]=img[i+1];o[i+2]=img[i+2];continue;}let r=0,g=0,b=0,k=0;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=Math.min(w-1,Math.max(0,x+dx)),Y=Math.min(h-1,Math.max(0,y+dy)),j=(Y*w+X)*4;if(!img[j+3])continue;const q=K[dx+1]*K[dy+1];r+=img[j]*q;g+=img[j+1]*q;b+=img[j+2]*q;k+=q;}
      o[i]=r/k;o[i+1]=g/k;o[i+2]=b/k;o[i+3]=img[i+3];}
    return o;}
  function bleed(img,w,h){let got=new Uint8Array(w*h);for(let i=0;i<w*h;i++)got[i]=img[i*4+3]?1:0;
    for(let pass=0;pass<4;pass++){const was=got.slice();let left=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(was[i])continue;let r=0,g=0,b=0,k=0;
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=((y+dy+h)%h)*w+(x+dx+w)%w;if(was[j]){r+=img[j*4];g+=img[j*4+1];b+=img[j*4+2];k++;}}
        if(k){img[i*4]=r/k;img[i*4+1]=g/k;img[i*4+2]=b/k;got[i]=1;}else left++;}
      if(!left)break;}}
  function sharp(name,clear,auto){const key=name+(clear?'#':'')+(auto?'*':'')+'^'+(o.low?'l':'');if(tex.has(key))return tex.get(key);let t=null;const base=texture(name,clear,auto);
    if(base){const {w,h,cut}=base.userData;let img=new Uint8Array(base.image.data),W=w,H=h;
      if(cut)bleed(img,w,h);   /* the see-through pixels take their neighbours' colours first, so no dark fringe comes in at the edges */
      const times=w*h<=65536&&Math.max(w,h)*4<=2048&&!o.low?4:w*h<=262144&&Math.max(w,h)*2<=2048?2:1;   /* never past 2048 a side; twice only on Low */
      if(times>1){img=up2(img,W,H);W*=2;H*=2;if(times>2){img=up2(img,W,H);W*=2;H*=2;}img=soften(img,W,H);}   /* four times up to 256 by 256, twice up to 512 by 512 */
      t=new THREE.DataTexture(img,W,H,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=cut?THREE.LinearFilter:THREE.LinearMipmapLinearFilter;t.generateMipmaps=!cut;t.anisotropy=4;t.flipY=false;t.needsUpdate=true;
      if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;t.userData={w:W,h:H,cut};}
    tex.set(key,t);return t;}
  function crisp(group,on){group.traverse(m=>{const L=m.isMesh&&m.userData.look;if(!L||!L.file)return;
    if(!on){if(m.material!==L.classic)m.material=L.classic;return;}
    if(L.up&&L.upLow!==!!o.low){if(L.up!==L.classic)L.up.dispose();L.up=null;}
    if(!L.up){const t=sharp(L.file,L.clear,L.auto);L.up=t?L.classic.clone():L.classic;L.upLow=!!o.low;if(t){L.up.map=t;L.up.needsUpdate=true;}}
    if(m.material!==L.up)m.material=L.up;});}
  function rabMaterial(L,phong){const M=phong?THREE.MeshPhongMaterial:THREE.MeshLambertMaterial,c=L.classic;
    if(L.file){const t=smooth(L.file,L.clear,L.auto);if(!t)return c;const o={map:t,alphaTest:c.alphaTest?.4:0,side:c.side};if(phong&&!L.prop)Object.assign(o,{specular:new THREE.Color(.09,.085,.075),shininess:12});return new M(o);}
    const o={color:c.color.clone()};if(phong)Object.assign(o,{specular:new THREE.Color(.22,.22,.21),shininess:34});return new M(o);}
  function shine(group,on,o={}){const phong=o.phong!==false;group.traverse(m=>{const L=m.isMesh&&m.userData.look;if(!L)return;
    if(!on){if(m.material!==L.classic)m.material=L.classic;return;}
    const k=phong?'phong':'lambert';if(!L[k])L[k]=rabMaterial(L,phong);if(m.material!==L[k])m.material=L[k];});}
  function schemes(id){const p=hex(id),out=new Set();for(const n of files.names())if(n.length===12&&n.startsWith('03'+p+'00')&&n.endsWith('.bmp'))out.add(n.slice(6,8));return [...out].sort();}
  /* (game, 0x4e67e0) the paint a plane is flown in: an ace's own (191 + his PILOTS.DAT number) where the game has one for that
     plane, else his squadron's (its SQUADRON.DAT id). who: {ace, squadron, nation, squadrons}. Where a squadron has none for
     the plane, another's of its nation (ours: the program's way was not followed); null when nothing says */
  const MATE=new Map();
  function schemeFor(id,who){if(!who)return null;const S=schemes(id),has=n=>{const s=n!=null&&hex(n);return s&&S.includes(s)?s:null;};
    let s=who.ace!=null?has(191+(who.ace|0)):null;if(!s)s=has(who.squadron);if(s||who.squadron==null&&!who.nation)return s;
    const nat=who.nation||((who.squadrons||[]).find(q=>q.id===who.squadron)||{}).nation;if(!nat)return null;const k=id+nat;if(!MATE.has(k)){const q=(who.squadrons||[]).find(q=>q.nation===nat&&has(q.id));MATE.set(k,q?hex(q.id):null);}return MATE.get(k);}
  function paint(id,file,scheme){const part=R.PARTS[file.replace(/\.bmp$/,'')];if(part===undefined)return file;if(mixed(scheme)&&PAINT()){const q=PAINT().parse(scheme),s=q.parts[part];if(s&&s[0]==='@'&&PAINT().custom(s.slice(1)))return s;const m='03'+hex(id)+hex(part)+s+'.bmp';if(s&&files.has(m))return m;scheme=q.base;}const n='03'+hex(id)+hex(part)+scheme+'.bmp';return files.has(n)?n:file;}
  /* the far shapes colour their faces with palette colours 1 to 9, which the planes' own palettes leave empty: each stands
     for one of the paint's parts (1 the fuselage, 2 the upper wing's top ... 9 the wheels, in the game's own order), so it
     is drawn as the average colour of that part's picture in the paint flown, as the program fills them from the paint */
  const PNAMES=Object.keys(R.PARTS).sort((a,b)=>R.PARTS[a]-R.PARTS[b]),avg=new Map();
  function partColour(id,index,scheme){if(!(index>=1&&index<=9)||id==null)return null;const k=id+':'+index+':'+scheme;if(avg.has(k))return avg.get(k);
    let c=null;const want=PNAMES[index-1],wing=/^[uml]w[tb]$/.test(want),side=want.slice(2);   /* a monoplane's one wing is painted as the middle wing: the next wing's paint of the same side stands in */
    const tries=wing?[want,...['mw','uw','lw'].map(w=>w+side).filter(n=>n!==want)]:[want];let f=null;
    for(const n of tries){const g=paint(id,n+'.bmp',scheme);if(g!==n+'.bmp'&&(g[0]==='@'||files.has(g))){f=g;break;}}
    const t=f?texture(f,false,false):null;
    if(t&&t.image&&t.image.data){const d=t.image.data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]){r+=d[i];g+=d[i+1];b+=d[i+2];n++;}if(n)c=[r/n,g/n,b/n];}
    avg.set(k,c);return c;}
  function build(shapeName,listName,id,scheme,live,state){const sb=files.get(shapeName);if(!sb)return null;const sh=R.shape(sb);   /* the older form (type 100) reads into the same meshes */
    const mats=files.has(listName)?R.materials(files.get(listName)):[];
    /* a part with more than one mesh holds its states, one shown at a time (certain, every shape of rb.vol read): two are the
       part whole and broken; eight a control surface centred, broken, then three steps with its trailing edge up (a rudder's
       to the right) and three the other way; three a strut whole, broken and (not read) one more; a ground object's its
       pictures whole and wrecked; twenty-six the propeller turning. live: the states kept, for pose() below; else the
       first alone is drawn */
    const byPart=new Map();for(const m of sh.meshes){if(!byPart.has(m.part))byPart.set(m.part,[]);byPart.get(m.part).push(m);}
    const propOf=m=>m.faces.some(f=>{const md=mats[f.mat];return md&&md.kind==='bitmap'&&/^prop/.test(md.file);}),pab=m=>m.faces.every(f=>{const md=mats[f.mat];return md&&/\.pab$/.test(md.file||'');});
    const frameSet=new Set(),still=new Set(),states=[];let many=false;for(const [part,list] of byPart)if(part&&list.length>1){
      if(list.length>2&&list.some(propOf))list.forEach(m=>frameSet.add(m));
      else{const on=list[Math.min(state|0,list.length-1)];if(!list.every(pab))many=true;list.forEach(m=>{if(m!==on)still.add(m);});if(live&&id!=null&&!list.every(pab)){still.add(list[0]);states.push([part,list]);}}}
    const emit=(meshes,into)=>{const groups=new Map(),add=mi=>{if(!groups.has(mi))groups.set(mi,{p:[],n:[],uv:[]});return groups.get(mi);};
      for(const m of meshes){for(const f of m.faces){const g=add(f.mat),v=f.v,t=f.t,nv=f.n;
        const fn=[m.nor[nv*3],m.nor[nv*3+1],m.nor[nv*3+2]];
        const corner=k=>{const i=v[k];return [m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]];};
        const quad=v[3]!==v[2]&&v[3]!==v[0];const tris=quad?[[0,1,2],[0,2,3]]:[[0,1,2]];
        for(const tr of tris){let [a,b,c]=tr;const A=corner(a),B=corner(b),C=corner(c);
          const cx=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),cy=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]),cz=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]);
          if(cx*fn[0]+cy*fn[1]+cz*fn[2]<0){const s=b;b=c;c=s;}   /* wind each triangle so its front is the face's normal */
          for(const k of [a,b,c]){const i=v[k],ti=t[k];g.p.push(m.pos[i*3],m.pos[i*3+2],-m.pos[i*3+1]);g.n.push(m.nor[i*3],m.nor[i*3+2],-m.nor[i*3+1]);
            g.uv.push(m.uv.length?m.uv[ti*2]:0,m.uv.length?m.uv[ti*2+1]:0);}}}}
      let faces=0;
      for(const [mi,g] of groups){if(!g.p.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(g.uv,2));
        const md=mats[mi]||{kind:'none'};let mat,look={};
        if(md.kind==='bitmap'&&/\.bmp$/.test(md.file)){const prop=/^prop/.test(md.file),clear=(md.flags&1)||prop,pf=paint(id,md.file,scheme),t=texture(pf,clear,pf===md.file);mat=t?new THREE.MeshLambertMaterial({map:t,alphaTest:(clear||t.userData.cut)?.5:0,side:prop?THREE.DoubleSide:THREE.FrontSide}):new THREE.MeshLambertMaterial({color:0x888070});if(t)look={file:pf,clear,auto:pf===md.file,prop};}
        else if(md.kind==='bitmap'){continue;}   /* .pab: fire, oil and the blurred propeller, drawn as effects later */
        else if(md.kind==='colour'){const c=md.index!=null?(partColour(id,md.index,scheme)||(pal?[pal[md.index*4],pal[md.index*4+1],pal[md.index*4+2]]:[128,128,128])):md.rgb;mat=new THREE.MeshLambertMaterial({color:new THREE.Color(c[0]/255,c[1]/255,c[2]/255)});}
        else continue;
        const mesh=new THREE.Mesh(geo,mat);mesh.userData.material=mi;look.classic=mat;mesh.userData.look=look;into.add(mesh);faces+=g.p.length/9;}
      return faces;};
    const group=new THREE.Group();let faces=emit(sh.meshes.filter(m=>!frameSet.has(m)&&!still.has(m)),group);for(const c of group.children)c.userData.rbStill=true;const animations=[],surfaces=[];
    for(const [part,list] of states){const S={frames:[],at:0,x:part.sphere.x,is:null,ids:[]};const files_=new Set();
      list.forEach((m,i)=>{const fg=new THREE.Group();emit([m],fg);fg.visible=!i;fg.userData.rbStill=true;S.frames.push(fg);group.add(fg);for(const f of m.faces){const md=mats[f.mat];files_.add(md&&md.file||'');}});
      const n=[...files_].map(f=>f.slice(0,2)).find(f=>/^(uw|mw|lw|ru|el|we)$/.test(f))||'',side=S.x<0?'left':'right',far=Math.abs(S.x)>45,W=n==='uw'?'upper':n==='mw'?'middle':'lower';
      /* what of the damage table each belongs to (redbaron/rbparts.js ids); a strut out by the tips goes with either outer panel there */
      if(/w$/.test(n)&&n!=='we')S.ids=Math.abs(S.x)<12?[['wing-'+W+'-left-centre','wing-'+W+'-right-centre','wing-'+W+'-left-inner','wing-'+W+'-right-inner']]:[['wing-'+W+'-'+side+(far?'-outer':'-inner')]];
      else if(n==='el')S.ids=[['tailplane-'+side]];else if(n==='ru')S.ids=[['fin']];else if(n==='we')S.ids=[['wheel-left','wheel-right']];else if(far)S.ids=[['wing-upper-'+side+'-outer','wing-lower-'+side+'-outer']];
      S.ids=[].concat(...S.ids);if(list.length===8)S.is=n==='ru'?'yaw':n==='el'?'pitch':'roll';surfaces.push(S);}
    for(const [part,list] of byPart){if(!list.length||!frameSet.has(list[0]))continue;const frames=[];
      for(const m of list){const fg=new THREE.Group();const n=emit([m],fg);if(!n)continue;fg.visible=!frames.length;frames.push(fg);group.add(fg);}
      if(frames.length){faces+=0;animations.push({frames,show(k){frames.forEach((f,i)=>f.visible=i===k%frames.length);}});}}
    group.userData.animations=animations;
    return {group,animations,surfaces,info:{states:many,radius:sh.radius,faces,meshes:sh.meshes.length,points:sh.points}};}
  /* where a plane's full shape has its propeller's hub along the body and its wheels (the simpler far shapes have no turning
     propeller to measure), found once a type: null where it has not the one propeller */
  const anchors=new Map();
  function anchor(id,sc,r){if(anchors.has(id))return anchors.get(id);const p=hex(id),mine=!r;let a=null;r=r||build('03'+p+'8000.dts','03'+p+'9000.dml',id,sc);
    if(r&&r.animations.length===1){const frames=r.animations[0].frames,pb=new THREE.Box3(),gb=new THREE.Box3();
      for(const f of frames)pb.expandByObject(f);for(const c of r.group.children)if(!frames.includes(c))gb.expandByObject(c);a={hub:(pb.min.z+pb.max.z)/2,low:gb.min.y};}
    if(mine&&r)r.group.traverse(n=>{if(n.geometry)n.geometry.dispose();});
    anchors.set(id,a);return a;}
  /* the plane as it is flown and hit: s the stick {pitch (back), roll (right), yaw (left)} from -1 to 1, D its damage (flight/damage.js). A plane built
     without its states is given them when the first part of it is shot away; until then it is drawn as one */
  function pose(r,s,D,again){const gone=id=>{const q=D&&D.part&&D.part(id);return !!(q&&q.gone);};
    if(!r.surfaces.length){if(!D||r.tried||!D.parts||!D.parts.some(q=>q.gone&&/^(wing|tail|fin|wheel)/.test(q.id)))return;r.tried=true;const n=again();if(!n||!n.surfaces.length)return;
      const old=[];r.group.traverse(c=>{if(c.userData.rbStill)old.push(c);});const at=old[0]?old[0].parent:r.group;for(const c of old){c.parent.remove(c);drop(c);}
      for(const c of n.group.children.slice())if(c.userData.rbStill)at.add(c);else drop(c);r.surfaces=n.surfaces;if(r.lit)shine(r.group,...r.lit);}
    const step=v=>{const a=Math.min(3,Math.round(Math.abs(v)*3));return !a?0:v>0?1+a:4+a;};
    for(const S of r.surfaces){const n=S.frames.length;let k=0;if(S.ids.some(gone))k=1;else if(s&&S.is)k=step(S.is==='roll'?(S.x>0?s.roll:-s.roll):S.is==='yaw'?-s.yaw:s.pitch);if(k>=n)k=0;if(k!==S.at){S.frames[S.at].visible=false;S.frames[k].visible=true;S.at=k;}}}
  function drop(node){node.traverse(q=>{if(q.geometry)q.geometry.dispose();const L=q.userData.look;for(const m of new Set([q.material,L&&L.classic,L&&L.phong,L&&L.lambert]))if(m&&m.dispose)m.dispose();});}   /* its shape and its materials; the pictures are shared and stay */
  return {texture,drop,schemes,schemeFor,forget(name){for(const [k,t] of tex)if(k.startsWith(name)){if(t)t.dispose();tex.delete(k);}avg.clear();},shine,crisp,sharp,set low(v){o.low=!!v;},
    plane(id,opt={}){const d=opt.detail||0,sc=opt.scheme||schemes(id)[0]||'00',p=hex(id);
      const names=['03'+p+'8'+hex(d,1)+'00.dts','03'+p+'9'+hex(d,1)+'00.dml'],r=build(names[0],names[1],id,sc,!!opt.live);
      if(r){r.group.userData.rbPlane={scheme:sc,radius:r.info.radius,shine:(on,o)=>{r.lit=[on,o];shine(r.group,on,o);},pose:(s,D)=>pose(r,s,D,()=>build(names[0],names[1],id,sc,true))};
        /* no mod's shape or paint: our own model may stand in for it on the Rabblings side (rbmodels.js), set by where this
           shape has its propeller's hub and its wheels. Ours is in its standard paint whatever the squadron; a paint the player has picked himself (opt.picked) keeps the game's, so he sees it */
        const own=!opt.picked&&(!o.untouched||o.untouched(id,sc))?anchor(id,sc,d===0?r:null):null;if(own)r.group.userData.rbPlane.own=Object.assign({id},own);}return r;},
    shape(name,list,id,scheme,state){const r=build(name,list,id,scheme,false,state);if(r)r.group.userData.rbPit={crisp:(on,low)=>{o.low=!!low;crisp(r.group,on);}};return r;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBModel=api;
})(typeof window!=='undefined'?window:globalThis);
