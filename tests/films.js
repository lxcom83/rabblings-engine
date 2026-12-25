/* The shared film readers (lib/fli.js, lib/avi.js) on films we make here, byte by byte: no game files needed.
     node tests/films.js
   Exported for tests/redbaron.js and tests/quarantine.js, which also try the games' own films. */
const FLI=require('../lib/fli.js'),AVI=require('../lib/avi.js');
let n=0,bad=0;const check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}};
const le=(v,k)=>{const a=[];for(let i=0;i<k;i++)a.push(v>>>(8*i)&255);return a;},be=(v,k)=>le(v,k).reverse();
/* ---- an FLC of 4 by 2: colours, a first picture in byte runs, then a frame of word runs, then a whole picture two bytes short ---- */
function flc(){const W=4,H=2;const chunk=(t,d)=>[...le(6+d.length,4),...le(t,2),...d];
  const frame=chunks=>{const body=chunks.flat();return [...le(16+body.length,4),...le(0xf1fa,2),...le(chunks.length,2),...new Array(8).fill(0),...body];};
  const pal=chunk(4,[...le(1,2),0,3,10,20,30,40,50,60,70,80,90]);   /* one packet: from colour 0, three colours */
  const brun=chunk(15,[0,2,1,0xfe,2,0, 0,0xfc,2,2,1,1]);   /* row 0: two of 1, then 2 0 copied; row 1: 2 2 1 1 copied */
  const ss2=chunk(7,[...le(1,2),...le(1,2),2,0xff,9,9]);   /* one line: one packet, skip 2, then the pair 9 9 once */
  const copy=chunk(16,[5,5,5,5,5,5]);   /* two bytes short, as Red Baron 3D's are */
  const f=[frame([pal,brun]),frame([ss2]),frame([copy])].flat();
  const h=new Array(128).fill(0);h.splice(0,4,...le(128+f.length,4));h.splice(4,2,...le(0xaf12,2));h.splice(6,2,...le(3,2));h.splice(8,2,...le(W,2));h.splice(10,2,...le(H,2));h.splice(12,2,...le(8,2));h.splice(16,4,...le(70,4));h.splice(80,4,...le(128,4));
  return new Uint8Array([...h,...f]);}
{const f=FLI.open(flc());check(f.w===4&&f.h===2&&f.frames===3&&f.speed===70,'an FLC\'s size, length and speed');
 f.next();check([...f.px].join()==='1,1,2,0,2,2,1,1'&&f.pal[3]===40&&f.pal[8]===90,'its first picture in byte runs, and its colours');
 f.next();check([...f.px].join()==='1,1,9,9,2,2,1,1','word runs change only what they name');
 f.next();check([...f.px].join()==='5,5,5,5,5,5,1,1','a whole picture two bytes short: what is there is copied, the rest kept');
 f.next();check(f.frame===1&&f.px[2]===2,'and round again from the start');}
/* ---- an AVI of 4 by 4 Cinepak, one frame: a V1 codebook of one grey entry with colour, all V1; and MS ADPCM sound ---- */
function avi(){const ck=(id,d)=>{const a=[...id].map(c=>c.charCodeAt(0));const out=[...a,...le(d.length,4),...d];if(d.length&1)out.push(0);return out;};
  const list=(t,d)=>ck('LIST',[...[...t].map(c=>c.charCodeAt(0)),...d]);
  const strh=(kind,handler,scale,rate)=>ck('strh',[...[...kind].map(c=>c.charCodeAt(0)),...[...handler].map(c=>c.charCodeAt(0)),...new Array(12).fill(0),...le(scale,4),...le(rate,4),...new Array(32).fill(0)]);
  const bih=ck('strf',[...le(40,4),...le(4,4),...le(4,4),...le(1,2),...le(24,2),...[...'cvid'].map(c=>c.charCodeAt(0)),...new Array(20).fill(0)]);
  const wfx=ck('strf',[...le(2,2),...le(1,2),...le(8000,4),...le(4000,4),...le(9,2),...le(4,2),...le(32,2),...le(6,2),...le(7,2),...[256,0,512,-256,0,0,192,64,240,0,460,-208,392,-232].flatMap(v=>le(v&0xffff,2))]);
  /* Cinepak: frame header, one strip of 4 by 4, a V1 book (Y 100 110 120 130, U 10, V -5), then 0x32 all V1 entry 0 */
  const book=[0x22,...be(4+6,3),100,110,120,130,10,251],vec=[0x32,...be(4+1,3),0],strip=[...be(0x10,2),...be(12+book.length+vec.length,2),...be(0,2),...be(0,2),...be(4,2),...be(4,2),...book,...vec];
  const frame=[1,...be(10+strip.length,3),...be(4,2),...be(4,2),...be(1,2),...strip];
  /* MS ADPCM, mono, one block of 9 bytes: predictor 0, delta 16, sample1 100, sample2 50, then codes 1 and 2 (one byte 0x12) and 0x00 */
  const block=[0,...le(16,2),...le(100,2),...le(50,2),0x12,0x00];
  const hdrl=list('hdrl',[...ck('avih',new Array(56).fill(0)),...list('strl',[...strh('vids','cvid',1,15),...bih]),...list('strl',[...strh('auds','\0\0\0\0',1,8000),...wfx])]);
  const movi=list('movi',[...ck('00dc',frame),...ck('01wb',block)]);
  const body=[...[...'AVI '].map(c=>c.charCodeAt(0)),...hdrl,...movi];return new Uint8Array([...[...'RIFF'].map(c=>c.charCodeAt(0)),...le(body.length,4),...body]);}
{const v=AVI.open(avi());check(v.w===4&&v.h===4&&v.fps===15&&v.frames===1&&v.codec==='cvid'&&v.canPlay,'an AVI\'s size, speed and Cinepak pictures');
 const px=v.next(),at=(x,y)=>[...px.subarray((y*4+x)*4,(y*4+x)*4+3)].join();
 /* R = Y + 2V = Y - 10, G = Y - U/2 - V = Y - 5 + 5 = Y, B = Y + 2U = Y + 20; each Y of the entry doubled across its quarter */
 check(at(0,0)==='90,100,120'&&at(1,1)==='90,100,120'&&at(2,0)==='100,110,130'&&at(0,2)==='110,120,140'&&at(3,3)==='120,130,150','a V1 block: one entry, each Y doubled, and the colours from U and V');
 check(v.next()===null,'and then the end');
 const s=v.sound();
 /* 50, 100, then code 1: pred (100*256 + 50*0)/256 + 1*16 = 116, delta 230*16/256 -> 16; code 2: 116 + 32 = 148; code 0: 148 twice */
 check(s&&s.rate===8000&&s.channels.length===1&&[...s.channels[0]].map(x=>Math.round(x*32768)).join()==='50,100,116,148,148,148','MS ADPCM: the block\'s two samples, then each code from the predictor and the delta');}
{let threw=false;try{AVI.open(new Uint8Array(64));}catch(e){threw=true;}check(threw,'a file that is not an AVI is refused');}
if(require.main===module){console.log(bad?'films: '+bad+' of '+n+' FAILED':'films: all '+n+' checks passed');process.exit(bad?1:0);}
module.exports={get bad(){return bad;},get n(){return n;}};
