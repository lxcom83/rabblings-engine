/* Theatres of War: Earth Defence, its pictures. Our own: painted for us (made with Gemini, accepted by the engine owner
   27 December 2026), kept in edefence/art/ and listed in edefence/art/README.md. Earth Defence is our own game, so
   these are simply its look.

     RabEDArt.FILES             key -> our file in edefence/art/
     RabEDArt.key(fileName)     'edefence-E1-title.jpg', 'title.png', 'edefence-concept-gleaner.webp' -> 'title', ..., 'concept-gleaner':
                                how a picture is named, so a mod's picture of the same name stands in for ours
     RabEDArt.url(key, pictures, page) -> the address to show: the mod's picture of that key (pictures: Map key -> Blob),
                                else ours, else null (a mod's new base or UFO with no picture of its own)
     RabEDArt.PILOTS            the pilots' portraits, 'pilot-01' .. 'pilot-08'
     RabEDArt.outcome(o)        the picture for an air fight's ending: 'down' | 'escaped' | 'lost' | 'broke'
     RabEDArt.isPicture(bytes)  the first bytes of a file: a JPEG, PNG or WebP picture, or not
   No drawing here: it runs the same in node. */
(function(root){
'use strict';
const FILES={title:'edefence-E1-title.jpg','command-room':'edefence-E2-command-room.jpg',hangar:'edefence-E3-hangar.jpg',scramble:'edefence-E4-scramble.jpg',
  'target-down':'edefence-E5-target-down.jpg','got-away':'edefence-E6-got-away.jpg','pilot-down':'edefence-E7-pilot-down.jpg',
  'month-report':'edefence-E8-month-report.jpg',won:'edefence-E9-won.jpg',lost:'edefence-E10-lost.jpg',
  'base-southern-cross':'edefence-E11-base-southern-cross.jpg','base-highland':'edefence-E12-base-highland.jpg','base-frontier':'edefence-E13-base-frontier.jpg',
  'base-cape':'edefence-E14-base-cape.jpg','base-condor':'edefence-E15-base-condor.jpg','base-steppe':'edefence-E16-base-steppe.jpg',
  'concept-kestrel':'edefence-E20-concept-kestrel.jpg','concept-heron':'edefence-E21-concept-heron.jpg','concept-mote':'edefence-E22-concept-mote.jpg',
  'concept-warden':'edefence-E23-concept-warden.jpg','concept-harrow':'edefence-E24-concept-harrow.jpg','concept-bastion':'edefence-E25-concept-bastion.jpg'};
const PILOTS=[];for(let i=1;i<=8;i++){const k='pilot-0'+i;PILOTS.push(k);FILES[k]='edefence-E30-'+k+'.jpg';}
const key=name=>String(name||'').replace(/\\/g,'/').split('/').pop().replace(/\.[a-z0-9]+$/i,'').toLowerCase().replace(/^edefence-/,'').replace(/^e\d+-/,'').replace(/[^a-z0-9-]+/g,'-');
function url(k,pictures,page){if(pictures&&pictures.has(k)){const v=pictures.get(k);if(typeof v==='string')return v;}   /* a mod's: its blob: address, made once by the page */
  return Object.prototype.hasOwnProperty.call(FILES,k)?(page||'')+'art/'+FILES[k]:null;}
const OUT={down:'target-down',escaped:'got-away',broke:'got-away',lost:'pilot-down'};
const outcome=o=>Object.prototype.hasOwnProperty.call(OUT,o)?OUT[o]:'got-away';
function isPicture(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes||[]);if(b.length<12)return false;
  if(b[0]===0xFF&&b[1]===0xD8&&b[2]===0xFF)return true;
  if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4E&&b[3]===0x47)return true;
  return b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50;}
const api={FILES,PILOTS,key,url,outcome,isPicture};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabEDArt=api;
})(typeof window!=='undefined'?window:globalThis);
