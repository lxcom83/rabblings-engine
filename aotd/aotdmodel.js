/* Rabblings Engine: Aces of the Deep, a shape made into something Three.js draws. Our own code.

     RabAotdModel.build(THREE, shape, {pal, ramps, level, detail, baked}) -> THREE.Group, in metres
       shape from RabAotd.shape(...); pal the palette's 1024 RGBA bytes (CLEAR.PAL, NIGHT.PAL ... of AOD.DYN); ramps from
       RabAotd.ramps (SIM/SHADES); level which level of detail (the finest when left out); detail false for the game's
       low-detail colours (no rigging, rails or windows), true or left out for the full ones; baked true to colour each
       face as the game did, from its own ramp of the palette under a fixed sun, instead of leaving the light to the scene.
       group.userData: {radius, lines: the rails and rigging, dots}
     RabAotdModel.colour(pal, ramps, side, lit) -> [r, g, b] 0..1   one side of a face: a plain palette colour, or its
       ramp's colour for that much light (lit 0..1)
     RabAotdModel.ramp(pal, ramps, n) -> [[r, g, b] 0..255]   a ramp's colours, the darkest first

   The game's axes are x across, y forward, z up; ours are x across, y up, z back, so (x, y, z) becomes (x, z, -y).
   The shapes have no pictures on them: every face is one colour. A face has four colours of its own: its front and its
   back, each for the low and the full detail the player may choose; a side the game does not draw is left out, and a
   face seen from both sides is made twice, back to back. Lines are rails, rigging and aerials; a face of one point is a
   dot (a porthole, a lamp). The game drew a shape's pieces from the farthest to the nearest (RabAotd.drawOrder); with a
   depth buffer that is not needed, but markings lie in the plane of the plates they are painted on, so each piece is
   lifted a hair by how far up its pile it lies (mesh.order) and each face a hair more than the one before it.
   A ramp's colours are used from its darkest to its lightest whatever way the palette holds them (the greys rise, the
   blues and the hull's red fall). */
