/* Ultima Underworld I and II: the hand-made puzzle traps. Both games have a multi-purpose trap (object 387, "a_do trap" in the
   first game, "a_hack trap" in the second) whose quality picks one of a set of one-off scripts: a vending machine, a colour puzzle,
   a crystal-ball vision. This file holds those scripts so game.js keeps to the general rules.
   The behaviour and the puzzle data (object numbers, squares, the vending table, where people go) come from the source of the
   Underworld Exporter project, MIT licence, copyright (c) 2017 Hank Morgan, https://github.com/hankmorgan/UnderworldExporter;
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
   the code is our own. Installed onto UWGame's Game. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=n=>Math.floor(Math.random()*n);

/* objects in a square, of one kind (and quality, if given) */
function inSquare(g,x,y,id,q){const t=g.L.tiles[(y&63)*64+(x&63)];return t?t.list.filter(o=>o.id===id&&(q===undefined||o.quality===q)):[];}
function npcByWho(g,w){return g.npcs().find(n=>n.npc.whoami===w);}
/* the castle: where 130 (Nystul) to 143 sleep and work, and the corners of the four rooms they share (the program's tables, DS:1048 and 0x7F813) */
const BEDS=[[42,43],[36,51],[21,42],[37,35],[22,51],[25,43],[27,36],[44,48],[43,49],[22,37],[21,34],[24,39],[26,48],[25,34]],ROOMS=[[27,34,35,37],[30,39,32,43],[29,45,33,51],[35,47,47,52]];
function moveNpc(g,n,x,y,goal){if(!n)return;g.lift(n);g.put(n,x+.5,y+.5,g.w.floorH(x+.5,y+.5));n.npc.goal=goal;n.npc.attitude=Math.max(1,n.npc.attitude);}
function retile(g){g.ui.changed('tiles');}
function hop(g,lvl,x,y){if(g.no!==lvl)g.enter(lvl,x+.5,y+.5);else{const P=g.P;P.x=x+.5;P.y=y+.5;P.z=g.w.floorH(P.x,P.y);P.vz=0;}g.teleporting=true;}

/* the vending machines of the Scintillus Academy: what each selection sells, and its price in gold */
const VEND=[[182,3],[176,3],[187,4],[293,4],[188,3],[3,11],[257,6],[145,4]];

/* the first game */
const one={
  /* a crystal ball shows a far place for a few seconds */
  2(o,x,y,src){this.ui.vision&&this.ui.vision({x:x+.5,y:y+.5,z:this.w.floorH(x+.5,y+.5)+.6,yaw:(o.heading||0)*Math.PI/4,seconds:5});return true;},
  /* four emeralds on the four plinths of level 6 make a rune stone appear */
  /* DOSBox (level 6, the four emeralds moved onto the plinths in the save, then the button at 53, 19 pressed): the four emeralds
     are gone from the plinths and the stone (253) falls in the button's square (at its fine place 3, 5), not the trap's.
     Ours had left the emeralds and put the stone on the trap's square */
  40(o,x,y){const P=this.P;if(P.emeralds)return false;const found=[];const ok=[[49,22],[49,14],[57,14],[57,22]].every(([a,b])=>{for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const e=inSquare(this,a+i,b+j,167);if(e.length){found.push(e[0]);return true;}}return false;});
    if(!ok)return false;P.emeralds=true;for(const e of found)this.lift(e);const sw=this.lever&&this.lever.tx!==undefined?this.lever:null,X=sw?sw.tx+3.5/8:x+.5,Y=sw?sw.ty+5.5/8:y+.5;
    const r=this.make(253);this.put(r,X,Y,this.w.floorH(X,Y)+.2);this.ui.changed('things');return false;},
  /* the jailer troll in Tyball's lair speaks when you are locked in, if he still lives */
  50(){const n=npcByWho(this,216);if(n&&n.act!=='dying')this.talkTo(n);return false;},
};

