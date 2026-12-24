/* World of Xeen's entries in the shared Rabblings menu (ui/menu.js). Loaded after the page's own script, whose names it uses.
   The page's own Settings panel stays for now; the badge menu changes the same settings. */
(function(){
'use strict';
const pageName=()=>side?({clouds:'Clouds of Xeen',dark:'Darkside of Xeen',swords:'Swords of Xeen'}[side.key]||'World of Xeen'):'World of Xeen';
window.XMENU=RabMenu.create({
  game:'xeen',title:pageName,skin:'../ui/skins/bronze/',pad:true,
  pause:()=>{menuHold=true;for(const k in keys)keys[k]=false;if(document.exitPointerLock)document.exitPointerLock();},
  resume:()=>{menuHold=false;last=performance.now();},
  classic:()=>SET.screen==='c',picture:()=>{const c=document.querySelector('#view canvas')||document.querySelector('canvas');return c&&c.getBoundingClientRect();},
  how:{opts:OPTS.map(o=>Object.assign({},o,{slide:o.k!=='music'&&o.k!=='screen'})),get set(){return SET;},
    choose:(k,v)=>{setOpt(k,v);return true;},difficulty:k=>{SET.diff=k;saveSet();drawSetUI();},
    levels:XeenCombat.DIFF,order:['story','adventurer','classic','expert'],
    levelsWhy:'The monsters keep their own Xeen strength in every setting: difficulty changes how soon they come for you, how hard they hit, how many join in, and how quickly the party recovers. Classic is closest to the original.'},
  sound:[{k:'snd',name:'Sound',type:'toggle',def:true,get:()=>snd.on,set:v=>setSound(!!v)}],
  saves:{list:()=>{if(!side)return [];const k=saveKey();let t=null;try{t=k&&localStorage.getItem(k);}catch(e){}return t?[{id:'game',name:'Your saved game ('+pageName()+')'}]:[];},
    save:()=>{if(!saveGame())throw new Error('The game can be saved once you are walking about, not in a fight or a conversation.');},
    load:()=>{},
    toFile:()=>{const k=saveKey();const t=k&&localStorage.getItem(k);if(!t)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'application/json'}));
      a.download='xeen '+pageName().toLowerCase()+'.rabsave';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);},
    fromFile:async f=>{if(!side)throw new Error('Choose your game files first.');if(f.size>8e6)throw new Error('That file is too big to be a Xeen save.');
      const t=await f.text();let d;try{d=JSON.parse(t);}catch(e){throw new Error('That file is not a saved game.');}
      if(!d||typeof d!=='object'||!d.plays)throw new Error('That file is not a World of Xeen save.');
      const k=saveKey();try{localStorage.setItem('xeenlab-backup:'+advOf(side.key)+':before-import',localStorage.getItem(k)||'');localStorage.setItem(k,t);}catch(e){throw new Error('This browser would not keep it.');}
      toast('The save is in place. Reload the page and choose your files to carry on from it; the game you had is kept as a backup.');}},
  ownMenu:()=>showSettings(),
  leave:()=>location.reload(),
});
})();
