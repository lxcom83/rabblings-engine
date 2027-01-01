/* Rabblings Engine: Aces Over Europe, a shape made into something Three.js draws. Our own code.

     RabAcesModel.build(THREE, shape, {pal, shades, level, baked}) -> THREE.Group, in metres
       shape from RabAces.table(...).shape(...); pal the palette's 1024 RGBA bytes; shades from RabAces.shades (optional);
       level which detail level (the finest when left out); baked true to colour each face as the game did, from its own
       ramp of the palette under a fixed sun, instead of leaving the light to the scene.
       group.userData: {parts: {id: [meshes]}, props: [{group, axis}] the propellers, each turning about its own hub, radius}
     RabAcesModel.shine(THREE, group, on, {phong})   the Rabblings look of a shape (or back to Classic's with on false): the same
       palette colours lit per pixel by the scene's sun along the shape's own smooth-shading normals, with a soft sheen;
       phong false (Quality Low) the same colours lit per corner. Each mesh keeps its Classic material in userData.look.
     RabAcesModel.colour(pal, shades, face, lit) -> [r, g, b] 0..1   a face's colour: its palette colour, stepped down its
       ramp by how little light it has (lit 0..1) when the face is one the game shades

   The game's axes are x across, y forward, z up; ours are x across, y up, z back, so (x, y, z) becomes (x, z, -y).
   The shapes have no pictures on them: every face is one colour of the palette. Faces with a normal are seen from the
   front only; faces without one from both sides (made twice, back to back); two-point faces are lines; faces the game does not fill (lattice masts,
   cranes, the Eiffel tower's legs) are drawn as their outlines. A face of more than three corners is fanned from its first.
   Part 0 is the turning propeller: blades, or the streaks that stand for them (our reading, from where they are on every
   aircraft); those about one hub are put in one group to turn. */