/* the second game */
const two={
  /* 10: the gift waiting in the castle at the start fits your best skill */
  10(o){const T=this.L.things,it=T[o.next];if(!it)return true;const S=this.P.skills,mg=Math.max(S.casting|0,S.mana|0);let best=0,kind=0;
    [['sword',4],['axe',0],['mace',7],['missile',16],['unarmed',38]].forEach(([k,id],i)=>{if((S[k]|0)>best){best=S[k]|0;kind=i+1;}});
    if(!mg&&!best)it.id=60;else if(mg>best)it.id=244;else{it.id=[4,0,7,16,38][kind-1];if(it.id===16){it.isq=1;it.link=10;}}this.ui.changed('things');return true;},
  /* 12: a row of platforms in the Void rises and falls in a wave */
  12(o){o.owner=o.owner+1>15?1:o.owner+1;const H={1:[8,9,8,10,9,10],3:[10,11,10,8,7,8],5:[11,12,11,7,6,7],7:[10,11,10,8,7,8],9:[9,9,9,9,9,9],11:[8,7,8,10,11,10],13:[7,6,7,11,12,11],15:[8,7,8,10,11,10]}[o.owner];
    if(!H)return true;[49,50,51,45,46,47].forEach((Y,i)=>{const t=this.L.tiles[Y*64+10];t.floor=H[i];t.changed=true;});retile(this);return true;},
  /* 14: a room in Talorus cycles its colours between two pictures */
  14(o,x,y){const L=this.L;for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){const t=L.tiles[((y+j)&63)*64+((x+i)&63)];if(!t)continue;t.ftex=t.ftex+1>o.quality?o.owner:t.ftex+1;t.wtex=t.wtex+1>o.quality?o.owner:t.wtex+1;t.changed=true;}retile(this);return true;},
  /* 17: cracked ice gives way under you */
  17(o,x,y){const P=this.P,X=Math.floor(P.x),Y=Math.floor(P.y);if(Math.abs(X-x)>10||Math.abs(Y-y)>10||P.air)return true;const t=this.L.tiles[Y*64+X];
    if(t.ftex===o.owner&&t.floor>=1){t.ftex=(o.y<<3)|o.x;t.floor-=1;t.changed=true;retile(this);this.ui.sound('rumble');}return true;},
  /* 11: the force field here lets you by if you wear the fraznium gauntlets and circlet (either, with owner 0), and closes again (UW2.EXE 0x8671D) */
  11(o,x,y){const W=this.P.wear,f=inSquare(this,x,y,365)[0];if(f){f.z=!(o.owner&63)&&((W.hands&&W.hands.id===51)||(W.head&&W.head.id===52))?127:0;this.ui.changed('things');}return true;},
  /* 31: the fighters of the Pits are let go (0x7F44A): with the talks' own list of them, nothing is left for it to do here */
  31(){return true;},
  /* 34: the castle's garden as the story goes on, once for each value of story clock 1 (UW2.EXE 0x85D7E, 0x85BCD): a third of the plants wither
     each time and shift a little, from 3 on the fountain is shut off (its water goes and the floor shows), and from 13 mushrooms come up in
     four squares of ten */
  34(o,x,y){const P=this.P,c=P.xclock[1]|0;P.garden=P.garden|0;if(P.garden>>c&1)return true;P.garden|=1<<c;const r=n=>Math.floor(Math.random()*n),j=v=>v>0&&v<7?(v+r(2)+r(2)+7)%8:v;
    for(let X=x;X<=x+o.x;X++)for(let Y=y;Y<=y+o.y;Y++){const t=this.L.tiles[(Y&63)*64+(X&63)];if(!t)continue;
      for(const k of t.list.slice()){if((k.id===217||k.id===218)&&!r(3)){k.id=k.id===217?218:r(2)?185:r(2)?193:214;k.x=j(k.x);k.y=j(k.y);}
        if(c>=3&&c<13&&k.id===457){this.lift(k);t.ftex=o.owner&15;t.changed=true;retile(this);}}
      if(c>=13&&t.type&&r(100)<43){const m=this.make(185);this.put(m,X+(1+r(6)+.5)/8,Y+(1+r(6)+.5)/8,t.floor/4);}}
    this.ui.changed('things');return true;},
  /* 18: the switch here is put back: owner 1 or 2 off, 4 on, 3 the other way; what it does, it does (0x867F9) */
  18(o,x,y){const t=this.L.tiles[(y&63)*64+(x&63)],k=t&&t.list.find(b=>b.id>=368&&b.id<384),w=o.owner;if(k&&w&&(w===3||((k.id&15)>7)!==(w>2)))this.flip(k,true);return true;},
  /* 19: reset the Academy's platform puzzle */
  19(){const L=this.L,put=(X,Y,f)=>{const t=L.tiles[Y*64+X];t.ftex=f;t.floor=9;t.changed=true;};
    [[25,32,0],[25,35,2],[25,38,1],[25,41,2],[25,44,2],[28,32,3],[28,35,1],[28,38,0],[28,41,1],[28,44,3],[31,32,0],[31,35,3],[31,38,1],[31,41,0],[31,44,2],[34,32,3],[34,35,0],[34,38,0],[34,41,0],[34,44,3]].forEach(a=>put(...a));retile(this);return true;},
  /* 20: the Academy's terraforming test: each bit of x, y, heading and z flips one square of a 5 by 3 grid between raised and low */
  20(o,x,y){const L=this.L,P=this.P,cols=[o.x,o.y,o.heading,o.z&7,(o.z>>3)&7];cols.forEach((bits,c)=>{for(let i=0;i<3;i++)if(bits>>i&1){const X=x+c*3,Y=y+i*3,t=L.tiles[Y*64+X];if(!t)continue;
      t.floor=t.floor===o.owner-2?2:o.owner-2;t.changed=true;if(Math.floor(P.x)===X&&Math.floor(P.y)===Y)P.z=this.w.floorH(P.x,P.y);}});retile(this);return true;},
  /* 21: in Praecor Loth's tomb pressing a button slides two of the five buttons up or down */
  21(o,x,y,src){const T=this.L.things,pairs={1:[950,951],2:[951,952],4:[952,953],8:[953,954],16:[954,950]}[src?src.owner:0]||[];
    for(const i of pairs){const b=T[i];if(b)b.z=b.z===o.z?o.z+o.owner:o.z;}this.ui.changed('things');return true;},
  /* 23, 28: a wall picture changes */
  23(o){const k=this.L.things[o.link];if(k&&(k.id===366||k.id===367)){k.owner=o.owner;this.ui.changed('things');}return true;},
  /* 24: wall pictures still showing the blank (63) change to another */
  24(o){for(let i=0;i<4096;i++)for(const k of this.L.tiles[i].list)if((k.id===366||k.id===367)&&k.owner===63)k.owner=40+o.owner;this.ui.changed('things');return true;},
  /* 25: the bliy scup: two crystals and the delganiser in their places bring it forth */
  25(o,x,y,src,d){const a=inSquare(this,59,4,161,2)[0],b=inSquare(this,57,4,161,6)[0];if(!a||!b||!inSquare(this,58,4,174).length)return false;
    const T=this.L.things,t=T[642];this.P.quest[38]=1;this.P.quest[122]=0;for(const k of [a,b])this.lift(k);if(t&&t.id>=416)this.trigger(t,o,d);else return true;return false;},
  /* 26: a force field on the Academy's fifth floor comes and goes */
  26(o,x,y){let f=null;for(let j=-2;j<=2&&!f;j++)for(let i=-2;i<=2&&!f;i++)f=inSquare(this,x+i,y+j,365)[0];if(f){f.z=f.z===127?0:127;this.ui.changed('things');}return true;},
  /* 27: a thing forgets what it was linked to */
  27(o){const k=this.L.things[o.link];if(k)k.link=0;return false;},
  /* 29: buttons in Talorus flick on and off by themselves */
  29(){for(let i=0;i<4096;i++)for(const k of this.L.tiles[i].list)if([368,372,376,380,376^8,368^8,380^8,372^8].includes(k.id)&&!k.link&&rnd(2))k.id^=8;this.ui.changed('things');return true;},
  /* 30: you left the arena in the Pits with a fight on */
  30(){this.fled(true);return true;},
  /* 32: the coloured pyramid of the Ethereal Void (see qbert below) */
  32(o,x,y,src){return qbert.call(this,o,x,y,src);},
  /* 33: empty bottles left here turn to gold */
  33(o,x,y){for(const k of inSquare(this,x,y,317))k.id=160;this.ui.changed('things');return true;},
  /* 35: light spheres left here are charged */
  35(o,x,y){for(const id of [147,151])for(const k of inSquare(this,x,y,id))k.quality=63;return true;},
  /* 36: the castle's day (UW2.EXE 0x85B34, 0x7F5DF, 0x7F6A9). The schedule sets this off every two hours: once Lord British has spoken (quest
     109) and until story clock 1 is 16, each of the castle's people is given a place to go: their own by night and now and then by day, or
     somewhere in one of four rooms they share by the hour, or wherever they were going. Out of your sight they are simply there */
  36(){const g=this,P=g.P,q=P.quest,c=P.xclock[1]|0;if(!q[109]||c>=16)return true;const slot=(((Math.floor(P.time/60)%24+1)>>1)+11)%12;
    const unseen=(x,y)=>Math.hypot(x-P.x,y-P.y)>14||!g.w.clear(x,y,g.w.floorH(x,y)+.5,P.x,P.y,P.z+.55,()=>[]);
    for(const n of g.npcs()){const who=n.npc.whoami;if(!((who>=129&&who<=143)||who===168)||n.npc.attitude===0)continue;
      if((who===142&&q[112])||(who===141&&c>=8)||((who===139||who===140)&&c>=11))continue;
      let k=rnd(6);if(!rnd(3)||slot<=2)k=[0,0,0,4,k,4,1,1,1,4,k,0][slot];if(who===136||!c||(who===142&&q[115])||(who===130&&c>=12))k=0;
      let x=n.npc.xhome,y=n.npc.yhome;if(k===0){const h=who===168?[42,36]:BEDS[who-130];if(h)[x,y]=h;}else if(k<5){const [a,b,e,f]=ROOMS[k-1];x=a+rnd(e-a+1);y=b+rnd(f-b+1);if(k===2&&x===31&&y===41)x++;}
      n.npc.xhome=x;n.npc.yhome=y;n.npc.goal=1;n.npc.gtarg=0;if(unseen(n.fx,n.fy)&&unseen(x+.5,y+.5)){g.lift(n);g.put(n,x+.5,y+.5,g.w.floorH(x+.5,y+.5));}}
    g.ui.changed('things');return true;},
  /* 38: in the Tomb your potion of cure poison is swapped for poison */
  38(){for(const k of this.all())if(k.link===529&&(this.R.obj.get(k.id)||{}).use==='potion'){k.id=228;k.spoiled=true;}this.ui.changed('inv');return true;},
  /* 39: something hidden shows itself */
  39(o){const k=this.L.things[o.link];if(k){k.invis=0;this.ui.changed('things');}return true;},
  /* 40: choose what the vending machine sells */
  40(o){const v=this.P.vars;v[o.owner]=((v[o.owner]|0)+1)%8;return true;},
  /* 41: the machine takes gold left in its tray and gives the choice */
  41(o,x,y){const s=VEND[this.P.vars[o.owner]|0];if(!s)return true;const [id,price]=s;const c=inSquare(this,x,y,160).find(k=>this.count(k)>=price);if(!c)return true;
    if(this.count(c)===price)this.lift(c);else c.link-=price;const it=this.make(id);this.put(it,x+.5,y+.5,this.w.floorH(x+.5,y+.5)+.3);this.ui.changed('things');return true;},
  /* 42: the machine's sign */
  42(o){const s=VEND[this.P.vars[o.owner]|0];if(!s)return true;const nm=(this.R.obj.get(s[0])||{}).name||'';this.say(this.G.text.get(8,369)+nm+String(this.G.text.get(1,349)).replace(/\0/g,'')+'('+s[1]+' gp)');return true;},
  /* 43: creatures of one kind change what they are doing */
  43(o){for(const n of this.npcs())if(n.npc.whoami===o.z)n.npc.goal=o.owner;return true;},
  /* 44: a bed made of a bridge: you sleep */
  44(){this.sleep(true);return true;},
};

