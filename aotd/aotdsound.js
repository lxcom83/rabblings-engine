/* Rabblings Engine: Aces of the Deep, the boat's sounds from the player's own SOUND folder (8-bit, 11025 a second,
   RabAotd.sound). Our own code. Which file sounds for what is our reading of the files' names (TORP3 the torpedo, DCHG_NR
   and DCHGFAR2 a depth charge near and far, SHIPEX a ship blowing up, DIVALRM2 the diving alarm, DSLENG and ELECENG the
   diesels and the motors, SONAROUT and SONARRET an escort's ASDIC, HULLCRK the hull under pressure, DGUNNEAR the deck gun,
   PERISCP the periscope, ENGTELE1 the telegraph, BLOW1 the tanks blown, CLICK1 a button): listed in ORIGINAL-VS-OURS.md.
   The crew's voices (1EA.RAW ...) and the music (HMP) are not played yet.

     RabAotdSound.create(get) -> S: {events(P), click(), engine(P), mute(on), dispose()}   get(name) -> bytes or null */
(function(root){
'use strict';
function create(get){let ctx=null,muted=false;const buf=new Map(),loops={};
  const ac=()=>{if(!ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return null;ctx=new C();}if(ctx.state==='suspended')ctx.resume();return ctx;};
  function sample(n){if(buf.has(n))return buf.get(n);let b=null;const bytes=get(n);const c=ac();if(bytes&&c){const s=root.RabAotd.sound(bytes);b=c.createBuffer(1,s.samples.length,s.rate);b.copyToChannel?b.copyToChannel(s.samples,0):b.getChannelData(0).set(s.samples);}buf.set(n,b);return b;}
  function play(n,vol){if(muted)return;const c=ac(),b=c&&sample(n);if(!b)return;const s=c.createBufferSource(),g=c.createGain();g.gain.value=vol===undefined?.8:vol;s.buffer=b;s.connect(g).connect(c.destination);s.start();}
  function loop(key,n,vol){const c=ac();if(!c)return;let L=loops[key];if(!n||muted){if(L){L.s.stop();delete loops[key];}return;}if(L&&L.n===n){L.g.gain.value=vol;return;}if(L)L.s.stop();const b=sample(n);if(!b)return;
    const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;g.gain.value=vol;s.connect(g).connect(c.destination);s.start();loops[key]={s,g,n};}
  const MAP={torpedo:['torp3.raw',.9],hit:['shipex.raw',1],sinking:['shipexp2.raw',.9],'crash dive':['divalrm2.raw',.8],gun:['dgunnear.raw',.7],'shell hit':['richet2.raw',.6],
    surfaced:['blow1.raw',.6],dived:['pump1.raw',.4],aircraft:['aafar.raw',.6],detected:['sonarret.raw',.7],creak:['hullcrk4.raw',.7],dud:['click1.raw',.8]};
  return {click(){play('click1.raw',.6);},
    events(P){if(!P)return;for(const e of P.world.events){if(e._snd)continue;e._snd=1;if(e.type==='depthcharge'){const B=P.world.boat,d=Math.hypot(e.x-B.x,e.z-B.z);play(d<300?'dchg_nr.raw':'dchgfar2.raw',d<300?1:.6);if(d<120)play(['hullcrk0.raw','hullcrk6.raw','hullcrk9.raw'][Math.floor(Math.random()*3)],.8);continue;}
        const m=MAP[e.type];if(m)play(m[0],m[1]);}},
    engine(P){if(!P){loop('engine',null);loop('ping',null);return;}const B=P.world.boat;loop('engine',B.engine==='diesel'?'dsleng.raw':B.engine==='electric'?'eleceng.raw':null,B.engine==='diesel'?.35:.2);
      const hunted=!B.surfaced&&P.world.ships.some(s=>s.ai&&(s.ai.mode==='attack'||s.ai.mode==='search'||s.ai.mode==='run'));loop('ping',hunted?'sonarout.raw':null,.3);},
    mute(on){muted=!!on;if(muted)for(const k of Object.keys(loops))loop(k,null);},dispose(){for(const k of Object.keys(loops))loop(k,null);}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdSound=api;
})(typeof window!=='undefined'?window:globalThis);