(function(root){
'use strict';
const UNIT=0.01;
const lin=v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};
const SUN=[.35,-.25,.9];   /* game axes: from the right, a little behind, mostly above */
function ramp(pal,ramps,n){const r=ramps[n&15]||{start:0,count:1},out=[];for(let k=0;k<Math.max(1,r.count);k++){const i=Math.min(255,r.start+k)*4;out.push([pal[i],pal[i+1],pal[i+2]]);}
  return out.sort((a,b)=>(a[0]*3+a[1]*6+a[2])-(b[0]*3+b[1]*6+b[2]));}
function colour(pal,ramps,S,lit){let c;
  if(S.shaded&&ramps){const R=ramp(pal,ramps,S.colour);c=R[Math.round(Math.max(0,Math.min(1,lit===undefined?.75:lit))*(R.length-1))];}
  else{const i=(S.colour&255)*4;c=[pal[i],pal[i+1],pal[i+2]];}
  return [lin(c[0]),lin(c[1]),lin(c[2])];}
function build(THREE,shape,o){o=o||{};const pal=o.pal,ramps=o.ramps||null,L=shape.levels[o.level===undefined?shape.levels.length-1:Math.max(0,Math.min(shape.levels.length-1,o.level))];
  const st=o.detail===false?0:1,group=new THREE.Group();group.userData={lines:[],dots:[],radius:shape.radius*UNIT};if(!L||!pal)return group;
  const Mat=o.baked?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial;
  const front=new Mat({vertexColors:true,side:THREE.FrontSide}),lineMat=new THREE.LineBasicMaterial({vertexColors:true}),dotMat=new THREE.PointsMaterial({vertexColors:true,size:2,sizeAttenuation:false});
  L.meshes.forEach((M,mi)=>{const P=M.pts,A={p:[],n:[],c:[]},Ln={p:[],c:[]},Dt={p:[],c:[]};
    const at=i=>[P[i*3]*UNIT,P[i*3+2]*UNIT,-P[i*3+1]*UNIT],nrm=i=>{const x=P[i*3],y=P[i*3+1],z=P[i*3+2],l=Math.hypot(x,y,z)||1;return [x/l,z/l,-y/l];};
    let order=0;
    for(const F of M.faces){if(F.kind==='hidden'||!F.sides||!F.v.length)continue;const v=F.v,sides=[F.sides[st],F.sides[2+st]];
      if(F.kind==='dot'||F.kind==='line'){const S=sides[0].hidden?sides[1]:sides[0];if(S.hidden)continue;const col=colour(pal,ramps,S,.75);
        if(F.kind==='dot'){Dt.p.push(...at(v[0]));Dt.c.push(...col);}else for(let k=0;k+1<v.length;k++){Ln.p.push(...at(v[k]),...at(v[k+1]));Ln.c.push(...col,...col);}
        continue;}
      const a0=at(v[0]);let fn=F.normal?[F.normal[0],F.normal[2],-F.normal[1]]:null;
      if(fn){const l=Math.hypot(...fn)||1;fn=fn.map(x=>x/l);}
      else{const b=at(v[1]),c=at(v[2]);fn=[(b[1]-a0[1])*(c[2]-a0[2])-(b[2]-a0[2])*(c[1]-a0[1]),(b[2]-a0[2])*(c[0]-a0[0])-(b[0]-a0[0])*(c[2]-a0[2]),(b[0]-a0[0])*(c[1]-a0[1])-(b[1]-a0[1])*(c[0]-a0[0])];const l=Math.hypot(...fn)||1;fn=fn.map(x=>x/l);}
      const up=(M.order*40+(order++))*.0005;
      [1,-1].forEach((dir,si)=>{const S=sides[si];if(S.hidden)return;const sn=[fn[0]*dir,fn[1]*dir,fn[2]*dir];
        /* the light on this side, in the game's axes: our (x, y, z) normal is the game's (x, -z, y) */
        const lit=.5+.5*(sn[0]*SUN[0]-sn[2]*SUN[1]+sn[1]*SUN[2])/Math.hypot(...SUN),col=colour(pal,ramps,S,o.baked?(o.bright?lit:.1+.35*lit):.75);   /* the ramp's lower half, as the original's shapes are shaded on its screens (seen in DOSBox: the deck from the bridge in its 81 to 121 greys) */
        const at2=i=>{const q=at(i);return [q[0]+sn[0]*up,q[1]+sn[1]*up,q[2]+sn[2]*up];};
        for(let k=1;k+1<v.length;k++){let i1=k,i2=k+1;const b=at(v[i1]),c=at(v[i2]);
          const cx=(b[1]-a0[1])*(c[2]-a0[2])-(b[2]-a0[2])*(c[1]-a0[1]),cy=(b[2]-a0[2])*(c[0]-a0[0])-(b[0]-a0[0])*(c[2]-a0[2]),cz=(b[0]-a0[0])*(c[1]-a0[1])-(b[1]-a0[1])*(c[0]-a0[0]);
          if(cx*sn[0]+cy*sn[1]+cz*sn[2]<0){const t=i1;i1=i2;i2=t;}   /* wind each triangle so its front is this side's normal */
          for(const i of [0,i1,i2]){A.p.push(...at2(v[i]));const vn=F.vn&&F.vn[i]!==undefined?nrm(F.vn[i]):fn;A.n.push(vn[0]*dir,vn[1]*dir,vn[2]*dir);A.c.push(...col);}}});}
    const geo=(G,withNormals)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));if(withNormals)g.setAttribute('normal',new THREE.Float32BufferAttribute(G.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(G.c,3));return g;};
    if(A.p.length){const m=new THREE.Mesh(geo(A,true),front);m.userData={mesh:mi,order:M.order};group.add(m);}
    if(Ln.p.length){const m=new THREE.LineSegments(geo(Ln),lineMat);m.userData={mesh:mi};group.add(m);group.userData.lines.push(m);}
    if(Dt.p.length){const m=new THREE.Points(geo(Dt),dotMat);m.userData={mesh:mi};group.add(m);group.userData.dots.push(m);}});
  return group;}
const api={build,colour,ramp,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdModel=api;
})(typeof window!=='undefined'?window:globalThis);
