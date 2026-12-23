// Realms of Arkania 2 (Star Trail): the game's films and talking scenes, read from the player's own files.
// FLI films (STARCD.DAT) and BOB scenes (STAR.DAT). Plain data out; the page does the drawing.
// (Sounds, speech and music are read by the shared audio/ modules: voc.js, miles.js, opl.js.)
// Written from the FLI format's public description; BOB is our own reading of the files.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8, u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0, s8=x=>x>127?x-256:x;
const MAXPX=1<<20;

// ---------- FLI (Autodesk Animator, 320x200, 256 colours) ----------
// openFli(bytes) -> {w,h,frames,delay (ms per frame), next(): {pixels,palette} | null, reset()}
// Frames are decoded one at a time into one shared buffer (the format is a chain of changes).
function openFli(b){
  if(!b||b.length<128)throw new Error('film cut short');
  const magic=u16(b,4);if(magic!==0xAF11&&magic!==0xAF12)throw new Error('not an FLI film');
  const frames=u16(b,6),w=u16(b,8),h=u16(b,10),speed=u16(b,16);
  if(!w||!h||w*h>MAXPX)throw new Error('film size out of range');
  // FLI counts its speed in 1/70 s; FLC in milliseconds
  const delay=magic===0xAF11?Math.max(1,speed)*1000/70:Math.max(1,speed);
  const pixels=new Uint8Array(w*h),palette=new Uint8Array(768);let pos=128,done=0;
  function color(o,end,scale){let n=u16(b,o);o+=2;let idx=0;
    for(let p=0;p<n&&o<end;p++){idx+=b[o++];let c=b[o++];if(c===0)c=256;
      for(let k=0;k<c&&idx<256&&o+2<end+1;k++,idx++){for(let j=0;j<3;j++){const v=b[o++];palette[idx*3+j]=scale?Math.min(255,Math.round((v&63)*255/63)):v;}}}}
  function brun(o,end){let i=0;for(let y=0;y<h&&o<end;y++){o++;let x=0,row=y*w;   // first byte of a line: packet count (ignored; run by width)
      while(x<w&&o<end){const c=s8(b[o++]);
        if(c>0){const v=b[o++];for(let k=0;k<c&&x<w;k++)pixels[row+x++]=v;}
        else{for(let k=0;k<-c&&x<w&&o<end;k++)pixels[row+x++]=b[o++];}}}}
  function lc(o,end){const y0=u16(b,o),n=u16(b,o+2);o+=4;
    for(let y=y0;y<y0+n&&y<h&&o<end;y++){let packets=b[o++],x=0;const row=y*w;
      for(let p=0;p<packets&&o<end;p++){x+=b[o++];const c=s8(b[o++]);
        if(c>0){for(let k=0;k<c&&o<end;k++,x++)if(x<w)pixels[row+x]=b[o++];else o++;}
        else{const v=b[o++];for(let k=0;k<-c;k++,x++)if(x<w)pixels[row+x]=v;}}}}
  function deltaFlc(o,end){let lines=u16(b,o);o+=2;let y=0;
    while(lines>0&&o+2<=end&&y<h){let word=u16(b,o);o+=2;
      if((word&0xC000)===0xC000){y+=0x10000-word;continue;}            // skip lines
      if((word&0xC000)===0x8000){if(y<h)pixels[y*w+w-1]=word&255;word=u16(b,o);o+=2;}   // last pixel of the line
      let x=0;const row=y*w;
      for(let p=0;p<word&&o<end;p++){x+=b[o++];const c=s8(b[o++]);
        if(c>0){for(let k=0;k<c;k++){if(x<w)pixels[row+x]=b[o];if(x+1<w)pixels[row+x+1]=b[o+1];o+=2;x+=2;}}
        else{const v0=b[o],v1=b[o+1];o+=2;for(let k=0;k<-c;k++){if(x<w)pixels[row+x]=v0;if(x+1<w)pixels[row+x+1]=v1;x+=2;}}}
      y++;lines--;}}
  function next(){
    while(pos+16<=b.length&&done<frames){const size=u32(b,pos),type=u16(b,pos+4);
      if(size<16||pos+size>b.length)return null;
      const start=pos;pos+=size;
      if(type!==0xF1FA)continue;                 // prefix chunks and the like: not a frame
      done++;let o=start+16;const n=u16(b,start+6);
      for(let c=0;c<n&&o+6<=start+size;c++){const cs=u32(b,o),ct=u16(b,o+4),end=Math.min(start+size,o+cs);
        if(cs<6)break;const d=o+6;
        switch(ct){case 11:color(d,end,true);break;case 4:color(d,end,false);break;
          case 12:lc(d,end);break;case 7:deltaFlc(d,end);break;case 13:pixels.fill(0);break;
          case 15:brun(d,end);break;case 16:pixels.set(b.subarray(d,Math.min(end,d+w*h)));break;default:break;}
        o+=cs;}
      return {pixels,palette,index:done-1};}
    return null;}
  return {w,h,frames,delay,next,reset(){pos=128;done=0;pixels.fill(0);palette.fill(0);}};}

