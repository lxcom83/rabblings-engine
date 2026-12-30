/* Thunderscape's script triggers: when a trigger runs, and what each of its 41 kinds of condition asks.
   Read from MAIN.EXE (study notes in ORIGINAL-VS-OURS.md, "Scripts"):
   - the trigger runner 0x368bf: a trigger already running (bit 1) or finished for good (bit 4) is left alone. The conditions are
     tested in order and the first that fails stops the test. A failing condition may name an "else" mark: the trigger then runs
     from that mark (event 13) instead. Testing a trigger that has conditions uses up the clicks it was waiting for.
   - the square sweep 0x36a0e / 0x36b16: the triggers on the party's square are tried on every pass of the game loop, except those
     that have run while the party has stood there (bit 0x10, cleared when the party steps off). A click on the world tries the
     triggers of the clicked thing's square the same way, after clearing that bit there.
   - the end of a trigger's events 0x37758: a looping trigger (file bit 2) starts again; otherwise one that may fire again (file
     bit 8) waits until the party steps off its square, and any other is finished for good (and taken off its square).
   - the click marks 0x3acd0 / 0x3b2f1: what was clicked sets a bit on the triggers it belongs to, and the item on the pointer, if
     any, is noted with the clicked square.
   Pure logic: tmain.js supplies the world through the `w` object. */
