/* Rabblings engine: a finger (or a pen) on a game that was made for a mouse with two buttons. Shared; our own code.
   Out in the world a finger held down is one button (walk there, say) and a short tap is the other (use, strike); a second finger's tap presses the other one
   while the first goes on holding. In menus and talks the finger is simply the left button, at once. A real mouse is not touched: its events are left alone.
     const F=RabFinger.create({el, at(event) -> {x, y}, put({x, y, buttons}), out() -> true while the finger should hold and tap (the world, not a menu),
                               hold: 2, tap: 1       which buttons (1 left, 2 right): held and tapped
                               after: 150, far: 12   ms or dots before a press counts as held;   lasts: 90   ms a tap stays down})
     F.drop()      lets go of everything (the game is paused);   F.busy    a finger is down */
(function(root){
'use strict';
function create(o){const hold=o.hold||2,tap=o.tap||1,after=o.after||150,far=o.far||12,lasts=o.lasts||90,set=o.later||((f,ms)=>root.setTimeout(f,ms)),clear=o.never||(h=>root.clearTimeout(h)),on=new Map();let held=0,pressed=0,last={x:0,y:0},wait=null,up=null;
  const put=p=>{if(p)last=p;o.put({x:last.x,y:last.y,buttons:held|pressed});},mouse=e=>e.pointerType==='mouse'||!e.pointerType;
  const tapAt=p=>{pressed=tap;put(held?null:p);if(up)clear(up);up=set(()=>{up=null;pressed=0;put();},lasts);};
  function down(e){if(mouse(e))return;const p=o.at(e),f={id:e.pointerId,cx:e.clientX,cy:e.clientY,kind:'menu'};on.set(f.id,f);try{o.el.setPointerCapture(f.id);}catch(x){}
    if(!o.out()){held=tap;put(p);return;}
    f.kind=[...on.values()].some(q=>q!==f&&q.kind==='hold')?'second':'new';if(f.kind==='second')return;if(wait)clear(wait);wait=set(()=>{wait=null;if(f.kind==='new'&&on.has(f.id)){f.kind='hold';held=hold;put();}},after);last=p;o.put({x:p.x,y:p.y,buttons:held|pressed});}
  function move(e){const f=on.get(e.pointerId);if(!f)return;if(f.kind==='second')return;const p=o.at(e);if(f.kind==='new'){if(Math.hypot(e.clientX-f.cx,e.clientY-f.cy)<far)return;if(wait)clear(wait);wait=null;f.kind='hold';held=hold;}put(p);}
  function end(e,off){const f=on.get(e.pointerId);if(!f)return;on.delete(e.pointerId);if(f.kind==='menu'){held=0;put(off?null:o.at(e));}else if(f.kind==='hold'){held=0;put();}else{if(f.kind==='new'&&wait){clear(wait);wait=null;}if(!off)tapAt(o.at(e));}}
  o.el.addEventListener('pointerdown',down);o.el.addEventListener('pointermove',move);o.el.addEventListener('pointerup',e=>end(e));o.el.addEventListener('pointercancel',e=>end(e,true));
  return {drop(){if(wait)clear(wait);if(up)clear(up);wait=up=null;on.clear();held=pressed=0;put();},get busy(){return on.size>0;}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFinger=api;
})(typeof window!=='undefined'?window:globalThis);
