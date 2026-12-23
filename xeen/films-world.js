/* World of Xeen's own films: the Darkside opening, the Clouds opening and the three endings (Clouds, Darkside, the whole World), scene by scene in the
   order, places and times of the CD's film program (WORLD\XEEN.EXE: 07a9:00fd, 04e7:0006, 05b4:0008, 0a81:000e, 0cca:00f9, read by us). Every picture,
   sound, song and spoken word comes from the player's files; here are only the names of the files, where on the screen they go and when. Our own code,
   written on film.js. A time is in ticks of 1/18.2 second. */
(function(root){
'use strict';
const X=0x800,LOW=0x4000;
/* where the great dragon's head, eye and claws are in each of the 32 steps of its breathing (data at 1aa5:2436 .. 25f6) */
const HEADY=[-3,-3,-3,-3,-3,-3,-3,-3,-1,0,0,0,0,0,0,0,-1,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3,-3],HEAD=[0,0,0,0,0,0,0,0,0,1,2,3,3,3,2,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
 PAWX=[146,145,143,141,141,141,141,141,141,141,141,142,143,144,145,146,146,146,146,146,146,146,146,146,146,146,146,146,146,146,146,146],PAWY=[143,143,143,143,143,143,143,143,143,143,143,143,143,143,143,143,143,143,144,145,145,145,145,145,145,145,145,144,143,143,143,143],
 HANDX=[223,222,220,219,219,219,219,219,219,219,219,219,219,219,219,219,219,219,220,220,220,220,220,220,220,220,220,220,220,220,220,221],HANDY=[116,116,116,117,117,117,117,117,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118,118],
 WAVEX=[223,208,187,158,129,104,85,70,61,53,49,46,46,49,53,56,61,67,72,82,91,103,117,130,142,156,170,184,199,210,221,227],WAVEY=[116,111,105,103,101,96,93,92,92,95,98,100,104,107,107,105,102,100,98,99,101,104,107,109,110,111,114,115,115,116,116,118];
function dragon(f,d,wave,top){f.draw('claw.int',5,PAWX[d],PAWY[d],0,X);f.draw('claw.int',6,top?top[0]:0x95,top?top[1]:0xb8);f.draw('dragon1.int',HEAD[d],0x8b,HEADY[d],0,X);f.draw('claw.int',d%5,wave?WAVEX[d]:HANDX[d],wave?WAVEY[d]:HANDY[d],0,X);}
/* the parchment that a hand unrolls over the picture, or rolls up from it (03e6:0292) */
const ROLL=[[29,23,15,-5,-11,-23,-49,-71],[165,171,198,218,228,245,264,281]];
async function parchment(f,away,fade){
 const hand=i=>f.draw('hand'+String(i).padStart(2,'0')+'.vga',0,0,0),marb=i=>f.draw('marb'+String(1+Math.floor(i/5)).padStart(2,'0')+'.vga',i%5,0,0);f.keep();
 const roll=d=>{f.draw('hand14.vga',0,ROLL[0][d],0,0,X);f.draw('hand15.vga',0,ROLL[1][d],0,0,X);};
 const step=async first=>{while(f.since()<1)await f.wait(1);f.show();if(first&&fade)await f.fadeIn(2);};
 if(!away){let d=0;for(let i=0;i<22;i++){f.mark();f.back();if(i<14)hand(i);else roll(d++);if(i<20)marb(i);await step(i===0);}f.back();}
 else{let d=7;for(let i=22;i>0;i--){f.mark();f.back();if(i<=14)hand(i-1);else roll(d--);if(i<=20)marb(i-1);await step(false);}f.draw('hand00.vga',0,0,0);f.draw('marb01.vga',0,0,0);}
 f.show();}
/* the dragon with a page of words, one page after another (03e6:0001) */
async function pages(f,...texts){let d=0;f.room(39,12,8,150,190,0);f.raw('3room.raw');f.keep();f.pal('dark.pal');dragon(f,0);d=1;f.show();await f.fadeIn(4);
 await f.steady(async()=>{for(const t of texts.filter(Boolean)){f.clearKeys();for(;;){f.mark();f.back();dragon(f,d,false,[0x91,0xb9]);
  f.print(39,'\x0cd\x0b001\t001'+t+'\x03c\t000\x0b180Press a Key!\x03l');f.print(39,'\x0c04\x0b000\t000'+t+'\x03c\t000\x0b180Press a Key!\x03l\x0cd');d=(d+1)%32;f.show();await f.wait(3);if(f.key())break;}}});}
/* ---------- the Darkside opening. later: seen before, so only the two companies' signs ---------- */
async function darkOpening(f,later){let i,d;
 f.pal('dark.pal');f.raw('nwc1.raw');f.hold(0);f.raw('nwc2.raw');f.hold(1);f.along(0);f.show();await f.fadeIn(4);f.fx(1);
 let p=0,k=0;for(i=0;i<55;i++){f.mark();f.down(0);f.draw(['nwc1.int','nwc2.int','nwc3.int'][p],k,0,0);f.show();
  if(i===17){f.voc('dragon1.voc');}else if(i===34||i===44){k=0;p++;}else if(i===35)f.voc('dragon2.voc');else k++;await f.wait(2);}
 for(i=0;i<42;i++){f.mark();f.down(200);f.draw('nwc4.int',i,0,0);f.show();if(i===3)f.fx(40);else if(i===11||i===33)f.fx(i===11?0:2);else if(i===27||i===30)f.fx(3);else if(i===31)f.voc('dragon3.voc');await f.wait(2);}
 await f.wait(10);f.volume(0x5f);f.forget();f.raw('jvc.raw');await f.fadeOut(8);f.show();if(!later)f.song('bigtheme.m');await f.fadeIn(4);f.mark();await f.wait(60);if(later){await disc(f);return;}
 /* the pyramid rises, the title over it */
 await f.fadeOut(8);f.raw('pyramid3.raw');f.keep();f.raw('pyramid2.raw');f.hold(0);f.back();f.hold(1);
 let left=200,at=0,step=0,first=true,cnt=0,fr=0;while(left>0){f.mark();f.down(at);f.draw('title.int',0,0,0);if(fr)f.draw('title.int',fr,0,0);cnt=(cnt+1)%4;if(!cnt)fr=(fr+1)%10;f.show();if(!step)step=1;left-=step;at=Math.min(200,at+step);await f.wait(1);if(first){await f.fadeIn(4);first=false;}}
 f.down(200);f.keep();f.show();f.drop();f.mark();await f.wait(30);
 const AX=[0,5,10,15,20,25,30,35,40,45,50,55,58,60,62],BX=[160,155,150,145,140,135,130,125,120,115,110,105,98,90,82],Y=[0,5,10,15,20,25,30,35,40,40,39,37,35,33,31];
 for(i=14;i>=0;i--){f.mark();f.back();f.draw('pyratop.int',0,AX[i],Y[i],i);f.draw('pyratop.int',1,BX[i],Y[i],i);f.show();if(i===2)f.volume(0x30);await f.wait(2);}
 f.keep();f.voc('pharoh1a.voc');f.say(0,8);let part=0;
 for(i=0;i<19;i++){f.mark();f.back();f.draw('pyramid.int',i,0x84,0x3e);f.tell();if(!f.playing()&&!part){f.voc('pharoh1b.voc');part=1;}while(f.since()<4){f.tell();await f.breath();}}
 while(f.playing()||f.saying()){f.tell();await f.breath();}
 await f.fadeOut(4);f.drop();f.forget();
 /* the Pharaoh's dragon walks into the room */
 f.raw('2room.raw');f.hold(1);f.raw('3room.raw');f.hold(0);f.raw('1room.raw');f.keep();const RX=[102,103,104,104,104,103,102,101,101,101],RY=[30,29,28,27,26,25,24,25,26,28],LOOK=[9,9,9,9,9,8,8,8,8,9,9,9,9,9,0,1,2,3,4,5,6,7,8,9,9,9,9,9,8,8,8,8,9,9,9,9];
 let speed=2*step,look=0,hold=0,talk=0;d=0;f.along(320);f.draw('dragon.int',9,RX[0],RY[0],0,X);f.say(1,25);f.tell();await f.fadeIn(4);const V=['pharoh2b.voc','pharoh2c.voc','pharoh2d.voc','pharoh2e.voc'];let x=320,waitFrom=f.ticks();
 for(;;){f.mark();f.along(Math.max(0,x));f.draw('dragon.int',LOOK[look],RX[d],RY[d],0,X);f.tell();if(x===320)f.voc('pharoh2a.voc');
  if(!f.playing()&&talk<4)f.voc(V[talk++]);if(!f.playing()&&talk>=4&&!f.saying()&&(f.digital()||f.ticks()-waitFrom>=220)&&x<=0)break;
  if(++hold>2){if(d===5)f.fx(7);if(d===0)f.fx(8);d=(d+1)%10;hold=0;look=(look+1)%36;}await f.wait(1);x-=speed;if(x<-1e6)break;}
 f.quiet();await f.fadeOut(4);f.drop();f.forget();
 /* the crystal ball: the queen, the monsters, the wizard */
 f.raw('ball.raw');f.keep();const ball=()=>{f.back();if(d)f.draw('ball.int',d-1,0,0);},turn=()=>{d=(d+1)%32;};
 const wave=async(fade)=>{for(i=0;i<32;i++){f.mark();d=i;ball();dragon(f,d,true);if(f.saying())f.tell();else f.show();if(!i&&fade)await f.fadeIn(4);await f.wait(3);}d=0;};
 await wave(true);f.say(9);f.fx(42);
 for(i=0;i<11;i++){f.mark();ball();if(i===6){f.voc('pharoh3.voc');f.fx(0);}dragon(f,d);if(i>3)f.draw('queen.int',0,9,57);f.draw('fizzle.int',i,9,57);turn();if(i>6)f.tell();else f.show();await f.wait(3);}
 talk=0;let shot=0;do{f.mark();ball();if(!f.playing()&&talk<3&&!f.saying()){if(!talk)f.say(10);else f.start(0);f.voc(['queen1.voc','queen2.voc','queenhis.voc'][talk++]);if(talk===3)shot=7;}
  dragon(f,d);if(!shot)f.draw('queen.int',talk?f.rnd(0,5):0,9,57);else{f.draw('queen.int',shot<17?shot:0,9,57);if(shot<17)shot++;}turn();f.tell();await f.wait(3);}while(talk<3||f.playing()||f.saying());
 f.voc('pharoh4.voc');f.say(11);do{f.mark();ball();dragon(f,d);f.draw('queen.int',0,9,57);turn();f.tell();await f.wait(3);}while(f.playing()||f.saying());
 f.voc('dark3.voc');talk=1;f.say(12);do{f.mark();ball();dragon(f,d);f.draw('darklord.int',talk===1?f.rnd(0,3):0,9,57);f.tell();turn();await f.wait(3);if(!f.playing()){if(talk===1)f.voc('pharoh5a.voc');else if(talk===2)f.voc('pharoh5b.voc');else f.voc('laff1.voc');talk++;}}while(talk<4||f.saying());
 f.fx(42);f.say(13);talk=0;for(i=10;i>=0;i--){f.mark();ball();if(!f.playing()&&!talk){f.voc('laff1.voc');talk=1;}dragon(f,d);if(i>3)f.draw('darklord.int',f.rnd(0,3),9,57);f.draw('fizzle.int',i,9,57);turn();f.tell();await f.wait(3);}
 f.fx(0);do{f.mark();ball();dragon(f,d);turn();f.tell();await f.wait(3);}while(f.playing()||f.saying());
 await wave();f.say(14);f.fx(42);for(i=0;i<11;i++){f.mark();ball();dragon(f,d);if(i>3)f.draw('goon.int',0,9,57);turn();if(i===6)f.voc('pharoh6w.voc');f.draw('fizzle.int',i,9,57);if(i>6)f.tell();else f.show();await f.wait(3);}
 talk=0;shot=0;do{f.mark();ball();if(!f.playing()&&!talk&&!f.saying()){f.say(15);f.voc('alamar1.voc');talk=1;f.fx(0);}dragon(f,d);f.draw('goon.int',talk?shot:0,9,57);shot=(shot+1)%17;turn();f.tell();await f.wait(3);}while(!talk||f.playing()||f.saying());
 talk=0;f.say(16);f.fx(42);for(i=10;i>=0;i--){f.mark();ball();if(!f.playing()&&!talk){f.voc('pharoh7t.voc');talk=1;}dragon(f,d);if(i>4)f.draw('goon.int',0,9,57);f.draw('fizzle.int',i,9,57);turn();f.tell();await f.wait(3);}
 f.fx(0);await wave();f.fx(42);f.say(17);for(i=0;i<11;i++){f.mark();ball();dragon(f,d);if(i>3)f.draw('wizard.int',0,9,57);turn();if(i===5)f.voc('pharoh8.voc');f.draw('fizzle.int',i,9,57);if(i>6)f.tell();else f.show();await f.wait(3);}
 talk=0;do{f.mark();ball();if(!f.playing()&&talk<2&&!f.saying()){if(!talk)f.say(18);else f.start(0);f.voc(['ellinger.voc','pharoh9a.voc'][talk++]);f.fx(0);}dragon(f,d);f.draw('wizard.int',talk===1?f.rnd(0,3):0,9,57);turn();f.tell();await f.wait(3);}while(talk<2||f.playing()||f.saying());
 f.fx(42);for(i=10;i>=0;i--){f.mark();ball();dragon(f,d);if(i>4)f.draw('wizard.int',0,9,57);f.draw('fizzle.int',i,9,57);turn();f.show();await f.wait(3);}
 talk=0;f.say(19);do{f.mark();f.back();if(!f.playing()&&!talk){f.voc('pharoh9b.voc');talk=1;}if(d)f.draw('ball.int',d-1,0,0);dragon(f,d);turn();f.tell();await f.wait(3);}while(f.playing()||!talk||f.saying());
 /* the orb flies out and is lost */
 f.fx(0);await f.fadeOut(4);f.forget();f.pal('fly.pal');f.raw('fly.raw');f.keep();f.say(6,0);f.tell();await f.fadeIn(4);f.voc('pharoh11.voc');
 for(i=0;i<35;i++){f.mark();f.back();f.draw('fly.int',i,0,0);f.tell();if(i===16||i===28)f.fx(43);await f.wait(2);}
 f.fx(0);await f.fadeOut(4);f.volume(0x5f);f.forget();f.raw('bird.raw');f.keep();f.show();await f.fadeIn(4);
 for(i=0;i<81;i++){f.mark();f.back();f.draw('bird'+String(1+(i>>3)).padStart(2,'0')+'.int',i&7,0,0);f.show();if(i===1){f.voc('comet.voc');f.fx(43);}else if(i===16||i===39)f.fx(43);else if(i===21)f.voc('comet.voc');else if(i===56)f.voc('screech.voc');else if(i===61)f.voc('disint.voc');else if(i===73)f.voc('laff1.voc');await f.wait(2);}
 f.fx(0);f.raw('drop.raw');f.keep();f.show();for(i=0;i<39;i++){f.mark();f.back();f.draw('drop'+(1+Math.floor(i/12))+'.int',i%12,0,0);f.show();if(i===9)f.voc('branch.voc');else if(i===22)f.voc('vine.voc');await f.wait(2);}
 f.voc('thud.voc');await f.fadeOut(24);f.forget();f.raw('end.raw');f.keep();f.show();await f.fadeIn(4);f.mark();f.hush(4000);
 for(i=0;i<19;i++){f.mark();f.back();f.draw('end'+(1+(i>>3))+'.int',i&7,0,0);f.show();await f.wait(4);}
 f.keep();f.mark();await f.wait(20);const TX=[0,5,10,15,20,25,30,35,40,45,50,55],TB=[160,155,150,145,140,135,130,125,120,115,110,105],TY=[0,5,10,15,20,25,30,36,44,51,57,62];
 for(i=11;i>=0;i--){f.mark();f.back();f.draw('title2.int',0,TX[i],TY[i],i);f.draw('title2.int',1,TB[i],TY[i],i);f.show();await f.wait(2);}
 await disc(f);}
/* the golden disc with the X */
async function disc(f){let i,k;f.keep();await f.fadeOut(4);f.forget();f.pal('firemain.pal');f.raw('firemain.raw');f.keep();f.show();await f.fadeIn(4);f.mark();await f.wait(10);
 for(i=0;i<28;i++){if(i===17)f.voc('explosio.voc');else if(i<17&&!f.playing())f.voc('rumble.voc');f.mark();f.back();f.draw('wfire'+(1+Math.floor(i/5))+'.int',i%5,0,45);f.show();await f.wait(2);}
 f.keep();for(k=0;k<2;k++)for(i=0;i<21;i++){f.mark();f.back();f.draw('wfire7.int',i,0,45);f.show();if(i===0||i===11)f.voc('thud.voc');else if(i===3)f.fx(60);await f.wait(2);}
 f.mark();await f.wait(10);}
/* ---------- the Clouds opening: Crodo tells what became of the land ---------- */
const CROWD=['crodo1.voc','crodo2.voc','iamking.voc','crodo3.voc','ya1.voc','crodo4a.voc','crodo4b.voc','crodo4c.voc','xeenlaff.voc','tiger2&.voc','crodo5.voc','crodo6.voc','xeenlaff.voc','tiger2&.voc'],WHICH=[0,1,0,2,0,3,4,5,0,0,6,7,0,0];
/* Crodo's mouth, and when each new shape begins, in ticks from the start of a piece (1aa5:1bc8 and 19d8) */
const MOUTH=[[4,2,3,0,2,3,2,0,1,1,3,4,3,2,4,2,3,4,3,4,3,2],[3,2,3,2,4,3,0,3,2,2,3,1,2,3,3,3,2,3,2,3,2,0,3,2],[2,4,3,1,2,3,0,3,4,3,2,3,0,3,2,3,2,1],[2,4,3],[2,1,2,3,4,2,2,3,2,3,3,4,2,4,2,0,3,2,3,2,3],[2,3,0,2,3,2,0,2,3,2,4,2,1],[4,0,3,2,3,1,3,2,0,2,4,2,3,2,3,2],[2,3,4,3,4,0,2,3,2,4,1,2,4,3,2,3,0,2,2,0,3,2,3,2]],
 WHEN=[[2,5,6,9,10,11,12,13,14,23,25,29,31,35,38,41,42,45,50,52,55,56,57],[1,4,6,8,9,11,13,15,17,18,19,22,28,29,30,31,0,39,0,44,0,50,51,0,54],[4,6,9,11,13,15,19,21,23,25,27,28,31,35,39,40],[2,5,7],[1,3,4,5,9,10,11,13,15,18,23,26,31,33,36,37,41,43,45,48],[9,0,12,14,17,20,23,27,29],[2,4,8,11,13,15,16,17,19,21,24,24,27,34,35],[5,7,10,11,13,17,19,22,23,26,30,32,34,40,43,47,52,53,55,57,60,62]];
async function cloudsOpening(f){let i;
 f.pal('intro1.pal');f.raw('logobak.raw');f.keep();f.show();await f.fadeIn(128);f.fx(1);
 for(i=0;i<80;i++){f.mark();f.back();f.draw(i<65?'logo.vga':'logo1.vga',i<65?i:i-65,0,0);f.show();if(i===37){f.fx(0);f.fx(53);f.voc('fire.voc');}else if(i===52||i===60)f.fx(3);else if(i===64)f.fx(2);else if(i===66){f.fx(52);f.voc('meangro&.voc');}await f.wait(2);}
 f.back();f.show();f.mark();await f.wait(30);f.forget();f.song('mm4theme.m');f.raw('jvc.raw');await f.fadeOut(8);f.pal('mm4.pal');f.show();await f.fadeIn(4);f.mark();await f.wait(60);
 /* down from the stars to the lake and the wizard's tower */
 await f.fadeOut(8);f.pal('intro.pal');f.raw('blank.raw');f.keep();f.draw('stars.vga',0,0,0);f.draw('stars.vga',1,160,0);f.hold(0);f.draw('intro1.vga',0,0,0);f.hold(1);
 let left=200,at=0,step=0,k=-1,first=true;do{f.mark();f.down(Math.min(200,at));if(left<160)f.draw('xeen.vga',0,0,0);if(left<100){f.draw('xeen.vga',0,0,0);if(++k<14)f.draw('xeen1.vga',k,0,0);}f.show();if(!step)step=1;at+=step;left-=step;if(first){await f.fadeIn(4);first=false;}await f.wait(1);}while(left>0);
 f.back();f.draw('intro1.vga',0,0,0);f.hold(0);f.draw('lake.vga',0,0,0);f.hold(1);at=0;left=200;k=0;let once=false;
 do{f.mark();left-=step;at=Math.min(200,at+step);f.down(at);if(left<95){k++;if(k<44&&!once)f.draw('lake3.vga',k,0,left,0,X);else{k=0;once=true;}}f.draw('xeen.vga',0,0,0);f.show();await f.wait(1);}while(left>0);
 f.drop();f.draw('lake.vga',0,0,0,0,X);f.keep();k=0;f.mark();const start=f.ticks();while(f.ticks()-start<100){f.back();f.draw('lake2.vga',k,0,left,0,X);f.show();k=(k+1)%43;f.mark();await f.wait(1);}
 const LX=[0,5,10,15,20,25,30,35,40,44,48,52,56,60,64,68],RX=[160,155,150,145,140,135,130,125,120,114,108,102,96,90,84,78],TY=[0,6,12,17,20,23,26,29,32,35,38,41,44,47,50,51];
 for(i=15;i>=0;i--){f.mark();f.back();f.draw('lake2.vga',k,0,left,0,X);k=(k+1)%43;f.draw('wiztower.vga',0,LX[i],TY[i],i);f.draw('wiztower.vga',1,RX[i],TY[i],i);f.show();await f.wait(1);}
 f.draw('wiztower.vga',0,0,0);f.draw('wiztower.vga',1,160,0);f.keep();for(i=0;i<39;i++){f.back();f.draw('wiztwer2.vga',i,0,0);f.show();f.mark();await f.wait(2);}
 f.forget();await f.fadeOut(4);const NAMES=()=>f.print(0,f.words('King Burlock','\x0c00\x0b082\t040\x03cKing Burlock\x0b190\t040Peasants\x0b082\t247Lord Xeen\x0b190\t258Xeen\'s Pet\x0b179\t150Crodo')),room=()=>{f.draw('groupo.vga',0,0,0);f.draw('groupo.vga',1,160,0);};
 room();f.draw('crodo.vga',0,0,-5);NAMES();await parchment(f,false,true);f.volume(0x4b);f.back();f.show();f.say(0,1,800);
 let lord=0,pet=0,king=0,king2=0,mouth=0,n=0;
 for(let v=0;v<14;v++){f.voc(CROWD[v]);f.mark();let m=0;
  do{room();const act=v-2;
   if(act===0){king=(king+1)%5;f.draw('group.vga',king,0,0);lord=(lord+1)%9;}
   else if(act===2)lord=(lord+1)%9+9;
   else if(act===6||act===10){pet=(pet+1)%3;lord=(lord+1)%9;king2=(king2+1)%6+3;}
   else if(act===7||act===11){king2=(king2+1)%3;f.draw('group.vga',king2+43,178,134);lord=(lord+1)%9;pet=(pet+1)%15+3;}
   else{lord=(lord+1)%9;pet=(pet+1)%15+3;king2=(king2+1)%6+3;}
   f.draw('group.vga',lord+5,0,99);f.draw('group.vga',pet+24,202,12);if(!(++n%30))f.draw('group.vga',43,178,134);
   if(act===0||act===2||act===6||act===7||act===10||act===11){f.draw('crodo.vga',0,0,-5);NAMES();f.tell();await f.breath();await f.wait(f.since()+1);}
   else{f.draw('crodo.vga',mouth,0,-5);const w=WHICH[v];if(m>30)m=30;mouth=MOUTH[w][m]||0;NAMES();f.tell();while(f.since()<(WHEN[w][m]||0)&&(f.playing()||!f.digital()))await f.breath();m++;if(!f.digital()){await f.wait(f.since()+1);if(m>30)m=0;}}
  }while(f.playing()||f.saying());
  if(!f.digital())break;}
 f.volume(0x5f);}
/* ---------- the Clouds ending ---------- */
const CAST=[0,9,3,2,2,3,15],BOOM=new Set([0,1,5,9,15]),BOOM2=new Set([2,7,10,13]);
/* the parade: every kind of monster, by its number in the game's list; some hover (their numbers after the dash) */
const PARADE=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,76,23,16,17,80,19,20,83,22,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,42,43,44,45,84,47,48,49,50,51,52,53,55,56,57,58,59,60,61,62,63,64,65,66,67,68,70,71,72,73,75,88,89],HOVER=new Set([1,23,83,22,26,33,42,49,51,60,64,66,70,89]),
 BOBX=[-2,-1,0,1,2,1,0,-1],BOBY=[-2,0,2,0,-1,0,2,0];
const DIGITX=[0x40,0x53,0x66,0x79,0x8c,0x9f,0xb2,0xc5,0xd8,0xeb];
async function cloudsEnding(f,score,voices){let i,k,d=1;
 const whole=(n)=>{f.draw(n,0,0,0);f.draw(n,1,160,0);},prec=i=>'prec00'+String(i).padStart(2,'0')+'.frm',vort=i=>'vort'+String(i).padStart(2,'0')+'.frm';
 const storm=(fx)=>{f.frm(vort(d));d=d+1>20?1:d+1;if(fx){const q=d-1;if([1,6,9,12].includes(q))f.fx(33);else if([0,4,8,14].includes(q))f.fx(34);}},lord=n=>n<7?['darklrd1.end',n]:n<11?['darklrd2.end',n-7]:['darklrd3.end',n-11];
 await f.part(async()=>{
 f.raw('blank.raw');f.pal('mm4e.pal');f.frm(prec(1));whole('prec.end');f.show();await f.fadeIn(4);f.mark();await f.wait(15);f.fx(1);f.fx(34);
 for(i=1;i<42;i++){f.mark();f.frm(prec(i));whole('prec.end');if(i===8||i===18||i===21)f.fx(33);else if(i===19||i===25)f.fx(34);await f.wait(3);f.show();}
 f.forget();f.fx(34);for(i=1;i<16;i++){f.mark();storm();f.draw('cast01.end',0,0,0);f.draw('casb01.end',0,0,100);await f.wait(3);f.show();}
 f.pal('mm4.pal');await f.fadeIn(0x81);let laugh=false;
 for(i=1;i<7;i++)for(k=0;k<=CAST[i];k++){f.mark();storm();if(laugh&&!f.playing()){laugh=false;f.fx(34);}if(!laugh&&i===1&&k===6){f.voc('xeenlaff.voc');laugh=true;}if(BOOM2.has(d))f.fx(33);else if(BOOM.has(d))f.fx(34);f.draw('cast0'+i+'.end',k,0,0);f.draw('casb0'+i+'.end',k,0,100);await f.wait(3);f.show();}
 for(i=0;i<16;i++){f.mark();storm(1);f.draw(...lord(i),0,0);await f.wait(3);f.show();}
 f.volume(0x4b);f.say(8,1,300);for(const v of ['dark1.voc','dark2.voc','dark3.voc']){f.voc(v);do{f.mark();storm(1);f.draw('darklrd3.end',f.rnd(2,6),0,0);f.tell();await f.wait(3);}while(f.playing()||f.saying());if(!f.digital())break;}
 f.voc('darklaff.voc');f.volume(0x5f);for(i=12;i>=0;i--){f.mark();storm(1);f.draw(...lord(i),0,0);await f.wait(3);f.show();}
 f.forget();f.quiet();f.song('endgame.m');await f.fadeOut(1);f.pal('endgame.pal');f.raw('later.raw');f.show();await f.fadeIn(4);f.mark();await f.wait(100);
 /* the throne room */
 await f.fadeOut(4);f.raw('throne1.raw');f.hold(0);f.raw('throne2.raw');f.hold(1);let at=0,left=320,px=0x75,cx=320,step=0,first=true;
 do{f.mark();f.along(Math.min(320,at));f.draw('people.end',0,px,68,0,X);if(at>250){f.draw('crodo.end',0,cx,68,0,X);cx-=2*step;}f.show();if(!step)step=1;at+=step;left-=step;px-=2*step;if(cx<181)cx=181;if(first){await f.fadeIn(4);first=false;}await f.wait(1);}while(left>0);
 f.along(320);f.draw('crodo.end',0,cx,68,0,X);f.show();f.drop();f.mark();await f.wait(5);f.keep();
 const KX=[0,-5,-10,-15,-20,-25,-30,-33,-27,-22,-17,-11,-6],KB=[160,145,130,115,100,85,70,57,53,48,42,39,34],KY=[0,0,0,0,0,0,0,0,0,0,0,1,4];
 for(i=12;i>=0;i--){f.mark();f.back();f.draw('king.end',0,KX[i],KY[i],i);f.draw('king.end',1,KB[i],KY[i],i);f.show();await f.wait(1);}
 f.say(10,1,200);for(const v of ['king1.voc','king2.voc','king3.voc']){f.voc(v);do{f.mark();whole('king.end');k=f.rnd(1,6);if(k>1)f.draw('king.end',k,0,0);f.tell();await f.wait(3);}while(f.playing()||f.saying());if(!f.digital())break;}
 whole('king.end');f.show();f.mark();await f.wait(1);
 /* through the mirror */
 await f.fadeOut(4);f.pal('mirror.pal');f.raw('miror-s.raw');f.hold(0);f.hold(1);whole('room.end');f.show();await f.fadeIn(4);
 for(i=0;i<0x53;i+=step){f.mark();f.along(i);whole('room.end');f.show();await f.wait(1);}
 f.drop();f.show();f.keep();const MX=[0,-5,-10,-15,-24,-30,-39,-50,-59],MY=[0,12,25,37,46,52,59,64,68];
 for(i=8;i>=0;i--){f.back();for(const n of ['bigsky.end','mirrback.end','mirror.end'])f.draw(n,0,MX[i],MY[i],i);f.show();f.mark();await f.wait(1);}
 });
 await f.part(async()=>{f.forget();f.pal('mirror.pal');await sky(f);await f.fadeIn(0x81);let at=0,l=-115,y=200,r=335;
 for(let m=0;m<115;m+=4){f.along(at);at=(at+1)%320;frame(f);f.draw('kingcord.end',0,l,y,0,X);f.draw('kingcord.end',1,r,y,0,X);f.show();l+=4;y-=4;r-=4;f.mark();await f.wait(1);}
 let bob=0;const cord=()=>{f.draw('kingcord.end',0,0,85,0,X);f.draw('kingcord.end',1,220,85,0,X);};
 for(const n of PARADE){const nm=String(n).padStart(3,'0');f.quiet();const one=async(file,fr,ticks)=>{f.mark();do{f.along(at);at=(at+1)%320;bob=(bob+1)%8;const h=HOVER.has(n);f.draw('mirrback.end',0,0,0);f.draw(file,fr,31+(h?BOBX[bob]:0),10+(h?BOBY[bob]:0));f.draw('mirror.end',0,0,0);cord();f.show();await f.wait(f.since()+1);}while(f.since()<ticks);};
  for(k=0;k<8;k++)await one(nm+'.mon',k,1);for(k=0;k<3;k++){if(k===2&&voices[n])f.voc(voices[n]+'.voc');await one(nm+'.att',k,1);}await one(nm+'.att',2,15);f.voc('pow'+f.rnd(0,5)+'.voc');await one(nm+'.att',3,7);f.forgetOne(nm+'.mon');f.forgetOne(nm+'.att');}
 });
 /* the score: ten figures that spin and come to rest one after another, from the last */
 f.quiet();f.pal('mirror.pal');await sky(f);await f.fadeIn(0x81);let at=0;const base=(fr)=>{f.along(at);at=(at+1)%320;frame(f);if(fr!=null)f.draw('endtext.end',fr,0,0);},S=String(Math.max(0,Math.floor(score))).padStart(10,'0').slice(-10);
 const nums=(a,y)=>a.forEach((g,j)=>f.draw('endtext.end',g,DIGITX[j],y)),spin=()=>DIGITX.map(()=>f.rnd(20,29));let last=[];
 await f.part(async()=>{await parchment(f,true);base();await parchment(f,false);for(i=0;i<20;i++){f.mark();base(i);f.show();await f.wait(1);}
 for(i=0;i<30;i++){f.mark();base(19);nums(spin(),73);f.show();await f.wait(2);}
 last=[];for(i=0;i<10;i++){const a=spin();for(let j=0;j<=i;j++)a[9-j]=20+ +S[9-j];last=a;f.mark();base(19);nums(a,73);f.show();await f.wait(2);}
 for(i=0;i<38;i++){base(19);nums(last,73+i);f.show();f.mark();await f.wait(1);}});
 last=[...S].map(c=>20+ +c);
 f.room(28,63,60,191,100);const HALL=f.words("Please send this score to the Ancient's Headquarters where you'll be added to the Hall of Legends!\x0c33",'\x0c23\x03l\x0b000\t000This is the score of your journey. Write it down!\x0c33\x03c\x0b070\t000Press a Key'),ADDR=f.words('CA 90078-4302','');
 await f.steady(async()=>{for(const t of [HALL,ADDR].filter(Boolean)){f.clearKeys();do{f.mark();base(19);nums(last,110);f.print(28,t);f.show();await f.wait(1);}while(!f.key());}});
 await f.part(async()=>{f.drop();await parchment(f,true);await f.fadeOut(4);f.pal('endgame.pal');whole('king.end');f.show();await f.fadeIn(4);f.say(10,1,200);f.voc('king4.voc');do{f.mark();whole('king.end');k=f.rnd(1,6);if(k>1)f.draw('king.end',k,0,0);f.tell();await f.wait(3);}while(f.playing()||f.saying());
 whole('king.end');f.show();f.mark();await f.wait(1);await parchment(f,true);});}
async function sky(f){f.draw('bigsky.end',0,0,0);f.hold(0);f.hold(1);frame(f);f.show();}
function frame(f){f.draw('mirrback.end',0,0,0);f.draw('mirror.end',0,0,0);}
root.XeenFilms=Object.assign(root.XeenFilms||{},{darkOpening,cloudsOpening,cloudsEnding,parchment,pages,PARADE});
})(window);
