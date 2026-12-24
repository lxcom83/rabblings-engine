/* Doom's entries in the shared Rabblings menu (ui/menu.js). Loaded after dmain.js, whose names it uses.
   The game's own menus (Esc: New Game, Options, Load, Save, Quit) are kept as they were. */
(function(){
'use strict';
const row=(k,name,min,max,why)=>({k,name,type:'range',min,max,step:1,def:SET[k],why,get:()=>SET[k],set:v=>{SET[k]=v;keepSettings();applySettings();}});
let ctxWas=null;
window.DMENU=RabMenu.create({
  game:'doom',title:()=>({doom:'Doom',doom2:'Doom II',tnt:'Final Doom: TNT',plutonia:'Final Doom: Plutonia'}[(A&&A.game)||game]||'Doom'),
  skin:'../ui/skins/bronze/',pad:true,
  pause:()=>{menuHold=true;down.clear();if(document.exitPointerLock)document.exitPointerLock();try{const c=MIX.context();ctxWas=c.state;if(c.state==='running')c.suspend();}catch(e){}},
  resume:()=>{menuHold=false;try{const c=MIX.context();if(ctxWas==='running'&&c.state==='suspended')c.resume();}catch(e){}},
  classic:()=>true,picture:()=>V.canvas&&V.canvas.getBoundingClientRect(),
  sound:[row('sfx','Sound effects',0,15),row('music','Music',0,15)],
  screen:[row('screen','Screen size',3,11,'As the game\'s own slider: 10 is the full view with the status bar, 11 the view with no bar.'),
    {k:'detail',name:'Detail',type:'choice',def:false,choices:[[false,'High'],[true,'Low']],get:()=>!!SET.detail,set:v=>{SET.detail=v;keepSettings();applySettings();}},
    {k:'messages',name:'Messages',type:'toggle',def:true,get:()=>!!SET.messages,set:v=>{SET.messages=!!v;keepSettings();}},
    row('mouse','Mouse speed',0,9)],
  saves:{list:()=>SAVES?SAVES.list().map(s=>({id:s.slot,name:'Slot '+(+s.slot+1)+': '+(s.label||'Saved game'),when:s.saved?new Date(s.saved).toLocaleString():''})).sort((a,b)=>a.id<b.id?-1:1):[],
    load:id=>loadGame(id),
    toFile:id=>{const r=SAVES&&SAVES.download(String(id));if(r&&!r.ok)alert(r.error);},
    fromFile:async f=>{if(!SAVES)throw new Error('Choose your game files first.');const used=new Set(SAVES.list().map(s=>String(s.slot)));let slot=null;
      for(let k=0;k<6;k++)if(!used.has(String(k))){slot=String(k);break;}if(slot===null)throw new Error('All six slots are full. Save over one from the game\'s own Save menu first.');
      const r=await SAVES.importFile(f,slot);if(!r.ok)throw new Error(r.error);}},
  ownMenu:()=>{if(scene==='play'||scene==='menu'||scene==='title'){if(scene==='title')scene='menu';openMenu('main');}},
  leave:()=>location.reload(),
});
})();
