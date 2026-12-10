/* Rabblings UI skins: shared interface art (icons, touch buttons, frames, panels), kept apart from
   any one game so every game, and later mods, can use or swap it.
   Skins live in ui/skins/<name>/: bronze (painted bronze and iron, the default) and pixel (Classic look).
   pieces.json in each skin lists what it has.

   Give any button a picture with data-icon="group/name", for example data-icon="touch/turn-left",
   then call RabSkin.apply(). The button's text stays as its tooltip; add data-icon-text to keep the
   text showing beside the picture. If a picture is missing, the button keeps its text. */
(function(){
'use strict';
const me=document.currentScript&&document.currentScript.src;
const base=me?me.replace(/skin\.js(\?.*)?$/,''):'../ui/';
let skin='bronze';
const ext={bronze:'.webp',pixel:'.png'};
const RabSkin={
 get name(){return skin;},
 use(name){skin=name;},
 url(group,name){return base+'skins/'+skin+'/'+(skin==='pixel'?'':group+'/')+name+(ext[skin]||'.png');},
 img(group,name,alt){const i=new Image();i.src=RabSkin.url(group,name);i.alt=alt||'';i.draggable=false;i.className='rabicon';return i;},
 apply(root){
  for(const b of (root||document).querySelectorAll('[data-icon]')){
   if(b.querySelector(':scope>img.rabicon'))continue;
   const [g,n]=b.dataset.icon.split('/'),text=b.textContent.trim(),keep=b.hasAttribute('data-icon-text');
   const i=RabSkin.img(g,n,text);
   if(!b.title&&text)b.title=text;
   i.onerror=()=>{i.remove();if(!keep)b.textContent=text;};
   if(!keep){b.textContent='';b.appendChild(i);}else b.insertBefore(i,b.firstChild);
   b.classList.add('rabicon-btn');}
 }};
window.RabSkin=RabSkin;
})();
