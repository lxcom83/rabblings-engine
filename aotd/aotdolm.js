/* Rabblings Engine: Aces of the Deep, the CD's On-Line Manual (OLM): our own reader of its pages, from the files alone.
   No DOM; node reads it too.

   A page (N.SCT; 1 to 99 English, 1001 on French, 2001 on German):
     0..69     the page's own settings (not read)
     70        the next page's name (10 bytes, "END" for none)        80  the page before's (10 bytes)
     90        its title (40 bytes)                                     130 its chapter (40 bytes)
     170 on    its screens, one after another, each: u16 where the next screen begins (in the file), u16 where the one
               before began (0xFFFF for the first), u16 its letters' count (the byte after them is another setting's), u16 its kind (2 a screen of words; 3
               words beside a picture; 1, 4 and 0 others: reading), then its words up to a 0, then that screen's other
               settings (for kind 3, the picture: not yet read)
   The words carry the program's codes: |fN| a font (4 a heading or a capital, 2 the small one), |f| back to the body's;
   |cN| a colour, |c| back.

     RabAotdOlm.page(bytes) -> {next, prev, title, chapter, screens: [{kind, text, runs: [{text, font, colour}]}]}
     RabAotdOlm.runs(text) -> [{text, font, colour}]   the codes taken out
     RabAotdOlm.plain(text) -> the words alone
     RabAotdOlm.library(pages: Map name -> bytes, {lang: 'en'|'fr'|'de'}) -> {chapters: [{name, pages: [{id, title}]}], get(id)}
       the pages of one language in the program's order (each page's next), by chapter; the pages that are not the
       manual's (Sierra's catalogue, test pages, a design document of another game) are left out */
