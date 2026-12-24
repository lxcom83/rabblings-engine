/* What Classic mode needs from the player's own copy of the game program (XEEN.DAT): its words, with their layout marks, and the small
   pictures its windows are edged with. Its sentences are not kept here: each screen looks for its line by a few words of it, and without XEEN.DAT shows a line of our own and a plain edge. Short labels (Hit Points, Gold, Fire) are the same in both.
   Both the CD version of World of Xeen and Swords of Xeen hold them the same way (a Borland C++ program whose data follows its code). */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,TXT=(typeof module!=='undefined'&&module.exports)?require('../lib/text.js'):root.RabText;
function indexOf(b,pat,from=0,to=b.length){outer:for(let i=from;i<=to-pat.length;i++){for(let j=0;j<pat.length;j++)if(b[i+j]!==pat[j])continue outer;return i;}return -1;}
const ascii=t=>[...t].map(c=>c.charCodeAt(0));
/* the 40 windows the game opens: x, y, width, height and margin on its 320 x 200 screen (read from its window table) */
const WINDOWS=[[0,0,320,200,0],[237,9,80,65,0],[225,1,94,72,8],[0,0,230,149,0],[235,148,74,41,8],[70,20,180,163,8],[52,149,216,48,8],[108,0,92,200,0],
 [232,9,80,65,0],[103,156,114,30,8],[226,0,93,146,8],[8,8,216,132,8],[0,143,320,56,8],[50,103,216,36,8],[0,7,320,131,8],[50,71,132,58,8],
 [228,106,91,40,8],[20,142,270,57,8],[0,20,320,160,8],[231,48,86,93,8],[72,37,176,126,8],[99,59,138,82,8],[65,23,185,140,8],[80,28,176,140,8],
 [0,0,320,146,8],[27,6,180,136,8],[15,15,146,76,8],[90,45,130,112,8],[0,0,320,200,8],[0,101,320,45,8],[0,0,320,108,8],[50,112,216,36,8],
 [12,11,152,83,0],[8,147,216,45,8],[232,74,80,64,8],[226,26,93,120,8],[225,93,94,80,8],[27,6,168,136,8],[225,140,94,59,8],[0,0,0,0,8],[226,0,93,100,8]];
/* the colours each ink number paints a letter with (its three shades) */
const INKS=[25,8,15,21,1,33,38,43,49,54,61,65,70,76,80,85,93,96,101,108,112,117,123,128,133,141,144,151,157,164,171,176,182,189,192,198,205,208,214,219].map(c=>[0,c,c,c]);
function read(b){
 const P={strings:[],borders:null};if(!b)return P;
 const at=indexOf(b,ascii('Borland C++ - Copyright'));if(at<0)return P;
 for(let i=at,s=at;i<b.length;i++)if(b[i]===0){if(i-s>1){P.strings.push(TXT.decode(b,'cp437',s,i));}s=i+1;}
 /* the edge pictures: the drawing code's segment starts a little before its window table (14 bytes in World of Xeen, 10 in Swords; segments lie on 16s), and the edge routine itself says how far in they are */
 const w=indexOf(b,[0,0,237,0,225,0,0,0,235,0,70,0,52,0]),e=w<0?-1:indexOf(b,[0xb1,6,0xd3,0xe6,0x81,0xc6],w);
 if(e>=0){const o=w-((w-u16(b,8)*16)&15)+u16(b,e+6);if(o+20*64<=b.length)P.borders=Array.from({length:20},(_,i)=>b.slice(o+i*64,o+i*64+64));P.partyWindowY=u16(b,w-14+0x6e+72);}
 return P;}
/* (game) 0959:0896: Swords of Xeen keeps its monsters in the program itself (60 bytes each, as in xeen.mon), and never opens the two lists of World of Xeen that lie in its archive. The bytes of that table, or null */
function monsterTable(b){
 if(!b)return null;const first=ascii('Whirlwind\0'),name=o=>{let i=0;while(i<16&&b[o+i]>31&&b[o+i]<127)i++;if(!i)return false;for(;i<16;i++)if(b[o+i])return false;return true;};
 for(let at=indexOf(b,first);at>=0;at=indexOf(b,first,at+1)){let n=0;while(at+(n+1)*60<=b.length&&name(at+n*60)&&n<255)n++;if(n>=20&&at>=60)return b.slice(at-60,at+n*60);}   /* number 0 has no name; the list begins with it */
 return null;}
/* one of the program's words, found by a piece of it ('=' in front: by the whole of it); ours when it isn't there.
   start: the first two letters or marks of the program's own line, where ours begins another way */
function say(P,piece,ours,start){const c=P.cache||(P.cache=new Map()),k=piece;if(!c.has(k))c.set(k,P.strings.find(piece[0]==='='?s=>s===piece.slice(1):s=>s.includes(piece)));const t=c.get(k);if(t===undefined)return ours;
 let i=ours?t.indexOf(start||ours.slice(0,2)):0;if(!(i>0&&i<=t.indexOf(piece.replace(/^=/,''))))return t;   /* some have a few numbers of a table run on in front: those go, layout marks stay */
 const marks=/(?:[\r\n\x01\x02]|\x03[lcr]|[\x07\x09\x0b]\d{3}|\x0c(?:d|\d\d)|\x08 ?)+$/.exec(t.slice(0,i));if(marks)i-=marks[0].length;return t.slice(i);}
/* fill in a line's blanks the way C does: %s %d %u %lu %c %+d %02u %3d %% */
function fmt(t,...a){let i=0;return t.replace(/%([+0]?)(\d*)l?([sduc%])/g,(m,f,w,k)=>{if(k==='%')return '%';const v=a[i++];if(k==='s'||k==='c')return String(v==null?'':v);
  let s=String(Math.trunc(+v||0));if(f==='+'&&+v>=0)s='+'+s;return s.padStart(+w||0,f==='0'||(w&&w[0]==='0')?'0':' ');});}
const XeenProgram={read,monsterTable,say,fmt,WINDOWS,INKS};
if(typeof module!=='undefined'&&module.exports)module.exports=XeenProgram;else root.XeenProgram=XeenProgram;
})(typeof self!=='undefined'?self:this);