/* the pyramid of the Ethereal Void: stepping on a square turns it to the next colour you have earned; when every square matches,
   a moongate opens at the top. Variables 101-105 hold the colours earned (255: none yet), 107 says you are in the pyramid room,
   108 the last square stepped on. Colours are floor pictures: 0 red, 2 blue, 3 purple, 4 gold, 5 orange, 6 white. */
const PYR=[[45,51],[46,51],[46,52],[47,51],[47,52],[47,53],[48,51],[48,52],[48,53],[48,54],[49,51],[49,52],[49,53],[49,54],[49,55]];
function qbert(o,x,y,src){const P=this.P,v=P.vars,L=this.L,T=L.things;
  const seq=()=>{const s=[];for(let i=101;i<=105;i++){if(v[i]===255||v[i]===undefined)break;s.push(v[i]);}s.push(6);return s;};
  const tp=(lvl,X,Y)=>hop(this,lvl,X,Y),pick=l=>l[rnd(l.length)];
  const zones={red:[[68,19,3],[68,17,31],[68,22,50],[68,46,23],this.no!==64?[64,44,56]:[68,19,3]],blue:[[68,33,38],[68,47,14],[68,22,50],[68,12,6],this.no!==64?[64,10,60]:[68,33,38]],
    yellow:[[68,44,19],[68,21,17],[68,22,50],[68,24,38],this.no!==67?[67,2,20]:[68,44,19]],purple:[[68,49,19],[68,45,38],[68,22,50],[68,21,34],this.no!==64?[64,26,13]:[68,49,19]],white:[[68,13,34],[68,20,28],[68,22,50],[68,41,4]]};
  const w=o.owner;
  if(w<=5){const s=seq().slice(0,-1);if(!s.includes(w)){for(let i=101;i<=105;i++)if(v[i]===255||v[i]===undefined){v[i]=w;break;}}tp(68,49,51);return false;}
  if(w===16){tp(...pick(zones.white));v[107]=0;return false;}
  if(w===32||w===12){const g=src&&inSquare(this,src.tx??x,src.ty??y,346)[0];const c={545:'red',557:'red',591:'blue',603:'purple',528:'yellow'}[g&&g.link];if(c)tp(...pick(zones[c]));return false;}
  if(w===62){v[107]=1;return true;}
  if(w===63){const X=Math.floor(P.x),Y=Math.floor(P.y);if(v[108]===((Y<<6)|X))return true;v[108]=(Y<<6)|X;const t=L.tiles[Y*64+X],s=seq(),i=s.indexOf(t.ftex);
    t.ftex=i<0?6:s[(i+1)%s.length];t.changed=true;const done=s.find(c=>PYR.every(([a,b])=>L.tiles[b*64+a].ftex===c));const gate=T[974],trap=T[973];
    if(done!==undefined){for(const [a,b] of [[44,51],[45,52],[46,53],[47,54],[48,55],[49,56]].concat(PYR))L.tiles[b*64+a].wtex=done;if(gate)gate.invis=0;
      if(trap){const m={2:[4,16],4:[4,28],3:[4,22],0:[4,4],6:[4,40],5:[32,25]}[done];if(m){trap.quality=m[0];trap.owner=m[1];}}
      if(s.length>=5){v[105]=5;if(T[666])T[666].invis=0;}}else if(gate)gate.invis=1;retile(this);this.ui.changed('things');return true;}
  return true;}

