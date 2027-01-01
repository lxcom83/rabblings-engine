/* Rabblings Engine: Sierra's SCI1 sound, as Dynamix's games after 1990 shipped it (Aces Over Europe, and the other
   Dynamix games on the same drivers). Our own code, written from the public descriptions of Sierra's SCI sound
   resources and patch files and from the published register behaviour of the Yamaha YM3812 (OPL2) chip; it drives the
   shared chip in audio/adlib.js (RabAdlib.OPL). No emulator or interpreter code is copied (aces/FORMATS.md, "Sound").
     RabSci.readSound(bytes)   -> {tracks: Map(device -> [{ch, poly, prio, ev:[{t, s, a, b}]}]), loop, ticks}
                                  bytes: an SCI sound resource, with or without its two-byte 84 00 header; t in 60ths of a second
     RabSci.readPatch(bytes)   -> {name, ins:[96 x {mod:[20,40,60,80,E0], car:[..], fb, con}]}  (an SCI AdLib patch, "3.pat")
     RabSci.readMT32(bytes)    -> {timbres:[names], program:[96 names]}  (an SCI MT-32 patch, "1.pat": only the names are read)
     RabSci.readLevels(bytes)  -> the AdLib driver's velocity table, from the game's ADL driver (set patch.levels to use it)
     RabSci.Player(patch, rate)-> {play(slot, sound, {loop, vol}), stop(slot), bend(slot, semitones), volume(slot, v), playing(slot), render(out, n)}
                                  every slot is its own little chip, so effects never take the music's voices
     RabSci.workletSource()    -> the text of an AudioWorklet ('rab-sci') running the same Player off the page
   Devices in a sound: 0 AdLib, 12 (0x0C) Roland MT-32, 7 General MIDI, 18 (0x12) PC speaker, 19 (0x13) Tandy, 9, 6, 22 others. */