(function(root){
'use strict';
const lin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};
const SUN=[.35,-.25,.9];   /* game axes: from the right, a little behind, mostly above */
function colour(pal,shades,F,lit){let c=F.colour;if(F.shaded&&shades&&lit!==undefined){const s=shades[c]||0;c=Math.max(0,c-Math.round(s*(1-Math.max(0,Math.min(1,lit)))));}
  return [lin(pal[c*4]),lin(pal[c*4+1]),lin(pal[c*4+2])];}
function build(THREE,shape,o){o=o||{};const pal=o.pal,shades=o.shades||null,L=shape.levels[o.level===undefined?shape.levels.length-1:Math.max(0,Math.min(shape.levels.length-1,o.level))],u=shape.unit;
  const group=new THREE.Group();group.userData={parts:{},props:[],shape:shape.name};if(!L)return group;
  const Mat=o.baked?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial;
  const front=new Mat({vertexColors:true,side:THREE.FrontSide}),lineMat=new THREE.LineBasicMaterial({vertexColors:true});
  const blades=[];
  L.nodes.forEach((N,ni)=>{const P=N.pts,A={p:[],n:[],c:[]},Ln={p:[],c:[]};
    const at=i=>[P[i*3]*u,P[i*3+2]*u,-P[i*3+1]*u],nrm=i=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],l=Math.hypot(x,y,z)||1;return [x/l,z/l,-y/l];};
    let order=0;   /* markings lie in the plane of the skin they are painted on and the game drew a node's faces in turn, later over earlier: each face is lifted a hair more than the one before */
    for(const F of N.faces){const v=F.v;if(v.length<2)continue;
      if(v.length===2||!F.solid){const col=colour(pal,shades,F);const m=v.length===2?1:v.length;for(let k=0;k<m;k++){Ln.p.push(...at(v[k]),...at(v[(k+1)%v.length]));Ln.c.push(...col,...col);}continue;}
      let fn=F.normal?[F.normal[0],F.normal[2],-F.normal[1]]:null;const a0=at(v[0]);
      if(!fn){const b=at(v[1]),c=at(v[2]);fn=[(b[1]-a0[1])*(c[2]-a0[2])-(b[2]-a0[2])*(c[1]-a0[1]),(b[2]-a0[2])*(c[0]-a0[0])-(b[0]-a0[0])*(c[2]-a0[2]),(b[0]-a0[0])*(c[1]-a0[1])-(b[1]-a0[1])*(c[0]-a0[0])];const l=Math.hypot(...fn)||1;fn=fn.map(x=>x/l);}
      const lit=F.normal?.5+.5*(F.normal[0]*SUN[0]+F.normal[1]*SUN[1]+F.normal[2]*SUN[2])/Math.hypot(...SUN):.8;
      const col=colour(pal,shades,F,o.baked?lit:undefined),up=((order++)+(F.cull?0:N.faces.length))*.0006;   /* the markings (no front of their own) over every skin face of the node */
      /* a face with no front of its own (a fin, a marking on a wing) is seen from both sides: it is made twice, back to back */
      for(const side of F.cull&&F.normal?[1]:[1,-1]){const sn=[fn[0]*side,fn[1]*side,fn[2]*side],at2=i=>{const q=at(i);return [q[0]+sn[0]*up,q[1]+sn[1]*up,q[2]+sn[2]*up];};
        for(let k=1;k+1<v.length;k++){let i1=k,i2=k+1;const b=at(v[i1]),c=at(v[i2]);
          const cx=(b[1]-a0[1])*(c[2]-a0[2])-(b[2]-a0[2])*(c[1]-a0[1]),cy=(b[2]-a0[2])*(c[0]-a0[0])-(b[0]-a0[0])*(c[2]-a0[2]),cz=(b[0]-a0[0])*(c[1]-a0[1])-(b[1]-a0[1])*(c[0]-a0[0]);
          if(cx*sn[0]+cy*sn[1]+cz*sn[2]<0){const t=i1;i1=i2;i2=t;}   /* wind each triangle so its front is the face's normal */
          for(const i of [0,i1,i2]){A.p.push(...at2(v[i]));const vn=F.vn?nrm(F.vn[i]):fn;A.n.push(vn[0]*side,vn[1]*side,vn[2]*side);A.c.push(...col);}}}}
    const made=[];
    for(const [G,mat] of [[A,front]]){if(!G.p.length)continue;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(G.n,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(G.c,3));made.push(new THREE.Mesh(geo,mat));}
    if(Ln.p.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(Ln.p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(Ln.c,3));made.push(new THREE.LineSegments(geo,lineMat));}
    for(const m of made){m.userData={node:ni,part:N.part,state:N.state};(group.userData.parts[N.part]=group.userData.parts[N.part]||[]).push(m);
      if(N.part===0&&shape.levels.length>1&&(shape.flags&64))blades.push(m);else group.add(m);}});
  /* the propeller blades: those about the same hub turn together, about the line through the hub pointing forward */
  const hubs=[],cs=blades.map(m=>{m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox;return [(bb.min.x+bb.max.x)/2,(bb.min.y+bb.max.y)/2,(bb.min.z+bb.max.z)/2];}),own=blades.map((m,i)=>i);
  const top=i=>{while(own[i]!==i)i=own[i];return i;};
  for(let i=0;i<blades.length;i++)for(let j=0;j<i;j++)if(Math.hypot(cs[i][0]-cs[j][0],cs[i][1]-cs[j][1])<3.3)own[top(i)]=top(j);   /* blades, or streaks, within 3.3 m across are one propeller */
  blades.forEach((m,i)=>{const t=top(i);let H=hubs.find(h=>h.t===t);if(!H){H={t,list:[]};hubs.push(H);}H.list.push([m,cs[i]]);});
  for(const H of hubs)H.c=[0,1,2].map(i=>H.list.reduce((s,e)=>s+e[1][i],0)/H.list.length);
  for(const H of hubs){const g=new THREE.Group();g.position.set(H.c[0],H.c[1],H.c[2]);for(const [m] of H.list){m.position.set(-H.c[0],-H.c[1],-H.c[2]);g.add(m);}group.add(g);group.userData.props.push({group:g,axis:new THREE.Vector3(0,0,1)});}
  const bb=new THREE.Box3().setFromObject(group);group.userData.radius=bb.isEmpty()?1:bb.getSize(new THREE.Vector3()).length()/2;
  return group;}
/* the Rabblings materials are made once a Classic material and shared by every mesh that has it. The sheen is the plain
   Blinn-Phong highlight without three.js's Fresnel term, which looking towards the sun would turn every palette colour grey */
function sheen(THREE,c){const m=new THREE.MeshPhongMaterial({vertexColors:true,side:c.side,specular:new THREE.Color(.035,.035,.033),shininess:30});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <lights_phong_pars_fragment>',THREE.ShaderChunk.lights_phong_pars_fragment.replace('BRDF_Specular_BlinnPhong( directLight, geometry, material.specularColor, material.specularShininess )',
    'material.specularColor*(G_BlinnPhong_Implicit()*D_BlinnPhong(material.specularShininess,saturate(dot(geometry.normal,normalize(directLight.direction+geometry.viewDir)))))'));};
  m.customProgramCacheKey=()=>'aces-sheen';return m;}
/* the Rabblings materials are made once a Classic material and shared by every mesh that has it */
function shine(THREE,group,on,o={}){const phong=o.phong!==false;group.traverse(m=>{if(!m.isMesh||m.material.isLineBasicMaterial)return;let L=m.userData.look;if(!L){if(!on)return;L=m.userData.look={classic:m.material};}
    if(!on||!phong){if(m.material!==L.classic)m.material=L.classic;return;}   /* Classic's own material is already lit per corner */
    const c=L.classic,U=c.userData;if(!U.phong)U.phong=sheen(THREE,c);
    L.phong=U.phong;if(m.material!==U.phong)m.material=U.phong;});}
const api={build,colour,shine};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAcesModel=api;
})(typeof window!=='undefined'?window:globalThis);
