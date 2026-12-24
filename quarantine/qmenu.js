/* Quarantine's entries in the shared Rabblings menu (ui/menu.js). Loaded after qmain.js, whose names it uses.
   The original's own menu (Esc: New, Load, Save, Resume, Quit) is kept as it was. */
/* qmain.js keeps its names inside its own function, so it calls QMenuSetup(h) at its end with what the menu needs. */
window.QMenuSetup=function(h){
'use strict';
const {SND,HOW,V,keys,QSAVE}=h;
const ST=RabOptions.store('quarantine');
const vol=()=>{const v=+ST.get('volume',70);return isFinite(v)?Math.max(0,Math.min(100,v)):70;};
const musicWanted=()=>ST.get('music',true)!==false;
SND.mixer.setVolume(vol()/100);
/* music off: the CD track stops, and comes back on its next scene once turned on again */
h.musicGate(()=>musicWanted());
let ctxWas=null;
function pause(){h.hold(true);for(const k in keys)keys[k]=false;try{const c=SND.mixer.context();ctxWas=c.state;if(c.state==='running')c.suspend();}catch(e){}}
function resume(){h.hold(false);try{const c=SND.mixer.context();if(ctxWas==='running'&&c.state==='suspended')c.resume();}catch(e){}}
const places=()=>{const all=QSAVE.all(),out=[];all.forEach((v,i)=>{if(v&&!v.broken)out.push({id:i,name:'Place '+(i+1)+': '+v.name+(v.other?' (another copy)':'')});});return out;};
window.QMENU=RabMenu.create({
  game:'quarantine',title:'Quarantine',skin:'../ui/skins/bronze/',pad:true,pause,resume,
  classic:()=>!HOW.get('view'),picture:()=>V.canvas&&V.canvas.getBoundingClientRect(),
  how:HOW,
  controls:[
    {k:'fwd',name:'Accelerate',keys:['ArrowUp','KeyW']},{k:'back',name:'Brake and reverse',keys:['ArrowDown','KeyS']},
    {k:'left',name:'Steer left',keys:['ArrowLeft','KeyA']},{k:'right',name:'Steer right',keys:['ArrowRight','KeyD']},
    {k:'fire',name:'Fire the hood gun',keys:['Space']},{k:'special',name:'Fire the special weapon',keys:['ControlLeft','ControlRight']},
    {k:'pick',name:'Change special weapon',keys:['AltLeft','AltRight']},{k:'jump',name:'Jump',keys:['KeyZ']},{k:'horn',name:'Horn',keys:['KeyH']},
    {k:'yes',name:'Take a fare or job',keys:['KeyY','Enter']},{k:'no',name:'Turn down, or drop off',keys:['KeyN','KeyE']},
    {k:'map',name:'Map',keys:['KeyM']},{k:'lookl',name:'Look out of the left window',keys:['F1']},{k:'looka',name:'Look ahead',keys:['F2']},{k:'lookr',name:'Look out of the right window',keys:['F3']},
  ],
  sound:[
    {k:'volume',name:'Volume',type:'range',min:0,max:100,step:1,def:70,get:vol,set:v=>{ST.set('volume',v);SND.mixer.setVolume(v/100);}},
    {k:'music',name:'Music (the CD tracks)',type:'toggle',def:true,get:musicWanted,set:v=>{ST.set('music',!!v);if(!v)SND.stopMusic();else h.musicAgain();}},
  ],
  saves:{list:places,
    load:async id=>{const all=QSAVE.all();const v=QSAVE.take(id,all[id]);if(v)await h.load(v);},
    toFile:id=>{const s=QSAVE.store;if(!s)return;const r=s.download(String(id));if(r&&!r.ok)alert(r.error);},
    fromFile:async f=>{const s=QSAVE.store;if(!s)throw new Error('Choose your game files first.');const used=new Set(s.list().map(x=>x.slot));let slot=null;
      for(let k=0;k<5;k++)if(!used.has(String(k))){slot=String(k);break;}if(slot===null)throw new Error('All five places are full. Save over one in the game\'s own Save screen first.');
      const r=await s.importFile(f,slot);if(!r.ok)throw new Error(r.error);}},
  mods:()=>{const m=h.mods();return {loaded:(m.MODS||[]).map(x=>x.name||x.id||'mod'),report:m.MODREPORT||[]};},
  ownMenu:()=>h.ownMenu(),
  leave:()=>location.reload(),
});
};
