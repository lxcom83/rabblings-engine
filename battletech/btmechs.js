/* BattleTech: The Crescent Hawk's Inception: 'Mechs as 3D models on the field (Rabblings). Our own code; the models are ours (tools/rabblings_mech.py).
   A 'Mech that has no model here keeps the original's figure. Only the picture changes: where a 'Mech stands, turns and hits is the game's.
     const M = RabBTMechs.create(F, {ready})            F: a RabField2D field; ready(): a model has come in
     M.begin(lean); M.stand(id, key, x, y, low, at, way, act) -> taken or not; M.end()      once for each picture of the land
                                                        key: the same 'Mech from picture to picture; x, y: between its feet, in the field's dots; low: dots of it
                                                        hidden (wood, water); at: [x,y] its place on the world; way 0-7 from north clockwise or -1; act: [way, kick] or null
     M.show(on); M.frame(dt)                            before each picture
   RabBTMechs.leg(f, u) and RabBTMechs.gait(p) are the sums of the walk, for tests without a screen. */
(function(root){
'use strict';
const MODEL={locust:'mech-scout',commando:'mech-raider',wasp:'mech-jumper',stinger:'mech-jumper',chameleon:'mech-trainer',urbanmech:'mech-guard',jenner:'mech-strider',hero:'person-hero',friend:'person-friend',raider:'person-raider',town:'person-town'};
const TINT={stinger:0xffe2b4};   /* the same model in other paint */
/* how each model walks: thigh and shin as made, [forward, up]; back: its knees point back; the length and the lift of a step; where its shots flash: part, x, y, z */
const WALK={'mech-scout':{thigh:[-1.3,-1.5],shin:[1.4,-2.54],back:true,pace:1.15,lift:1.15,flash:[['gun_l',-.06,.2,-3.2],['gun_r',.06,.2,-3.2]]},'mech-raider':{thigh:[.12,-1.88],shin:[-.22,-1.9],back:false,pace:1.0,lift:.75,arms:true,flash:[['torso',0,1.55,-1.9],['torso',.3,1.3,-1.8]]},
  'mech-jumper':{thigh:[.12,-2],shin:[-.22,-2.13],back:false,pace:1.05,lift:.8,arms:true,flash:[['gun_r',.02,-3.3,-.5]]},'mech-trainer':{thigh:[.12,-2],shin:[-.22,-2.15],back:false,pace:1.0,lift:.75,arms:true,flash:[['gun_r',.62,-3.3,-.6]]},
  'mech-guard':{thigh:[.12,-1.25],shin:[-.22,-1.42],back:false,pace:.7,lift:.5,arms:true,flash:[['gun_r',.05,-3.3,-.6]]},'mech-strider':{thigh:[-1.15,-1.45],shin:[1.25,-2.23],back:true,pace:1.15,lift:1.1,flash:[['gun_l',-.25,-1.4,-2.9],['gun_r',.25,-1.4,-2.9]]}};
/* people, 8 dots high: stockier and quicker on their feet */
const MAN={thigh:[.03,-.72],shin:[-.05,-.72],back:false,pace:.5,lift:.3,arms:true,small:true,flash:[['gun_r',0,-1.25,-.14]]};for(const k of ['hero','friend','raider','town'])WALK['person-'+k]=MAN;
const BASE=(()=>{try{const s=root.document&&document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,'')+'models/';}catch(e){}return 'models/';})();
const DOTS=2.45,TALL=9,SUN=[.42,-.32];   /* dots to a metre; a 'Mech's height; where the shadow of a thing one high falls */
const ang=v=>Math.atan2(v[1],v[0]);
const turn=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a;};
/* the ankle at f forward and u up from where it rests -> how far hip and knee turn from rest; the knee keeps to its side */
function leg(f,u,W){W=W||WALK['mech-scout'];const THIGH=W.thigh,SHIN=W.shin,A=Math.hypot(...THIGH),B=Math.hypot(...SHIN),REST=[THIGH[0]+SHIN[0],THIGH[1]+SHIN[1]];const x=REST[0]+f,y=REST[1]+u,d=Math.max(Math.abs(A-B)+.05,Math.min(A+B-.004,Math.hypot(x,y))),t=Math.atan2(y,x),a=Math.acos((A*A+d*d-B*B)/(2*A*d)),k1=W.back?t-a:t+a,knee=[A*Math.cos(k1),A*Math.sin(k1)],end=[d*Math.cos(t),d*Math.sin(t)],hip=turn(k1-ang(THIGH)),all=turn(ang([end[0]-knee[0],end[1]-knee[1]])-ang(SHIN));return {hip,knee:turn(all-hip),knees:knee,ankle:end};}
/* one foot through a pace, p 0-1: on the ground going back, then lifted and brought forward */
function gait(p,W){W=W||WALK['mech-scout'];p-=Math.floor(p);const S=W.pace;if(p<.56)return {f:S-2*S*p/.56,u:0};const t=(p-.56)/.44,e=t*t*(3-2*t);return {f:-S+2*S*e,u:Math.sin(Math.PI*t)*W.lift};}

