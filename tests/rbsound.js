/* Red Baron 3D: the game's own sounds (redbaron/rbsound.js) and their table (rulesets/redbaron/sounds.yaml).
     node tests/rbsound.js                         hand-made sounds and a stand-in table with made-up figures: the .wav
                                                   reader, the table's checks, the hearing rules, the voices, a flight
     node tests/rbsound.js <the game's Data folder>   (or RB3D_DATA=<folder>) the same, then the player's own game: every
                                                   file the table names is in the archives and reads, and every sound
                                                   file in them is accounted for
   Nothing of the game is kept in the repository. No sound is heard here: what is checked is which sounds are asked for,
   when, how loud in each ear and at what rate. */
const fs=require('fs'),path=require('path'),S=require('../redbaron/rbsound.js'),Y=require('../mod/yaml.js'),root=path.join(__dirname,'..');
let n=0,bad=0;const loudly=process.argv.includes('-v'),check=(ok,what)=>{n++;if(!ok){bad++;console.log('FAIL  '+what);}else if(loudly)console.log('ok    '+what);};
const near=(a,b,e)=>Math.abs(a-b)<=(e||1e-6);

/* ---------- a .wav of our own making ---------- */
function makeWav(o){const {rate=8000,bits=8,channels=1,samples=[0,.5,-.5,1],form=1,before=null,after=null}=o||{},step=bits/8*channels,data=new Uint8Array(samples.length*step),dd=new DataView(data.buffer);
  samples.forEach((v,i)=>{for(let c=0;c<channels;c++){const x=Array.isArray(v)?v[c]:v;if(bits===8)data[i*step+c]=Math.round(x*127)+128;else dd.setInt16(i*step+c*2,Math.round(x*32767),true);}});
  const chunk=(t,b)=>{const out=new Uint8Array(8+b.length+(b.length&1));for(let i=0;i<4;i++)out[i]=t.charCodeAt(i);new DataView(out.buffer).setUint32(4,b.length,true);out.set(b,8);return out;};
  const fmt=new Uint8Array(16),fv=new DataView(fmt.buffer);fv.setUint16(0,form,true);fv.setUint16(2,channels,true);fv.setUint32(4,rate,true);fv.setUint32(8,rate*step,true);fv.setUint16(12,step,true);fv.setUint16(14,bits,true);
  const parts=[chunk('fmt ',fmt)];if(before)parts.push(chunk('LIST',before));parts.push(chunk('data',data));if(after)parts.push(chunk('smpl',after));
  const len=parts.reduce((a,p)=>a+p.length,0),b=new Uint8Array(12+len);'RIFF'.split('').forEach((c,i)=>b[i]=c.charCodeAt(0));new DataView(b.buffer).setUint32(4,4+len,true);'WAVE'.split('').forEach((c,i)=>b[8+i]=c.charCodeAt(0));
  let p=12;for(const q of parts){b.set(q,p);p+=q.length;}return b;}
{const w=S.wav(makeWav({rate:8000,samples:[0,.5,-.5,1]}));
  check(w.rate===8000&&w.bits===8&&w.channels===1&&w.samples.length===4&&near(w.samples[1],.5,.01)&&near(w.samples[2],-.5,.01)&&near(w.seconds,4/8000),'an 8-bit .wav of one channel is read (its rate, its length, its samples about nothing)');
  const s=S.wav(makeWav({rate:22050,bits:16,channels:2,samples:[[.5,-.5],[1,0],[-1,-1]]}));
  check(s.bits===16&&s.channels===2&&s.samples.length===3&&near(s.samples[0],0,1e-3)&&near(s.samples[1],.5,1e-3)&&near(s.samples[2],-1,1e-3),'a 16-bit .wav of two channels is read and mixed to one');
  const l=S.wav(makeWav({samples:[.25,.25,.25],before:new Uint8Array([1,2,3]),after:new Uint8Array(8)}));
  check(l.samples.length===3&&near(l.samples[0],.25,.01),'other blocks before and after the sound (a note of who made it, loop points) are stepped over, odd lengths and all');
  let m='';try{S.wav(makeWav({form:2}));}catch(e){m=e.message;}check(/packed in a way/.test(m),'a packed .wav is refused in words, not played as noise');
  m='';try{S.wav(new Uint8Array(40));}catch(e){m=e.message;}check(/not a \.wav/.test(m),'a file that is not a .wav is refused');
  m='';try{S.wav(makeWav({}).subarray(0,36));}catch(e){m=e.message;}check(/no sound/.test(m),'a .wav cut off before its sound is refused');}

