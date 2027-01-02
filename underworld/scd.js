/* Ultima Underworld II: the scheduled events in DATA/SCD.ARK.
   This file follows, and is ported from, UnderworldGodot's handling of scheduled events (src/scd/): the same split into
   the block-0 step and the general step, its return codes, and its reading of each operation. That project is under the
   MIT licence, copyright (c) 2023 Hank Morgan, https://github.com/hankmorgan/UnderworldGodot, and it works the format out
   from the original program. It calls its own handling partial; so is ours, in the same places.
   The MIT licence of that project, whose notice must travel with this code:
     Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
     documentation files (the "Software"), to deal in the Software without restriction, including without limitation
     the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
     permit persons to whom the Software is furnished to do so, subject to the following conditions:
     The above copyright notice and this permission notice shall be included in all copies or substantial portions of
     the Software.
     THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
     THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
     AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
     TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
     SOFTWARE.

   SCD.ARK holds 16 blocks. In each block:
     [0]            how many event rows it has
     [2]            the block's own number (set when it is run)
     [4 + level*4]  for each of the 80 levels, the clock value this block last ran at
     [6 + level*4]  for each level, the next row to look at
     [324 + row*16] the rows, 16 bytes each, in time order:
                    [0] the clock value the row waits for, [2] the level it acts on (255 any level, 246+n world n),
                    [3] non-zero: delete the row once it has run, [4] what it does, [5..15] its numbers.
   Block 0 runs on x-clock 0 (the time of day in 72 steps of 20 minutes); block n on x-clock n.
   The game runs every block at the end of a conversation, after moving to another level, and when time is passed
   (sleeping). Rows that have run are deleted or skipped, and the changed blocks are kept in the save (P.scd).
   Installed onto UWGame's Game. */
