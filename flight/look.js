/* Rabblings Engine, shared by the flight games: the parts of the Rabblings look that are no one game's. Our own code and
   our own made-up textures. Each game's own look (redbaron/rblook.js, aces/aoelook.js) puts these together with its options.

     RabFlyLook.detail(THREE)            a noise texture that repeats without a seam: three noises in red, green and blue,
                                         for grain on the ground and drifting cloud shadows (made once)
     RabFlyLook.beyond(THREE, land, {unlit, name})   plain land carrying on beyond the map's edge in the ground's mean colour:
                                         a frame around the map, not under it, so the ground does not stop short of the horizon
     RabFlyLook.lights(scene)            -> {sun, hemi}: the page's own directional and hemisphere lights
     RabFlyLook.atmosphere(o)            the sky, its sunlight and its haze, kept for one ground at a time:
       o: {hour, clouds, haze, seed, wind, sun (how strong the sun is made), ground (the hemisphere's ground colour),
           ambient (how strong the hemisphere is made), unlit (the beyond is drawn unlit)}
       -> {ensure(S, THREE, land)   S is the caller's record for that ground: S.sky (render/sky.js) and S.far are made once
           show(S, on)              the sky and the beyond shown or hidden
           light(S, THREE, scene, dt) -> the sky's light: the page's sun and hemisphere set from where the sky's sun stands,
                                    and haze in the sky's own colour that thickens to the horizon (THREE.FogExp2)
           restore(scene)           the page's own lights and fog back
           fog}                     the haze, once made
     RabFlyLook.quality(game)            -> {get(), set('high' | 'medium' | 'low'), pixels(renderer)}   kept in the game's settings: Low
                                         draws one pixel to the screen's pixel (Medium up to 1.5, High up to two, 1.5 on phones).
                                         Phones start on Low. A game that offers only two treats Medium as High
     RabFlyLook.buttons(how, o)          a Look button among the flight buttons (#flybar) and the L key; o.quality adds a
                                         Quality button; o.can() says when L may change the look; o.title, o.qtitle */
(function(root){
'use strict';
let DET=null;
function detail(THREE){if(DET)return DET;const N=256,px=new Uint8Array(N*N*4);let seed=20261225;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let ch=0;ch<3;ch++){const f=new Float32Array(N*N);let amp=1,tot=0;
    for(const cells of [8,16,32,64,128]){const g=new Float32Array(cells*cells);for(let i=0;i<g.length;i++)g[i]=rnd();const s=cells/N;
      for(let y=0;y<N;y++){const fy=y*s,y0=fy|0,ty=fy-y0,wy=ty*ty*(3-2*ty),ya=(y0%cells)*cells,yb=((y0+1)%cells)*cells;
        for(let x=0;x<N;x++){const fx=x*s,x0=fx|0,tx=fx-x0,wx=tx*tx*(3-2*tx),xa=x0%cells,xb=(x0+1)%cells;
          f[y*N+x]+=amp*((g[ya+xa]*(1-wx)+g[ya+xb]*wx)*(1-wy)+(g[yb+xa]*(1-wx)+g[yb+xb]*wx)*wy);}}
      tot+=amp;amp*=.6;}
    let m=0,v=0;for(let i=0;i<f.length;i++)m+=f[i];m/=f.length;for(let i=0;i<f.length;i++)v+=(f[i]-m)**2;v=Math.sqrt(v/f.length);
    for(let i=0;i<f.length;i++)px[i*4+ch]=Math.max(0,Math.min(255,Math.round(127.5+(f[i]-m)/v*46)));}
  for(let i=0;i<N*N;i++)px[i*4+3]=255;
  DET=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);DET.wrapS=DET.wrapT=THREE.RepeatWrapping;DET.magFilter=THREE.LinearFilter;DET.minFilter=THREE.LinearMipmapLinearFilter;DET.generateMipmaps=true;DET.anisotropy=4;DET.needsUpdate=true;return DET;}

function beyond(THREE,land,o={}){const [w,d]=land.size,R=260000,P=[],quad=(x0,z0,x1,z1)=>{P.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0);};
  quad(-R,-d-R,w+R,-d);quad(-R,0,w+R,R);quad(-R,-d,0,0);quad(w,-d,w+R,0);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(P.length/3).fill([0,1,0]).flat(),3));
  const mean=o.colour||land.atlas.mean,c=new THREE.Color(mean[0],mean[1],mean[2]);if(c.convertSRGBToLinear)c.convertSRGBToLinear();
  const m=new THREE.Mesh(g,new (o.unlit?THREE.MeshBasicMaterial:THREE.MeshLambertMaterial)({color:c}));m.position.y=-1;m.name=o.name||'beyond';return m;}

