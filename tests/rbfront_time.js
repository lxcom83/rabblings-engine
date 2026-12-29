/* Red Baron 3D's living front: what a frame costs while a plane flies along it and across it, stretches of trench coming in.
     node tests/rbfront_time.js <the game's Data folder> [medium|high] [-v]
   The time of each K.update on this computer (no drawing): the works made, the lines laid, the cuts and the wire. */
global.window=global;global.THREE=require('../lib/three/three.min.js');
const fs=require('fs'),path=require('path'),T=THREE,R=require('../redbaron/rbfiles.js'),TED=require('../redbaron/rbted.js'),F=require('../redbaron/rbfly.js'),RF=require('../redbaron/rbfront.js'),Gd=require('../redbaron/rbground.js');
global.RabCountry=require('../world/country.js');const FC=require('../flight/country.js');
const dir=process.argv[2];if(!dir){console.log('give the game\'s Data folder');process.exit(2);}
const D=f=>new Uint8Array(fs.readFileSync(path.join(dir,f)));
const rb=R.vol(D('rb.vol')),p3=R.vol(D('3dpatch/3dpatch.vol')),all=R.layers([rb,p3]),pal=R.palette(rb.get('summer.pal'));
const G=F.ground(all,TED.read(D('BARON0.TED')),{pal}),W=RF.read(G,Gd.kindOf);
const q=process.argv[3]==='high'?'high':'medium',heightAt=(x,z)=>20*Math.sin(x/900)+15*Math.cos(z/700);
const K=FC.front(T,W.lines,{size:[G.n*G.cell,G.nd*G.cell],heightAt,mask:W.mask,raw:true,ok:(x,y)=>!W.wet(x,y),season:'summer',seed:1917,rules:RF.RULES,quality:()=>q});
const P=K.works[0].points,cam=new T.PerspectiveCamera(60,.5,1,1e5),ms=[];
const at=(i,h,off)=>{const p=P[Math.min(P.length-1,i)];cam.position.set(p[0]+(off||0),h,-p[1]);};
at(40,300);K.update(cam,.016,null,true);
/* along the line low down, 30 m a frame (five times a plane's speed), then a climb and a jump back */
let s=40;const go=(n,h)=>{for(let k=0;k<n;k++){const i=Math.floor(s);at(i,typeof h==='function'?h(k):h);const t0=process.hrtime.bigint();K.update(cam,.016,null);ms.push(Number(process.hrtime.bigint()-t0)/1e6);s+=.75;}};
go(900,300);go(400,k=>300+k*6);go(400,2400);go(400,k=>2400-k*5.5);
const sorted=ms.slice().sort((a,b)=>a-b),pc=f=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*f))].toFixed(2);
const over=ms.filter(v=>v>8).length;
console.log(q+': '+ms.length+' frames, median '+pc(.5)+' ms, 99th '+pc(.99)+' ms, worst '+pc(1)+' ms, over 8 ms: '+over+'; '+JSON.stringify(K.stats()));
process.exit(+pc(.98)>8?1:0);
