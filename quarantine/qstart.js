/* Rabblings engine: Quarantine's start-up, as the DOS game plays it (timed against DOSBox). Our own code.
   GameTek, Imagexcel, the shimmering title (TITLE.FLI), Drake in his cab (four stills), the cab arriving (INTRO.FLI),
   then the story scrolling up over the parked cab; after that it starts again from the title.
   Any key shows the menu (OPTION.IMG): New Game, Resume, Load Game, Save Game, Quit Game. There is no copy-protection
   question in our version. */
(function(root){
'use strict';
const FADE=0.5;
/* one still picture: fades in, holds, fades out */
function still(pic,hold){return {pic,hold,len:hold+2*FADE,
  bright(t){return Math.max(0,Math.min(1,t/FADE,(this.len-t)/FADE));},
  draw(S,t){S.setPal(this.pic.pal);S.clear(0);S.pic(this.pic,(320-this.pic.w)>>1,(200-this.pic.h)>>1);S.bright=this.bright(t);}};}
/* an FLI animation; plays at `ms` per frame, `loop` times round, fading in and out */
function film(fli,ms,{loop=1,fadeIn=true,fadeOut=true,hold=0}={}){let shown=0;const len=fli.frames*ms/1000*loop+hold;
  return {len,reset(){shown=0;},bright(t){return Math.max(0,Math.min(1,fadeIn?t/FADE:1,fadeOut?(len-t)/FADE:1));},
    draw(S,t){const want=Math.min(fli.frames*loop,1+Math.floor(t*1000/ms));while(shown<want){fli.next();shown++;}S.setPal(fli.pal);S.clear(0);S.pic(fli,0,0);S.bright=this.bright(t);}};}
/* the story: white text rising over the last picture of the cab's arrival */
function story(back,lines,font,{speed=8,lead=9}={}){const top=200,len=(top+lines.length*lead)/speed+1;
  return {len,draw(S,t){S.setPal(back.pal);S.clear(0);S.pic(back,0,0);const y0=top-t*speed;
    for(let i=0;i<lines.length;i++){const y=Math.round(y0+i*lead);if(y<-lead||y>200)continue;const w=S.measure(font,lines[i]);S.text(font,lines[i],(320-w)>>1,y);}
    S.bright=Math.max(0,Math.min(1,t/FADE,(len-t)/FADE));}};}

/* the whole start-up. files: {gametek,ieglow,title(fli),drake:[4 pics],intro(fli),cab(pic),story:[lines],font} */
function intro(files){const parts=[];
  if(files.gametek)parts.push(still(files.gametek,2));
  if(files.ieglow)parts.push(still(files.ieglow,2));
  const loop=[];
  if(files.title)loop.push(film(files.title,60,{loop:3,hold:0}));
  for(const d of files.drake||[])loop.push(still(d,1));
  if(files.intro){const f=film(files.intro,31,{fadeOut:false});f.music=true;loop.push(f);}
  if(files.cab&&files.story)loop.push(story(files.cab,files.story,files.font));
  let i=0,t=0,list=parts.concat(loop),firstRound=true;
  return {name:'intro',
    tick(dt){t+=dt;while(list[i]&&t>=list[i].len){t-=list[i].len;i++;if(list[i]&&list[i].reset)list[i].reset();
      if(i>=list.length){list=loop;i=0;firstRound=false;if(list[0].reset)list[0].reset();}}},
    draw(S){const p=list[i];if(p)p.draw(S,t);},
    get part(){return i;},get first(){return firstRound;},get music(){return !!(list[i]&&list[i].music);}};}

/* the menu: OPTION.IMG with the chosen line lit (OPTIONC.SPR holds the lit words, drawn in from the top).
   Lines that can't be used yet (Resume and Save Game before a game is going) are passed over; it doesn't wrap round. */
function menu(img,lit,{playing=false,onPick}={}){const items=['new','resume','load','save','quit'];let sel=0,t=0,since=0;
  const X=[88,88,88,88,88],Y=[8,48,88,125,163],WIPE=0.25;   /* places matched to the original's screen */
  const ok=i=>playing||(items[i]!=='resume'&&items[i]!=='save');
  const move=d=>{for(let i=sel+d;i>=0&&i<items.length;i+=d)if(ok(i)){sel=i;since=0;return;}};
  return {name:'menu',items,
    tick(dt){t+=dt;since+=dt;},
    draw(S){S.setPal(img.pal);S.clear(0);S.pic(img,0,0);const p=lit&&lit[sel];
      if(p){const rows=Math.min(p.h,Math.ceil(p.h*since/WIPE));S.pic({w:p.w,h:rows,px:p.px},X[sel],Y[sel]);}
      S.bright=Math.min(1,t/FADE);},
    key(e){if(e.code==='ArrowUp'||e.code==='KeyW')move(-1);else if(e.code==='ArrowDown'||e.code==='KeyS')move(1);
      else if(e.code==='Enter'||e.code==='Space'||e.code==='NumpadEnter'){if(onPick)onPick(items[sel]);}
      else if(e.code==='Escape'&&playing&&onPick)onPick('resume');},
    get sel(){return sel;},set sel(v){sel=v;}};}
const api={intro,menu,still,film,story,FADE};
if(typeof module!=='undefined')module.exports=api;else root.QSTART=api;
})(typeof window!=='undefined'?window:globalThis);
