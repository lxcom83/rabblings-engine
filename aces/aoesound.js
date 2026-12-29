/* Rabblings Engine: Aces Over Europe's own sound and music on the page. Our own code.
   The game's sounds are Sierra SCI1 sound resources played on an AdLib chip of our own (audio/sci.js on audio/adlib.js),
   with the game's own AdLib instruments; every byte comes from the player's files (RabAces.sounds). Nothing is heard
   before the player has clicked or tapped (the browser's rule).
     const S = RabAcesSound.create(files)
     S.unlock()                         on a click or tap: starts the sound
     S.music(name) / S.music(null)      AOEMENUS, MEDALS, SIMKILL, SIMCRSH, ... (looping where the song has a loop point)
     S.engine(aircraft, {throttle, speed (0..1 of top), inside}) / S.engine(null)   the engine, its revs following the throttle
     S.effect(name, vol)                MACHGUN, ENEMY GUN, RICOCHET1, RICOCH3-CS, BIGEXP-CS, ENEMEXP-CS, BOMBREL2, SELECT/TAB ...
     S.on, S.musicOn, S.volume          on/off for all, on/off for the music, 0..1
     S.has(name)                        the files hold that sound */
(function(root){
'use strict';
function create(files){
  const D=RabAces.sounds(files,RabSci),ok=!!(D.patch&&D.patch.ins.length);
  const byName=new Map();for(const s of D.sim)if(s.sound&&s.name&&!byName.has(s.name))byName.set(s.name,s);
  /* the engines, outside and from the seat, by the kind of engine the game's own aircraft table names */
  const ENG={radial:['*radialext','*radialint'],liquid:['*lcoolext','*lcoolint'],multi:['*multext','*multint'],bomber:['*bomber','*bomber'],jet:['BURNER','BURNER']};
  const kindOf=a=>{const e=(a&&a.engine)||'',r=(a&&a.role)||'';if(/jet/i.test(e))return 'jet';if(/BOMBER/.test(r)&&a.crew>=3)return 'bomber';if(/^(Two|Four)/i.test(e))return 'multi';if(/radial/i.test(e))return 'radial';return 'liquid';};
  let ctx=null,node=null,gain=null,player=null,on=true,musicOn=true,volume=.6,held=false,song=null,eng=null,sent=new Set(),started=false;
  const post=m=>{if(node&&node.port)node.port.postMessage(m);else if(player)local(m);};
  function local(m){/* no AudioWorklet: the same player on the page */if(m.play){const s=lookup(m.play.sound);if(s)player.play(m.play.slot,s,m.play);}if(m.stop)player.stop(m.stop);if(m.bend)player.bend(m.bend.slot,m.bend.semi);if(m.volume)player.volume(m.volume.slot,m.volume.v);}
  const lookup=name=>{const n=D.named.get(name);if(n)return n.sound;const s=byName.get(name);return s?s.sound:null;};
  const has=name=>!!lookup(name);
  function send(name){if(sent.has(name)||!node)return;const s=lookup(name);if(!s)return;node.port.postMessage({sound:{name,data:s}});sent.add(name);}
  function play(slot,name,o){if(!started||!on)return;const s=lookup(name);if(!s)return;send(name);post({play:Object.assign({slot,sound:name},o||{})});}
  async function unlock(){if(started||!ok)return;started=true;
    try{ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();gain.gain.value=on?volume:0;gain.connect(ctx.destination);
      if(ctx.audioWorklet&&window.Blob){const url=URL.createObjectURL(new Blob([RabSci.workletSource()],{type:'text/javascript'}));await ctx.audioWorklet.addModule(url);
        node=new AudioWorkletNode(ctx,'rab-sci',{numberOfInputs:0,outputChannelCount:[1]});node.port.postMessage({patch:D.patch});}
      else{player=new RabSci.Player(D.patch,ctx.sampleRate);node=ctx.createScriptProcessor(2048,0,1);node.onaudioprocess=e=>player.render(e.outputBuffer.getChannelData(0),e.outputBuffer.length);node.port=null;}
      node.connect(gain);if(held)await ctx.suspend();else if(ctx.state==='suspended')await ctx.resume();
      const want=song;song=null;if(want)music(want);}
    catch(e){console.warn('Aces sound unavailable',e);started=false;node=null;}}
  /* music: one song at a time; the songs with a loop point (the menus' and the theme) go round again */
  function music(name){if(name===song)return;song=name;if(!started)return;post({stop:'music'});if(!name||!musicOn)return;
    const n=D.named.get(name);if(!n)return;play('music',name,{loop:n.sound.loop!=null,vol:.9});}
  function engine(a,o){if(!started)return;if(!a||!on){if(eng){post({stop:'engine'});eng=null;}return;}
    const k=ENG[kindOf(a)],name=k[o.inside?1:0];if(!eng||eng.name!==name){eng={name,semi:null,vol:null};play('engine',name,{loop:true,vol:0});}
    /* revs: about five semitones below the game's note at idle, four above at full throttle and speed */
    const thr=Math.max(0,Math.min(1,o.throttle)),sp=Math.max(0,Math.min(1.2,o.speed||0)),semi=Math.round((-5+7*thr+2*sp)*4)/4,vol=Math.round((.35+.5*thr)*(o.inside?1:.8)*50)/50;
    if(semi!==eng.semi){post({bend:{slot:'engine',semi}});eng.semi=semi;}if(vol!==eng.vol){post({volume:{slot:'engine',v:vol}});eng.vol=vol;}}
  /* effects: each name keeps its own slot, so a gun and a blast sound together; the same name again starts it afresh */
  function effect(name,vol){if(!has(name))return;play('fx:'+name,name,{vol:vol==null?1:vol});}
  function setOn(v){on=!!v;if(gain)gain.gain.value=on?volume:0;if(!on){if(eng){post({stop:'engine'});eng=null;}}}
  function setMusic(v){musicOn=!!v;const s=song;song=null;if(musicOn)music(s);else{song=s;post({stop:'music'});}}
  /* the Rabblings menu holds every sound where it is */
  function hold(v){held=!!v;if(ctx){const p=held?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{});}}
  return {unlock,hold,music,engine,effect,has,kindOf,ok,data:D,
    get on(){return on;},set on(v){setOn(v);},get musicOn(){return musicOn;},set musicOn(v){setMusic(v);},
    get volume(){return volume;},set volume(v){volume=Math.max(0,Math.min(1,+v||0));if(gain)gain.gain.value=on?volume:0;},
    get started(){return started;},get context(){return ctx;},get node(){return node;}};}
root.RabAcesSound={create};
})(typeof window!=='undefined'?window:globalThis);