/* ---------- a stand-in table: the layout of rulesets/redbaron/sounds.yaml, every figure made up for the test ---------- */
const TABLE=`format: "rabblings-ruleset"
version: 7
game: "redbaron3d"
hearing: {silent_under: 0.02, pan_width: 2, doppler_share: 0.25, units_per_foot: 3, rate_one: 100, rate_hz: 50}
groups:
  - {id: "motor", voices: 2}
  - {id: "gun", voices: 2}
  - {id: "bang", voices: 1}
sounds:
  - {id: "hum", file: "hum.wav", range: 1000, group: "motor", loop: true, sure: "certain", ours: "drone"}
  - {id: "hum_b", file: "humb.wav", range: 1000, group: "motor", loop: true, sure: "certain"}
  - {id: "buzz", file: "buzz.wav", range: 400, group: "motor", loop: true, sure: "certain"}
  - {id: "whirr", file: "whirr.wav", range: 400, group: "motor", loop: true, sure: "certain"}
  - {id: "cough", file: "cough.wav", range: 1000, group: "", sure: "certain"}
  - {id: "sigh", file: "sigh.wav", range: 1000, group: "", sure: "certain"}
  - {id: "crank", file: "crank.wav", range: 1000, group: "", sure: "certain"}
  - {id: "pop", file: "pop.wav", range: 400, group: "gun", loop: true, sure: "certain"}
  - {id: "click", file: "click.wav", range: 400, group: "gun", loop: true, sure: "certain"}
  - {id: "thud", file: "thud.wav", range: 2000, group: "", sure: "certain"}
  - {id: "boom_a", file: "booma.wav", range: 5000, group: "", sure: "certain"}
  - {id: "boom_b", file: "boomb.wav", range: 5000, group: "", sure: "certain"}
  - {id: "bang_a", file: "banga.wav", range: 5000, group: "bang", sure: "certain"}
  - {id: "bang_b", file: "bangb.wav", range: 2000, group: "bang", sure: "certain"}
  - {id: "blaze", file: "blaze.wav", range: 800, group: "", loop: true, sure: "certain"}
  - {id: "rush", file: "rush.wav", range: 500, group: "", loop: true, sure: "certain"}
  - {id: "bump", file: "bump.wav", range: 500, group: "", sure: "certain"}
  - {id: "rumble", file: "rumble.wav", range: 500, group: "", loop: true, sure: "certain"}
  - {id: "creak", file: "creak.wav", range: 500, group: "", sure: "reading"}
  - {id: "creak_b", file: "creakb.wav", range: 500, group: "", sure: "reading"}
  - {id: "gasp", file: "gasp.wav", range: 500, group: "", sure: "reading"}
  - {id: "whistle", file: "whistle.wav", range: 3000, group: "", loop: true, sure: "certain"}
  - {id: "spare", file: "spare.wav", range: 10, group: "bang", sure: "unknown"}
  - {id: "gone", file: "gone.wav", range: 10, group: "bang", sure: "unknown", missing: true}
engines:
  - {id: "small", kind: 1, planes: [3, 5], run: "hum", cut: "cough", stop: "sigh", start: "crank", volume: 0.5, rate_at_rest: 100, rate_per_step: 2}
  - {id: "big", kind: 2, planes: [], run: "hum_b", cut: "cough", stop: "sigh", start: "crank", volume: 1, rate_at_rest: 200, rate_per_step: 4}
engine: {default: "big", speed_step: 10, most: 120, none_under: 3, runs_over: 12, stop_under: 20, dead_at: 90, cut_volume: 0.25, misfire_chance: 0.001, cut_at: [0, -1], silent_at: [-1, -2]}
wind: {sound: "rush", over_mph: 30, rate_at_rest: 100, rate_per_mph: 2, full_at_mph: 100}
ground: {touchdown: "bump", roll: "rumble", roll_from_mph: 20, roll_to_mph: 10}
airframe:
  sound: "creak"
  rare: "creak_b"
  rare_chance: 0.1
  marks:
    - {share: 0.5, volume: 0.4}
    - {share: 0.75, volume: 0.9}
  floor_up: 2
  floor_down: -1
pilot: {sound: "gasp", share: 0.5, down_share: 0.5, floor_up: 2, floor_down: -1, limit: 8}
fire: {sound: "blaze", volume: 0.3}
guns:
  - {id: "a", kind: 0, fire: "pop", jam: "click", empty: "click"}
  - {id: "b", kind: 1, fire: "click", jam: "click", empty: "click"}
  - {id: "none", kind: 4, fire: "pop"}
gun: {default: "a", hold: 0.2}
events:
  - {id: "explosion", any: ["boom_a", "boom_b"], on: "place"}
  - {id: "bullet_strike", sound: "thud", on: "place"}
  - {id: "plane_burning", sound: "blaze", on: "plane", loop: true, volume: 0.3}
  - {id: "ground_burning", sound: "blaze", on: "place", loop: true}
  - {id: "bomb_falling", sound: "whistle", on: "plane", loop: true}
  - {id: "wing_damaged", sound: "creak", on: "plane"}
shell:
  - {id: "click", file: "click.wav", from: "rbshell.vol"}
ours: {engine_idle: 0.25, engine_air: 0.5, engine_over: 1.2, engine_top: 1000, engine_lag: 0.05, damage_as_engine: 1, negative_cut: false, hit_gap: 0.1, volume: 0.7}
`;
const R=S.rules(Y.parse(TABLE));
check(R.problems.length===0&&R.sounds.size===24&&R.events.size===6&&R.engines.size===2&&R.guns.size===3&&R.groups.get('motor').voices===2,'the stand-in table is read whole, with nothing amiss ('+R.sounds.size+' sounds, '+R.events.size+' events)');
check(R.sounds.get('hum').loop&&R.sounds.get('hum').range===1000&&R.byFile.get('hum.wav').id==='hum'&&R.events.get('explosion').sounds.join()==='boom_a,boom_b'&&R.events.get('plane_burning').on==='plane','sounds are found by id and by file; an event keeps its sounds and where it is heard');
{const d=Y.parse(TABLE);d.events.push({id:'odd',sound:'nothing_here'});d.sounds.push({id:'hum',file:'again.wav'});d.sounds.push({id:'stray',file:'stray.wav',group:'no_such'});d.engines[0].cut='nope';const B=S.rules(d);
  check(B.problems.some(p=>/odd.*nothing_here/.test(p))&&B.events.get('odd').sounds.length===0,'an event that asks for a sound not in the table is said in words, and is silent');
  check(B.problems.some(p=>/Two sounds are called "hum"/.test(p))&&B.sounds.get('hum').file==='hum.wav','a second sound of the same id is left out, and said');
  check(B.problems.some(p=>/stray.*no_such/.test(p))&&B.sounds.get('stray').group==='','a sound that names a group not there plays without one, and it is said');
  check(B.problems.some(p=>/engine "small".*nope/.test(p))&&B.engines.get('small').cut==='','an engine that names a sound not there is said');
  check(S.rules({format:'rabblings-ruleset',game:'another'}).problems.length===1&&S.rules(null).sounds.size===0,'a file that is not this game\'s ruleset is refused in words');}
