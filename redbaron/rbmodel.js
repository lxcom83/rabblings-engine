/* Rabblings Engine: Red Baron 3D, a shape made into something Three.js draws. Our own code.

     RabRBModel.create(THREE, files, {pal}) -> {plane(id, {detail, scheme}) -> {group, info}, schemes(id), texture(name)}
       files is RabRB.layers([...]); pal the palette's 1024 RGBA bytes.
   The game's axes are x across, y forward, z up; ours are x across, y up, z back, so (x, y, z) becomes (x, z, -y).
   A plane's paint parts (fus.bmp, mwt.bmp ...) are its own pictures 03 PP NN SS.bmp: PP the plane, NN the part from the
   game's own table (RabRB.PARTS), SS the paint scheme. Materials flagged 1 see through palette colour 0, as the game does.
   Only the faces whose front is towards the eye are drawn: a wing's top and bottom are two faces in one plane. */
(function(root){
'use strict';
function create(THREE,files,o){const R=root.RabRB||require('./rbfiles.js'),pal=o.pal,tex=new Map();
  const hex=(n,w=2)=>n.toString(16).padStart(w,'0');
  function texture(name,clear,auto){const key=name+(clear?'#':'')+(auto?'*':'');if(tex.has(key))return tex.get(key);let t=null;
    const b=files.get(name);if(b){let bm=null;try{bm=R.bitmap(b);}catch(e){bm=null;}
      if(bm){if(auto&&!clear&&bm.px.indexOf(0)>=0)clear=true;   /* colour 0 is see-through in the pictures that are not a plane's paint (struts, windscreen frames, the cockpit's front); in the paint it is dark paint */
        const P=bm.pal||pal,img=new Uint8Array(bm.w*bm.h*4);for(let i=0;i<bm.w*bm.h;i++){const c=bm.px[i];img[i*4]=P[c*4];img[i*4+1]=P[c*4+1];img[i*4+2]=P[c*4+2];img[i*4+3]=clear&&c===0?0:255;}
        t=new THREE.DataTexture(img,bm.w,bm.h,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.minFilter=clear?THREE.NearestFilter:THREE.LinearMipmapLinearFilter;t.generateMipmaps=!clear;t.flipY=false;t.needsUpdate=true;
        if('encoding' in t&&THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;t.userData={w:bm.w,h:bm.h,cut:!!clear};}}
    tex.set(key,t);return t;}
  function schemes(id){const p=hex(id),out=new Set();for(const n of files.names())if(n.length===12&&n.startsWith('03'+p+'00')&&n.endsWith('.bmp'))out.add(n.slice(6,8));return [...out].sort();}
  function paint(id,file,scheme){const part=R.PARTS[file.replace(/\.bmp$/,'')];if(part===undefined)return file;const n='03'+hex(id)+hex(part)+scheme+'.bmp';return files.has(n)?n:file;}
  function build(shapeName,listName,id,scheme){const sb=files.get(shapeName);if(!sb)return null;const sh=R.shape(sb);if(sh.old)return null;
    const mats=files.has(listName)?R.materials(files.get(listName)):[];
    /* a part whose meshes are all the same shape holds animation frames (the propeller turning): one is shown at a time */
    const byPart=new Map();for(const m of sh.meshes){if(!byPart.has(m.part))byPart.set(m.part,[]);byPart.get(m.part).push(m);}
    const frameSet=new Set();for(const [part,list] of byPart)if(part&&list.length>2&&list.every(m=>m.faces.length===list[0].faces.length&&m.pos.length===list[0].pos.length))list.forEach(m=>frameSet.add(m));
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
        const md=mats[mi]||{kind:'none'};let mat;
        if(md.kind==='bitmap'&&/\.bmp$/.test(md.file)){const prop=/^prop/.test(md.file),clear=(md.flags&1)||prop,pf=paint(id,md.file,scheme),t=texture(pf,clear,pf===md.file);mat=t?new THREE.MeshLambertMaterial({map:t,alphaTest:(clear||t.userData.cut)?.5:0,side:prop?THREE.DoubleSide:THREE.FrontSide}):new THREE.MeshLambertMaterial({color:0x888070});}
        else if(md.kind==='bitmap'){continue;}   /* .pab: fire, oil and the blurred propeller, drawn as effects later */
        else if(md.kind==='colour'){const c=pal?[pal[md.index*4],pal[md.index*4+1],pal[md.index*4+2]]:md.rgb;mat=new THREE.MeshLambertMaterial({color:new THREE.Color(c[0]/255,c[1]/255,c[2]/255)});}
        else continue;
        const mesh=new THREE.Mesh(geo,mat);mesh.userData.material=mi;into.add(mesh);faces+=g.p.length/9;}
      return faces;};
    const group=new THREE.Group();let faces=emit(sh.meshes.filter(m=>!frameSet.has(m)),group);const animations=[];
    for(const [part,list] of byPart){if(!list.length||!frameSet.has(list[0]))continue;const frames=[];
      for(const m of list){const fg=new THREE.Group();const n=emit([m],fg);if(!n)continue;fg.visible=!frames.length;frames.push(fg);group.add(fg);}
      if(frames.length){faces+=0;animations.push({frames,show(k){frames.forEach((f,i)=>f.visible=i===k%frames.length);}});}}
    group.userData.animations=animations;
    return {group,animations,info:{radius:sh.radius,faces,meshes:sh.meshes.length,points:sh.points}};}
  return {texture,schemes,
    plane(id,opt={}){const d=opt.detail||0,sc=opt.scheme||schemes(id)[0]||'00',p=hex(id);
      return build('03'+p+'8'+hex(d,1)+'00.dts','03'+p+'9'+hex(d,1)+'00.dml',id,sc);},
    shape(name,list,id,scheme){return build(name,list,id,scheme);}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBModel=api;
})(typeof window!=='undefined'?window:globalThis);
