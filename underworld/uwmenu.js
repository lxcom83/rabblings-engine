/* Ultima Underworld's entries in the shared Rabblings menu (ui/menu.js). page.js keeps its names inside its own function,
   so it calls UWMenuSetup(h) with what the menu needs. The game's own Menu panel (Esc) is kept as it was. */
window.UWMenuSetup=function(h){
'use strict';
const num=(k,d)=>{const v=+h.opt.get(k);return isFinite(v)&&h.opt.get(k)!=null?v:d;};
window.UWMENU=RabMenu.create({
  game:'underworld',title:()=>h.title(),skin:'../ui/skins/bronze/',pad:true,
  pause:()=>h.hold(true),resume:()=>h.hold(false),
  classic:()=>{const v=h.view();return !!(v&&v.HOW&&!v.HOW.get('view'));},picture:()=>{if(h.picture){const r=h.picture();if(r)return r;}const v=h.view();return v&&v.V&&v.V.canvas&&v.V.canvas.getBoundingClientRect();},   /* in Classic the whole original screen, so the badge sits beside it */
  how:()=>{const v=h.view();return v&&v.HOW||null;},
  sound:[
    {k:'snd',name:'Sound',type:'toggle',def:true,get:()=>!h.mute(),set:v=>h.setMute(!v)},
    {k:'music',name:'Music',type:'range',min:0,max:100,step:5,def:50,get:()=>Math.round(num('music',.5)*100),set:v=>{h.opt.set('music',v/100);h.sndVol();}},
    {k:'sfx',name:'Sound effects',type:'range',min:0,max:100,step:5,def:60,get:()=>Math.round(num('sfx',.6)*100),set:v=>{h.opt.set('sfx',v/100);h.sndVol();}},
  ],
  screen:[
    {k:'light',name:'Light',type:'choice',def:0,choices:[[0,'The game\'s steps'],[1,'Smooth'],[2,'Bright']],get:()=>+h.light(),set:v=>h.setLight(v),
     why:'The game\'s steps: darkness in bands, as the original. Smooth: the same light without the bands. Bright: no darkness.'},
    {k:'subs',name:'Subtitles',type:'toggle',def:false,get:()=>h.opt.get('subs')==='1',set:v=>h.opt.set('subs',v?'1':'0'),
     why:'Words under the films\' pictures while a line is spoken. The original shows none when its speech plays; with the sound off they always show.'},
  ],
  saves:{list:()=>h.saves().filter(s=>!/cannot be read/.test(s.name||'')).map(s=>({id:s.n,name:(s.n==='auto'?'Autosave':'Slot '+s.n)+': '+(s.name||'')+(s.level?', level '+s.level:''),when:s.t?new Date(s.t).toLocaleString():''})),
    load:n=>h.load(n),
    toFile:n=>{const S=h.store();const r=S&&S.download(String(n));if(r&&!r.ok)alert(r.error);},
    fromFile:async f=>{const S=h.store();if(!S)throw new Error('Start a game first, so the saves know which game they belong to.');
      const used=new Set(S.list().map(x=>x.slot));let slot=null;for(const n of ['1','2','3','4'])if(!used.has(n)){slot=n;break;}
      if(!slot)throw new Error('All four save slots are full. Save over one from the game\'s own Menu first.');
      const r=await S.importFile(f,slot);if(!r.ok)throw new Error(r.error);}},
  mods:()=>({loaded:(h.mods()||[]).map(m=>m.name||m.id||'mod'),report:[]}),
  ownMenu:()=>h.ownMenu(),
  leave:()=>location.reload(),
});
};