(function(root){
'use strict';
/* what each click-waiting condition waits for: one bit in the trigger's flags (MAIN.EXE 0x3aea0-0x3b2b8) */
const CLICK={wall:0x0800,wall2:0x1000,flat:0x0400,door:0x0200,scenery:0x2000,item:0x0100,block:0x4000,person:0x80,died:0x40};   /* died: byte0 0x40, set on a creature's own script when it dies (MAIN.EXE 0x45b77) */
/* condition kind: the click it waits for; 4-10 with no item in hand, 11-17 with the item named in the condition */
const WAITS={4:'wall',5:'wall2',6:'flat',7:'door',8:'scenery',9:'item',10:'person',23:'died',
             11:'wall',12:'wall2',13:'flat',14:'door',15:'scenery',16:'item',17:'person'};
const lo=v=>v&255,hi=v=>(v>>8)&255,sw=v=>{v&=65535;return v>=32768?v-65536:v;};
/* the facing test 0x4ae71: facing f (0-255) against a range widened by 16 each side; the third value only matters when the two
   ends meet. As in the program, a range round one direction does not reach across 0 (facing 250 is not within 16 of 0). */
function facingOk(f,a,b,wide){const L=a+16,H=b-16;
  if(wide){if(L>H)return f<=L&&f>=H;return f<=L||f>=H;}
  if(L>=H)return f<=L&&f>=H;return f<=L||f>=H;}
/* a numbered flag as scripts read it (0x380dc): a minus sign is dropped; 1-250 are the game's flags; 251-258 read the world
   (square x, square y, height, facing, the clicked block, the item on the pointer, the active character, the clicked thing's
   value); 300 and up give a random number from 1 to n-300 */
function flag(n,w){n=Math.abs(sw(n));if(n<251)return w.vars[n]|0;
  if(n>=300)return 1+Math.floor(w.rnd()*(n-300));
  switch(n){case 251:return w.sx;case 252:return w.sy;case 253:return w.z;case 254:return w.facing;case 255:return w.block|0;
    case 256:return w.held==null?-1:w.held;case 257:return w.active|0;case 258:return w.thing|0;}return -1;}
/* who a test is about (0x66e38, 0x5e191, 0x3e5e1): 128 anyone standing, 129 the active character, 0-5 that place in the party */
function whoList(v,w){const P=w.party;if(v===128)return P.filter(m=>m&&m.hp>0);if(v===129){const m=P[w.active|0];return m&&m.hp>0?[m]:[];}
  const m=P[v];return m&&m.hp>0?[m]:[];}
/* one condition (the switch at 0x35f19). Returns true or false; a failing 2, 19, 20 or 39 names its else mark in out.mark */
function test(c,t,w,out){const a=c.a,s=t.s||{};
  switch(c.type){
    case 1:return lo(a[0])===w.sx&&hi(a[0])===w.sy;                        /* the party stands on this square */
    case 2:{const ok=w.party.some(m=>m&&(m.number|0)===a[0]);if(!ok)out.mark=a[1];return ok;}   /* companion n is in the party */
    case 3:return w.party.some(m=>m&&(m.number|0)===a[0]&&m.hp<=0);        /* ... and is down */
    case 4:case 5:case 6:case 7:case 8:case 9:return !!(s.click&CLICK[WAITS[c.type]]);   /* clicked, with or without an item in hand */
    case 10:return !!(s.click&CLICK.person)&&s.foe!=null&&s.foe===s.own;   /* this trigger's own creature was clicked */
    case 11:case 12:case 13:case 14:case 15:
      return !!(s.click&CLICK[WAITS[c.type]])&&lo(a[0])===s.cx&&hi(a[0])===s.cy&&a[1]===s.held;   /* item a1 used on square a0 */
    case 16:return !!(s.click&CLICK.item)&&lo(a[0])===s.held;
    case 17:return !!(s.click&CLICK.person)&&lo(a[0])===s.cx&&hi(a[0])===s.cy&&a[1]===s.held;
    case 18:return false;
    case 19:{const ok=w.skillTest(a[0],a[1],a[2]);if(!ok)out.mark=a[3];return ok;}   /* a skill test: who, skill, difficulty */
    case 20:{const ok=w.statTest(a[0],a[1],a[2]);if(!ok)out.mark=a[3];return ok;}    /* a test of St, Dx, In, Wi or Hl */
    case 21:return a[0]>=1&&a[0]<12&&whoList(a[1],w).some(m=>w.raceNo(m)===a[0]);   /* race */
    case 22:return a[0]>0&&a[0]<3&&whoList(a[1],w).some(m=>w.sexNo(m)===a[0]);      /* sex */
    case 23:return !!(s.click&CLICK.died);   /* the creature this script belongs to has died (0x360a8 tests byte0 0x40; it is not a block click) */
    case 24:return false;
    case 25:return a[0]===s.held&&w.mode===7&&!!(s.click&CLICK.door);
    case 26:return w.mode===7;
    case 27:return false;
    case 28:return sw(flag(a[0],w))===sw(a[1]);   /* flags are 16-bit words, compared signed */
    case 29:return sw(flag(a[0],w))<sw(a[1]);
    case 30:return sw(flag(a[0],w))>sw(a[1]);
    case 31:case 32:case 35:return false;
    case 33:return facingOk(w.facing,a[0],a[0],1);
    case 34:return facingOk(w.facing,a[0],a[1],lo(a[2]));
    case 36:{const z=w.z-50;return z>=a[0]&&z<=a[1];}                       /* the party's eye height, less 50, within a range */
    case 37:return !!(s.click&CLICK.block)&&a[0]===s.block;                 /* block n was clicked */
    case 38:return w.doorState(lo(a[0]),hi(a[0]))===a[1];
    case 39:{const ok=w.carries(a[0],a[1]);if(!ok)out.mark=a[2];return ok;}  /* who carries item n (or holds it on the pointer) */
    case 40:return !!(s.click&CLICK.block)&&a[0]===s.held&&a[1]===s.block;  /* item a0 used on block a1 */
    case 41:{const ty=a[0]>=32768?flag(a[0],w):a[0];return !w.alive(ty);}   /* no creature of that kind is left */
  }
  return false;}
/* all of a trigger's conditions, as the runner tests them: in order, stopping at the first that fails */
function check(t,w){const out={mark:0};for(const c of t.conds){out.mark=0;if(!test(c,t,w,out))return {ok:false,mark:out.mark|0};}return {ok:true,mark:0};}
/* learning by doing (0x66d4c): a skill of 1-9999 used against a difficulty gains practice of 1 to (2 x difficulty - skill) when
   that is above 0, and rises by one when its practice passes three times the skill */
function practise(m,id,diff,rnd){const s=(m.skills&&m.skills[id])|0;if(s<=0||s>=10000)return false;const g=2*diff-s;if(g<=0)return false;
  m.practice=m.practice||{};m.practice[id]=(m.practice[id]|0)+1+Math.floor(rnd()*g);
  if(m.practice[id]>3*s){m.skills[id]=s+1;m.practice[id]=0;return true;}return false;}
/* the skill numbers scripts use, to the program's own skill order (the table at 0xa805e) */
const SCRIPT_SKILL=[0,1,2,3,3,4,5,6,7,8,9,10,11,12,13,15,16,17,14];
const api={CLICK,WAITS,test,check,flag,facingOk,whoList,practise,SCRIPT_SKILL};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.TSTriggers=api;
})(typeof self!=='undefined'?self:this);