/* a mod lays its own sounds.yaml over the table by id (the shared loader's merge) */
{const M=S.rules(Y.parse(TABLE),Y.parse('sounds:\n  - {id: "pop", file: "mygun.wav"}\nevents:\n  - {id: "bullet_strike", sound: "bump"}\n  - {id: "explosion", delete: true}\nengine: {runs_over: 30}\n'));
  check(M.sounds.get('pop').file==='mygun.wav'&&M.sounds.get('pop').range===400&&M.sounds.get('pop').loop,'a mod points a sound at another file by its id; what it does not write is kept');
  check(M.events.get('bullet_strike').sounds[0]==='bump'&&!M.events.has('explosion')&&M.engine.runs_over===30&&M.engine.most===120&&M.sounds.size===24,'a mod points an event at another sound, takes one away, and changes one figure of a group');}
{const a=S.account(R,['HUM.WAV','spare.wav','new.wav','notes.txt','humb.wav','gone.wav']);
  check(a.named.join()==='hum.wav,humb.wav'&&a.unplaced.join()==='gone.wav,spare.wav'&&a.unlisted.join()==='new.wav','an archive\'s .wav names are sorted into placed, listed as not placed, and not in the table at all');
  check(a.absent.includes('cough.wav')&&!a.absent.includes('gone.wav')&&a.wrongly.join()==='gone.wav','what the table names and the archive lacks is listed; a file the table marks as missing but is there is told apart');}

/* ---------- the hearing rules (the stand-in table's made-up figures) ---------- */
check(near(S.loud(R,1,0,1000),1)&&near(S.loud(R,1,500,1000),.25)&&near(S.loud(R,1,1000,1000),0)&&S.loud(R,1,1001,1000)===0,'loudness: (its own loudness less the share of its range), squared; nothing past the range');
check(near(S.loud(R,.5,250,1000),.0625)&&near(S.loud(R,.5,500,1000),0)&&near(S.loud(R,.5,1000,1000),.25),'a sound quieter of its own reaches nothing early and rises again to the edge of its range, as the game\'s rule has it');
{const Q=S.rules(Object.assign(Y.parse(TABLE),{hearing:Object.assign(Y.parse(TABLE).hearing,{past_zero:'silent'})}));check(S.loud(Q,.5,1000,1000)===0&&near(S.loud(Q,.5,250,1000),.0625),'a ruleset may say past_zero: "silent" and it stays at nothing');}
check(S.loud(R,.7,123,0)===.7,'a sound with no range is heard as it is');
{const c=S.ears(R,0),r=S.ears(R,1),l=S.ears(R,-1),h=S.ears(R,.25);
  check(near(c[0],1)&&near(c[1],1),'ahead (or at the listener): both ears full');
  check(near(r[0],0)&&near(r[1],1)&&near(l[0],1)&&near(l[1],0),'hard right: the right ear full, the left nothing; and the other way');
  check(near(h[1],1)&&near(h[0],2*(1-Math.acos(-.5)/Math.PI))&&h[0]<1&&h[0]>0,'a little to the right, by the table\'s width: the near ear full, the far ear part way down ('+h[0].toFixed(3)+')');}
check(near(S.doppler(R,1000,0,0),1)&&near(S.doppler(R,1000,400,0),1.1)&&near(S.doppler(R,1000,0,400),1/1.1)&&near(S.doppler(R,1000,400,400),1),'the note rises as the listener closes, falls as the source leaves, and stays when both go together');
check(S.engineOf(R,3).id==='small'&&S.engineOf(R,5).id==='small'&&S.engineOf(R,4).id==='big'&&S.engineOf(R,-1).id==='big','an engine by the plane\'s number, and the default for every plane not listed');
check(near(S.figure(R,500),50)&&near(S.figure(R,5000),120)&&S.figure(R,20)===0,'the engine\'s figure: its turns over the step, never over the most, nothing under the least');
check(near(S.engineHz(R,R.engines.get('small'),500),(100+2*50)/100*50)&&near(S.engineHz(R,R.engines.get('big'),500),(200+4*50)/100*50),'the running note: the rate at rest and so much a step, in the table\'s own units of rate');
{const w=S.windOf(R,50),q=S.windOf(R,30),f=S.windOf(R,300);check(w.on&&near(w.hz,(100+2*50)/100*50)&&near(w.volume,.25)&&!q.on&&f.volume===1,'the wind: none at or under its speed, its note by the speed, as loud as the square of the speed\'s share and never over 1');}
check(near(S.turns(R,1000,{power:1,speed:50,vmax:50}),1000)&&near(S.turns(R,1000,{power:0,speed:0,vmax:50}),250)&&near(S.turns(R,1000,{power:0,speed:50,vmax:50}),750)&&near(S.turns(R,1000,{power:1,speed:100,vmax:50}),1200),'(ours) the engine\'s turns: idling, by its power, driven by the air in a dive, never over its limit');

/* ---------- the voices ---------- */
function fakeOut(rates){const list=[];return {list,rate:name=>rates[name]||rates['*']||0,start(name,o){const h={name,loop:o.loop,left:o.left,right:o.right,rate:o.rate,done:false,stopped:false,set(l,r,k){h.left=l;h.right=r;h.rate=k;},stop(){h.done=true;h.stopped=true;}};list.push(h);return h;},
  on(){return list.filter(h=>!h.done);},names(){return list.filter(h=>!h.done).map(h=>h.name).sort().join();}};}
