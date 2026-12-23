/* World of Xeen music and AdLib sound effects: plays the game's own .m songs, and the effects that sit inside its Sound Blaster Pro driver
   (the file 'promus' in the player's XEEN.CC, INTRO.CC or SWRD.CC), on two FM chips of our own (audio/opl.js), one for each speaker, as that
   driver does. The CD's own settings (WORLD\XEEN.CFG) choose that driver. Not an exact copy of the chip: close enough to hear the game's tunes.

   What a song says, as the driver reads it (one byte: high four bits the command, low four the channel or a number; promus 06d6, jumps at 01e6):
     0 call: go to the 2-byte offset that follows, and come back after it     1 wait: n ticks (n = the low bits, or the next byte)
     2 instrument n is the 26 bytes that follow (11 for one speaker's chip, 11 for the other's, 4 unused)     3 to 7 nothing here (4: 2 bytes, 5: 2, 6: 1)
     8 note off (1 byte)      9 note on: the note (top 3 bits the octave, low 5 a step), 1 byte unused
     10 volume: 2 bytes; the first says for which card (3 and 4: this one's two speakers), the second is the volume
     11 MIDI data up to 0xF7      12 the channel takes instrument n (1 byte)      13 stop sliding    14 slide (3 bytes; heard only on 7 and 8)
     15 end: with 15, back from a call (or from the top, to loop); anything else ends the song
   An effect (jumps at 0206) says the same things its own way: 2 has 22 bytes, 3 is the volume (2 bytes, as a song's 10), 6 and 8 a note without striking it, 7 lets
   go, 9 strikes one (1 byte), 0 nothing. The driver runs 72.8 times a second; channels 0-6 are the music's, 7 and 8 the effects'. */
