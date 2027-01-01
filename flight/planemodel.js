/* Rabblings Engine, shared by the flight games: our own plane models (glTF, made by tools/rabblings_plane.py), loaded and
   moved by the flight controls. Our own code and our own art.

     RabFlyModel.load(THREE, url, {manager})   -> Promise of a template (loaded once a url); manager: a THREE.LoadingManager
                                        of the caller's own, for a model that is not ours (a mod's: edefence/mods.js
                                        gives one that opens nothing but the file itself)
     RabFlyModel.make(THREE, template, {tint, lod1, lod2})   -> a THREE.Group, a copy of the plane with its own moving parts
                                        (tint: a colour its paint is multiplied by, to tell one side from the other when
                                        both fly the same model); group.userData.radius, userData.gear (wheels below
                                        the middle, metres), userData.tail (the tail-down angle on the ground, degrees).
                                        lod1, lod2: the templates of its _lod1 and _lod2 (either may be missing): then the
                                        copy holds each under it, userData.levels [lod0, lod1, lod2], one shown at a time
                                        by render/detail.js; each copy's moving parts follow the full model's
     RabFlyModel.lods(THREE, url)      -> Promise of {lod1, lod2}: the url's _lod1 and _lod2 templates, null where there is
                                        none: only those its folder's lods.json lists are fetched (render/detail.js lods), so
                                        a missing copy is one console note, never an error
     RabFlyModel.dispose(group)        a copy that is done with: its own paints and blur discs given back (not the
                                        template's shapes or pictures, which the other copies share)
     RabFlyModel.pose(group, {roll, pitch, yaw, throttle, gear, flaps, dt, running, gun, turrets, dmg})   once a frame:
                                        the stick moves the ailerons and elevator, the rudder the rudder, the propeller
                                        turns with the throttle (a blur disc at speed), gear 1 down .. 0 up, flaps 0 .. 1 down
                                        dmg: the plane's damage by part (flight/damage.js create), if it has any: an
                                        aileron, the elevator or the rudder shot away is no longer drawn, and the propeller
                                        of an engine that has stopped stands still (no new art: parts only hidden or held)
   The model's rules (see the builder): metres, nose to -z, y up; each moving part a child named body, prop, aileron_l,
   aileron_r (and aileron_l2, aileron_r2 on a biplane with ailerons on both wings), elevator, rudder, flaps, gear_l, gear_r,
   canopy or cannons, turning about its own x axis through its origin; a two-seater's ring (its x axis up) with rear_gun
   on it (its x axis across), posed with gun: [x, y, z]. A plane whose wheels stay down has no gear_l or
   gear_r (they are part of its body), and one without flaps no flaps. A plane of several engines has prop2, prop3, prop4
   (each with its own blur), one with twin fins rudder2, and a bomber its turrets: turret_<name> (its x axis up) carrying
   turret_<name>_glass and turret_<name>_guns (their x axis across), posed with turrets: {<name>: [x, y, z] or null (at rest)}. */