const EAR={pos:{x:0,y:0,z:0},right:{x:1,y:0,z:0},vel:{x:0,y:0,z:0}},FT=.3048,at=(feetAhead,feetRight)=>({x:(feetRight||0)*FT,y:0,z:-feetAhead*FT});
{const out=fakeOut({'*':8000}),B=S.bank(R,out);B.update(EAR);
  const a=B.make('hum',{at:at(100)}),b=B.make('hum_b',{at:at(600)}),c=B.make('buzz',{at:at(40)});
  B.play(a);B.play(b);check(out.names()==='hum.wav,humb.wav'&&B.voices.motor===2&&near(out.on()[0].left,.81)&&near(out.on()[1].left,.16),'two sounds take the group\'s two voices, each as loud as its distance leaves it');
  B.play(c);check(out.names()==='buzz.wav,hum.wav'&&B.active(b)&&!B.playing(b),'a third, louder than the quietest, takes that one\'s voice; the looping loser waits');
  const d=B.make('whirr',{at:at(300)});B.play(d);check(out.names()==='buzz.wav,hum.wav'&&B.active(d)&&!B.playing(d),'a newcomer quieter than everything playing takes no voice, and waits if it loops');
  B.stop(c);B.update(EAR);check(out.names()==='hum.wav,humb.wav'&&B.playing(b),'when a voice comes free a waiting sound that can be heard takes it (the first to ask)');
  a.at=at(990);B.update(EAR);check(!B.playing(a)&&B.active(a)&&B.playing(d)&&out.names()==='humb.wav,whirr.wav','a playing sound that falls under the silent mark gives its voice up, and the next waiting takes it');
  a.at=at(10);B.update(EAR);check(B.playing(a)&&!B.playing(d),'and it comes back, louder now than the quietest playing');
  B.stopAll();check(out.on().length===0&&B.live===0&&B.voices.motor===0,'stopAll leaves nothing sounding and nothing waiting');
  /* single sounds */
  const x=B.shot('bang_a',{at:at(100)}),hx=out.on()[0];check(B.playing(x)&&!hx.loop,'a single sound is played once, not looped');
  const y=B.shot('bang_b',{at:at(1900)});check(!B.active(y)&&out.on().length===1,'a single sound that cannot win a voice is dropped, not kept waiting');
  const z=B.shot('bang_b',{at:at(1)});check(B.playing(z)&&!B.active(x)&&out.names()==='bangb.wav','a louder single sound takes the voice; the one it took it from is over');
  out.on()[0].done=true;B.update(EAR);check(!B.active(z)&&B.voices.bang===0,'when a single sound has played out its voice is free');
  check(B.make('no_such')===null&&B.shot('no_such')===null,'a sound not in the table is not made');}
{const out=fakeOut({'*':8000}),B=S.bank(R,out,{name:def=>def.id==='hum'?'':def.file});B.update(EAR);check(B.make('hum')===null&&B.make('hum_b')!==null,'a sound with nothing to play (no file and no stand-in) is not made');}
/* left and right, and the note's rise and fall, as a voice is heard */
{const out=fakeOut({'*':1000}),B=S.bank(R,out);B.update(EAR);const right=B.make('blaze',{at:at(0,80)}),ahead=B.make('blaze',{at:at(80)}),here=B.make('blaze',{at:at(0)}),free=B.make('rush',{volume:.6});
  B.play(right);B.play(ahead);B.play(here);B.play(free);const [h1,h2,h3,h4]=out.list;
  check(near(h1.left,0)&&near(h1.right,.81)&&near(h2.left,.81)&&near(h2.right,.81)&&near(h3.left,1)&&near(h3.right,1),'a sound to the right is in the right ear only; ahead, or where the listener is, in both');
  check(near(h4.left,.6)&&near(h4.right,.6)&&near(h4.rate,1),'a sound that is not placed is heard as it is, in both ears, at its own rate');
  free.hz=2000;B.update(EAR);check(near(h4.rate,2),'a sound\'s note may be set: twice the samples a second, twice the rate');
  /* the listener closing at 100 m/s on a still sound ahead: (c + share x speed in world units) / c */
  const U=3/FT;B.update({pos:EAR.pos,right:EAR.right,vel:{x:0,y:0,z:-100}});check(near(h2.rate,(1000+.25*100*U)/1000,1e-6)&&near(h1.rate,1),'the note rises for a listener closing on a sound ahead, and not for one abeam');
  const fly={pos:{x:0,y:0,z:-50},vel:{x:0,y:0,z:-100}},s=B.make('blaze',{follow:fly});B.update(EAR);B.play(s);B.update(EAR);const h5=out.list[4];
  check(near(h5.rate,1000/(1000+.25*100*U),1e-6),'and falls for a sound flying away');fly.pos.z=-200;B.update(EAR);check(near(h5.left,Math.pow(1-(200/FT)/800,2),1e-6),'a sound follows the thing that carries it');}

