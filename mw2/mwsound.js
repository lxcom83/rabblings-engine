/* Rabblings engine: MechWarrior 2, its sounds. Our own code.
   MWSOUND.read(bytes) -> {rate, samples: Float32Array} from a .SFL ("SFLX") or plain .WAV entry of MW2.PRJ.
   An SFLX sound is a run of short blocks; each says how it is packed (silence, the block before again, steps of 1, 2 or
   4 bits from a small table, or plain bytes) and whether it holds half or a quarter of the samples. See FORMATS.md. */
(function(root){
'use strict';
const RATE=11025,MOST=1<<24,clip=v=>v>127?127:v<-127?-127:v;
function sfl(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);if(b.length<14)throw new Error('The sound is cut short.');const blocks=v.getUint32(8,true),per=v.getUint16(12,true);
  if(!per||per>8192||blocks*per>MOST)throw new Error('The sound names an impossible length.');const out=new Float32Array(blocks*per),buf=new Int16Array(per);let p=14,last=0,done=0;
  for(let k=0;k<blocks&&p<b.length;k++){const h=b[p++],thin=h>>6===1?1:h>>6===2?2:0,kind=h&15,n=per>>thin;
    if(kind===0){buf.fill(0,0,n);last=0;}
    else if(kind===5){if(p+n>b.length)break;for(let i=0;i<n;i++)buf[i]=b[p++]-128;last=buf[n-1];}
    else if(kind>=2&&kind<=4){const bits=1<<(kind-2),size=1<<bits,step=[];if(p+size>b.length)break;for(let i=0;i<size;i++)step.push(b[p++]*2-128);for(let i=0;i<n;){const c=p<b.length?b[p]:0;p++;for(let s=0;s<8&&i<n;s+=bits){last=clip(last+step[c>>s&size-1]);buf[i++]=last;}}}
    else if(kind!==1)throw new Error('The sound has a block of an unknown kind ('+kind+').');
    const r=1<<thin;for(let i=0;i<per;i++){const a=i>>thin,c=Math.min(n-1,a+1),f=(i&r-1)/r;out[done++]=(buf[a]*(1-f)+buf[c]*f)/128;}}
  return {rate:RATE,samples:done<out.length?out.slice(0,done):out};}
function wav(b){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);let rate=RATE,bits=8,ch=1;for(let p=12;p+8<=b.length;){const id=String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]),n=v.getUint32(p+4,true);
    if(id==='fmt '&&p+24<=b.length){ch=Math.max(1,v.getUint16(p+10,true));rate=v.getUint32(p+12,true)||RATE;bits=v.getUint16(p+22,true);}
    else if(id==='data'){const w=bits===16?2:1,len=Math.floor(Math.min(n,b.length-p-8)/(w*ch)),out=new Float32Array(len);for(let i=0;i<len;i++){const q=p+8+i*w*ch;out[i]=w===2?v.getInt16(q,true)/32768:(b[q]-128)/128;}return {rate:Math.min(48000,Math.max(4000,rate)),samples:out};}
    p+=8+n+(n&1);}
  throw new Error('The sound has no samples in it.');}
function read(b){const id=b.length>4?String.fromCharCode(b[0],b[1],b[2],b[3]):'';if(id==='SFLX')return sfl(b);if(id==='RIFF')return wav(b);throw new Error('This is not one of the game\'s sounds.');}
/* ---------- how a sound reaches the ear (game) ----------
   Heard up to `reach` metres, falling off with the square of the way in whole metres; late by its flight, 65536/360 cm a tick;
   to one side by where it lies from the way the ear faces, never quite all the way. p and ear: [x,y,z] in cm; heading in degrees.
   -> {vol 0..1, pan 0 left..127 right, wait in seconds}, or null where nothing is heard */
function place(p,ear,heading,reach,hush){const x=p[0]-ear[0],y=p[1]-ear[1],z=p[2]-ear[2],d=Math.hypot(x,y,z),m=Math.floor(d/100);let vol;
  /* the expansion hears everything at nearly its full strength, however far; only where there is no air the world names a last metre (game) */
  if(hush!=null){if(hush&&m>=hush)return null;const k=Math.floor(m/100);vol=100-Math.floor(k*k*100/(reach*reach));}else{if(!(d<=reach*100))return null;vol=100-Math.floor(m*m*100/(reach*reach));}
  if(vol<=0)return null;return {vol:vol/100,pan:Math.hypot(x,z)<1?64:side(Math.atan2(x,z)-heading*Math.PI/180),wait:d*360/65536/182};}
const side=a=>Math.max(15,Math.min(111,64+Math.floor(64*Math.sin(a))));
/* the reactor's hum (game): one deep note of the AdLib chip, held for as long as the reactor runs, bent up as the mech works harder.
   Made once from the game's own SAMPLE.AD, as a loop of whole waves; `rate` says how fast to play it for a strain of 0 to 1024 */
const HUM={bank:3,patch:3,note:0x26,level:100,range:12};
function hum(ad,OPL,MILES){const ins=MILES.readBank(ad).get(HUM.patch);if(!ins)return null;const R=44100,sy=OPL.Synth(R,{depth:4}),d=MILES.Driver(sy,new Map([[HUM.patch,ins]]));
  d.play({events:[{t:0,ch:1,kind:'program',a:HUM.patch},{t:0,ch:1,kind:'cc',a:7,b:HUM.level},{t:0,ch:1,kind:'note',a:HUM.note,b:127,dur:60}],length:60,timbres:[]},false);
  const f=440*Math.pow(2,(HUM.note+ins.transpose-69)/12),skip=R,n=Math.round(128*R/f),all=new Float32Array(skip+n);for(let i=0;i<all.length;i++){if(i%64===0)d.advance(64/R);all[i]=sy.sample(1/R);}
  /* the end runs over into the beginning, so the loop does not click */
  const out=all.slice(skip),k=600;for(let i=0;i<k;i++)out[n-k+i]=out[n-k+i]*(1-i/k)+all[skip-k+i]*(i/k);return {rate:R,samples:out};}
/* the bend is sent as the high and the low half of one number, the low half missing a bit (game) */
function strain(v){const x=(0x400+Math.max(0,Math.min(0x3ff,v|0)))*4+0x2000,bend=((x&0x3f00)>>8)*128+(x&0x7f)-8192;return Math.pow(2,bend/8192*HUM.range/12);}
const api={read,place,side,hum,strain};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWSOUND=api;
})(typeof window!=='undefined'?window:globalThis);
