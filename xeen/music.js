/* World of Xeen music: plays the game's own .m songs (from the player's files) on a small FM synth of our own, made to behave like
   the AdLib (OPL2) card the songs were written for. Not an exact copy of the chip: close enough to hear the game's tunes.

   The song format, as the game's AdLib driver reads it (one byte: high four bits the command, low four the channel or a number):
     0 call: go to the 2-byte offset that follows, and come back after it     1 wait: n ticks (n = the low bits, or the next byte)
     2 instrument n is the 26 bytes that follow (11 of them are the chip's settings)                       3, 7 nothing
     4 pitch wheel (2 bytes, not on AdLib)    5 skip 2 bytes    6 panning (1 byte, not on AdLib)
     8 1 byte; the channel's note is sent again                 9 note on: the note (top 3 bits the octave, low 5 a step), 1 byte unused
     10 volume: 2 bytes, the second is the volume when the first is 5                                         11 MIDI data up to 0xF7
     12 the channel takes instrument n (1 byte)                 13 stop sliding    14 slide (3 bytes)
     15 end: with 15, back from a call (or from the top, to loop); anything else ends the song
   The driver runs 72.8 times a second; channels 0-6 are the music's (7 and 8 are the sound effects'). */
(function(root){
'use strict';
const TICKS=72.8;
const NOTE_FNUM=[0,347,388,436,462,519,582,646,0,362,406,455,484,542,607,680,0,327,367,412,436,489,549,618];
const {Synth,OP1,OP2}=(typeof module!=='undefined'&&module.exports)?require('../audio/opl.js'):root.RabOPL;   // the shared chip (audio/opl.js)
/* ---------- the song driver ---------- */
function Driver(synth){let data=null,pos=0,wait=0,playing=false,subs=[],instr=new Array(16).fill(-1),volume=230;const chan=[];for(let c=0;c<9;c++)chan.push({freq:0,vol:63,tl:0});
 const w=(r,v)=>synth.write(r,v);
 const level=l=>{const keep=l&0xC0,t=Math.floor((0x3F-(l&0x3F))*volume/255);return keep|(0x3F-t);};
 const setFreq=(c,f)=>{w(0xA0+c,f&255);w(0xB0+c,(f>>8)&255);};
 const noteFreq=n=>NOTE_FNUM[n&0x1F]+((n&0xE0)<<5);
 function instrument(c,o){if(o<0||!data)return;let i=o;const b=()=>data[i++]|0;
  w(0x20+OP1[c],b());w(0x40+OP1[c],level(b()));w(0x60+OP1[c],b());w(0x80+OP1[c],b());w(0xE0+OP1[c],b());
  w(0x20+OP2[c],b());let tl=b();chan[c].tl=tl;if(tl>63)tl=63;w(0x40+OP2[c],level(tl));w(0x60+OP2[c],b());w(0x80+OP2[c],b());w(0xE0+OP2[c],b());w(0xC0+c,b());}
 function reset(){w(1,0x20);w(8,0);w(0xBD,0);for(let c=0;c<7;c++){chan[c].freq=0;setFreq(c,0);}}
 function tick(){if(!playing||!data)return;if(wait&&--wait>0)return;
  for(let guard=0;guard<4000;guard++){if(pos>=data.length){playing=false;return;}const b=data[pos++],cmd=b>>4,p=b&15;
   switch(cmd){
    case 0:if(subs.length<16){subs.push(pos+2);pos=data[pos]|data[pos+1]<<8;}else pos+=2;break;
    case 1:wait=p||data[pos++];return;
    case 2:instr[p]=pos;pos+=26;break;
    case 4:case 5:pos+=2;break;case 6:pos+=1;break;
    case 8:pos+=1;if(p<7)setFreq(p,chan[p].freq);break;
    case 9:if(p<7){const f=noteFreq(data[pos]);pos+=2;setFreq(p,f);chan[p].freq=f|0x2000;setFreq(p,chan[p].freq);}else pos+=2;break;
    case 10:{const k=data[pos++];if(k===5&&p<9){chan[p].vol=data[pos];w(0x40+OP2[p],level(data[pos])|(chan[p].tl&0xC0));}pos++;break;}
    case 11:while(pos<data.length&&data[pos++]!==0xF7);break;
    case 12:{const n=data[pos++];if(p<7)instrument(p,instr[n]);break;}
    case 14:pos+=3;break;
    case 15:if(p!==15){playing=false;reset();return;}pos=subs.length?subs.pop():0;break;
    default:break;}}
  playing=false;}   /* a song that never waits is broken: stop it */
 return {play(bytes){data=bytes;pos=0;wait=0;subs=[];instr.fill(-1);playing=true;reset();},stop(){playing=false;reset();},tick,get playing(){return playing;},set volume(v){volume=v;}};}

/* ---------- in the page: an audio node that runs the driver and the synth ---------- */
function create(){let ctx=null,node=null,gain=null,synth=null,drv=null,acc=0,on=true,current=null,pending=null,level=.5;
 function start(){if(ctx)return true;const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
  try{ctx=new AC();}catch(e){return false;}synth=Synth(ctx.sampleRate);drv=Driver(synth);gain=ctx.createGain();gain.gain.value=0.5;
  node=ctx.createScriptProcessor(4096,0,1);const per=ctx.sampleRate/TICKS,dt=1/ctx.sampleRate;
  node.onaudioprocess=e=>{const out=e.outputBuffer.getChannelData(0);if(!drv.playing||!on){out.fill(0);return;}
   for(let i=0;i<out.length;i++){if((acc+=1)>=per){acc-=per;drv.tick();}out[i]=synth.sample(dt);}};
  node.connect(gain);gain.connect(ctx.destination);if(pending){drv.play(pending);pending=null;}return true;}
 return {
  /* play a song (its bytes); the same song again carries on */
  play(name,bytes){if(!bytes||name===current)return;current=name;if(!ctx){pending=bytes;return;}drv.play(bytes);},
  stop(){current=null;pending=null;if(drv)drv.stop();},
  unlock(){if(start()&&ctx.state==='suspended')ctx.resume();},
  set on(v){on=!!v;if(!on&&drv)drv.stop(),current=null;},get on(){return on;},
  setVolume(v){level=v;if(gain){gain.gain.cancelScheduledValues(0);gain.gain.value=v;}},
  /* die away over so many milliseconds, then stop */
  fade(ms){if(!gain||!ms){this.stop();return;}const t=ctx.currentTime,mine=current;gain.gain.setValueAtTime(gain.gain.value,t);gain.gain.linearRampToValueAtTime(0,t+ms/1000);setTimeout(()=>{if(current===mine)this.stop();gain.gain.cancelScheduledValues(0);gain.gain.value=level;},ms+30);},
  /* for tests: render seconds of a song without a page */
  _render(bytes,seconds,rate){const s=Synth(rate),d=Driver(s),out=new Float32Array(Math.floor(seconds*rate)),per=rate/TICKS;let a=0;d.play(bytes);
   for(let i=0;i<out.length;i++){if((a+=1)>=per){a-=per;d.tick();}out[i]=s.sample(1/rate);}return out;}};}
root.XeenMusic={create};
if(typeof module!=='undefined')module.exports=root.XeenMusic;
})(typeof window!=='undefined'?window:globalThis);
