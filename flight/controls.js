/* Rabblings Engine, shared by the flight games: the stick, rudder, throttle and trigger from keys, a gamepad and touch,
   and Free move. Our own code, taken out of the Red Baron page so a second flight game can use the same controls.

     RabFlyControls.create({stick, throttle, fire, up, down}) -> {
       input(dt) -> {pitch, roll, yaw, throttle}   -1..1 each (pull back is up), throttle 0..1
       firing()                                    Space, left Ctrl, the Fire button or a gamepad's first button
       free(dt, plane, groundAt)                   Free move: the plane moved like a camera, no flying and no crashing
       aim(plane)                                  begin Free move from the way the plane points
       keys, throttle (get, set), look(dx, dy)     the keys held; the throttle; turn the Free-move view (mouse drag)
     }
     the elements are optional: stick (an area to drag on), throttle (a range input 0..100), fire, up, down (buttons)
   Keys: arrows or W A S D the stick, Q E the rudder, + and - (or PageUp, PageDown) the throttle, 1 to 9 and 0 set it.
   Gamepad: left stick, right stick's x the rudder, the triggers the throttle. A joystick or stick and throttle set: as the
   player set it up in the Stick panel (ui/sticks.js), when that is loaded; without it only a standard gamepad is read.
   Its other buttons (view, pause, menus) press the game's keys: RabSticks.keys() in each game. docs/CONTROLLERS.md. Free move: W S forward and back, A D turn,
   E or Space up, Q down, Shift faster. */
(function(root){
'use strict';
function create(o){o=o||{};const keys={},touch={x:0,y:0,on:false};let lastLever=null,thr=.8,fireHeld=false,upHeld=0,yawF=0,pitchF=0;
  const k=c=>keys[c]?1:0,T=()=>root.THREE;
  if(typeof addEventListener!=='undefined'){addEventListener('keydown',e=>{keys[e.code]=true;if(/^Digit[0-9]$/.test(e.code)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){const n=+e.code.slice(5);thr=n===0?1:n/10;}});addEventListener('keyup',e=>{keys[e.code]=false;});addEventListener('blur',()=>{for(const c in keys)keys[c]=false;});}
  if(o.stick){const st=o.stick;st.addEventListener('pointerdown',e=>{touch.on=true;st.setPointerCapture(e.pointerId);touch.cx=e.clientX;touch.cy=e.clientY;});
    st.addEventListener('pointermove',e=>{if(!touch.on)return;touch.x=Math.max(-1,Math.min(1,(e.clientX-touch.cx)/70));touch.y=Math.max(-1,Math.min(1,(e.clientY-touch.cy)/70));});
    const end=()=>{touch.on=false;touch.x=touch.y=0;};st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);}
  if(o.throttle)o.throttle.addEventListener('input',()=>{thr=+o.throttle.value/100;});
  const hold=(b,down,up)=>{if(!b)return;b.addEventListener('pointerdown',e=>{down();e.preventDefault();});for(const ev of ['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,up);};
  hold(o.fire,()=>{fireHeld=true;},()=>{fireHeld=false;});hold(o.up,()=>{upHeld=1;},()=>{upHeld=0;});hold(o.down,()=>{upHeld=-1;},()=>{upHeld=0;});
  const pads=()=>typeof navigator!=='undefined'&&navigator.getGamepads?navigator.getGamepads():[];
  function input(dt){let pitch=(k('ArrowDown')+k('KeyS'))-(k('ArrowUp')+k('KeyW')),roll=(k('ArrowRight')+k('KeyD'))-(k('ArrowLeft')+k('KeyA')),yaw=k('KeyQ')-k('KeyE');
    if(k('Equal')||k('NumpadAdd')||k('PageUp'))thr=Math.min(1,thr+dt*.5);if(k('Minus')||k('NumpadSubtract')||k('PageDown'))thr=Math.max(0,thr-dt*.5);
    if(root.RabSticks){const J=root.RabSticks.read();if(J.pad){roll+=J.roll;pitch+=J.pitch;yaw-=J.yaw;   /* ui/sticks.js: the player's own setup for this stick; a flight stick's levers are read there only */
        if(J.throttle!==null&&J.throttle!==undefined){if(J.throttle!==lastLever){thr=J.throttle;lastLever=J.throttle;}}   /* a throttle lever sets it; keys can still change it until the lever moves */
        else if(J.thrRate)thr=Math.max(0,Math.min(1,thr+dt*.6*J.thrRate));}}   /* a gamepad's triggers: RT up, LT down */
    else for(const p of pads()){if(!p||p.mapping!=='standard')continue;const dz=v=>Math.abs(v)<.12?0:v;roll+=dz(p.axes[0]||0);pitch+=dz(p.axes[1]||0);yaw-=dz(p.axes[2]||0);   /* without the Stick setup only a standard gamepad is read: another device's axes mean nothing known */
      if(p.buttons[7]&&p.buttons[7].value>.05)thr=Math.min(1,thr+dt*.6*p.buttons[7].value);if(p.buttons[6]&&p.buttons[6].value>.05)thr=Math.max(0,thr-dt*.6*p.buttons[6].value);}
    if(touch.on){roll+=touch.x;pitch+=touch.y;}
    if(o.throttle&&Math.round(thr*100)!==+o.throttle.value)o.throttle.value=Math.round(thr*100);
    const c=v=>Math.max(-1,Math.min(1,v)),res={pitch:c(pitch),roll:c(roll),yaw:c(yaw),throttle:thr};if(root.RabInputDebug&&root.RabInputDebug.isOn())root.RabInputDebug.final(res,'flight');return res;}
  const firing=()=>{if(keys.Space||keys.ControlLeft||fireHeld)return true;if(root.RabSticks)return root.RabSticks.read().fire;for(const p of pads())if(p&&p.mapping==='standard'&&p.buttons[0]&&p.buttons[0].pressed)return true;return false;};
  function aim(plane){const e=new (T().Euler)().setFromQuaternion(plane.quat,'YXZ');yawF=e.y;pitchF=0;}
  function free(dt,plane,groundAt){input(dt);const fast=(keys.ShiftLeft||keys.ShiftRight)?6:1;let fw=(k('KeyW')+k('ArrowUp'))-(k('KeyS')+k('ArrowDown')),turn=(k('KeyA')+k('ArrowLeft'))-(k('KeyD')+k('ArrowRight')),up=(k('KeyE')+k('Space'))-k('KeyQ')+upHeld;
    if(touch.on){fw-=touch.y;turn-=touch.x;}const sp=(40+thr*260)*fast;yawF+=turn*1.2*dt;
    plane.pos.x+=-Math.sin(yawF)*fw*sp*dt;plane.pos.z+=-Math.cos(yawF)*fw*sp*dt;plane.pos.y+=up*sp*.6*dt;const g=(groundAt?groundAt(plane.pos.x,plane.pos.z):0)+3;if(plane.pos.y<g)plane.pos.y=g;
    plane.quat.setFromEuler(new (T().Euler)(pitchF,yawF,0,'YXZ'));plane.speed=Math.abs(fw)*sp;plane.throttle=0;}
  return {input,firing,free,aim,keys,look(dx,dy){yawF-=dx*.004;pitchF=Math.max(-1.4,Math.min(1.4,pitchF-dy*.004));},get throttle(){return thr;},set throttle(v){thr=Math.max(0,Math.min(1,v));}};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFlyControls=api;
})(typeof window!=='undefined'?window:globalThis);
