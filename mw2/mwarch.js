/* Rabblings engine: MechWarrior 2, the front end's three archives: DATABASE.MW2 (pictures, lettering, sounds) and
   ARCHWO.MW2 / ARCHJF.MW2 (what the two clans' holoprojectors tell). Our own code; the formats are in FORMATS.md.
     const A = MWARCH.open(bytes)       -> A.count, A.raw(i), A.get(i) (unpacked, where it is packed)
     MWARCH.pcx(bytes) -> {w, h, px, pal};   MWARCH.page(bytes) (its links and pictures count from 1 in the file, from 0 here) -> {title, parts: [{link, name} | {picture} | {text}]}
     MWARCH.brief(bytes) -> {stars: [{skill, tons, most, given, designs}], hologram, about, planet} from a BRF2 entry;
     most: how many mechs a star begins with, given: how many it may have */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,i32=(b,o)=>u32(b,o)|0,MOST=8<<20;
const bad=t=>{throw new Error(t);};
function text(b,o,end){let s='';while(o<end&&b[o])s+=String.fromCharCode(b[o++]);return {s,next:Math.min(end,o+1)};}
function open(b){if(b.length<8)bad('The archive is cut short.');const n=u32(b,0);if(!n||n>4096||4+4*n>b.length)bad('This is not one of the front end\'s archives.');const at=[];
  for(let i=0;i<n;i++){const o=u32(b,4+4*i);if(o<4+4*n||o>b.length||(i&&o<at[i-1]))bad('The archive\'s list of contents does not make sense.');at.push(o);}at.push(b.length);
  const raw=i=>i>=0&&i<n?b.subarray(at[i],at[i+1]):bad('The archive has no entry '+i+'.');return {count:n,raw,get:i=>{const r=raw(i),t=String.fromCharCode(r[0],r[1],r[2],r[3]);return t.startsWith('1.')||t==='FORM'||t==='RIFF'?r:unpack(r);}};}
/* the length unpacked, then bits, lowest first: 1 a plain byte, 0 a copy out of the last 4096 bytes, by its place in them */
function unpack(b){if(b.length<4)bad('A packed entry is cut short.');const n=u32(b,0);if(n>MOST)bad('A packed entry claims an impossible size.');const out=new Uint8Array(n);let p=4,q=0;
  while(q<n){if(p>=b.length)bad('A packed entry is cut short.');let f=b[p++];
    for(let k=0;k<8&&q<n;k++,f>>=1){if(p+(f&1?0:1)>=b.length)bad('A packed entry is cut short.');
      if(f&1){out[q++]=b[p++];continue;}const a=b[p]|(b[p+1]&15)<<8,m=(b[p+1]>>4)+3;p+=2;let back=(q-a)&4095;if(!back)back=4096;
      for(let j=0;j<m&&q<n;j++,q++)out[q]=q>=back?out[q-back]:0;}}
  return out;}
function pcx(b){if(b.length<128+769||b[0]!==10||b[3]!==8||b[65]!==1)bad('This is not a 256 colour PCX picture.');const w=u16(b,8)-u16(b,4)+1,h=u16(b,10)-u16(b,6)+1,line=u16(b,66);if(w<1||h<1||w>2048||h>2048||line<w)bad('This picture has an impossible size.');
  if(b[b.length-769]!==12)bad('This picture has no colours.');const px=new Uint8Array(w*h),end=b.length-769;let p=128;
  for(let y=0;y<h;y++)for(let x=0;x<line;){if(p>=end)bad('A picture is cut short.');let v=b[p++],n=1;if(v>=192){n=v&63;if(p>=end)bad('A picture is cut short.');v=b[p++];}for(;n>0&&x<line;n--,x++)if(x<w)px[y*w+x]=v;}
  return {w,h,px,pal:b.slice(b.length-768)};}
function page(b){const o={title:'',parts:[]};let p=0;while(p+2<=b.length){const c=u16(b,p);p+=2;if(c===0xff00)break;
    if(c===0x100){const t=text(b,p,b.length);o.title=t.s;p=t.next;}
    else if(c===0x200){const t=text(b,p,b.length);p=t.next;if(t.s)o.parts.push({text:t.s});}
    else if(c===0x300){if(p+2>b.length)break;o.parts.push({picture:b[p]-1});p+=2;}
    else if(c===0x400){if(p+2>b.length)break;const link=u16(b,p)-1,t=text(b,p+2,b.length);p=t.next;o.parts.push({link,name:t.s});}
    else bad('A page of the archive holds a mark this loader does not know ('+c+').');if(o.parts.length>2000)bad('A page of the archive is too long.');}
  return o;}
function brief(b){const o={stars:[],hologram:'',about:'',planet:-1};let p=12;
  while(p+8<=b.length){const t=String.fromCharCode(b[p],b[p+1],b[p+2],b[p+3]),n=u32(b,p+4);if(n<8||p+n>b.length)break;const c=b.subarray(p+8,p+n);
    if(t==='SDSC'&&c.length>=64){const designs=[16,32,48].map(q=>text(c,q,q+16).s).filter(Boolean);o.stars.push({skill:i32(c,0),tons:i32(c,4),most:i32(c,8),given:i32(c,12),designs});}
    else if(t==='SUPS')o.hologram=text(c,0,c.length).s;else if(t==='PDSC'&&c.length>4){o.planet=u32(c,0);o.about=text(c,4,c.length).s;}
    p+=n;}return o;}
const api={open,unpack,pcx,page,brief};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWARCH=api;
})(typeof window!=='undefined'?window:globalThis);
