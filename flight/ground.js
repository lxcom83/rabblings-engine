/* Rabblings Engine, shared by the flight games: the ground under them. Our own code.

     RabFlyGround.build(THREE, {n, nd, cell, height(x, y), square(x, y), texture(key)}) -> {group, heightAt(x, z), size, centre, cell}
       n by nd squares of cell metres; height(x, y) in metres at corner x, y (0..n, 0..nd);
       square(x, y) -> {key, uv: [[u, v] x4]} the picture of square x, y and where its corners (x,y), (x+1,y), (x+1,y+1), (x,y+1) fall on it;
       texture(key) -> a THREE texture or null (then a plain green)
   Rows run north: row y lies at z = -y * cell. Squares sharing a picture become one mesh, so a map of thousands of squares
   is a few dozen draws. heightAt follows the same two triangles a square is drawn with. */
(function(root){
'use strict';
function build(THREE,o){const {n,nd,cell}=o,by=new Map();
  for(let y=0;y<nd;y++)for(let x=0;x<n;x++){const s=o.square(x,y);if(!s)continue;let G=by.get(s.key);if(!G){G={p:[],uv:[]};by.set(s.key,G);}
    const c=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([cx,cy])=>[cx*cell,o.height(cx,cy),-cy*cell]);
    for(const k of [0,1,2,0,2,3]){G.p.push(...c[k]);G.uv.push(...s.uv[k]);}}
  const group=new THREE.Group();
  for(const [key,G] of by){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(G.p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(G.uv,2));geo.computeVertexNormals();
    const t=o.texture(key);const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial(t?{map:t}:{color:0x667744}));mesh.userData.file=key;group.add(mesh);}
  const size=[n*cell,nd*cell],H=o.height;
  function heightAt(x,z){const fx=x/cell,fz=-z/cell;if(fx<0||fz<0||fx>=n||fz>=nd)return 0;const ix=fx|0,iz=fz|0,u=fx-ix,v=fz-iz;
    const a=H(ix,iz),b=H(ix+1,iz),c=H(ix+1,iz+1),d=H(ix,iz+1);return u+v<1?a+(b-a)*u+(d-a)*v:c+(d-c)*(1-u)+(b-c)*(1-v);}
  return {group,heightAt,size,centre:[size[0]/2,-size[1]/2],cell};}
const api={build};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyGround=api;
})(typeof window!=='undefined'?window:globalThis);
