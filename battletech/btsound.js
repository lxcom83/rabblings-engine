/* BattleTech: The Crescent Hawk's Inception: sound, from the player's own files. Our own code.
   The Amiga version has nineteen recorded noises in one file (SND) and no music: a tune player is in its program, but nothing ever calls it.
   The DOS version makes its noises on the PC's speaker from short scripts in the program, and plays one tune (WWOODBT.SIF) at the title, one
   voice after another on the speaker, or all four at once on a Tandy. Both number the noises alike. How each was read: FORMATS.md, "Sound".
   RabBTSound.recorded(bytes) -> [{rate, samples}]; .scripts(program) -> [[{op, ...}]]; .speaker(script, rate) -> samples; .tune(bytes, program) ->
   {beat, notes}; .play4(tune, rate, four) -> samples; .create({mixer}) -> what the page uses */
(function(root){
'use strict';
const CLOCK=1193182;
/* SND: for each noise its rate (two bytes), its length (four), then signed bytes. The program makes the Amiga's period of it, 3579545 / rate */
function recorded(b){const out=[];let o=0;while(o+6<=b.length){const rate=b[o]<<8|b[o+1],n=(b[o+2]<<24|b[o+3]<<16|b[o+4]<<8|b[o+5])>>>0;o+=6;if(rate<1000||rate>60000||o+n>b.length)throw new Error('the sound file is damaged');
    const s=new Float32Array(n);for(let i=0;i<n;i++)s[i]=(b[o+i]<<24>>24)/128;out.push({rate,samples:s});o+=n;if(out.length>40)break;}if(!out.length)throw new Error('the sound file is empty');return out;}
/* the DOS scripts: words in the program's data, 0x4555 past the tune's file name. times, divisor, length: a tone. 1001-1004: noise, a tone swept
   up, noise falling, noise rising. A one and two noughts end a noise */
function scripts(x){const name='WWOODBT.SIF';let at=-1;for(let i=0;i<x.length-20&&at<0;i++){let k=0;while(k<name.length&&x[i+k]===name.charCodeAt(k))k++;if(k===name.length)at=i;}if(at<0)return null;
  let p=at+0x4555;const w=()=>{if(p+2>x.length)throw new Error('the speaker scripts are cut short');const v=x[p]|x[p+1]<<8;p+=2;return v>32767?v-65536:v;},out=[];
  for(let n=0;n<18;n++){const l=[];for(let guard=0;;guard++){if(guard>40)return null;const a=w(),q=p,y=w(),z=w();if(!y&&!z)break;p=q;
        if(a<=1000)l.push({op:0,times:a,div:w(),long:w()});else if(a===1001)l.push({op:1,times:w(),and:w(),or:w(),long:w(),seed:w()});else if(a===1002)l.push({op:2,times:w(),mid:w(),half:w(),long:w(),reps:w(),step:w()});
        else if(a===1003||a===1004)l.push({op:a-1000,times:w(),from:w(),to:w(),less:w(),long:w(),step:w()});else return null;}out.push(l);}return out;}
/* a line that is up or down, turned into samples: each sample is the mean of the time it covers, so what is too high to hear falls silent by itself */
function line(rate){let t=0,i=0,sum=0;const out=[],most=rate*6;
  const add=(v,s)=>{let end=t+s;while(t<end&&out.length<most){const edge=(i+1)/rate,to=Math.min(edge,end);sum+=v*(to-t);t=to;if(t>=edge-1e-12){out.push(sum*rate);sum=0;i++;}}};
  return {add,tone(div,s){const half=(div||65536)/CLOCK/2;if(half*2<1/rate*1.2){add(0,s);return;}let up=1;for(let left=s;left>0;left-=half){add(up,Math.min(half,left));up=-up;}},full:()=>out.length>=most,done:()=>Float32Array.from(out)};}
/* The lengths are counting loops, so they went by the speed of the computer. (ours) An 8 MHz AT: on it the noises last about as long as the
   Amiga's recordings of the same things; on the first PC they took several times as long */
const MHZ=8e6,TURN=58*5/MHZ,CALL=250/MHZ,CLICK=(n)=>(5*(150+10*n)+120)/MHZ;
function speaker(script,rate){const L=line(rate);
  const noise=(and,or,n,seed)=>{let r=seed&65535,up=0;for(let i=0;i<n&&!L.full();i++){r=r+0x9248&65535;r=(r>>3|r<<13)&65535;up=up?0:1;L.add(up?1:-1,CLICK((r&and|or)&65535||65536));}};
  for(const s of script){for(let k=0;k<s.times&&!L.full();k++){if(s.op===0)L.tone(s.div&65535,s.long*50*TURN);else if(s.op===1)noise(s.and,s.or,s.long,s.seed);
      else if(s.op===2){for(let r=0;r<s.reps&&!L.full();r++)for(let d=0;d<2*s.half&&!L.full();d+=s.step||1)L.tone(s.mid-s.half+d&65535,s.long*TURN+CALL);}
      else if(s.op===3){for(let v=s.from;v>s.to&&!L.full();v-=s.step||1)noise(v,v-s.less,s.long,1000);}else for(let v=s.from;v<s.to&&!L.full();v+=s.step||1)noise(v,v-s.less,s.long,1000);}}
  const out=L.done();let dc=0;for(let i=0;i<out.length;i++){dc+=(out[i]-dc)*.002;out[i]=(out[i]-dc)*.35;}return out;}
/* the tune: a byte a note, twelve to the octave, 96 the C whose pitch is 4186; 128 and more are rests. A nought followed by a nought ends it.
   The timer runs at 1193182 / 4095 a second; the speaker takes a new note every fourth tick */
function tune(b){const notes=[];for(let i=0;i<b.length&&notes.length<8192;i++){if(!b[i]&&!b[i+1])break;if(!b[i])continue;notes.push(b[i]>127?-1:b[i]);}return {beat:4*4095/CLOCK,notes};}
const pitch=n=>4186*2**((n-96)/12);
/* four: the Tandy's way, four voices at once, twenty ticks to a chord; else the speaker's, one after another */
const wave=x=>{const f=x-Math.floor(x);return f<.5?f:1-f;};   /* the sum of a square wave so far: its slope over a sample is that sample's mean */
function play4(t,rate,four){if(!four){const N=Math.ceil(t.notes.length*t.beat*rate),o=new Float32Array(N);let ph=0;for(let i=0;i<N;i++){const n=t.notes[Math.min(t.notes.length-1,i/rate/t.beat|0)];if(n<0)continue;const d=pitch(n)/rate;o[i]=(wave(ph+d)-wave(ph))/d*.22;ph=(ph+d)%1024;}return o;}
  const step=20*4095/CLOCK,rows=Math.ceil(t.notes.length/4),N=Math.ceil(rows*step*rate),o=new Float32Array(N),ph=[0,0,0,0],lev=[0,0,0,0],was=[-1,-1,-1,-1];
  for(let i=0;i<N;i++){const r=Math.min(rows-1,i/rate/step|0);let s=0;for(let v=0;v<4;v++){const n=t.notes[r*4+v];if(n===undefined||n<0){lev[v]*=.995;if(was[v]>=0&&lev[v]>.01){const d=pitch(was[v])/rate,a=ph[v];ph[v]+=d;s+=(wave(ph[v])-wave(a))/d*lev[v];}continue;}was[v]=n;lev[v]+=(1-lev[v])*.02;const d=pitch(n)/rate,a=ph[v];ph[v]=(ph[v]+d)%1024;s+=(wave(a+d)-wave(a))/d*lev[v];}o[i]=s*.11;}return o;}
/* after each noise the Amiga's game stands still for a while, in fiftieths of a second; -1: until it has ended (0x36728) */
const REST=[15,20,35,0,15,20,20,-1,15,15,15,15,15,0,15,15,0,0,0];
/* the small films' noises: film -> [picture, noise] (0x41c98), and what the player of the films adds (0x34220) */
const REEL={0:[[8,13]],1:[[3,1],[9,4]],3:[[4,2],[11,4]],4:[[2,2],[4,1]],6:[[3,17]],7:[[4,2]],8:[[2,19]],9:[[10,12]],15:[[2,14]],16:[[2,2]]};
function inFilm(n,at){const l=(REEL[n]||[]).filter(q=>q[0]===at).map(q=>q[1]);if(n===8&&at>2&&at%3===2)l.push(19);return l;}
/* noise 2 (a beam striking) is a little higher, the same or lower by the beam; noise 4 (a blow) is deeper on a 'Mech: 900 is added to the period (0x36628) */
const bent=(k,rate,how)=>{const p=3579545/rate;return p/(p+(k===2?how===16?-45:how===18?45:0:k===4&&how?900:0));};
function create(o){const mix=o.mixer,kept=new Map();let from=null,theme=null,song=null,songOn=false;
  const api={
    /* set: {recorded} or {scripts}, whichever version's pictures are on; tune: the DOS tune, when its files are there */
    use(set,t){from=set;if(t!==undefined)theme=t;},get ready(){return !!from;},get hasTune(){return !!theme;},
    /* plays noise k (from 1); how many fiftieths of a second the game should wait, as the original does */
    noise(k,how,quiet){if(!from||!mix.soundOn)return 0;const id=(from.recorded?'a':'d')+k;if(!kept.has(id)){let s=null;if(from.recorded){const r=from.recorded[k-1];if(r)s={samples:r.samples,rate:r.rate};}else if(from.scripts&&from.scripts[k-1])s={samples:speaker(from.scripts[k-1],22050),rate:22050};if(s&&s.samples.length){mix.add(id,at(s),RATE);s.long=s.samples.length/s.rate;}kept.set(id,s);}
      const s=kept.get(id);if(!s||!s.samples.length)return 0;const r=from.recorded?bent(k,s.rate,how):1;mix.play(id,{vol:from.recorded?.8:.6,rate:r});const all=Math.ceil(s.long/r*50);if(quiet)return 0;return from.recorded?(REST[k-1]<0?all:REST[k-1]):all;},
    film(n,at){for(const k of inFilm(n,at))api.noise(k,1,true);},
    title(four){if(!theme||!mix.musicOn)return;api.hush();songOn=true;const id='tune'+(four?4:1);if(!mix.has(id))mix.add(id,play4(theme,22050,four),22050);song=mix.play(id,{vol:.7});if(!song)api.later=()=>{if(songOn&&!song)song=mix.play(id,{vol:.7});};},
    hush(){songOn=false;api.later=null;if(song)song.stop();song=null;}};
  /* a noise that cannot be made is not heard; it never stops the game */
  for(const k of ['noise','film','title']){const f=api[k];api[k]=(...a)=>{try{return f(...a)||0;}catch(e){if(!api.odd)console.warn('Sound:',e);api.odd=true;return 0;}};}
  return api;}
/* browsers refuse very low rates: every noise is given to them at one rate, drawn with straight lines between its own points */
const RATE=22050;function at(s){if(s.rate===RATE)return s.samples;const n=Math.max(1,Math.floor(s.samples.length*RATE/s.rate)),o=new Float32Array(n),k=s.rate/RATE;for(let i=0;i<n;i++){const p=i*k,a=p|0,f=p-a,x=s.samples[a]||0,y=a+1<s.samples.length?s.samples[a+1]:0;o[i]=x+(y-x)*f;}return o;}
const api={recorded,scripts,speaker,tune,play4,inFilm,bent,at,REST,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTSound=api;
})(typeof self!=='undefined'?self:this);
