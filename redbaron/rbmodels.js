/* Rabblings Engine: Red Baron 3D, our own plane models in place of the game's shapes on the Rabblings side. Our own code
   and our own art (flight/models, made by tools/rabblings_plane.py). Classic always draws the game's own shape.

     RabRBModels.NAMES                 the game's plane number -> our model's name, for the types we have
     RabRBModels.untouched(modded, lowres, id, scheme) -> no file of a mod changes this plane's shape or this paint
                                       (modded: the names a mod replaced; lowres: has(name) of a patch's own archive)
     RabRBModels.step(g, o)            once a frame for a plane's group g (redbaron/rbmodel.js plane): o {want: the Rabblings
                                       look is on, low: Quality Low, camera, height (the picture's, pixels), dt, paused,
                                       entry: its place in the fight, if it has one} -> true while ours is the one drawn

   Which planes: those whose files no mod has changed, ours in its standard paint whatever the squadron (the owner's word, 2 January
   2027: standard paints for now). A paint the player picked himself (the hangar's Paint menu, the Paint Shop) and a
   modder's plane keep the game's shape, so their colours are seen. Until our model has loaded, and if it
   cannot be, the game's shape is drawn.
   How it sits: at its true size (the game's shapes are too: 26.2 units a metre), its propeller's hub where the game's
   shape has it along the body and its wheels at the game's height, so guns, hits and the ground meet it as before; moved no
   more than 0.4 m and 0.2 m, as a few of the game's shapes are not at the real plane's proportions (the R.E.8's long nose). It
   flies, fights and is hit by the game's own rules: only the picture is ours. */
(function(root){
'use strict';
const NAMES={0:'fokker-e3',4:'albatros-d2',5:'halberstadt-d2',6:'albatros-d3',8:'albatros-d5a',10:'fokker-dr1',12:'pfalz-d3',15:'fokker-d7',
  20:'nieuport-11',21:'nieuport-17',23:'spad-s7',27:'spad-s13',28:'nieuport-28',33:'sopwith-pup',34:'sopwith-triplane',35:'raf-re8',36:'sopwith-camel-f1',37:'raf-se5a',42:'bristol-f2b'};
const DIR='../flight/models/',UNIT=26.2,hex=n=>(+n).toString(16).padStart(2,'0');
function untouched(modded,lowres,id,scheme){if(String(scheme||'').includes(';'))return false;   /* a paint made in the Paint Shop is the game's shape's */
 const p='03'+hex(id),sc=String(scheme||'').toLowerCase();
  const mine=n=>{n=String(n).toLowerCase();return n.startsWith(p)&&(/^....[89][0-3]00\.d(ts|ml)$/.test(n)||n.endsWith(sc+'.bmp'));};
  if((modded||[]).some(n=>/^(rb|3dpatch)\.vol$/i.test(n)||mine(n)))return false;
  return !(lowres&&lowres.names().some(mine));}
/* each type's model and its far copy, fetched once, when the first of them is seen */
const got=new Map();
function fetchOne(THREE,name){if(got.has(name))return got.get(name);const S={t:null,lod1:null,bad:false},M=root.RabFlyModel,url=DIR+name+'.glb';got.set(name,S);
  Promise.all([M.load(THREE,url),M.lods(THREE,url)]).then(([t,L])=>{S.lod1=L.lod1;S.t=t;}).catch(e=>{S.bad=true;console.warn(e.message+' (the game\'s own shape is drawn)');});return S;}
function dress(THREE,g,S){const O=g.userData.rbPlane.own,M=root.RabFlyModel,m=M.make(THREE,S.t,{lod1:S.lod1}),P=m.userData.parts;
  const hub=P.prop?P.prop.node.position.z:0;let low=-m.userData.gear;
  if(P.body){m.updateMatrixWorld(true);low=new THREE.Box3().setFromObject(P.body.node).min.y;}   /* the wheels: the body's lowest, not a blade's */
  m.scale.setScalar(UNIT);const near=(v,most)=>Math.max(-most*UNIT,Math.min(most*UNIT,v));m.position.set(0,near(O.low-low*UNIT,.2),near(O.hub-hub*UNIT,.4));m.name='rab-plane';g.add(m);return m;}
const W=()=>root.THREE&&(W.v||(W.v=new root.THREE.Vector3()));
/* the stick a plane was last flown with */
function stick(p){if(!p)return null;if(!p.rabStick){p.rabStick={pitch:0,roll:0,yaw:0};const st=p.step;p.step=function(dt,i,gr){if(i){const k=p.rabStick;k.pitch=+i.pitch||0;k.roll=+i.roll||0;k.yaw=+i.yaw||0;}return st.call(this,dt,i,gr);};}return p.rabStick;}
function step(g,o){const R0=g.userData.rbPlane,e0=o.entry;if(R0&&R0.pose&&!(R0.own&&R0.own.state&&R0.own.state.m&&R0.own.state.m.visible))R0.pose(stick(e0&&e0.p),e0&&e0.dmg||null);   /* the game's own shape: its control surfaces and its broken parts */
  const R=R0,O=R&&R.own,THREE=root.THREE;if(!O||!NAMES[O.id]||!root.RabFlyModel)return false;
  let U=O.state;if(!U){if(!o.want)return false;U=O.state={game:new THREE.Group(),m:null,lv:null};
    /* the game's own pieces under one group, so they are shown or hidden together (their propeller's frames still turn there) */
    for(const c of g.children.slice())if(!c.userData.rabDisc)U.game.add(c);g.add(U.game);}
  if(o.want&&!U.m){const S=fetchOne(THREE,NAMES[O.id]);if(S.t)U.m=dress(THREE,g,S);}
  const ours=!!(o.want&&U.m);U.game.visible=!ours;if(U.m)U.m.visible=ours;if(!ours)return false;
  const V=U.m.userData,D=root.RabDetail;
  if(V.levels&&V.levels[1]&&D&&o.camera){const px=D.pixels(o.camera,g.getWorldPosition(W()),V.radius*UNIT*g.matrixWorld.getMaxScaleOnAxis(),o.height||1080),lv=D.fallback(V.levels,o.mine&&!o.low?0:D.choose(px,U.lv,{min:o.low&&!o.mine?1:0}));   /* his own plane always in full, but on Low */
    U.lv=lv;V.levels.forEach((l,i)=>{if(l)l.visible=i===lv;});}
  const e=o.entry,p=e&&e.p;
  /* the stick it was last flown with moves its ailerons, elevator and rudder */
  stick(p);
  const k=p&&p.rabStick||{pitch:0,roll:0,yaw:0};let gun=null;   /* a two-seater's gunner follows his aim */
  if(p&&V.parts.ring&&e.rear&&e.mind&&e.mind.track&&!e.dead)gun=e.mind.track.clone().applyQuaternion(p.quat.clone().invert()).toArray();
  root.RabFlyModel.pose(U.m,{pitch:k.pitch,roll:k.roll,yaw:k.yaw,throttle:p?p.power||0:0,dt:o.paused?0:o.dt,running:!!p&&!e.dead&&!p.crashed,gun,dmg:e&&e.dmg||null});
  return true;}
const api={NAMES,untouched,step,UNIT};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBModels=api;
})(typeof window!=='undefined'?window:globalThis);