(function(root){
'use strict';
const TICKS=1193182/0x4006;   // the timer's own setting (promus 0285)
const NOTE_FNUM=[0,347,388,436,462,519,582,646,0,362,406,455,484,542,607,680,0,327,367,412,436,489,549,618];
const {Synth,OP1,OP2}=(typeof module!=='undefined'&&module.exports)?require('../audio/opl.js'):root.RabOPL;   // the shared chip (audio/opl.js)
/* ---------- the driver: chips[0] is the right speaker's, chips[1] the left's ---------- */
function Driver(chips){let playing=false,data=null,pos=0,wait=0,subs=[],instr=new Array(16).fill(-1);
 let fx=null,at=0,from=0,hold=0,busy=false,own=new Array(16).fill(-1);
 const freq=new Array(9).fill(0),top=[new Array(9).fill(0),new Array(9).fill(0)],slide=[];for(let c=0;c<9;c++)slide.push({on:false,rate:0,step:0,sum:0});
 const both=(r,v)=>{chips[0].write(r,v);chips[1].write(r,v);};
 const setFreq=(c,f)=>{both(0xA0+c,f&255);both(0xB0+c,(f>>8)&255);};
 const loud=(k,c,v)=>chips[k].write(0x40+OP2[c],(v&0x3F)|(top[k][c]&0xC0));
 const noteFreq=n=>(NOTE_FNUM[n&0x1F]|0)+((n&0xE0)<<5);
 const strike=(c,n)=>{const f=noteFreq(n);setFreq(c,f);freq[c]=f|0x2000;setFreq(c,freq[c]);};
 function instrument(c,D,o){if(o<0||!D)return;let i=o;for(let k=0;k<2;k++){const w=(r,v)=>chips[k].write(r,v),b=()=>D[i++]|0;
  w(0x20+OP1[c],b());w(0x40+OP1[c],b());w(0x60+OP1[c],b());w(0x80+OP1[c],b());w(0xE0+OP1[c],b());
  w(0x20+OP2[c],b());const v=b();top[k][c]=v;w(0x40+OP2[c],v);w(0x60+OP2[c],b());w(0x80+OP2[c],b());w(0xE0+OP2[c],b());w(0xC0+c,b());}}
 function quiet(a,z){for(let c=a;c<=z;c++){freq[c]=0;setFreq(c,0);}}
 function hush(){quiet(7,8);for(const c of [7,8])for(const k of [0,1])loud(k,c,0x3F);}
 function start(){both(1,0x20);both(8,0);both(0xBD,0);}
 function song(){if(wait&&--wait>0)return;
  for(let guard=0;guard<4000;guard++){if(pos>=data.length){playing=false;quiet(0,6);return;}const b=data[pos++],cmd=b>>4,p=b&15;
   switch(cmd){
    case 0:if(subs.length<16){subs.push(pos+2);pos=data[pos]|data[pos+1]<<8;}else pos+=2;break;
    case 1:wait=p||data[pos++];return;
    case 2:instr[p]=pos;pos+=26;break;
    case 4:case 5:pos+=2;break;case 6:pos+=1;break;
    case 8:pos+=1;if(p<7)setFreq(p,freq[p]&0x1FFF);break;
    case 9:if(p<7)strike(p,data[pos]);pos+=2;break;
    case 10:{const k=data[pos++];if(p<9&&(k===3||k===4))loud(k-3,p,data[pos]);pos++;break;}
    case 11:while(pos<data.length&&data[pos++]!==0xF7);break;
    case 12:{const n=data[pos++];if(p<7&&n<16)instrument(p,data,instr[n]);break;}
    case 13:break;
    case 14:pos+=3;break;
    case 15:if(p!==15){playing=false;quiet(0,6);return;}pos=subs.length?subs.pop():0;break;
    default:break;}}
  playing=false;}   /* a song that never waits is broken: stop it */
 function effect(){if(hold&&--hold>0)return true;const D=fx;
  for(let guard=0;guard<4000;guard++){if(at>=D.length)break;const b=D[at++],cmd=b>>4,p=b&15,ok=p>6&&p<9;
   switch(cmd){
    case 1:hold=p||D[at++];return true;
    case 2:own[p]=at;at+=22;break;
    case 3:{const k=D[at++],v=D[at++];if(ok&&(k===3||k===4))loud(k-3,p,v);break;}
    case 6:case 8:{const f=noteFreq(D[at++]);if(ok){freq[p]=f;setFreq(p,f);}break;}
    case 7:if(ok){freq[p]&=0xDFFF;both(0xB0+p,freq[p]>>8);}break;
    case 9:{const n=D[at++];if(ok)strike(p,n);break;}
    case 12:{const n=D[at++];if(ok&&n<16)instrument(p,D,own[n]);break;}
    case 13:if(ok)slide[p].on=false;break;
    case 14:{const r=D[at++],v=(D[at++]<<8|D[at++])<<16>>16;if(ok)Object.assign(slide[p],{on:true,rate:r,step:v,sum:255});break;}
    case 15:if(p===15){at=from;break;}busy=false;return false;
    default:break;}}
  busy=false;return false;}
 function slides(){for(const c of [8,7]){const s=slide[c];if(!s.on)continue;s.sum+=s.rate;if(s.sum<256)continue;s.sum&=255;
  let f=freq[c]&0x3FF,oct=freq[c]>>8&0x1C;const key=freq[c]>>8&0x20;f+=s.step;
  if(s.step>=0){if(f>=0x2DE){f>>=1;if(!(f&0x3FF))f++;oct=oct+4&0x1C;}}else if(f<=0x184){f<<=1;if(!(f&0x3FF))f--;oct=oct-4&0x1C;}
  freq[c]=(f&0x3FF)|(oct|key)<<8;setFreq(c,freq[c]);}}
 start();
 return {play(bytes){data=bytes;pos=0;wait=0;subs=[];instr.fill(-1);playing=true;quiet(0,6);},stop(){playing=false;quiet(0,6);},
  /* effect number n out of a driver file; while one sounds, the footsteps (7 to 10) do not cut in */
  fx(file,n){const t=table(file);if(!t||n<0||n>180||(busy&&n>=7&&n<11))return false;const o=file[t+2*n]|file[t+2*n+1]<<8;if(o>=file.length)return false;fx=file;at=from=o;hold=0;own.fill(-1);slide[7].on=slide[8].on=false;hush();busy=true;return true;},
  tick(){if(playing&&data)song();if(busy&&!effect())return;slides();},hushFx(){busy=false;hush();},get playing(){return playing;},get sounding(){return busy;}};}
/* where a driver keeps its list of effects: read from the piece of it that starts one (the jump at 9 leads there; shl bx,1, mov ax,[bx+list]) */
const tables=new WeakMap();
function table(b){if(!b||b.length<1000)return 0;if(tables.has(b))return tables.get(b);let t=0;if(b[9]===0xE9){const s=12+(b[10]|b[11]<<8);for(let i=s;i<s+80&&i+6<b.length;i++)if(b[i]===0xD1&&b[i+1]===0xE3&&b[i+2]===0x8B&&b[i+3]===0x87){t=b[i+4]|b[i+5]<<8;break;}}if(t+362>b.length)t=0;tables.set(b,t);return t;}

/* ---------- in the page: an audio node that runs the driver and the synth ---------- */
function create(){let ctx=null,node=null,gain=null,chips=null,drv=null,acc=0,on=true,current=null,pending=null,level=.5;
 function start(){if(ctx)return true;const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
  try{ctx=new AC();}catch(e){return false;}chips=[Synth(ctx.sampleRate),Synth(ctx.sampleRate)];drv=Driver(chips);gain=ctx.createGain();gain.gain.value=level;
  node=ctx.createScriptProcessor(2048,0,2);const per=ctx.sampleRate/TICKS,dt=1/ctx.sampleRate;let tail=0;
  node.onaudioprocess=e=>{const R=e.outputBuffer.getChannelData(1),L=e.outputBuffer.getChannelData(0);if(!on||(!drv.playing&&!drv.sounding&&--tail<0)){R.fill(0);L.fill(0);return;}if(drv.playing||drv.sounding)tail=40;
   for(let i=0;i<R.length;i++){if((acc+=1)>=per){acc-=per;drv.tick();}R[i]=chips[0].sample(dt);L[i]=chips[1].sample(dt);}};
  node.connect(gain);gain.connect(ctx.destination);if(pending){drv.play(pending);pending=null;}return true;}
 return {
  /* play a song (its bytes); the same song again carries on */
  play(name,bytes){if(!bytes||name===current)return;current=name;if(!ctx){pending=bytes;return;}drv.play(bytes);},
  stop(){current=null;pending=null;if(drv)drv.stop();},
  /* one of the game's AdLib effects, out of the driver file given */
  fx(file,n){if(!file||!on||!start())return false;if(ctx.state==='suspended')ctx.resume();return drv.fx(file,n);},hushFx(){if(drv)drv.hushFx();},get sounding(){return !!drv&&drv.sounding;},
  unlock(){if(start()&&ctx.state==='suspended')ctx.resume();},
  set on(v){on=!!v;if(!on&&drv)drv.stop(),current=null;},get on(){return on;},
  setVolume(v){level=v;if(gain){gain.gain.cancelScheduledValues(0);gain.gain.value=v;}},
  /* die away over so many milliseconds, then stop */
  fade(ms){if(!gain||!ms){this.stop();return;}const t=ctx.currentTime,mine=current;gain.gain.setValueAtTime(gain.gain.value,t);gain.gain.linearRampToValueAtTime(0,t+ms/1000);setTimeout(()=>{if(current===mine)this.stop();gain.gain.cancelScheduledValues(0);gain.gain.value=level;},ms+30);},
  /* for tests: render seconds of a song, or of effect n of a driver file, without a page: [right, left] */
  _render(bytes,seconds,rate,n){const C=[Synth(rate),Synth(rate)],d=Driver(C),N=Math.floor(seconds*rate),out=[new Float32Array(N),new Float32Array(N)],per=rate/TICKS;let a=0;if(n==null)d.play(bytes);else d.fx(bytes,n);
   for(let i=0;i<N;i++){if((a+=1)>=per){a-=per;d.tick();}out[0][i]=C[0].sample(1/rate);out[1][i]=C[1].sample(1/rate);}return out;}};}
root.XeenMusic={create,table};
if(typeof module!=='undefined')module.exports=root.XeenMusic;
})(typeof window!=='undefined'?window:globalThis);
