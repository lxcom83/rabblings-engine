/* Rabblings engine: Quarantine's fares and the message strip. Our own code.
   Passengers' words come from the player's own FARE.ENC (each byte XOR 0x55): a "/ NAME" line, then six quoted
   lines: asking for a ride, refused, accepted, grumbling on the way, arriving in time, arriving late.
   Missions (FARE0..FARE4.ENC, one per district) start their first line with a two-figure code. */
(function(root){
'use strict';
const TXT=(typeof module!=='undefined'&&module.exports)?require('../lib/text.js'):root.RabText;
function parse(bytes){const t=TXT.decode(bytes.map(b=>b^0x55),'cp437');const out=[];let cur=null;
  for(const raw of t.split(/\r?\n/)){const l=raw.trim();if(!l)continue;
    if(l[0]==='/'){cur={name:l.slice(1).trim(),lines:[]};out.push(cur);continue;}
    const m=l.match(/^"(.*)"\s*,?\s*$/);if(m&&cur)cur.lines.push(m[1]);}
  for(const f of out){const m=f.lines[0]&&f.lines[0].match(/^(\d\d)(.*)$/);if(m){f.code=m[1];f.lines[0]=m[2];}}
  return out;}
/* the strip along the bottom: text slides in from the right and across */
function Ticker(){const q=[];let cur=null,x=320;
  return {say(text){q.push(String(text).toUpperCase());},
    clear(){q.length=0;cur=null;},
    tick(dt,speed=55){if(!cur&&q.length){cur=q.shift();x=320;}if(cur){x-=speed*dt;if(x<-cur.length*4-10)cur=null;}},
    draw(S,font,y=193,opt={}){if(!cur)return;S.text(font,cur,Math.round(x),y,opt);},
    get busy(){return !!cur||q.length>0;},get text(){return cur;}};}
const api={parse,Ticker};
if(typeof module!=='undefined')module.exports=api;else root.QFARES=api;
})(typeof window!=='undefined'?window:globalThis);
