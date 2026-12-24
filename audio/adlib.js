/* Rabblings Engine: the fuller AdLib player, shared by every game (Master Rules, "Shared resources"). Our own code,
   written from the published behaviour of the Yamaha YM3812 (OPL2) chip and from the public descriptions of Miles'
   XMI songs and AdLib instrument banks; no emulator code is copied. Its modulation depth and envelopes were fitted
   against the original games playing in DOSBox (Ultima Underworld's songs scored 0.92 and 0.94 on chroma against them).
     RabAdlib.readXMI(bytes, which) -> a song (notes carry their own length; 120 ticks a second; loops by controllers 116/117)
     RabAdlib.readAD(bytes)         -> an instrument bank (.AD), including Origin's time-variant effects (TVFX)
     RabAdlib.Player(bank, rate)    -> {play(song, loop), stop(), effect({patch, note, vel, len}), render(out, n), musicVol, fxVol}
     RabAdlib.workletSource()       -> the text of an AudioWorklet ('rab-adlib') that runs this same player off the page
   Works in node (render to samples, for tests) and in the browser.
   Migration note: audio/opl.js and audio/miles.js are the older, lighter AdLib player still used by World of Xeen
   and Realms of Arkania. They move to this one when those games are next opened; nothing new should use them. */
(function rabAdlib(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32be=(b,o)=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0,tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);

/* ---------- XMI: Miles' extended MIDI. Notes carry their own length; time runs at 120 ticks a second ---------- */
function readXMI(b,which){if(!b)return null;const songs=[];
  const walk=(o,end)=>{while(o+8<=end){const id=tag(b,o),len=u32be(b,o+4),body=o+8;
      if(id==='FORM'||id==='CAT '){walk(body+4,body+len);}
      else if(id==='EVNT')songs.push(events(body,body+len));
      o=body+len+(len&1);}};
  const events=(o,end)=>{const ev=[];let t=0,run=0;
    while(o<end){let st=b[o];
      if(st<0x80){t+=st;o++;continue;}                       /* a wait: bytes below 128 add up */
      o++;const hi=st>>4,ch=st&15;
      if(st===0xff){const type=b[o++];let n=0,k;do{k=b[o++];n=(n<<7)|(k&127);}while(k&128);if(type===0x2f){ev.push({t,type:'end'});break;}o+=n;continue;}
      if(st===0xf0||st===0xf7){let n=0,k;do{k=b[o++];n=(n<<7)|(k&127);}while(k&128);o+=n;continue;}
      if(hi===0x9){const note=b[o++],vel=b[o++];let d=0,k;do{k=b[o++];d=(d<<7)|(k&127);}while(k&128);ev.push({t,type:'on',ch,note,vel,dur:d});}
      else if(hi===0x8){o+=2;}
      else if(hi===0xb){const c=b[o++],v=b[o++];ev.push({t,type:'cc',ch,c,v});}
      else if(hi===0xc){ev.push({t,type:'prog',ch,p:b[o++]});}
      else if(hi===0xe){const l=b[o++],h=b[o++];ev.push({t,type:'bend',ch,v:(h<<7|l)-8192});}
      else if(hi===0xa){o+=2;}else if(hi===0xd){o+=1;}}
    return ev;};
  walk(0,b.length);return songs[which||0]||songs[0]||null;}

/* ---------- an .AD instrument bank (Miles' Global Timbre Library). In Ultima Underworld's UW.AD: bank 0 music, bank 1 sound effects, bank 127 drums (one per note) ---------- */
function readAD(b){const map=new Map();if(!b)return map;let o=0;
  for(;o+6<=b.length;o+=6){const p=b[o],bank=b[o+1];if(p===0xff&&bank===0xff)break;const off=b[o+2]|b[o+3]<<8|b[o+4]<<16|b[o+5]<<24;if(off+14>b.length)continue;
    const len=b[off]|b[off+1]<<8,r=b.subarray(off,off+Math.max(14,len));
    if(len>14&&r[3]===2){map.set(bank<<8|p,{tv:r});continue;}   /* Origin's time-variant sound effect (TVFX) */
    map.set(bank<<8|p,{transpose:(r[2]<<24>>24),mod:[r[3],r[4],r[5],r[6],r[7]],fb:r[8],car:[r[9],r[10],r[11],r[12],r[13]]});}
  return map;}

/* ---------- the FM chip ---------- */
const KSLM=[0,.5,.25,1],MOD=2,VEL=[82,85,88,91,94,97,100,103,106,109,112,115,118,121,124,127];   /* modulation depth in cycles; fitted against the original in DOSBox */const CHIP=49716,MUL=[.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const KSL_DB=[0,9,12,13.875,15,16.125,16.875,17.625,18,18.75,19.125,19.5,19.875,20.25,20.625,21];
/* how long a whole attack (silence to full) and a whole decay (full to silence, 96 dB) take at rate 1, in seconds;
   every step of rate halves it, and the key-scale part of a rate adds quarters */
const ATTACK1=2.82624,DECAY1=39.28064;
class Op{constructor(){this.ph=0;this.env=96;this.stage=4;this.o1=0;this.o2=0;this.set([0,63,0,0,0]);}
  set(r){this.am=r[0]>>7&1;this.vib=r[0]>>6&1;this.sus=r[0]>>5&1;this.ksr=r[0]>>4&1;this.mul=MUL[r[0]&15];this.ksl=r[1]>>6;this.tl=r[1]&63;this.ar=r[2]>>4;this.dr=r[2]&15;this.sl=r[3]>>4;this.rr=r[3]&15;this.ws=r[4]&3;}
}
class OPL{
  constructor(rate){this.out=rate||44100;this.rate=CHIP;this.buf=new Float32Array(0);this.pos=0;this.prev=0;this.ch=Array.from({length:9},()=>({m:new Op(),c:new Op(),fnum:0,block:0,on:false,fb:0,con:0}));this.t=0;this.deep=[true,true];}   /* the driver sets deep tremolo and deep vibrato */
  /* the rate of an envelope stage, with key scaling */
  eff(op,r,ch){if(!r)return 0;const k=(ch.block<<1)|(ch.fnum>>9);return Math.min(63,r*4+(op.ksr?k:k>>2));}
  keyOn(i){const c=this.ch[i];for(const o of [c.m,c.c]){o.stage=0;o.ph=0;}c.on=true;}
  keyOff(i){const c=this.ch[i];for(const o of [c.m,c.c])if(o.stage<3)o.stage=3;c.on=false;}
  envStep(op,ch,dt){const s=op.stage;
    if(s===0){const r=this.eff(op,op.ar,ch);if(r>=60){op.env=0;op.stage=1;return;}if(r<4){return;}
      const T=ATTACK1/Math.pow(2,(r>>2)-1)/(1+(r&3)/4);       /* exponential rise, as the chip does: fast at first */
      op.env-=(op.env+8)*dt/T*3.2;if(op.env<=0){op.env=0;op.stage=1;}return;}
    if(s===1){const slv=op.sl===15?93:op.sl*3;const r=this.eff(op,op.dr,ch);if(r>=4){op.env+=96*dt/(DECAY1/Math.pow(2,(r>>2)-1)/(1+(r&3)/4));}if(op.env>=slv){op.env=slv;op.stage=2;}return;}
    if(s===2){if(op.sus)return;const r=this.eff(op,op.rr,ch);if(r>=4)op.env+=96*dt/(DECAY1/Math.pow(2,(r>>2)-1)/(1+(r&3)/4));if(op.env>=96){op.env=96;op.stage=4;}return;}
    if(s===3){const r=this.eff(op,op.rr,ch);if(r>=4)op.env+=96*dt/(DECAY1/Math.pow(2,(r>>2)-1)/(1+(r&3)/4));if(op.env>=96){op.env=96;op.stage=4;}}}
  wave(ws,p){p-=Math.floor(p);const s=Math.sin(p*2*Math.PI);if(ws===0)return s;if(ws===1)return p<.5?s:0;if(ws===2)return Math.abs(s);return (p%.5)<.25?Math.abs(s):0;}
  gain(op,ch,trem){const ksl=op.ksl?Math.max(0,KSL_DB[ch.fnum>>6]-6*(7-ch.block))*KSLM[op.ksl]:0;const db=op.env+op.tl*.75+ksl+(op.am?trem:0);return db>=96?0:Math.pow(10,-db/20);}
  /* fill a float buffer at the output rate, adding: the chip runs at its own 49716 Hz (so very high tones fold
     back the way they do on the real chip), then is resampled */
  render(out,n,vol){const step=this.rate/this.out,total=Math.floor(this.pos+n*step);
    if(this.buf.length<total+2)this.buf=new Float32Array(total*2+4);const b=this.buf;b[0]=this.prev;b.fill(0,1,total+2);this.chip(b.subarray(1),total);
    for(let i=0;i<n;i++){const x=this.pos+i*step,k=Math.min(total-1,Math.floor(x)),f=Math.min(1,x-k);out[i]+=(b[k]*(1-f)+b[k+1]*f)*vol;}
    this.prev=b[total];this.pos=this.pos+n*step-total;}
  chip(out,n){const vol=1;const dt=1/this.rate,vibD=this.deep[1]?14:7,tremD=this.deep[0]?4.8:1;
    for(let i=0;i<n;i++){this.t+=dt;const trem=(1-Math.cos(this.t*2*Math.PI*3.7))/2*tremD,vib=Math.pow(2,Math.sin(this.t*2*Math.PI*6.1)*vibD/1200);let mix=0;
      for(const c of this.ch){const m=c.m,k=c.c;if(m.stage===4&&k.stage===4)continue;
        const f=c.fnum*Math.pow(2,c.block)*CHIP/1048576;
        this.envStep(m,c,dt);this.envStep(k,c,dt);
        m.ph+=f*m.mul*(m.vib?vib:1)*dt;k.ph+=f*k.mul*(k.vib?vib:1)*dt;
        const fbk=c.fb?(m.o1+m.o2)/2*Math.pow(2,c.fb-1)/32:0;   /* in cycles: pi/16 at 1 up to 4 pi at 7 */
        const mo=this.wave(m.ws,m.ph+fbk)*this.gain(m,c,trem);m.o2=m.o1;m.o1=mo;
        if(c.con){mix+=mo+this.wave(k.ws,k.ph)*this.gain(k,c,trem);}
        else mix+=this.wave(k.ws,k.ph+mo*MOD)*this.gain(k,c,trem);}
      out[i]+=mix*vol;}}
}

/* ---------- Origin's time-variant effects (TVFX): a note whose pitch, levels, feedback, multipliers and waveforms
   each follow a little list of commands, stepped 60 times a second. Written from khedoros' published description
   of the format (opl2XmiPlayer, tvfx.md); the code is ours. ---------- */
const TV_N=8;   /* frequency, level 0, level 1, priority, feedback, multiplier 0, multiplier 1, waveforms */
class TVFX{
  constructor(rec,opl,i){const w=o=>rec[o]|rec[o+1]<<8;this.r=rec;this.w=w;this.opl=opl;this.i=i;this.dur=w(4)+1;
    this.init=[];this.on=[];this.off=[];for(let k=0;k<TV_N;k++){this.init.push(w(6+k*6));this.on.push(w(8+k*6));this.off.push(w(10+k*6));}
    this.base=this.on[0];this.cmd=2+this.base;   /* command lists start where the frequency's key-on list does */
    const ext=this.base===0x3c;this.env=ext?{on:[rec[0x36],rec[0x37],rec[0x38],rec[0x39]],off:[rec[0x3a],rec[0x3b],rec[0x3c],rec[0x3d]]}:null;
    this.el=Array.from({length:TV_N},()=>({v:0,count:1,inc:0,at:0}));this.done=false;this.released=false;this.start();}
  start(){for(let k=0;k<TV_N;k++)Object.assign(this.el[k],{v:this.init[k],count:1,inc:0,at:(this.on[k]-this.base)>>1});
    this.avekm=[0x20,0x20];this.fbc=0;this.ksltl=[0,0];this.block=0x20;const c=this.opl.ch[this.i];
    const e=this.env?this.env.on:[0x0f,0xff,0x0f,0xff];   /* carrier SR, AD, modulator SR, AD */
    this.adsr(c.c,e[1],e[0]);this.adsr(c.m,e[3],e[2]);this.all();for(const o of [c.m,c.c]){o.stage=0;o.ph=0;}c.on=true;}
  release(){if(this.released)return;this.released=true;for(let k=0;k<TV_N;k++)Object.assign(this.el[k],{count:1,inc:0,at:(this.off[k]-this.base)>>1});
    this.avekm=[0x20,0x20];this.fbc=0;this.ksltl=[0,0];this.block=0x20;const c=this.opl.ch[this.i];if(this.env){const e=this.env.off;this.adsr(c.c,e[1],e[0]);this.adsr(c.m,e[3],e[2]);}this.all();this.left=90;}
  adsr(op,ad,sr){op.ar=ad>>4;op.dr=ad&15;op.sl=sr>>4;op.rr=sr&15;}
  word(i){const o=this.cmd+i*2;return o+1<this.r.length?this.w(o):0;}
  run(k){const E=this.el[k];for(let n=0;n<10;n++){const c=this.word(E.at),d=this.word(E.at+1);
      if(c===0){E.at+=(d<<16>>16)>>1;continue;}
      if(c===0xffff){E.v=d;this.dirty|=1<<k;E.at+=2;continue;}
      if(c===0xfffe){if(k===0){this.block=d>>8;this.dirty|=1;}else if(k===1){this.ksltl[0]=d&255;this.dirty|=2;}else if(k===2){this.ksltl[1]=d&255;this.dirty|=4;}else if(k===4){this.fbc=d>>8;this.dirty|=16;}else if(k===5){this.avekm[0]=d&255;this.dirty|=32;}else if(k===6){this.avekm[1]=d&255;this.dirty|=64;}E.at+=2;continue;}
      E.count=c;E.inc=d<<16>>16;E.at+=2;return;}}
  /* one sixtieth of a second */
  tick(){if(this.done)return;this.dirty=0;
    for(let k=0;k<TV_N;k++){const E=this.el[k];if(E.inc){E.v=(E.v+E.inc)&0xffff;this.dirty|=1<<k;}if(--E.count<=0)this.run(k);}
    this.apply();if(!this.released&&--this.dur<=0)this.release();else if(this.released&&--this.left<=0){this.done=true;this.opl.keyOff(this.i);}}
  all(){this.dirty=0xff;this.apply();}
  apply(){const c=this.opl.ch[this.i],v=this.el.map(e=>e.v),d=this.dirty;
    if(d&32){const a=this.avekm[0]|(v[5]>>12);c.m.set([a,c.m.ksl<<6|c.m.tl,c.m.ar<<4|c.m.dr,c.m.sl<<4|c.m.rr,c.m.ws]);}
    if(d&64){const a=this.avekm[1]|(v[6]>>12);c.c.set([a,c.c.ksl<<6|c.c.tl,c.c.ar<<4|c.c.dr,c.c.sl<<4|c.c.rr,c.c.ws]);}
    if(d&2){const t=(~(v[1]>>10))&63;c.m.tl=t;c.m.ksl=this.ksltl[0]>>6;}
    if(d&4){const t=(~(v[2]>>10))&63;c.c.tl=t;c.c.ksl=this.ksltl[1]>>6;}
    if(d&128){c.m.ws=(v[7]>>8)&3;c.c.ws=v[7]&3;}
    if(d&16){c.fb=((v[4]>>12)&14)>>1;c.con=this.fbc&1;}
    if(d&1){const f=v[0]>>6;c.fnum=f&1023;c.block=(this.block>>2)&7;if(!(this.block&0x20)&&c.on){this.opl.keyOff(this.i);}}}
}

/* ---------- a driver in the manner of Miles' AdLib driver: channels, voices, instruments, volume ---------- */
const FNUM=n=>{const f=440*Math.pow(2,(n-69)/12);let b=0;let fn=f*1048576/CHIP;while(fn>=1024&&b<7){b++;fn/=2;}return [Math.min(1023,Math.round(fn)),b];};
class Driver{
  constructor(bank,rate){this.bank=bank;this.opl=new OPL(rate);this.mc=Array.from({length:16},()=>({prog:0,bank:0,vol:127,expr:127,bend:0,sus:false}));this.voice=Array.from({length:9},()=>({ch:-1,note:-1,end:0,age:0,held:false}));this.clock=0;this.age=0;this.master=1;}
  timbre(ch,note){const m=this.mc[ch];if(ch===9)return this.bank.get(127<<8|note);return this.bank.get(m.bank<<8|m.prog)||this.bank.get(m.prog);}
  pick(){let best=0,bt=Infinity;for(let i=0;i<9;i++){const v=this.voice[i],c=this.opl.ch[i];if(this.tv&&this.tv[i])continue;if(v.ch<0&&c.m.stage===4&&c.c.stage===4)return i;const s=v.ch<0?-1:v.age;if(s<bt){bt=s;best=i;}}return best;}
  on(ch,note,vel,dur,now){const T=this.timbre(ch,note);if(!T||!vel)return;const i=this.pick(),v=this.voice[i],c=this.opl.ch[i],m=this.mc[ch];
    if(T.tv){this.opl.keyOff(i);this.tv=this.tv||[];this.tv[i]=new TVFX(T.tv,this.opl,i);Object.assign(v,{ch,note,end:dur>0?now+dur:Infinity,age:++this.age,held:false,tvfx:true});return;}
    this.opl.keyOff(i);c.m.set(T.mod);c.c.set(T.car);c.fb=(T.fb>>1)&7;c.con=T.fb&1;
    /* loudness: the instrument's own level, scaled by the note's velocity and the channel's volume */
    /* as the Miles AdLib driver does (its public-domain source): velocity goes through a gentle table, then the
       instrument's level (63 - TL) is scaled by volume x expression x velocity */
    const r127=x=>{const q=Math.floor(x*2/256);return q+(q<1&&x>0?1:0)||Math.max(1,q);},cv=r127(m.vol*m.expr*2/2)/1,vg=VEL[Math.min(15,vel>>3)],vol=Math.max(1,Math.floor(cv*vg*2/256)),scale=tl=>63-Math.floor((63-tl)*vol/127);c.c.tl=scale(T.car[1]&63);if(c.con)c.m.tl=scale(T.mod[1]&63);
    const n=(ch===9?(T.transpose||note):note+(T.transpose||0))+m.bend/4096*2;const [fn,b]=FNUM(n);c.fnum=fn;c.block=b;
    Object.assign(v,{ch,note,end:now+dur,age:++this.age,held:false});this.opl.keyOn(i);}
  off(i){const v=this.voice[i];if(this.mc[v.ch]&&this.mc[v.ch].sus){v.held=true;return;}if(this.tv&&this.tv[i]){this.tv[i].release();v.end=Infinity;return;}v.ch=-1;this.opl.keyOff(i);}
  tick(now){for(let i=0;i<9;i++){const v=this.voice[i];if(v.ch>=0&&!v.held&&now>=v.end)this.off(i);}
    if(this.tv&&(now&1))for(let i=0;i<9;i++){const t=this.tv[i];if(!t)continue;t.tick();if(t.done){this.tv[i]=null;this.voice[i].ch=-1;}}}
  cc(ch,c,v){const m=this.mc[ch];if(c===7)m.vol=v;else if(c===11)m.expr=v;else if(c===114)m.bank=v;else if(c===64){m.sus=v>=64;if(!m.sus)for(let i=0;i<9;i++){const x=this.voice[i];if(x.ch===ch&&x.held){x.held=false;x.ch=-1;this.opl.keyOff(i);}}}
    else if(c===121){m.vol=127;m.expr=127;m.bend=0;}else if(c===123)for(let i=0;i<9;i++)if(this.voice[i].ch===ch)this.off(i);}
  silence(){this.tv=null;for(let i=0;i<9;i++){this.voice[i].ch=-1;this.opl.keyOff(i);}}
}

/* ---------- the player: a song with its FOR/NEXT loops (controllers 116 and 117), and sound effects ---------- */
class Player{
  constructor(bank,rate){this.rate=rate||44100;this.music=new Driver(bank,this.rate);this.fx=new Driver(bank,this.rate);this.song=null;this.pos=0;this.tick=0;this.acc=0;this.loops=[];this.musicVol=.5;this.fxVol=.6;this.fxQueue=[];}
  play(song,loop){this.music.silence();this.song=song;this.pos=0;this.tick=0;this.acc=0;this.loops=[];this.repeat=loop!==false;this.music.mc.forEach(m=>Object.assign(m,{prog:0,bank:0,vol:127,expr:127,bend:0,sus:false}));}
  stop(){this.song=null;this.music.silence();}
  /* a sound effect from SOUNDS.DAT: instrument (bank 1), note, velocity; it plays on its own chip so music never steals it */
  effect(e){if(!e)return;const d=this.fx;d.mc[0].bank=1;d.mc[0].prog=e.patch;d.mc[0].vol=127;d.on(0,e.note,e.vel,Math.round((e.len||64)/64*30),this.clk||0);}
  /* one tick (1/120 s): song time can jump back at a loop; note lengths count on a clock that never does */
  step(){this.clk=(this.clk||0)+1;const ev=this.song;
    if(ev){while(this.pos<ev.length&&ev[this.pos].t<=this.tick){const e=ev[this.pos++];
        if(e.type==='on')this.music.on(e.ch,e.note,e.vel,e.dur,this.clk);
        else if(e.type==='prog')this.music.mc[e.ch].prog=e.p;
        else if(e.type==='bend')this.music.mc[e.ch].bend=e.v;
        else if(e.type==='cc'){if(e.c===116)this.loops.push({pos:this.pos,t:e.t,left:e.v||Infinity});
          else if(e.c===117){const L=this.loops[this.loops.length-1];if(L){if(--L.left>0){this.pos=L.pos;this.tick=L.t;}else this.loops.pop();}}
          else this.music.cc(e.ch,e.c,e.v);}
        else if(e.type==='end'){if(this.repeat){this.pos=0;this.tick=-1;this.loops=[];}else{this.song=null;}break;}}
      this.tick++;}
    this.music.tick(this.clk);this.fx.tick(this.clk);}
  render(out,n){out.fill(0);const per=this.rate/120;let i=0;
    while(i<n){if(this.acc<=0){this.step();this.acc+=per;}const k=Math.min(n-i,Math.ceil(this.acc));
      const a=out.subarray(i,i+k);this.music.opl.render(a,k,this.musicVol*.31);this.fx.opl.render(a,k,this.fxVol*.35);i+=k;this.acc-=k;}
    for(let j=0;j<n;j++)out[j]=Math.max(-1,Math.min(1,out[j]));}
}


/* the browser side: an AudioWorklet running this same file */
function workletSource(){return '('+rabAdlib.toString()+')(globalThis);\n'+
 'class RabAdlibProc extends AudioWorkletProcessor{constructor(){super();this.p=null;this.port.onmessage=e=>{const m=e.data;if(m.quit){this.gone=true;return;}'+
 'if(m.bank)this.p=new RabAdlib.Player(m.bank,sampleRate);if(!this.p)return;if(m.song)this.p.play(m.song,m.loop);if(m.stop)this.p.stop();if(m.fx)this.p.effect(m.fx);'+
 'if(m.musicVol!=null)this.p.musicVol=m.musicVol;if(m.fxVol!=null)this.p.fxVol=m.fxVol;};}'+
 'process(i,o){if(this.gone)return false;const out=o[0],a=out[0];if(this.p)this.p.render(a,a.length);else a.fill(0);for(let c=1;c<out.length;c++)out[c].set(a);return true;}}'+
 'registerProcessor("rab-adlib",RabAdlibProc);';}
const Sound={readXMI,readAD,OPL,Driver,Player,workletSource};
if(typeof module!=='undefined'&&module.exports)module.exports=Sound;else root.RabAdlib=Sound;
})(typeof self!=='undefined'?self:this);
