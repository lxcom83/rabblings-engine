/* Rabblings Engine: Aces of the Deep, the boat's sounds from the player's own SOUND folder (8-bit, 11025 a second,
   RabAotd.sound). Our own code. Which file sounds for what is our reading of the files' names (TORP3 the torpedo, DCHG_NR
   and DCHGFAR2 a depth charge near and far, SHIPEX a ship blowing up, DIVALRM2 the diving alarm, DSLENG and ELECENG the
   diesels and the motors, SONAROUT and SONARRET an escort's ASDIC, HULLCRK the hull under pressure, DGUNNEAR the deck gun,
   PERISCP the periscope, ENGTELE1 the telegraph, BLOW1 the tanks blown, CLICK1 a button): listed in ORIGINAL-VS-OURS.md.
   The music: the game's HMP songs (RabAotd.music) played on the shared AdLib player (audio/adlib.js) with the game's own
   instrument banks, SOUND/MELODIC.BNK and DRUM.BNK, AdLib's own .BNK layout (bankBNK below). HMP's delays run at about 120 a
   second (the songs' own lengths say so), the player's own pace. The crew's voices: SOUND/<station><E or G><phrase>.RAW, the
   station being the voice tube's own order of SIM/LANGUAGE.TXT's MENU (1 chief engineer, 2 engine room, 3 sound room,
   4 torpedo room, 5 watch officer ...) (reading); the first phrase of each is played as the station's answer to an order
   (ours: which phrase means what has not been read).
     RabAotdSound.bankBNK(melodic, drums) -> the player's bank (programs 0 to 127; drums by note, as 127 << 8 | note)
     RabAotdSound.song(hmp) -> the player's song (notes with their lengths)

     RabAotdSound.create(get) -> S: {events(P), click(), engine(P), mute(on), dispose()}   get(name) -> bytes or null */