function create(F,o){const V=F.view,T=V.THREE,units=new Map(),models={},skin=new Map();let on=false,lean=false,turnNo=0,clock=0;V.renderer.localClippingEnabled=true;
  const all=new T.Group();all.visible=false;F.field.add(all);
  function load(id){const name=MODEL[id];if(!name)return null;if(models[name])return models[name];const M=models[name]={scene:null};(T.GLTFLoader?new T.GLTFLoader():{load:(u,ok,at,fail)=>setTimeout(fail,0)}).load((o.models||BASE)+name+'.glb',g=>{M.scene=g.scene;M.walk=WALK[name];M.scene.traverse(x=>{if(!x.isMesh)return;const m=x.material,map=m.map;if(map){map.encoding=T.LinearEncoding;map.anisotropy=4;map.needsUpdate=true;}skin.set(x.geometry,{map,glass:/glass/.test(m.name)});});if(o.ready)o.ready();},undefined,()=>console.warn('The model '+name+' could not be loaded: the original\'s figure stays.'));return M;}
  /* stand, in dots, upright from the land (tilted to the eye when that looks straight down) > body, turned its way > the model in metres */
  function build(M,id){const stand=new T.Group(),body=new T.Group(),clip=new T.Plane(),shade={inv:{value:new T.Matrix4()},ground:{value:new T.Vector3()},fall:{value:new T.Vector2(...SUN)},field:{value:F.field.matrixWorld}};stand.add(body);body.add(M.scene.clone(true));
    const dark=new T.ShaderMaterial({uniforms:shade,vertexShader:'uniform mat4 inv,field;uniform vec3 ground;uniform vec2 fall;varying float up;void main(){vec4 h=inv*modelMatrix*vec4(position,1.);up=h.y;float y=max(h.y,0.);gl_Position=projectionMatrix*viewMatrix*field*vec4(ground.xy+vec2(h.x+y*fall.x,-h.z+y*fall.y),.06,1.);}',fragmentShader:'varying float up;void main(){if(up<0.)discard;gl_FragColor=vec4(0.02,0.04,0.02,.42);}',
      transparent:true,depthWrite:false,side:T.DoubleSide,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp}),P={},solid=[];
    body.traverse(x=>{if(x.name)P[x.name]=x;if(x.isMesh)solid.push(x);});
    for(const x of solid){const k=skin.get(x.geometry);x.material=new T.MeshPhongMaterial({map:k.map,color:TINT[id]||0xffffff,specular:k.glass?0x99aabb:0x0a0b0c,shininess:k.glass?70:18,clippingPlanes:[clip]});x.renderOrder=3;x.frustumCulled=false;const s=new T.Mesh(x.geometry,dark);s.renderOrder=2;s.frustumCulled=false;x.add(s);}
    const flash=[];for(const [n,fx,fy,fz] of M.walk.flash)if(P[n]){const f=new T.Mesh(new T.OctahedronGeometry(.34,0),new T.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.95}));f.scale.set(M.walk.small?.4:1,M.walk.small?.4:1,M.walk.small?1:2.4);f.position.set(fx,fy,fz);f.visible=false;f.renderOrder=4;P[n].add(f);flash.push(f);}
    const rest={};for(const k in P)rest[k]=P[k].position.clone();all.add(stand);
    return {id,walks:M.walk,stand,body,clip,shade,P,rest,flash,x:null,y:0,tx:0,ty:0,yaw:Math.PI,to:Math.PI,p:0,goal:0,walk:0,last:-9,at:null,low:0,sink:0,act:null,hit:0,drop(){all.remove(stand);for(const x of solid)x.material.dispose();dark.dispose();for(const f of flash){f.geometry.dispose();f.material.dispose();}}};}
  /* ---- what a fight leaves behind: fires (124), the fallen (126), broken ground (127), wrecks (128, 129). A wreck is one of our 'Mechs, burnt and on its back ---- */
  const marks=new Map(),LEFT={126:['raider',.9],128:['commando',1],129:['jenner',1]};let flame=null,ember=null,soft=null;
  /* a round patch that fades to nothing at its edge */
  function fade(){if(soft)return soft;const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),r=q.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.5,'rgba(255,255,255,.5)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,64,64);return soft=new T.CanvasTexture(c);}
  function lay(k){const g=new T.Group(),own=[];const mat=m=>{own.push(m);return m;};
    if(k===124){flame=flame||new T.ConeGeometry(1,2.6,7,1,true).translate(0,1.3,0);const tongues=[],up=new T.Group();g.add(up);for(let i=0;i<5;i++){const m=new T.Mesh(flame,mat(new T.MeshBasicMaterial({color:[0xffd23a,0xe8400c,0xf05a10,0xff8a1a,0xff9a20][i],transparent:true,opacity:.86,depthWrite:false,side:T.DoubleSide})));m.position.set([0,-1,1,.5,-.6][i],0,[0,.4,-.3,.9,-.9][i]);m.renderOrder=i?4:4.5;up.add(m);tongues.push(m);}
      const glow=new T.Mesh(ember=ember||new T.CircleGeometry(1,18).rotateX(-Math.PI/2),mat(new T.MeshBasicMaterial({map:fade(),color:0xff7a1a,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})));glow.scale.setScalar(4.6);glow.position.y=.05;glow.renderOrder=2;g.add(glow);g.userData={tongues,glow,up};}
    else if(k===127){ember=ember||new T.CircleGeometry(1,18).rotateX(-Math.PI/2);for(const [s,c,o] of [[2.1,0x2a2018,.55],[1.3,0x0e0a08,.75]]){const d=new T.Mesh(ember,mat(new T.MeshBasicMaterial({map:fade(),color:c,transparent:true,opacity:Math.min(1,o*1.5),depthWrite:false})));d.scale.setScalar(s);d.position.y=.04;d.renderOrder=2;g.add(d);}}
    else{const [id,size]=LEFT[k]||LEFT[126],m=load(id);if(!m||!m.scene)return null;const b=m.scene.clone(true),burnt=k!==126;b.traverse(x=>{if(!x.isMesh)return;const q=skin.get(x.geometry);x.material=mat(new T.MeshPhongMaterial({map:q.map,color:burnt?0x4a423c:0xb8aca0,specular:0x060606,shininess:4}));x.renderOrder=2.5;x.frustumCulled=false;});
      b.rotation.x=-Math.PI/2;const box=new T.Box3().setFromObject(b),mid=box.getCenter(new T.Vector3());b.position.set(-mid.x,-box.min.y-(burnt?(box.max.y-box.min.y)*.18:0),-mid.z);g.add(b);g.scale.setScalar(size);
      const shade=new T.Mesh(ember=ember||new T.CircleGeometry(1,18).rotateX(-Math.PI/2),mat(new T.MeshBasicMaterial({map:fade(),color:burnt?0x0a0806:0x10140a,transparent:true,opacity:burnt?.95:.5,depthWrite:false})));shade.scale.set((box.max.x-box.min.x)*.62,1,(box.max.z-box.min.z)*.6);shade.position.y=.03;shade.renderOrder=2;g.add(shade);}
    const stand=new T.Group(),turned=new T.Group();stand.add(turned);turned.add(g);all.add(stand);return {k,stand,turned,g,drop(){all.remove(stand);for(const m of own)m.dispose();}};}
  function leave(k,x,y,at){if(!on)return false;const key=k+':'+at[0]+':'+at[1];let m=marks.get(key);if(!m){m=lay(k);if(!m)return false;const s=Math.sin(at[0]*12.9898+at[1]*78.233)*43758.5453;m.turned.rotation.y=k===124?0:(s-Math.floor(s))*6.283;marks.set(key,m);}
    const wide=k>127;m.x=x+(wide?12:4);m.y=y+(wide?12:6);m.seen=turnNo;return true;}
  const M={get on(){return on;},/* where each stands on the field, for the trees to give way */feet(){const l=[];for(const u of units.values())if(u.stand.visible&&(!u.walks.small||u.id==='hero'))l.push([u.x,u.y]);return l;},show(v){on=!!v;all.visible=on;if(on)for(const id of Object.keys(MODEL).sort((a,b)=>/person/.test(MODEL[b])-/person/.test(MODEL[a])))load(id);},
    begin(l){lean=!!l;turnNo++;},
    stand(id,key,x,y,low,at,way,act){if(!on)return false;if(/^mark/.test(id))return leave(+id.slice(4),x,y,at);const m=load(id);if(!m||!m.scene)return false;key+=':'+id;let u=units.get(key);if(!u){u=build(m,id);units.set(key,u);}
      const moved=u.at&&(u.at[0]!==at[0]||u.at[1]!==at[1]),far=!u.at||Math.abs(x-u.tx)>17||Math.abs(y-u.ty)>17||u.seen<turnNo-1;u.seen=turnNo;if(act)way=act[0];if(way>=0&&way<8)u.to=-way*Math.PI/4;
      if(far){u.x=x;u.y=y;u.yaw=u.to;}if(moved&&!far){u.goal+=.5;u.last=clock;}u.tx=x;u.ty=y;u.at=[at[0],at[1]];u.low=low||0;if(act&&!u.act)u.hit=clock;u.act=act||null;return true;},
    end(){for(const [k,u] of units){u.stand.visible=u.seen===turnNo;if(u.seen<turnNo-400){u.drop();units.delete(k);}}for(const [k,m] of marks){m.stand.visible=m.seen===turnNo;if(m.seen<turnNo-400){m.drop();marks.delete(k);}}},
    frame(dt){if(!on)return;clock+=dt;const q=1-Math.exp(-dt*11);F.field.updateMatrixWorld();
      for(const m of marks.values()){if(!m.stand.visible)continue;m.stand.position.set(m.x-F.w/2,F.h/2-m.y,.4);m.stand.scale.setScalar(m.k===126?DOTS*1.35:DOTS);m.stand.rotation.x=lean?Math.PI/2:Math.PI*.42;for(const d of m.g.children)if(d.geometry===ember)d.rotation.x=lean?0:Math.PI*.08;if(m.g.userData.up)m.g.userData.up.rotation.x=lean?0:-Math.PI*.24;const q=m.g.userData.tongues;if(q){const a=m.x*.7+m.y;q.forEach((f,i)=>{const t=clock*(7+i*1.7)+a+i*2;f.scale.set((i?.62:.5)+.12*Math.sin(t*1.3),.75+.35*Math.sin(t)*Math.sin(t*.43+i),.62);f.rotation.z=.16*Math.sin(t*.8);});m.g.userData.glow.material.opacity=.5+.14*Math.sin(clock*11+a);}}
      for(const u of units.values()){if(!u.stand.visible)continue;u.x+=(u.tx-u.x)*q;u.y+=(u.ty-u.y)*q;u.yaw+=turn(u.to-u.yaw)*q;u.sink+=(u.low-u.sink)*q;
        const go=clock-u.last<.3;u.walk+=((go?1:0)-u.walk)*(1-Math.exp(-dt*(go?14:6)));if(u.goal-u.p>1.5)u.p=u.goal-1.5;u.p+=(u.goal-u.p)*(1-Math.exp(-dt*8));
        const w=u.walk,P=u.P,W=u.walks,bob=w*(.5-.5*Math.cos(u.p*4*Math.PI))*.22-.06,kick=u.act&&u.act[1]?Math.sin(Math.min(1,(clock-u.hit)/.35)*Math.PI*.5):0;
        for(const [s,off] of [['l',0],['r',.5]]){const g=gait(u.p+off,W);let f=g.f*w,up=g.u*w-bob;if(kick&&s==='r'){f=2.1*kick;up=1.5*kick;}const a=leg(f,up,W);P['thigh_'+s].rotation.x=a.hip;P['shin_'+s].rotation.x=a.knee;P['foot_'+s].rotation.x=-(a.hip+a.knee)-(g.u*w)*.3;}
        P.hips.position.y=u.rest.hips.y+bob;P.hips.rotation.z=Math.sin(u.p*2*Math.PI)*.045*w;P.torso.rotation.y=Math.sin(u.p*2*Math.PI)*.06*w;P.torso.rotation.x=-.03*w+Math.sin(clock*1.7)*.006;
        const shot=u.act&&!u.act[1]?Math.max(0,1-(clock-u.hit)/.28):0;for(const n of ['gun_l','gun_r'])if(P[n]&&!W.arms)P[n].position.z=u.rest[n].z+shot*.5;if(W.arms){const s=Math.sin(u.p*2*Math.PI)*w*.5,aim=u.act&&!u.act[1]?Math.min(1,(clock-u.hit)/.12):0;u.aim=(u.aim||0)+(aim-(u.aim||0))*q;P.arm_l.rotation.x=s;P.arm_r.rotation.x=-s+u.aim*.9;P.gun_l.rotation.x=.18+.25*w;P.gun_r.rotation.x=.18+.25*w+u.aim*.55;P.torso.position.z=u.rest.torso.z+shot*.18;}for(const f of u.flash){f.visible=shot>.55;f.rotation.z=clock*40;}
        /* on the field: x right, y up the page, z to the eye; the model's own up is its y, its front -z */
        const tilt=lean?Math.PI/2:Math.PI*.2,X=u.x-F.w/2,Y=F.h/2-u.y;u.stand.position.set(X,Y,.5);u.stand.scale.setScalar(u.walks.small?DOTS*1.35:DOTS);u.stand.rotation.x=tilt;u.body.rotation.y=u.yaw;u.body.position.y=-u.sink/24*TALL/(u.walks.small?1.35:1);
        u.stand.updateMatrixWorld(true);const e=u.stand.matrixWorld,n=new T.Vector3().setFromMatrixColumn(e,1).normalize();u.clip.setFromNormalAndCoplanarPoint(n,new T.Vector3().setFromMatrixPosition(e));
        u.shade.inv.value.copy(e).invert();const z=u.stand.scale.x,k=new T.Matrix4().makeScale(z,z,z);u.shade.inv.value.premultiply(k);u.shade.ground.value.set(X,Y,0);u.shade.fall.value.set(SUN[0],lean?SUN[1]:-.12);}},
    dispose(){for(const u of units.values())u.drop();units.clear();for(const m of marks.values())m.drop();marks.clear();F.field.remove(all);}};
  return M;}
const api={create,leg,gait,MODEL,WALK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTMechs=api;
})(typeof window!=='undefined'?window:globalThis);