/* ---------- a flight: planes as the shared fight keeps them (flight/fight.js), flown by hand ---------- */
const V=(x,y,z)=>({x,y,z});
function plane(o){const p=Object.assign({pos:V(0,0,0),vel:V(0,0,-40),speed:40,vmax:50,power:.8,throttle:.8,g:1,onGround:false,crashed:false},o&&o.p);return Object.assign({hp:24,hp0:24,shots:0,dead:false,falling:false,name:''},o,{p});}
function game(o){const out=fakeOut({'*':10000}),seq=(o&&o.rnd)||[.5];let k=0;const G=S.create({rules:(o&&o.rules)||R,out,rnd:()=>seq[k++%seq.length],spec:(o&&o.spec)||(no=>({top:1000,guns:[no===3?1:0],g:[6,-3]})),name:o&&o.name});
  return {G,out,step(f,t,dt){for(let i=0;i<Math.round(t/(dt||.02));i++)G.frame(Object.assign({dt:dt||.02,listener:EAR,names:['zero','one','two','three','four','five']},f));}};}
{const me=plane(),foe=plane({name:'three',p:{pos:V(0,0,-300*FT)}}),fight={planes:[me,foe]},X=game(),f={fight,id:4};
  X.step(f,.2);let h=X.G.heard();
  check(X.out.names()==='hum.wav,humb.wav'&&h.engine.engine==='big'&&h.engine.running,'in the air each plane\'s engine runs: the player\'s by his plane\'s number (the default), the other\'s by its own');
  const mine=X.out.list.find(q=>q.name==='humb.wav'),his=X.out.list.find(q=>q.name==='hum.wav');
  check(near(mine.left,1)&&near(his.left,Math.pow(.5-300/1000,2),1e-6),'each engine is as loud as its kind says, less the distance');
  /* the note follows the engine: throttle back, then open */
  const turnsAt=pw=>1000*Math.min(1.2,.25+.75*pw+.5*Math.max(0,40/50-pw)),hzAt=pw=>(200+4*Math.min(120,turnsAt(pw)/10))/100*50;
  check(near(h.engine.hz,hzAt(.8),.5)&&near(mine.rate,hzAt(.8)/10000,1e-4),'the note is the table\'s line of the engine\'s turns ('+h.engine.turns+' a minute, '+h.engine.hz.toFixed(1)+' samples a second)');
  me.p.power=.1;X.step(f,.5);const low=X.G.heard().engine;me.p.power=1;X.step(f,.5);const high=X.G.heard().engine;
  check(near(low.hz,hzAt(.1),.5)&&near(high.hz,hzAt(1),.5)&&high.hz>low.hz&&near(mine.rate,high.hz/10000,1e-4),'throttled back the note falls, opened up it rises, and the voice is told ('+low.hz.toFixed(1)+' to '+high.hz.toFixed(1)+')');
  /* guns: the other plane's gun kind is its own; the loop lasts while rounds are counted */
  foe.shots+=2;X.step(f,.04);check(X.out.names()==='click.wav,hum.wav,humb.wav','a plane firing sounds its own kind of gun (kind 1 here), looping on the plane');
  X.step(f,.1);foe.shots+=1;X.step(f,.1);check(X.out.names().includes('click.wav'),'the gun goes on while rounds keep coming');
  X.step(f,.4);check(X.out.names()==='hum.wav,humb.wav','and stops a moment after the last');
  me.shots+=3;X.step(f,.04);check(X.out.names()==='hum.wav,humb.wav,pop.wav','the player\'s gun is his plane\'s kind');X.step(f,.4);
  /* a hit */
  const before=X.out.list.length;foe.hp-=3;X.step(f,.02);const th=X.out.list.slice(before).find(q=>q.name==='thud.wav');
  check(!!th&&!th.loop&&X.G.heard().counts.bullet_strike===1,'a plane losing strength is a round striking, heard once at the plane');
  foe.hp-=1;X.step(f,.02);check(X.G.heard().counts.bullet_strike===1,'two strikes closer together than the gap are heard as one');th.done=true;X.step(f,.2);
  /* shot down: the engine stops, it burns, it runs down, and where it meets the ground it blows up */
  foe.hp=0;foe.dead=true;foe.falling=true;X.step(f,.04);
  check(!X.out.names().includes('hum.wav')&&X.out.names().includes('blaze.wav'),'shot down: its engine\'s note stops at once and the fire is carried by the falling plane');
  const fire=X.out.on().find(q=>q.name==='blaze.wav');check(near(fire.left,Math.pow(.3-300/800,2),1e-6),'the fire is as loud as the table says');
  X.step(f,.6);check(X.G.heard().counts.engine_stop===1,'as its engine slows past the mark the run-down is heard, once');
  foe.falling=false;X.step(f,.04);h=X.G.heard();
  check(!X.out.names().includes('blaze.wav')&&h.counts.explosion===1&&/boom[ab]\.wav/.test(h.started[h.started.length-1].file),'where it meets the ground: the fire stops and one of the explosions is heard');
  X.step(f,1);check(X.G.heard().counts.explosion===1&&X.G.heard().counts.engine_stop===1,'and only once');
  /* the player's own end: into the ground */
  me.p.crashed=true;me.dead=true;X.step(f,.04);check(X.G.heard().counts.explosion===2&&!X.out.names().includes('humb.wav'),'the player flying into the ground: an explosion, and his engine silent');
  X.G.stopAll();check(X.out.on().length===0,'leaving the air stops everything');}
/* which explosion: by chance, among the event's sounds */
{const pick=r=>{const X=game({rnd:[r]});X.G.frame({dt:.02,listener:EAR,fight:{planes:[plane()]},id:4});X.G.event('explosion',{at:V(0,0,-5)});const s=X.G.heard().started;return s[s.length-1].file;};
  check(pick(.1)==='booma.wav'&&pick(.9)==='boomb.wav','an event with several sounds picks one by chance');}
/* a damaged engine misses now and then: the chance by the square of the damage */
{const me=plane({hp:12}),X=game({rnd:[.99,.99,.0001]});X.step({fight:{planes:[me]},id:4},.2);
  check(X.G.heard().counts.engine_cut>=1&&X.out.list.some(q=>q.name==='cough.wav'&&near(q.left,.25*.25,1e-6)),'a damaged engine misses: the cut-out sound, at the table\'s loudness, when the throw comes up');
  const ok=plane(),Z=game({rnd:[0]});Z.step({fight:{planes:[ok]},id:4},.5);check(!Z.G.heard().counts.engine_cut,'an undamaged engine never misses');
  const gone=plane({hp:1}),W=game({rnd:[.99]});W.step({fight:{planes:[gone]},id:4},.3);check(!W.G.heard().engine.running&&!W.out.names().includes('humb.wav'),'damaged past the mark the engine\'s note stops for good');}
/* the wind: only when the player's engine is silent */
{const me=plane({p:{speed:40}}),X=game(),f={fight:{planes:[me]},id:4};X.step(f,.2);check(!X.G.heard().wind,'no wind is heard while the engine runs');
  me.dead=true;me.falling=true;X.step(f,.1);const w=X.G.heard().wind,mph=40/.44704;
  check(!!w&&near(w.hz,(100+2*mph)/100*50,.01)&&near(w.volume,Math.min(1,Math.pow(mph/100,2)),1e-6)&&X.out.names().includes('rush.wav'),'engine silent and fast enough: the wind, its note and loudness by the speed');
  me.p.speed=5;X.step(f,.1);check(!X.G.heard().wind&&!X.out.names().includes('rush.wav'),'too slow, and it stops');}
/* the ground */
{const me=plane({p:{speed:30*.44704}}),X=game(),f={fight:{planes:[me]},id:4};X.step(f,.1);me.p.onGround=true;X.step(f,.04);
  check(X.G.heard().counts.touchdown===1&&X.out.names().includes('rumble.wav'),'touching down: the bump once, and the roll while fast enough');
  X.step(f,.5);check(X.G.heard().counts.touchdown===1,'the bump is not heard again while it stays down');
  me.p.speed=15*.44704;X.step(f,.04);check(X.out.names().includes('rumble.wav'),'the roll lasts between its two speeds');
  me.p.speed=9*.44704;X.step(f,.04);check(!X.out.names().includes('rumble.wav'),'and stops under the lower');
  me.p.speed=15*.44704;X.step(f,.04);check(!X.out.names().includes('rumble.wav'),'it does not start again until the upper');
  me.p.speed=25*.44704;X.step(f,.04);me.p.onGround=false;X.step(f,.04);check(!X.out.names().includes('rumble.wav'),'in the air there is no roll');}
