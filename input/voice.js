/* Rabblings Engine: spoken orders, shared by every game that wants them (first: Aces of the Deep, as Command: Aces of the
   Deep let its captains speak their orders). Our own code. It uses the browser's own speech recognition (the Web Speech
   API) where the browser has it; we store and send no sound ourselves. Some browsers (Chrome among them) send the speech
   to the browser maker's servers to be understood: a game's option says so in its popup. Off until the player turns it on.

     RabVoice.create(o) -> V
       o.orders   [{say: ['crash dive', 'alarm', 'fire {n}'], do: 'crash'}]  a game's list (its ruleset's YAML, so mods add
                  words or languages); '{n}' takes a number, said as a word or a digit (one to ten)
       o.lang     the recognition's language ('en-US')
       o.act(id, n, heard)   the game does the order; return false if it could not
       o.toast(text)         optional: a short line to show what was heard
       o.source   optional: a SpeechRecognition class (the tests' fake); else the browser's own
       o.parent   where the microphone button goes (document.body)
     V.supported            the browser can hear speech
     V.enable(on)           show or hide the microphone button (and stop listening when off)
     V.start(), V.stop(), V.toggle(), V.listening
     V.hear(text) -> {do, n, say} | null   match a heard line against the list (also used by the tests)
     V.button               the microphone button (tap to start or stop listening) */
(function(root){
'use strict';
const NUM={zero:0,one:1,won:1,two:2,to:2,too:2,three:3,four:4,for:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,first:1,second:2,third:3,fourth:4,fifth:5,sixth:6,eins:1,zwei:2,drei:3,vier:4,'fünf':5,fuenf:5,sechs:6};
const norm=t=>String(t||'').toLowerCase().replace(/[^a-z0-9äöüß' ]+/g,' ').replace(/\s+/g,' ').trim();
function compile(orders){const L=[];for(const O of orders||[])for(const s of [].concat(O.say||[])){const w=norm(s.replace('{n}','N')).split(' ');L.push({do:O.do,arg:O.arg,say:s,w});}
  L.sort((a,b)=>b.w.length-a.w.length);return L;}
/* the longest phrase found in the line wins; N matches a number word or digits */
function match(L,text){const t=norm(text).split(' ').filter(Boolean);
  for(const p of L){for(let i=0;i+p.w.length<=t.length;i++){let ok=true,n=null;
      for(let j=0;j<p.w.length&&ok;j++){const a=p.w[j],b=t[i+j];if(a==='n'){const v=/^\d+$/.test(b)?+b:NUM[b];if(v===undefined)ok=false;else n=v;}else if(a!==b)ok=false;}
      if(ok)return {do:p.do,n:n===null?(p.arg===undefined?null:p.arg):n,say:p.say};}}
  return null;}
function create(o){o=o||{};const doc=root.document,SR=o.source||root.SpeechRecognition||root.webkitSpeechRecognition||null;
  const V={supported:!!SR,listening:false,on:false,L:compile(o.orders),button:null,last:''};
  V.hear=text=>{const m=match(V.L,text);V.last=text;if(m&&o.act){const r=o.act(m.do,m.n,text);if(o.toast)o.toast((r===false?'? ':'')+text);}else if(o.toast&&text)o.toast('? '+text);return m;};
  let rec=null;
  function make(){const r=new SR();r.lang=o.lang||'en-US';r.continuous=true;r.interimResults=false;r.maxAlternatives=3;
    r.onresult=e=>{for(let i=e.resultIndex||0;i<e.results.length;i++){const R=e.results[i];if(R.isFinal===false)continue;
        /* the first alternative that is an order, else the first */let hit=null;for(let k=0;k<R.length&&!hit;k++)if(match(V.L,R[k].transcript))hit=R[k].transcript;V.hear(hit||R[0].transcript);}};
    r.onerror=e=>{if(e&&(e.error==='not-allowed'||e.error==='service-not-allowed')){V.listening=false;paint();if(o.toast)o.toast('The microphone was not allowed.');}};
    r.onend=()=>{if(V.listening){try{r.start();}catch(e){V.listening=false;paint();}}};   /* some browsers stop after a pause: start again while listening */
    return r;}
  V.start=()=>{if(!SR){if(o.toast)o.toast('This browser cannot hear speech.');return false;}if(V.listening)return true;rec=rec||make();try{rec.start();}catch(e){}V.listening=true;paint();return true;};
  V.stop=()=>{V.listening=false;if(rec)try{rec.stop();}catch(e){}paint();};
  V.toggle=()=>V.listening?V.stop():V.start();
  function paint(){const b=V.button;if(!b)return;b.style.display=V.on?'block':'none';b.setAttribute('aria-pressed',V.listening?'true':'false');
    b.style.background=V.listening?'#8a2020dd':'#151a20cc';b.title=V.listening?'Listening: tap to stop':'Voice orders: tap to listen';}
  if(doc){const b=doc.createElement('button');b.type='button';b.className='rab-mic';b.textContent='Mic';b.setAttribute('aria-label','Voice orders');
    b.style.cssText='position:fixed;right:8px;bottom:56px;z-index:30;display:none;min-width:48px;min-height:48px;border-radius:24px;border:1px solid #5b6470;color:#eee;font:14px system-ui;cursor:pointer';
    b.onclick=e=>{e.stopPropagation();V.toggle();};(o.parent||doc.body).appendChild(b);V.button=b;}
  V.enable=on=>{V.on=!!on;if(!V.on)V.stop();paint();};
  return V;}
const api={create,match:(orders,text)=>match(compile(orders),text),norm};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabVoice=api;
})(typeof window!=='undefined'?window:globalThis);