/* What happens when one of the story's people falls, read from the programs (UW.EXE 0x7460F, UW2.EXE 0x84B6C). Asked twice: dead false,
   when a blow takes the last of its strength (the answer false: it does not die), and dead true, when it is gone. who is the number the
   talks know it by; names are the games' own. The beaten mark is kept with the creature, so it is saved. Our own code. */
function yields(g,n){const c=n.npc;n.act='idle';n.t=0;if(g.G.uw2){c.attitude=2;c.goal=8;c.gtarg=0;}g.talkTo(n);return false;}   /* it stops fighting and speaks */
function firstTime(g,n,x){if(n.npc.beaten)return false;n.npc.beaten=1;g.gain(x);return true;}
function fell1(g,n,dead){const q=g.P.quest,who=n.npc.whoami;
  switch(who){
    case 22:if(!dead){firstTime(g,n,500);return yields(g,n);}break;   /* the golem: it owns itself beaten, however often */
    case 11:if(!dead){n.npc.hp=60;return yields(g,n);}break;           /* Thorlson */
    case 24:if(dead)q[6]=1;break;   /* the prisoner */
    case 110:if(dead)q[4]=1;break;
    case 142:if(dead)q[11]=1;break;   /* Rodrick */
  }
  return true;}
/* the castle's alarm: each of the ten guards waiting in the level's trigger square comes, making for the place, and fierce */
function alarm(g,x,y){const L=g.L,T=L.things,t=L.tiles[29*64+15];if(!t)return;for(const k of t.list.filter(o=>o.id===428)){const tr=T[k.link],c=tr&&T[tr.link];if(!c)continue;if(c.npc){c.npc.xhome=x;c.npc.yhome=y;c.npc.goal=1;c.npc.fierce=1;}g.trigger(k,null);g.lift(k);}}
/* things set up on a square go off */
function setOff(g,x,y){const t=g.L.tiles[y*64+x],o=t&&t.list.find(k=>k.id>=384&&k.id<448);if(!o)return;if(o.id>=416)g.trigger(o,null);else g.trap(o,x,y,null,0);}
function fell2(g,n,dead){const P=g.P,q=P.quest,c=P.xclock,who=n.npc.whoami|0,m=g.R.mon.get(n.id)||{},done=()=>{c[14]=Math.max(c[14]|0,q[129]|0);return true;};let won=false;
  if(dead){
    if(m.race===11)for(const k of g.npcs())if(k!==n&&!k.npc.made&&(g.R.mon.get(k.id)||{}).race===11)k.npc.attitude=0;   /* the trilkhai: killing one turns the others on you */
    if(n.id===78&&g.no===3&&(q[135]|0)<200)q[135]=(q[135]|0)+1;   /* bloodworms under the castle, counted */
    if(P.arena){const i=P.arena.indexOf(n.i);if(i>=0){P.arena.splice(i,1);won=true;if(!P.arena.length)P.arena=null;q[129]=(q[129]|0)+1;if(who!==100)q[24]=1;}}   /* an opponent in the Pits */
  }else if(!n.npc.made&&((who>=129&&who<=143)||who===168||who===149)){if(!(who===141&&(c[1]|0)>=8)){n.npc.hp=Math.max(1,Math.floor((m.hit_points||3)/3)-1);alarm(g,Math.floor(n.fx),Math.floor(n.fy));return false;}}   /* the castle's own people do not die: the guards come */
  const q1=(i,v)=>{q[i]=v===undefined?1:v;};
  switch(who){
    case 75:if(!dead&&n.id!==94){n.id=94;n.npc.hp=92;n.npc.max=92;n.npc.goal=5;n.act='idle';g.ui.changed('things');return false;}break;   /* a guard who is something else */
    case 3:return true;
    case 6:if(dead)q1(4);break;            /* Bishop */
    case 11:q1(10);break;                  /* Freemis */
    case 31:if(dead){P.vars[243]=1;g.theft({owner:21});}break;   /* Lord Umbria */
    case 32:if(dead){for(const k of g.npcs())if(k!==n&&k.act!=='dying'&&(g.R.mon.get(k.id)||{}).race===23)g.bury(k);q1(7);setOff(g,1,2);}break;   /* Praecor Loth: his liches fall with him */
    case 44:if(dead){q1(66);c[15]=(c[15]|0)+1;}break;   /* Mystell */
    case 45:q1(69,dead?1:0);break;         /* Altara */
    case 47:if(!dead){if(g.no>>3===2){if(q[54]){n.act='dying';n.t=0;n.npc.hp=0;g.lift(n);g.ui.changed('things');return false;}return yields(g,n);}   /* Mors Gotha: in Killorn Keep she only speaks, then is gone */
        yields(g,n);q1(64);c[15]=(c[15]|0)+1;return true;}break;
    case 49:if(dead)q1(123);break;         /* Relk */
    case 58:if(dead){q[134]=(q[134]|0)+1;if(q[134]>=2){q1(50);q[134]=24;}}return true;
    case 72:if(dead){q1(53);c[15]=(c[15]|0)+1;}break;   /* Mokpo */
    case 98:q1(25);if(won)q[129]+=3;break;      /* Zaria */
    case 99:if(dead){q1(121);if(!q[23])q[129]=(q[129]|0)+6;}break;   /* Dorstag */
    case 101:if(dead){q1(65);c[15]=(c[15]|0)+1;if(q[22]&&!q[23])q[22]=0;if(q[23])q[129]=(q[129]|0)+6;}break;   /* Blog */
    case 100:if(won)q[129]--;if(q[28])return true;/* falls through: Krilner */
    case 128:if(who===128&&q[119])return true;if(!dead){if(firstTime(g,n,50))return yields(g,n);return true;}break;   /* and Fissif: beaten once, they speak */
    case 139:if(dead&&(c[1]|0)>=11&&n.npc.xhome>=20&&n.npc.xhome<=22&&n.npc.yhome>=37&&n.npc.yhome<=39)alarm(g,18,40);return true;   /* Nelson */
    case 140:if(dead){const was=c[1]|0;yields(g,n);c[1]=Math.max(was,(c[3]|0)>=6?14:13);}return true;   /* Patterson */
    case 141:return true;
    case 145:if(!dead){const w=g.weapon();if(!w||w.id!==10){n.npc.hp=1;n.npc.goal=5;return false;}w.id=199;c[1]=(c[1]|0)+1;q1(11);g.ui.changed('inv');}break;   /* the Listener: only the jewelled dagger ends it, and breaks */
    case 152:if(dead){setOff(g,58,18);setOff(g,60,18);q1(122);}break;   /* Bliy Skup Ductosnore */
  }
  return done();}

