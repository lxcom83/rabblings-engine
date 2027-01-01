/* Runs Xeen's films and its title screen in the page: which files each film looks in, its sound and music, and what has been seen before. The films
   themselves are in films-world.js and films-endings.js, the title and its menus in screens-start.js, the player in film.js. Our own code.
     const op=XeenOpening.create({archive(label), words(), text(), rect(), effects(), songs(), snd, music, fx, places()})
     await op.film('dark'|'clouds'|'cloudsEnd'|'darkEnd'|'worldEnd', {later, score})      false when the player skipped it or its files are not there
     await op.title()      the title picture and its menus: {go:'start'|'load', i, name, war} */
(function(root){
'use strict';
/* the archives each film is read from, in the order the game opens them */
const FROM={dark:['INTRO.CC','DARK.CC','XEEN.CC'],clouds:['XEEN.CC','INTRO.CC','DARK.CC'],cloudsEnd:['XEEN.CC','INTRO.CC','DARK.CC'],darkEnd:['INTRO.CC','DARK.CC','XEEN.CC'],worldEnd:['INTRO.CC','DARK.CC','XEEN.CC'],title:['DARK.CC','XEEN.CC','INTRO.CC'],lostClouds:['XEEN.CC','DARK.CC'],lostDark:['DARK.CC','XEEN.CC'],swords:['SWRD.CC'],swordsLost:['SWRD.CC'],swordsEnd:['SWRD.CC']};
/* one file each film cannot do without */
const NEEDS={dark:'pyramid2.raw',clouds:'groupo.vga',cloudsEnd:'endtext.end',darkEnd:'scene2-b.raw',worldEnd:'foura.raw',lostClouds:'death.vga',lostDark:'death.vga',swordsLost:'lose.int',swordsEnd:'win.int'};
function create(ctx){let from=FROM.title;const S=()=>root.XeenFilms,seen=Object.assign({},root.XeenSettings.get('seenFilms',{}));
 const note=k=>{seen[k]=1;root.XeenSettings.keep('seenFilms',Object.assign({},seen));};
 const get=n=>{for(const l of from){const a=ctx.archive(l),b=a&&a.get(n);if(b)return b;}return null;};
 const player=root.XeenFilm.create({get,rect:ctx.rect,typeIn:ctx.typeIn,boxUp:ctx.boxUp,program:ctx.text,words:ctx.words,digital:ctx.effects,fx:n=>ctx.effects()&&ctx.fx(n),voice:(n,b)=>ctx.effects()?ctx.snd.voice('film:'+from[0]+n,b):null,
  song:(n,b)=>{if(ctx.songs())ctx.music.play('film:'+n,b);},hush:ms=>ctx.music.fade(ms),volume:v=>ctx.music.setVolume(.5*v)});
 const has=k=>{from=FROM[k];return !!get(NEEDS[k]);};
 async function film(k,o={}){if(!has(k))return false;ctx.music.stop();ctx.music.setVolume(.5);
  const F=S(),score=o.score||0,scene={dark:f=>F.darkOpening(f,o.later),clouds:F.cloudsOpening,cloudsEnd:f=>F.cloudsEnding(f,score,ctx.voices()),darkEnd:f=>F.darkEnding(f,score),worldEnd:f=>F.worldEnding(f,score),lostClouds:f=>F.fallen(f,0),lostDark:f=>F.fallen(f,1),swordsLost:F.swordsLost,swordsEnd:F.swordsWon}[k];
  /* (game) a key does nothing in the three great endings but at the pages of the score: they run to their end (05b4:0008, 0a81:000e, 0cca:00f9; tried in the original).
     Outside the Classic layout a key passes them */
  try{const whole=await player.run(scene,/^lost/.test(k)?{over:true,pal:'mm4.pal'}:{whole:/End$/.test(k)&&!!ctx.classic()});if(/End$/.test(k))note(k.slice(0,-3));else if(k==='dark')note('opening');return whole;}finally{ctx.music.stop();ctx.music.setVolume(.5);}}
 /* the film at a way in (service 8 a tower, 9 a dungeon, 10 a mine, 11 the sphinx, 13 a town's gate). The game's music plays on under it */
 async function way(service,side,ok,night){const F=S(),scene={8:F.tower,9:F.dungeon,10:F.gate,11:F.sphinx,13:F.gate}[service];from=side?['DARK.CC','INTRO.CC','XEEN.CC']:['XEEN.CC','INTRO.CC','DARK.CC'];if(!scene||!get({8:['tower.vga','tower1.zom'],10:['dwarf1.vga','town1.zom'],13:['dwarf1.vga','town1.zom'],11:['sphinx.vga','sphinx.vga'],9:['golmback.vga','dung1.zom']}[service][side]))return false;
  try{await player.run(f=>scene(f,side,ok,{night}),{over:true,pal:'mm4.pal'});return true;}finally{ctx.music.setVolume(.5);}}
 async function dream(){from=['INTRO.CC','DARK.CC','XEEN.CC'];if(!get('scene1.raw'))return;await player.run(f=>S().dream(f),{over:true,pal:'mm4.pal'});}
 const start=root.XeenStart.create({rabblings:ctx.rabblings,word:ctx.word,swords:ctx.swords,lines:n=>{const b=get(n);return b?root.RabText.decode(b).split('\0'):[];}});
 async function title(){let r=null;const sw=ctx.swords();for(;;){from=sw?FROM.swords:FROM.title;ctx.titleSong();
   await player.run(f=>f.steady(async()=>{r=await start[sw?'swordsTitle':'title'](f,player.screen,{world:ctx.world(),places:ctx.places,loads:ctx.loads,seen});}),{own:true});if(!r)return null;if(!r.film)return r;await film(r.film,{score:1234567890});}}
 return {film,way,dream,title,has,start,player,seen};}
root.XeenOpening={create,FROM};
})(window);
