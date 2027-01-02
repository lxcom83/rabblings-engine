/* BRAN (Ghost Bear's Legacy) from start to finish by a pilot made for it: GAME=folder DES=SMN00STD node mw2/compare/bran.js
   SEED, L=0..2 (difficulty), HURT=1 (its mech can be harmed; it stands still on the deck and is shot there, as in the original), V=seconds between lines, E=1 tells what happens. */
const X=require('./world.js');const R=Math.PI/180,wr=a=>((a%360)+540)%360-180,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),hyp=Math.hypot;
const V=process.env.V,hurt=process.env.HURT;const s=X.go('BRANSCN1',{design:process.env.DES||'STM01STD',unhurt:!hurt,seed:+process.env.SEED||5,level:+(process.env.L||1)}),G=s.ground,p=s.player,O=s.orders;
const t=()=>s.time/182,ord=i=>O.mine.list.find(e=>e.i===i).state;let next=0;const st={};
function ctl(x,z,tol,max,fwdOnly){const d=hyp(x-p.x/100,z-p.z/100);const h=Math.atan2(x-p.x/100,z-p.z/100)/R,e=wr(h-p.heading);if(d<tol){p.input.turn=0;p.goal=p.speed>1.5?-.15:0;return Math.abs(p.speed)<(max>.5?60:4);}p.input.turn=cl(e/20,-1,1);const top=49,wantv=Math.abs(e)>12?0:cl(d/2.2,2,max*top);p.goal=p.speed>wantv+3?-.2:wantv/top;return false;}
function shoot(id){p.target=id;p.byEye=true;const a=s.goalOf(id),eye=s.eye(p),D=hyp(a[0]-p.x,a[2]-p.z),b=Math.atan2(a[0]-p.x,a[2]-p.z)/R,el=Math.atan2(a[1]-eye[1],D)/R;p.twistGoal=cl(wr(b-p.heading),-p.B.twist,p.B.twist);p.tiltGoal=el/2;const ray=G.ray(eye,a);const clear=!ray||ray.t>.97||ray.box&&ray.box.target===id-10000;
 if(clear&&Math.abs(wr(p.heading+p.twist-b))<2.5&&t()>next){const w=p.weapons.filter(w=>!w.out&&w.shots&&w.ready<=s.time&&!w.left&&w.rule.range>D&&w.rule.damage>0&&p.heat+w.rule.heat<72).sort((a,b)=>b.rule.damage-a.rule.damage)[0];if(w&&s.shoot(p,w))next=t()+.2;}return clear;}
