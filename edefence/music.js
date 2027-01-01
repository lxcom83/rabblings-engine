/* Earth Defence music: two remixes by TheFnotte, used with his permission (see edefence/music/CREDITS.txt and CREDITS.md).
   RabEDMusic.scene('menu'|'globe'|'air') picks the track; .on (kept on this device) turns music on or off.
   Browsers only start sound after a tap or key press, so a track asked for before then waits for the first one. */
(function(root){'use strict';
const BASE=(document.currentScript&&document.currentScript.src||'').replace(/[^/]*$/,'')+'music/';
const TRACKS={menu:'fnotte-theme-metal-deux.ogg',globe:'fnotte-theme-metal-deux.ogg',air:'fnotte-interceptor-metal-2.ogg'};
const VOL=0.5,FADE=0.8;let on=true,want=null,cur=null,curName=null,store=null;const els=new Map();let held=false,stopped=[];
function el(name){if(!els.has(name)){const a=new Audio(BASE+name);a.loop=true;a.preload='none';a.volume=0;els.set(name,a);}return els.get(name);}
function fade(a,to,done){const from=a.volume,t0=performance.now();(function step(){const k=Math.min(1,(performance.now()-t0)/(FADE*1000));a.volume=from+(to-from)*k;if(k<1)requestAnimationFrame(step);else if(done)done();})();}
function apply(){const name=on&&want?TRACKS[want]:null;if(name===curName)return;const old=cur;
  if(old)fade(old,0,()=>{if(old!==cur)old.pause();});cur=null;curName=name;if(!name)return;
  const a=el(name);cur=a;a.volume=0;if(held){stopped.push(a);return;}const p=a.play();if(p&&p.catch)p.catch(()=>{curName=null;cur=null;});fade(a,VOL);}
function wake(){if(want&&on&&!curName)apply();}
root.addEventListener('pointerdown',wake,true);root.addEventListener('keydown',wake,true);
root.RabEDMusic={
  keep(s){store=s;const v=s&&s.get('music');if(v===false)on=false;},
  scene(s){want=s;apply();},
  /* the Rabblings menu holds the music where it is */
  hold(v){if(!!v===held)return;held=!!v;if(held){stopped=[...els.values()].filter(a=>!a.paused);for(const a of stopped)a.pause();}
    else{for(const a of stopped){const p=a.play();if(p&&p.catch)p.catch(()=>{});}stopped=[];}},
  get on(){return on;},set on(v){on=!!v;if(store)store.set('music',on);apply();},
  get playing(){return cur&&!cur.paused?curName:null;}};
})(window);
