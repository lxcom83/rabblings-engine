/* World of Xeen's Darkside ending and the ending of the whole World, on film.js. Order, places and times read by us from the CD's film program
   (WORLD\XEEN.EXE 0a81:000e, 0cca:00f9 and 0cca:1998); the pictures, voices, music and words are the player's files'. Our own code. */
(function(root){
'use strict';
const X=0x800,LOW=0x4000,FS=root.XeenFilms=root.XeenFilms||{};
/* frames of several picture files in a row: from, up to, so many files' worth each, ticks a frame, at x,y; each(i) after the frame is shown */
async function run(f,names,n,per,ticks,x,y,o={}){for(let i=o.from||0;i<n;i++){f.mark();if(o.before)o.before(i);if(!o.bare)f.back();f.draw(names[Math.floor(i/per)],i%per,x,y,0,o.how||0);if(o.over)o.over(i);if(o.tell)f.tell();else f.show();if(o.shown)await o.shown(i);await f.wait(ticks);if(o.after)o.after(i);}}
const letters=(a,s,z)=>[...s].map(c=>a+c+z),sounds=(f,at)=>i=>{if(at[i]!==undefined){if(typeof at[i]==='number')f.fx(at[i]);else f.voc(at[i]);}};
async function finish(f){while(f.saying()){f.tell();await f.breath();}}
async function darkEnding(f,score){let i,k;
 await f.part(async()=>{f.song('dngon3.m');f.raw('scene1.raw');f.pal('endgame.pal');f.show();await f.fadeIn(4);f.mark();await f.wait(30);
 await f.fadeOut(4);f.raw('scene2-b.raw');f.keep();f.mark();f.draw('face.end',0,29,76,0,LOW);f.show();await f.fadeIn(4);await f.wait(1);f.say(21);
 for(i=74;i>20;i-=2){if(i===60)f.hush(1200);if(i===22)f.hush(0);f.mark();f.back();f.draw('face.end',0,29,i,0,LOW);f.show();await f.wait(1);}
 f.voc('come2.voc');f.mark();while(f.since()<27||f.saying()){f.tell();await f.breath();}
 f.forget();f.raw('mainback.raw');f.draw('sc03a.end',0,250,0);f.keep();f.show();f.mark();await f.wait(30);f.voc('door.voc');
 await run(f,['sc03b.end'],6,99,4,72,125);await run(f,['sc03c.end'],19,99,4,72,125,{shown:sounds(f,{3:7,11:7,7:8,16:8})});
 /* flying on a disc between the pillars */
 f.forget();f.raw('scene4.raw');f.hold(0);f.raw('scene4-1.raw');f.hold(1);f.along(0);f.show();let y=101,d=0,n=0;
 for(i=0;i<320;i+=2){f.mark();f.along(i);f.draw('disk.end',d,i>>1,y);if(i<44)f.draw('disk.end',11,-i,22,0,X);if(i%22===0)f.voc('whoosh.voc');f.draw('disk.end',10,0,134);f.show();await f.wait(1);if(++n%2)d=(d+1)%10;if(i<100)y--;else if(i>150)y++;}
 f.mark();await f.wait(10);f.voc('thud.voc');while(f.playing())await f.breath();
 f.mark();f.drop();f.raw('sc050001.raw');await f.wait(20);await f.fadeOut(4);f.show();f.keep();await f.fadeIn(4);f.mark();await f.wait(30);
 await run(f,letters('disk','abcde','.end'),34,8,3,28,11,{after:sounds(f,{0:'click.voc',2:'click.voc',4:'click.voc',6:'click.voc',18:'explosio.voc',9:30,10:30,11:30,12:30,13:14})});
 f.raw('mainback.raw');f.keep();f.draw('sc06a.end',0,0,0);f.show();f.voc('alien2.voc');await run(f,['sc06a.end','sc06b.end'],20,10,3,0,0,{before:sounds(f,{6:3,8:3,9:3,10:3,13:3,15:3,16:3})});
 /* Sheltem and Corak meet */
 await f.fadeOut(4);f.forget();f.raw('sc070001.raw');f.keep();f.show();await f.fadeIn(4);f.mark();await f.wait(2);f.say(22,0);
 for(i=0;i<45;i++){f.mark();f.back();f.draw('sc07'+'abcdefgh'[Math.floor(i/6)]+'.end',i%6,61,12);if(f.saying())f.tell();else f.show();await f.wait(2);if(i===40)f.start(1);if(i===1||i===19)f.voc('windstor.voc');}
 f.voc('corak2.voc');f.mark();while(f.since()<30||f.saying()){f.tell();await f.breath();}f.fx(0);
 f.say(23);for(i=0;i<15;i++){if(i===2)f.voc('yes1.voc');f.mark();f.draw('sc08.end',f.playing()?f.rnd(0,2):0,0,0);f.tell();await f.wait(3);}f.draw('sc08.end',0,0,0);f.tell();await finish(f);
 f.raw('sc090001.raw');f.keep();f.show();f.say(24);for(i=0;i<15;i++){if(i===2)f.voc('nowre1.voc');f.mark();f.back();f.draw('sc09.end',f.rnd(0,8),0,0);f.tell();await f.wait(3);}f.back();f.tell();await finish(f);
 f.say(25);for(i=0;i<15;i++){if(i===3)f.voc('nordo2.voc');f.mark();f.draw('sc10.end',f.rnd(0,1),0,0);f.tell();await f.wait(3);}f.draw('sc10.end',0,0,0);f.tell();await finish(f);
 f.volume(0x5f);f.song('dngon2.m');await f.fadeOut(4);f.raw('blank.raw');f.keep();
 await run(f,['sc11.end'],15,99,3,100,44,{shown:async i=>{if(!i)await f.fadeIn(4);},after:sounds(f,{3:'click.voc',5:'airmon.voc'})});
 await f.fadeOut(4);for(i=80;i>20;i-=2){f.mark();f.back();f.draw('sc11.end',15,60,80);f.draw('sc11.end',16,61,i);f.draw('sc11.end',17,0,0);f.show();if(i===80)await f.fadeIn(4);await f.wait(3);}
 await f.fadeOut(4);f.raw('scene12.raw');f.show();await f.fadeIn(4);f.mark();await f.wait(30);
 await f.fadeOut(4);f.volume(0x30);f.say(26);for(i=0;i<15;i++){if(i===1)f.voc('ready2.voc');f.mark();f.draw('sc13.end',f.rnd(0,3),0,0);f.tell();if(!i)await f.fadeIn(4);await f.wait(3);}f.draw('sc13.end',0,0,0);f.tell();await finish(f);
 f.raw('blank.raw');f.keep();await f.fadeOut(4);f.back();f.draw('sc14.end',0,37,37);f.show();await f.fadeIn(4);f.say(27);
 for(k=0;k<2;k++)await run(f,['sc14.end'],10,99,3,37,37,{tell:1,before:i=>{if(!k&&i===3)f.voc('fight2.voc');}});await finish(f);
 f.raw('mainback.raw');f.keep();f.draw('sc15.end',0,52,84);f.show();await run(f,['sc15.end'],21,99,3,52,84,{after:sounds(f,{4:'disint.voc',12:'explosio.voc'})});
 f.quiet();f.forget();f.raw('scene4.raw');f.hold(0);f.raw('scene4-1.raw');f.hold(1);f.raw('sc170001.raw');f.keep();f.say(28);f.along(0);f.draw('sc16.end',0,7,29);f.tell();f.voc('fail1.voc');
 for(k=0;k<5;k++){f.mark();f.along(0);f.draw('sc16.end',k,7,29);f.tell();await f.wait(4);}
 for(i=0;i<320;i+=16){f.mark();f.along(i);const g=k<12?k++:11;f.draw('sc16.end',g,7-i,29,0,X);if(k>10)f.draw('sc16.end',12,273,70);f.tell();await f.wait(2);if(i===48)f.voc('alien2.voc');}
 f.drop();f.back();f.show();await run(f,['sc17xa.end','sc17xb.end'],16,8,3,44,19,{after:sounds(f,{9:'thud1.voc'})});
 f.forget();f.raw('sc180001.raw');f.keep();await f.fadeOut(4);f.show();await f.fadeIn(4);await run(f,letters('sc18','abcd','.end'),31,8,3,29,12,{after:sounds(f,{2:'gascompr.voc'})});
 f.forget();f.raw('sc190001.raw');f.keep();f.show();await run(f,['sc19.end'],28,99,3,33,10,{before:i=>{if(i===20)f.hush(1200);}});
 f.volume(0x5f);f.song('sf17.m');f.forget();f.raw('blank.raw');f.keep();await f.fadeOut(4);f.show();await f.fadeIn(4);for(k=0;k<2;k++){f.voc('cast.voc');await run(f,['sc20.end'],9,99,3,80,18);}
 f.raw('mainback.raw');f.keep();f.draw('sc21.end',0,133,81);f.show();for(k=0;k<4;k++){f.voc('alien2.voc');await run(f,['sc21.end'],13,99,2,133,81,{from:k?3:0});}f.back();f.draw('sc21.end',0,133,81);f.show();f.voc('laff1.voc');
 f.forget();f.raw('scene4.raw');f.hold(0);f.raw('scene4-1.raw');f.hold(1);f.raw('sc230001.raw');f.keep();while(f.playing())await f.breath();
 f.along(320);f.draw('sc22.end',0,156,28);f.show();f.voc('cast.voc');for(k=0;k<5;k++){f.mark();f.along(320);f.draw('sc22.end',k,156,28);f.show();await f.wait(4);}
 f.voc('gascompr.voc');let far=0;for(i=320;i>0;i-=16){f.mark();f.along(i);const g=k<8?k++:7;f.draw('sc22.end',g,156+far,28,0,X);if(k>7)f.draw('sc22.end',8,136,64);f.show();await f.wait(2);far+=16;}
 f.drop();f.back();f.show();f.voc('cast.voc');await run(f,['sc23a.end','sc23b.end'],19,12,3,72,4,{after:sounds(f,{5:'padspell.voc',11:9})});
 f.back();f.draw('sc23a.end',0,72,4);f.show();await f.fadeOut(4);f.raw('mainback.raw');f.keep();f.draw('sc24a.end',0,148,0);f.show();await f.fadeIn(4);f.voc('cast.voc');
 await run(f,['sc24a.end','sc24b.end'],30,15,3,148,0,{after:sounds(f,{6:'padspell.voc',11:'click.voc',14:'click.voc',17:'thud1.voc'})});
 /* Sheltem gloats, Corak answers */
 f.raw('sc250001.raw');f.keep();f.say(29);f.draw('sc25a.end',0,27,30);f.show();for(k=0;k<2;k++)await run(f,['sc25a.end','sc25b.end'],9,10,3,27,30,{tell:1,before:i=>{if(!k&&i===2)f.voc('admit2.voc');}});await finish(f);
 f.forget();f.raw('sc260001.raw');f.keep();f.say(30);f.tell();f.voc('ido2.voc');i=0;do{f.mark();f.back();f.draw('sc26'+'abcd'[i>>3]+'.end',i&7,58,25);f.tell();await f.wait(2);i=(i+1)%32||22;}while(f.playing()||f.saying());
 f.raw('sc270001.raw');f.keep();f.say(31);f.tell();await run(f,['sc27.end'],12,99,3,65,22,{tell:1,before:i=>{if(i===1)f.voc('what3.voc');}});await finish(f);
 f.song('dungeon2.m');await f.fadeOut(4);f.raw('mainback.raw');f.keep();f.draw('sca28.end',0,74,0);f.show();await f.fadeIn(4);
 await run(f,letters('sc','abcdefghijk','28.end'),44,4,3,74,0,{after:sounds(f,{0:'rumble.voc',10:'rumble.voc',18:'rumble.voc',27:'airmon.voc',38:'explosio.voc'})});
 await f.fadeOut(4);f.raw('sc290001.raw');f.keep();f.show();await f.fadeIn(4);const L=letters('sc29','abcdef','.end'),boom=sounds(f,{1:'explosio.voc',5:'explosio.voc',11:'explosio.voc',19:'explosio.voc',34:'explosio.voc',35:'explosio.voc'});
 await run(f,L,54,10,3,92,10,{before:i=>{if(i===40)f.hush(1200);},after:boom});f.voc('crash.voc');for(k=0;k<4;k++)await run(f,L,54,10,3,92,10,{from:49});await f.fadeOut(4);});
 f.volume(0x5f);f.song('outday3.m');
 await FS.pages(f,f.fmt(f.words('%010lu\n','\n\x03cCongratulations\n\nYour Final Score is:\n\n%010lu\n\x03l\nWrite it down: it is the measure of all you did on the Darkside.'),score),
  f.words('Castleview','\nAdventurers,\n\nYour game has been saved.\n\nThere is more to do before the two sides of Xeen are one.\n\nLoad your game and carry on.'));}
/* ---------- the two sides made one. secret: the hidden line some players were promised (1 or 2, or none) ---------- */
async function worldEnding(f,score,secret){let i,k,di;
 const said=(t,a=38,b=39)=>{f.room(28,2,157,318,61);f.print(28,'\x0b000\t000\x0c'+a+'\x03c'+t);f.room(28,1,156,318,60);f.print(28,'\x0b000\t000\x0c'+b+'\x03c'+t);};
 const W=f.words,low=n=>'\x0b026'+n;
 const CALL=W('And so the call went out','So the word went out through all the lands of Xeen.'),CAME=W('They came in great numbers','\nMany came to see it done.'),PHARAOH=W('Dragon Pharoah presided',low('The Dragon Pharaoh led the ceremony.')),
  QUEEN=W('Queen Kalindra presented',low('Queen Kalindra gave the Cube of Power.')),PRINCE=W('Prince Roland presented',low('Prince Roland gave the Xeen Sceptre.')),TOGETHER=W('they placed the Cube',low('Together they placed the Cube...')),ALTAR=W('onto the Altar of Joining',low('and the Sceptre on the Altar of Joining.')),ONE=W('With the prophecy complete','\nThe two sides of Xeen were one.');
 f.song('outday3.m');await FS.pages(f,W('Let the unification ceremony begin','\n\n\n\n\n\n\nCongratulations!\n\nLet the ceremony begin!'));
 await f.part(async()=>{f.hush(1200);f.floor(185);f.raw('twrsky1.raw');f.hold(0);f.hold(1);f.raw('skymain.raw');f.keep();f.pal('skymain.pal');await f.fadeOut(4);f.song('nwblksmt.m');f.back();said(CALL);f.show();await f.fadeIn(4);f.mark();await f.wait(60);
 await run(f,['sc02.eg2'],50,99,2,0,0,{before:sounds(f,{9:'whoosh.voc',22:'whoosh.voc',33:'whoosh.voc',44:'whoosh.voc'}),over:()=>said(CALL)});
 for(i=0;i<40;i++){f.along(0);f.mark();f.draw('tower1.eg2',0,0,0,0,X);f.draw('sc3a.eg2',i,91,86,0,X);f.show();await f.wait(2);}
 let ship=40,x=0;di=0;k=0;const crowd=(x,y)=>f.draw(k<30?'sc3b1.eg2':'sc3b2.eg2',k%30,x,y,0,X);
 while(x<320){f.mark();f.along(di);f.draw('tower1.eg2',0,x,0,0,X);f.draw('sc3a.eg2',ship,x+91,86,0,X);f.draw('tower2.eg2',0,x-320,0,0,X);f.draw('tower2.eg2',1,x-160,0,0,X);crowd(x-277,65);ship=(ship+1)%57;if(x>160)k=(k+1)%60;di-=2;if(di<1)di=320;if(x>120)said(CAME);f.show();x+=5;await f.wait(1);}
 while(k<60){f.mark();f.along(di);f.draw('tower2.eg2',0,0,0,0,X);f.draw('tower2.eg2',1,160,0,0,X);crowd(43,65);said(CAME);f.show();await f.wait(2);k++;}
 f.drop();f.forget();f.pal('cd10001.pal');f.raw('cd10001.raw');f.keep();await f.fadeIn(0x81);f.show();await run(f,letters('cd1','abcd','1.eg2'),59,16,2,0,0);
 f.forget();f.pal('cd2orig.pal');f.raw('cd2orig.raw');f.keep();await f.fadeIn(0x81);
 const two=[...letters('cd2','abcdefghijklmnopqrstuvwxyz','1.eg2'),...letters('cd2','abcdefgh','2.eg2'),'cd2i2.eg2'];await run(f,two,273,8,2,0,0,{before:i=>{if(i>=8&&!(i&7))f.forgetOne(two[(i>>3)-1]);}});
 f.forget();f.pal('cd30001.pal');f.raw('cd30001.raw');await f.fadeIn(0x81);for(i=0;i<268;i++){f.mark();const n=i>>2,nm='cd3'+String.fromCharCode(97+n%26)+(1+Math.floor(n/26))+'.eg2';f.draw(nm,i&3,101,0);f.show();await f.wait(2);if((i&3)===3)f.forgetOne(nm);}
 /* the ceremony */
 await f.fadeOut(4);f.forget();f.pal('skymain.pal');f.raw('foura.raw');f.keep();f.draw('sc06.eg2',0,26,75);f.show();await f.fadeIn(4);await run(f,['sc06.eg2'],26,99,3,26,75);
 await f.fadeOut(4);f.raw('eg140001.raw');f.keep();f.show();said(PHARAOH);await f.fadeIn(4);for(k=0;k<2;k++)await run(f,['sc14.eg2'],15,99,3,141,63,{over:()=>said(PHARAOH)});
 f.raw('eg100001.raw');f.hold(0);f.keep();for(k=0;k<3;k++)await run(f,['sc13.eg2'],6,99,2,26,21,{over:()=>said(QUEEN)});
 f.back();f.draw('sc13.eg2',5,26,21);f.keep();said(QUEEN);f.show();const hum=()=>{if(!f.playing())f.voc('cast.voc');};
 di=0;for(i=185;i>68;i-=3){hum();f.mark();f.back();f.draw('sc17.eg2',0,33,i,0,LOW);f.draw('sc17.eg2',di,33,i,0,LOW);said(QUEEN);f.show();await f.wait(2);di=(di+1)%17;}
 for(i=0;i<17;i++){hum();f.mark();f.back();f.draw('sc17.eg2',0,33,68,0,LOW);f.draw('sc17.eg2',i,33,68,0,LOW);said(QUEEN);f.show();await f.wait(2);}
 const crowdAgain=async()=>{await f.fadeOut(4);f.raw('eg140001.raw');f.keep();f.show();await f.fadeIn(4);for(k=0;k<2;k++)await run(f,['sc14.eg2'],15,99,3,141,63);};
 f.back();f.draw('sc17.eg2',0,33,68,0,LOW);said(QUEEN);f.show();await crowdAgain();
 f.along(0);f.keep();for(k=0;k<3;k++)await run(f,['sc10.eg2'],5,99,2,26,21,{over:()=>said(PRINCE)});
 f.back();said(PRINCE);f.show();f.floor(185);for(i=185;i>13;i-=6){f.mark();f.back();f.draw('staff.eg2',0,196,i,0,LOW);said(PRINCE);f.show();await f.wait(2);}f.mark();await f.wait(30);await crowdAgain();
 /* the Cube and the Sceptre on the altar */
 f.floor(118);f.raw('tablmain.raw');f.keep();f.hold(1);const altar=(h,c,y,t)=>{hum();f.mark();f.back();f.draw('sc20a.eg2',0,26,55);if(h!=null)f.draw('hands.eg2',h,58,17);f.draw('cube.eg2',c,101,y,0,LOW);if(t)said(TOGETHER);f.show();};
 altar(0,0,11);for(i=0;i<5;i++){altar(0,i,11,1);await f.wait(2);}di=0;for(i=0;i<16;i++){altar(i,di,11,1);await f.wait(2);di=(di+1)%5;}di=0;for(i=11;i<82;i++){altar(null,di,i,1);await f.wait(2);di=(di+1)%5;}
 f.quiet();f.voc('click.voc');f.voc('padspell.voc');const tog={over:()=>said(TOGETHER)};await run(f,['sc20a.eg2','sc20b.eg2'],14,7,2,26,55,{...tog,before:sounds(f,{10:'padspell.voc'})});
 await run(f,['sc20c.eg2'],17,99,3,26,55,{...tog,before:sounds(f,{10:'padspell.voc'})});f.voc('padspell.voc');await run(f,['sc20d.eg2'],6,99,4,26,55,tog);f.back();said(TOGETHER);f.show();f.mark();await f.wait(30);
 f.along(320);f.keep();f.drop();await run(f,['sc22a.eg2','sc22b.eg2'],35,20,3,112,17,{before:sounds(f,{3:'click.voc',5:'elect.voc',15:'elect.voc',22:'explosio.voc'}),over:()=>said(ALTAR)});
 f.forget();await f.fadeOut(4);f.raw('eg23prt2.raw');f.keep();f.draw('sc23a.eg2',0,0,0);f.show();await f.fadeIn(4);await run(f,letters('sc23','abcdefgh','.eg2'),61,8,4,0,0,{bare:1,before:sounds(f,{2:'gascompr.voc',15:'gascompr.voc',25:'gascompr.voc',33:'gascompr.voc',41:'gascompr.voc'})});
 f.raw('skymain.raw');f.keep();f.draw('sc24.eg2',0,103,6);f.show();await run(f,['sc24.eg2'],35,99,3,103,6,{before:sounds(f,{2:'photon.voc',15:'photon.voc',21:'photon.voc'})});await run(f,['sc24.eg2'],35,99,3,103,6,{from:20});
 await f.fadeOut(4);f.raw('eg250001.raw');f.pal('eg250001.pal');f.show();await f.fadeIn(4);f.voc('comet.voc');await run(f,['sc25.eg2'],52,99,2,0,0,{bare:1,before:i=>{if(i===28)f.voc('click.voc');if(!f.playing())f.voc('comet.voc');}});
 f.quiet();f.raw('blank.raw');f.pal('skymain.pal');const four=(a,b,c,d)=>{f.draw(a<14?'sc261a.eg2':'sc261b.eg2',a%14,7,4);f.draw('sc262.eg2',b,86,4);f.draw('sc263.eg2',c,164,4);f.draw('sc264.eg2',d,242,4);};four(0,0,0,0);f.show();await f.fadeIn(0x81);
 let a=0,b=0,c=0,d=0;for(i=0;i<78;i++){f.mark();four(a,b,c,d);if([10,28,43,56].includes(i))f.voc('photon.voc');a=(a+1)%28;b=(b+1)%9;c=(c+1)%19;d=(d+1)%10;if(i>12&&a<13)a=13;if(i<23)b=0;else if(i>26&&b<5)b=5;if(i<34)c=0;else if(i>43&&c<12)c=12;if(i<53)d=0;else if(i>57&&d<5)d=5;f.show();await f.wait(2);}
 await f.fadeOut(4);f.raw('eg270001.raw');f.pal('eg250001.pal');f.show();await f.fadeIn(4);await run(f,['sc27.eg2'],89,99,2,0,0,{bare:1,before:i=>{if(!f.playing())f.voc('comet.voc');if(i===19||i===60)f.voc('click.voc');}});
 f.quiet();await f.fadeOut(4);f.forget();f.raw('eg280001.raw');f.keep();f.show();await f.fadeIn(4);const LAST=['sc28a.eg2','sc28b1.eg2',...letters('sc28','cdefghijklmn','.eg2')];await run(f,LAST,138,10,2,52,15,{bare:1,before:i=>{if(i>98&&!f.playing())f.voc('rumble.voc');}});
 f.quiet();f.pal('white.pal');await f.fadeIn(4);f.voc('explosio.voc');f.mark();await f.wait(10);f.pal('eg250001.pal');await f.fadeOut(4);
 for(k=0;k<20;k++)for(i=0;i<4;i++){f.mark();f.draw('sc30.eg2',i,0,0);said(ONE,'05','11');f.show();if(!k&&!i)await f.fadeIn(4);if(k===17&&!i)f.hush(1200);await f.wait(2);}
 await f.fadeOut(4);});
 f.song('outday3.m');const tail=secret&&f.words('with your final score and receive','');
 await FS.pages(f,f.fmt(f.words('%010lu\n','\n\x03cCongratulations\n\nYour Final Score is:\n\n%010lu\n\x03l\nWrite it down: it is the measure of all you did in the World of Xeen.'),score),tail?f.fmt(tail,f.words(secret===2?'Super Goober':'=I am a Goober!','')):'');}
Object.assign(FS,{darkEnding,worldEnding});
})(window);
