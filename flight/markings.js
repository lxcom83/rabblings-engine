/* Rabblings Engine, shared by the flight games: historical national markings put on a plane model as decals, so the baked
   paint stays clean. Our own code. Off unless the player turns it on (Skies: Markings, Plain or Historical).

   Today one marking: the Luftwaffe's tail hakenkreuz of 1939-45, black with a thin white outline, upright, the same way
   round on both sides of the fin, as it was painted. It is drawn here in code (no art file) and set on the fixed fin,
   ahead of the rudder, as a small quad each side. Where it goes is the plane's own data in flight/planes.js:
     marking: {fin: {y, z, size, x}}   y up and z back from the model's middle (metres), size the black cross's width,
                                       x how far the fin's skin stands out from the middle line there
   WW1 planes carry their crosses in their own paint and take no decal.

     RabFlyMarkings.set(THREE, group, info, on)  -> true when a decal is on the group now; on false it is taken off
     RabFlyMarkings.has(group)                   -> is one on
     RabFlyMarkings.texture(THREE)               -> the drawn marking (one, shared)
     RabFlyMarkings.mode(store) / mode(store, 'plain' | 'historical')   the player's choice, kept under 'markings' */
(function(root){
'use strict';
const NAME='marking-fin',MODES=['plain','historical'];
/* the hakenkreuz on a 5 by 5 grid: the upright bars and the four arms turning clockwise */
const CELLS=[[2,0],[2,1],[2,2],[2,3],[2,4],[0,2],[1,2],[3,2],[4,2],[3,0],[4,0],[4,3],[4,4],[1,4],[0,4],[0,1],[0,0]];
const OUT=.17,PAD=OUT+.08;   /* the white outline, and the clear edge, in grid cells */
let TEX=null;
function texture(THREE){if(TEX)return TEX;const N=128,d=new Uint8Array(N*N*4),span=5+2*PAD;
  const black=new Set(CELLS.map(c=>c[0]+','+c[1]));
  for(let py=0;py<N;py++)for(let px=0;px<N;px++){const u=(px+.5)/N*span-PAD,v=(1-(py+.5)/N)*span-PAD,i=(py*N+px)*4;   /* v: 0 at the top */
    let k=0;const cx=Math.floor(u),cy=Math.floor(v);if(u>=0&&v>=0&&cx<5&&cy<5&&black.has(cx+','+cy))k=2;
    else for(const [a,b] of CELLS){const dx=Math.max(a-u,0,u-a-1),dy=Math.max(b-v,0,v-b-1);if(dx*dx+dy*dy<OUT*OUT){k=1;break;}}
    const c=k===2?8:236;d[i]=d[i+1]=d[i+2]=c;d[i+3]=k?255:0;}
  TEX=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);TEX.magFilter=THREE.LinearFilter;TEX.minFilter=THREE.LinearFilter;TEX.generateMipmaps=false;TEX.flipY=false;if(THREE.sRGBEncoding)TEX.encoding=THREE.sRGBEncoding;TEX.needsUpdate=true;
  TEX.userData={span};return TEX;}
function has(g){return !!(g&&g.getObjectByName&&g.getObjectByName(NAME));}
function set(THREE,g,info,on){if(!g)return false;const old=g.getObjectByName(NAME);
  if(!on){if(old){g.remove(old);old.traverse(n=>{if(n.isMesh){n.geometry.dispose();n.material.dispose();}});}return false;}
  const F=info&&info.marking&&info.marking.fin;if(!F)return false;if(old)return true;
  const t=texture(THREE),w=F.size*t.userData.span/5,grp=new THREE.Group();grp.name=NAME;
  for(const s of [1,-1]){const geo=new THREE.PlaneGeometry(w,w);geo.rotateY(s*Math.PI/2);   /* facing out of each side, read the right way round from it */
    const mat=new THREE.MeshStandardMaterial({map:t,transparent:true,alphaTest:.5,roughness:.85,metalness:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const m=new THREE.Mesh(geo,mat);m.position.set(s*(F.x+.004),F.y,F.z);m.name=NAME+(s>0?'-r':'-l');grp.add(m);}
  g.add(grp);return true;}
function mode(store,v){if(v!==undefined){if(MODES.includes(v)&&store)store.set('markings',v);return MODES.includes(v)?v:'plain';}
  const k=store?store.get('markings','plain'):'plain';return MODES.includes(k)?k:'plain';}
const api={set,has,texture,mode,MODES,CELLS,NAME};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyMarkings=api;
})(typeof window!=='undefined'?window:globalThis);
