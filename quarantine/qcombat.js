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
  /* special weapons (Alt picks, Ctrl fires; the manual): what each place on Weapon King's shelves does. The damage of
     each hit is the program's (GAME.ENC); how each flies, its reach and blast are ours, from the shop's words */
  const SPEC={0:{fly:'shell'},1:{fly:'shell',spread:4},2:{fly:'shell'},3:{fly:'wave',reach:14},5:{fly:'lob',blast:1.2},6:{fly:'flame',reach:2.5,every:0.08},
    7:{fly:'lob',blast:2.5,kill:true},8:{fly:'beam'},10:{fly:'missile'},11:{fly:'missile',seek:true},12:{fly:'missile',bombs:8},13:{fly:'missile',split:3},
    15:{fly:'mine'},16:{fly:'mine',kill:true},17:{fly:'mine'},18:{fly:'mine',roll:true},20:{fly:'saw',every:0.25},21:{fly:'charge',kill:true}};
  /* each weapon's sound, by the VOC names on the CD (the shop's names for them: Punisher, Shocker, Fire Belcher...) */
  const VOICE={0:'PUNISHER',1:'SHOTGUN',2:'PUNISHER',3:'SHOCKER',5:'FIREBELC',6:'FLAMTHRO',7:'CANMAN',8:'SPINNER',10:'EXPLO2',11:'EXPLO2',12:'EXPLO2',13:'EXPLO2',15:'DEVASTAT',16:'DEVASTAT',17:'STAMP',18:'STAMP',20:'THRASHER',21:'THRASHIT'};
  let specT=0,altWas=false;const mines=[];
  function owned(G,goods){return (G.owned||[]).filter(k=>k<25&&SPEC[k]&&((G.ammoOf||{})[k]|0)>0);}
  function special(dt,P,G,keys,goods){const list=owned(G,goods);
    if(keys.AltLeft||keys.AltRight){if(!altWas&&list.length){const i=list.indexOf(G.special);G.special=list[(i+1)%list.length];sound('CLICKER');}altWas=true;}else altWas=false;
    if(!list.includes(G.special))G.special=list[0]??null;
    specT-=dt;const k=G.special;if(k==null||!(keys.ControlLeft||keys.ControlRight)||specT>0)return;const S=SPEC[k],it=(goods||[]).find(g=>g.slot===k)||{damage:1};
    specT=S.every||0.6;G.ammoOf[k]--;const dir=Math.atan2(-Math.sin(P.yaw),-Math.cos(P.yaw)),dmg=it.damage||(S.kill?999:1);
    const shoot=(a,o)=>Object.assign(fire(P,{x:P.x,z:P.z,y:P.y-0.05},a,'cab',dmg),o||{});
    if(S.fly==='shell'||S.fly==='beam'){const n=S.spread||1;for(let i=0;i<n;i++)shoot(dir+(n>1?(i-(n-1)/2)*0.06:0),{kind:'shell'});sound(VOICE[k]);}
    else if(S.fly==='missile'){const b=shoot(dir,{kind:'missile',seek:S.seek,bombs:S.bombs,split:S.split});b.vx*=0.6;b.vz*=0.6;b.life=3;sound(VOICE[k]);}
    else if(S.fly==='lob'){const b=shoot(dir,{kind:'lob',blast:S.blast,kill:S.kill});b.vx*=0.4;b.vz*=0.4;b.life=1.2;sound(VOICE[k]);}
    else if(S.fly==='flame'){const b=shoot(dir,{kind:'flame'});b.vx*=0.3;b.vz*=0.3;b.life=S.reach*SQ/(RULES.bulletSpeed*0.3);sound(VOICE[k]);}
    else if(S.fly==='wave'){for(const t of things.list)if(t.kind==='enemy'&&t.state!=='dead'){const d=Math.hypot(t.x-P.x,t.z-P.z);if(d<S.reach){const a=Math.atan2(t.x-P.x,t.z-P.z);t.x+=Math.sin(a)*4;t.z+=Math.cos(a)*4;}}sound(VOICE[k]);}
    else if(S.fly==='mine'){mines.push({x:P.x+Math.sin(P.yaw)*1.2,z:P.z+Math.cos(P.yaw)*1.2,dmg,kill:S.kill,roll:S.roll?{vx:-Math.sin(P.yaw)*3,vz:-Math.cos(P.yaw)*3}:null,s:sprite(),t:0});sound(VOICE[k]);}
    else if(S.fly==='saw'||S.fly==='charge'){for(const t of things.list)if(t.kind==='enemy'&&t.state!=='dead'&&Math.hypot(t.x-P.x,t.z-P.z)<1.3){hurt(t,S.kill?999:dmg,G);if(S.kill)boom(t.x,t.z,t.y,false);}sound(VOICE[k]);}}
  function hurt(t,n,G){t.hp=(t.hp===undefined?4:t.hp)-n;sound('IMPACT');if(t.hp<=0&&t.state!=='dead'){t.state='dead';t.dead=0;t.wreck=true;boom(t.x,t.z,t.y,true);st.destroyed++;if(t.kind==='enemy'&&t.rec){G.money+=Math.max(0,t.rec.worth|0);say('ENEMY DESTROYED +$'+(t.rec.worth|0));}}}
  function tick(dt,P,G,keys,goods){
    special(dt,P,G,keys,goods);
    for(const m of mines){m.t+=dt;if(m.roll){m.x+=m.roll.vx*dt;m.z+=m.roll.vz*dt;}for(const t of things.list)if(t.kind==='enemy'&&t.state!=='dead'&&Math.hypot(t.x-m.x,t.z-m.z)<1){hurt(t,m.kill?999:m.dmg,G);boom(m.x,m.z,0,false);m.gone=true;break;}if(m.t>60)m.gone=true;}
    for(let i=mines.length-1;i>=0;i--)if(mines[i].gone){group.remove(mines[i].s);mines.splice(i,1);}
    /* the cab's guns: their damage per bullet is the program's for the guns fitted (22, 33 or 50 calibre) */
    const gunDmg=((goods||[]).find(g=>g.slot===(G.gun??25))||{}).damage||RULES.bulletDamage;
    fireT-=dt;if(keys.Space&&fireT<=0&&G.ammo>0){fireT=RULES.fireEvery;const dir=Math.atan2(-Math.sin(P.yaw),-Math.cos(P.yaw)),side=0.25;
      for(const k of [-1,1]){const ox=Math.cos(P.yaw)*side*k,oz=-Math.sin(P.yaw)*side*k;fire(P,{x:P.x+ox,z:P.z+oz,y:P.y-0.08},dir,'cab',gunDmg);}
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
    for(const b of bullets){if(b.seek){let best=null,bd=60;for(const t of things.list)if(t.kind==='enemy'&&t.state!=='dead'){const d=Math.hypot(t.x-b.x,t.z-b.z);if(d<bd){bd=d;best=t;}}
        if(best){const a=Math.atan2(best.x-b.x,best.z-b.z),sp=Math.hypot(b.vx,b.vz);b.vx=Math.sin(a)*sp;b.vz=Math.cos(a)*sp;}}
      if(b.kind==='lob'&&b.life-dt<=0){for(const t of things.list)if(t.state!=='dead'&&t.kind!=='ped'&&Math.hypot(t.x-b.x,t.z-b.z)<b.blast*SQ/4)hurt(t,b.kill?999:b.dmg,G);boom(b.x,b.z,0,false);}
      b.life-=dt;if(b.life<=0)continue;const steps=3;for(let k=0;k<steps&&b.life>0;k++){b.x+=b.vx*dt/steps;b.z+=b.vz*dt/steps;
        if(D.pushOut({x:b.x,z:b.z},0.05,b.y-0.05,b.y+0.05)){b.life=0;sound('RICOCHET');break;}
        if(b.owner==='cab'){for(const t of things.list){if(t.state==='dead'||t.state==='ride')continue;const r=t.kind==='ped'?RULES.pedHit:RULES.carHit;
            if(Math.hypot(t.x-b.x,t.z-b.z)<r){b.life=0;st.hits++;
              if(t.kind==='ped'){t.state='dead';t.dead=0;sound(['AARGH1','AARGH2','AARGH3'][Math.floor(rand()*3)]);}
              else{hurt(t,b.dmg,G);if(b.kind==='missile'){boom(b.x,b.z,b.y,false);if(b.bombs)for(const u of things.list)if(u!==t&&u.kind==='enemy'&&u.state!=='dead'&&Math.hypot(u.x-b.x,u.z-b.z)<3)hurt(u,b.dmg,G);}}
              break;}}}
        else if(Math.hypot(P.x-b.x,P.z-b.z)<0.5){b.life=0;G.armour=Math.max(0,G.armour-b.dmg);G.hurt=0.25;sound('IMPACT');}}}
    for(let i=bullets.length-1;i>=0;i--)if(bullets[i].life<=0){group.remove(bullets[i].s);bullets.splice(i,1);}
    for(const e of booms)e.t+=dt;for(let i=booms.length-1;i>=0;i--)if(booms[i].t>40){group.remove(booms[i].s);booms.splice(i,1);}}
  function draw(cam){for(const b of bullets){const pic=b.kind==='missile'?(fx.missile&&fx.missile[0]):b.kind==='flame'?(fx.fire&&fx.fire[Math.floor(b.life*20)%Math.max(1,(fx.fire||[1]).length)]):b.kind==='lob'?(fx.plasma&&fx.plasma[0]):null;
      show(b.s,pic||(fx.tracer&&fx.tracer[b.owner==='cab'?0:1]),b.x,b.y-0.05,b.z,0.6);}
    for(const m of mines)show(m.s,fx.mine&&fx.mine[0],m.x,0,m.z,0.5);
    for(const e of booms){const f=Math.floor(e.t*14);show(e.s,fx.explo&&(f<12?fx.explo[f]:(e.wreck?fx.explo[12]:null)),e.x,e.y,e.z);}}
  /* a shot from the cab in any direction (the Uzi out of a side window) */
  function shootFrom(P,yaw,damage){const dir=Math.atan2(-Math.sin(yaw),-Math.cos(yaw));fire(P,{x:P.x-Math.sin(yaw)*0.3,z:P.z-Math.cos(yaw)*0.3,y:P.y-0.02},dir,'cab',damage);}
  return {group,tick,draw,st,RULES,bullets,booms,mines,SPEC,shootFrom};}
const api={Combat,readEnemies,RULES};
if(typeof module!=='undefined')module.exports=api;else root.QCOMBAT=api;
})(typeof window!=='undefined'?window:globalThis);