(function(root){
'use strict';
const cache=new Map();
function load(THREE,url,o){if(cache.has(url))return cache.get(url);const p=new Promise((ok,bad)=>{const L=new THREE.GLTFLoader(o&&o.manager||undefined);L.load(url,g=>ok(g.scene),undefined,e=>bad(new Error('Could not load the plane model '+url+': '+(e&&e.message||e))));});cache.set(url,p);return p;}
let DISC=null;
function disc(THREE,r){if(!DISC){const N=128,px=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x+.5)/N*2-1,v=(y+.5)/N*2-1,d=Math.hypot(u,v),a=Math.atan2(v,u),q=(y*N+x)*4;
    const k=d>1||d<.16?0:Math.min(1,(1-d)*12)*(.1+.35*d*d+.12*(.5+.5*Math.cos(a*4))*d);px[q]=px[q+1]=px[q+2]=28;px[q+3]=Math.round(Math.min(1,k)*255);}
    DISC=new THREE.DataTexture(px,N,N,THREE.RGBAFormat);DISC.magFilter=THREE.LinearFilter;DISC.minFilter=THREE.LinearMipmapLinearFilter;DISC.generateMipmaps=true;DISC.needsUpdate=true;}
  const g=new THREE.CircleGeometry(r,40);g.rotateY(Math.PI/2);   /* facing along the prop's own x, which points forward */
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:DISC,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.renderOrder=2;m.name='prop-disc';return m;}
/* a model's far copies, beside it: <name>_lod1.glb, <name>_lod2.glb */
function lods(THREE,url,o){const D=root.RabDetail;if(!D)return Promise.resolve({lod1:null,lod2:null});const dir=url.replace(/[^/]*$/,''),name=url.replace(/^.*\//,'').replace(/\.glb$/i,'');
  return D.lods(dir).then(L=>{const one=k=>{if(!L.has(name,k)){D.note('models in '+(dir||'./')+' without a _'+k+' (one or more): '+(k==='lod2'?'the _lod1 stands in':'the full model stands in'));return null;}
      return load(THREE,dir+name+'_'+k+'.glb',o).catch(()=>{D.note(name+'_'+k+'.glb could not be loaded');return null;});};
    return Promise.all([one('lod1'),one('lod2')]).then(([lod1,lod2])=>({lod1,lod2}));});}
const paint=(THREE,root0,o)=>root0.traverse(n=>{if(n.isMesh){n.material=n.material.clone();if(o.tint&&!/glass/i.test(n.material.name||''))n.material.color.multiply(new THREE.Color(o.tint));n.castShadow=false;}});
function make(THREE,tpl,o){o=o||{};const g=tpl.clone(true),parts={};
  paint(THREE,g,o);let l0=null;if(o.lod1||o.lod2){l0=new THREE.Group();l0.name='lod0';while(g.children.length)l0.add(g.children[0]);g.add(l0);}
  g.traverse(n=>{
    if((['prop','aileron_l','aileron_r','aileron_l2','aileron_r2','aileron_l3','aileron_r3','elevator','rudder','flaps','gear_l','gear_r','canopy','cannons','body','ring','rear_gun','prop2','prop3','prop4','rudder2'].includes(n.name)||/^turret_/.test(n.name))&&!parts[n.name])parts[n.name]={node:n,rest:n.quaternion.clone()};});
  const box=new THREE.Box3().setFromObject(g),size=box.getSize(new THREE.Vector3());
  g.userData.parts=parts;g.userData.radius=Math.max(size.x,size.z)/2;g.userData.gear=-box.min.y;g.userData.spin=0;g.userData.rabPlane=true;
  if(parts.prop){const pb=new THREE.Box3().setFromObject(parts.prop.node),ps=pb.getSize(new THREE.Vector3()),d=disc(THREE,Math.max(ps.y,ps.x,ps.z)/2);d.visible=false;d.position.copy(parts.prop.node.position);d.quaternion.copy(parts.prop.rest);parts.prop.node.parent.add(d);parts.disc=d;}   /* beside the blades, not on them, so it does not turn */
  for(const k of ['prop2','prop3','prop4'])if(parts[k]){const pb=new THREE.Box3().setFromObject(parts[k].node),ps=pb.getSize(new THREE.Vector3()),d=disc(THREE,Math.max(ps.y,ps.x,ps.z)/2);d.visible=false;d.position.copy(parts[k].node.position);d.quaternion.copy(parts[k].rest);parts[k].node.parent.add(d);parts[k].disc=d;}
  /* a bomber's turrets: which way each points at rest (ahead, or astern), by where its guns lie from its middle */
  g.updateMatrixWorld(true);const tur={};for(const k in parts){const m=/^turret_(\w+?)_guns$/.exec(k);if(!m||!parts['turret_'+m[1]])continue;
    const c=new THREE.Box3().setFromObject(parts[k].node).getCenter(new THREE.Vector3()),o=new THREE.Vector3().setFromMatrixPosition(parts['turret_'+m[1]].node.matrixWorld);tur[m[1]]={aft:c.z>=o.z,y:0,e:0};}
  g.userData.turrets=tur;
  /* the tail wheel: the lowest point well behind the middle sets how far the tail sits down on the ground */
  let tailY=null,tailZ=0;g.updateMatrixWorld(true);const v=new THREE.Vector3();
  g.traverse(n=>{if(!n.isMesh||n.parent&&/gear/.test(n.parent.name)||/gear/.test(n.name))return;const p=n.geometry.attributes.position;for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);if(v.z>size.z*.35&&(tailY===null||v.y<tailY)){tailY=v.y;tailZ=v.z;}}});
  if(tailY!==null){const wz=parts.gear_l?new THREE.Box3().setFromObject(parts.gear_l.node).getCenter(new THREE.Vector3()).z:0;g.userData.tail=Math.atan2(tailY-box.min.y,tailZ-wz)*180/Math.PI;}
  /* the far copies: each moving part (and blur disc) a twin of the full model's, posed with it */
  if(l0){const levels=[l0],twins=[];
    for(const [k,t] of [['lod1',o.lod1],['lod2',o.lod2]]){if(!t){levels.push(null);continue;}const c=t.clone(true);c.name=k;paint(THREE,c,o);c.visible=false;g.add(c);levels.push(c);
      const seen=new Set();c.traverse(n=>{if(parts[n.name]&&parts[n.name].node&&!seen.has(n.name)){seen.add(n.name);twins.push([parts[n.name].node,n]);}});
      for(const pk of ['prop','prop2','prop3','prop4']){const P=parts[pk],D0=pk==='prop'?parts.disc:P&&P.disc;if(!D0)continue;const n=c.getObjectByName(pk);if(!n||!n.parent)continue;const d=disc(THREE,D0.geometry.parameters.radius);d.visible=false;d.position.copy(n.position);d.quaternion.copy(n.quaternion);n.parent.add(d);twins.push([D0,d]);}}
    g.userData.levels=levels;g.userData.twins=twins;}
  return g;}