// ---------- BOB (Star Trail's talking-scene and shop animations) ----------
// The intro scenes start "BOB" with their own scene data, then the same body the shop animations (TAVERN.BOB ...)
// are made of: u32 picture offset, u32 palette offset, u16 width, u8 height, u8 part count, u32 part offsets
// (all counted from the body's start). A part: 4-byte name (AUGE eyes, M_ mouth, K_ head ...), u16 x, u8 y, u8 height,
// u8 width, u16, u8 frame count, u32 frame offsets; then its loop: u16 steps of (u8 frame, u8 mark, u16 ticks).
// Pictures are raw bytes, the palette 6-bit. Frame 0 means "the background shows".
function readBob(b,bodyAt){
  let o=bodyAt;
  if(o==null){o=0;if(b[0]===0x42&&b[1]===0x4F&&b[2]===0x42)o=findBody(b);}
  if(o<0||o+16>b.length)throw new Error('BOB body not found');
  const picAt=u32(b,o),palAt=u32(b,o+4),w=u16(b,o+8),h=b[o+10],n=b[o+11];
  // the talking scenes ("BOB" files) keep raw pictures; the place scenes (TAVERN.BOB, TEMPLE.BOB ...) pack them with the
  // game's usual packer: a u32 length that counts its own 4 bytes, then the packed bytes
  const packed=!(b[0]===0x42&&b[1]===0x4F&&b[2]===0x42);
  if(!w||!h||w*h>MAXPX||o+palAt+768>b.length+6||o+picAt+(packed?8:w*h)>b.length)throw new Error('BOB picture out of range');
  const unpackAt=(at,size)=>{const L=u32(b,at);if(L<8||at+L>b.length)return null;
    const U=root.ROA2BATTLE||(typeof require==='function'?require('./roa2battle.js'):null);
    try{const px=U.unpack(b.subarray(at+4,at+L));return px.length>=size?px.subarray(0,size):null;}catch(e){return null;}};
  // the colours start 6 bytes after the palette offset (checked against the original's screen: off by two
  // entries otherwise); the file can end before the last entry, which stays black
  const palette=new Uint8Array(768),pb=o+palAt+6;for(let i=0;i<768&&pb+i<b.length;i++)palette[i]=Math.round((b[pb+i]&63)*255/63);
  const parts=[];
  for(let k=0;k<n;k++){let p=o+u32(b,o+12+4*k);if(p+12>b.length)break;
    const name=String.fromCharCode(...b.subarray(p,p+4)).replace(/\0.*$/,''),x=u16(b,p+4),y=b[p+6],ph=b[p+7],pw=b[p+8],count=b[p+11];p+=12;   // height before width (ELSUR2's mouth: 163 wide, 83 high, ends on the bottom row)
    const frames=[];for(let f=0;f<count;f++){const at=o+u32(b,p+4*f);frames.push(packed?unpackAt(at,pw*ph):at+pw*ph<=b.length?b.subarray(at,at+pw*ph):null);}
    p+=4*count;const steps=u16(b,p);p+=2;const loop=[];
    for(let s=0;s<steps&&p+4<=b.length&&s<512;s++,p+=4)loop.push({frame:b[p],mark:b[p+1],ticks:u16(b,p+2)});
    parts.push({name,x,y,w:pw,h:ph,frames,loop});}
  const pixels=packed?unpackAt(o+picAt,w*h):b.subarray(o+picAt,o+picAt+w*h);if(!pixels)throw new Error('BOB picture could not be unpacked');
  return {w,h,pixels,palette,parts,bodyAt:o,packed};}
// the body is the first place whose header points at a picture and a palette that fit the file exactly
function findBody(b){for(let o=3;o+16<b.length;o++){const pic=u32(b,o),pal=u32(b,o+4),w=u16(b,o+8),h=b[o+10],n=b[o+11];
    if(n<1||n>16||w<16||w>320||h<16||h>200)continue;if(o+pal+768!==b.length&&o+pal+768!==b.length-1&&o+pal+768!==b.length-3)continue;
    if(o+pic+w*h>o+pal)continue;return o;}return -1;}

const api={openFli,readBob,findBody};   // sound files are read by the shared audio/ modules
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2MEDIA=api;
})(this);