/* The fights in the Pits of Carnage (UW2.EXE 0x765F8, the talks' babl_hack): P.arena lists the opponents still standing, quest 129 your
   wins, quest 133 the prize to be paid. A fight agreed on in a talk begins when the talk ends */
const FIGHT=[31,31];
/* Jospur's fights: so many of his warriors at once, in one of the four corners: a wedge with its point nearest the middle, a fifth at the side */
function pitFighters(g,count,corner,tough){const sx=corner===1||corner===2?-1:1,sy=corner>1?-1:1,at=[],list=[];let left=count;
  if(left===5){at.push([6,4,99]);left--;}for(let c=0;c<3&&left>0;c++)for(let s=0;s<=c&&left>0;s++){at.push([s+4,c-s+4,tough]);left--;}
  for(const [dx,dy,t] of at){let id=rnd(16)?120+rnd(2):117+rnd(3),fierce=0;if(rnd(3)<t){fierce=1;const r=rnd(5);if(r<2){id=r?123:92;fierce=0;}}
    const x=FIGHT[0]+sx*dx+.5,y=FIGHT[1]+sy*dy+.5,f=g.w.floorH(x,y);if(!g.w.open(x,y)||g.npcs().some(k=>Math.hypot(k.fx-x,k.fy-y)<.3))continue;const n=g.spawn(id,x,y,0,f);if(!n)continue;Object.assign(n.npc,{fierce,whoami:102,talked:1});list.push(n.i);}
  return list;}
