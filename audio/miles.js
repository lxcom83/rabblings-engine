/* Miles Sound System music, as the Realms of Arkania games (and many other DOS games) shipped it:
   XMI songs ("extended MIDI": notes carry their own length, 120 ticks a second) played on an AdLib chip with the
   game's own instrument bank (SAMPLE.AD). Written from the formats' public descriptions; drives the shared chip in
   audio/opl.js. Plain logic, no page: works in node too.

   readBank(bytes)            -> Map(bank*256+patch -> {transpose, mod:[20,40,60,80,E0], fbc, car:[20,40,60,80,E0]})
   readXmi(bytes)             -> {events:[{t, ch, kind, a, b, dur}], timbres:[[patch,bank]], length}  (t, dur in seconds)
   Driver(synth, bank)        -> {play(song, loop), stop(), advance(seconds), playing}   advance() is called as samples go
   render(xmiBytes, adBytes, seconds, rate) -> Float32Array   (for tests) */
(function(root){
'use strict';
const OPL=(typeof module!=='undefined'&&module.exports)?require('./opl.js'):root.RabOPL;
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,s8=x=>x>127?x-256:x;

// ---------- the instrument bank: rows of (patch, bank, u32 offset) up to FF FF; an instrument is u16 size,
// s8 transpose, then 11 chip bytes: modulator 20 40 60 80 E0, feedback/connection C0, carrier 20 40 60 80 E0 ----------
function readBank(b){const map=new Map();if(!b)return map;
  for(let o=0;o+6<=b.length;o+=6){const patch=b[o],bank=b[o+1];if(patch===255&&bank===255)break;const at=u32(b,o+2);
    if(at+14>b.length||u16(b,at)<14)continue;
    map.set(bank*256+patch,{transpose:s8(b[at+2]),mod:[b[at+3],b[at+4],b[at+5],b[at+6],b[at+7]],fbc:b[at+8],car:[b[at+9],b[at+10],b[at+11],b[at+12],b[at+13]]});}
  return map;}

// ---------- XMI ----------
function readXmi(b){
  if(!b||b.length<12)throw new Error('not an XMI song');
  const tag=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]),be32=o=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0;
  let evnt=null;const timbres=[];
  (function walk(s,e,depth){while(!evnt&&s+8<=e&&depth<8){const id=tag(s),len=be32(s+4),body=s+8,end=Math.min(e,body+len);
      if(id==='FORM'||id==='CAT ')walk(body+4,end,depth+1);
      else if(id==='TIMB'){const n=u16(b,body);for(let i=0;i<n&&body+3+2*i<end;i++)timbres.push([b[body+2+2*i],b[body+3+2*i]]);}
      else if(id==='EVNT')evnt=[body,end];
      s=body+len+(len&1);}})(0,b.length,0);
  if(!evnt)throw new Error('not an XMI song');
  const TICK=1/120;let o=evnt[0];const end=evnt[1],events=[];let t=0;
  const vlq=()=>{let v=0,c,n=0;do{c=b[o++];v=(v<<7)|(c&127);}while(c&128&&o<end&&++n<4);return v;};
  while(o<end&&events.length<200000){const c=b[o];
    if(c<0x80){o++;t+=c*TICK;continue;}            // delay bytes add up
    o++;const kind=c>>4,ch=c&15;
    if(c===0xFF){const type=b[o++],len=vlq();if(type===0x2F)break;o+=len;continue;}
    if(c===0xF0||c===0xF7){o+=vlq();continue;}
    if(kind===0x9){const note=b[o++],vel=b[o++],dur=vlq();events.push({t,ch,kind:'note',a:note,b:vel,dur:dur*TICK});continue;}
    if(kind===0xB){const a=b[o++],v=b[o++];events.push({t,ch,kind:'cc',a,b:v});continue;}
    if(kind===0xE){const a=b[o++],v=b[o++];events.push({t,ch,kind:'bend',a:((v<<7)|a)-8192});continue;}
    if(kind===0xC){events.push({t,ch,kind:'program',a:b[o++]});continue;}
    if(kind===0x8||kind===0xA){o+=2;continue;}
    if(kind===0xD){o++;continue;}
    break;}
  let length=t;for(const e of events)if(e.kind==='note')length=Math.max(length,e.t+e.dur);
  return {events,timbres,length};}

