/* Rabblings Theatres of War: Earth Defence, the globe on the screen. Our own code: the Earth drawn from our own rough
   outlines (edefence/earth.js) on a canvas, lit by the sun for the hour, with the base, its radar's reach, the UFOs radar
   has seen, our craft and their tracks, and the crash sites. Cheap: one textured ball, a thin glow round it, a few sprites
   and lines.

     RabEDGlobe.create(THREE, {low}) -> G: {scene, camera, resize(w, h), update(state, rules, sel, dt), pick(x, y) -> {kind, uid} | null,
                                           focus(lat, lon), attach(element, {onPick}), dispose()}
   kinds picked: 'ufo', 'craft', 'site', 'base'. */
(function(root){
'use strict';
const E=root.RabEarth;
function landColour(lat){const a=Math.abs(lat);if(a>66)return [226,232,236];if(a>55)return [104,118,92];if(a>36)return [92,118,70];if(a>15)return [168,150,104];return [70,112,58];}
function texture(THREE,low){const W=low?1024:2048,H=W/2,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  const sea=g.createLinearGradient(0,0,0,H);sea.addColorStop(0,'#1c3550');sea.addColorStop(.5,'#1d4a6e');sea.addColorStop(1,'#1c3550');g.fillStyle=sea;g.fillRect(0,0,W,H);
  const X=l=>(l+180)/360*W,Y=l=>(90-l)/180*H;
  /* each outline filled in bands of latitude, so the land shades from ice through forest to desert */
  for(const p of E.LAND){g.save();g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(X(x),Y(y)):g.moveTo(X(x),Y(y)));g.closePath();g.clip();
    for(let lat=90;lat>-90;lat-=3){const c0=landColour(lat-1.5);g.fillStyle='rgb('+c0.join(',')+')';g.fillRect(0,Y(lat),W,H/60+1);}
    g.restore();g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(X(x),Y(y)):g.moveTo(X(x),Y(y)));g.closePath();g.strokeStyle='rgba(210,230,200,.5)';g.lineWidth=low?1:1.5;g.stroke();}
  /* a little grain, our own random numbers */
  let s=7;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};g.globalAlpha=.05;for(let i=0;i<(low?3000:9000);i++){g.fillStyle=r()<.5?'#000':'#fff';g.fillRect(r()*W,r()*H,2,2);}g.globalAlpha=1;
  /* the lines of latitude and longitude, faint */
  g.strokeStyle='rgba(180,210,230,.12)';g.lineWidth=1;for(let l=-60;l<=60;l+=30){g.beginPath();g.moveTo(0,Y(l));g.lineTo(W,Y(l));g.stroke();}
  for(let l=-180;l<180;l+=30){g.beginPath();g.moveTo(X(l),0);g.lineTo(X(l),H);g.stroke();}
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;if(THREE.sRGBEncoding)t.encoding=THREE.sRGBEncoding;return t;}
/* a small picture for a marker, drawn in code */
function icon(THREE,kind){const N=64,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');g.lineWidth=5;g.lineJoin='round';
  if(kind==='ufo'){g.fillStyle='#ff5a4a';g.strokeStyle='#ffe0d8';g.beginPath();g.moveTo(32,6);g.lineTo(58,32);g.lineTo(32,58);g.lineTo(6,32);g.closePath();g.fill();g.stroke();}
  else if(kind==='craft'){g.fillStyle='#62c4ff';g.strokeStyle='#e8f6ff';g.beginPath();g.moveTo(32,4);g.lineTo(56,56);g.lineTo(32,44);g.lineTo(8,56);g.closePath();g.fill();g.stroke();}
  else if(kind==='base'){g.fillStyle='#3fd17a';g.strokeStyle='#eafff0';g.fillRect(12,12,40,40);g.strokeRect(12,12,40,40);}
  else if(kind==='site'){g.strokeStyle='#ffb040';g.lineWidth=10;g.beginPath();g.moveTo(12,12);g.lineTo(52,52);g.moveTo(52,12);g.lineTo(12,52);g.stroke();}
  else if(kind==='sel'){g.strokeStyle='#ffe066';g.lineWidth=4;g.beginPath();g.arc(32,32,27,0,7);g.stroke();}
  const t=new THREE.CanvasTexture(c);return t;}