function pitTalk(g,C,a){const P=g.P,q=P.quest;switch(a[0]){
    case 0:C.arena=[C.npc.i];return 0;
    case 1:{const r=P.coward?1:0;P.coward=0;return r;}   /* did you run from it? (asked once) */
    case 2:{const l=pitFighters(g,Math.max(0,Math.min(5,a[1]|0)),a[2]|0,a[3]|0);q[133]=[0,0,8,12,20,40][l.length]|0;C.arena=l.length?l:null;return l.length;}
    case 3:{const r=q[133]|0;q[133]=0;return r;}
    case 4:return P.arena&&P.arena.length?1:0;
    case 5:for(const n of g.npcs())if(n.npc.whoami===a[1])n.npc.made=1;return 0;   /* Nelson: this one of the castle's people may be fought like any other (Patterson, once he is found out) */
    /* 7: Merzan wears down a wand: its spell loses so many charges, and with none left is lost four times in ten (0x369B1). 8: Kintara wants so many
       times the gain. 9: Merzan's prices look worse to you by this much */
    case 7:{const o=g.handles[a[1]-1],k=o&&!o.isq&&g.kids(o).find(q=>q.id===288);if(!k||!(k.flags&4))return 0;const q=k.quality-a[2];if(q>=0)k.quality=Math.min(63,q);else if(Math.floor(Math.random()*10)<4)o.kids.splice(o.kids.indexOf(k),1);return Math.max(0,q);}
    case 8:if(C.bargain)C.bargain.greed*=a[1];return C.bargain?C.bargain.greed:0;
    case 9:if(C.bargain)C.bargain.extra=a[1];return a[1];
    case 10:return ['ring1','ring2'].some(s=>P.wear[s]&&P.wear[s].id===53)?1:0;   /* the Guardian's signet ring is on your finger */
  }g.ui.log('talk: babl_hack('+a.join(', ')+') does nothing yet');return 0;}