const foes=()=>[1,10,11,12,13].map(i=>s.units[i]).filter(u=>!u.dead&&!u.gone);
const P=(process.env.ROOMS||'-108,88;-50,88;20,88;68,97;95,93;180,60;215,60').split(';').map(q=>q.split(',').map(Number));
let ph=0,wp=0,last='',t7=0,log=0,fled=0;const say=m=>{if(m!==last){last=m;console.log(t().toFixed(1),m,[p.x,p.y,p.z].map(v=>v/100|0).join());}};
while(!s.over&&t()<900){s.tick(60);if(p.dead)break;p.input.jump=null;p.twistGoal=0;p.tiltGoal=0;const x=p.x/100,y=p.y/100,z=p.z/100;
 if(process.env.E)for(;log<s.log.length;log++){const[k,e]=s.log[log];if(/order|ruin|dead|die|fall|over|lost|won/.test(k))console.log(t().toFixed(1),k,JSON.stringify(e,(q,v)=>v&&typeof v==='object'&&(v.sections||v.nodes)?'<'+(v.name||v.i)+'>':v).slice(0,150));}
 if(V&&Math.floor(t()/V)!==Math.floor((t()-60/182)/V))console.log(t().toFixed(1),'ph',ph,wp,[x,y,z].map(v=>v.toFixed(0)).join(),'h',p.heading|0,'sp',p.speed.toFixed(1),'fuel',p.fuel|0,'gr',p.grounded,'core',p.sections[2].internal|0,'foes',foes().length);
 if((ph===1||ph===2||ph===4||ph===5)&&!p.grounded){const k=1.82,a=p.heading*R,f=(p.vx*Math.sin(a)+p.vz*Math.cos(a))*k,r=(p.vx*Math.cos(a)-p.vz*Math.sin(a))*k;p.input.turn=0;p.goal=0;if(Math.abs(f)>1.5)p.input.jump=f>0?'back':'forward';else if(Math.abs(r)>1.5)p.input.jump=r>0?'left':'right';continue;}
 if(ph===0){if(y>1450&&p.grounded&&t()>12)ph=1;}
 else if(ph===1){say('to the nose');if(ctl(-178,50,6,.1)&&s.things[18].dead&&t()>34)ph=2;}
 else if(ph===2){say('to the jump');if(ctl(-175,50,10,.06)){const e=wr(90-p.heading);if(Math.abs(e)>2)p.input.turn=cl(e/20,-1,1);else if(Math.abs(p.speed)<.5&&p.fuel>1800)ph=3;}}
 else if(ph===3){p.goal=0;p.input.turn=0;const Q=[[-175,1503,50],[-114,1504,50],[-114,1566,50],[-112,1562,88]];st.q=st.q||0;const[tx,ty,tz]=Q[st.q];say('jump '+st.q);const k=1.82,vx=p.vx*k,vz=p.vz*k,vy=p.vy*k,wx=st.q===0?0:cl((tx-x)/1.5,-16,16),wz=cl((tz-z)/1.5,-9,9);
  if(st.q===0||st.q===2?y>=ty:st.q===1&&Math.abs(tx-x)<5&&Math.abs(vx)<4||st.q===3&&Math.abs(tz-z)<12){st.q++;if(st.q>3)ph=4;continue;}
  const ex=wx-vx,ez=wz-vz;st.a=!st.a;if(y<ty&&(st.a||Math.abs(ex)<1.2&&Math.abs(ez)<1.2))p.input.jump='up';else if(Math.abs(ex)>1.2&&Math.abs(ex)>=Math.abs(ez))p.input.jump=ex>0?'forward':'back';else if(Math.abs(ez)>1.2)p.input.jump=ez>0?'left':'right';else p.input.jump=vy<-1?'up':null;
  if(y<1440||p.grounded&&p.fuel<100){say('FELL '+st.q);if(y<1440)break;ph=2;st.q=0;}}
 else if(ph===4){const F=foes().map(u=>({u,d:hyp(u.x-p.x,u.z-p.z)})).sort((a,b)=>a.d-b.d);let c=false;for(const f of F)if(f.d<30000){const a=s.goalOf(f.u.i),r=G.ray(s.eye(p),a);if(!r||r.t>.97){c=f;break;}}
  if(c){say('fight '+c.u.name);const b=Math.atan2(c.u.x-p.x,c.u.z-p.z)/R,e=wr(b-p.heading);p.input.turn=cl(e/20,-1,1);p.goal=c.d>9000&&Math.abs(e)<15?.2:0;shoot(c.u.i);}
  else if(wp<P.length){say('way '+wp);if(ctl(...P[wp],7,.2))wp++;if(st.w!==wp){st.w=wp;st.t=t();}else if(t()-st.t>25){say('stuck at '+wp);st.t=t();wp++;}}
  else if(F.length){say('left: '+F.map(f=>f.u.name+'@'+[f.u.x,f.u.y,f.u.z].map(v=>v/100|0)).join(' '));wp=Math.max(0,P.length-5);if(++st.r>3)break;st.r=st.r||0;}
  else ph=5;}
 else if(ph===5){const L=[6,7,19].filter(i=>!s.things[i].dead);if(!L.length||ord(7)===5){t7=t();ph=6;wp=P.length-1;say('reactor gone, run');continue;}say('reactor '+L);const i=L[0],q=s.spot(i).map(v=>v/100);if(i===19&&z<85){ctl(225,95,4,.25);}else{const e=wr(Math.atan2(q[0]-x,q[2]-z)/R-p.heading);p.input.turn=cl(e/20,-1,1);p.goal=0;}shoot(10000+i);}
 else if(ph===6){say('back '+wp);if(ctl(...P[wp],wp>0?10:5,process.env.RUN?+process.env.RUN:1)){if(wp===0)ph=7;else wp--;}}
 else if(ph===7){say('into the hole');if(ctl(-113,50,2.5,.35)||y<1550)ph=8;}
 else if(ph===8){if(!p.grounded&&y>1456){say('falling');const e=wr(270-p.heading);p.input.turn=cl(e/20,-1,1);p.goal=0;if(y<1475&&p.vy<-3)p.input.jump='up';}else{say('to the airlock');ctl(-260,49,3,.7);}if(y<1430)break;}
 }
console.log('END',t().toFixed(1),s.over&&s.over.how,'dead',p.dead,'after reactor',t7&&(t()-t7).toFixed(1),[p.x,p.y,p.z].map(v=>v/100|0),O.mine.list.filter(e=>e.mandatory).map(e=>e.i+':'+e.state).join(' '),'foes',foes().map(u=>u.name));
