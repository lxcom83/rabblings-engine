/* World of Xeen music and AdLib sound effects: plays the game's own .m songs, and the effects that sit inside its Sound Blaster Pro driver
   (the file 'promus' in the player's XEEN.CC, INTRO.CC or SWRD.CC), on two of the engine's FM chips (audio/adlib.js), one for each speaker, as that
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
(function xeenMusic(root){
'use strict';
const TICKS=1193182/0x4006;   // the timer's own setting (promus 0285)
const NOTE_FNUM=[0,347,388,436,462,519,582,646,0,362,406,455,484,542,607,680,0,327,367,412,436,489,549,618];
const A=(typeof module!=='undefined'&&module.exports)?require('../audio/adlib.js'):root.RabAdlib,OP1=[0,1,2,8,9,10,16,17,18],OP2=[3,4,5,11,12,13,19,20,21];
/* the engine's AdLib chip (audio/adlib.js) worked by its registers, as this driver does. Measured against the original in DOSBox: town.m 0.91, outdoors.m 0.93, effects 0.88 to 0.99.
   fill(out, from, n) adds the next n samples */
function Synth(rate){const o=new A.OPL(rate),R=new Uint8Array(256),at={};o.deep=[false,false];for(let c=0;c<9;c++){at[OP1[c]]=o.ch[c].m;at[OP2[c]]=o.ch[c].c;}
 return {write(r,v){r&=255;v&=255;const was=R[r];R[r]=v;
   if((r>=0x20&&r<0xA0)||r>=0xE0){const k=r&31;if(at[k])at[k].set([R[0x20+k],R[0x40+k],R[0x60+k],R[0x80+k],R[1]&0x20?R[0xE0+k]:0]);}
   else if(r===0xBD)o.deep=[!!(v&128),!!(v&64)];
   else if(r>=0xC0&&r<0xC9){const q=o.ch[r&15];q.fb=v>>1&7;q.con=v&1;}
   else if((r>=0xA0&&r<0xA9)||(r>=0xB0&&r<0xB9)){const c=r&15,h=R[0xB0+c],q=o.ch[c];q.fnum=R[0xA0+c]|(h&3)<<8;q.block=h>>2&7;if(r>=0xB0){if((h&32)&&!(was&32))o.keyOn(c);else if(!(h&32)&&(was&32))o.keyOff(c);}}},
  fill(out,from,n){if(n>0)o.render(out.subarray(from,from+n),n,.2);}};}
/* run the driver and the two chips for a while: from tick to tick, a stretch at a time */
function pour(drv,chips,outs,clock,per){const N=outs[0].length;for(let i=0;i<N;){if(clock.left<1){drv.tick();clock.left+=per;}const n=Math.min(N-i,Math.max(1,Math.floor(clock.left)));chips[0].fill(outs[0],i,n);chips[1].fill(outs[1],i,n);clock.left-=n;i+=n;}}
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

/* ---------- in the page: a node that runs the driver and the chips ---------- */
/* the driver and its chips by themselves, for whichever thread they run on: do(message), pour(right, left) */
function Player(rate){const chips=[Synth(rate),Synth(rate)],drv=Driver(chips),clock={left:0},per=rate/TICKS;let tail=0;
 return {do(m){if(m.song)drv.play(m.song);if(m.stop)drv.stop();if(m.hush)drv.hushFx();if(m.fx)drv.fx(m.fx,m.n);},
  pour(R,L){R.fill(0);L.fill(0);if(!drv.playing&&!drv.sounding&&--tail<0)return false;if(drv.playing||drv.sounding)tail=Math.ceil(rate*2/R.length);pour(drv,chips,[R,L],clock,per);return true;},
  get playing(){return drv.playing;},get sounding(){return drv.sounding;}};}
/* in an AudioWorklet this same file registers itself there (with audio/adlib.js's text before it) */
if(typeof root.registerProcessor==='function'){root.registerProcessor('xeen-adlib',class extends root.AudioWorkletProcessor{constructor(){super();const P=this.p=Player(root.sampleRate);this.was=null;this.port.onmessage=e=>P.do(e.data);}
 process(i,o){const [L,R]=o[0];this.p.pour(R||L,L);const s=this.p.sounding;if(s!==this.was){this.was=s;this.port.postMessage(s);}return true;}});return;}
