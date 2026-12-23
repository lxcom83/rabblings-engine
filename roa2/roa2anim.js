/* Star Trail battle animations: fighters walk their path square by square, swing, flinch when hit and fall, using the
   game's own figure sequences (ACE): walking 22/24/26/28, attack 71/73/75/77 (or 111-117), hit 30-36, dying 38, by
   facing. The battle engine (roa2battle.js) has already worked out what happened and left events in b.ev; this plays
   them back in order while the picture shows the fighters where they were, then hands back to the real state.

   Speed (Options): normal, fast (1.6x, the Rabblings default), faster (2.5x) or off. With Rabblings combat on, a hit
   also shows its damage rising from the target. */
(function(){
'use strict';
const S=()=>ROA2BATTLE;
const A={busy:false,vis:new Map(),focus:null,pops:[],raf:0};
const speed=()=>{const v=SET.aspeed||(SET.fight==='r'?'fast':'normal');return v==='off'?0:v==='faster'?2.5:v==='fast'?1.6:1;};
const faceOf=(dc,dr)=>Math.abs(dc)>=Math.abs(dr)?(dc>0?1:3):(dr>0?2:0);
// where everyone stands before an action
function snap(b){if(!A.busy&&b.ev&&b.ev.length>500)b.ev.splice(0,b.ev.length-80);   // keep the newest for the log
  const m=new Map();for(const u of b.units)m.set(u.id,{c:u.column,r:u.row,facing:u.facing||0,alive:S().alive(b,u)});return {m,from:(b.ev||[]).length};}
const seqId=(kind,f)=>kind==='walk'?22+2*f:kind==='attack'?71+2*f:kind==='attack2'?111+2*f:kind==='hit'?30+2*f:kind==='die'?38:null;
function pick(set,kind,f){if(!set)return null;let q=set.find(x=>x.id===seqId(kind,f));if(!q&&kind==='attack')q=set.find(x=>x.id===seqId('attack2',f));return q||null;}
// what the picture should show for a fighter right now: {c,r,facing,alive,sq,frame} or null for "as they are"
function visual(u){return A.busy?A.vis.get(u.id)||null:null;}
// play everything that happened since the snapshot
function run(b,sn){if(!b||!b.ev||!sn)return;const evs=b.ev.slice(sn.from),sp=speed();
  if(!evs.length||!sp){A.vis.clear();return;}
  A.vis=new Map();for(const [id,v] of sn.m)A.vis.set(id,{...v,sq:null,frame:0});
  const unit=id=>b.units.find(x=>x.id===id);
  const steps=[];   // each: {dur, at(t 0..1)}
  for(const e of evs){const u=unit(e.id),v=A.vis.get(e.id);if(!u||!v)continue;const set=figures(u.figure);
    if(e.k==='move'){const path=e.path;const per=170/sp;
      steps.push({dur:per*(path.length-1),who:u,at(t){const k=Math.min(path.length-1.0001,t*(path.length-1)),i=Math.floor(k),f=k-i,a=path[i],z=path[i+1];
        const face=faceOf(z[0]-a[0],z[1]-a[1]),q=pick(set,'walk',face);v.c=a[0]+(z[0]-a[0])*f;v.r=a[1]+(z[1]-a[1])*f;v.facing=face;v.sq=q;
        v.frame=q?Math.floor((k*2)%q.frames.length):0;},end(){const z=path[path.length-1];v.c=z[0];v.r=z[1];v.sq=null;}});}
    else if(e.k==='blow'||e.k==='shot'||e.k==='cast'){const t=unit(e.tid),tv=t&&A.vis.get(e.tid),tset=t&&figures(t.figure);
      const face=t?faceOf(t.column-v.c,t.row-v.r):v.facing,q=pick(set,e.k==='shot'?'attack2':'attack',face);const dur=(e.k==='cast'?620:520)/sp;let popped=false;
      steps.push({dur,who:u,at(x){v.facing=face;v.sq=q;v.frame=q?Math.min(q.frames.length-1,Math.floor(x*q.frames.length)):0;
          if(tv&&x>.55&&(e.dmg>0||e.heal>0)){const hf=tv.facing||0,hq=e.heal>0?null:pick(tset,'hit',hf);tv.sq=hq;tv.frame=hq?Math.min(hq.frames.length-1,Math.floor((x-.55)/.45*hq.frames.length)):0;
            if(!popped){popped=true;if(SET.fight==='r')A.pops.push({c:tv.c,r:tv.r,text:e.heal>0?'+'+e.heal:'-'+e.dmg,col:e.heal>0?'#7fe08a':'#ffd34a',t0:performance.now()});}}
          if(tv&&x>.55&&!e.dmg&&!e.heal&&!popped&&SET.fight==='r'&&e.k==='blow'){popped=true;A.pops.push({c:tv.c,r:tv.r,text:e.res==='parry'?'parried':'miss',col:'#e1cda5',t0:performance.now()});}},
        end(){v.sq=null;if(tv)tv.sq=null;}});}
    else if(e.k==='die'){const q=pick(set,'die',0);const dur=q?Math.max(300,q.frames.length*70)/sp:200/sp;
      steps.push({dur,who:u,at(x){v.sq=q;v.frame=q?Math.min(q.frames.length-1,Math.floor(x*q.frames.length)):0;},end(){v.sq=null;v.alive=false;}});}}
  if(!steps.length){A.vis.clear();return;}
  cancelAnimationFrame(A.raf);A.busy=true;let i=0,t0=performance.now();A.focus=steps[0].who;
  const hud=()=>{if(window.ROA2HUD)ROA2HUD.refresh();};hud();
  const tick=()=>{const now=performance.now(),st=steps[i];let x=(now-t0)/Math.max(1,st.dur);
    if(x>=1){st.at(1);st.end();i++;t0=now;if(i>=steps.length){A.busy=false;A.vis.clear();A.focus=null;drawBattle();return;}const was=A.focus;A.focus=steps[i].who;if((was&&was.side)!==A.focus.side)hud();x=0;}
    else st.at(x);
    BV.want=bvTarget();const dx=BV.want.x-BV.cam.x,dy=BV.want.y-BV.cam.y;BV.cam.x+=dx*.3;BV.cam.y+=dy*.3;
    drawBattleFrame();A.raf=requestAnimationFrame(tick);};
  tick();}
// damage numbers rising from the target (Rabblings combat), drawn by the battle picture each frame
function drawPops(bx,W,Z){const now=performance.now();A.pops=A.pops.filter(p=>now-p.t0<1100);
  for(const p of A.pops){const k=(now-p.t0)/1100,q=W(p.c,p.r);bx.globalAlpha=1-k*k;bx.font='bold '+(7*Z)+'px system-ui,sans-serif';bx.textAlign='center';
    bx.lineWidth=2*Z/1.5;bx.strokeStyle='#1a0f06';bx.strokeText(p.text,q.x,q.y-30*Z-k*14*Z);bx.fillStyle=p.col;bx.fillText(p.text,q.x,q.y-30*Z-k*14*Z);}
  bx.globalAlpha=1;bx.textAlign='start';
  if(A.pops.length&&!A.busy){cancelAnimationFrame(A.popRaf);A.popRaf=requestAnimationFrame(()=>{if(battle)drawBattleFrame();});}}
window.ROA2ANIM={snap,run,visual,drawPops,get busy(){return A.busy;},get focus(){return A.focus;},stop(){cancelAnimationFrame(A.raf);A.busy=false;A.vis.clear();A.focus=null;}};
})();