function create(THREE,o){o=o||{};const scene=new THREE.Scene();scene.background=new THREE.Color(0x05070c);
  const camera=new THREE.PerspectiveCamera(40,1,.01,100);let dist=3.2,yaw=0,pitch=.3,want=null;
  const sun=new THREE.DirectionalLight(0xffffff,1.25);scene.add(sun);scene.add(new THREE.AmbientLight(0x4a5c80,.28));
  const earth=new THREE.Mesh(new THREE.SphereGeometry(1,o.low?48:72,o.low?32:48),new THREE.MeshPhongMaterial({map:texture(THREE,o.low),shininess:10,specular:0x0c1218}));
  earth.rotation.y=-Math.PI/2;scene.add(earth);   /* the texture's lon -180 at u 0; turned so lon 0 faces +z, as RabEarth.vec has it */
  /* the thin glow of the air round the edge */
  const glow=new THREE.Mesh(new THREE.SphereGeometry(1.035,48,32),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:'varying vec3 vN;varying vec3 vV;void main(){vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying vec3 vN;varying vec3 vV;void main(){float k=pow(max(0.,1.-abs(dot(vN,vV))),2.)*0.;float r=1.-abs(dot(vN,vV));gl_FragColor=vec4(.3,.55,1.,1.)*pow(r,4.)*.7;}'}));
  scene.add(glow);
  const stars=(()=>{const n=900,p=new Float32Array(n*3);let s=3;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
    for(let i=0;i<n;i++){const z=r()*2-1,a=r()*6.283,q=Math.sqrt(1-z*z);p.set([q*Math.cos(a)*40,z*40,q*Math.sin(a)*40],i*3);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));return new THREE.Points(g,new THREE.PointsMaterial({color:0xaab4c8,size:1.4,sizeAttenuation:false}));})();scene.add(stars);
  const marks=new THREE.Group(),lines=new THREE.Group();scene.add(marks,lines);
  const ICON={};for(const k of ['ufo','craft','base','site','sel'])ICON[k]=new THREE.SpriteMaterial({map:icon(THREE,k),depthTest:false,sizeAttenuation:false,transparent:true});
  const pool=[];let used=0;
  function sprite(kind,lat,lon,size,uid){let s=pool[used];if(!s){s=new THREE.Sprite(ICON[kind]);s.renderOrder=5;marks.add(s);pool.push(s);}used++;
    s.material=ICON[kind];s.visible=true;const v=E.vec(lat,lon,1.004);s.position.set(v[0],v[1],v[2]);s.scale.setScalar(size);s.userData={kind,uid};return s;}
  const lineMat={radar:new THREE.LineBasicMaterial({color:0x3fd17a,transparent:true,opacity:.55}),radar2:new THREE.LineBasicMaterial({color:0x3fd17a,transparent:true,opacity:.25}),
    craft:new THREE.LineBasicMaterial({color:0x62c4ff,transparent:true,opacity:.8}),ufo:new THREE.LineBasicMaterial({color:0xff7a6a,transparent:true,opacity:.6})};
  const lp=[];let lused=0;
  function line(pts,mat,loop){let L=lp[lused];const n=pts.length;if(!L||L.userData.n<n){if(L){lines.remove(L);L.geometry.dispose();}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(Math.max(n,64)*3),3));L=new THREE.Line(g,mat);L.userData.n=Math.max(n,64);L.frustumCulled=false;lines.add(L);lp[lused]=L;}
    lused++;const a=L.geometry.attributes.position;for(let i=0;i<n;i++){const v=E.vec(pts[i].lat,pts[i].lon,1.003);a.setXYZ(i,v[0],v[1],v[2]);}
    if(loop&&n){const v=E.vec(pts[0].lat,pts[0].lon,1.003);a.setXYZ(n,v[0],v[1],v[2]);}a.needsUpdate=true;L.geometry.setDrawRange(0,n+(loop?1:0));L.material=mat;L.visible=true;return L;}
  const circle=(c,km)=>{const out=[];for(let b=0;b<360;b+=6)out.push(E.move(c,b,km));return out;};
  let t=0;
  function update(S,rules,sel,dt){t+=dt||0;used=0;lused=0;if(want){const k=1-Math.pow(.02,dt||.016);yaw+=(want.yaw-yaw)*k;pitch+=(want.pitch-pitch)*k;if(Math.abs(want.yaw-yaw)<.002&&Math.abs(want.pitch-pitch)<.002)want=null;}
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*dist,Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist);camera.lookAt(0,0,0);
    const d=root.RabEDSim.date(S),sp=E.sun(d),sv=E.vec(sp.lat,sp.lon,10);sun.position.set(sv[0],sv[1],sv[2]);
    const px=.028*(3.2/dist)**.25;
    sprite('base',S.base.lat,S.base.lon,px*.85,'base');
    const rads=S.base.radars.map(id=>rules.radars.find(r=>r.id===id)).filter(Boolean).sort((a,b)=>b.range-a.range);
    rads.forEach((r,i)=>line(circle(S.base,r.range),i?lineMat.radar2:lineMat.radar,true));
    for(const s of S.sites)sprite('site',s.lat,s.lon,px*.8,s.uid);
    for(const u of S.ufos){if(!u.detected)continue;const k=1+.18*Math.sin(t*6);sprite('ufo',u.lat,u.lon,px*k,u.uid);if(u.trail&&u.trail.length>1)line(u.trail.concat([{lat:u.lat,lon:u.lon}]),lineMat.ufo,false);}
    for(const c of S.crafts){if(c.status==='ready'||c.status==='repair'||c.status==='rearm'||c.status==='lost')continue;sprite('craft',c.lat,c.lon,px*.9,c.uid);if(c.trail&&c.trail.length)line(c.trail.concat([{lat:c.lat,lon:c.lon}]),lineMat.craft,false);}
    if(sel){const x=sel.kind==='ufo'?S.ufos.find(u=>u.uid===sel.uid):sel.kind==='site'?S.sites.find(s=>s.uid===sel.uid):sel.kind==='craft'?S.crafts.find(c=>c.uid===sel.uid):null;if(x)sprite('sel',x.lat,x.lon,px*1.7,null);}
    /* markers on the far side are hidden */
    const cv=camera.position.clone().normalize();for(let i=0;i<pool.length;i++){const s=pool[i];if(i>=used){s.visible=false;continue;}if(s.position.clone().normalize().dot(cv)<.08)s.visible=false;}
    for(let i=lused;i<lp.length;i++)lp[i].visible=false;}
  function resize(w,h){camera.aspect=w/h;camera.fov=w<h?55:40;camera.updateProjectionMatrix();}
  const ray=new THREE.Raycaster();
  function pick(x,y){ray.setFromCamera(new THREE.Vector2(x,y),camera);let best=null,bd=1e9;const v=new THREE.Vector3();
    for(const s of pool){if(!s.visible||!s.userData.kind||s.userData.uid==null)continue;v.copy(s.position).project(camera);const d=Math.hypot(v.x-x,(v.y-y)*camera.aspect>0?(v.y-y):(v.y-y));if(d<bd&&d<.06){bd=d;best=s.userData;}}
    return best?{kind:best.kind,uid:best.uid}:null;}
  function focus(lat,lon){want={yaw:Math.atan2(E.vec(lat,lon)[0],E.vec(lat,lon)[2]),pitch:Math.max(-1.3,Math.min(1.3,lat*Math.PI/180))};
    while(want.yaw-yaw>Math.PI)want.yaw-=2*Math.PI;while(yaw-want.yaw>Math.PI)want.yaw+=2*Math.PI;}
  function attach(el,cb){let down=null,moved=0;const pts=new Map();
    el.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});down={x:e.clientX,y:e.clientY};moved=0;el.setPointerCapture(e.pointerId);want=null;});
    el.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;
      if(pts.size===2){const [a,b]=[...pts.values()],d0=Math.hypot(a.x-b.x,a.y-b.y);p.x=e.clientX;p.y=e.clientY;const [c,d]=[...pts.values()],d1=Math.hypot(c.x-d.x,c.y-d.y);if(d0>0)dist=Math.max(1.4,Math.min(6,dist*d0/d1));moved=99;return;}
      const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);const k=1.6/Math.max(300,el.clientHeight)*(dist-.9);yaw-=dx*k;pitch=Math.max(-1.35,Math.min(1.35,pitch+dy*k));});
    const up=e=>{const wasTap=pts.size===1&&moved<8;pts.delete(e.pointerId);if(wasTap&&cb&&cb.onPick){const r=el.getBoundingClientRect();cb.onPick(pick((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height*2-1)));}};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',e=>pts.delete(e.pointerId));
    el.addEventListener('wheel',e=>{e.preventDefault();dist=Math.max(1.4,Math.min(6,dist*(e.deltaY>0?1.1:1/1.1)));},{passive:false});}
  return {scene,camera,update,resize,pick,focus,attach,get dist(){return dist;},set dist(v){dist=v;}};}
root.RabEDGlobe={create};
})(typeof window!=='undefined'?window:globalThis);
