/* Rabblings engine: Quarantine's people and traffic. Our own code.
   Like the DOS game, people walk the streets in the four compass directions and turn when something is in the
   way; some wave for a cab. Cars cruise the same way, faster. Everything lives near the cab: things that fall
   too far behind are moved to somewhere new ahead of it. Pictures: PED*.SPR (walking 0..15, waving 16..18,
   falling 19, run over 20..24), the vehicle sheets (nine views, 0 the front, 8 the back; the far side mirrored). */
(function(root){
'use strict';
const U=64,SQ=8;
function Things(THREE,D,sheets,{rand=Math.random}={}){
  const group=new THREE.Group(),list=[],cache=new Map();
  const texOf=(pic,flip)=>{const k=pic;let t=cache.get(k);if(!t){t=root.QWORLD.texFrom(THREE,pic.w,pic.h,pic.px,D.pal,true);cache.set(k,t);}return t;};
  /* the street is at height 0; the Underground's raised roads set D.road */
  const onGround=(x,z)=>{const g=D.groundAt(x,z,99);return g!=null&&Math.abs(g-(D.road||0))<0.05;};
  function add(kind,x,z){const sp=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.5}));group.add(sp);
    const peds=sheets.peds,cars=sheets.cars;
    const t={kind,x,z,y:0,hp:kind==='car'?4:1,dir:Math.floor(rand()*4),speed:kind==='car'?2.2+rand()*1.5:0.55+rand()*0.35,step:rand()*4,sp,state:'walk',
      sheet:kind==='car'?cars[Math.floor(rand()*cars.length)]:peds[Math.floor(rand()*peds.length)],fare:kind==='ped'&&rand()<0.12,dead:0};
    list.push(t);return t;}
  /* a place on open ground, between `near` and `far` squares from (cx,cz) */
  function spot(cx,cz,near,far){for(let k=0;k<40;k++){const a=rand()*Math.PI*2,d=(near+rand()*(far-near))*SQ,x=cx+Math.sin(a)*d,z=cz+Math.cos(a)*d;
      if(onGround(x,z)&&!D.pushOut({x,z},0.4,0,0.5))return [x,z];}return null;}
  function fill(cx,cz,nPeds,nCars){
    for(let i=list.filter(t=>t.kind==='ped').length;i<nPeds;i++){const s=spot(cx,cz,1,7);if(s)add('ped',s[0],s[1]);}
    for(let i=list.filter(t=>t.kind==='car').length;i<nCars;i++){const s=spot(cx,cz,2,9);if(s)add('car',s[0],s[1]);}}
  const DIRS=[[0,-1],[1,0],[0,1],[-1,0]];   /* north, east, south, west */
  function tick(dt,cam){
    for(const t of list){
      if(t.state==='dead'){t.dead+=dt;continue;}
      if(t.state==='wave'||t.state==='ride'||t.kind==='enemy')continue;
      const [dx,dz]=DIRS[t.dir],nx=t.x+dx*t.speed*dt,nz=t.z+dz*t.speed*dt;
      const probe={x:nx,z:nz},blocked=D.pushOut(probe,t.kind==='car'?0.6:0.3,0,0.4)||!onGround(nx+dx*0.5,nz+dz*0.5);
      if(blocked){t.dir=(t.dir+(rand()<0.5?1:3))%4;}else{t.x=nx;t.z=nz;}
      t.step+=dt*t.speed*(t.kind==='car'?1:6);
      /* now and then a person turns anyway */
      if(t.kind==='ped'&&rand()<dt*0.08)t.dir=(t.dir+(rand()<0.5?1:3))%4;}
    /* far ones move ahead of the cab */
    for(const t of list){if(t.gone)continue;const d=Math.hypot(t.x-cam.x,t.z-cam.z);if(t.kind==='enemy'&&(d>14*SQ||(t.state==='dead'&&t.dead>2))){t.gone=true;continue;}if(t.state!=='ride'&&(d>11*SQ||(t.state==='dead'&&t.dead>20))){const s=spot(cam.x-Math.sin(cam.yaw)*5*SQ,cam.z-Math.cos(cam.yaw)*5*SQ,0,6);if(s){t.x=s[0];t.z=s[1];t.state='walk';t.dead=0;t.fare=t.kind==='ped'&&rand()<0.12;}}}}
  /* the picture for each thing as the camera sees it */
  function draw(cam){
    for(const t of list){const sp=t.sp;if(t.state==='ride'||(t.wreck&&t.state==='dead')){sp.visible=false;continue;}sp.visible=true;
      let pic,flip=false;const sh=t.sheet;
      const face=t.heading!==undefined?t.heading:Math.atan2(DIRS[t.dir][0],DIRS[t.dir][1]),view=Math.atan2(cam.x-t.x,cam.z-t.z);let rel=((view-face)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;   /* 0: facing us */
      if(t.kind==='car'||t.kind==='enemy'){const k=Math.round(Math.abs(rel)/Math.PI*8);pic=sh[Math.min(8,k)];flip=rel<0;}
      else if(t.state==='dead')pic=sh[Math.min(24,20+Math.floor(t.dead*3))]||sh[20];
      else if(t.state==='wave')pic=sh[16+(Math.floor(t.step*2)%3)];
      else{const v=Math.abs(rel)<Math.PI/4?0:Math.abs(rel)>3*Math.PI/4?2:1;flip=v===1&&rel<0;pic=sh[v*4+(Math.floor(t.step)%4)]||sh[0];}
      if(!pic)continue;const tx=texOf(pic);if(sp.material.map!==tx){sp.material.map=tx;sp.material.needsUpdate=true;}
      const h=pic.h/U,w=pic.w/U;sp.scale.set(flip?-w:w,h,1);const g=D.groundAt(t.x,t.z,99);t.y=g==null?0:g;sp.position.set(t.x,t.y+h/2,t.z);}}
  function sweep(){for(let i=list.length-1;i>=0;i--)if(list[i].gone){group.remove(list[i].sp);list.splice(i,1);}}
  return {group,list,fill,tick,draw,add,spot,sweep,DIRS};}
const api={Things};
if(typeof module!=='undefined')module.exports=api;else root.QTHINGS=api;
})(typeof window!=='undefined'?window:globalThis);