const source=()=>A.workletSource().replace(/registerProcessor\("rab-adlib",RabAdlibProc\);/,'')+'\n('+xeenMusic.toString()+')(globalThis);';
/* (game) how loud the chips are beside the recorded sounds: measured in DOSBox with the card's own mixer as the game sets it, 6.6 to 1 (sound.js has the other half) */
const LOUD=2.85;
function create(opts){const mix=opts&&opts.mixer;let ctx=null,gain=null,send=null,busy=false,on=true,current=null,pending=null,level=LOUD;
 function start(){if(ctx)return true;ctx=mix?mix.context():null;if(!ctx)return false;gain=ctx.createGain();gain.gain.value=level;gain.connect(mix.output());
  /* on the sound thread where the browser has one, so that a busy page never makes the music stumble; until it is ready, messages wait */
  const wait=[];send=m=>wait.push(m);const ready=f=>{send=f;for(const m of wait)f(m);};
  const plain=()=>{const P=Player(ctx.sampleRate),node=ctx.createScriptProcessor(2048,0,2);node.onaudioprocess=e=>{P.pour(e.outputBuffer.getChannelData(1),e.outputBuffer.getChannelData(0));busy=P.sounding;};node.connect(gain);ready(m=>P.do(m));};
  if(!ctx.audioWorklet||!root.AudioWorkletNode)plain();else{const u=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));
   ctx.audioWorklet.addModule(u).then(()=>{const node=new root.AudioWorkletNode(ctx,'xeen-adlib',{numberOfInputs:0,outputChannelCount:[2]});node.port.onmessage=e=>{busy=e.data;};node.connect(gain);api.thread='sound';ready(m=>node.port.postMessage(m));}).catch(e=>{console.warn('The music runs on the page itself: '+e.message);plain();}).finally(()=>URL.revokeObjectURL(u));}
  if(pending){send({song:pending});pending=null;}return true;}
 const api={
  /* play a song (its bytes); the same song again carries on */
  play(name,bytes){if(!bytes||name===current)return;current=name;if(!ctx){pending=bytes;return;}send({song:bytes});},
  stop(){current=null;pending=null;if(send)send({stop:1});},
  /* one of the game's AdLib effects, out of the driver file given */
  fx(file,n){if(!file||!on||!start())return false;if(ctx.state==='suspended'&&!XeenClock.held)ctx.resume();const t=table(file);if(!t||n<0||n>180||(busy&&n>=7&&n<11))return false;send({fx:file,n});return true;},hushFx(){if(send)send({hush:1});},get sounding(){return busy;},
  unlock(){if(start()&&ctx.state==='suspended'&&!XeenClock.held)ctx.resume();},
  set on(v){on=!!v;if(!on&&send)send({stop:1}),current=null;},get on(){return on;},
  setVolume(v){level=v*2*LOUD;v=level;if(gain){gain.gain.cancelScheduledValues(0);gain.gain.value=v;}},
  /* die away over so many milliseconds, then stop */
  fade(ms){if(!gain||!ms){this.stop();return;}const t=ctx.currentTime,mine=current;gain.gain.setValueAtTime(gain.gain.value,t);gain.gain.linearRampToValueAtTime(0,t+ms/1000);const over=()=>{const left=t+ms/1000-ctx.currentTime;if(left>0){setTimeout(over,left*1000+30);return;}if(current===mine)this.stop();gain.gain.cancelScheduledValues(0);gain.gain.value=level;};setTimeout(over,ms+30);}   /* by the sound's own time, whatever the game's clock does */,
  /* for tests: render seconds of a song, or of effect n of a driver file, without a page: [right, left] */
  _render(bytes,seconds,rate,n){const C=[Synth(rate),Synth(rate)],d=Driver(C),N=Math.floor(seconds*rate),out=[new Float32Array(N),new Float32Array(N)],clock={left:0};if(n==null)d.play(bytes);else d.fx(bytes,n);
   pour(d,C,out,clock,rate/TICKS);return out;}};
 return api;}
root.XeenMusic={create,table,source};
if(typeof module!=='undefined')module.exports=root.XeenMusic;
})(typeof window!=='undefined'?window:globalThis);