function install(Game){
  /* returns true when the trap's chain should carry on */
  Game.prototype.special=function(o,x,y,src,d){const f=(this.G.uw2?two:one)[o.quality];if(!f){this.ui.log('special trap '+o.quality+' (owner '+o.owner+') does nothing yet');return true;}return f.call(this,o,x,y,src,d)!==false;};
  Game.prototype.fallen=function(n,dead){return !n.npc||(this.G.uw2?fell2:fell1)(this,n,dead);};
  Game.prototype.pitTalk=function(C,a){return pitTalk(this,C,a);};
  /* leaving a fight in the Pits: your wins and the prize are gone, the others give up, and the first of them has words for you (UW2.EXE 0x878BF) */
  Game.prototype.fled=function(speak){const P=this.P,q=P.quest,l=P.arena;if(!l||!l.length)return;P.arena=null;P.coward=1;let first=null;for(const n of this.npcs())if(l.includes(n.i)){n.npc.attitude=1;n.npc.goal=1;n.npc.gtarg=0;first=first||n;}q[129]=0;q[133]=0;if(speak&&first)this.talkTo(first);};
  Game.prototype.newVoidPuzzle=function(){for(let i=101;i<=105;i++)this.P.vars[i]=255;};
}
const api={install,VEND};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWSpecial=api;
})(typeof self!=='undefined'?self:this);
