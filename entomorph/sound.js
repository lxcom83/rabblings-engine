/* Entomorph: what is heard: effects on the original's four channels, one voice, and the CD's music, through the engine's shared mixer (its one
   sound output). Our own code.
     EntoSound.create({mixer, disc, settings, warn}) -> {play(id, vol, pan), playing(id), stop(id), music(track), voice(name) -> {done, stop()}, track(sound), step(), apply(), hush()}
     EntoSound.loudness(asked, slider) -> 0..127     the original's own sum for an effect
     step() is called with every step of the game's clock (14 ms): the CD waits a while and begins its track again when it has ended */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,F=node?require('./formats.js'):root.EntoFormats;
const CHANNELS=4,AGAIN=648;
/* an effect asked for at 100 or more is as loud as the slider says; it is never quieter than 10 */
function loudness(v,slider){v=Math.min(Math.max(0,Math.min(127,v)),100)-(100-slider);return Math.max(10,Math.min(127,v));}
const to=(u,g)=>{const f=new Float32Array(u.length);for(let i=0;i<u.length;i++)f[i]=(u[i]-128)/128*(g||1);return f;};
function create(o){const M=o.mixer,D=o.disc,set=o.settings,kept=new Map(),on=[];let song=null,want=0,asked=0,wait=0,gain=null,held=null,clock=0;
  const ctx=()=>M&&M.context(),sampled=(f,rate)=>{const c=ctx();if(!c||!f.length)return null;const b=c.createBuffer(1,f.length,rate);b.getChannelData(0).set(f);return b;};
  const run=(b,vol,pan)=>{const c=ctx(),s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=vol;s.connect(g);let end=g;if(pan&&c.createStereoPanner){end=c.createStereoPanner();end.pan.value=Math.max(-1,Math.min(1,pan));g.connect(end);}end.connect(M.output());const h={gain:g,done:false,stop(){h.done=true;try{s.stop();}catch(e){}}};s.onended=()=>{h.done=true;};s.start();return h;};
  const free=()=>{for(let i=on.length-1;i>=0;i--)if(on[i].h.done)on.splice(i,1);return on.length<CHANNELS;};
  const A={
    play(id,vol,pan){if(!set.sound||!M||!id)return;const go=b=>{if(b&&free())on.push({id,h:run(b,loudness(vol,set.soundVol)/127,(pan-64)/64)});};
      const k=kept.get(id);if(k!==undefined){if(k&&!k.then)go(k);return;}
      kept.set(id,D.read('SFX/'+id+'.MEL').then(b=>{let s=null;if(b)s=F.sound(b);const q=s?sampled(to(s.pcm),s.rate):null;kept.set(id,q);go(q);},e=>{kept.set(id,null);if(o.warn)o.warn('Sound '+id+': '+e.message);}));},
    playing(id){free();return on.some(c=>c.id===id);},stop(id){for(const c of on)if(c.id===id)c.h.stop();free();},
    /* music: track 0 is silence */
    music(n){want=n;wait=0;if(held)return;const k=++asked;if(song){song.stop();song=null;}if(!n||!set.music||!M||!D.tracks)return;
      D.track(n).then(pcm=>{if(!pcm||k!==asked||!ctx())return;const len=pcm.length>>1,b=ctx().createBuffer(2,Math.max(1,len),44100),L=b.getChannelData(0),R=b.getChannelData(1);for(let i=0;i<len;i++){L[i]=pcm[2*i]/32768;R[i]=pcm[2*i+1]/32768;}song=run(b,set.musicVol/127);},e=>{if(o.warn)o.warn('Music '+n+': '+e.message);});},
    voice(name){const h={done:false,stop(){if(h.done)return;h.done=true;if(h.h)h.h.stop();back();}};const back=()=>{if(held===h){held=null;if(want)A.music(want);}};
      if(!M||!ctx()){h.done=true;return h;}asked++;if(song){song.stop();song=null;}held=h;const n=String(name).toUpperCase().replace(/-/g,'_').replace(/\..*/,'')+'.RAW';
      D.read('VOICE/'+n).then(b=>{if(h.done)return;const q=b?sampled(to(b),22050):null;if(!q){h.done=true;back();return;}h.h=run(q,set.sound?set.soundVol/127:0);},()=>{h.done=true;back();});return h;},
    /* a film's own sound, for when the CD's music is not there */
    track(f,rate){const b=sampled(f,rate);return b?run(b,set.sound?set.soundVol/127:0):null;},
    step(){clock++;if(held&&held.h&&held.h.done&&!held.done){const h=held;h.stop();}if(song&&song.done){if(!wait)wait=clock+AGAIN;else if(clock>=wait){wait=0;song=null;A.music(want);}}},
    apply(){if(!set.music){asked++;if(song){song.stop();song=null;}}else if(song)song.gain.gain.value=set.musicVol/127;else if(want)A.music(want);},
    hush(){for(const c of on)c.h.stop();if(held)held.stop();A.music(0);},get song(){return song?want:0;},get wanted(){return want;}};
  return A;}
const api={create,loudness};
if(node)module.exports=api;else root.EntoSound=api;
})(typeof window!=='undefined'?window:globalThis);
