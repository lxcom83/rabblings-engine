/* Rabblings projectile models — real 3D meshes for the things that fly in a fight,
   shared by every game through fx.js. A projectile here is a small, self-lit mesh built
   from primitives: no textures, no asset loading, forward axis = +Z, so fx.js can point it
   along its own velocity and it reads correctly from any angle.

   The scenes these fly in have no lights (Xeen draws in the dark with fog), so every material
   is MeshBasic — self-lit. Form comes from colour separation and additive glows, not shading.

   Kinds are Xeen's damage types (see fx.js):
     0 physical  -> arrow         (medieval, directional)
     1 magic     -> arcane bolt   (directional)
     2 fire      -> null          (round fireball -> fx.js keeps a sprite)
     3 lightning -> energy beam   (directional)
     4 cold      -> frost shard   (directional)
     5 poison    -> null          (round glob -> sprite)
     6 energy    -> plasma bolt   (directional)
     7 magic     -> arcane bolt   (directional)
     8 curse     -> null          (round -> sprite)

   RabProjectiles.build(THREE, kind) -> THREE.Object3D (forward +Z) with
     userData = { spin:<rad/s about +Z, 0 for none>, pivot:<0=centre, else z offset of the
     point that sits on the flight line> }, or null when the kind should stay a sprite.
   Geometry and materials are cached per kind and shared; each call returns a cheap clone. */
(function(){
'use strict';
let THREE=null;
const COL={0:'#e8dcc0',1:'#b070ff',2:'#ff8a20',3:'#cfe6ff',4:'#9fdcff',5:'#86d040',6:'#ffd860',7:'#b070ff',8:'#c03030'};
const DIRECTIONAL={0:'arrow',1:'arcane',3:'beam',4:'frost',6:'plasma',7:'arcane'};

// --- shared helpers (built once THREE is known) ---
const geoCache={};
function g(key,make){ return geoCache[key]||(geoCache[key]=make()); }
function basic(c,opts){ return new THREE.MeshBasicMaterial(Object.assign({color:c},opts||{})); }
function add(grp,geo,mat,fn){ const m=new THREE.Mesh(geo,mat); if(fn)fn(m); grp.add(m); return m; }
function zCylGeo(key,r1,r2,len,seg){ return g(key,()=>{const gg=new THREE.CylinderGeometry(r1,r2,len,seg); gg.rotateX(Math.PI/2); return gg;}); }
function zConeGeo(key,r,len,seg){ return g(key,()=>{const gg=new THREE.ConeGeometry(r,len,seg); gg.rotateX(Math.PI/2); return gg;}); }

let _gtex=null;
function glowTex(){ if(_gtex)return _gtex; const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d');
  const gr=x.createRadialGradient(32,32,0,32,32,32); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(0.3,'rgba(255,255,255,0.5)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=gr; x.fillRect(0,0,64,64); _gtex=new THREE.CanvasTexture(c); return _gtex; }
const glowMat={};
function glow(color,size){ const m=glowMat[color]||(glowMat[color]=new THREE.SpriteMaterial({map:glowTex(),color:color,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));
  const s=new THREE.Sprite(m); s.scale.set(size,size,size); return s; }

// --- builders: each returns a fresh Group (shared cached geometry/materials), forward +Z ---
const MAT={}; // shared materials by colour
function mat(c){ return MAT[c]||(MAT[c]=basic(c)); }

function buildArrow(){ const grp=new THREE.Group();
  add(grp,zCylGeo('arrow_shaft',0.028,0.028,1.0,7),mat(0x6f4b2a));
  add(grp,zConeGeo('arrow_head',0.06,0.2,8),mat(0xcfd3d8),m=>m.position.z=0.6);
  const vane=g('arrow_vane',()=>new THREE.BoxGeometry(0.005,0.1,0.2)), fm=mat(0xe9e5da);
  for(let i=0;i<3;i++){ const p=new THREE.Group(); const f=new THREE.Mesh(vane,fm); f.position.y=0.06; p.add(f); p.rotation.z=i*2*Math.PI/3; p.position.z=-0.4; grp.add(p); }
  grp.userData={spin:0,len:1.3}; return grp; }

function buildArcane(color){ return function(){ const grp=new THREE.Group();
  const geo=g('arc_crystal',()=>{const gg=new THREE.OctahedronGeometry(0.12); gg.scale(1,1,2.0); return gg;});
  add(grp,geo,mat(color));
  add(grp,g('arc_core',()=>new THREE.OctahedronGeometry(0.06)),mat(0xffffff),m=>m.scale.z=1.8);
  grp.add(glow(color,0.7));
  grp.userData={spin:3.0,len:0.75}; return grp; }; }

function buildBeam(color){ return function(){ const grp=new THREE.Group();
  add(grp,zCylGeo('beam_core',0.022,0.022,1.3,8),mat(0xffffff));
  add(grp,zCylGeo('beam_halo',0.07,0.07,1.3,10),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.33,blending:THREE.AdditiveBlending,depthWrite:false}));
  const a=glow(color,0.5); a.position.z=0.62; grp.add(a);
  const b=glow(color,0.5); b.position.z=-0.62; grp.add(b);
  grp.userData={spin:0,len:1.3}; return grp; }; }

function buildFrost(){ const grp=new THREE.Group();
  add(grp,g('frost_shard',()=>{const gg=new THREE.OctahedronGeometry(0.13,0); gg.scale(0.8,0.8,1.9); return gg;}),mat(0xbfecff));
  add(grp,g('frost_core',()=>new THREE.OctahedronGeometry(0.06)),mat(0xffffff),m=>m.scale.z=1.6);
  grp.add(glow(0x9fdcff,0.65));
  grp.userData={spin:2.0,len:0.8}; return grp; }

function buildPlasma(color){ return function(){ const grp=new THREE.Group();
  add(grp,g('plasma_core',()=>{const gg=new THREE.SphereGeometry(0.11,14,10); gg.scale(1,1,1.6); return gg;}),mat(0xffffff));
  add(grp,zConeGeo('plasma_tail',0.09,0.4,10),new THREE.MeshBasicMaterial({color:color,transparent:true,opacity:0.5,blending:THREE.AdditiveBlending,depthWrite:false}),m=>{m.position.z=-0.28;m.rotation.x=Math.PI;});
  grp.add(glow(color,0.8));
  grp.userData={spin:0,len:0.7}; return grp; }; }

const BUILD={
  arrow: buildArrow,
  arcane: buildArcane(0xb070ff),
  beam: buildBeam(0xcfe6ff),
  frost: buildFrost,
  plasma: buildPlasma(0xffd860)
};

function build(three,kind){ THREE=three; const name=DIRECTIONAL[kind]; if(!name)return null;
  const b=BUILD[name]; if(!b)return null; return b(); }

window.RabProjectiles={ build, DIRECTIONAL, COL };
})();
