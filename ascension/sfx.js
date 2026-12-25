/* Sounds for Rabblings Ascension, made in the page from plain tones and hiss: nothing recorded, nothing borrowed.
   They are stand-ins with the right weight and timing, to be replaced by proper sounds when those are made.
     const S=RabAscSfx.create();  S.start()   on the first click, as browsers require
     S.play('shards')                         a sound at the listener
     S.play('wake',{x,y,voice:.5})            a sound out in the world: quieter with distance, off to one side
     S.ear(x,y,yaw)                           where the listener is, each frame
     S.volume(0..1)   S.hold(true|false): everything stops where it is, and goes on   S.names                 */
(function(root){
'use strict';
function create(){let ctx=null,out=null,hiss=null,E={x:0,y:0,yaw:0},level=.6;const last={};
  function start(){if(ctx){if(ctx.state==='suspended')ctx.resume();return true;}const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
    ctx=new AC();const squash=ctx.createDynamicsCompressor();out=ctx.createGain();out.gain.value=level;out.connect(squash);squash.connect(ctx.destination);
    const n=ctx.sampleRate,b=ctx.createBuffer(1,n,n),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;hiss=b;return true;}
  // a tone sliding from f0 to f1 over dur seconds
  function tone(to,t,f0,f1,dur,type,gain,attack=.005){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type||'sine';o.frequency.setValueAtTime(Math.max(20,f0),t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(to);o.start(t);o.stop(t+dur+.02);}
  // hiss through a filter that slides from f0 to f1
  function rush(to,t,f0,f1,dur,gain,kind='lowpass',q=.8,attack=.004){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=hiss;s.loop=true;f.type=kind;f.Q.value=q;f.frequency.setValueAtTime(Math.max(30,f0),t);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(to);s.start(t,Math.random()*.5);s.stop(t+dur+.02);}
  const notes=(to,t,list,step,dur,type,gain)=>list.forEach((f,i)=>tone(to,t+i*step,f,f,dur,type,gain));
  // v is the voice: under 1 is a big deep creature, over 1 a small shrill one
  const SOUNDS={
    ember:(d,t)=>{tone(d,t,920,260,.09,'square',.16);rush(d,t,5000,1200,.07,.18,'highpass');},
    shards:(d,t)=>{rush(d,t,3800,260,.26,.9);tone(d,t,130,46,.2,'sine',.8);tone(d,t,3200,1700,.07,'triangle',.14);rush(d,t+.02,7000,3000,.1,.2,'highpass');},
    rift:(d,t)=>{tone(d,t,70,240,.32,'sawtooth',.3,.05);rush(d,t,300,2400,.3,.3,'bandpass',2,.05);},
    riftboom:(d,t)=>{rush(d,t,1400,70,.8,1);tone(d,t,90,28,.7,'sine',.9);rush(d,t,5000,600,.18,.35,'highpass');},
    fist:(d,t)=>rush(d,t,500,1600,.09,.3,'bandpass',1.5,.02),
    thump:(d,t)=>{tone(d,t,170,60,.1,'sine',.7);rush(d,t,900,200,.07,.45);},
    hit:(d,t,v=1)=>{rush(d,t,1500*v,500*v,.07,.4,'bandpass',2);tone(d,t,260*v,150*v,.06,'square',.12);},
    wake:(d,t,v=1)=>{tone(d,t,170*v,110*v,.42,'sawtooth',.3,.04);tone(d,t,176*v,104*v,.42,'sawtooth',.22,.04);rush(d,t,700*v,300*v,.4,.14,'bandpass',3,.05);},
    die:(d,t,v=1)=>{tone(d,t,210*v,48*v,.5,'sawtooth',.3);rush(d,t+.05,2200,180,.55,.5);rush(d,t+.3,900,120,.3,.3);},
    roar:(d,t)=>{tone(d,t,62,40,1.1,'sawtooth',.5,.1);tone(d,t,66,37,1.1,'sawtooth',.4,.1);rush(d,t,500,150,1,.3,'bandpass',2,.1);},
    bolt:(d,t,v=1)=>{tone(d,t,500*v,260*v,.16,'triangle',.25);rush(d,t,2500,700,.14,.2,'bandpass',2);},
    burn:(d,t)=>rush(d,t,2600,500,.12,.35,'bandpass',1.5),
    hurt:(d,t)=>{tone(d,t,240,130,.2,'sawtooth',.4);rush(d,t,1200,300,.12,.4);},
    pickup:(d,t)=>notes(d,t,[660,990],.06,.1,'sine',.3),
    mana:(d,t)=>notes(d,t,[520,780,1040],.045,.12,'triangle',.26),
    heal:(d,t)=>notes(d,t,[440,554,660],.06,.16,'sine',.3),
    key:(d,t)=>notes(d,t,[523,659,784,1047],.07,.2,'triangle',.3),
    secret:(d,t)=>notes(d,t,[784,988,1175,1568],.09,.3,'sine',.3),
    door:(d,t)=>{rush(d,t,260,120,.9,.6,'lowpass',1,.08);tone(d,t,58,74,.9,'sawtooth',.2,.1);},
    shut:(d,t)=>{tone(d,t,120,40,.18,'sine',.8);rush(d,t,600,120,.14,.5);},
    lift:(d,t)=>{tone(d,t,84,96,.7,'sawtooth',.22,.1);rush(d,t,300,200,.7,.3,'lowpass',1,.1);},
    click:(d,t)=>{tone(d,t,1300,1300,.03,'square',.2);tone(d,t+.05,650,650,.04,'square',.2);},
    dry:(d,t)=>tone(d,t,190,150,.06,'square',.14),
    surge:(d,t)=>{tone(d,t,90,1300,1,'sine',.3,.3);rush(d,t,200,6000,1,.3,'bandpass',4,.3);},
    step:(d,t)=>rush(d,t,340,160,.06,.16),
    land:(d,t)=>{tone(d,t,110,50,.12,'sine',.5);rush(d,t,500,150,.1,.3);},
    way:(d,t)=>{tone(d,t,300,1500,.3,'sine',.3);rush(d,t,3000,800,.3,.2,'bandpass',3);},
    thunder:(d,t)=>{rush(d,t,2400,90,.25,.7);rush(d,t+.12,400,40,2.2,.9,'lowpass',.7,.05);tone(d,t+.1,60,24,1.8,'sine',.5,.08);},
    burst:(d,t)=>{rush(d,t,2600,90,.55,1);tone(d,t,140,34,.45,'sine',.8);rush(d,t+.04,900,300,.3,.4,'bandpass',2);},
    crush:(d,t)=>{tone(d,t,90,30,.3,'sine',.9);rush(d,t,1800,100,.3,.7);tone(d,t,620,410,.08,'square',.12);},
    lever:(d,t)=>{tone(d,t,240,120,.12,'square',.25);rush(d,t+.08,1500,300,.12,.3);tone(d,t+.16,90,70,.2,'sine',.5);},
    quake:(d,t)=>{rush(d,t,160,40,2.4,1,'lowpass',.7,.3);tone(d,t,44,30,2.2,'sine',.6,.3);},
    win:(d,t)=>notes(d,t,[523,659,784,1047,1319],.12,.5,'triangle',.3),
    fall:(d,t)=>notes(d,t,[330,262,208,165,110],.16,.6,'sawtooth',.22)};
  /* play(name, {x,y, voice, vol, gap}): gap (seconds) stops the same sound piling up on itself */
  function play(name,o={}){if(!ctx||!SOUNDS[name])return false;const t=ctx.currentTime;if(o.gap&&last[name]!==undefined&&t-last[name]<o.gap)return false;last[name]=t;
    let vol=o.vol==null?1:o.vol,pan=0;if(o.x!=null){const dx=o.x-E.x,dy=o.y-E.y,d=Math.hypot(dx,dy),k=Math.max(0,1-d/(o.far||1800));vol*=k*k;if(vol<.004)return false;if(d>8)pan=-Math.sin(Math.atan2(dy,dx)-E.yaw)*.7;}
    const g=ctx.createGain();g.gain.value=vol;let to=g;if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(out);}else g.connect(out);
    SOUNDS[name](to,t+.001,o.voice);return true;}
  return {start,play,ear(x,y,yaw){E={x,y,yaw};},volume(v){level=Math.max(0,Math.min(1,v));if(out)out.gain.value=level;},hold(v){if(ctx)v?ctx.suspend():ctx.resume();},get on(){return !!ctx;},names:Object.keys(SOUNDS)};}
root.RabAscSfx={create};
})(typeof window!=='undefined'?window:globalThis);