// ---------- the driver: MIDI channels onto the chip's nine voices ----------
const OP1=OPL.OP1,OP2=OPL.OP2;
function Driver(synth,bank){
  const w=(r,v)=>synth.write(r,v&255);
  const chans=[];for(let i=0;i<16;i++)chans.push({program:0,bank:0,vol:127,expr:127,bend:0});
  const voices=[];for(let v=0;v<9;v++)voices.push({on:false,ch:-1,note:-1,end:0,start:0,ins:null,base:0});
  let song=null,pos=0,now=0,playing=false,loop=true,bankOf=new Map();
  w(1,0x20);w(8,0);w(0xBD,0);
  const level=(tl,scale)=>{const att=scale>0?Math.min(63,Math.round(-20*Math.log10(scale)/0.75)):63;return (tl&0xC0)|Math.min(63,(tl&63)+att);};
  function setFreq(v,note,bend,on){let f=440*Math.pow(2,(note-69+bend/4096)/12),block=0,fnum=f*(1<<20)/49716;
    while(fnum>=1024&&block<7){block++;fnum/=2;}fnum=Math.max(0,Math.min(1023,Math.round(fnum)));
    w(0xA0+v,fnum&255);w(0xB0+v,(on?0x20:0)|(block<<2)|(fnum>>8));}
  function voiceVolume(v,vel){const V=voices[v],C=chans[V.ch],ins=V.ins;if(!ins)return;
    const scale=(vel/127)*(C.vol/127)*(C.expr/127);
    w(0x40+OP2[v],level(ins.car[1],scale));
    w(0x40+OP1[v],(ins.fbc&1)?level(ins.mod[1],scale):ins.mod[1]);}   // additive voices scale both operators
  function keyOff(v){const V=voices[v];if(!V.on)return;V.on=false;w(0xB0+v,0);
    setFreq(v,V.base,chans[V.ch]?chans[V.ch].bend:0,false);}
  function instrument(ch,note){
    if(ch===9){return bank.get(127*256+note)||null;}                          // drums: bank 127, the note picks the sound
    const C=chans[ch];return bank.get(C.bank*256+C.program)||bank.get((bankOf.get(C.program)||0)*256+C.program)||bank.get(C.program)||null;}
  function noteOn(e){const ins=instrument(e.ch,e.a);if(!ins||!e.b)return;
    let v=voices.findIndex(x=>!x.on);if(v<0){let best=0;for(let i=1;i<9;i++)if(voices[i].start<voices[best].start)best=i;v=best;keyOff(v);}
    const V=voices[v];V.on=true;V.ch=e.ch;V.note=e.a;V.start=now;V.end=now+Math.max(0.02,e.dur);V.ins=ins;
    V.base=e.ch===9?(ins.transpose>0?ins.transpose:e.a):e.a+ins.transpose;
    const m=ins.mod,c=ins.car;
    w(0x20+OP1[v],m[0]);w(0x60+OP1[v],m[2]);w(0x80+OP1[v],m[3]);w(0xE0+OP1[v],m[4]);
    w(0x20+OP2[v],c[0]);w(0x60+OP2[v],c[2]);w(0x80+OP2[v],c[3]);w(0xE0+OP2[v],c[4]);w(0xC0+v,ins.fbc);
    voiceVolume(v,e.b);V.vel=e.b;
    w(0xB0+v,0);setFreq(v,V.base,chans[e.ch].bend,true);}
  function event(e){const C=chans[e.ch];
    if(e.kind==='note')noteOn(e);
    else if(e.kind==='program')C.program=e.a;
    else if(e.kind==='bend'){C.bend=e.a;for(let v=0;v<9;v++)if(voices[v].on&&voices[v].ch===e.ch)setFreq(v,voices[v].base,C.bend,true);}
    else if(e.kind==='cc'){if(e.a===7)C.vol=e.b;else if(e.a===11)C.expr=e.b;else if(e.a===114)C.bank=e.b;   // 114: Miles' bank select
      else if(e.a===123||e.a===120)for(let v=0;v<9;v++)if(voices[v].ch===e.ch)keyOff(v);
      if(e.a===7||e.a===11)for(let v=0;v<9;v++)if(voices[v].on&&voices[v].ch===e.ch)voiceVolume(v,voices[v].vel);}}
  function stop(){for(let v=0;v<9;v++)keyOff(v);playing=false;}
  return {
    play(s,doLoop=true){stop();song=s;pos=0;now=0;playing=!!s;loop=doLoop;bankOf=new Map((s&&s.timbres)||[]);
      for(const C of chans){C.program=0;C.bank=0;C.vol=127;C.expr=127;C.bend=0;}},
    stop,
    advance(dt){if(!playing)return;now+=dt;
      for(let v=0;v<9;v++)if(voices[v].on&&now>=voices[v].end)keyOff(v);
      while(pos<song.events.length&&song.events[pos].t<=now)event(song.events[pos++]);
      if(pos>=song.events.length&&now>=song.length+0.25){if(loop&&song.events.length){pos=0;now=0;for(let v=0;v<9;v++)keyOff(v);}else stop();}},
    get playing(){return playing;}};}

// render seconds of a song without a page (tests)
function render(xmi,ad,seconds,rate){const synth=OPL.Synth(rate),d=Driver(synth,readBank(ad));d.play(readXmi(xmi),false);
  const out=new Float32Array(Math.floor(seconds*rate)),dt=1/rate,step=Math.max(1,Math.round(rate/500));
  for(let i=0;i<out.length;i++){if(i%step===0)d.advance(dt*step);out[i]=synth.sample(dt);}return out;}

const api={readBank,readXmi,Driver,render};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMiles=api;
})(typeof window!=='undefined'?window:globalThis);
