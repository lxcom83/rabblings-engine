// Realms of Arkania — character art decoders (Rabblings engine).
// Adds the three formats the original reader could not handle. All verified byte-exact
// against the real game files (output size == w*h AND input consumption == block length).
// See claude/roa2-ace-format-decode.md for the format notes.
//   * 0x7f escape-RLE ("mode 1")      -> unrle()
//   * ACE variant C (b[7]==2)          -> readDoll()   multi-frame single images
//   * NVF kinds 2 and 4                -> readNVF24()  portraits + class figures
// Browser: window.ROA2ART. Node: module.exports.
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8;
const u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
// Palette: 256 RGB triples, 6-bit VGA values held in the LOW 6 bits of each byte
// (the high bits carry other state and must be masked off). Verified by rendering the
// class figures under all three readings -- masked is the only one that produces the
// real art; taking the bytes raw, or shifting them down 2, both give black and red.
const readPal=(b,o)=>{const p=new Uint8Array(768);
  for(let i=0;i<768;i++){const v=b[o+i]||0;p[i]=v===255?255:((v&63)*255/63)|0;}
  return p;};

const MAXPX=4<<20;   // no picture in these games is anywhere near 4M pixels

// 0x7f escape: next byte is a count n, the byte after is the value, repeated EXACTLY n times.
// Any other byte is a literal pixel. (n, not n+1 — n+1 fills the buffer but shears the image.)
function unrle(d,size){if(!(size>0)||size>MAXPX)throw new Error('picture size out of range');
  const out=new Uint8Array(size);let i=0,o=0;
  while(i<d.length&&o<size){const c=d[i++];
    if(c===0x7f){const n=d[i++],v=d[i++];for(let k=0;k<n&&o<size;k++)out[o++]=v;}
    else out[o++]=c;}
  return out;}

