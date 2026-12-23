/* Rabblings engine: Quarantine's fighting. Our own code.
   Space fires the hood machine guns (two streams from the headlights) while there are bullets. Bullets hit people
   (who fall) and vehicles (which lose hit points, then blow up and leave a wreck). Hostile vehicles come for the
   cab, shoot when it is in front of them and ram it; their bullets and knocks take armour. At no armour the cab is
   destroyed. Enemy kinds, with their speed, gun and hit points, are the 21 records of the player's ENEMY.ENC
   (five numbers each), matched to the program's list of vehicle pictures. */
(function(root){
'use strict';
const SQ=8,U=64;
/* ENEMY.ENC: three spawn lists ending with 99, then a byte per kind, then 21 records of five numbers */
function readEnemies(b){const v=[];for(let i=0;i+1<b.length;i+=2){let x=b[i]|b[i+1]<<8;if(x>32767)x-=65536;v.push(x);}
  let i=0;const lists=[];for(let k=0;k<3;k++){const l=[];while(i<v.length&&v[i]!==99)l.push(v[i++]);i++;lists.push(l);}
  const kinds=[];for(let k=0;k<21;k++){const o=70+k*5;kinds.push({speed:v[o],gun:v[o+1],hp:v[o+2],size:v[o+3],worth:v[o+4]});}
  return {lists,kinds};}
const RULES={fireEvery:0.09,bulletSpeed:40,bulletLife:1.0,bulletDamage:1,enemyBulletDamage:2,enemyFireEvery:1.1,
  enemySight:7,enemyShootRange:4,ramDamage:6,pedHit:0.45,carHit:0.9,maxEnemies:3,spawnEvery:12};
function Combat(THREE,D,things,{sheets,enemies,fx,rand=Math.random,sound=()=>{},say=()=>{}}){
  const group=new THREE.Group(),bullets=[],booms=[],cache=new Map();
  const texOf=pic=>{let t=cache.get(pic);if(!t){t=root.QWORLD.texFrom(THREE,pic.w,pic.h,pic.px,D.pal,true);cache.set(pic,t);}return t;};
  const sprite=()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({alphaTest:.5}));group.add(s);return s;};
  const show=(s,pic,x,y,z,k=1)=>{if(!pic){s.visible=false;return;}s.visible=true;const t=texOf(pic);if(s.material.map!==t){s.material.map=t;s.material.needsUpdate=true;}s.scale.set(pic.w/U*k,pic.h/U*k,1);s.position.set(x,y+pic.h/U*k/2,z);};
  let fireT=0,spawnT=4;const st={hits:0,destroyed:0};
  function fire(P,from,dir,owner,dmg){const b={x:from.x,z:from.z,y:from.y,vx:Math.sin(dir)*RULES.bulletSpeed,vz:Math.cos(dir)*RULES.bulletSpeed,life:RULES.bulletLife,owner,dmg,s:sprite()};bullets.push(b);return b;}
  function boom(x,z,y,wreck){booms.push({x,z,y,t:0,wreck,s:sprite()});sound(rand()<.5?'EXPLO1':'EXPLO2');}
  function spawnEnemy(P){const list=enemies.lists[0];if(!list.length)return;const kind=list[Math.floor(rand()*list.length)]%enemies.kinds.length;
    const sh=sheets[kind];if(!sh)return;const s=things.spot(P.x-Math.sin(P.yaw)*7*SQ,P.z-Math.cos(P.yaw)*7*SQ,0,3);if(!s)return;
    const t=things.add('enemy',s[0],s[1]);t.sheet=sh;t.kindNo=kind;t.rec=enemies.kinds[kind];t.hp=Math.max(3,t.rec.hp);t.speed=Math.max(1.5,t.rec.speed/10);t.fireT=rand();}
  function tick(dt,P,G,keys){
    /* the cab's guns */
    fireT-=dt;if(keys.Space&&fireT<=0&&G.ammo>0){fireT=RULES.fireEvery;const dir=Math.atan2(-Math.sin(P.yaw),-Math.cos(P.yaw)),side=0.25;
      for(const k of [-1,1]){const ox=Math.cos(P.yaw)*side*k,oz=-Math.sin(P.yaw)*side*k;fire(P,{x:P.x+ox,z:P.z+oz,y:P.y-0.08},dir,'cab',RULES.bulletDamage);}
      G.ammo=Math.max(0,G.ammo-1);sound('HOODGUN');}
    /* enemies: chase, shoot, ram */
    spawnT-=dt;if(spawnT<=0){spawnT=RULES.spawnEvery;if(things.list.filter(t=>t.kind==='enemy'&&t.state!=='dead').length<RULES.maxEnemies)spawnEnemy(P);}
    for(const t of things.list){if(t.kind!=='enemy'||t.state==='dead')continue;const dx=P.x-t.x,dz=P.z-t.z,d=Math.hypot(dx,dz);
      if(d<RULES.enemySight*SQ){t.chase=true;const want=Math.atan2(dx,dz);t.heading=want;
        const nx=t.x+Math.sin(want)*t.speed*dt,nz=t.z+Math.cos(want)*t.speed*dt,pr={x:nx,z:nz};if(!D.pushOut(pr,0.6,0,0.4)){t.x=nx;t.z=nz;}
        t.fireT-=dt;if(t.fireT<=0&&d<RULES.enemyShootRange*SQ&&t.rec.gun>0){t.fireT=RULES.enemyFireEvery;fire(P,{x:t.x,z:t.z,y:t.y+0.2},want,'enemy',RULES.enemyBulletDamage);}
        if(d<1.0){G.armour=Math.max(0,G.armour-RULES.ramDamage*dt*4);P.vel*=0.9;}}
      else t.chase=false;}
    /* bullets */
    for(const b of bullets){b.life-=dt;if(b.life<=0)continue;const steps=3;for(let k=0;k<steps&&b.life>0;k++){b.x+=b.vx*dt/steps;b.z+=b.vz*dt/steps;
        if(D.pushOut({x:b.x,z:b.z},0.05,b.y-0.05,b.y+0.05)){b.life=0;sound('RICOCHET');break;}
        if(b.owner==='cab'){for(const t of things.list){if(t.state==='dead'||t.state==='ride')continue;const r=t.kind==='ped'?RULES.pedHit:RULES.carHit;
            if(Math.hypot(t.x-b.x,t.z-b.z)<r){b.life=0;st.hits++;
              if(t.kind==='ped'){t.state='dead';t.dead=0;sound(['AARGH1','AARGH2','AARGH3'][Math.floor(rand()*3)]);}
              else{t.hp=(t.hp===undefined?4:t.hp)-b.dmg;sound('IMPACT');if(t.hp<=0){t.state='dead';t.dead=0;t.wreck=true;boom(t.x,t.z,t.y,true);st.destroyed++;if(t.kind==='enemy'&&t.rec){G.money+=Math.max(0,t.rec.worth|0);say('ENEMY DESTROYED +$'+(t.rec.worth|0));}}}
              break;}}}
        else if(Math.hypot(P.x-b.x,P.z-b.z)<0.5){b.life=0;G.armour=Math.max(0,G.armour-b.dmg);G.hurt=0.25;sound('IMPACT');}}}
    for(let i=bullets.length-1;i>=0;i--)if(bullets[i].life<=0){group.remove(bullets[i].s);bullets.splice(i,1);}
    for(const e of booms)e.t+=dt;for(let i=booms.length-1;i>=0;i--)if(booms[i].t>40){group.remove(booms[i].s);booms.splice(i,1);}}
  function draw(cam){for(const b of bullets)show(b.s,fx.tracer&&fx.tracer[b.owner==='cab'?0:1],b.x,b.y-0.05,b.z,0.6);
    for(const e of booms){const f=Math.floor(e.t*14);show(e.s,fx.explo&&(f<12?fx.explo[f]:(e.wreck?fx.explo[12]:null)),e.x,e.y,e.z);}}
  return {group,tick,draw,st,RULES,bullets,booms};}
const api={Combat,readEnemies,RULES};
if(typeof module!=='undefined')module.exports=api;else root.QCOMBAT=api;
})(typeof window!=='undefined'?window:globalThis);
