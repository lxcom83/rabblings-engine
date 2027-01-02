/* Rabblings fight effects, shared by every game: things that fly (arrows, bolts, spells), bursts where
   hits land, damage numbers that float up, a monster sinking away when it dies, the ring and health bar
   on the monster you're aiming at, the crosshair, and a red flash when the party is hit.
   The pictures are the shared bronze skin's (ui/skins/bronze/shot, impact, hud); if one can't be loaded, a simple glow
   drawn here stands in.
   kinds (Xeen's damage types): 0 physical (arrows), 1 magic, 2 fire, 3 lightning, 4 cold, 5 poison/acid, 6 energy
   RabFX.create({THREE, scene, camera, viewRect}) -> fx; call fx.update(dt) every frame. */
(function(){
'use strict';
const ME=document.currentScript&&document.currentScript.src,ART=(ME?ME.replace(/fx\/fx\.js(\?.*)?$/,''):'../')+'ui/skins/bronze/';
const SHOT={0:'arrow',1:'magic',2:'fire',3:'lightning',4:'frost',5:'acid',6:'energy',7:'magic',8:'curse'};
const HIT={0:'spark',1:'magic',2:'fire',3:'lightning',4:'frost',5:'acid',6:'energy',7:'magic',8:'curse'};
const COL={0:'#e8dcc0',1:'#b070ff',2:'#ff8a20',3:'#cfe6ff',4:'#9fdcff',5:'#86d040',6:'#ffd860',7:'#b070ff',8:'#c03030'};
function create(o){
 const {THREE,scene,camera}=o,live=[],tex={};
 const FWD=new THREE.Vector3(0,0,1);   /* projectile meshes are built facing +Z, then turned to face their travel */
 const layer=document.createElement('div');layer.className='rabfx';
 Object.assign(layer.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'3',overflow:'hidden'});document.body.appendChild(layer);
 const cross=document.createElement('div');cross.className='rabfx-cross';
 cross.innerHTML='<img alt="" src="'+ART+'hud/cross-a.webp">';layer.appendChild(cross);
 const bar=document.createElement('div');bar.className='rabfx-bar';bar.innerHTML='<b></b><i></i>';layer.appendChild(bar);
 const flash=document.createElement('div');Object.assign(flash.style,{position:'absolute',inset:'0',background:'radial-gradient(ellipse at center,transparent 40%,rgba(170,0,0,.55))',opacity:'0'});layer.appendChild(flash);
 const css=document.createElement('style');css.textContent=`
 .rabfx-cross{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;display:none}
 .rabfx-cross img{width:100%;height:100%;filter:drop-shadow(0 0 1px #000) drop-shadow(0 0 2px #000);transition:transform .12s}
 .rabfx-cross.on img{transform:scale(.8) rotate(45deg);filter:drop-shadow(0 0 2px #000) drop-shadow(0 0 4px #c03020)}
 .rabfx-bar{position:absolute;width:70px;margin-left:-35px;display:none;text-align:center;font:600 11px system-ui,sans-serif;color:#f4ead0;text-shadow:0 1px 2px #000}
 .rabfx-bar i{display:block;height:6px;margin-top:2px;border:1px solid #000;background:#3a1010;background-image:linear-gradient(#e0504a,#8a1c18);background-repeat:no-repeat}
 .rabfx-num{position:absolute;font:bold 20px Georgia,serif;text-shadow:0 2px 2px #000,0 0 3px #000;transform:translate(-50%,-50%);white-space:nowrap}`;
 document.head.appendChild(css);
 /* a soft glow, or an arrow, drawn once per colour */
 function texOf(kind){const k=String(kind);if(tex[k])return tex[k];const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');
  if(kind===0){g.strokeStyle='#5a3c20';g.lineWidth=4;g.beginPath();g.moveTo(6,32);g.lineTo(50,32);g.stroke();
   g.fillStyle='#d8d8d8';g.beginPath();g.moveTo(62,32);g.lineTo(48,25);g.lineTo(48,39);g.closePath();g.fill();g.fillStyle='#bbb';g.fillRect(4,26,10,4);g.fillRect(4,34,10,4);}
  else{const col=COL[kind]||COL[1],gr=g.createRadialGradient(32,32,1,32,32,31);gr.addColorStop(0,'#fff');gr.addColorStop(.25,col);gr.addColorStop(.6,col+'88');gr.addColorStop(1,col+'00');g.fillStyle=gr;g.fillRect(0,0,64,64);}
  const t=new THREE.CanvasTexture(c);tex[k]=t;return t;}
 const pics={};
 function pic(name,onload){let p=pics[name];if(!p){p=pics[name]={t:null,w:1,h:1,wait:[]};new THREE.TextureLoader().load(ART+name+'.webp',t=>{t.encoding=THREE.sRGBEncoding;p.t=t;p.w=t.image.width;p.h=t.image.height;for(const f of p.wait)f(p);p.wait=[];},undefined,()=>{p.bad=true;});}
  if(p.t)onload(p);else if(!p.bad)p.wait.push(onload);return p;}
 /* a sprite showing a picture from the skin, sized by its longest side; the glow shows until the picture is in */
 function picSprite(name,kind,size,blend){const s=sprite(kind,size,blend);pic(name,p=>{s.material.map=p.t;s.material.blending=THREE.NormalBlending;s.material.needsUpdate=true;const r=p.h/p.w;s.scale.set(r<1?size:size/r,r<1?size*r:size,1);s.userData.r=r;});return s;}
 function sprite(kind,size,blend){const m=new THREE.SpriteMaterial({map:texOf(kind),transparent:true,depthWrite:false,blending:blend&&kind!==0?THREE.AdditiveBlending:THREE.NormalBlending});
  const s=new THREE.Sprite(m);s.scale.set(size,size,1);scene.add(s);return s;}
 function screen(v){const r=o.viewRect(),p=v.clone().project(camera);return {x:r.x+(p.x+1)/2*r.w,y:r.y+(1-p.y)/2*r.h,behind:p.z>1};}
 /* something flies from a place to a target (a point, or a function giving the target's place now) */
 function shot(from,to,kind,speed,onHit){const toFn=typeof to==='function'?to:()=>to;
  /* directional kinds (arrows, bolts, beams) fly as a real 3D mesh, pointed along their travel; round
     ones (fire, poison, curse) and anything the model module can't make stay a camera-facing sprite */
  let mesh=null;if(window.RabProjectiles){try{mesh=window.RabProjectiles.build(THREE,kind);}catch(e){mesh=null;}}
  if(mesh){mesh.position.copy(from);scene.add(mesh);
   live.push({type:'shot',mesh,s:null,to:toFn,kind,speed,onHit,age:0,spin:(mesh.userData&&mesh.userData.spin)||0});return;}
  const s=picSprite('shot/'+(SHOT[kind]||'magic'),kind,kind===0?1.3:1.1,true);s.position.copy(from);
  live.push({type:'shot',s,to:toFn,kind,speed,onHit,age:0});}
 function burst(at,kind){const s=kind<0?picSprite('impact/dust',1,.6,true):picSprite('impact/'+(HIT[kind]||'spark'),kind,.6,true);s.position.copy(at);live.push({type:'burst',s,age:0,life:kind<0?.3:.42,miss:kind<0});
  /* magic-type hits (not physical arrows or poison globs) ripple the view where they land; the page renders the shockwave */
  if(kind>=1&&kind!==5&&window.RabImpact){try{window.RabImpact(at);}catch(e){}}
  /* controller haptics on a landed hit (miss = no rumble); magic lands harder. Games fire RabRumble.crit() for power blows. */
  if(kind>=0&&window.RabRumble){try{const mag=(kind>=1&&kind!==5);window.RabRumble(mag?.65:.45,mag?.4:.2,mag?150:90);}catch(e){}}}
 function float(at,text,color){const e=document.createElement('div');e.className='rabfx-num';e.textContent=text;e.style.color=color||'#ffd860';layer.appendChild(e);
  live.push({type:'num',e,at:at.clone(),age:0,life:1.0});}
 /* a dying monster sinks into the ground and fades (a copy, so the monsters that share its picture don't fade too) */
 /* a struck monster shudders: its picture shakes from side to side for a moment (its own anchor, so moving it is untouched) */
 function flinch(sp){if(!sp||!sp.center)return;for(const L of live)if(L.type==='flinch'&&L.t===sp){L.age=0;return;}live.push({type:'flinch',t:sp,age:0,life:.28});}
 function sink(sp){const m=sp.material.clone();m.transparent=true;m.alphaTest=0.01;const s=new THREE.Sprite(m);s.position.copy(sp.position);s.scale.copy(sp.scale);scene.add(s);
  live.push({type:'sink',s,age:0,life:.8,y0:s.position.y});}
 function hurt(){const r=o.viewRect&&o.viewRect();if(r)Object.assign(flash.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',right:'auto',bottom:'auto'});   /* over the view alone, not the buttons */
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;   /* asked for less movement: the number rising off the hero says enough */
  const small=matchMedia('(pointer:coarse)').matches&&Math.min(innerWidth,innerHeight)<=500;flash.style.background=small?'radial-gradient(ellipse at center,transparent 62%,rgba(170,0,0,.33))':'radial-gradient(ellipse at center,transparent 40%,rgba(170,0,0,.55))';   /* on a phone the edges alone, and faint */
  if(flash.animate)flash.animate([{opacity:1},{opacity:0}],{duration:450});}
 /* the monster being aimed at: a ring at its feet and its health above it */
 let ring=null,aimAt=null,aimHp=0;
 function aim(sp,frac,name,far){aimAt=sp;aimHp=frac;bar.querySelector('b').textContent=name||'';
  /* the ring lies flat on the ground and is drawn after the ground but before the monsters (first of the see-through things) without marking depth, so a monster always
     covers it (never the other way round) while walls in front still hide it */
  if(!ring){const mat=new THREE.MeshBasicMaterial({map:texOf(6),alphaTest:.4,transparent:true,fog:false,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
   ring=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);ring.rotation.x=-Math.PI/2;ring.renderOrder=-1;scene.add(ring);
   pic('hud/ring-gold',p=>{mat.map=p.t;mat.needsUpdate=true;});}
  ring.material.color.set(far?0x6a6a72:0xffffff);ring.material.opacity=far?.5:1;}   /* bright: in reach; dull: not yet */
 function crosshair(on,hot){cross.style.display=on?'block':'none';cross.classList.toggle('on',!!hot);}
 function update(dt){const r=o.viewRect();cross.style.left=(r.x+r.w/2)+'px';cross.style.top=(r.y+r.h/2)+'px';
  if(aimAt&&aimAt.visible){const sp=aimAt,A=sp.userData&&sp.userData.anim,base=A&&typeof A.base==='number'?A.base:sp.position.y-sp.scale.y/2;   /* the ground, even under a flyer */ring.visible=true;ring.position.set(sp.position.x,base+.03,sp.position.z);const k=Math.max(.9,Math.min(2.6,sp.scale.x*1.25));ring.scale.set(k,k,1);
   const top=screen(sp.position.clone().setY(sp.position.y+sp.scale.y/2));if(top.behind)bar.style.display='none';else{bar.style.display='block';bar.style.left=top.x+'px';bar.style.top=(top.y-26)+'px';bar.querySelector('i').style.backgroundSize=Math.round(aimHp*100)+'% 100%';}}
  else{if(ring)ring.visible=false;bar.style.display='none';}
  for(let i=live.length-1;i>=0;i--){const L=live[i];L.age+=dt;let done=false;
   if(L.type==='shot'){const obj=L.mesh||L.s;const to=L.to();if(!to){done=true;}else{const d=to.clone().sub(obj.position),len=d.length(),step=L.speed*dt;
     if(len<=step+.2){done=true;if(L.onHit)L.onHit();}else{obj.position.addScaledVector(d,step/len);
      if(L.mesh){   /* real 3D: turn +Z to face the way it is travelling, then spin on its own axis */
       (L.dir=L.dir||new THREE.Vector3()).copy(d).multiplyScalar(1/len);
       (L.q=L.q||new THREE.Quaternion()).setFromUnitVectors(FWD,L.dir);L.mesh.quaternion.copy(L.q);
       if(L.spin)L.mesh.rotateZ(L.spin*dt);}
      else{const a=screen(obj.position),b=screen(to),sd=Math.hypot(b.x-a.x,b.y-a.y);obj.material.rotation=-Math.atan2(b.y-a.y,b.x-a.x);
       /* flying almost straight at or away from you: seen end on, so it shortens (and turns upright for no one) */
       if(!L.bw){L.bw=obj.scale.x;L.bh=obj.scale.y;}const st=Math.max(.3,Math.min(1,sd/90));if(st<.6)obj.material.rotation=0;obj.scale.set(Math.max(L.bh,L.bw*st),L.bh,1);}}}
    if(L.age>6)done=true;}
   else if(L.type==='burst'){const t=L.age/L.life,k=(L.miss?.4:.6)+t*(L.miss?.5:1.3),r=L.s.userData.r||1;L.s.scale.set(r<1?k:k/r,r<1?k*r:k,1);L.s.material.opacity=1-t;done=t>=1;}
   else if(L.type==='num'){const t=L.age/L.life,p=screen(L.at);L.e.style.left=p.x+'px';L.e.style.top=(p.y-t*40)+'px';L.e.style.opacity=String(1-t*t);L.e.style.display=p.behind?'none':'block';done=t>=1;}
   else if(L.type==='flinch'){const t=L.age/L.life;done=t>=1;L.t.center.x=done?.5:.5+Math.sin(L.age*70)*.07*(1-t);}
   else if(L.type==='sink'){const t=L.age/L.life;L.s.position.y=L.y0-t*L.s.scale.y*.8;L.s.material.opacity=1-t;done=t>=1;}
   if(done){if(L.mesh)scene.remove(L.mesh);   /* mesh geometry/materials are shared templates: remove, never dispose */
    if(L.s){scene.remove(L.s);L.s.material.dispose();}if(L.e)L.e.remove();live.splice(i,1);}}}
 function clear(){for(const L of live){if(L.type==='flinch')L.t.center.x=.5;if(L.mesh)scene.remove(L.mesh);if(L.s){scene.remove(L.s);L.s.material.dispose();}if(L.e)L.e.remove();}live.length=0;aimAt=null;if(ring)ring.visible=false;bar.style.display='none';}
 return {shot,burst,float,flinch,sink,hurt,aim,crosshair,update,clear};}
window.RabFX={create,COL};
})();