(function(root){
'use strict';
/* AdLib's .BNK: 'ADLIB-' at 2, u16 used, u16 instruments, u32 where the names are, u32 where the data are; names of 12 bytes
   (u16 its index, a flag, 9 letters); data of 30 bytes: 2 bytes, then each operator's 13 (key scale, multiple, feedback,
   attack, sustain, sustaining, decay, release, level, tremolo, vibrato, key-scale rate, connection), then two waves */
function bankBNK(mel,drum){const map=new Map();const one=(b,key)=>{if(!b||String.fromCharCode(...b.subarray(2,8))!=='ADLIB-')return;const n=b[10]|b[11]<<8,od=b[16]|b[17]<<8|b[18]<<16|b[19]<<24;
    for(let i=0;i<n&&od+i*30+30<=b.length;i++){const r=b.subarray(od+i*30,od+i*30+30),op=o=>{const q=r.subarray(2+o*13,15+o*13);return [q[9]<<7|q[10]<<6|q[5]<<5|q[11]<<4|q[1],q[0]<<6|q[8],q[3]<<4|q[6],q[4]<<4|q[7]];};
      const m=op(0),c=op(1);map.set(key(i),{transpose:0,mod:[...m,r[28]],fb:(r[4]<<1)|(r[14]?0:1),car:[...c,r[29]]});}};
  one(mel,i=>i);one(drum,i=>127<<8|i);return map;}
function song(m){const ev=[];for(const T of m.tracks){const on=new Map();for(const e of T.events){const hi=e.status>>4,ch=e.status&15;
    if(hi===9&&e.d2>0){on.set(ch*128+e.d1,{t:e.t,type:'on',ch,note:e.d1,vel:e.d2,dur:0});ev.push(on.get(ch*128+e.d1));}
    else if(hi===8||hi===9){const n=on.get(ch*128+e.d1);if(n){n.dur=Math.max(1,e.t-n.t);on.delete(ch*128+e.d1);}}
    else if(hi===0xb)ev.push({t:e.t,type:'cc',ch,c:e.d1,v:e.d2});else if(hi===0xc)ev.push({t:e.t,type:'prog',ch,p:e.d1});
    else if(hi===0xe)ev.push({t:e.t,type:'bend',ch,v:(e.d2<<7|e.d1)-8192});}}
  ev.sort((a,b)=>a.t-b.t);const end=ev.length?ev[ev.length-1].t+120:0;ev.push({t:end,type:'end'});return ev;}
function create(get){let ctx=null,muted=false,held=false;const buf=new Map(),loops={};
  const ac=()=>{if(!ctx){const C=root.AudioContext||root.webkitAudioContext;if(!C)return null;ctx=new C();if(held)ctx.suspend();}if(ctx.state==='suspended'&&!held)ctx.resume();return ctx;};
  function sample(n){if(buf.has(n))return buf.get(n);let b=null;const bytes=get(n);const c=ac();if(bytes&&c){const s=root.RabAotd.sound(bytes);b=c.createBuffer(1,s.samples.length,s.rate);b.copyToChannel?b.copyToChannel(s.samples,0):b.getChannelData(0).set(s.samples);}buf.set(n,b);return b;}
  function play(n,vol){if(muted)return;const c=ac(),b=c&&sample(n);if(!b)return;const s=c.createBufferSource(),g=c.createGain();g.gain.value=vol===undefined?.8:vol;s.buffer=b;s.connect(g).connect(c.destination);s.start();}
  function loop(key,n,vol){const c=ac();if(!c)return;let L=loops[key];if(!n||muted){if(L){L.s.stop();delete loops[key];}return;}if(L&&L.n===n){L.g.gain.value=vol;return;}if(L)L.s.stop();const b=sample(n);if(!b)return;
    const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;g.gain.value=vol;s.connect(g).connect(c.destination);s.start();loops[key]={s,g,n};}
  const MAP={torpedo:['torp3.raw',.9],hit:['shipex.raw',1],sinking:['shipexp2.raw',.9],'crash dive':['divalrm2.raw',.8],gun:['dgunnear.raw',.7],'shell hit':['richet2.raw',.6],
    surfaced:['blow1.raw',.6],dived:['pump1.raw',.4],aircraft:['aafar.raw',.6],detected:['sonarret.raw',.7],creak:['hullcrk4.raw',.7],dud:['click1.raw',.8]};
  let node=null,ready=null,bankSent=false,songNow=null;
  function music(name){if(muted&&name)return;const c=ac();if(!c||!c.audioWorklet||!root.RabAdlib){return;}
    if(!ready)ready=(async()=>{try{const url=URL.createObjectURL(new Blob([root.RabAdlib.workletSource()],{type:'text/javascript'}));await c.audioWorklet.addModule(url);
      node=new AudioWorkletNode(c,'rab-adlib',{numberOfInputs:0,outputChannelCount:[2]});node.connect(c.destination);node.port.postMessage({musicVol:.5,fxVol:0});}catch(e){node=null;}})();
    ready.then(()=>{if(!node)return;if(!bankSent){node.port.postMessage({bank:bankBNK(get('melodic.bnk'),get('drum.bnk'))});bankSent=true;}
      if(!name){node.port.postMessage({stop:true});songNow=null;return;}if(songNow===name)return;const b=get(name);if(!b)return;songNow=name;try{node.port.postMessage({song:song(root.RabAotd.music(b)),loop:true});}catch(e){}});}
  /* the Rabblings menu holds every sound where it is */
  function hold(v){held=!!v;if(ctx){const p=held?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{});}}
  return {hold,music,voice(st,lang){play(st+(lang==='G'?'G':'E')+'a.raw',.9);},click(){play('click1.raw',.6);},
    events(P){if(!P)return;for(const e of P.world.events){if(e._snd)continue;e._snd=1;if(e.type==='depthcharge'){const B=P.world.boat,d=Math.hypot(e.x-B.x,e.z-B.z);play(d<300?'dchg_nr.raw':'dchgfar2.raw',d<300?1:.6);if(d<120)play(['hullcrk0.raw','hullcrk6.raw','hullcrk9.raw'][Math.floor(Math.random()*3)],.8);continue;}
        const m=MAP[e.type];if(m)play(m[0],m[1]);}},
    engine(P){if(!P){loop('engine',null);loop('ping',null);return;}const B=P.world.boat;loop('engine',B.engine==='diesel'?'dsleng.raw':B.engine==='electric'?'eleceng.raw':null,B.engine==='diesel'?.35:.2);
      const hunted=!B.surfaced&&P.world.ships.some(s=>s.ai&&(s.ai.mode==='attack'||s.ai.mode==='search'||s.ai.mode==='run'));loop('ping',hunted?'sonarout.raw':null,.3);},
    mute(on){muted=!!on;if(muted){for(const k of Object.keys(loops))loop(k,null);music(null);}},dispose(){for(const k of Object.keys(loops))loop(k,null);}};}
const api={create,bankBNK,song};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabAotdSound=api;
})(typeof window!=='undefined'?window:globalThis);
