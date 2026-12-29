/* Rabblings Engine, shared by the submarine games: aircraft over the sea, hunting a submarine. Our own code and our
   own rules (marked so in each game's ruleset): a patrol flown about a point, the boat seen on the surface by eye (and
   by its wake), an attack run and a stick of depth charges or bombs dropped across it, then home. A game gives each
   aircraft's figures from its own tables (Aces of the Deep: PLANE.DAT's speed, ceiling, range and load).

     RabSeaAir.plane(spec, {x, z, alt, heading, seed}) -> plane   spec {name, kmh, charges, sight (m by day)}
       plane.step(dt, boat, env, world)   env {light, vis, sea, mods {sight, airRadar}}; world {charges, events, R}
       plane: {x, z, alt, heading, speed (m/s), mode: 'patrol' | 'run' | 'home' | 'down', left (charges), gone} */
(function(root){
'use strict';
const TAU=Math.PI*2;
const angDiff=(a,b)=>{let d=(a-b)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
let NEXT=1;
function plane(spec,o){o=o||{};const P={id:'a'+(NEXT++),spec,name:spec.name||'Aircraft',x:o.x||0,z:o.z||0,alt:o.alt||450,heading:o.heading||0,speed:Math.max(60,(spec.kmh||300)/3.6*.7),
    mode:'patrol',left:spec.charges===undefined?4:spec.charges,cx:o.x||0,cz:o.z||0,t:0,fuel:o.time||1800,gone:false,
    step(dt,b,env,W){if(P.gone)return P;P.t+=dt;P.fuel-=dt;const L=env.light===undefined?1:env.light,vis=env.vis===undefined?1:env.vis;
      const dx=b.x-P.x,dz=b.z-P.z,d=Math.hypot(dx,dz),toB=Math.atan2(dx,-dz);
      /* (ours) a surfaced boat is seen 9 km off by day in clear weather, 1.5 km on a dark night, her wake a little further */
      const M=env.mods||{},eye=(1500+7500*L)*vis*(b.surfaced?1:b.depth<b.spec.draft+9?.35:0)*(1+.4*(b.wake?b.wake():0))*(M.sight===undefined?1:M.sight);
      const see=M.airRadar>0&&b.surfaced?Math.max(eye,M.airRadar*(1-.3*(env.sea||0))):eye;   /* env.mods.airRadar: a game's aircraft radar by the part of the war (m) */
      if(P.mode==='patrol'){P.heading=(P.heading+dt*.12)%TAU;if(d<see&&P.left>0){P.mode='run';W.events.push({type:'aircraft',id:P.id,x:P.x,z:P.z});if(!W.quietContacts)W.alert=true;}if(P.fuel<=0)P.mode='home';}
      if(P.mode==='run'){P.heading+=Math.max(-dt*.5,Math.min(dt*.5,angDiff(toB,P.heading)));P.alt=Math.max(60,P.alt-dt*12);
        if(d<P.speed*1.2&&Math.abs(angDiff(toB,P.heading))<.6){const n=Math.min(P.left,spec.stick||4);for(let k=0;k<n;k++){const off=(k-(n-1)/2)*25;
            W.charges.push({x:P.x+Math.sin(P.heading)*(30+off),z:P.z-Math.cos(P.heading)*(30+off),y:0,set:Math.max(8,Math.min(25,b.depth+2)),t:0,air:true,by:P.id});}
          P.left-=n;W.events.push({type:'air attack',id:P.id,x:P.x,z:P.z});W.alert=true;P.mode=P.left>0?'patrol':'home';P.cx=b.x;P.cz=b.z;}
        else if(d>see*1.5&&!b.surfaced)P.mode='patrol';}
      if(P.mode==='home'){if(P.t>P.fuel+3600||Math.hypot(P.x-P.cx,P.z-P.cz)>20000)P.gone=true;}
      P.x+=Math.sin(P.heading)*P.speed*dt;P.z-=Math.cos(P.heading)*P.speed*dt;return P;}};
  return P;}
const api={plane};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabSeaAir=api;
})(typeof window!=='undefined'?window:globalThis);
