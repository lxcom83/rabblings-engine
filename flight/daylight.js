/* Rabblings Engine, shared by the flight games: the hour, the weather and the season a flight is flown in, made to show.
   Our own code. A game says what the conditions are (Red Baron: redbaron/rbsim.js conditions, from its own files and
   program); this lights the scene by the hour (dawn, day, dusk, a dark night with the moon and stars on the drawn sky),
   dims it and thickens the haze by the weather, and lays the weather's cloud layers over the map.

     RabFlyDay.skyHour(c)         c's hour as render/sky.js takes it: sunrise at 6, sunset at 18, whatever the season's own
     RabFlyDay.light(c)           -> render/sky.js light() at that hour, with the weather's cover: {night 0..1, sun, ambient,
                                  fog, height (how high the sun is, -1..1)}; plus dim (the weather's) and phase
                                  ('night' | 'dawn' | 'day' | 'dusk')
     RabFlyDay.create(THREE) -> D
       D.apply(scene, camera, c, o)  once a frame, after the game's own look has set the lights and fog:
            o.classic   true: the plain sky of the old games (the background and the page's fog take the hour's colour)
            o.sheet(n)  -> a texture for the weather n's cloud sheets, or null for none (the game's own pictures)
            o.horizon(n)-> a texture for a band of cloud around the horizon, or null
            o.low       true on phones (Low quality): a smaller grid of clouds, no horizon band
            o.unit      metres to the foot in c.clouds' figures (0.3048)
            o.base      {sun, hemi} the page's own intensities, kept once (else read the first time)
       D.clear(scene)               everything this added taken away, the page's own lights and colours back
       D.clouds                     the clouds' group (for a test: its children are the sheets)
   c: {hour, sunrise, sunset, twilight, weather (0 clear ..), w: {layers (feet), haze [start, end], dim}, clouds: {grid,
       cell, none_under, always_from, one_under, two_under, jitter, size} (feet)}. Nothing here reads any game's files. */
