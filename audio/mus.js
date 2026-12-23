/* Doom's music: MUS songs and the GENMIDI instrument bank, turned into the same song and bank shapes the shared
   Miles driver plays (audio/miles.js on audio/opl.js), so Doom's tunes come out of the same AdLib chip as the other
   games'. Written from the formats' public descriptions (the Unofficial Doom Specs and the MUS format notes);
   our own code. Plain logic, no page: works in node too.

   readMus(bytes)      -> {events:[{t, ch, kind, a, b, dur}], timbres:[], length}   times in seconds (MUS counts 140 a second)
   readGenmidi(bytes)  -> Map(patch -> {transpose, mod:[20,40,60,80,E0], fbc, car:[20,40,60,80,E0], fixed, name})
                          patches 0-127 are the melodic instruments (bank 0); drums are put at 127*256 + note (35-81),
                          where the Miles driver looks for them
   Song events use MIDI channel numbers: MUS channel 15 (drums) becomes channel 9, and 9-14 move up by one. */
(function(root){
'use strict';
const RATE=140;

function readMus(b){
  if(!b||typeof b.length!=='number'||b.length<16||b[0]!==0x4D||b[1]!==0x55||b[2]!==0x53||b[3]!==0x1A)throw new Error('This is not a MUS song.');
  const u16=o=>b[o]|(b[o+1]<<8),len=u16(4),start=u16(6);
  if(start>=b.length)throw new Error('The MUS song is cut short.');
  const end=Math.min(b.length,start+len),ev=[],vol=new Array(16).fill(127),open=new Map();
  const chan=c=>c===15?9:c>=9?c+1:c;
  let p=start,tick=0,guard=0;
  while(p<end&&guard++<2000000){
    const d=b[p++],last=d&0x80,type=(d>>4)&7,ch=chan(d&15),t=tick/RATE;
    if(type===0){const n=b[p++]&127,k=ch*128+n,e=open.get(k);if(e){e.dur=Math.max(0.01,t-e.t);open.delete(k);}}
    else if(type===1){let n=b[p++];if(n&0x80){vol[ch]=b[p++]&127;}n&=127;
      const k=ch*128+n,was=open.get(k);if(was)was.dur=Math.max(0.01,t-was.t);
      const e={t,ch,kind:'note',a:n,b:vol[ch]||0,dur:0};ev.push(e);open.set(k,e);}
    else if(type===2){const v=b[p++];ev.push({t,ch,kind:'bend',a:Math.round((v-128)/128*2*4096)});}   /* the wheel bends up to two semitones each way */
    else if(type===3){const c=b[p++];if(c===10||c===11){ev.push({t,ch,kind:'cc',a:c===10?120:123,b:0});}}
    else if(type===4){const c=b[p++],v=b[p++]&127;
      if(c===0)ev.push({t,ch,kind:'program',a:v});
      else if(c===3)ev.push({t,ch,kind:'cc',a:7,b:v});
      else if(c===5)ev.push({t,ch,kind:'cc',a:11,b:v});
      else if(c===4)ev.push({t,ch,kind:'cc',a:10,b:v});}
    else if(type===5){}
    else if(type===6)break;
    else break;   /* type 7 is not used by the format: stop rather than read nonsense */
    if(last){let dl=0,q;do{q=b[p++];dl=dl*128+(q&127);}while(q&0x80&&p<end);tick+=dl;}}
  const length=tick/RATE;
  for(const e of open.values())e.dur=Math.max(0.01,length-e.t);
  for(const e of ev)if(e.kind==='note'&&!e.dur)e.dur=0.01;
  return {events:ev,timbres:[],length};}

function readGenmidi(b){
  if(!b||typeof b.length!=='number'||b.length<8)throw new Error('This is not a GENMIDI instrument bank.');
  const tag=String.fromCharCode(...b.slice(0,8));if(tag!=='#OPL_II#')throw new Error('This is not a GENMIDI instrument bank.');
  if(b.length<8+175*36)throw new Error('The GENMIDI instrument bank is cut short.');
  const n=175,bank=new Map(),dec=new TextDecoder('latin1');
  for(let i=0;i<n;i++){const o=8+i*36;if(o+36>b.length)break;const flags=b[o]|(b[o+1]<<8),fixed=b[o+3];
    const v=o+4;   /* the first of the instrument's two voices (the second, for "double voice" instruments, is not used) */
    const s16=x=>{const r=b[x]|(b[x+1]<<8);return r>=32768?r-65536:r;};
    const ins={mod:[b[v],(b[v+4]&0xC0)|(b[v+5]&63),b[v+1],b[v+2],b[v+3]],fbc:b[v+6],car:[b[v+7],(b[v+11]&0xC0)|(b[v+12]&63),b[v+8],b[v+9],b[v+10]],
      transpose:s16(v+14)+12,fixed:(flags&1)?fixed+12:null,name:''};   /* DMX, Doom's sound driver, sounds each note an octave above its MIDI number (measured against DOSBox) */
    const no=8+n*36+i*32;if(no+32<=b.length)ins.name=dec.decode(b.slice(no,no+32)).replace(/\0.*$/s,'');
    if(i<128)bank.set(i,ins);
    else{const note=i-128+35;bank.set(127*256+note,Object.assign({},ins,{transpose:ins.fixed!=null?ins.fixed:note}));}}
  return bank;}

const api={readMus,readGenmidi,RATE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMus=api;
})(typeof self!=='undefined'?self:this);