(function rabSci(root){
'use strict';
const A=(typeof module!=='undefined'&&module.exports)?require('./adlib.js'):root.RabAdlib;
const u16=(b,o)=>b[o]|b[o+1]<<8;
const ADLIB=0,MT32=12,GM=7,TICK=60;

/* ---------- a sound resource: a table of devices, each naming the channels it plays; each channel is a stream of
   (wait, MIDI event). A wait of F8 is 240 ticks and more wait follows; FC ends the channel. Channel 15 carries the
   loop point (program 127 on channel 15) and the game's cues. ---------- */
function readSound(bytes){let b=bytes;if(b[0]===0x84&&b[1]===0)b=b.subarray(2);
  let p=0;if(b[0]===0xF0)p=2;   /* a priority before the table */
  const dev=new Map(),parsed=new Map();
  while(p<b.length&&b[p]!==0xFF){const type=b[p++],list=[];
    while(p+6<=b.length&&b[p]!==0xFF){const off=u16(b,p+2),size=u16(b,p+4);p+=6;if(off+2>b.length)continue;
      let c=parsed.get(off);if(!c){c=channel(b,off,Math.min(b.length,off+size));parsed.set(off,c);}list.push(c);}
    p++;dev.set(type,list);}
  let loop=null,ticks=0;for(const c of parsed.values()){if(c.loop!=null&&(loop==null||c.loop<loop))loop=c.loop;ticks=Math.max(ticks,c.end);}
  return {tracks:dev,loop,ticks};}
function channel(b,o,end){const ch=b[o]&15,poly=b[o+1]&15,prio=b[o+1]>>4,ev=[];let p=o+2,t=0,run=0,loop=null;
  while(p<end){let d=0;while(b[p]===0xF8&&p<end){d+=240;p++;}d+=b[p++];t+=d;if(p>=end)break;
    let s=b[p];if(s&0x80){p++;run=s;}else s=run;if(!s)break;
    if(s===0xFC)break;
    if(s===0xF0){while(p<end&&b[p]!==0xF7)p++;p++;continue;}
    const hi=s>>4;let a=0,c=0;
    if(hi===0xC||hi===0xD){a=b[p++];}else{a=b[p++];c=b[p++];}
    if(s===0xCF&&a===127){loop=t;continue;}   /* the loop point */
    ev.push({t,s,a,b:c});}
  return {ch,poly,prio,ev,loop,end:t};}
/* the device's channels merged into one list in time order */
function merged(sound,device){const list=sound.tracks.get(device);if(!list)return null;const ev=[];for(const c of list)for(const e of c.ev)ev.push(e);ev.sort((x,y)=>x.t-y.t);return ev;}

/* ---------- the AdLib patch: 84/89 header, a name (its length first), then 48 instruments of 28 bytes, two bytes,
   and 48 more. An instrument is two operators of 13 bytes (key-scale level, multiple, feedback, attack, sustain level,
   sustained, decay, release, total level, tremolo, vibrato, key-scale rate, connection) and the two waveforms. ---------- */
function readPatch(bytes){let b=bytes,name='';if(b[0]===0x89){const n=b[1];name=String.fromCharCode(...b.subarray(2,2+n)).trim();b=b.subarray(2+n);}
  const ins=[],one=o=>{const op=k=>{const r=b.subarray(o+k*13,o+k*13+13);
      return [r[9]<<7|r[10]<<6|r[5]<<5|r[11]<<4|(r[1]&15),(r[0]&3)<<6|(r[8]&63),(r[3]&15)<<4|(r[6]&15),(r[4]&15)<<4|(r[7]&15),b[o+26+k]&3];};
    /* connection 1 is frequency modulation, as the AdLib instrument format has it (the chip's bit is the other way about) */
    return {mod:op(0),car:op(1),fb:b[o+2]&7,con:b[o+12]?0:1};};
  for(let i=0;i<48&&i*28+28<=b.length;i++)ins.push(one(i*28));
  for(let i=0;i<48&&1346+i*28+28<=b.length;i++)ins.push(one(1346+i*28));
  return {name,ins};}

/* ---------- the MT-32 patch: three 20-letter screen messages, the volume and reverb, 48 patches of 8 bytes,
   the count of timbres and the timbres (246 bytes, the name first), then the patches 48-95. Only the names are read:
   they say what each program is (MACHGUN, BIGEXP-CS, PLAYENG3, ...). ---------- */
function readMT32(bytes){let b=bytes;if(b[0]===0x89){b=b.subarray(2+b[1]);}
  let p=-1;for(let i=60;i<240;i++)if(b[i]<4&&b[i+2]<=48&&b[i+3]<=100&&b[i+8]<4&&b[i+10]===b[i+2]&&b[i+11]===b[i+3]&&b[i+16]<4&&b[i+18]===b[i+2]){p=i;break;}
  if(p<0)return {timbres:[],program:[]};
  const nt=b[p+384],timbres=[];for(let k=0;k<nt;k++){const o=p+385+k*246;timbres.push(String.fromCharCode(...b.subarray(o,o+10)).replace(/\0.*$/,'').trim());}
  const program=[],at=(o,k)=>{const e=b.subarray(o+k*8,o+k*8+2);return e[0]===2?timbres[e[1]]||'':'';};
  for(let k=0;k<48;k++)program.push(at(p,k));const q=p+385+nt*246+2;if(q+384<=b.length)for(let k=0;k<48;k++)program.push(at(q,k));
  return {timbres,program};}

/* ---------- the AdLib driver's velocity table (64 levels, 0 then 12 up to 63), read from the game's own ADL driver
   (the ADL chunk of SX0.OVL or ADL.DRV) so none of its bytes need be kept here; null when it is not found ---------- */
function readLevels(bytes){if(!bytes)return null;for(let i=0;i+64<=bytes.length;i++){if(bytes[i]!==0||bytes[i+1]<8||bytes[i+1]>24||bytes[i+63]!==63)continue;
    let ok=true;for(let k=2;k<64&&ok;k++)ok=bytes[i+k]>=bytes[i+k-1]&&bytes[i+k]-bytes[i+k-1]<=3;if(ok)return Array.from(bytes.subarray(i,i+64));}
  return null;}

/* ---------- the driver: sixteen MIDI channels on the nine voices of one chip, in the manner of Sierra's AdLib driver ---------- */
const CHIP=49716,fnum=n=>{const f=440*Math.pow(2,(n-69)/12);let b=0,fn=f*1048576/CHIP;while(fn>=1024&&b<7){b++;fn/=2;}return [Math.max(0,Math.min(1023,Math.round(fn))),b];};
class Driver{
  constructor(patch,rate){this.patch=patch;this.opl=new A.OPL(rate);this.reset();}
  reset(){this.mc=Array.from({length:16},()=>({prog:0,vol:127,bend:8192,sus:false}));this.v=Array.from({length:9},()=>({ch:-1,note:-1,age:0,prog:-1,held:false,vel:0}));this.age=0;for(let i=0;i<9;i++)this.opl.keyOff(i);this.shift=0;}
  pick(ch){let best=-1,ba=Infinity;
    for(let i=0;i<9;i++){const v=this.v[i];if(v.ch<0&&v.prog===this.mc[ch].prog)return i;}             /* a free voice already holding the instrument */
    for(let i=0;i<9;i++){const v=this.v[i];if(v.ch<0&&v.age<ba){ba=v.age;best=i;}}if(best>=0)return best;
    for(let i=0;i<9;i++){const v=this.v[i];if(v.age<ba){ba=v.age;best=i;}}return best;}                 /* else the oldest note */
  level(i){const v=this.v[i],c=this.opl.ch[i],T=this.patch.ins[v.prog];if(!T)return;const m=this.mc[v.ch];
    /* loudness: the instrument's own level, scaled by the note's velocity and the channel's volume */
    const L=this.patch.levels,vl=L?L[Math.min(63,v.vel>>1)]/63:Math.sqrt(v.vel/127);   /* the driver's own velocity table when the game's ADL driver is given */
    const k=Math.max(0,Math.min(1,vl*(m.vol/127)*(this.gain==null?1:this.gain))),sc=tl=>63-Math.floor((63-tl)*k);
    c.c.tl=sc(T.car[1]&63);if(c.con)c.m.tl=sc(T.mod[1]&63);}
  pitch(i){const v=this.v[i],c=this.opl.ch[i],m=this.mc[v.ch];const [f,bl]=fnum(v.note+(m.bend-8192)/8192*2+this.shift);c.fnum=f;c.block=bl;}
  on(ch,note,vel){if(ch===15)return;if(!vel)return this.off(ch,note);const m=this.mc[ch],T=this.patch.ins[m.prog];if(!T)return;
    const i=this.pick(ch),v=this.v[i],c=this.opl.ch[i];this.opl.keyOff(i);
    c.m.set(T.mod);c.c.set(T.car);c.fb=T.fb;c.con=T.con;Object.assign(v,{ch,note,vel,prog:m.prog,age:++this.age,held:false});
    this.level(i);this.pitch(i);this.opl.keyOn(i);}
  off(ch,note){for(let i=0;i<9;i++){const v=this.v[i];if(v.ch===ch&&v.note===note){if(this.mc[ch].sus){v.held=true;continue;}v.ch=-1;this.opl.keyOff(i);}}}
  event(e){const s=e.s,ch=s&15,hi=s>>4,m=this.mc[ch];
    if(hi===9)this.on(ch,e.a,e.b);else if(hi===8)this.off(ch,e.a);
    else if(hi===0xC)m.prog=e.a;
    else if(hi===0xE){m.bend=e.b<<7|e.a;for(let i=0;i<9;i++)if(this.v[i].ch===ch)this.pitch(i);}
    else if(hi===0xB){if(e.a===7){m.vol=e.b;for(let i=0;i<9;i++)if(this.v[i].ch===ch)this.level(i);}
      else if(e.a===64){m.sus=e.b>=64;if(!m.sus)for(let i=0;i<9;i++){const v=this.v[i];if(v.ch===ch&&v.held){v.ch=-1;v.held=false;this.opl.keyOff(i);}}}
      else if(e.a===123||e.a===120){for(let i=0;i<9;i++)if(this.v[i].ch===ch){this.v[i].ch=-1;this.opl.keyOff(i);}}}}
  relevel(){for(let i=0;i<9;i++)if(this.v[i].ch>=0)this.level(i);}
  repitch(){for(let i=0;i<9;i++)if(this.v[i].ch>=0)this.pitch(i);}
  busy(){for(const c of this.opl.ch)if(c.m.stage!==4||c.c.stage!==4)return true;return false;}
}

/* ---------- the player: slots, each a sound on its own chip, stepped 60 times a second ---------- */
class Player{
  constructor(patch,rate){this.patch=patch;this.rate=rate||44100;this.slots=new Map();this.master=1;this.tmp=new Float32Array(0);}
  slot(name){let s=this.slots.get(name);if(!s){s={d:new Driver(this.patch,this.rate),ev:null,pos:0,t:0,acc:0,loop:false,vol:1,rate:1};this.slots.set(name,s);}return s;}
  play(name,sound,o){o=o||{};const s=this.slot(name);s.d.reset();s.ev=merged(sound,o.device==null?ADLIB:o.device)||[];s.loopAt=sound.loop||0;s.ticks=sound.ticks;s.pos=0;s.t=0;s.acc=0;s.loop=!!o.loop;if(o.vol!=null)s.vol=o.vol;s.d.gain=1;s.on=true;}
  stop(name){const s=this.slots.get(name);if(!s)return;s.ev=null;s.on=false;s.d.reset();}
  playing(name){const s=this.slots.get(name);return !!(s&&s.ev);}
  bend(name,semi){const s=this.slots.get(name);if(!s)return;s.d.shift=semi;s.d.repitch();}            /* the whole sound up or down, for an engine's revs */
  volume(name,v){this.slot(name).vol=v;}
  tick(s){if(!s.ev)return;const ev=s.ev;
    while(s.pos<ev.length&&ev[s.pos].t<=s.t)s.d.event(ev[s.pos++]);
    if(s.pos>=ev.length&&s.t>=s.ticks){if(s.loop&&ev.length){s.pos=0;while(s.pos<ev.length&&ev[s.pos].t<s.loopAt)s.pos++;s.t=s.loopAt;
        /* notes still sounding at the loop end are let go, as the driver's own end of track does */
        if(!s.loopAt)for(let i=0;i<9;i++){s.d.v[i].ch=-1;s.d.opl.keyOff(i);}return;}
      s.ev=null;}
    s.t++;}
  render(out,n){out.fill(0,0,n);if(this.tmp.length<n)this.tmp=new Float32Array(n);const per=this.rate/TICK;
    for(const s of this.slots.values()){if(!s.ev&&!s.d.busy())continue;const t=this.tmp;let i=0;
      while(i<n){if(s.acc<=0){this.tick(s);s.acc+=per;}const k=Math.min(n-i,Math.ceil(s.acc));t.fill(0,0,k);s.d.opl.render(t,k,1);for(let j=0;j<k;j++)out[i+j]+=t[j]*s.vol*.3*this.master;i+=k;s.acc-=k;}}
    /* the card's output is coupled through a capacitor: no standing offset (half-sine waves would otherwise sit above zero) */
    let x1=this.x1||0,y1=this.y1||0;const R=1-2*Math.PI*18/this.rate;
    for(let j=0;j<n;j++){const x=out[j],y=x-x1+R*y1;x1=x;y1=y;out[j]=y>1?1:y<-1?-1:y;}this.x1=x1;this.y1=y1;}
}

/* the browser side: an AudioWorklet running the shared chip and this same file */
function workletSource(){return A.workletSource().replace(/registerProcessor\("rab-adlib",RabAdlibProc\);/,'')+'\n('+rabSci.toString()+')(globalThis);\n'+
 'class RabSciProc extends AudioWorkletProcessor{constructor(){super();this.p=null;this.sounds=new Map();this.port.onmessage=e=>{const m=e.data;if(m.quit){this.gone=true;return;}'+
 'if(m.patch)this.p=new RabSci.Player(m.patch,sampleRate);if(m.sound)this.sounds.set(m.sound.name,m.sound.data);if(!this.p)return;'+
 'if(m.play){const d=this.sounds.get(m.play.sound);if(d)this.p.play(m.play.slot,d,m.play);}if(m.stop)this.p.stop(m.stop);if(m.bend)this.p.bend(m.bend.slot,m.bend.semi);'+
 'if(m.volume)this.p.volume(m.volume.slot,m.volume.v);if(m.master!=null)this.p.master=m.master;};}'+
 'process(i,o){if(this.gone)return false;const out=o[0],a=out[0];if(this.p)this.p.render(a,a.length);else a.fill(0);for(let c=1;c<out.length;c++)out[c].set(a);return true;}}'+
 'registerProcessor("rab-sci",RabSciProc);';}

const api={readSound,readPatch,readLevels,readMT32,merged,Driver,Player,workletSource,fnum,ADLIB,MT32,GM,TICK};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSci=api;
})(typeof self!=='undefined'?self:this);