(function(root){
'use strict';
const z=(b,o,n)=>{let s='';for(let i=o;i<o+n&&i<b.length&&b[i];i++)s+=b[i]>127?(CP[b[i]]||''):String.fromCharCode(b[i]);return s;};
const U16=(b,o)=>b[o]|b[o+1]<<8;
function runs(t){const out=[];let font=null,colour=null,i=0,cur='';const push=()=>{if(cur){out.push({text:cur,font,colour});cur='';}};
  while(i<t.length){if(t[i]==='|'){const m=/^\|([fc])(\d*)\|/.exec(t.slice(i,i+8));if(m){push();if(m[1]==='f')font=m[2]?+m[2]:null;else colour=m[2]?+m[2]:null;i+=m[0].length;continue;}}
    cur+=t[i];i++;}
  push();return out;}
const plain=t=>runs(t).map(r=>r.text).join('');
function page(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<178)throw new Error('This page is too short.');
  const P={next:z(b,70,10),prev:z(b,80,10),title:z(b,90,40).trim(),chapter:z(b,130,40).trim(),screens:[]};
  let p=170,guard=0;
  while(p+8<=b.length&&guard++<400){const next=U16(b,p),count=U16(b,p+4),kind=U16(b,p+6);let e=p+8;while(e<b.length&&e<p+8+count&&b[e])e++;
    let text='';for(let i=p+8;i<e;i++){const c=b[i];text+=c===13?'':String.fromCharCode(c);}   /* the words are in the PC's own letters (CP437): ours maps the few it uses below */
    text=text.replace(/[\x80-\xff]/g,c=>CP[c.charCodeAt(0)]||'');
    /* after the words, its records, 12 bytes each: 'V' its picture (u16 the photograph, 0xFFFF none, two words, x, y);
       'M' a film linked from its words (x, y, the film's number, where the linked words begin and end in the file);
       'B' another page linked the same way (x, y, the page's number, begin, end) */
    const recs={pics:[],films:[],pages:[]};let q=p+8+count;const end=next>p?next:b.length;
    while(q+12<=end){const tg=b[q];if(b[q+1]===0&&(tg===0x56||tg===0x4d||tg===0x42)){const f=[U16(b,q+2),U16(b,q+4),U16(b,q+6),U16(b,q+8),U16(b,q+10)];
        const span=()=>{let t='';for(let i=f[3];i<f[4]&&i<b.length;i++)t+=b[i]>127?(CP[b[i]]||''):String.fromCharCode(b[i]);return plain(t).trim();};
        if(tg===0x56){if(f[0]!==0xffff)recs.pics.push({n:f[0],x:f[3],y:f[4]});}else if(tg===0x4d)recs.films.push({n:f[2],text:span()});else recs.pages.push({n:f[2],text:span()});q+=12;}else q+=2;}
    if(text.trim())P.screens.push(Object.assign({kind,text,runs:runs(text)},recs));
    if(!(next>p)||next>=b.length)break;p=next;}
  return P;}
/* the PC's letters above 127 that the pages use (CP437) */
var CP={0x81:'ü',0x82:'é',0x83:'â',0x84:'ä',0x85:'à',0x87:'ç',0x88:'ê',0x89:'ë',0x8a:'è',0x8b:'ï',0x8c:'î',0x8e:'Ä',0x90:'É',0x93:'ô',0x94:'ö',0x96:'û',0x97:'ù',0x99:'Ö',0x9a:'Ü',0xe1:'ß',0xf8:'°',0xfa:'·',0x9c:'£',0xa0:'á',0xa2:'ó',0xa3:'ú',0xa4:'ñ'};
/* the pages that are not the manual's own (ours: by their names and chapters) */
const NOT=/^(art\d+|cred|credits|extras\d*|jan\d*|save|test|trythis|666|\d+(h|me))$/i;   /* and the drafts beside a page (27H, 27ME ...: other versions of it) */
function library(pages,o){o=o||{};const lang=o.lang||'en',inLang=id=>{const n=parseInt(id,10);if(!/^\d+[a-z]*$/i.test(id))return false;return lang==='fr'?n>1000&&n<2000:lang==='de'?n>2000&&n<3000:n<1000&&!/^0/.test(id)&&!/a$/i.test(id)&&n!==100;};
  const all=new Map();for(const [k,v] of pages){const id=String(k).replace(/\.sct$/i,'').toLowerCase();if(NOT.test(id)||!inLang(id))continue;try{all.set(id,page(v));}catch(e){}}
  const drop=new Set(['appendix','movie tester']);   /* Sierra's catalogue of its other games, a film tester: not the manual */
  let ids=[...all.keys()].filter(id=>!drop.has(all.get(id).chapter.toLowerCase())).sort((a,b)=>parseInt(a,10)-parseInt(b,10)||a.localeCompare(b));
  /* the program's own order: from each page no other points to, along each page's next */
  {const has=new Set(ids),pointed=new Set(ids.map(id=>all.get(id).next.toLowerCase()).filter(n=>has.has(n))),seen=new Set(),out=[];
   for(const s of ids){if(pointed.has(s)||seen.has(s))continue;let c=s;while(c&&has.has(c)&&!seen.has(c)){seen.add(c);out.push(c);c=all.get(c).next.toLowerCase();}}
   for(const id of ids)if(!seen.has(id))out.push(id);ids=out;}
  /* a page that carries on an article under the same title (Between The Wars twice: its second part is the naval grid
     chart's) is named by its own first heading */
  for(let i=1;i<ids.length;i++){const P=all.get(ids[i]),Q=all.get(ids[i-1]);if(P.title.toLowerCase()!==Q.title.toLowerCase()||!P.screens.length)continue;
    const r=P.screens[0].runs.find(x=>x.text.trim()),h=r?r.text.split('\n')[0].trim():'';if(h&&h.length<48)P.title=h.replace(/\s+/g,' ');}
  const chapters=[];for(const id of ids){const P=all.get(id);let C=chapters.find(c=>c.name.toLowerCase()===P.chapter.toLowerCase());if(!C){C={name:P.chapter,pages:[]};chapters.push(C);}C.pages.push({id,title:P.title,screens:P.screens.length});}
  return {chapters,get:id=>all.get(String(id).toLowerCase())||null,count:ids.length};}
/* ---- its pictures: RESOURCE.MAP and RESOURCE.000 (ours, from the files: a list of kinds, u8 kind + u16 where its entries
   begin, ending in kind 0xFF; each entry u16 number + u32 where it lies in RESOURCE.000; there, u8 kind, u16 number, u32
   packed size, u32 size, u16 packing (32: the LZS packing of ANSI X3.241, the standard's own scheme), then the bytes).
   Kind 0: a picture with its cels (a photograph, its first cel, the rest its page-turning); kind 1: a whole 640 by 480
   screen (the manual's backgrounds and its maps). */
function resources(map,data){const m=map,T=[];let p=0;for(;;){const t=m[p],o=U16(m,p+1);T.push([t,o]);p+=3;if(t===0xff||p>m.length)break;}
  const E=new Map();for(let i=0;i<T.length-1;i++){const [t,o]=T[i],e=T[i+1][1];for(let q=o;q+6<=e;q+=6)E.set(t+':'+U16(m,q),m[q+2]|m[q+3]<<8|m[q+4]<<16|m[q+5]<<24);}
  const get=(t,n)=>{const off=E.get(t+':'+n);if(off===undefined)return null;const pk=U32(data,off+3),un=U32(data,off+7),meth=U16(data,off+11),src=data.subarray(off+13,off+13+pk);return meth===32?lzs(src,un):src.slice(0,un);};
  return {get,has:(t,n)=>E.has(t+':'+n),list:t=>[...E.keys()].filter(k=>k.startsWith(t+':')).map(k=>+k.split(':')[1])};}
const U32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
/* LZS (ANSI X3.241): a 0 bit and a byte, or a 1 bit, a 7-bit (after a 1) or 11-bit (after a 0) distance back (7-bit 0
   ends it) and a length: 2 bits (2, 3, 4), then 2 more (5, 6, 7), then 4 bits at a time from 8, while they are all 15 */
function lzs(src,size){const out=new Uint8Array(size);let o=0,p=0,acc=0,n=0;const bits=k=>{while(n<k){acc=(acc<<8|(p<src.length?src[p]:0))>>>0;p++;n+=8;}n-=k;const v=(acc>>>n)&((1<<k)-1);acc&=(1<<n)-1;return v;};
  while(o<size){if(!bits(1)){out[o++]=bits(8);continue;}let off;if(bits(1)){off=bits(7);if(!off)break;}else off=bits(11);
    let c=bits(2),L;if(c<3)L=c+2;else{c=bits(2);if(c<3)L=c+5;else{L=8;for(;;){const k=bits(4);L+=k;if(k!==15)break;}}}
    for(let i=0;i<L&&o<size;i++){out[o]=out[o-off];o++;}}
  return out;}
/* a palette inside a picture: 25 its first colour, 29 u16 how many, 32 its kind (0: four bytes each, 1: three), colours from 37 */
function palette(d,P){const st=d[P+25],n=U16(d,P+29),fmt=d[P+32],out=new Uint8Array(1024);let o=P+37;for(let i=0;i<n;i++){const c=(st+i)&255;if(fmt===0){out[c*4]=d[o+1];out[c*4+1]=d[o+2];out[c*4+2]=d[o+3];o+=4;}else{out[c*4]=d[o];out[c*4+1]=d[o+1];out[c*4+2]=d[o+2];o+=3;}out[c*4+3]=255;}return out;}
/* a cel: 36 or 42 bytes: u16 width, height, s16 x, y, u8 the clear colour, u8 packed (bit 7), then u32 sizes, and where its
   control bytes, its colours and its rows' table lie. Packed: each row from its own place in both; a control byte under
   128 takes that many colours, 128 to 191 repeats the next colour (its low 6 bits) times, 192 up leaves that many clear */
function cel(d,C){const w=U16(d,C),h=U16(d,C+2),skip=d[C+8],comp=d[C+9],ctl=U32(d,C+24),lit=U32(d,C+28),rows=U32(d,C+32),px=new Uint8Array(w*h).fill(skip);
  if(!(comp&0x80)){px.set(d.subarray(ctl,ctl+w*h));return {w,h,skip,px};}
  for(let y=0;y<h;y++){let co=ctl+U32(d,rows+y*4),lo=lit+U32(d,rows+(h+y)*4),x=0;
    while(x<w&&co<d.length){const b=d[co++];if(b<0x80){for(let i=0;i<b;i++){if(x<w)px[y*w+x++]=d[lo];lo++;}}else if(b<0xc0){const v=d[lo++];for(let i=0;i<(b&63)&&x<w;i++)px[y*w+x++]=v;}else x+=b&63;}}
  return {w,h,skip,px};}
/* a photograph (kind 0): its first loop's first cel, as RGBA; a screen (kind 1): its one cel */
function picture(R,kind,n){const d=R.get(kind,n);if(!d)return null;let c,P;
  if(kind===1){P=U32(d,6);c=cel(d,U16(d,0));}else{const hs=U16(d,0),lhs=d[12];P=U32(d,8);c=cel(d,U32(d,hs+2+12));void lhs;}
  const pal=P?palette(d,P):null,rgba=new Uint8ClampedArray(c.w*c.h*4);
  for(let i=0;i<c.px.length;i++){const v=c.px[i];if(v===c.skip&&kind===0)continue;rgba[i*4]=pal?pal[v*4]:v;rgba[i*4+1]=pal?pal[v*4+1]:v;rgba[i*4+2]=pal?pal[v*4+2]:v;rgba[i*4+3]=255;}
  return {w:c.w,h:c.h,rgba};}
/* ---- the manual's own rooms (its scripts' heaps, RESOURCE.000 kind 17): each room object (marked 0x1234) holds its whole
   screen as the property 18 words on; read here so that each screen is placed where the manual uses it */
function roomScreens(R){const out=new Map(),pics=new Set(R.list(1));for(const n of R.list(17)){if(n>=64000)continue;const d=R.get(17,n);if(!d)continue;
    for(let i=0;i+2<d.length&&i<400;i+=2)if((d[i]|d[i+1]<<8)===0x1234){const v=d[i+36]|d[i+37]<<8;if(pics.has(v))out.set(n,v);break;}}
  return out;}
/* the manual's menus (its rooms: 10 the contents, 300 history, 200 the game's reference, 400 the appendix, 500 the maps, 120
   the interviews, 110 the U-boat): which chapter is under which, by its first page (ours, from the menus' buttons' names) */
const SECTIONS=[{id:'history',room:300,name:'History',chapters:[1,15,21,27]},{id:'reference',room:200,name:'Game reference',chapters:[31,32,34,35]},
  {id:'appendix',room:400,name:'Appendix',chapters:[43,75,76]},{id:'maps',room:500,name:'Maps',maps:[600,700]},{id:'video',room:120,name:'Interviews',screens:[20,21,22,23,24,25,26,27,28]},
  {id:'tour',room:110,name:'The U-boat',screens:[300,301]}];
const CREDITS=[40,41,42,43,44,45,46,47];   /* room 410's screens, turned by its own buttons */
const api={page,runs,plain,library,resources,lzs,picture,roomScreens,SECTIONS,CREDITS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdOlm=api;
})(typeof window!=='undefined'?window:globalThis);
