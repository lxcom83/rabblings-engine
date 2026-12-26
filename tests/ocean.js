/* The shared sea (sea/ocean.js), its waves and how a hull rides them, with no page: node tests/ocean.js [-v] */
global.window=global;
const OC=require('../sea/ocean.js');
let n=0,bad=0;const loud=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loud)console.log('ok    '+what);};
const calm=OC.spectrum(0,{seed:3}),mid=OC.spectrum(.5,{seed:3}),rough=OC.spectrum(1,{seed:3});
/* the sea states */
check(calm.hs<.4&&Math.abs(mid.hs-2)<.6&&Math.abs(rough.hs-6)<.5,'wave heights from calm to rough: '+calm.hs.toFixed(2)+', '+mid.hs.toFixed(2)+', '+rough.hs.toFixed(2)+' m');
check(calm.tp<rough.tp&&rough.tp>9&&rough.tp<12,'rough seas are longer: peak periods '+calm.tp.toFixed(1)+' and '+rough.tp.toFixed(1)+' s');
check(OC.seaState(1)===0&&OC.seaState(9)===1&&OC.seaState(5)>.4&&OC.seaState(5)<.6,'Beaufort 1 is calm, 9 rough');
check(rough.length===6&&OC.spectrum(.4,{n:8}).length===8&&OC.spectrum(.4,{n:20}).length===OC.MAXW,'six waves by default, never more than the sea can draw');
/* the surface */
const sample=(W,N)=>{let lo=1e9,hi=-1e9,sq=0;for(let i=0;i<N;i++){const x=(i*7919)%3000-1500,z=(i*104729)%3000-1500,t=i*.37,h=OC.height(W,x,z,t);lo=Math.min(lo,h);hi=Math.max(hi,h);sq+=h*h;}return {lo,hi,sd:Math.sqrt(sq/N)};};
const sc=sample(calm,4000),sm=sample(mid,4000),sr=sample(rough,4000);
check(Math.abs(4*sr.sd-rough.hs)<rough.hs*.25&&Math.abs(4*sm.sd-mid.hs)<mid.hs*.25,'four times the spread of the surface is the wave height (rough '+(4*sr.sd).toFixed(2)+', moderate '+(4*sm.sd).toFixed(2)+' m)');
check(sr.hi<rough.hs*1.3&&sr.lo>-rough.hs*1.3&&sc.hi<.5,'no wave is wildly higher than the sea state allows (rough '+sr.lo.toFixed(1)+' to '+sr.hi.toFixed(1)+' m)');
{let worst=0;for(let i=0;i<300;i++){const x=i*13.1-2000,z=i*-7.7+300,t=i*.21,d=OC.displace(rough,x,z,t),h=OC.height(rough,x+d[0],z+d[2],t);worst=Math.max(worst,Math.abs(h-d[1]));}
 check(worst<.05,'the height over a place matches the water moved there (worst '+worst.toFixed(3)+' m)');}
{let up=0;for(let i=0;i<500;i++){const d=OC.displace(rough,i*9.3,i*-4.1,i*.1);if(d[4]>.3)up++;}check(up===500,'the surface never folds over itself');}
{const a=OC.height(mid,10,20,5),b=OC.height(OC.spectrum(.5,{seed:3}),10,20,5);check(a===b,'the same seed makes the same sea');}
{let moved=0;for(let i=0;i<50;i++)moved+=Math.abs(OC.height(mid,i*10,0,1)-OC.height(mid,i*10,0,2));check(moved/50>.2,'the waves move');}
{let crest=0,trough=0;for(let i=0;i<2000;i++){const d=OC.displace(rough,i*3.1,i*1.7,0);if(d[1]>rough.hs*.4)crest+=d[6];else if(d[1]<-rough.hs*.3)trough+=d[6];}check(crest>trough*3,'foam gathers on the crests, not in the troughs');}
/* riding the waves */
function ride(W,spec,secs,heading){const r=OC.rider(spec);let p=0,ro=0,hv=0;for(let t=0;t<secs;t+=.25){r.step(W,t,.25,0,0,heading||0);p=Math.max(p,Math.abs(r.pitch));ro=Math.max(ro,Math.abs(r.roll));hv=Math.max(hv,Math.abs(r.heave));}return {p,ro,hv};}
{const boat={length:67,beam:6.2},ship={length:146,beam:19.5};
 const bc=ride(calm,boat,120),br=ride(rough,boat,120),sr_=ride(rough,ship,120);
 check(br.p>bc.p*4&&br.ro>bc.ro*3,'a boat pitches and rolls far more in a rough sea ('+(br.p*57.3).toFixed(1)+' against '+(bc.p*57.3).toFixed(1)+' degrees of pitch)');
 check(sr_.p<br.p,'a long ship pitches less than a short boat in the same sea ('+(sr_.p*57.3).toFixed(1)+' against '+(br.p*57.3).toFixed(1)+' degrees)');
 check(br.hv>1&&br.hv<rough.hs,'she heaves with the waves, about as much as they are high ('+br.hv.toFixed(1)+' m)');
 check(br.p<.35&&br.ro<.45,'and never more than a hull can ('+(br.p*57.3).toFixed(0)+' and '+(br.ro*57.3).toFixed(0)+' degrees at most)');}
console.log(bad?'ocean: '+bad+' of '+n+' checks FAILED':'ocean: all '+n+' checks passed');
process.exit(bad?1:0);
