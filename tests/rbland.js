/* Red Baron 3D: computer pilots landing on the game's own aerodromes, over its own ground, headless.
     node tests/rbland.js <the game's Data folder> [--every N] [--planes 4,10,30] [-v]
   Every Nth aerodrome of maps 0 to 3; each plane type comes home from a bearing of its own and lands on its seat's place.
   Needs the player's own files: without them it says so and stops. */
const fs=require('fs'),path=require('path');global.window=global;global.THREE=require('../lib/three/three.min.js');const THREE=global.THREE;
const A=process.argv.slice(2),opt=(k,d)=>A.includes(k)?A[A.indexOf(k)+1]:d,D=A[0]&&!A[0].startsWith('-')?A[0]:null,V=A.includes('-v');
if(!D||!fs.existsSync(D)){console.log('rbland: no game folder given, nothing tried');process.exit(0);}
const R=require('../redbaron/rbfiles.js');global.RabRB=R;const TD=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),AF=require('../flight/airfield.js');global.RabFlyAirfield=AF;
const find=n=>{const f=fs.readdirSync(D).find(x=>x.toLowerCase()===n.toLowerCase());return f?new Uint8Array(fs.readFileSync(path.join(D,f))):null;},files=R.vol(find('rb.vol'));
const fm=find('FMPARAM3.DAT')||find('FMPARAMS.DAT'),SP=F.flightSpecs(find('acspecs.dat'),fm,files),lanes=R.lanes(files.get('aerolane.dat'));
const rules=(()=>{const o={};let on=false;for(const l of fs.readFileSync(path.join(__dirname,'../rulesets/redbaron/sky.yaml'),'utf8').split('\n')){if(/^airfield:/.test(l)){on=true;continue;}if(on&&/^\S/.test(l)&&!/^#/.test(l))break;const m=on&&l.match(/^\s+(\w+):\s*([-\d.]+)/);if(m)o[m[1]]=+m[2];}return o;})();
const every=+opt('--every',1),planes=opt('--planes','4,10,24,30').split(',').map(Number),dt=1/60;let n=0;const res={},why={},off=[],times=[];let i=0;
for(let k=0;k<4;k++){const map=TD.read(find('BARON'+k+'.TED')),L=R.landmarks(files.get('lndmrks'+k+'.dat')),geo=F.fitGeo(map,files,L);
  const G=F.ground(files,map,{geo,pal:null,season:'s'}),LD=require('../flight/land.js'),hAt=(x,z)=>LD.heightIn(G,x/G.cell,-z/G.cell);
  const place=(la,lo)=>{let x=geo.kx*lo+geo.bx,y=geo.ky*la+geo.by,bd=9,b=null;for(const f of geo.fields){const d=(f[0]-x)**2+(f[1]-y)**2;if(d<bd){bd=d;b=f;}}if(b){x=b[0];y=b[1];}return [x*G.cell,-y*G.cell];};
  for(const m of L){if(m.kindNo!==0)continue;i++;if(i%every||opt('--name',m.name)!==m.name)continue;const at=place(m.lat,m.lon),l=lanes[m.layout];if(!at||!l)continue;
    planes.forEach((id,pi)=>{if(!SP[id])return;n++;const seat=(i+pi)%6,t=m.heading*Math.PI/180,c=Math.cos(t),s=Math.sin(t),q=l.land.spots[seat],x=q[0]*.3048,y=q[1]*.3048,sx=at[0]+x*c+y*s,sz=at[1]-(y*c-x*s),h=-(l.land.heading*Math.PI/180+t);
      const p=F.plane(SP[id]),b=(i*2.4+pi*1.7)%(2*Math.PI);p.pos=new THREE.Vector3(at[0]+Math.sin(b)*5000,0,at[1]+Math.cos(b)*5000);p.pos.y=hAt(p.pos.x,p.pos.z)+500;const away=AF.headingTo(p.pos.x,p.pos.z,at[0],at[1]);
      p.quat=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),away);p.vel=p.vel||new THREE.Vector3();p.vel.set(0,0,-1).applyQuaternion(p.quat).multiplyScalar(p.speed);
      const e={p,airRules:require('../redbaron/rbmission.js').landRules(rules)};let done=false,T=0,st='',last={};AF.land(e,{x:sx,z:sz,heading:h,heightAt:hAt,done:()=>{done=true;}});
      while(T<900&&!done&&!p.crashed){T+=dt;const r=AF.think(e,dt,hAt);st=e.phase?e.phase.stage:'';if(A.includes('--trace')&&Math.floor(T)!==Math.floor(T-dt)&&Math.floor(T)%5===0){const fx=-Math.sin(h),fz=-Math.cos(h),dx=p.pos.x-sx,dz=p.pos.z-sz;console.log(T.toFixed(0),st,'along',(dx*fx+dz*fz).toFixed(0),'side',(dx*-fz+dz*fx).toFixed(0),'h',(p.pos.y-hAt(sx,sz)).toFixed(0),'v',p.speed.toFixed(0),'vy',p.vel.y.toFixed(1),'thr',r&&r.inp.throttle.toFixed(1),'bank',(AF.axes(p).bank*57.3).toFixed(0));}last={v:p.vel.y,bank:+(AF.axes(p).bank*57.3).toFixed(0),pitch:+(AF.axes(p).pitch*57.3).toFixed(0),spd:+p.speed.toFixed(1),gr:p.onGround};if(r)p.step(dt,r.inp,hAt);}
      const key=done?'landed':p.crashed?'crashed':'not down';res[key]=(res[key]||0)+1;if(done){off.push(Math.hypot(p.pos.x-sx,p.pos.z-sz));times.push(T);}else{const w=key+' in '+st+(last.gr?' on the ground':'');why[w]=(why[w]||0)+1;if(V)console.log(k,m.name,'plane',id,w,JSON.stringify(last),'vs',p.vstall.toFixed(1),'t',T.toFixed(0),'off',Math.hypot(p.pos.x-sx,p.pos.z-sz).toFixed(0));}});}}
off.sort((a,b)=>a-b);times.sort((a,b)=>a-b);const mid=a=>a.length?Math.round(a[a.length>>1]):'-';
console.log(n+' landings:',JSON.stringify(res),JSON.stringify(why),'stopped '+mid(off)+' m from the place (median), '+mid(times)+' s');
const pass=(res.landed||0)/n>=.97;console.log('rbland: '+(pass?'passed':'FAILED')+' ('+Math.round((res.landed||0)/n*1000)/10+'% down safely)');process.exit(pass?0:1);
