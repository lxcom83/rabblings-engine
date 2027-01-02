/* Rabblings engine: MechWarrior 2, a mission's objectives (game: read from how the DOS program runs them).
   Every star has its own list. Once a second each entry is looked at in order: it waits until the entries it needs are
   settled, then runs until its condition holds, its time runs out or it fails. The player's star wins the mission when
   every mandatory entry is done, and loses it when one has failed. Other stars' results are kept but never end the
   player's mission; a star with no mandatory entry neither wins nor loses by its list.
     const O = MWOBJ.create(world, {star, look, tell});  O.tick(seconds)
   look answers questions about the fight: destroyed(t), inspected(t), near(star, t, metres) for a target t. */
(function(root){
'use strict';
const WAIT=0,RUN=3,DONE=5,FAILED=6,LOST=8;
const KIND={DESTROY:2,PROTECT:4,INSPECT:8,DROP:0x10,INSPECT_ALL:0x20,REACH:0x100,TIMER:0x200,BLOW_UP:0x1000,LEAVE:0x2000,WIN:0x10000,LOSE:0x20000,SHOW:0x40000,FAIL:0x80000,COMPLETE:0x100000,/* Ghost Bear's Legacy: a whole star's list, or one entry, starts over */AFRESH:0x200000,AGAIN:0x400000};
const TIMED=new Set([0,0x200,0x400,0x800]);
/* a building says in its mask which kinds of order count it: 2 destroy, 4 protect, 8 inspect (game: the data). An order over
   a file where nothing carries its bit counts everything that can be destroyed there (ours). */
const BIT={1:2,2:2,4:4,8:8,0x20:8};
function counted(list,kind){const bit=BIT[kind];if(!bit)return list;const some=list.filter(t=>t.type!=='thing'||t.t.mask&bit);if(some.some(t=>t.type!=='nav'))return some;return list.filter(t=>t.type!=='thing'||t.t.hits>0);}
/* an objective names a world file: its targets are the mechs, things and places that file brought in */
function targets(world,file){if(!file)return [];const has=x=>x.from&&x.from.includes(file),out=[];
  world.mechs.forEach((m,i)=>{if(has(m))out.push({type:'mech',i,m});});world.targets.forEach((t,i)=>{if(has(t))out.push({type:'thing',i,t});});world.navs.forEach((n,i)=>{if(has(n))out.push({type:'nav',i,n});});return out;}
function create(world,o){const mine=o.star||0,look=o.look,tell=o.tell||(()=>{});let now=0,last=-1;
  const stars=world.orders.map((d,no)=>d&&{no,time:d.time,won:d.won,lost:d.lost,state:0,ended:0,current:-1,list:d.list.map((e,i)=>({...e,i,state:WAIT,began:-1,ended:-1,shown:e.visible,targets:counted(targets(world,e.target),e.kind)}))});
  const find=(s,i)=>stars[s]&&stars[s].list[i]||null;
  const met=n=>{const e=find(n.star,n.no);if(!e)return false;return n.when==='S'?e.state===DONE:n.when==='F'?e.state===FAILED:e.state===DONE||e.state===FAILED;};
  function ready(e){if(e.kind===KIND.DROP||!e.needs.length)return true;return e.all?e.needs.every(met):e.needs.some(met);}
  function settle(S,e,state){if(e.state===state)return;e.state=state;e.ended=now;if(S.no===mine)tell(state===DONE?'done':'failed',e);}
  function step(S,e){if(e.state===DONE||e.state===FAILED||e.state===LOST)return;if(!ready(e)){e.state=WAIT;return;}
    if(e.began<0)e.began=now;e.state=RUN;const T=e.targets,up=e.time>=0&&now-e.began>e.time;let ok=true;
    const act=()=>{const x=find(e.star,e.no);if(x&&x.state!==DONE&&x.state!==FAILED)return x;return null;};
    switch(e.kind){
      case 1:case 2:ok=T.every(t=>t.type!=='nav'&&look.destroyed(t));break;
      case 4:{const none=T.every(t=>t.type==='nav'||!look.destroyed(t));if(up)settle(S,e,none?DONE:FAILED);else if(!none)settle(S,e,S.no===mine?FAILED:LOST);return;}
      case 8:case 0x20:/* one gone before it was looked at leaves this open for good (game) */
        ok=T.every(t=>look.inspected(t,S.no));if(e.kind===0x20)ok=ok&&S.list.every(x=>x===e||!x.mandatory||x.state===DONE);break;
      case 0x100:ok=(S.no===mine||S.current===e.i)&&T.every(t=>look.near(S.no,t));break;
      case 0x1000:for(const t of T)if(look.blow)look.blow(t);break;
      case 0x2000:ok=T.every(t=>!look.near(S.no,t));break;
      case KIND.WIN:{const x=stars[e.star];if(!x)return;finish(x,2);settle(S,e,DONE);return;}
      case KIND.LOSE:{const x=stars[e.star];if(!x)return;finish(x,3);settle(S,e,DONE);return;}
      case KIND.SHOW:{const x=find(e.star,e.no);if(!x)return;x.shown=!x.shown;if(e.star===mine)tell('shown',x);settle(S,e,DONE);return;}
      case KIND.FAIL:{const x=act();if(x){settle(stars[e.star],x,FAILED);settle(S,e,DONE);}return;}
      case KIND.COMPLETE:{const x=act();if(x){settle(stars[e.star],x,DONE);settle(S,e,DONE);}return;}
      case KIND.AFRESH:{const x=stars[e.star];if(!x)return;for(const q of x.list){q.state=RUN;q.ended=-1;}x.state=0;x.ended=-1;settle(S,e,DONE);return;}
      case KIND.AGAIN:{const x=find(e.star,e.no);if(!x)return;x.state=RUN;x.began=x.ended=-1;settle(S,e,DONE);return;}}
    if(TIMED.has(e.kind)){if(up)settle(S,e,DONE);return;}
    if(ok)settle(S,e,DONE);else if(up)settle(S,e,FAILED);}
  function finish(S,state){if(S.state)return;S.state=state;S.ended=now;if(S.no===mine)tell(state===2?'won':state===3?'lost':'late',S);}
  function second(){for(const S of stars){if(!S)continue;for(const e of S.list)step(S,e);const c=S.list.find(e=>e.state===RUN&&e.kind!==0x2000);S.current=c?c.i:-1;
      if(S.state)continue;let all=S.list.some(e=>e.mandatory),bad=false;for(const e of S.list)if(e.mandatory){if(e.state===FAILED||e.state===LOST){all=false;bad=true;}else if(e.state!==DONE)all=false;}
      if(all)finish(S,2);else if(bad)finish(S,3);else if(S.time>0&&now>=S.time)finish(S,4);else if(S.no===mine&&look.playerLost&&look.playerLost())finish(S,3);}}
  return {stars,KIND,tick(t){now=t;const n=Math.floor(t);if(n!==last){last=n;second();}},get mine(){return stars[mine];},
    all:()=>stars[mine]?stars[mine].list:[],
    shown:()=>stars[mine]?stars[mine].list.filter(e=>e.shown&&e.text):[],
    save:()=>stars.map(S=>S&&{state:S.state,ended:S.ended,current:S.current,list:S.list.map(e=>[e.state,e.began,e.ended,e.shown?1:0])}),
    load(d){if(!Array.isArray(d))return;d.forEach((x,i)=>{const S=stars[i];if(!S||!x)return;S.state=x.state|0;S.ended=+x.ended||0;S.current=x.current==null?-1:x.current|0;x.list.forEach((v,k)=>{const e=S.list[k];if(e){e.state=v[0]|0;e.began=+v[1];e.ended=+v[2];e.shown=!!v[3];}});});},
    states:{WAIT,RUN,DONE,FAILED,LOST}};}
const api={create,targets,counted,KIND};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MWOBJ=api;
})(typeof window!=='undefined'?window:globalThis);