(function(root){
'use strict';
const SKY=()=>root.RabSky||(typeof require!=='undefined'?(()=>{try{return require('../render/sky.js');}catch(e){return null;}})():null);
function skyHour(c){const r=c.sunrise==null?6:c.sunrise,s=c.sunset==null?18:c.sunset,h=((c.hour%24)+24)%24;
  if(h>=r&&h<=s)return 6+(h-r)/Math.max(1,s-r)*12;const n=24-(s-r),k=h>s?h-s:h+24-s;return (18+k/Math.max(1,n)*12)%24;}
const cover=c=>{const n=c&&c.w&&c.w.layers?c.w.layers.length:0;return [0,.25,.45,.7][Math.min(3,n)]+(c&&c.weather>=4?.15:0);};
function light(c){const K=SKY(),h=skyHour(c),L=K?K.light(h,cover(c)):{night:h<6||h>18?1:0,sun:{power:1},ambient:.7,fog:'#9fb4cc',height:Math.sin((h-6)/12*Math.PI)};
  const tw=c.twilight==null?1:c.twilight,hr=((c.hour%24)+24)%24,r=c.sunrise==null?6:c.sunrise,s=c.sunset==null?18:c.sunset;
  const phase=hr<r-tw||hr>s+tw?'night':hr<r+tw?'dawn':hr>s-tw?'dusk':'day';return Object.assign({},L,{dim:c.w&&c.w.dim!=null?c.w.dim:1,phase,skyHour:h});}
const FOG=new WeakMap();   /* each fog's own figures, before the weather's haze */
function create(THREE){let base=null,saved=null,grid=null;const clouds=new THREE.Group();clouds.name='rab-day-clouds';clouds.renderOrder=2;
  const D={clouds,
    apply(scene,camera,c,o){o=o||{};if(!c){D.clear(scene);return null;}const L=light(c),{sun,hemi}=lights(scene);
      if(!base)base=o.base||{sun:sun?sun.intensity:1,hemi:hemi?hemi.intensity:1};
      if(!saved)saved={bg:scene.background&&scene.background.isColor?scene.background.clone():null,fog:scene.fog?{c:scene.fog.color.clone(),near:scene.fog.near,far:scene.fog.far,d:scene.fog.density}:null,sun:sun?{i:sun.intensity,c:sun.color.clone()}:null,hemi:hemi?{i:hemi.intensity,c:hemi.color.clone()}:null};
      const day=1-L.night,dim=L.dim;
      if(o.classic){/* the old games' plain sky: the hour's horizon colour behind everything, the page's light by the hour */
        const col=new THREE.Color(L.fog);if(L.phase==='night')col.lerp(new THREE.Color(0x05070d),.6);
        if(scene.background&&scene.background.isColor)scene.background.copy(col);
        if(sun){sun.intensity=base.sun*Math.max(.05,L.sun.power)*dim;sun.color.set(L.sun.colour||'#ffffff');}
        if(hemi){hemi.intensity=base.hemi*Math.max(.1,(.25+.75*day))*dim;hemi.color.set(L.ambientColour||'#ffffff');}
        if(scene.fog&&scene.fog.isFog){scene.fog.color.copy(col);const F=FOG.get(scene.fog)||(FOG.set(scene.fog,{near:scene.fog.near,far:scene.fog.far}),FOG.get(scene.fog));
          const hz=c.w&&c.w.haze||[1,1];scene.fog.near=F.near*hz[0];scene.fog.far=F.far*hz[1];}}
      else{/* the drawn sky has lit the scene by its own hour: the weather dims it and thickens its haze */
        if(sun)sun.intensity*=dim;if(hemi)hemi.intensity*=dim;
        if(scene.fog&&scene.fog.isFogExp2){const hz=c.w&&c.w.haze||[1,1];if(!FOG.has(scene.fog))FOG.set(scene.fog,{d:scene.fog.density});const d0=FOG.get(scene.fog).d;scene.fog.density=d0/Math.max(.2,(hz[0]+hz[1])/2);}}
      /* a WW1 night has no light to speak of: the moon's and the sky's glow only (ours) */
      if(sun)sun.intensity*=1-.7*L.night;if(hemi)hemi.intensity*=1-.6*L.night;
      layers(scene,camera,c,o,L);return L;},
    clear(scene){if(clouds.parent)clouds.parent.remove(clouds);if(saved){const {sun,hemi}=lights(scene);if(saved.bg&&scene.background&&scene.background.isColor)scene.background.copy(saved.bg);
        if(saved.fog&&scene.fog){scene.fog.color.copy(saved.fog.c);const B=FOG.get(scene.fog);if(scene.fog.isFog&&B){scene.fog.near=B.near;scene.fog.far=B.far;}if(scene.fog.isFogExp2&&B)scene.fog.density=B.d;}
        if(sun&&saved.sun){sun.intensity=saved.sun.i;sun.color.copy(saved.sun.c);}if(hemi&&saved.hemi){hemi.intensity=saved.hemi.i;hemi.color.copy(saved.hemi.c);}saved=null;}base=null;}};
  /* the weather's cloud layers: a grid of cells around the plane, each with none to three flat sheets at a layer's height, by
     the same throws every time for a cell (seeded by the cell), so they stay where they are as the plane flies on */
  function layers(scene,camera,c,o,L){const C=c.clouds,W=c.w,u=o.unit||.3048;
    if(!C||!W||!W.layers.length||!o.sheet){if(clouds.parent)clouds.parent.remove(clouds);return;}
    const tex=o.sheet(c.weather);if(!tex){if(clouds.parent)clouds.parent.remove(clouds);return;}
    if(clouds.parent!==scene)scene.add(clouds);
    const n=o.low?(C.low_quality_grid||2):C.grid,cell=C.cell*u,cx=Math.floor(camera.position.x/cell),cz=Math.floor(camera.position.z/cell),key=[cx,cz,n,c.weather,tex.uuid,W.layers.join()].join(',');
    const shade=new THREE.Color(1,1,1).multiplyScalar(Math.max(.08,(.35+.65*(1-L.night))*L.dim));
    if(grid!==key){grid=key;for(const m of clouds.children.splice(0)){m.geometry.dispose();m.material.dispose();}
      const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){const gx=cx-Math.floor(n/2)+i,gz=cz-Math.floor(n/2)+j;
        W.layers.forEach((ft,li)=>{let s=(gx*73856093^gz*19349663^li*83492791^c.weather*2654435761)>>>0;const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
          const r=rnd();if(r<=C.none_under&&c.weather<C.always_from)return;const k=r<C.one_under?1:r<C.two_under?2:3;
          for(let q=0;q<k;q++){const m=new THREE.Mesh(geo.clone(),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,color:shade.clone()}));
            const sz=C.size*u;m.scale.set(sz,1,sz);m.rotation.y=rnd()*Math.PI*2;m.position.set((gx+rnd())*cell,(ft+(rnd()*2-1)*C.jitter)*u,(gz+rnd())*cell);m.renderOrder=2;clouds.add(m);}});}
      geo.dispose();}
    for(const m of clouds.children)m.material.color.copy(shade);}
  return D;}
function lights(scene){let sun=null,hemi=null;for(const c of scene.children){if(c.isDirectionalLight&&!sun)sun=c;if(c.isHemisphereLight&&!hemi)hemi=c;}return {sun,hemi};}
const api={skyHour,light,create,cover};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyDay=api;
})(typeof window!=='undefined'?window:globalThis);
