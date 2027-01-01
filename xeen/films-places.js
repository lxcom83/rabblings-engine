/* The short films at the ways into places: a tower's keeper, a mine's dwarf or a town's gatekeeper, a dungeon's guardian, the sphinx. Each looks at what
   the party carries, says its piece and lets it in or sends it off. Order, places and times read by us from the CD's XEEN.DAT (services 8 to 11 and 13: 23cd:12da,
   0726, 1cc2, 02fb; the paths at 47ca:0 to 47f7:0); pictures, voices and words are the player's files'. They are drawn over the game's own screen.
   Our own code, on film.js. side: 0 Clouds, 1 Darkside. */
(function(root){
'use strict';
const X=0x800,whole=(f,n)=>{f.draw(n,0,0,0);f.draw(n,1,160,0);};
/* up=[left xs, right xs, ys, third xs]: the scene comes nearer (or goes off again) in steps of size */
async function zoom(f,n,up,from,away,third,over){const step=async i=>{f.mark();if(!over)f.back();f.draw(n,0,up[0][i],up[2][i],i);if(up[1])f.draw(n,1,up[1][i],up[2][i],i);if(up[3])f.draw(n,third,up[3][i],up[2][i],i);f.show();await f.wait(1);};
 if(away){for(let i=0;i<=from;i++)await step(i);f.back();f.show();}else for(let i=from;i>=0;i--)await step(i);}
/* one line spoken; draw() paints a frame, each so many ticks */
async function speak(f,v,ticks,draw,words){if(v)f.voc(v);do{f.mark();draw();if(words)f.tell();else f.show();await f.wait(ticks);}while(f.playing()||(words&&f.saying()));}
const TOWER=[[[0,-10,-20,-30,-40,-49,-49,-49,-49,-49,-49,-49,-49,-49],null,[0,12,25,37,45,50,56,61,67,72,78,83,89,94]],
 [[0,2,6,8,11,14,17,21,27,35,43,51,60,67],[160,152,146,138,131,124,117,111,107,105,103,101,100,97],[0,6,12,17,23,29,36,42,49,54,61,68,73,77],[0,-3,-4,-7,-9,-11,-13,-14,-13,-10,-7,-4,0,-1]]];
async function tower(f,side,ok,o){const T=['tower.vga','tower1.zom'][side],K=['freap.vga','tower2.zom'][side],up=TOWER[side],sky=2+(o.night?1:0);f.keep();f.say(ok?2:3,1,200);await zoom(f,T,up,13,false,sky,true);
 const room=()=>{f.draw(T,0,0,0);if(side){f.draw(T,1,160,0);f.draw(T,sky,0,0);}};
 if(side)for(let x=-200;x<0;x+=16){f.mark();room();f.draw(K,0,x,0,0,X);f.draw(K,5,x+160,0,0,X);f.show();await f.wait(1);}
 else for(let x=200;x>=0;x-=16){f.mark();room();f.draw(K,0,x,0,0,X);f.show();await f.wait(1);}
 f.volume(0x30);room();const talk=()=>{const n=f.rnd(0,4);if(side){f.draw(K,n,0,0);f.draw(K,n+5,160,0);}else{f.draw(K,0,0,0);f.draw(K,n,0,0);}},still=()=>{f.draw(K,0,0,0);if(side)f.draw(K,5,160,0);f.show();};
 await speak(f,side?(ok?'howdid1.voc':null):ok?'reaper12.voc':'reaper14.voc',2,talk,true);still();f.mark();await f.wait(7);
 await speak(f,side?(ok?'goin1.voc':'needkey1.voc'):ok?'reaper13.voc':'reaper15.voc',2,talk);still();if(!ok)await zoom(f,T,up,13,true,sky);f.volume(0x5f);}
const SPHINX=[[0,-5,-10,-15,-20,-17,-12,-7,0],[160,145,130,115,100,93,88,83,80],[0,0,0,6,11,16,20,23,28]];
async function sphinx(f,side,ok){const S='sphinx.vga';f.say(ok?6:7,1,200);f.keep();await zoom(f,S,SPHINX,8);f.volume(0x30);const V=ok?['sphinx10.voc','sphinx11.voc','sphinx12.voc']:['sphinx13.voc','sphinx14.voc'];
 for(const v of V){await speak(f,v,1,()=>{whole(f,S);f.draw(S,f.rnd(2,10),0,0);},true);whole(f,S);f.show();if(!f.digital())break;}
 f.volume(0x5f);if(!ok)await zoom(f,S,SPHINX,8,true);}
const DUNG=[[[0,-5,0,6,10,13,17,20,23,26,29,31],[160,145,140,136,130,123,117,110,103,96,89,81],[0,0,0,0,0,5,10,15,20,25,30,35]],[[0,0,1,1,1,0,-9,-20,-21],[160,150,141,131,121,110,91,70,57],[0,6,12,18,24,30,29,23,25]]];
async function dungeon(f,side,ok){const B=['golmback.vga','dung1.zom'][side],K=['golem.vga','dung2.zom'][side],last=side?8:11,up=DUNG[side];f.say(ok?4:5,1,200);f.keep();await zoom(f,B,up,last);if(!side){f.volume(0x30);f.voc('ogre.voc');}
 const both=(x)=>{f.draw(K,0,x,0,0,x?X:0);f.draw(side?'dung3.zom':K,side?0:1,x+160,0,0,x?X:0);};
 for(let x=-200;x<0;x+=16){f.mark();whole(f,B);both(x);if(!side)f.draw(K,2,x+f.rnd(0,9)-5,f.rnd(0,9)-5,0,X);f.show();if(!side&&!f.playing())f.voc('ogre.voc');await f.wait(1);}
 const still=()=>{whole(f,B);both(0);if(!side)f.draw(K,2,0,0);f.show();},talk=()=>{whole(f,B);if(side){const n=f.rnd(0,6);f.draw(K,n,0,0);f.draw('dung3.zom',n,160,0);}else{both(0);f.draw(K,2,f.rnd(0,9)-3,f.rnd(0,5)-3);}};
 still();while(f.playing())await f.breath();f.volume(0x30);await speak(f,side?'what2.voc':ok?'golem13.voc':'golem15.voc',1,talk,true);still();f.mark();await f.wait(side?10:1);if(!side){f.voc('ogre.voc');while(f.playing())await f.breath();}
 await speak(f,side?(ok?'go2.voc':'key2.voc'):ok?'golem14.voc':'golem16.voc',1,talk);still();f.volume(0x5f);if(!ok)await zoom(f,B,up,last,true);}
const GATE=[[[0,-5,-7,-8,-11,-9,-3,1,6,10,15,18,23],[160,145,133,122,109,101,97,91,86,80,75,68,63],[0,0,4,9,13,15,20,24,30,37,45,51,58]],[[0,4,6,8,11,12,15,17,19,22,25],[160,154,146,138,131,122,115,107,99,92,85],[0,12,25,36,38,40,41,42,44,45,50],[0,-1,-4,-7,-9,-13,-15,-18,-21,-23,-25]]],
 COME=[[[0,-2,-4,-6,-8,-10,-12,-14,-16,-18,-20,-20,-20,-20,-20,-20],[0,12,25,37,50,62,75,87,100,112,125,137,150,162,175,187]],[[0,10,20,30,40,50,60,70,80,90,100,110,120,130,140,150],[0,12,25,37,50,62,75,87,100,112,125,137,150,162,175,186]]];
async function gate(f,side,ok,o){const N=side?['town1.zom','town2.zom','town3.zom']:['dwarf1.vga','dwarf3.vga','dwarf2.vga'];let i;f.say(side?(ok?7:8):1,1,200);f.keep();await zoom(f,N[0],GATE[side],side?10:12,false,2+(o.night?1:0));f.keep();
 for(i=15;i>=0;i--){f.mark();f.back();f.draw(N[1],0,COME[side][0][i],COME[side][1][i],i);f.show();await f.wait(1);}
 f.volume(0x30);f.back();f.draw(N[1],0,0,0);f.show();const V=side?['pass2.voc',ok?'ok2.voc':'back2.voc']:['dwarf10.voc','dwarf11.voc','dwarf12.voc'];
 for(i=0;i<V.length;i++){if(side&&i===1){f.draw(N[1],0,0,0);f.draw(N[2],0,0,0);f.tell();f.mark();await f.wait(7);}await speak(f,V[i],2,()=>{f.draw(N[1],0,0,0);f.draw(N[2],f.rnd(0,9-side),0,0);},true);if(!f.digital())break;}
 f.draw(N[1],0,0,0);if(!side)f.draw(N[2],1,0,0);f.show();f.volume(0x5f);}
/* everyone is down: the game's screen burns away and Death laughs (0564:032f). Swords shows a picture of its own instead (055f:032f) */
const DEATHY=[196,187,179,169,159,147,138,127,113,101,86,73,60,48,36,23,10];
async function fallen(f,side){let i,j;f.keep();f.voc('fire.voc');for(i=0;i<36;i+=2){f.mark();f.back();const F='fire'+(1+Math.floor(i/10))+'.vga';f.draw(F,i%10,0,0);f.draw(F,i%10+1,160,0);for(j=0;j<i/2;j++){f.draw('death.vga',2*j,0,DEATHY[j]);f.draw('death.vga',2*j+1,160,DEATHY[j]);}f.show();await f.wait(1);}
 f.draw('death.vga',34,0,0);f.draw('death.vga',35,160,0);f.show();f.keep();f.voc(side?'laff1.voc':'xeenlaff.voc');await laugh(f,side,i=>{f.back();if(i)f.draw('death1.vga',i-1,0,0);f.show();});f.back();f.show();if(!side){await XeenFilms.parchment(f,true);await f.fadeOut(4);}}
async function laugh(f,side,draw){let again=0;for(let i=0;i<=(side?10:23);i++){f.mark();draw(i);if(!side&&(i===1||i===11))f.fx(33);await f.wait(2);if(!side&&i===15)f.fx(34);if(i===10-side&&again<side+1){i=-1;again++;}if(!f.playing()&&f.digital())break;}}
async function swordsLost(f){f.raw('blank.raw');f.pal('scr.pal');f.draw('lose.int',0,0,0);f.draw('lose.int',1,160,0);await f.fadeIn(0x81);f.voc('laff1.voc');while(f.playing())await f.breath();await f.steady(()=>f.press());await f.fadeOut(4);}
async function swordsWon(f){f.raw('blank.raw');f.pal('scr.pal');f.draw('win.int',0,0,0);f.draw('win.int',1,160,0);await f.fadeIn(0x81);f.voc('ch1.voc');await f.steady(()=>f.press());await f.fadeOut(4);}
/* one night in twenty Alamar is in the party's dreams (1813:0e15) */
async function dream(f){await f.fadeOut(4);f.raw('scene1.raw');await f.fadeIn(4);f.mark();await f.wait(7);for(const v of ['dreams2.voc','laff1.voc']){f.voc(v);while(f.playing())await f.breath();}f.mark();await f.wait(7);await f.fadeOut(4);}
root.XeenFilms=Object.assign(root.XeenFilms||{},{dream,tower,sphinx,dungeon,gate,fallen,swordsLost,swordsWon});
})(window);
