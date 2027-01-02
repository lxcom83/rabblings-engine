/* Entomorph: the original's own mouse pointers, out of the player's PLAGUE.EXE (import/winres.js reads them).
     EntoPointers.read(exe) -> {NAME: {w, h, x, y, rgba}}, each also with css, a page's way of showing it, where there is a page
     EntoPointers.which(n)  -> {name, css}   the pointer number the game asks for (S.pointer): its name, and the browser's nearest one */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,Win=node?require('../import/winres.js'):root.RabWinRes;
const SIDE=['N','E','S','W','NE','SE','SW','NW'],TURN=['n','e','s','w','ne','se','sw','nw'];
function which(n){if(n===18)return {name:'BALL',css:'crosshair'};if(n===19)return {name:'',css:'wait'};if(n===20||n===1)return {name:'NWPOINT',css:'default'};
  if(n>=2&&n<18){const k=(n-2)%8;return {name:SIDE[k]+'POINT',css:TURN[k]+'-resize'};}if(n>=21&&n<=28)return {name:SIDE[n-21]+'HAND',css:'pointer'};return {name:'',css:'default'};}
function read(b){const out=Win.cursors(b);for(const k in out){const c=Win.css(out[k]);if(c)out[k].css=c;}return out;}
const api={read,which};
if(node)module.exports=api;else root.EntoPointers=api;
})(typeof window!=='undefined'?window:globalThis);