/* the airframe and the pilot under load */
{const me=plane(),X=game({rnd:[.5]}),f={fight:{planes:[me]},id:4};X.step(f,.1);me.p.g=3.2;X.step(f,.04);let c=X.out.list.filter(q=>/creak/.test(q.name));
  check(c.length===1&&c[0].name==='creak.wav'&&near(c[0].left,.4*.4),'the load passing the first mark of the wing\'s limit: the creak, at that mark\'s loudness (squared, as every loudness is)');
  me.p.g=5;X.step(f,.1);check(X.out.list.filter(q=>/creak/.test(q.name)).length===1,'held or pulled harder, it is not heard again');
  check(X.G.heard().counts.pilot_strain===1,'the player past his own share of what a pilot stands: his own sound, once while it lasts');
  me.p.g=1;X.step(f,.04);me.p.g=5;X.step(f,.04);c=X.out.list.filter(q=>/creak/.test(q.name));check(c.length===2&&near(c[1].left,.9*.9),'eased and pulled again past the second mark: heard again, louder');
  me.p.g=1;X.step(f,.04);me.p.g=-2;X.step(f,.04);check(X.out.list.filter(q=>/creak/.test(q.name)).length===3&&X.G.heard().counts.pilot_strain===3,'downward too, against the downward limits');
  const Y2=game({rnd:[.05]});const m2=plane();Y2.step({fight:{planes:[m2]},id:4},.1);m2.p.g=4;Y2.step({fight:{planes:[m2]},id:4},.04);check(Y2.out.list.some(q=>q.name==='creakb.wav'),'now and then the other of the two creaks is the one heard');
  const Z=game({spec:()=>({top:1000,guns:[0]})});const m3=plane();Z.step({fight:{planes:[m3]},id:4},.1);m3.p.g=5;Z.step({fight:{planes:[m3]},id:4},.04);check(!Z.out.list.some(q=>/creak/.test(q.name)),'with no limit read from the player\'s files the airframe is silent');}
/* bombs and ground targets, as flight/mission.js keeps them */
{const me=plane(),b={pos:V(0,60,-30),vel:V(0,-20,-30)},t={x:0,y:0,z:-60,top:10,dead:false,burn:0},ground={bombList:[b],targets:[t]},X=game(),f={fight:{planes:[me]},id:4,mission:{ground}};X.step(f,.1);
  check(X.out.names().includes('whistle.wav'),'a falling bomb carries its sound');b.pos=V(0,0,-60);ground.bombList=[];t.dead=true;t.burn=20;X.step(f,.04);const h=X.G.heard();
  check(!X.out.names().includes('whistle.wav')&&h.counts.explosion===2&&X.out.names().includes('blaze.wav'),'its burst and the target it destroys are explosions, and the wreck burns');
  t.burn=0;X.step(f,.04);check(!X.out.names().includes('blaze.wav'),'until the fire is out');}
/* the hooks: an event by its id, the engine's switch, a gun's state told outright */
{const me=plane(),X=game(),f={fight:{planes:[me]},id:4};X.step(f,.1);const before=X.out.list.length;
  check(X.G.event('wing_damaged',{plane:me})===null&&X.out.list.length===before+1&&X.out.list[before].name==='creak.wav','an event asked for by its id is heard on the plane given');
  const L=X.G.event('ground_burning',{at:V(0,0,-10)});check(L&&X.out.names().includes('blaze.wav'),'a looping event gives back a way to stop it');L.stop();check(!X.out.names().includes('blaze.wav'),'and stops');
  check(X.G.event('no_such_event',{plane:me})===null&&X.out.list.length===before+2,'an event not in the table is silent');
  X.G.gun(me,'jam');X.step(f,.04);check(X.out.names().includes('click.wav'),'a gun\'s state told outright: jammed, its own sound while it lasts');X.G.gun(me,null);X.step(f,.04);check(!X.out.names().includes('click.wav'),'handed back, it goes by the rounds again');
  X.G.engineSwitch(false);X.step(f,.5);check(!X.out.names().includes('humb.wav')&&X.G.heard().counts.engine_stop===1,'the player\'s engine switched off: the note stops and the run-down is heard');
  X.G.engineSwitch(true);X.step(f,.002,.002);check(X.out.names().includes('crank.wav'),'switched on and still slow: the starter');X.step(f,.5);check(X.out.names().includes('humb.wav')&&!X.out.names().includes('crank.wav'),'up to speed: the starter stops and the engine runs');}
/* a copy that lacks a file: our stand-in plays, and what has nothing at all is listed */
{const me=plane({name:'three'}),X=game({name:def=>def.id==='hum'?'ours:drone':def.id==='pop'?'':def.file}),f={fight:{planes:[me]},id:3};X.step(f,.1);
  check(X.out.names()==='ours:drone'&&X.G.heard().started[0].file==='ours:drone','a sound the copy lacks is played by our stand-in');
  const Q=game({name:def=>def.id==='pop'?'':def.file}),m=plane();Q.step({fight:{planes:[m]},id:4},.1);m.shots+=1;Q.step({fight:{planes:[m]},id:4},.04);check(Q.G.heard().missing.includes('pop')&&Q.out.names()==='humb.wav','and one with neither file nor stand-in is silent, and listed');
  check(S.standIn('drone').samples.length>1000&&S.standIn('rattle').samples.length>1000&&S.standIn('no_such')===null,'(ours) the two stand-ins of this page\'s own are made: an engine\'s drone and a gun\'s rattle');}

