/* Star Trail battle animations: fighters walk their path square by square, swing, flinch when hit and fall, using the
   game's own figure films (roa2battle.js, pose, says which). The battle engine (roa2battle.js) has already worked out what happened and left events in b.ev; this plays
   them back in order while the picture shows the fighters where they were, then hands back to the real state.

   Speed (the Rabblings menu, and the battle's own Speed button): slow (0.65x), normal, fast (1.6x), faster (2.5x) or off. With Rabblings combat on, a hit
   also shows its damage rising from the target. */
(function(){
'use strict';
const S=()=>ROA2BATTLE;
const A={busy:false,vis:new Map(),focus:null,pops:[],raf:0};
const speed=()=>{const v=SET.aspeed||'normal';return v==='off'?0:v==='faster'?2.5:v==='fast'?1.6:v==='slow'?.65:1;};
const BREATH=380;   /* between one fighter's turn and the next, so that who does what can be followed (ours) */
const faceOf=(dc,dr)=>S().faceOf(dc,dr);
// where everyone stands before an action
function snap(b){if(!A.busy&&b.ev&&b.ev.length>500)b.ev.splice(0,b.ev.length-80);   // keep the newest for the log
  const m=new Map();for(const u of b.units)m.set(u.id,{c:u.column,r:u.row,facing:u.facing||0,alive:S().alive(b,u)});return {m,from:(b.ev||[]).length};}
// a path walked in the original's films: [{sq, from square, squares, facing, frames}], and the picture at frame k of all
function gait(set,u,path){let n=0;const legs=S().strides(path).map(([i,m,f])=>{const q=S().pose(set,u,m===2?'walk':'step',f),k=q?q.frames.length:3*m,o={q,a:path[i],m,f,at:n,k};n+=k;return o;});return {n,legs};}
function stride(v,G,k){k=Math.max(0,Math.min(G.n-1,Math.floor(k)));const l=G.legs.find(l=>k<l.at+l.k),i=k-l.at,D=S().FACE[l.f],w=(i+.5)/l.k*l.m;v.c=l.a[0];v.r=l.a[1];v.facing=l.f;v.sq=l.q;v.frame=i;v.go=[D[0]*w,D[1]*w];}
// what the picture should show for a fighter right now: {c,r,facing,alive,sq,frame} or null for "as they are"
function visual(u){return A.busy?A.vis.get(u.id)||null:null;}
// play everything that happened since the snapshot
function run(b,sn){if(!b||!b.ev||!sn)return;const evs=b.ev.slice(sn.from),sp=speed();
  if(!evs.length||!sp){A.vis.clear();return;}
  A.vis=new Map();for(const [id,v] of sn.m)A.vis.set(id,{...v,sq:null,frame:0});
  const unit=id=>b.units.find(x=>x.id===id);
  const arena=window.ROA2ARENA&&ROA2ARENA.on();
  const steps=arena?ROA2ARENA.steps(b,evs,{vis:A.vis,gait,stride}):[];   // each: {dur, at(t 0..1)}; the original's own screen brings its own
  if(!arena)for(const e of evs){const u=unit(e.id),v=A.vis.get(e.id);if(!u||!v)continue;const set=figures(u.figure);
    if(e.k==='move'){const path=e.path,G=gait(set,u,path);const per=170/sp;
      steps.push({dur:per*(path.length-1),who:u,at(t){stride(v,G,t*G.n);},end(){const z=path[path.length-1];v.c=z[0];v.r=z[1];v.sq=null;v.go=null;}});}
    else if(e.k==='blow'||e.k==='shot'||e.k==='cast'){const t=unit(e.tid),tv=t&&A.vis.get(e.tid),tset=t&&figures(t.figure);
      const face=t&&t!==u?faceOf(t.column-v.c,t.row-v.r):v.facing,q=S().pose(set,u,e.k==='shot'?'shot':e.k==='cast'?'cast':'swing',face);const dur=(e.k==='cast'?620:520)/sp;let popped=false,hurtSelf=false;
      // whoever is struck at turns to the attacker and tries to parry; magic makes its target glow
      const back=e.k==='blow'&&tv?faceOf(v.c-tv.c,v.r-tv.r):0,tq=!tv||t===u?null:e.k==='cast'?(e.dmg>0?S().pose(tset,t,'magic',tv.facing):null):e.k==='blow'&&e.dice&&e.dice.pa!=null?S().pose(tset,t,'parry',back):null;
      steps.push({dur,who:u,at(x){v.facing=face;v.sq=q;v.frame=q?Math.min(q.frames.length-1,Math.floor(x*q.frames.length)):0;
          if(tq){const y=e.k==='blow'?x:(x-.55)/.45;if(y>=0){if(e.k==='blow')tv.facing=back;tv.sq=tq;tv.frame=Math.min(tq.frames.length-1,Math.floor(y*tq.frames.length));}}
          if(x>.55&&e.self>0&&!hurtSelf){hurtSelf=true;if(SET.fight==='r')A.pops.push({c:v.c,r:v.r,text:'-'+e.self,col:'#ff8a6a',t0:performance.now()});}
          if(tv&&x>.55&&(e.dmg>0||e.heal>0)&&!popped){popped=true;if(SET.fight==='r')A.pops.push({c:tv.c,r:tv.r,text:e.heal>0?'+'+e.heal:'-'+e.dmg,col:e.heal>0?'#7fe08a':'#ffd34a',t0:performance.now()});}
          if(tv&&x>.55&&!e.dmg&&!e.heal&&!popped&&SET.fight==='r'&&e.k==='blow'){popped=true;A.pops.push({c:tv.c,r:tv.r,text:e.res==='parry'?'parried':e.res==='fumble'?'fumble':'miss',col:'#e1cda5',t0:performance.now()});}},
        end(){v.sq=null;if(tv)tv.sq=null;}});}
    else if(e.k==='die'){const q=S().pose(set,u,'fall');const dur=q?Math.max(300,q.frames.length*70)/sp:200/sp;
      steps.push({dur,who:u,same:true,at(x){v.sq=q;v.frame=q?Math.min(q.frames.length-1,Math.floor(x*q.frames.length)):0;},end(){v.sq=null;v.alive=false;}});}}
  if(!arena)for(let i=steps.length-1;i>0;i--)if(steps[i].who!==steps[i-1].who&&!steps[i].same)steps.splice(i,0,{dur:BREATH/sp,who:steps[i].who,at(){},end(){}});
  if(!steps.length){A.vis.clear();return;}
  cancelAnimationFrame(A.raf);A.busy=true;let i=0,t0=performance.now(),x0=0;   // x0: how far the step is; the speed may change while it plays
  A.focus=steps[0].who;
  const hud=()=>{if(window.ROA2HUD)ROA2HUD.refresh();};hud();
  const tick=()=>{try{tock();}catch(e){console.error('battle film',e);A.busy=false;A.vis.clear();A.focus=null;drawBattle();}};
  const tock=()=>{const now=performance.now(),st=steps[i],q=speed();x0=q?x0+(now-t0)*q/sp/Math.max(1,st.dur):1;t0=now;let x=x0;
    if(x>=1){st.at(1);st.end();i++;x0=0;if(i>=steps.length){A.busy=false;A.vis.clear();A.focus=null;drawBattle();return;}const was=A.focus;A.focus=steps[i].who;if((was&&was.side)!==A.focus.side)hud();x=0;}
    else st.at(x);
    BV.want=bvTarget();const dx=BV.want.x-BV.cam.x,dy=BV.want.y-BV.cam.y;BV.cam.x+=dx*.3;BV.cam.y+=dy*.3;
    drawBattleFrame();A.raf=requestAnimationFrame(tick);};
  tick();}
// damage numbers rising from the target (Rabblings combat), drawn by the battle picture each frame
function drawPops(bx,W,Z){const now=performance.now();const long=1100/Math.min(1,speed()||1);A.pops=A.pops.filter(p=>now-p.t0<long);
  for(const p of A.pops){const k=(now-p.t0)/long,q=W(p.c,p.r);bx.globalAlpha=1-k*k;bx.font='bold '+(7*Z)+'px system-ui,sans-serif';bx.textAlign='center';
    bx.lineWidth=2*Z/1.5;bx.strokeStyle='#1a0f06';bx.strokeText(p.text,q.x,q.y-30*Z-k*14*Z);bx.fillStyle=p.col;bx.fillText(p.text,q.x,q.y-30*Z-k*14*Z);}
  bx.globalAlpha=1;bx.textAlign='start';
  if(A.pops.length&&!A.busy){cancelAnimationFrame(A.popRaf);A.popRaf=requestAnimationFrame(()=>{if(battle)drawBattleFrame();});}}
window.ROA2ANIM={snap,run,visual,drawPops,get busy(){return A.busy;},get focus(){return A.focus;},stop(){cancelAnimationFrame(A.raf);A.busy=false;A.vis.clear();A.focus=null;}};
})();
