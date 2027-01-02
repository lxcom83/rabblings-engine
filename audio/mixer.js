/* One sound output for a page: game music on the shared AdLib chip (Miles XMI songs), plus sound effects and speech
   (decoded samples). Browsers only start sound after the player touches the page, so unlock() is called on the first
   click or key; songs and sounds asked for before that wait.
   RabMixer.create({bank, depth (how deep the chip's voices bend one another, see audio/opl.js), tunes (how loud its tunes are at full, .55)}) -> {unlock, music(name, xmiBytes or a song already read (such as audio/mus.js gives), force, once), stopMusic, sound(samples, rate, kind), stopSpeech, hold(true|false) (paused: all sound stands still),
                               set musicOn, set soundOn, setVolume(0..1), setMusicVolume(0..1) (music only), current,
                               add(name, samples, rate), has(name), play(name, {vol, rate, loop, pan}) -> {stop(), rate, vol, pan} (pan: -1 left to 1 right),
                               cd(pcm16stereo, {loop, vol}) (a CD audio track: 16-bit stereo at 44.1 kHz), stopCd(),
                               remove(name), file(blob, {loop, vol, onend, even, fade}) -> {stop(seconds), paused, volume} (a decoded music file; even: its nearly silent
                               start and end are left out and a quiet one is brought up to the others; fade: seconds to come in; stop(s) dies away in s),
                               buffer(name) (for audio/space.js), context(), output() (for a game's own sound node, such as audio/adlib.js's worklet)}
   The AdLib music needs audio/opl.js and audio/miles.js on the page; sounds and CD tracks work without them. */
