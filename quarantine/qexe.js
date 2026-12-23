/* Rabblings engine: texts and tables that Quarantine keeps inside its program (SKIPIT.EXE). Our own code.
   Nothing from the game is in this repository: the page reads them from the player's own SKIPIT.EXE each time,
   finding each by its shape, not by a fixed place. Each finder returns null when it can't find its text. */
(function(root){
'use strict';
const find=(b,str,from=0)=>{const t=[...str].map(c=>c.charCodeAt(0));outer:for(let i=from;i<=b.length-t.length;i++){for(let j=0;j<t.length;j++)if(b[i+j]!==t[j])continue outer;return i;}return -1;};
const TXT=(typeof module!=='undefined'&&module.exports)?require('../lib/text.js'):root.RabText;   /* the game's words, through the shared code-page decoder */
const cstr=(b,o)=>TXT.cstr(b,o,'cp437');
/* the story told over the cab at start-up: lines from "2022 AD" to the end of that text */
function story(b){const o=find(b,'2022 AD');if(o<0)return null;return cstr(b,o).split(/\r?\n/);}
/* "#"-separated shop and weapon texts: every zero-ended text holding a '#' */
function hashTexts(b){const out=[];let i=0;while(i<b.length){let e=i;while(e<b.length&&b[e]>=32&&b[e]<127)e++;
  if(e-i>12&&b[e]===0){const s=TXT.decode(b,'cp437',i,e);if(s.includes('#'))out.push({at:i,text:s});}i=e+1;}return out;}
const api={find,cstr,story,hashTexts};
if(typeof module!=='undefined')module.exports=api;else root.QEXE=api;
})(typeof window!=='undefined'?window:globalThis);