(function(root){
'use strict';
const ROW=324,SIZE=16,SCHEDULED=[428,444],rnd=n=>Math.floor(Math.random()*Math.max(1,n));
const hex=b=>Array.from(b,v=>v.toString(16).padStart(2,'0')).join(''),unhex=s=>Uint8Array.from(s.match(/../g)||[],h=>parseInt(h,16));
const sb=v=>v<<24>>24;

/* game variables, quests and x-clocks share one numbering in the second game */
function getVar(P,i){if(i<0x100)return P.vars[i]|0;if(i<0x180)return P.quest[i-0x100]|0;if(i<0x190)return P.quest[128+i-0x180]|0;if(i<0x200)return P.xclock[i-0x190]|0;return 0;}
function transform(l,op,r){switch(op){case 0:return l+r;case 1:return l-r;case 2:return r;case 3:return l&r;case 4:return l|r;case 5:return l^r;case 6:return l<<r;case 7:return l===r?0:l+1;default:return l;}}
function varOp(P,i,op,r){
  if(i<0x100)P.vars[i]=transform(P.vars[i]|0,op,r)&0x3ff;
  else if(i<0x180){const q=i-0x100;P.quest[q]=op===1?0:op===5?(P.quest[q]|0)^1:(r>0?1:0);}
  else if(i<0x190){const q=128+i-0x180;P.quest[q]=transform(P.quest[q]|0,op,r);}
  else if(i<0x200){const c=i-0x190;P.xclock[c]=transform(P.xclock[c]|0,op,r);}}

function install(Game){
  /* the same numbering for the levels' own traps (game.js, traps 397 and 398) */
  Game.prototype.storyGet=function(i){return getVar(this.P,i);};Game.prototype.storySet=function(i,op,r){varOp(this.P,i,op,r);};
  /* the blocks in play: the game's own, or the changed copies a save carries */
  Game.prototype.scdBlocks=function(){if(!this.G.uw2)return null;if(this._scd)return this._scd;const P=this.P,own=this.G.scd;if(!own)return null;if(P.scdv!==2){P.scd=null;P.scdv=2;}   /* an older save's copies were kept by the wrong level: start from the game's own, which catch up by the clocks */
    const out=[];for(let b=0;b<16;b++){const s=P.scd&&P.scd[b];   /* a changed block from a save: only a string of hex digits no longer than the archive allows */
      const ok=typeof s==='string'&&s.length%2===0&&s.length<=2*65536&&/^[0-9a-f]*$/i.test(s);const d=ok&&s?unhex(s):own.get(b);out.push(d?new Uint8Array(d):null);}return this._scd=out;};
  Game.prototype.scdKeep=function(b){const B=this._scd;if(!B||!B[b])return;(this.P.scd||(this.P.scd={}))[b]=hex(B[b]);};
  Game.prototype.scdForget=function(){this._scd=null;};

  /* run every block, as the original does at the moments listed above. Never throws: a bad row is named in the log */
  Game.prototype.scdRun=function(mode){if(this.G&&this.G.uw2&&this.P.time!==undefined)this.P.xclock[0]=Math.floor(this.P.time/20)%72;   /* story clock 0 is the time: one day round, twenty minutes a step */let B;
    try{B=this.scdBlocks();if(!B)return;for(let b=0;b<16;b++){const d=B[b];if(!d||d.length<ROW)continue;d[2]=b;this._scdBlock=b;let changed=false;
        const r=b===0?this.scdBlock0(d,this.P.xclock[0]|0,72,mode,()=>changed=true):this.scdGeneral(d,this.P.xclock[b]|0,mode,()=>changed=true);
        if(changed||r)this.scdKeep(b);if(r)break;}}
    catch(e){if(this.ui&&this.ui.log)this.ui.log('scheduled events stopped: '+e.message);}};

  Game.prototype.scdBlock0=function(d,clock,maps,mode,mark){const lv=this.no+1,di=clock%maps;
    if(d[4+lv*4]>di){const r=this.scdGeneral(d,maps-1,mode,mark);if(r)return r;d[4+lv*4]=0;d[6+lv*4]=0;mark();}
    return this.scdGeneral(d,di,mode,mark);};

  Game.prototype.scdGeneral=function(d,clock,mode,mark){const lv=this.no+1,was=d[4+lv*4];d[4+lv*4]=clock&255;if(was===(clock&255))return 0;mark();
    if(was>(clock&255)){if(mode===0)return 0;d[6+lv*4]=0;}
    return this.scdRows(d,mode,mark);};

  Game.prototype.scdRows=function(d,mode,mark){const lv=this.no+1;let si=d[2]===15?0:d[6+lv*4];
    while(d[0]>si){const at=ROW+si*SIZE;if(at+SIZE>d.length)break;if(d[at]>d[4+lv*4])break;
      if(mode===0){si++;continue;}
      const r=this.scdRow(d,at);
      if(r===0){mark();si++;}
      else if(r===4)mark();          /* the row was deleted: the next one has moved into its place (ours: the description steps back one) */
      else if(r===5)si++;
      else{d[6+lv*4]=si;return r;}}
    d[6+lv*4]=si;return 0;};

  /* whether a row is for this place: its level, counted from 1 as the program counts them, 255 for all, or 246 + the world (UW2.EXE 0x89C58).
     Ours had counted from 0 until 2 January 2027, so the castle's rows never ran */
  Game.prototype.scdRow=function(d,at){const lv=this.no+1,w=d[at+2];
    if(!(w===lv||w===255||w-246===Math.floor((lv-1)/8)))return 5;
    const f=sb(d[at+4]);if(f<0)return 5;if(f>=12)return 6;
    const r=this.scdDo(d,at);
    if(d[at+3]){this.scdDelete(d,at);return 4;}return r;};

  Game.prototype.scdDelete=function(d,at){const n=d[0],row=(at-ROW)/SIZE;d.copyWithin(at,at+SIZE,ROW+n*SIZE);
    for(let i=0;i<80;i++)if(d[6+i*4]>row)d[6+i*4]--;d[0]--;};

  /* the people a row acts on: 0 by who they are, 1 by race, 2 one object by number, 3 everyone */
  Game.prototype.scdWho=function(mode,filter){const L=this.L;
    if(mode===2){const o=L.things[filter];return o&&o.npc&&this.npcs().includes(o)?[o]:[];}
    return this.npcs().filter(n=>n.act!=='dying'&&(mode===3||mode===0&&n.npc.whoami===filter||mode===1&&(this.R.mon.get(n.id)||{}).race===filter));};

  /* within 8 squares and roughly in front of the player (one eighth of a turn either side) */
  Game.prototype.scdInFront=function(x,y){const P=this.P;if(Math.abs(Math.floor(P.x)-Math.floor(x))>=8||Math.abs(Math.floor(P.y)-Math.floor(y))>=8)return false;
    const a=Math.atan2(x-P.x,y-P.y)-P.yaw,da=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));return da<Math.PI*3/8;};

  Game.prototype.scdMove=function(n,x,y){if(x<0||y<0||x>63||y>63)return false;const t=this.L.tiles[y*64+x];if(!t||!t.type)return false;
    this.lift(n);this.put(n,x+.5,y+.5,this.w.floorH(x+.5,y+.5));n.npc.xhome=x;n.npc.yhome=y;n.act='idle';return true;};

  Game.prototype.scdKill=function(n){const g=this.gain;this.gain=()=>{};try{this.kill(n,this.R.mon.get(n.id)||{});}finally{this.gain=g;}};

  Game.prototype.scdDo=function(d,at){const p=i=>d[at+i],P=this.P;
    switch(p(4)){
      case 1:for(const n of this.scdWho(p(5),p(6))){n.npc.goal=p(7);n.npc.gtarg=p(8);}return 0;
      case 2:for(const n of this.scdWho(p(7),p(8))){                   /* move people, unless the player would see it happen */
        const ok=p(10)!==0||!this.scdInFront(p(5)+.5,p(6)+.5)&&!this.scdInFront(n.fx,n.fy);
        if(ok&&this.scdMove(n,p(5),p(6))&&p(11)){n.quality=p(5);n.owner=p(6);}}return 0;
      case 3:for(const n of this.scdWho(p(5),p(6))){
        if(p(7)===0&&n===this.lastTalker){if(p(8)>0&&d[6]===15&&p(3)===0)P.xclock[15]=(P.xclock[15]|0)+1;}
        else this.scdKill(n);}return 0;
      case 4:return 0;                                                 /* change a quest: the description leaves it doing nothing */
      case 5:{const x=p(5),y=p(6);if(x>63||y>63)return 0;for(const o of this.L.tiles[y*64+x].list.slice())if(SCHEDULED.includes(o.id))this.trigger(o,o);return 0;}
      case 6:return 0;
      case 7:return this.scdMore(d,at);
      case 8:for(const n of this.scdWho(p(5),p(6)))n.npc.attitude=p(7);return 0;
      case 9:varOp(P,p(5)|p(6)<<8,p(7),p(8));return 0;
      case 10:return this.scdRunBlock(d,at);
      case 11:for(const n of this.scdWho(p(5),p(6)))this.lift(n);return 0;}
    return 0;};

  Game.prototype.scdMore=function(d,at){const p=i=>d[at+i],P=this.P,L=this.L;
    switch(p(5)){
      case 1:for(const n of this.scdWho(p(6),p(7)))if(n.npc.xhome===p(8)&&n.npc.yhome===p(9))varOp(P,p(11)<<8|p(10),p(12),p(13));return 0;
      case 2:for(const n of this.scdWho(p(8),p(9))){if((p(6)||p(7))&&!(n.npc.xhome===p(6)&&n.npc.yhome===p(7)))continue;
        const sx=p(10),sy=p(11),ex=p(12),ey=p(13);for(let k=(1+ex-sx)*(1+ey-sy);k>0;k--){const x=sx+rnd(ex-sx),y=sy+rnd(ey-sy);if(this.scdMove(n,x,y)){n.quality=x;n.owner=y;break;}}}return 0;
      case 3:for(const t of L.tiles)if(t.ftex===p(6)&&Math.random()<.5){t.ftex=p(7);t.floor=Math.max(0,Math.min(15,t.floor+sb(p(8))));t.changed=true;}
        this.ui&&this.ui.changed&&this.ui.changed('tiles');return 0;
      case 4:{const near=p(6)===1;for(const t of L.tiles)for(const o of t.list.slice())if(o.id>=328&&o.id<336&&Math.random()<.5){
          if(near&&Math.abs(Math.floor(P.x)-o.tx)<8&&Math.abs(Math.floor(P.y)-o.ty)<8)continue;const s=this.ui.sound;this.ui.sound=()=>{};try{this.setDoor(o,false);}finally{this.ui.sound=s;}}return 0;}
      case 6:for(const n of this.scdWho(p(6),p(7))){n.heading=p(8)&7;n.face=n.heading*Math.PI/4;}return 0;
      case 7:for(const n of this.scdWho(p(6),p(7))){const sx=p(8),sy=p(9),ex=p(10),ey=p(11);let x=sx,y=sy;
        while(ey>=y){x=sx;while(ex>=x){if(this.scdMove(n,x,y))break;x++;}y++;}n.quality=x;n.owner=y;}return 0;}
    return 0;};

  /* a row that adds up a run of variables and, by the answer, lets the rows after it run */
  Game.prototype.scdRunBlock=function(d,at){const P=this.P;let i=d[at+5]|d[at+6]<<8;const top=i+d[at+7]-1;let sum=0,v=getVar(P,i);
    for(;;){sum+=v;i++;if(i<=top){v=getVar(P,i);v=transform(sum,d[at+8],v);}else break;}
    const same=d[at+10]===sum?0:1,want=sb(d[at+9])>0?0:1;if(same===want)return 0;
    for(let k=0;k<64;k++){at+=SIZE;if(at+SIZE>d.length)return 0;if(sb(d[at+4])>=0)return 0;
      const keep=sb(d[at+3])>0?0:1;d[at+4]=(-d[at+4])&255;
      if(this.scdRow(d,at)===4){at-=SIZE;continue;}   /* the row was deleted: the one now before it keeps its own mark */
      if(keep)d[at+4]=(-d[at+4])&255;if(sb((-d[at+4])&255)===10)return 0;}
    return 0;};
}
const api={install,getVar,varOp,transform,ROW,SIZE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWScd=api;
})(typeof self!=='undefined'?self:this);
