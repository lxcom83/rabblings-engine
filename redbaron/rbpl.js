/* Rabblings Engine: Red Baron 3D, our fill-in ground for the seasons the Rabblings side has no art of its own for yet:
   adapted from "The Promised Land" graphics by Mitch "Kessler" Kent (CC BY 3.0, art/pl/LICENSE.md), until our own are made.
     RabRBPL.load('fall' | 'winter' | 'spring') -> Promise of a layer {names(), has(name), get(name)} for RabRB.layers, or null
     RabRBPL.read(bytes)                         the same from a pack's unzipped bytes (for tests)
   A pack (tools/rb_plpack.js makes them): gzip of 'RABPK1\0', u32 count, then for each u16 name length, the name, u32 size,
   the picture as it was (8-bit BMP with its own palette). */
(function(root){
'use strict';
const BASE=(()=>{try{const s=root.document&&[...document.scripts].find(x=>/rbpl\.js/.test(x.src));if(s)return s.src.replace(/[^/]*$/,'')+'art/pl/';}catch(e){}return 'art/pl/';})();
function read(b){const u=b instanceof Uint8Array?b:new Uint8Array(b),v=new DataView(u.buffer,u.byteOffset,u.byteLength);if(String.fromCharCode(...u.subarray(0,6))!=='RABPK1')throw new Error('Not a fill-in pack.');
  const n=v.getUint32(7,true),m=new Map();let o=11;for(let i=0;i<n;i++){const l=v.getUint16(o,true);const name=String.fromCharCode(...u.subarray(o+2,o+2+l)).toLowerCase();o+=2+l;const sz=v.getUint32(o,true);o+=4;m.set(name,u.subarray(o,o+sz));o+=sz;}
  return {names:()=>[...m.keys()],has:k=>m.has(String(k).toLowerCase()),get:k=>m.get(String(k).toLowerCase())||null};}
const cache=new Map();
function load(season){if(!/^(fall|winter|spring)$/.test(season))return Promise.resolve(null);if(cache.has(season))return cache.get(season);
  const p=(async()=>{if(typeof DecompressionStream==='undefined'||typeof fetch==='undefined')return null;const r=await fetch(BASE+'pl-'+season+'.pack.gz');if(!r.ok)return null;
    const s=r.body.pipeThrough(new DecompressionStream('gzip'));return read(new Uint8Array(await new Response(s).arrayBuffer()));})().catch(e=>{console.warn('The fill-in ground could not be read: '+e.message);return null;});
  cache.set(season,p);return p;}
const api={load,read};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBPL=api;
})(typeof window!=='undefined'?window:globalThis);
