/* Doom in the Rabblings engine: fighting. Our own code. The numbers (health, speed, pain chance, damage, which sprite
   frames and sounds) are the game's, from rulesets/doom/monsters.yaml; how monsters decide what to do, from moment
   to moment, is ours until it is compared with the original in DOSBox (see ORIGINAL-VS-OURS.md).

     const C = DoomCombat.create(ctx)   ctx: {info, level, P, ST, sprites, rules, monsters, weapons, sfx, spawn(type, x, y), hurtView(n), skill}
     C.tick(dt)                 monsters, missiles, the weapon
     C.trigger(on)              the fire button held or let go
     C.weaponPicture()          -> [lump name, flash lump name or null, bob allowed]
     C.dead                     the player has died (use restarts the map) */
(function(root){
'use strict';
const TIC=1/35,rnd=n=>Math.floor(Math.random()*n),roll=d=>d?d[0]*(1+rnd(d[1])):0;

function create(ctx){const {info,level,P,ST,sprites}=ctx,GROUND=(root.RabGround||require('../lib/ground.js')).rooms(level),M=ctx.monsters,W=ctx.weapons,lines=info.map.lines,V=info.map.vertices;
  const mons=[],missiles=[],fx=[];let held=false,wt=0,wf=-1,flash=0,refire=0,dead=false;
  for(const o of sprites){const m=M.get(o.t.type);if(o.d.kind==='monster'&&m){o.m=m;o.hp=o.d.health||20;o.state='idle';o.st=0;o.cur=null;mons.push(o);}
    else if(o.d.kind==='barrel'){o.hp=o.d.health||20;o.state='idle';o.barrel=true;mons.push(o);}}

  /* ---------- lines, sight and movement ---------- */
  const opening=l=>{if(l.back<0)return null;const a=level.heights(info.map.sides[l.front].sector),b=level.heights(info.map.sides[l.back].sector);return {floor:Math.max(a.floor,b.floor),ceil:Math.min(a.ceil,b.ceil)};};
  const cross=(ax,ay,bx,by,cx,cy,dx,dy)=>{const r=(bx-ax)*(dy-cy)-(by-ay)*(dx-cx);if(!r)return null;const t=((cx-ax)*(dy-cy)-(cy-ay)*(dx-cx))/r,u=((cx-ax)*(by-ay)-(cy-ay)*(bx-ax))/r;return t>=0&&t<=1&&u>=0&&u<=1?t:null;};
  /* the nearest wall a straight path from (ax, ay, az) to (bx, by, bz) meets, as a fraction of the way (1 if none) */
  function wallHit(ax,ay,az,bx,by,bz){let best=1;for(const l of lines){const p=V[l.v1],q=V[l.v2],t=cross(ax,ay,bx,by,p.x,p.y,q.x,q.y);if(t===null||t>=best)continue;
      const o=opening(l),z=az+(bz-az)*t;if(!o||z<o.floor||z>o.ceil||o.ceil-o.floor<=0)best=t;}return best;}
  const sees=(o)=>wallHit(o.t.x,o.t.y,zOf(o)+(o.d.height||56)*.75,P.x,P.y,P.z+41)>=1;
  const zOf=o=>{const s=level.sectorAt(o.t.x,o.t.y);return s>=0?(o.d.float?Math.max(level.heights(s).floor,Math.min(o.z!=null?o.z:level.heights(s).floor+40,level.heights(s).ceil-(o.d.height||56))):level.heights(s).floor):0;};
  /* the ground under a monster is asked through the engine's shared ground (lib/ground.js): a step of 24 up or down, and room for its height */
  function canStand(o,x,y){const r=o.d.radius||20,tall=o.d.height||56;if(level.sectorAt(x,y)<0)return false;const here=level.heights(level.sectorAt(o.t.x,o.t.y));
    if(!GROUND.canStand(x,y,o.d.float?{head:tall}:{z:here.floor,climb:24,drop:24,head:tall,cross:false}))return false;
    for(const l of lines){const p=V[l.v1],q=V[l.v2],dx=q.x-p.x,dy=q.y-p.y,L2=dx*dx+dy*dy;if(!L2)continue;let t=((x-p.x)*dx+(y-p.y)*dy)/L2;t=Math.max(0,Math.min(1,t));
      if(Math.hypot(x-(p.x+t*dx),y-(p.y+t*dy))>=r)continue;if(l.back<0||(l.flags&3))return false;const op=opening(l);if(!o.d.float&&(op.floor-here.floor>24||op.ceil-op.floor<(o.d.height||56)))return false;}
    for(const k of mons)if(k!==o&&k.state!=='dead'&&!k.gone&&Math.hypot(k.t.x-x,k.t.y-y)<r+(k.d.radius||20))return false;
    if(Math.hypot(P.x-x,P.y-y)<r+16)return false;return true;}

  /* ---------- the player getting hurt ---------- */
  function hurtPlayer(n){if(dead||n<=0)return;if(ST.god||(ST.powers&&ST.powers.invulnerable>0))return;let a=0;const k=ctx.rules.armor_absorb[ST.aclass===2?'blue':'green'];if(ST.armor>0&&k){a=Math.min(ST.armor,Math.floor(n/k));ST.armor-=a;if(!ST.armor)ST.aclass=0;}
    ST.health-=n-a;ST.pal=Math.min(8,1+Math.floor(n/8));ST.palT=.35;ST.ouch=.6;
    if(ST.health<=0){ST.health=0;dead=true;ctx.sfx('PLDETH');}else ctx.sfx('PLPAIN');}

  /* ---------- monsters and barrels getting hurt ---------- */
  function hurt(o,n,by){if(o.state==='dead'||n<=0)return;o.hp-=n;
    if(o.hp<=0){if(o.barrel){explode(o);return;}o.state='dead';o.st=0;const gib=o.m.gib&&o.hp<-(o.d.health||20);o.anim=gib?o.m.gib:o.m.die;o.ai=0;o.cur=o.anim[0];
      ctx.sfx(gib?'SLOP':o.m.sounds.die);ST.kills++;if(o.m.drop)ctx.spawn(o.m.drop,o.t.x,o.t.y,true);return;}
    if(o.barrel)return;if(o.state==='idle')wake(o);if(rnd(256)<o.m.pain){o.state='pain';o.st=0;o.cur=o.m.flinch[0];ctx.sfx(o.m.sounds.pain);}}
  function explode(o){o.state='dead';o.anim='CDE';o.F2=o.F;o.ai=0;o.cur='C';o.boom=true;ctx.sfx('BAREXP');blast(o.t.x,o.t.y,128,o);}
  /* damage falls off with distance from the centre of a blast: 128 at the middle, none at 128 units (the game's rule for barrels and rockets) */
  function blast(x,y,power,src){const d=Math.hypot(P.x-x,P.y-y)-16;if(d<power)hurtPlayer(Math.floor(power-Math.max(0,d)));
    for(const k of mons){if(k===src||k.state==='dead')continue;const e=Math.hypot(k.t.x-x,k.t.y-y)-(k.d.radius||20);if(e<power&&!(k.t.type===16||k.t.type===7))hurt(k,Math.floor(power-Math.max(0,e)),src);}}
  function wake(o){if(o.state!=='idle')return;o.state='chase';o.st=0;if(o.m.sounds.see)ctx.sfx(o.m.sounds.see);}

  /* ---------- the player's weapon ---------- */
  function shootRay(angle,dmgDice,mult){const R=2048,x2=P.x+Math.cos(angle)*R,y2=P.y+Math.sin(angle)*R,eye=P.z+32;
    let wall=wallHit(P.x,P.y,eye,x2,y2,eye),best=null,bt=wall;
    for(const k of mons){if(k.state==='dead'||k.gone)continue;const dx=k.t.x-P.x,dy=k.t.y-P.y,along=(dx*Math.cos(angle)+dy*Math.sin(angle))/R;if(along<=0||along>=bt)continue;
      const off=Math.abs(-dx*Math.sin(angle)+dy*Math.cos(angle));if(off<(k.d.radius||20)){bt=along;best=k;}}
    const hx=P.x+Math.cos(angle)*R*bt,hy=P.y+Math.sin(angle)*R*bt;
    if(best){hurt(best,(mult||1)*roll(dmgDice),'player');if(!best.barrel)ctx.puff('BLUD',hx,hy,eye);else ctx.puff('PUFF',hx,hy,eye);}
    else if(bt<1)ctx.puff('PUFF',P.x+Math.cos(angle)*(R*bt-4),P.y+Math.sin(angle)*(R*bt-4),eye);
    return best;}
  function fireWeapon(){const w=W[ST.weapon];if(!w)return false;
    if(w.ammo&&ST.ammo[w.ammo]<w.use){const order=['plasma','supershotgun','chaingun','shotgun','pistol','chainsaw','fist'];ST.weapon=order.find(k=>ST.weapons.has(k)&&(!W[k].ammo||ST.ammo[W[k].ammo]>=W[k].use))||'fist';return false;}
    if(w.ammo)ST.ammo[w.ammo]-=w.use;ctx.sfx(w.sound);if(w.flash)flash=.12;
    for(const k of mons)if(k.state==='idle'&&!k.barrel&&Math.hypot(k.t.x-P.x,k.t.y-P.y)<1200)wake(k);   /* (ours) how far the noise of a shot carries */
    if(w.melee){const a=P.yaw,dx=Math.cos(a),dy=Math.sin(a);let best=null,bd=80;for(const k of mons){if(k.state==='dead')continue;const ex=k.t.x-P.x,ey=k.t.y-P.y,al=ex*dx+ey*dy,off=Math.abs(-ex*dy+ey*dx);if(al>0&&al<bd&&off<(k.d.radius||20)+8){bd=al;best=k;}}
      if(best)hurt(best,roll(w.melee.damage)*(ST.berserk&&ST.weapon==='fist'?10:1),'player');return true;}
    if(w.missile){launch(P.x+Math.cos(P.yaw)*20,P.y+Math.sin(P.yaw)*20,P.z+32,P.yaw,0,w.missile,'player');return true;}
    const spread=ST.weapon==='supershotgun'?.2:ST.weapon==='shotgun'||refire>0?.098:0;
    for(let i=0;i<w.bullets;i++)shootRay(P.yaw+(Math.random()-Math.random())*spread,w.damage,1);
    return true;}

  /* ---------- missiles ---------- */
  function launch(x,y,z,angle,pitch,m,from){missiles.push({x,y,z,dx:Math.cos(angle)*m.speed*35,dy:Math.sin(angle)*m.speed*35,dz:pitch*m.speed*35,m,from,t:0,boom:0,sprite:ctx.missileSprite(m.sprite)});}
  function stepMissiles(dt){for(const s of missiles.slice()){if(s.boom){s.boom-=dt;if(s.boom<=0){ctx.dropSprite(s.sprite);missiles.splice(missiles.indexOf(s),1);}else ctx.showMissile(s,true);continue;}
    const nx=s.x+s.dx*dt,ny=s.y+s.dy*dt,nz=s.z+s.dz*dt;const t=wallHit(s.x,s.y,s.z,nx,ny,nz);let hitThing=null;
    if(s.from!=='player'&&Math.hypot(P.x-nx,P.y-ny)<16+8&&nz>P.z-8&&nz<P.z+64)hitThing='player';
    else for(const k of mons){if(k===s.from||k.state==='dead')continue;if(Math.hypot(k.t.x-nx,k.t.y-ny)<(k.d.radius||20)+8){hitThing=k;break;}}
    const sec=level.sectorAt(nx,ny),h=sec>=0?level.heights(sec):null;
    if(hitThing||t<1||!h||nz<h.floor||nz>h.ceil){if(t<1){s.x+=(nx-s.x)*t*.9;s.y+=(ny-s.y)*t*.9;}else{s.x=nx;s.y=ny;}s.boom=.35;ctx.sfx(s.m.hit||'FIRXPL');
      const dmg=roll(s.m.damage);if(hitThing==='player')hurtPlayer(dmg);else if(hitThing)hurt(hitThing,dmg,s.from);
      if(s.m.sprite==='MISL')blast(s.x,s.y,128,hitThing||null);continue;}
    s.x=nx;s.y=ny;s.z=nz;s.t+=dt;ctx.showMissile(s,false);}}

  /* ---------- monsters thinking (ours: the timing between steps, how often they attack) ---------- */
  function think(o,dt){const m=o.m;o.st+=dt;
    if(o.state==='dead'){o.ai=(o.ai||0)+dt;const k=Math.min(o.anim.length-1,Math.floor(o.ai/(5*TIC)));o.cur=o.anim[k];if(o.boom&&k>=o.anim.length-1&&o.ai>.6)o.gone=true;return;}
    if(o.barrel)return;
    if(o.state==='idle'){if(o.st>.3){o.st=0;const d=Math.hypot(P.x-o.t.x,P.y-o.t.y);const a=Math.atan2(P.y-o.t.y,P.x-o.t.x)-o.angle*Math.PI/180,front=Math.cos(a)>0||d<64;
        if(front&&d<2048&&sees(o))wake(o);}o.cur=null;return;}
    if(o.state==='pain'){o.cur=m.flinch[Math.min(m.flinch.length-1,Math.floor(o.st/(3*TIC)))];if(o.st>6*TIC){o.state='chase';o.st=0;}return;}
    if(o.state==='attack'){const n=m.attack.length,per=(m.hitscan&&m.hitscan.rapid||m.missile&&m.missile.rapid)?4*TIC:8*TIC,k=Math.floor(o.st/per);o.cur=m.attack[Math.min(n-1,k)];
      o.angle=Math.atan2(P.y-o.t.y,P.x-o.t.x)*180/Math.PI;
      const fireAt=n>1?n-1:0;if(!o.fired&&k>=fireAt){o.fired=true;attack(o);}
      if(o.st>per*n+.1){o.state='chase';o.st=0;o.fired=false;}return;}
    /* chasing: step towards the player, or round what is in the way */
    o.walkT=(o.walkT||0)+dt;o.cur=m.walk[Math.floor(o.walkT/(4*TIC))%m.walk.length];if(o.st>8&&rnd(256)<3)ctx.sfx(m.sounds.act);
    const d=Math.hypot(P.x-o.t.x,P.y-o.t.y),see=o.seeT===undefined||(o.seeT-=dt)<0?(o.seeT=.25,o.saw=sees(o)):o.saw;
    if(see&&!dead){const melee=(m.melee||m.charge)&&d<64+(o.d.radius||20);const chance=melee?1:Math.max(.05,1-d/1600)*(m.missile||m.hitscan||m.charge?1:0);
      if(melee||Math.random()<chance*dt*1.2){o.state='attack';o.st=0;o.fired=false;return;}}
    const sp=m.speed*35/4*dt;let ang=o.dir!==undefined&&o.dirT>0?o.dir:Math.round(Math.atan2(P.y-o.t.y,P.x-o.t.x)/(Math.PI/4))*Math.PI/4;o.dirT=(o.dirT||0)-dt;
    let nx=o.t.x+Math.cos(ang)*sp,ny=o.t.y+Math.sin(ang)*sp;
    if(!canStand(o,nx,ny)){for(const turn of [1,-1,2,-2,3,-3]){const a2=ang+turn*Math.PI/4;const x2=o.t.x+Math.cos(a2)*sp,y2=o.t.y+Math.sin(a2)*sp;if(canStand(o,x2,y2)){ang=a2;nx=x2;ny=y2;o.dir=a2;o.dirT=.5+Math.random();break;}}}
    if(canStand(o,nx,ny)){o.t.x=nx;o.t.y=ny;const s=level.sectorAt(nx,ny);if(s>=0)o.sector=s;o.angle=ang*180/Math.PI;}}
  function attack(o){const m=o.m,d=Math.hypot(P.x-o.t.x,P.y-o.t.y),a=Math.atan2(P.y-o.t.y,P.x-o.t.x),z=zOf(o)+32;ctx.sfx(m.sounds.shot);
    if((m.melee||m.charge)&&d<64+(o.d.radius||20)){hurtPlayer(roll((m.melee||m.charge).damage));return;}
    if(m.charge){o.t.x+=Math.cos(a)*Math.min(d-30,m.charge.speed*8);o.t.y+=Math.sin(a)*Math.min(d-30,m.charge.speed*8);if(Math.hypot(P.x-o.t.x,P.y-o.t.y)<60)hurtPlayer(roll(m.charge.damage));return;}
    if(m.hitscan){for(let i=0;i<m.hitscan.bullets;i++){const off=(Math.random()-Math.random())*.39,miss=Math.abs(Math.sin(off)*d);if(miss<16&&sees(o))hurtPlayer(roll(m.hitscan.damage));}return;}
    if(m.missile){const pitch=((P.z+32)-z)/Math.max(1,d);launch(o.t.x+Math.cos(a)*((o.d.radius||20)+4),o.t.y+Math.sin(a)*((o.d.radius||20)+4),z,a,pitch,m.missile,o);
      if(m.missile.pair)launch(o.t.x+Math.cos(a+.3)*30,o.t.y+Math.sin(a+.3)*30,z,a+.08,pitch,m.missile,o);return;}
    if(m.flame&&sees(o)){hurtPlayer(m.flame.damage);hurtPlayer(Math.floor(m.flame.blast/3));return;}
    if(m.spawns)ctx.spawn(m.spawns,o.t.x+Math.cos(a)*48,o.t.y+Math.sin(a)*48,false);}

  return {
    tick(dt){if(!dead){refire=Math.max(0,refire-dt);const w=W[ST.weapon];wt+=dt;flash=Math.max(0,flash-dt);
        if(wf>=0){if(wt>=1/w.rate){wf=-1;wt=0;}}if(wf<0&&held&&!ST.switching){if(fireWeapon()){wf=0;wt=0;refire=.3;}}}
      for(const o of mons)think(o,dt);stepMissiles(dt);
      if(dead){P.z=Math.max(P.z-dt*60,level.heights(Math.max(0,level.sectorAt(P.x,P.y))).floor-28);}},
    trigger(on){held=!!on;},
    weaponPicture(){const w=W[ST.weapon];if(!w)return ['PISGA0',null];let f=w.ready[0];
      if(wf>=0){const k=Math.min(w.fire.length-1,Math.floor(wt*w.rate*w.fire.length));f=w.fire[k];}else if(w.ready.length>1)f=w.ready[Math.floor(performance.now()/120)%w.ready.length];
      const fl=flash>0&&w.flash?(w.flash+(w.flash_frames?w.flash_frames[0]:'A')+'0'):null;return [w.sprite+f+'0',fl,wf<0];},
    get dead(){return dead;},
    get firing(){return wf>=0;},
    /* for tests: what a straight shot along this angle meets first */
    ray(angle){const R=2048,x2=P.x+Math.cos(angle)*R,y2=P.y+Math.sin(angle)*R,eye=P.z+32;let best=1,line=-1;
      lines.forEach((l,i)=>{const p=V[l.v1],q=V[l.v2],t=cross(P.x,P.y,x2,y2,p.x,p.y,q.x,q.y);if(t===null||t>=best)return;const o=opening(l);if(!o||eye<o.floor||eye>o.ceil||o.ceil-o.floor<=0){best=t;line=i;}});
      return {dist:best*R,line,eye,lineInfo:line>=0?{back:lines[line].back,open:opening(lines[line])}:null};},
    mons,missiles,hurtPlayer,hurt,wake};}

const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DoomCombat=api;
})(typeof self!=='undefined'?self:this);