(function(root){
'use strict';
function create(opts){
  opts=opts||{};let held=false,ctx=null,node=null,master=null,musicGain=null,synth=null,drv=null,bank=opts.bank||new Map();
  const tuneGain=opts.tunes||0.55;let musicLevel=1,musicOn=true,soundOn=true,current=null,pending=null,speech=null,volume=opts.volume==null?0.7:opts.volume,cdSrc=null,cdGain=null;const named=new Map(),raw=new Map();
  function start(){if(ctx)return true;const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
    try{ctx=new AC();}catch(e){return false;}
    master=ctx.createGain();master.gain.value=volume;master.connect(ctx.destination);
    musicGain=ctx.createGain();musicGain.gain.value=tuneGain*musicLevel;musicGain.connect(master);
    for(const [n,v] of raw)named.set(n,buffer(v.samples,v.rate));raw.clear();
    if(!root.RabOPL||!root.RabMiles)return true;
    synth=root.RabOPL.Synth(ctx.sampleRate,opts.depth?{depth:opts.depth}:undefined);drv=root.RabMiles.Driver(synth,bank);
    node=ctx.createScriptProcessor(2048,0,1);const dt=1/ctx.sampleRate,step=64;
    node.onaudioprocess=e=>{const out=e.outputBuffer.getChannelData(0);if(!drv.playing||!musicOn){out.fill(0);return;}
      for(let i=0;i<out.length;i++){if(i%step===0)drv.advance(dt*step);out[i]=synth.sample(dt);}};
    node.connect(musicGain);
    if(pending){const p=pending;pending=null;api.music(p.name,p.bytes,true,p.once);}
    return true;}
  function buffer(samples,rate){const b=ctx.createBuffer(1,Math.max(1,samples.length),rate);b.getChannelData(0).set(samples);return b;}
  const api={
    unlock(){if(start()&&ctx.state==='suspended'&&!held)ctx.resume();},
    /* the game is paused: everything that sounds stops where it is, and goes on from there */
    hold(v){held=!!v;if(ctx)try{const p=held?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}},
    setBank(b){bank=b||new Map();if(ctx&&synth)drv=root.RabMiles.Driver(synth,bank);},
    // play a song (by name, so asking again for the one already playing carries on)
    music(name,bytes,force,once){if(!bytes){return;}if(name===current&&!force)return;current=name;
      if(!ctx||!drv){pending={name,bytes,once};return;}
      let song;if(bytes.events)song=bytes;else try{song=root.RabMiles.readXmi(bytes);}catch(e){return;}if(musicOn)drv.play(song,!once);else pending={name,bytes,once};},
    stopMusic(){current=null;pending=null;if(drv)drv.stop();},
    // one sound: kind 'speech' stops the speech before it; returns a promise that settles when it ends
    sound(samples,rate,kind){if(!soundOn||!samples||!samples.length)return Promise.resolve();if(!ctx){api.unlock();if(!ctx)return Promise.resolve();}
      const buf=ctx.createBuffer(1,samples.length,rate);buf.getChannelData(0).set(samples);
      const src=ctx.createBufferSource();src.buffer=buf;src.connect(master);
      if(kind==='speech'){if(speech)try{speech.stop();}catch(e){}speech=src;}
      return new Promise(done=>{src.onended=()=>{if(speech===src)speech=null;done();};src.start();});},
    stopSpeech(){if(speech)try{speech.stop();}catch(e){}speech=null;},
    set musicOn(v){musicOn=!!v;if(!musicOn){if(drv)drv.stop();api.stopCd();}else if(musicOn&&current&&pending){api.music(pending.name,pending.bytes,true);}},
    get musicOn(){return musicOn;},
    set soundOn(v){soundOn=!!v;if(!soundOn)api.stopSpeech();},get soundOn(){return soundOn;},
    setVolume(v){volume=Math.max(0,Math.min(1,v));if(master)master.gain.value=volume;},
    setMusicVolume(v){musicLevel=Math.max(0,Math.min(1,v));if(musicGain)musicGain.gain.value=tuneGain*musicLevel;},
    get current(){return current;},
    /* whether a sound asked for now would be heard: a page is silent until it is touched */
    get running(){return !!ctx&&ctx.state==='running';},
    add(name,samples,rate){if(!samples)return;if(ctx)named.set(name,buffer(samples,rate));else raw.set(name,{samples,rate});},
    has(name){return named.has(name)||raw.has(name);},
    /* a named sound as the browser keeps it, for audio/space.js; null until the page's sound has started */
    buffer(name){return named.get(name)||null;},
    play(name,o){o=o||{};if(!soundOn||!ctx||!named.has(name))return null;const s=ctx.createBufferSource();s.buffer=named.get(name);s.playbackRate.value=o.rate||1;s.loop=!!o.loop;
      const g=ctx.createGain();g.gain.value=o.vol==null?1:o.vol;s.connect(g);
      /* to one side: only for a sound that asks, so the others stay as they were; in the middle it is as loud as one without */
      let side=null;if(o.pan!=null&&ctx.createStereoPanner){side=ctx.createStereoPanner();side.pan.value=Math.max(-1,Math.min(1,o.pan));const up=ctx.createGain();up.gain.value=Math.SQRT2;g.connect(side);side.connect(up);up.connect(master);}else g.connect(master);
      s.start();
      return {stop(){try{s.stop();}catch(e){}},set rate(r){s.playbackRate.value=r;},set vol(v){g.gain.value=v;},set pan(v){if(side)side.pan.value=Math.max(-1,Math.min(1,v));}};},
    cd(pcm,o){o=o||{};api.stopCd();if(!pcm||!ctx||!musicOn)return;const d=pcm instanceof Int16Array?pcm:new Int16Array(pcm.buffer||pcm,pcm.byteOffset||0,(pcm.byteLength||pcm.length)>>1);
      const n=d.length>>1,b=ctx.createBuffer(2,Math.max(1,n),44100),L=b.getChannelData(0),R=b.getChannelData(1);for(let i=0;i<n;i++){L[i]=d[2*i]/32768;R[i]=d[2*i+1]/32768;}
      cdSrc=ctx.createBufferSource();cdSrc.buffer=b;cdSrc.loop=o.loop!==false;cdGain=ctx.createGain();cdGain.gain.value=o.vol==null?0.6:o.vol;cdSrc.connect(cdGain);cdGain.connect(master);cdSrc.start();},
    stopCd(){if(cdSrc)try{cdSrc.stop();}catch(e){}cdSrc=null;},
    remove(name){named.delete(name);raw.delete(name);},
    /* a music file the browser can decode (.ogg, .mp3, .wav): plays once (or looped) and calls onend when it finishes.
       Returns at once a handle {stop(), paused, volume}; the sound starts as soon as it is decoded. */
    file(blob,o){o=o||{};const h={paused:false,src:null,gain:null,up:1,stop(s){h.paused=true;if(!h.src)return;try{if(s>0){const t=ctx.currentTime,g=h.gain.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+s);h.src.stop(t+s+.05);}else h.src.stop();}catch(e){}},set volume(v){h.v=v;if(h.gain&&!h.paused){h.gain.gain.cancelScheduledValues(0);h.gain.gain.value=v*h.up;}},v:o.vol==null?.6:o.vol};
      if(!blob||!start()){h.paused=true;return h;}
      blob.arrayBuffer().then(b=>ctx.decodeAudioData(b)).then(buf=>{if(h.paused)return;const s=ctx.createBufferSource();s.buffer=buf;s.loop=!!o.loop;const g=ctx.createGain(),e=o.even?even(buf):{from:0,to:buf.duration,up:1};h.up=e.up;g.gain.value=h.v*h.up;
        if(o.fade>0){const t=ctx.currentTime;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(h.v*h.up,t+o.fade);}
        s.connect(g);g.connect(master);h.src=s;h.gain=g;s.onended=()=>{if(h.paused)return;h.paused=true;if(o.onend)o.onend();};if(o.even){s.loopStart=e.from;s.loopEnd=e.to;s.start(0,e.from,...(o.loop?[]:[e.to-e.from]));}else s.start();}).catch(()=>{h.paused=true;});
      return h;},
    /* for a game's own sound node (an AudioWorklet): the one AudioContext of the page, and the volume it should join */
    context(){start();return ctx;},output(){start();return master;}};
  return api;}
/* where a tune can really be heard (from, to, in seconds), and how much louder a quiet one may be made: by its level half a second at a time */
function level(d,rate){const n=Math.max(1,Math.floor(rate/2)),L=[];for(let i=0;i<d.length;i+=n){let s=0,c=0;const end=Math.min(d.length,i+n);for(let k=i;k<end;k+=8){s+=d[k]*d[k];c++;}L.push(Math.sqrt(s/Math.max(1,c)));}
  const top=[...L].sort((a,b)=>b-a)[Math.floor(L.length*.15)]||0;let peak=0;for(let i=0;i<d.length;i++){const v=d[i]<0?-d[i]:d[i];if(v>peak)peak=v;}if(top<.002)return {from:0,to:d.length/rate,up:1};let a=0,b=L.length-1;while(a<b&&L[a]<top*.28)a++;while(b>a&&L[b]<top*.1)b--;return {from:a*.5,to:Math.min(d.length/rate,(b+1)*.5),up:Math.max(1,Math.min(3.2,.13/top,1.2/peak))};}
const even=buf=>level(buf.getChannelData(0),buf.sampleRate);
root.RabMixer={create,level};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RabMixer;
})(typeof window!=='undefined'?window:globalThis);