/* a copy made by make, done with (taken out of its scene by the caller): what is its own is given back, its paints (each
   mesh's material is a copy) and its propellers' blur discs; the shapes and pictures are the template's, shared by every
   copy, and are left alone */
function dispose(g){if(!g||!g.traverse)return;const seen=new Set();g.traverse(n=>{if(!n.isMesh)return;if(n.name==='prop-disc'&&n.geometry)n.geometry.dispose();
    for(const m of [].concat(n.material||[]))if(m&&!seen.has(m)){seen.add(m);m.dispose();}});}
const q=new (root.THREE?root.THREE.Quaternion:Object)(),X=root.THREE?new root.THREE.Vector3(1,0,0):null;
function turn(p,a){if(!p)return;q.setFromAxisAngle(X,a);p.node.quaternion.copy(p.rest).multiply(q);}
function pose(g,s){const P=g.userData.parts,dt=s.dt||0,U=g.userData;if(!P)return;
  /* the surfaces follow the stick, eased so they do not snap */
  const k=1-Math.exp(-dt*12);U.r=(U.r||0)+((s.roll||0)-(U.r||0))*k;U.p=(U.p||0)+((s.pitch||0)-(U.p||0))*k;U.y=(U.y||0)+((s.yaw||0)-(U.y||0))*k;
  const A=.35;turn(P.aileron_l,-U.r*A);turn(P.aileron_r,-U.r*A);turn(P.aileron_l2,-U.r*A);turn(P.aileron_r2,-U.r*A);turn(P.aileron_l3,-U.r*A);turn(P.aileron_r3,-U.r*A);   /* their axes are mirrored (each points out along its wing), so one turn moves one up and the other down */turn(P.elevator,-U.p*.4);turn(P.rudder,-U.y*.45);turn(P.rudder2,-U.y*.45);
  U.f=(U.f||0)+((s.flaps||0)-(U.f||0))*(1-Math.exp(-dt*1.2));turn(P.flaps,U.f*1.0);
  U.g=U.g==null?(s.gear==null?1:s.gear):U.g+((s.gear==null?1:s.gear)-U.g)*Math.min(1,dt/3);   /* the wheels take three seconds to go up or down */
  turn(P.gear_l,-(1-U.g)*Math.PI/2);turn(P.gear_r,-(1-U.g)*Math.PI/2);   /* mirrored axes again: the same turn folds both outward, into the wings */
  /* the propeller: idling, or up to speed with the throttle; past a few turns a frame the blades become a blur */
  const D=s.dmg||null,sy=D&&D.sys,E=D&&D.engines,off=i=>!!(E&&E[i]&&E[i].output<=0);
  if(sy){const show=(p,v)=>{if(p)p.node.visible=v;};show(P.aileron_l,sy['aileron-left']<1);show(P.aileron_l2,sy['aileron-left']<1);show(P.aileron_r,sy['aileron-right']<1);show(P.aileron_r2,sy['aileron-right']<1);show(P.aileron_l3,sy['aileron-left']<1);show(P.aileron_r3,sy['aileron-right']<1);
    show(P.elevator,sy['elevator-left']+sy['elevator-right']<2);show(P.rudder,sy.rudder<1);show(P.rudder2,sy.rudder<1);}
  const rate=s.running===false||off(0)?0:(9+44*(s.throttle||0));U.spin=(U.spin+rate*dt)%(Math.PI*2);turn(P.prop,U.spin);
  if(P.disc)P.disc.visible=rate>20;
  U.spins=U.spins||{};for(const [k,i] of [['prop2',1],['prop3',2],['prop4',3]])if(P[k]){const r=s.running===false||off(i)?0:rate||(9+44*(s.throttle||0));U.spins[k]=((U.spins[k]==null?k.charCodeAt(4):U.spins[k])+r*dt)%(Math.PI*2);turn(P[k],U.spins[k]);if(P[k].disc)P[k].disc.visible=r>20;}   /* each caught at its own place in the turn, each stopping with its own engine */   /* each caught at its own place in the turn */
  /* a bomber's turrets follow their gunners' aim (a direction in the plane's own frame, as gun), or swing back to rest */
  if(U.turrets)for(const n in U.turrets){const T=U.turrets[n],a=s.turrets&&s.turrets[n],sg=T.aft?1:-1,yw=a?Math.atan2(sg*a[0],sg*a[2]):0,el=a?Math.max(-.6,Math.min(1.3,Math.atan2(a[1],Math.hypot(a[0],a[2])))):0;
    let d=yw-T.y;d=Math.atan2(Math.sin(d),Math.cos(d));const k3=Math.min(1,dt*5);T.y+=d*k3;T.e+=(el-T.e)*k3;turn(P['turret_'+n],T.y);turn(P['turret_'+n+'_guns'],-sg*T.e);}
  /* a gunner's ring: turned to where he aims (gun: a direction in the plane's own frame, x right, y up, z back), or back to
     rest, pointing back and a little up; the gun tips on the ring. He swings it at a gunner's pace, not at once */
  if(P.ring){const a=s.gun,yw=a?Math.atan2(a[0],a[2]):0,el=a?Math.max(-.2,Math.min(1.3,Math.atan2(a[1],Math.hypot(a[0],a[2])))):REST;
    let d=yw-(U.gy||0);d=Math.atan2(Math.sin(d),Math.cos(d));const k2=Math.min(1,dt*4);U.gy=(U.gy||0)+d*k2;U.ge=(U.ge==null?REST:U.ge)+(el-(U.ge==null?REST:U.ge))*k2;
    turn(P.ring,U.gy);turn(P.rear_gun,-(U.ge-REST));}
  if(U.twins)for(const [a,b] of U.twins){b.quaternion.copy(a.quaternion);b.visible=a.visible;}}
const REST=15*Math.PI/180;   /* the builder's rest: the gun 15 degrees above the line astern */
const api={load,lods,make,pose,dispose};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyModel=api;
})(typeof window!=='undefined'?window:globalThis);
