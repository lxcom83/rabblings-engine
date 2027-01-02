/* An AdLib (OPL2) chip of our own: nine two-operator FM voices driven by the chip's registers, the way the games'
   own sound drivers programmed it. Not an exact copy of the chip: close enough to hear the games' tunes.
   Shared by every game the engine plays (World of Xeen's songs, the Realms of Arkania XMI music, ...).
   Synth(rate, {depth}) -> {write(register, value), sample(dt)}: write registers, then pull one sample at a time. */
(function(root){
'use strict';
const OP1=[0,1,2,8,9,10,16,17,18],OP2=[3,4,5,11,12,13,19,20,21];
const MULT=[0.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const AMP=new Float32Array(961);for(let i=0;i<=960;i++)AMP[i]=Math.pow(10,-i/200);
const SIN=new Float32Array(1024);for(let i=0;i<1024;i++)SIN[i]=Math.sin(i/1024*2*Math.PI);
function wave(w,ph){const i=(ph*1024)&1023,s=SIN[i];switch(w&3){case 0:return s;case 1:return s>0?s:0;case 2:return Math.abs(s);default:{const q=i>>8;return q===0||q===2?Math.abs(s):0;}}}

/* ---------- the FM synth: nine 2-operator voices driven by the chip's registers ---------- */
/* opts.depth: how many turns the first operator at full strength pushes the second. The chip's own is 4; without it the milder .6 the other games' tunes were set to */
function Synth(rate,opts){const depth=opts&&opts.depth||.6;
 const reg=new Uint8Array(256),ops=[];for(let i=0;i<22;i++)ops.push({ph:0,env:96,stage:4,prev:[0,0]});
 const ch=[];for(let c=0;c<9;c++)ch.push({on:false,fb:[0,0]});
 /* envelope times (ms for the full 96 dB) by rate 1-15; rate 0 never moves */
 /* tables, so the sound runs light: times by rate (in tenths), and level by attenuation (in tenths of a dB) */
 const ATT=new Float64Array(161),DEC=new Float64Array(161);for(let i=0;i<=160;i++){const r=i/10;ATT[i]=r?2826/Math.pow(2,r-1):Infinity;DEC[i]=r?39280/Math.pow(2,r-1):Infinity;}
 const att=(raw,k)=>raw?ATT[Math.round(Math.min(15,raw+k)*10)]:Infinity,dec=(raw,k)=>raw?DEC[Math.round(Math.min(15,raw+k)*10)]:Infinity;   /* rate 0 never moves */
 function keyOn(c){for(const o of [OP1[c],OP2[c]]){const op=ops[o];op.stage=0;op.ph=0;}}
 function keyOff(c){for(const o of [OP1[c],OP2[c]])ops[o].stage=3;}
 function write(r,v){r&=255;if((r&0xF0)===0xB0&&r<=0xB8){const c=r-0xB0,was=reg[r]&0x20;reg[r]=v;if(v&0x20&&!was)keyOn(c);else if(!(v&0x20)&&was)keyOff(c);return;}reg[r]=v;}
 function opOut(o,c,freq,mod,dt){const op=ops[o],r20=reg[0x20+o],r40=reg[0x40+o],r60=reg[0x60+o],r80=reg[0x80+o];
  const ksr=(r20&0x10)?((reg[0xB0+c]>>2)&7)*0.5:((reg[0xB0+c]>>2)&7)*0.12;   // higher notes run their envelopes a little faster
  const A=r60>>4,Dr=r60&15,SL=(r80>>4)===15?93:(r80>>4)*3,R=r80&15,ms=dt*1000;
  if(op.stage===0){const t=att(A,ksr);op.env=t===Infinity?op.env:Math.max(0,op.env-96*ms/Math.max(0.1,t)*Math.max(1,op.env/24));if(op.env<=0.01){op.env=0;op.stage=1;}}
  else if(op.stage===1){op.env+=96*ms/dec(Dr,ksr);if(op.env>=SL){op.env=SL;op.stage=(r20&0x20)?2:3;}}
  else if(op.stage===3){op.env=Math.min(96,op.env+96*ms/dec(R,ksr));}
  op.ph+=freq*MULT[r20&15]*dt;if(op.ph>1e6)op.ph-=1e6;
  const atten=(r40&63)*0.75+op.env;if(atten>=95)return 0;
  return wave(reg[1]&0x20?reg[0xE0+o]:0,op.ph+mod)*AMP[Math.round(atten*10)];}
 function sample(dt){let out=0;
  for(let c=0;c<9;c++){const o1=OP1[c],o2=OP2[c];if(ops[o1].stage===4&&ops[o2].stage===4)continue;if(ops[o2].env>=95&&ops[o2].stage===3&&ops[o1].env>=95)continue;
   const fnum=reg[0xA0+c]|((reg[0xB0+c]&3)<<8),block=(reg[0xB0+c]>>2)&7,freq=fnum*49716/(1<<(20-block));
   const fbN=(reg[0xC0+c]>>1)&7,C=ch[c],fb=fbN?(C.fb[0]+C.fb[1])*0.5*(1<<(fbN-1))/32:0;   /* about the chip's strength */
   const m=opOut(o1,c,freq,fb,dt);C.fb[1]=C.fb[0];C.fb[0]=m;
   const car=(reg[0xC0+c]&1)?opOut(o2,c,freq,0,dt)+m:opOut(o2,c,freq,m*depth,dt);out+=car;}
  return out*0.18;}
 return {write,sample};}


const api={Synth,OP1,OP2};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabOPL=api;
})(typeof window!=='undefined'?window:globalThis);