// Attic LZ (same bit-reversed scheme the engine already uses for mode 50).
function unpack(b){const n=b.length;if(n<8)throw new Error('packed data too short');
  const eff=[b[0],b[1],b[2],b[3]],size=b[n-4]<<16|b[n-3]<<8|b[n-2];
  if(!(size>0)||size>MAXPX)throw new Error('packed size out of range');
  const out=new Uint8Array(size);
  let p=n-4,buf=0,left=0;
  const bit=()=>{if(!left){p-=4;if(p<4)throw new Error('packed data is cut short');
      buf=(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0;left=32;}
    const v=buf&1;buf>>>=1;left--;return v;};
  const bits=k=>{let r=0;for(let i=0;i<k;i++)r=r<<1|bit();return r;};
  bits(b[n-1]);let o=size;
  while(o>0){
    if(!bit()){let c=1,x;do{x=bits(2);c+=x;}while(x===3);
      for(let i=0;i<c&&o>0;i++)out[--o]=bits(8);if(o<=0)break;}
    const x=bits(2);let c=x+2,off;
    if(x===3){off=bits(bit()?eff[3]:7);let y;do{y=bits(3);c+=y;}while(y===7);}else off=bits(eff[x]);
    for(let i=0;i<c&&o>0;i++){const s=o+off;if(s>=size)throw new Error('packed data points outside');out[o-1]=out[s];o--;}}
  return out;}

// ACE variant C (b[7]==2): u16 w,h,frameCount at 8; first record at 22.
// record = u16 w, u16 h, u16 mode, u32 len; data = [rec+10, rec+10+len-4); next rec = rec+len+14.
function readDoll(b){
  const nf=u16(b,12),pal=readPal(b,b.length-768),frames=[];let rec=22;
  for(let f=0;f<nf;f++){
    if(rec+10>b.length-768)break;
    const w=u16(b,rec),h=u16(b,rec+2),mode=u16(b,rec+4),len=u32(b,rec+6);
    if(!len||len>b.length||!(w*h>0)||w*h>MAXPX||rec+10+len-4>b.length)break;
    let pixels=null;
    try{pixels=mode===1?unrle(b.subarray(rec+10,rec+10+len-4),w*h):unpack(b.subarray(rec+10,rec+10+len-4));}catch(e){pixels=null;}
    frames.push({w,h,mode,pixels});
    rec=rec+len+14;}
  return {width:u16(b,8),height:u16(b,10),frames,palette:pal};}

// NVF kinds 2 and 4: u8 kind, u16 count, u16 w, u16 h, count*u32 lengths, blocks, u16 + 768 palette.
// kind 4 blocks are the 0x7f RLE; kind 2 blocks are LZ behind a u32 length prefix (data at +4).
function readNVF24(b){
  const kind=b[0],count=u16(b,1),w=u16(b,3),h=u16(b,5),size=w*h;
  // The trailer is 2 bytes plus a 768-byte palette, so the length table has to fit before it.
  if(!(size>0)||size>MAXPX||!count||7+4*count>b.length-770)return null;
  const lens=[];for(let i=0;i<count;i++)lens.push(u32(b,7+4*i));
  if(lens.some(L=>!(L>0)||L>b.length))return null;
  const pal=readPal(b,b.length-768),pics=[];let o=7+4*count;
  for(let i=0;i<count;i++){const L=lens[i];let pixels=null;
    if(kind===4){try{pixels=unrle(b.subarray(o,o+L),size);}catch(e){pixels=null;}}
    else{const inner=u32(b,o);
      for(const [s0,e0] of [[o+4,o+4+inner],[o+4,o+L],[o,o+L]]){
        try{const cand=unpack(b.subarray(s0,e0));if(cand.length===size){pixels=cand;break;}}catch(e){}}}
    if(pixels&&pixels.length!==size)pixels=null;
    pics.push({w,h,pixels});o+=L;}
  return {kind,count,w,h,pictures:pics,palette:pal};}

// RGBA bytes for one decoded picture. Index 0 and the magenta keys are transparent.
function rgba(pic,pal){const {w,h,pixels}=pic;const out=new Uint8ClampedArray(w*h*4);
  if(!pixels)return out;
  for(let i=0;i<w*h;i++){const v=pixels[i];if(!v)continue;
    const r=pal[3*v],g=pal[3*v+1],b2=pal[3*v+2];
    if(r===255&&g===0&&b2===255)continue;   // the magenta key is transparent
    out[4*i]=r;out[4*i+1]=g;out[4*i+2]=b2;out[4*i+3]=255;}
  return out;}

// --- convenience for character creation ---
// DUALPICS.NVF holds 13 pictures: 0 is a crowd/title scene, 1..12 are the twelve classes,
// each a male+female pair side by side. classId is 1-based and indexes straight in.
// DUALPICS carries ONE palette in its trailer, but each of the 13 pictures is drawn with
// its OWN 32-colour palette, held in DUALPALS.DAT: 1248 bytes = 13 x 96, picture N at N*96.
// Without it a Magician's blue robe renders as red/yellow/blue stripes, because the shared
// trailer palette only happens to suit the low indices the armoured classes use.
// Verified against a screenshot of the real game: 31 of 32 entries exact for picture 9.
function classFigures(star){
  const d=(()=>{try{return readNVF24(star.get('DUALPICS.NVF'));}catch(e){return null;}})();
  if(!d)return null;
  let pals=null;try{pals=star.get('DUALPALS.DAT');}catch(e){pals=null;}
  if(pals&&pals.length>=96){
    d.pictures.forEach((pic,n)=>{const o=n*96;
      if(o+96>pals.length)return;
      const p=new Uint8Array(768);
      for(let i=0;i<96;i++)p[i]=((pals[o+i]&63)*255/63)|0;
      pic.palette=p;});}
  return d;}
// The picture's own palette when it has one, else the file's shared trailer palette.
function figurePalette(figs,classId){const pic=figs&&figs.pictures&&figs.pictures[classId];
  return (pic&&pic.palette)||(figs&&figs.palette)||null;}
function classFigure(figs,classId){return (figs&&figs.pictures&&figs.pictures[classId])||null;}
// Portraits, all 32x32. A hero's `picture` field indexes CHEADS.NVF -- verified against
// the game's own six ready-made heroes, every one of which matches its class and sex
// (62 Gorm a helmed dwarf, 89 Norat a white-bearded druid, 32 Viraya a war-painted
// warrior). HEADS.NVF is a separate 219-portrait set and is NOT what `picture` indexes.
// CHEADS2.NVF holds the same faces wounded, for a hero who has taken damage.
function heads(star){try{return readNVF24(star.get('CHEADS.NVF'));}catch(e){return null;}}
function woundedHeads(star){try{return readNVF24(star.get('CHEADS2.NVF'));}catch(e){return null;}}
function otherHeads(star){try{return readNVF24(star.get('HEADS.NVF'));}catch(e){return null;}}

const api={unrle,unpack,readDoll,readNVF24,rgba,classFigures,classFigure,figurePalette,heads,woundedHeads,otherHeads};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2ART=api;
})(this);
