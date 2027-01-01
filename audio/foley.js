/* Sounds we make ourselves, from sums, with no recordings: for our own games and mods, and to fill a silence.
     RabFoley.make('fire', {rate, seed, pitch}) -> Float32Array (mono, -1..1)      RabFoley.load(MIX) puts them all in a mixer (audio/mixer.js)
   Names: fire (loops), wind (loops), stream (loops), hum (loops), drip, step_stone, step_wood, step_earth, step_water, door, stone_door,
   chest, coin, chime, swing, hit, growl, squeak, spell, splash, thunder. The same seed always gives the same sound. */
(function(root){
'use strict';
const TAU=Math.PI*2;
function kit(rate,seed){let s=(seed||1)>>>0||1;const rnd=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;},
  buf=t=>new Float32Array(Math.max(1,Math.round(t*rate))),noise=()=>rnd()*2-1;
  /* noise through a resonant filter: f and q may be functions of 0..1 */
  const band=(t,f,q,env,type)=>{const o=buf(t);let l=0,b=0;const F=typeof f==='function'?f:()=>f,E=env||(()=>1);for(let i=0;i<o.length;i++){const k=i/o.length,c=2*Math.sin(Math.PI*Math.min(.24,F(k)/rate)),h=noise()-l-b/q;b+=c*h;l+=c*b;o[i]=(type==='low'?l:type==='high'?h:b)*E(k);}return o;};
  const tone=(t,f,env,shape)=>{const o=buf(t);let p=0;const F=typeof f==='function'?f:()=>f,W=shape||Math.sin;for(let i=0;i<o.length;i++){const k=i/o.length;p+=TAU*F(k)/rate;o[i]=W(p)*env(k);}return o;};
  const add=(a,b,at,v)=>{const n=Math.round((at||0)*rate);for(let i=0;i<b.length&&i+n<a.length;i++)a[i+n]+=b[i]*(v==null?1:v);return a;};
  const dec=k=>x=>Math.exp(-x*k),loop=o=>{const n=Math.min(o.length>>2,Math.round(rate*.4)),r=o.slice(0,o.length-n);for(let i=0;i<n;i++){const k=i/n;r[i]=o[i]*Math.sqrt(k)+o[o.length-n+i]*Math.sqrt(1-k);}return r;};
  return {rnd,noise,buf,band,tone,add,dec,loop};}
const saw=p=>((p/TAU)%1)*2-1;
const MAKE={
  fire(K){const o=K.band(4.4,160,.8,null,'low');for(let i=0;i<o.length;i++)o[i]*=.5;for(let n=0;n<90;n++)K.add(o,K.band(.012+K.rnd()*.03,1200+K.rnd()*3500,1.5,K.dec(6)),K.rnd()*4.3,.25+K.rnd()*.8);return K.loop(o);},
  wind(K){const a=K.rnd()*6;return K.loop(K.band(7.4,k=>320+190*Math.sin(k*TAU*2+a)+110*Math.sin(k*TAU*5),2.6,k=>.55+.35*Math.sin(k*TAU*2+a)));},
  stream(K){const o=K.band(4.4,900,.8);for(let i=0;i<o.length;i++)o[i]*=.35;for(let n=0;n<130;n++){const f=350+K.rnd()*900;K.add(o,K.tone(.04+K.rnd()*.06,k=>f*(1+k*.8),k=>Math.sin(k*Math.PI)),K.rnd()*4.2,.1+K.rnd()*.12);}return K.loop(o);},
  hum(K){const o=K.buf(4.4);[55,110.4,165.3,220.9].forEach((f,i)=>K.add(o,K.tone(4.4,f,k=>.6+.4*Math.sin(k*TAU*(i+1))),0,.4/(i+1)));return K.loop(o);},
  drip(K){const o=K.buf(.5),f=700+K.rnd()*500;K.add(o,K.tone(.16,k=>f*(1+k*1.3),K.dec(5)),0,.8);K.add(o,K.tone(.1,k=>f*1.6*(1+k),K.dec(6)),.09,.35);return o;},
  step_stone(K){const o=K.buf(.24);K.add(o,K.band(.05,2100,1.2,K.dec(6)),0,.7);K.add(o,K.band(.12,240,1.4,K.dec(6),'low'),0,1.6);K.add(o,K.band(.05,3200,1.5,K.dec(7)),.07,.3);return o;},
  step_wood(K){const o=K.buf(.28);K.add(o,K.tone(.16,k=>150-50*k,K.dec(7)),0,.8);K.add(o,K.band(.08,800,3,K.dec(6)),0,.7);return o;},
  step_earth(K){const o=K.buf(.24);K.add(o,K.band(.2,500,.9,k=>Math.sin(Math.PI*Math.min(1,k*2.2))*(1-k),'low'),0,1.1);for(let i=0;i<8;i++)K.add(o,K.band(.012,2600,1.2,K.dec(5)),K.rnd()*.14,.25);return o;},
  step_water(K){const o=K.buf(.45);K.add(o,K.band(.4,k=>1500-900*k,1,k=>Math.sin(Math.PI*Math.sqrt(k))*(1-k)),0,.8);for(let i=0;i<5;i++){const f=400+K.rnd()*600;K.add(o,K.tone(.06,k=>f*(1+k),K.dec(4)),.08+K.rnd()*.25,.25);}return o;},
  door(K){const o=K.buf(1.1);let p=0,x=0;for(let i=0;i<o.length;i++){const k=i/o.length;p+=(26+26*k+9*Math.sin(k*17))/((o.length)/1.1);if(p>1){p-=1;x=1;}x*=.985;o[i]=x*K.noise()*.45*Math.sin(Math.PI*k);}K.add(o,K.band(.9,k=>520+180*Math.sin(k*9),14,k=>Math.sin(Math.PI*k)),.05,.5);K.add(o,K.band(.12,180,1.2,K.dec(6),'low'),.95,1.8);return o;},
  stone_door(K){const o=K.band(1.8,k=>170+50*Math.sin(k*22),1.1,k=>Math.min(1,k*6)*Math.min(1,(1-k)*8),'low');for(let i=0;i<50;i++)K.add(o,K.band(.03,900+K.rnd()*900,1.4,K.dec(5)),K.rnd()*1.6,.2);K.add(o,K.band(.2,90,1,K.dec(6),'low'),1.55,2.5);return o;},
  chest(K){const o=K.buf(.7);K.add(o,K.band(.03,2600,3,K.dec(5)),0,.9);K.add(o,K.band(.4,k=>420+240*k,12,k=>Math.sin(Math.PI*k)),.08,.6);K.add(o,K.tone(.14,130,K.dec(7)),.5,.9);return o;},
  coin(K){const o=K.buf(.6);for(const [f,v] of [[2637,.5],[3951,.35],[5274,.22],[6644,.12]])K.add(o,K.tone(.55,f*(1+K.rnd()*.01),K.dec(8)),0,v);return o;},
  chime(K){const o=K.buf(1.8);[523,784,1047,1568].forEach((f,i)=>{K.add(o,K.tone(1.4,f,K.dec(4.5)),i*.09,.32);K.add(o,K.tone(.9,f*2.76,K.dec(8)),i*.09,.08);});return o;},
  swing(K){return K.band(.26,k=>600+1900*Math.sin(Math.PI*k),2.4,k=>Math.pow(Math.sin(Math.PI*k),2));},
  hit(K){const o=K.buf(.3);K.add(o,K.tone(.2,k=>180-110*k,K.dec(7)),0,1);K.add(o,K.band(.07,1300,1,K.dec(6)),0,.8);return o;},
  growl(K){const f=58+K.rnd()*22,o=K.tone(1,k=>f*(1+.35*Math.sin(Math.PI*k))*(1+.06*Math.sin(k*210)),k=>Math.sin(Math.PI*k)*(.7+.3*Math.sin(k*190)),saw);let l=0,b=0;for(let i=0;i<o.length;i++){const k=i/o.length,c=2*Math.sin(Math.PI*(420+500*Math.sin(Math.PI*k))/(o.length)),h=o[i]+.25*K.noise()*Math.sin(Math.PI*k)-l-b/3;b+=c*h;l+=c*b;o[i]=l*.8+b*.5;}return o;},
  squeak(K){const f=1500+K.rnd()*700;return K.tone(.16,k=>f*(1+.4*Math.sin(k*Math.PI)),k=>Math.sin(Math.PI*k));},
  spell(K){const o=K.buf(1.1);for(let i=0;i<26;i++){const f=500+i*85+K.rnd()*120;K.add(o,K.tone(.18,f,k=>Math.sin(Math.PI*k)),i*.032,.16);}K.add(o,K.band(1,k=>700+2600*k,3,k=>Math.sin(Math.PI*k)),0,.4);return o;},
  splash(K){const o=K.band(.9,k=>2100-1500*k,.9,k=>Math.min(1,k*18)*Math.pow(1-k,2));for(let i=0;i<14;i++){const f=350+K.rnd()*700;K.add(o,K.tone(.07,k=>f*(1+k),K.dec(4)),.12+K.rnd()*.6,.2);}return o;},
  thunder(K){const o=K.band(4,k=>260*Math.pow(1-k,1.4)+45,.8,k=>Math.min(1,k*30)*Math.pow(1-k,1.6)*(.65+.35*Math.sin(k*31)),'low');K.add(o,K.band(.25,1500,.8,K.dec(6)),.02,.7);return o;}};
function make(name,o){o=o||{};if(!MAKE[name])throw new Error('no sound called '+name);const rate=o.rate||22050,K=kit(rate,(o.seed||1)*2654435761+name.length*977),a=MAKE[name](K);let m=0;for(const v of a)m=Math.max(m,Math.abs(v));const g=(o.level||.85)/(m||1);for(let i=0;i<a.length;i++)a[i]=a[i]*g;const e=Math.min(40,a.length>>2);if(!/^(fire|wind|stream|hum)$/.test(name))for(let i=0;i<e;i++)a[a.length-1-i]*=i/e;return a;}
function load(mixer,names){for(const n of names||Object.keys(MAKE))mixer.add(n,make(n),22050);return names||Object.keys(MAKE);}
const api={make,load,names:Object.keys(MAKE)};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFoley=api;
})(typeof window!=='undefined'?window:globalThis);
