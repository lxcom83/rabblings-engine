/* The walk of the 3D 'Mechs (battletech/btmechs.js), without a screen. Run: node tests/btmechs.js */
const M=require('../battletech/btmechs.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;},near=(a,b,e)=>Math.abs(a-b)<(e||1e-6);
let a=M.leg(0,0);ok(near(a.hip,0)&&near(a.knee,0),'standing as it was made');
for(const [f,u] of [[1.15,0],[-1.15,0],[0,1.15],[.6,.8],[2.1,1.5]]){a=M.leg(f,u);ok(near(a.ankle[0],.1+f,.35)&&near(a.ankle[1],-4.04+u,.35),'the foot gets there '+f+' '+u);ok(a.knees[0]<a.ankle[0]*a.knees[1]/a.ankle[1]+.01,'the knee stays behind '+f+' '+u);}
const R=M.WALK['mech-raider'];a=M.leg(0,0,R);ok(near(a.hip,0)&&near(a.knee,0),'the raider stands as it was made');for(const [f,u] of [[1,0],[-1,0],[0,.75]]){a=M.leg(f,u,R);ok(a.knees[0]>a.ankle[0]*a.knees[1]/a.ankle[1]-.01,'its knee stays before '+f+' '+u);}
a=M.leg(9,9);ok(isFinite(a.hip)&&isFinite(a.knee),'out of reach is no fault');
for(let p=0;p<1;p+=.05){const l=M.gait(p),r=M.gait(p+.5);ok(l.u>=0&&(l.u<1e-9||r.u<1e-9),'one foot is always on the ground '+p);}ok(near(M.gait(0).f,M.gait(.99999).f,.01),'the pace closes');
console.log('btmechs: '+n+' checks passed');