/* ---------- the ruleset itself ---------- */
const text=fs.readFileSync(path.join(root,'rulesets/redbaron/sounds.yaml'),'utf8'),DATA=Y.parse(text),RS=S.rules(DATA);
check(DATA.format==='rabblings-ruleset'&&DATA.game==='redbaron3d'&&Number.isInteger(DATA.version)&&DATA.version>=1,'rulesets/redbaron/sounds.yaml is a ruleset of this game with a version ('+DATA.version+')');
check(RS.problems.length===0,'it is read with nothing amiss'+(RS.problems.length?': '+RS.problems.join(' '):''));
{const ids=DATA.sounds.map(s=>s.id),files=DATA.sounds.map(s=>s.file);
  check(new Set(ids).size===ids.length&&new Set(files).size===files.length&&ids.every(i=>/^[a-z][a-z0-9_]*$/.test(i)),'every sound has an id of its own and a file of its own ('+ids.length+')');
  check(DATA.sounds.every(s=>!s.no||s.file===DATA.naming.pattern.replace('{no}',s.no)),'every numbered sound\'s file is the naming pattern with its number');
  check(DATA.sounds.every(s=>['certain','reading','unknown'].includes(s.sure)&&s.use&&RS.groups.has(s.group)&&s.range>=0),'every sound says how sure its place is, what it is for, its group and its range');
  check(DATA.events.every(e=>e.id&&['certain','reading'].includes(e.sure)&&e.when&&['plane','place','none'].includes(e.on))&&new Set(DATA.events.map(e=>e.id)).size===DATA.events.length,'every event has an id of its own, says how sure it is, when it happens and where it is heard ('+DATA.events.length+')');
  const used=new Set();for(const e of RS.events.values())e.sounds.forEach(s=>used.add(s));for(const E of RS.engines.values())[E.run,E.cut,E.stop,E.start].forEach(s=>used.add(s));for(const g of RS.guns.values())[g.fire,g.jam,g.empty].forEach(s=>used.add(s));
  [RS.wind.sound,RS.fire.sound,RS.airframe.sound,RS.airframe.rare,RS.pilot.sound,RS.ground.touchdown,RS.ground.roll].forEach(s=>used.add(s));
  const idle=DATA.sounds.filter(s=>s.sure!=='unknown'&&!used.has(s.id)).map(s=>s.id),stray=DATA.sounds.filter(s=>s.sure==='unknown'&&used.has(s.id)&&!/^engine_spare_/.test(s.id)).map(s=>s.id);
  check(idle.length===0,'every sound the table places is asked for by an event, an engine, a gun or a rule'+(idle.length?': not '+idle.join(', '):''));
  check(stray.length===0,'and none it lists as not placed is asked for (but the spare engine\'s set, which no plane is given)'+(stray.length?': '+stray.join(', '):''));
  check([...RS.engines.values()].every(E=>E.run&&E.cut&&E.stop&&E.start&&E.volume>0&&E.rest>0&&E.per>0)&&RS.engines.has(RS.engine.default),'every engine has its four sounds, its loudness and its line of rate; the default engine is there');
  const taken=[];for(const e of DATA.engines)for(const p of e.planes)taken.push(p);check(new Set(taken).size===taken.length,'no plane is given two engines');
  check([0,1,2,3,4].every(k=>RS.gunByKind.has(k)&&RS.gunByKind.get(k).fire)&&RS.guns.has(RS.gun.default),'every gun kind the aircraft file can name has its firing sound');
  check(DATA.shell.every(s=>s.id&&s.file&&s.from&&s.when)&&new Set(DATA.shell.map(s=>s.id)).size===DATA.shell.length,'the shell\'s sounds each have an id, a file and where it is kept');
  check(!/base64|data:audio|RIFF/.test(text)&&text.length<40000,'the ruleset carries names and figures only: no sound');}
