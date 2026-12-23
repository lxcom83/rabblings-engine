/* Rabblings engine: Quarantine's sound. Our own code.
   Effects are Creative Voice files (.VOC: 8-bit unsigned, rate = 1000000/(256-byte)); music is the CD's audio
   tracks (CD audio, 16-bit stereo 44.1 kHz), handed in by the CD reader. */
(function(root){
'use strict';
/* VOC -> {rate, data: Float32Array} */
function readVoc(b){if(String.fromCharCode(...b.subarray(0,19))!=='Creative Voice File')return null;let o=b[20]|b[21]<<8;const parts=[];let rate=11025;
  while(o<b.length){const t=b[o];if(t===0)break;const n=b[o+1]|b[o+2]<<8|b[o+3]<<16,d=o+4;
    if(t===1){rate=Math.round(1000000/(256-b[d]));if(b[d+1]===0)parts.push(b.subarray(d+2,d+n));}
    else if(t===2)parts.push(b.subarray(d,d+n));
    else if(t===9){rate=b[d]|b[d+1]<<8|b[d+2]<<16;if((b[d+5]|b[d+6]<<8)===0&&b[d+4]===8)parts.push(b.subarray(d+12,d+n));}
    o=d+n;}
  const len=parts.reduce((a,p)=>a+p.length,0),data=new Float32Array(len);let k=0;for(const p of parts)for(let i=0;i<p.length;i++)data[k++]=(p[i]-128)/128;
  return {rate,data};}
function Audio(){let ctx=null,master=null,music=null,engine=null;const bufs=new Map();
  const ac=()=>{if(!ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return null;ctx=new C();master=ctx.createGain();master.gain.value=0.8;master.connect(ctx.destination);}return ctx;};
  return {
    unlock(){const c=ac();if(c&&c.state==='suspended')c.resume();},
    add(name,bytes){const v=bytes&&readVoc(bytes);if(!v||!ac())return;const b=ctx.createBuffer(1,Math.max(1,v.data.length),v.rate);b.getChannelData(0).set(v.data);bufs.set(name,b);},
    has(n){return bufs.has(n);},
    play(name,{vol=1,rate=1,loop=false}={}){if(!ctx||!bufs.has(name))return null;const s=ctx.createBufferSource();s.buffer=bufs.get(name);s.playbackRate.value=rate;s.loop=loop;
      const g=ctx.createGain();g.gain.value=vol;s.connect(g);g.connect(master);s.start();return {stop(){try{s.stop();}catch(e){}},set rate(r){s.playbackRate.value=r;},set vol(v){g.gain.value=v;}};},
    /* the engine hum: one looping sound whose pitch follows the speed */
    engine(name,speed){if(!ctx)return;if(!engine&&bufs.has(name))engine=this.play(name,{loop:true,vol:0.25});if(engine){engine.rate=0.6+Math.min(1.6,speed*0.12);}},
    stopEngine(){if(engine){engine.stop();engine=null;}},
    /* a CD track: blob of 16-bit stereo samples */
    async track(blob){this.stopMusic();if(!blob||!ac())return;const raw=new Int16Array(await blob.arrayBuffer());const n=raw.length>>1;
      const b=ctx.createBuffer(2,n,44100),L=b.getChannelData(0),R=b.getChannelData(1);for(let i=0;i<n;i++){L[i]=raw[2*i]/32768;R[i]=raw[2*i+1]/32768;}
      const s=ctx.createBufferSource();s.buffer=b;s.loop=true;const g=ctx.createGain();g.gain.value=0.6;s.connect(g);g.connect(master);s.start();music={stop(){try{s.stop();}catch(e){}}};},
    stopMusic(){if(music){music.stop();music=null;}}};}
const api={readVoc,Audio};
if(typeof module!=='undefined')module.exports=api;else root.QAUDIO=api;
})(typeof window!=='undefined'?window:globalThis);
