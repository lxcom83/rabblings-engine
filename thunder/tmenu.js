/* Thunderscape's entries in the shared Rabblings menu (ui/menu.js). Loaded after tmain.js, whose names it uses.
   The original's own Options and Disk screens are kept and still open from the game's own buttons and keys. */
(function(){
'use strict';
const held={music:false};
function pause(){menuHold=true;for(const k in keys)keys[k]=false;
  try{const c=MIX.context();if(c&&c.state==='running')c.suspend();}catch(e){}
  if(MUS.el&&!MUS.el.paused){held.music=true;MUS.el.pause();}}
function resume(){menuHold=false;frame.last=performance.now();
  try{const c=MIX.context();if(c&&c.state==='suspended')c.resume();}catch(e){}
  if(held.music&&MUS.el){held.music=false;MUS.el.play().catch(()=>{});}}
const tog=(k,name,why)=>({k,name,type:'toggle',def:true,why,get:()=>!!OPT[k],set:v=>{OPT[k]=!!v;saveOpt(OPT);}});
const slots=()=>{if(!SAVES)return [];const out=[];for(const s of SAVES.list())out.push({id:s.slot,name:'Place '+(+s.slot+1)+': '+(s.label||'Saved game'),when:s.saved?new Date(s.saved).toLocaleString():''});return out.sort((a,b)=>a.id<b.id?-1:1);};
window.TSMENU=RabMenu.create({
  game:'thunder',title:'Thunderscape',skin:'../ui/skins/bronze/',pad:true,
  pause,resume,
  classic:()=>!!(HUD&&!LAB),
  picture:()=>V.canvas&&V.canvas.getBoundingClientRect(),
  how:HOW,
  controls:[
    {k:'forward',name:'Walk forward',keys:['ArrowUp','KeyW']},
    {k:'back',name:'Walk back',keys:['ArrowDown','KeyS']},
    {k:'left',name:'Turn left',keys:['ArrowLeft','KeyQ']},
    {k:'right',name:'Turn right',keys:['ArrowRight']},
    {k:'stepl',name:'Step left',keys:['KeyA']},
    {k:'stepr',name:'Step right',keys:['KeyD']},
    {k:'run',name:'Run',keys:['ShiftLeft']},
    {k:'use',name:'Use, open, talk',keys:['Space','KeyE']},
    {k:'sheet',name:'Character sheet',keys:['KeyI']},
    {k:'spell',name:'Cast a spell',keys:['KeyC']},
    {k:'map',name:'Map',keys:['KeyM']},
    {k:'opts',name:"The game's Options screen",keys:['KeyO']},
    {k:'light',name:'Light: game, smooth, bright',keys:['KeyB']},
    {k:'sound',name:'Sound on or off',keys:['KeyN']},
  ],
  sound:[
    {k:'snd',name:'Sound',type:'toggle',def:true,get:()=>sndOn,set:v=>setSound(!!v)},
    {k:'volume',name:'Volume',type:'range',min:0,max:100,step:1,def:78,get:()=>OPT.volume|0,set:v=>{OPT.volume=v;saveOpt(OPT);}},
    tog('music','Music'),tog('sfx','Sound effects'),tog('voice','Voices','The spoken lines, from the game\'s VOICE folder.'),
  ],
  screen:[
    tog('help','Help text','Words on screen while a voice speaks, and the game\'s help lines.'),
    tog('anim','Weapon animations'),
    {k:'light',name:'Light',type:'choice',def:'game',choices:[['game','The game\'s own'],['smooth','Smoothed'],['bright','Bright']],get:()=>lightMode,set:v=>setLight(v),
     why:'The game\'s own: darkness in steps, square by square, as the original. Smoothed: the same light without the steps. Bright: no darkness.'},
  ],
  saves:{list:slots,
    load:async id=>{const r=loadSlot(id);if(!r.ok){toast(r.error);return;}await loadState(r.data);},
    toFile:id=>{const r=SAVES&&SAVES.download(String(id));if(r&&!r.ok)toast(r.error);},
    fromFile:async f=>{if(!SAVES)throw new Error('Choose your game files first.');const used=new Set(SAVES.list().map(s=>s.slot));
      let slot=null;for(let k=0;k<4;k++)if(!used.has(String(k))){slot=String(k);break;}
      if(slot===null)throw new Error('All four save places are full. Free one in the game\'s Disk screen first.');
      const r=await SAVES.importFile(f,slot);if(!r.ok)throw new Error(r.error);}},
  mods:()=>({loaded:(MODS||[]).map(m=>m.name||m.id||'mod'),report:MODREPORT||[]}),
  ownMenu:()=>{if(HUD&&M&&!busy&&!fight)openOptions();else toast('The game\'s own menu opens from its Options button once you are playing.');},
  leave:()=>location.reload(),
});
})();
