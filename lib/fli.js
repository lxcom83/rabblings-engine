/* Rabblings engine: Autodesk FLI/FLC animations, shared by every game (Quarantine's TITLE.FLI, INTRO.FLI, END.FLI; Red Baron
   3D's 173 films in Data/Video). Our own code. Global RabFLI (and QFLI, its first name).
   An FLC's first frame is at the offset kept at 80 (after a prefix chunk, 0xF100, skipped); a frame [u32 size, 0xF1FA,
   u16 chunks]; chunks [u32 size, u16 type]: 4 and 11 colours (0-255 and 0-63), 7 word runs (SS2), 12 byte runs (LC),
   13 black, 15 the first picture (BRUN), 16 a whole picture (Red Baron 3D's are two bytes short: what is there is
   copied), 18 a small picture for file lists (skipped). */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,s8=v=>v>127?v-256:v,s16=v=>v>32767?v-65536:v;
/* open(bytes) -> {w,h,frames,speed(ms per frame),next()} ; next() draws the next frame into .px (indices) and .pal (768 bytes, 0-255) */
function open(b){
  const magic=u16(b,4),flc=magic===0xaf12;if(magic!==0xaf11&&!flc)throw new Error('not an FLI animation');
  const frames=u16(b,6),w=u16(b,8),h=u16(b,10),spd=u32(b,16);
  const speed=flc?spd:spd*1000/70;   /* FLI counts 1/70 s, FLC milliseconds */
  const px=new Uint8Array(w*h),pal=new Uint8Array(768);
  const first=flc&&u32(b,80)?u32(b,80):128;let at=first,n=0;
  function colours(d,o,scale){let p=0;const packets=u16(d,o);o+=2;
    for(let k=0;k<packets;k++){p+=d[o++];let c=d[o++];if(c===0)c=256;for(let i=0;i<c;i++,p++){for(let j=0;j<3;j++)pal[p*3+j]=scale?Math.min(255,d[o++]*255/63|0):d[o++];}}}
  function brun(d,o){for(let y=0;y<h;y++){let x=0;o++;while(x<w){const t=s8(d[o++]);if(t>=0){const v=d[o++];for(let i=0;i<t;i++)px[y*w+x++]=v;}else{for(let i=0;i<-t;i++)px[y*w+x++]=d[o++];}}}}
  function lc(d,o){let y=u16(d,o);const lines=u16(d,o+2);o+=4;
    for(let l=0;l<lines;l++,y++){let x=0;const pk=d[o++];for(let k=0;k<pk;k++){x+=d[o++];const t=s8(d[o++]);if(t>=0){for(let i=0;i<t;i++)px[y*w+x++]=d[o++];}else{const v=d[o++];for(let i=0;i<-t;i++)px[y*w+x++]=v;}}}}
  function ss2(d,o){let lines=u16(d,o);o+=2;let y=0;
    while(lines>0){let pk=s16(u16(d,o));o+=2;
      if(pk<0){if(pk&0x4000){y-=pk;continue;}px[y*w+w-1]=pk&255;pk=s16(u16(d,o));o+=2;if(pk===0){y++;lines--;continue;}}
      let x=0;for(let k=0;k<pk;k++){x+=d[o++];const t=s8(d[o++]);if(t>=0){for(let i=0;i<t;i++){px[y*w+x++]=d[o++];px[y*w+x++]=d[o++];}}else{const a=d[o++],c=d[o++];for(let i=0;i<-t;i++){px[y*w+x++]=a;px[y*w+x++]=c;}}}
      y++;lines--;}}
  function next(){if(n>=frames){at=first;n=0;}
    const size=u32(b,at),type=u16(b,at+4);if(type!==0xf1fa){at+=size;return next();}
    const chunks=u16(b,at+6);let o=at+16;
    for(let c=0;c<chunks;c++){const cs=u32(b,o),ct=u16(b,o+4),d=o+6;
      if(ct===11)colours(b,d,true);else if(ct===4)colours(b,d,false);else if(ct===15)brun(b,d);else if(ct===12)lc(b,d);else if(ct===7)ss2(b,d);
      else if(ct===13)px.fill(0);else if(ct===16)px.set(b.subarray(d,Math.min(d+w*h,o+cs,b.length)));
      o+=cs;}
    at+=size;n++;return n;}
  return {w,h,frames,speed,px,pal,next,get frame(){return n;}};}
const api={open};
if(typeof module!=='undefined')module.exports=api;else root.RabFLI=root.QFLI=api;
})(typeof window!=='undefined'?window:globalThis);
