// Star Trail text: the game writes in DOS code page 437, so its German names keep their umlauts
// ("Tjall Hövensson", "Phex zum Gruße"). Bytes 0xF0-0xF4 are the game's own formatting marks inside
// messages (around numbers and names), not letters: they become zero-width spaces, invisible, one
// character each, so anything that counts positions in a text still lines up.
(function(root){
'use strict';
const HIGH='ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀'
          +'αßΓπΣσµτΦΘΩδ∞φε∩'+'\u200b\u200b\u200b\u200b\u200b'+'⌡÷≈°∙·√ⁿ²■\u00a0';
if(HIGH.length!==128)throw new Error('roa2text: code page table is '+HIGH.length+' long');
const ch=x=>x<128?String.fromCharCode(x):HIGH[x-128];
// bytes (array or Uint8Array), optionally a slice; stops at nothing, keeps every byte as one character
function cp437(b,from=0,to=b.length){let s='';for(let i=from;i<to;i++)s+=ch(b[i]);return s;}
// a zero-ended string at offset o, at most n bytes
function cstr(b,o,n=Infinity){let s='';for(let i=o;i<b.length&&i<o+n&&b[i];i++)s+=ch(b[i]);return s;}
const api={cp437,cstr,ch};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2TEXT=api;
})(this);
