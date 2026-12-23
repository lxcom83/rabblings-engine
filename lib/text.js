/* Rabblings Engine: text from old games, shared by every game. Our own code.
   DOS-era games store their words in old code pages, not in anything a browser assumes. Every string a game reads
   from the player's files goes through here, so accented letters and whole languages come out right.
     RabText.decode(bytes, page='cp437', from=0, to=bytes.length) -> string
     RabText.cstr(bytes, from=0, page='cp437', max) -> the string up to the first 0 byte
     RabText.lines(bytes, page='cp437') -> lines split on CR, LF or CR LF
     RabText.pages -> the code pages known ('cp437', 'cp850', 'latin1', 'ascii')
   Bytes 0-31 and 127 are kept as they are: games use them as control codes. */
(function(root){
'use strict';
const HIGH={
 cp437:'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0',
 cp850:'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0'};
const TABLES={};
for(const k in HIGH){const h=[...HIGH[k]];if(h.length!==128)throw new Error('code page '+k+' is not 128 letters');
  const t=new Array(256);for(let i=0;i<128;i++)t[i]=String.fromCharCode(i);for(let i=0;i<128;i++)t[128+i]=h[i];TABLES[k]=t;}
{const t=new Array(256);for(let i=0;i<256;i++)t[i]=String.fromCharCode(i);TABLES.latin1=t;}
{const t=new Array(256);for(let i=0;i<256;i++)t[i]=i<128?String.fromCharCode(i):'\ufffd';TABLES.ascii=t;}
function table(page){const t=TABLES[(page||'cp437').toLowerCase()];if(!t)throw new Error('unknown code page: '+page);return t;}
function decode(b,page,from,to){const t=table(page);from=from|0;to=to==null?b.length:Math.min(to,b.length);
  let s='';for(let i=from;i<to;i++)s+=t[b[i]];return s;}
function cstr(b,from,page,max){from=from|0;let e=from;const lim=max==null?b.length:Math.min(b.length,from+max);while(e<lim&&b[e])e++;return decode(b,page,from,e);}
function lines(b,page){return decode(b,page).split(/\r\n|\r|\n/);}
const api={decode,cstr,lines,pages:Object.keys(TABLES)};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabText=api;
})(typeof window!=='undefined'?window:globalThis);