/* the code holds the rules and the ruleset the figures: none of the table's own figures is written in rbsound.js */
{const code=fs.readFileSync(path.join(root,'redbaron/rbsound.js'),'utf8').replace(/\/\*[\s\S]*?\*\//g,''),figures=new Set();
  const walk=(v,k)=>{if(typeof v==='number'){if(k!=='version'&&k!=='kind'&&!Number.isInteger(v)||Math.abs(v)>=100)figures.add(String(v));}else if(v&&typeof v==='object'&&k!=='ours'&&k!=='planes')for(const q of Object.keys(v))walk(v[q],q);};walk(DATA,'');
  figures.delete('100');figures.delete('1000');   /* a hundred and a thousand are also plain per cent and thousandths of a second, which the code may write */
  const found=[...figures].filter(f=>new RegExp('(^|[^0-9.])'+f.replace('.','\\.')+'([^0-9.]|$)').test(code));
  check(figures.size>20&&found.length===0,'none of the ruleset\'s '+figures.size+' game figures is written in rbsound.js'+(found.length?': '+found.join(', '):''));
  check(!/80[0-9a-f]{2}0000\.wav/i.test(code),'and no numbered sound file is named there');}

/* ---------- the player's own game ---------- */
const DIR=process.argv.slice(2).find(a=>!a.startsWith('-'))||process.env.RB3D_DATA;
if(!DIR)console.log('      (the game\'s own files were not checked: give the Data folder as an argument or in RB3D_DATA)');
else{const RB=require('../redbaron/rbfiles.js'),find=(d,name)=>{const f=fs.readdirSync(d).find(x=>x.toLowerCase()===name.toLowerCase());return f?path.join(d,f):null;};
  const open=n=>{const parts=n.split('/');let d=DIR;for(const p of parts){d=find(d,p);if(!d)return null;}return d;};
  const vols=[['rb.vol',open('rb.vol')],['3dpatch.vol',open('3dpatch/3dpatch.vol')],['lowres.vol',open('lowres.vol')]].filter(v=>v[1]).map(v=>[v[0],RB.vol(fs.readFileSync(v[1]))]);
  check(vols.length>=1&&vols[0][0]==='rb.vol','the game\'s main archive is there ('+vols.map(v=>v[0]).join(', ')+')');
  const files=RB.layers(vols.map(v=>v[1])),names=new Set();for(const [,v] of vols)for(const nm of v.names())if(/\.wav$/.test(nm))names.add(nm);
  const a=S.account(RS,names);
  check(names.size>0&&a.unlisted.length===0,'every sound file in the game\'s archives is accounted for by the table ('+names.size+' files: '+a.named.length+' placed, '+a.unplaced.length+' listed as not placed)'+(a.unlisted.length?': not '+a.unlisted.join(', '):''));
  check(a.absent.length===0,'every file the table names is in the archives'+(a.absent.length?': not '+a.absent.join(', '):''));
  check(a.wrongly.length===0&&DATA.sounds.filter(s=>s.missing).every(s=>!names.has(s.file)),'and the few it marks as missing from the archive are missing indeed');
  let read=0;const badly=[],forms=new Set();for(const s of RS.sounds.values()){if(s.missing)continue;try{const w=S.wav(files.get(s.file));if(w.samples.length>0&&w.seconds>0){read++;forms.add(w.rate+'/'+w.bits+'/'+w.channels);}else badly.push(s.file);}catch(e){badly.push(s.file+' ('+e.message+')');}}
  check(badly.length===0&&read===RS.sounds.size-DATA.sounds.filter(s=>s.missing).length,'every one of them reads as plain sound ('+read+' files; samples a second/bits/channels: '+[...forms].sort().join(', ')+')'+(badly.length?': not '+badly.join(', '):''));
  /* the shell's */
  const app=path.dirname(DIR),sv=open('rbshell.vol'),shell=sv?RB.vol(fs.readFileSync(sv)):null,snd=find(app,'Shellsnd');
  if(!shell||!snd)console.log('      (the shell\'s archive or its Shellsnd folder is not beside this Data folder: the shell\'s sounds were not checked)');
  else{const lack=[],unread=[];let got=0;
    for(const s of DATA.shell){const list=s.file.includes('{')?['A','B','F','G'].flatMap(v=>Array.from({length:16},(x,i)=>s.file.replace('{voice}',v).replace('{no}',i+1))):[s.file];
      for(const f of list){let b=null;if(s.from==='rbshell.vol')b=shell.get(f.toLowerCase());else{const p=find(snd,f);if(p)b=fs.readFileSync(p);}
        if(!b){lack.push(f);continue;}try{if(S.wav(new Uint8Array(b)).samples.length>0)got++;else unread.push(f);}catch(e){unread.push(f+' ('+e.message+')');}}}
    check(lack.length===0&&unread.length===0,'every shell sound the table names is there and reads ('+got+' files)'+(lack.length?': missing '+lack.join(', '):'')+(unread.length?': unread '+unread.join(', '):''));
    const sw=shell.names().filter(x=>/\.wav$/.test(x)),known=new Set(DATA.shell.filter(s=>s.from==='rbshell.vol').map(s=>s.file.toLowerCase())),extra=sw.filter(x=>!known.has(x));
    check(sw.length>0&&extra.length===0,'and every sound in the shell\'s archive is in the table ('+sw.length+')'+(extra.length?': not '+extra.join(', '):''));
    const loose=fs.readdirSync(snd).filter(x=>/\.wav$/i.test(x)).map(x=>x.toUpperCase()),want=new Set(DATA.shell.filter(s=>s.from==='Shellsnd').flatMap(s=>s.file.includes('{')?['A','B','F','G'].flatMap(v=>Array.from({length:16},(x,i)=>s.file.replace('{voice}',v).replace('{no}',i+1))):[s.file]).map(x=>x.toUpperCase())),odd=loose.filter(x=>!want.has(x));
    check(loose.length>0&&odd.length===0,'and every file of the Shellsnd folder ('+loose.length+')'+(odd.length?': not '+odd.join(', '):''));}
  /* what the page reads of each plane for its sounds */
  const acp=open('ACSPECS3.DAT')||open('Acspecs.dat');
  if(acp){const ac=fs.readFileSync(acp),dv=new DataView(ac.buffer,ac.byteOffset,ac.byteLength),nrec=dv.getUint16(20,true),size=dv.getUint16(22,true),kinds=new Set();let limits=0;
    for(let r=0;r<nrec&&100+(r+1)*size<=ac.length;r++){const o=100+r*size;for(let k=0;k<dv.getInt32(o+64,true)&&k<4;k++)kinds.add(dv.getInt32(o+68+20*k,true));if(dv.getFloat32(o,true)>0&&dv.getFloat32(o+4,true)<0)limits++;}
    check(kinds.size>0&&[...kinds].every(k=>RS.gunByKind.has(k)),'every gun kind the player\'s aircraft file names has a gun in the table ('+[...kinds].sort().join(', ')+')');
    check(limits>20,'and the airframes\' limits are read there, upward and downward ('+limits+' planes)');
    const taken=[];for(const e of DATA.engines)taken.push(...e.planes);check(taken.every(p=>p>=0&&p<nrec),'every plane the table gives an engine is one of the file\'s ('+taken.length+' of '+nrec+')');}
  const fmp=open('FMPARAM3.DAT');if(fmp&&acp){const FM=require('../redbaron/rbfly.js').flight(new Uint8Array(fs.readFileSync(fmp))),AC=require('../redbaron/rbfly.js').specs(new Uint8Array(fs.readFileSync(acp)));
    /* the planes there are: those with a shape of their own in the archives and a top speed in the aircraft file */
    const hex=i=>i.toString(16).padStart(2,'0'),tops=FM.map((m,i)=>m&&m.authentic&&AC[i]&&AC[i].top>0&&files.has('03'+hex(i)+'8000.dts')?m.engine.rpm:0).filter(t=>t>0);
    check(tops.length>20&&tops.every(t=>S.figure(RS,t)>RS.engine.runs_over&&S.figure(RS,t)<=RS.engine.most),'each plane\'s engine speed is read from the flight model\'s file, and at its top every engine\'s note is running and within the table\'s limit ('+tops.length+' planes)');}}

console.log((bad?'FAILED ':'')+(n-bad)+' of '+n+' checks passed (rbsound)');process.exit(bad?1:0);