function lights(scene){let sun=null,hemi=null;for(const c of scene.children){if(c.isDirectionalLight&&!sun)sun=c;if(c.isHemisphereLight&&!hemi)hemi=c;}return {sun,hemi};}

function atmosphere(o){let myFog=null,pageFog=null,saved=null;
  const A={get fog(){return myFog;},
    restore(scene){if(saved){const {sun,hemi}=lights(scene);if(sun){sun.color.copy(saved.sc);sun.intensity=saved.si;sun.position.copy(saved.sp);}if(hemi){hemi.color.copy(saved.hc);hemi.groundColor.copy(saved.hg);hemi.intensity=saved.hi;}saved=null;}
      if(myFog&&scene.fog===myFog)scene.fog=pageFog;},
    keepFog(scene){if(scene.fog&&scene.fog!==myFog)pageFog=scene.fog;},
    ensure(S,THREE,land){if(!S.sky&&root.RabSky){S.sky=root.RabSky.create({scene:land.group,THREE},{hour:o.hour,clouds:o.clouds,seed:o.seed,wind:o.wind});S.far=beyond(THREE,land,{unlit:o.unlit,name:o.name});land.group.add(S.far);}},
    show(S,on){if(S.sky){S.sky.mesh.visible=on;S.far.visible=on;}},
    light(S,THREE,scene,dt){if(!S.sky)return null;S.sky.update(dt);const L=S.sky.light(),{sun,hemi}=lights(scene);
      if(!saved&&(sun||hemi))saved={sc:sun&&sun.color.clone(),si:sun&&sun.intensity,sp:sun&&sun.position.clone(),hc:hemi&&hemi.color.clone(),hg:hemi&&hemi.groundColor.clone(),hi:hemi&&hemi.intensity};
      if(sun){sun.color.set(L.sun.colour);sun.intensity=L.sun.power*o.sun;sun.position.set(L.sun.dir[0],L.sun.dir[1],L.sun.dir[2]).multiplyScalar(1000);}
      if(hemi){hemi.color.set(L.ambientColour);hemi.groundColor.set(o.ground);hemi.intensity=L.ambient*o.ambient;}
      if(!myFog)myFog=new THREE.FogExp2(0xffffff,o.haze);myFog.color.set(L.fog);if(scene.fog!==myFog&&scene.fog)scene.fog=myFog;return L;}};
  return A;}

function quality(game){const KEEP=root.RabOptions&&root.RabOptions.store?root.RabOptions.store(game):null,coarse=!!(root.matchMedia&&root.matchMedia('(pointer:coarse)').matches);
  const OK=['low','medium','high'];
  let Q=(()=>{try{const q=new URLSearchParams(root.location.search).get('quality');if(OK.includes(q))return q;}catch(e){}const k=KEEP?KEEP.get('quality',coarse?'low':'high'):'high';return OK.includes(k)?k:'high';})();
  return {get:()=>Q,set(q){Q=OK.includes(q)?q:'high';if(KEEP)KEEP.set('quality',Q);},
    pixels(renderer){const dpr=root.devicePixelRatio||1,want=Q==='low'?1:Q==='medium'?Math.min(1.5,dpr):Math.min(coarse?1.5:2,dpr);if(Math.abs(renderer.getPixelRatio()-want)>.01){const s=renderer.getSize(new root.THREE.Vector2());renderer.setPixelRatio(want);renderer.setSize(s.x,s.y,false);}}};}

function buttons(how,o={}){const label=()=>{const b=root.document&&document.getElementById('lookb');if(b&&how)b.textContent=how.mode()==='c'?'Classic':how.mode()==='r'?'Rabblings':'Mixed';};
  const qlabel=()=>{const b=root.document&&document.getElementById('qualb');if(b&&o.quality)b.textContent=o.quality.get()==='low'?'Low':'High';};
  const toggle=()=>{if(how){how.all(how.mode()==='c'?'r':'c');label();}};
  if(root.document&&how){const add=()=>{const bar=document.getElementById('flybar');if(!bar||document.getElementById('lookb'))return;const b=document.createElement('button');b.id='lookb';
      b.title=o.title||'The look: Classic or Rabblings. Press to change (L).';b.onclick=toggle;bar.append(b);label();
      if(o.quality){const q=document.createElement('button');q.id='qualb';q.title=o.qtitle||'Quality';q.onclick=()=>{o.quality.set(o.quality.get()==='low'?'high':'low');qlabel();if(o.onQuality)o.onQuality();};bar.append(q);qlabel();}};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
    root.addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat&&(!o.can||o.can())&&!/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||''))toggle();});}
  return {label,qlabel,toggle};}

const api={detail,beyond,lights,atmosphere,quality,buttons};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyLook=api;
})(typeof window!=='undefined'?window:globalThis);
