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
    if(text.trim())P.screens.push({kind,text,runs:runs(text)});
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
  const chapters=[];for(const id of ids){const P=all.get(id);let C=chapters.find(c=>c.name.toLowerCase()===P.chapter.toLowerCase());if(!C){C={name:P.chapter,pages:[]};chapters.push(C);}C.pages.push({id,title:P.title,screens:P.screens.length});}
  return {chapters,get:id=>all.get(String(id).toLowerCase())||null,count:ids.length};}
const api={page,runs,plain,library};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdOlm=api;
})(typeof window!=='undefined'?window:globalThis);
