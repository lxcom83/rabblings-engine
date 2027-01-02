/* Rabblings Engine: Red Baron 3D's front screens and films. Our own code. Every picture, film and sound comes from the
   player's own install, read in the page (see redbaron/FORMATS.md, "The shell: films, pictures and music").

     RabRBShell.pictures(bytes)  -> [{w, h, px}]   a PBMA (a list of PBMP pictures: rmmain.pba is the main menu's plates)
     RabRBShell.FILMS            -> which of the game's films we play, and when
     RabRBShell.cover(by)         put a black screen up at once when the shell will start, so nothing of ours (the hangar,
                                 the main menu's plates) shows between the loading screen and the game's own start; start
                                 takes it down
     RabRBShell.start({by, files, rb})   on the page, once the files are read: the films at the start (SIERRA.AVI; the game's
                                 own intro, INTRO.AVI, is in Indeo 4 and not drawn yet), then one title, by the look's
                                 Title option: Original, the game's own (title.bmp) alone; Painted, our four opening
                                 paintings (in the intro's place) and our painted title in place of the game's, never
                                 both. Changing the look while a title is up shows the other side's title at once. Then the main
                                 menu: the room (rmmain.bmp) with its film (RMMAIN.FLC) in its place and four plates in the
                                 game's own plates: Fly Now, Single Mission, Campaign, Object Preview, Ace Preview, Preferences
                                 and Quit Game (to the hangar); the rooms after it are redbaron/rbrooms.js. After a mission the game's own film for
                                 how it went (won, shot down). Leaves the page as it was unless both RBSHELL.VOL and the films (RMMAIN.FLC)
                                 are among the files, or with ?shell=0 or ?fly=.
   Uses lib/fli.js (RabFLI) and lib/avi.js (RabAVI), shared with the other games. */
(function(root){
'use strict';
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]),u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
/* PBMA: 'PBMA' u32, 'head' (8 bytes: the count, twice), then that many PBMP pictures one after another. A PBMP's own size
   field leaves out the last 4 bytes of it, so each picture runs to the next 'PBMP' that is followed by its 'head'. */
function pictures(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(tag(b,0)!=='PBMA')return [RB().bitmap(b)];
  const at=[];for(let p=16+u32(b,12);p+12<=b.length;p++)if(tag(b,p)==='PBMP'&&tag(b,p+8)==='head')at.push(p);
  return at.map((p,i)=>RB().bitmap(b.subarray(p,i+1<at.length?at[i+1]:b.length)));}
const RB=()=>root.RabRB||require('./rbfiles.js');
/* the films, by the game's own names for them (Baron.exe lists them with the rooms that play them) */
const FILMS={start:['SIERRA.AVI'],intro:'INTRO.AVI',room:'RMMAIN.FLC',won:{german:'GERPROMO.FLC',allied:'ALYPROMO.FLC'},dead:{german:'GERDEATH.FLC',allied:'ALYDEATH.FLC'},
  music:['MENU1.WAV','MENU2.WAV','MENU3.WAV'],debrief:'DEBRIEF.WAV'};
/* the main menu's plates in rmmain.pba: 0 the "Main Menu" heading, then each button bright and dark: 1/2 Fly Now,
   3/4 Single Mission, 5/6 Campaign, 7/8 Object Preview, 9/10 Ace Preview, 11/12 Preferences, 13/14 Quit Game */
/* (game) the main room's plates in their slots (Baron.exe 0x44f31c: plates 1 to 7 in slots 0 to 6, the column every room
   uses: x 0, y 78 + 44 a slot), the heading at 166, 0 (English) */
const BUTTONS=[{id:'fly',game:'Fly Now',tip:'Fly now: a dogfight, as Fly Now is set in the preferences'},{id:'single',game:'Single Mission',tip:'Single missions: the game\'s own, or one you make'},
  {id:'campaign',game:'Campaign',tip:'A pilot\'s career: enlist, fly, rise in rank, win medals'},{id:'preview',game:'Object Preview',tip:'Every aircraft and ground object, turned in the light'},
  {id:'aces',game:'Ace Preview',tip:'The war\'s famous aces, their scores and their planes'},{id:'options',game:'Preferences',tip:'Realism, graphics, sound and Fly Now'},
  {id:'quit',game:'Quit Game',tip:'Leave the menus for the hangar'}];
const keep={get(k,d){try{const v=localStorage.getItem('rb3d.'+k);return v===null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem('rb3d.'+k,v);}catch(e){}}};

/* ---------- on the page ---------- */
let ctx=null,music=null,O=null;
function audio(){if(!ctx){try{ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(ctx&&ctx.state==='suspended'&&!held)ctx.resume().catch(()=>{});return ctx;}
function buffer(snd){const C=audio();if(!C||!snd)return null;const b=C.createBuffer(snd.channels.length,snd.channels[0].length,snd.rate);snd.channels.forEach((c,i)=>b.copyToChannel?b.copyToChannel(c,i):b.getChannelData(i).set(c));return b;}
function playBuf(buf,{loop=false,gain=.8,onend}={}){const C=audio();if(!C||!buf)return null;const s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.loop=loop;g.gain.value=gain;s.connect(g);g.connect(C.destination);if(onend)s.onended=onend;s.start();
  return {stop(fade=.4){try{const t=C.currentTime;g.gain.setTargetAtTime(0,t,fade/3);s.onended=null;s.stop(t+fade);}catch(e){}},t0:C.currentTime};}
const decodeWav=async bytes=>{const C=audio();if(!C||!bytes)return null;try{return await C.decodeAudioData(bytes.slice().buffer);}catch(e){return null;}};

function el(t,css,attrs){const e=document.createElement(t);if(css)e.style.cssText=css;if(attrs)Object.assign(e,attrs);return e;}
function style(){if(document.getElementById('rbshell-style'))return;const s=el('style',null,{id:'rbshell-style'});s.textContent=
 '#rbshell{position:fixed;inset:0;background:#000;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;user-select:none}#rbshell[hidden]{display:none}'+
 '#rbshell .box{position:relative}#rbshell canvas.sc{position:absolute;inset:0;width:100%;height:100%}'+
 '#rbshell .plate{position:absolute;padding:0;border:0;background:none;cursor:pointer;width:24.375%;height:7.917%}body.rbrooms #rbshell .plate{filter:drop-shadow(2px 3px 2px rgba(0,0,0,.65))}   /* (game) the plates\' shadows are in the game\'s own pictures; ours only on our backdrops */'+
 '#rbshell .plate img{width:100%;height:100%;display:block}#rbshell .plate .down{display:none}#rbshell .plate:hover .down,#rbshell .plate:focus-visible .down{display:block}#rbshell .plate:hover .up,#rbshell .plate:focus-visible .up{display:none}#rbshell .plate:active{transform:translateY(1px)}'+
 '#rbshell .col{position:absolute;inset:0;pointer-events:none}#rbshell .col .plate{pointer-events:auto}#rbshell.tall .col,#rbshell.side .col{position:static;display:flex;flex-direction:column;gap:10px;align-items:center}#rbshell.tall .col .plate,#rbshell.side .col .plate{position:static;height:var(--ph,44px)!important;width:calc(var(--ph,44px)*156/38)!important}#rbshell.side .col{gap:4px;padding:0 6px}#rbshell .col[hidden]{display:none!important}#rbshell.side{flex-direction:row}'+
 '#rbshell .skip{position:fixed;right:14px;bottom:14px;z-index:51;background:#151a20cc;color:#ddd;border:1px solid #d8b25a;border-radius:6px;padding:8px 16px;font:15px system-ui,sans-serif;cursor:pointer}'+
 '#rbshell .opts{position:fixed;z-index:52;max-width:94vw;box-sizing:border-box;left:50%;top:50%;transform:translate(-50%,-50%);background:#2a1d12ee;border:3px ridge #c8954e;border-radius:6px;padding:14px 18px;color:#f3e2b8;font:bold 17px "Times New Roman",Times,serif;min-width:52%}'+
 '#rbshell .opts h3{margin:0 0 10px;text-align:center;color:#f6d27a;font-size:20px;letter-spacing:.05em}#rbshell .opts .row{display:flex;align-items:center;gap:8px;margin:7px 0}#rbshell .opts .row span{flex:1}'+
 '#rbshell .opts button{background:linear-gradient(#e9c98c,#a8783e);color:#2a1a0a;border:1px solid #5a3a1a;border-radius:3px;padding:5px 11px;font:bold 15px "Times New Roman",Times,serif;cursor:pointer}#rbshell .opts button.on{background:linear-gradient(#7a1a12,#4a0a08);color:#f6e2b0}'+
 '#rbshell .opts .back{display:block;margin:12px auto 0}@media (pointer:coarse){#rbshell .opts button{min-height:44px;min-width:56px}#rbshell .skip{min-height:48px}}';document.head.appendChild(s);}

const wanted=by=>{if(!by||!by.get('RBSHELL.VOL')||!by.get(FILMS.room)||!root.document)return false;   /* the shell's archive and the films' folder (Data/Video) both chosen: a whole install */
  const Q=new URLSearchParams(location.search);return !(Q.get('fly')||Q.get('shell')==='0');};
function cover(by){if(!wanted(by)||document.getElementById('rbcover'))return false;const c=el('div','position:fixed;inset:0;background:#000;z-index:50',{id:'rbcover'});document.body.append(c);return true;}
const uncover=()=>{const c=document.getElementById('rbcover');if(c)c.remove();};
async function start(o){const by=o.by;O=o;if(!wanted(by)){uncover();return null;}
  const read=async n=>{const f=by.get(n);return f?new Uint8Array(await f.arrayBuffer()):null;};
  let vol;try{vol=RB().vol(await read('RBSHELL.VOL'));}catch(e){console.warn(e);uncover();return null;}
  if(root.RabRBSound&&root.RabRBSound.shell)root.RabRBSound.shell(n=>vol.get(n));   /* the shell's own sounds (the button's click): redbaron/rbsound.js */
  const pal=n=>{const b=vol.get(n);return b?RB().palette(b):null;};
  const draw=(c,pic,p,x=0,y=0)=>{const g=c.getContext('2d'),im=g.createImageData(pic.w,pic.h);if(pic.rgba)im.data.set(pic.rgba);else for(let i=0;i<pic.w*pic.h;i++){const k=pic.px[i]*4;im.data[i*4]=p[k];im.data[i*4+1]=p[k+1];im.data[i*4+2]=p[k+2];im.data[i*4+3]=255;}g.putImageData(im,x,y);};
  const canvasOf=(pic,p)=>{const c=el('canvas');c.width=pic.w;c.height=pic.h;draw(c,pic,p);return c;};
  style();
  const S=el('div',null,{id:'rbshell'}),box=el('div',null,{className:'box'}),sc=el('canvas',null,{className:'sc',width:640,height:480}),layer=el('div','position:absolute;inset:0');
  box.append(sc,layer);S.append(box);layer.hidden=true;let starting=true;   /* the main menu's heading and plates stay hidden until the menu itself (room) */
  const g=sc.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,640,480);document.body.append(S);uncover();
  /* a phone held upright: the picture across the top and the plates under it, big enough for a finger; on its side, beside it */
  const col=el('div',null,{className:'col'}),rcol=el('div',null,{className:'col'});rcol.hidden=true;
  let active=col;   /* the plates now shown: the main room's, or a room's (redbaron/rbrooms.js) */
  const fit=()=>{const n=Math.max(1,active.children.length),touch=matchMedia('(pointer:coarse)').matches,ph=44,tall=innerHeight-innerWidth*.75>n*(ph+6)+20&&innerWidth<640,side=!tall&&touch&&innerWidth-innerHeight*4/3>190&&innerHeight<600;   /* a phone on its side: the plates beside the picture */
    S.classList.toggle('tall',tall);S.classList.toggle('side',side);const out=tall||side;for(const c of [col,rcol]){const want=c===active?(out?S:layer):layer;if(c.parentNode!==want)want.append(c);c.hidden=c!==active||starting;}
    S.style.setProperty('--ph',Math.max(30,Math.min(ph,Math.floor((innerHeight-16)/n)-6))+'px');
    const k=Math.min((innerWidth-(side?190:0))/640,(innerHeight-(tall?n*(ph+6)+20:0))/480);box.style.width=Math.floor(640*k)+'px';box.style.height=Math.floor(480*k)+'px';S.style.setProperty('--k',k.toFixed(3));};addEventListener('resize',()=>fit());
  const skipB=el('button',null,{className:'skip',textContent:'Skip',title:'Skip the film (any key)'});skipB.hidden=true;S.append(skipB);
  const films=()=>keep.get('films','on')!=='off',musicOn=()=>keep.get('music','on')!=='off',musicVol=()=>{const v=parseFloat(keep.get('musicvol','1'));return isFinite(v)?Math.max(0,Math.min(1,v)):1;};   /* Shell Music's slider and Mute (rbrooms.js) */

  /* ---- a film: frames drawn into the 640 by 480 screen, doubled when small enough, centred; any key, a click or Skip ends it ---- */
  let playing=null;
  function stopFilm(){if(!playing)return;const p=playing;playing=null;if(p.snd)p.snd.stop(.25);skipB.hidden=true;p.done();}
  const skip=e=>{if(!playing)return;e.preventDefault();e.stopImmediatePropagation();stopFilm();};
  addEventListener('keydown',e=>{if(playing&&e.key!=='F10')skip(e);},true);sc.addEventListener('pointerdown',skip);skipB.onclick=skip;
  function film(name,{hold=0,sound=null}={}){return new Promise(async done=>{const b=await read(name);if(!b){done(false);return;}
    let f,isAvi=/\.avi$/i.test(name);try{f=isAvi?root.RabAVI.open(b):root.RabFLI.open(b);}catch(e){console.warn(name,e.message);done(false);return;}
    if(isAvi&&!f.canPlay){done(false);return;}
    const k=f.w*2<=640&&f.h*2<=480?2:1,dw=f.w*k,dh=f.h*k,x0=(640-dw)>>1,y0=(480-dh)>>1,tmp=el('canvas');tmp.width=f.w;tmp.height=f.h;const tg=tmp.getContext('2d'),im=tg.createImageData(f.w,f.h);
    g.fillStyle='#000';g.fillRect(0,0,640,480);S.hidden=false;skipB.hidden=false;layer.hidden=col.hidden=true;
    const P={done:()=>{if(!starting)layer.hidden=col.hidden=false;done(true);}};playing=P;
    let snd=null;if(isAvi&&f.audio){const s=f.sound();if(s)snd=playBuf(buffer(s),{gain:.9});}else if(sound)snd=playBuf(sound,{gain:.7});P.snd=snd;
    const ms=isAvi?1000/(f.fps||15):(f.speed||70),total=isAvi?f.frames:f.frames;let shown=0,t0=performance.now();
    const show=()=>{if(isAvi){const px=f.next();if(px)im.data.set(px);}else{f.next();for(let i=0;i<f.w*f.h;i++){const c=f.px[i]*3;im.data[i*4]=f.pal[c];im.data[i*4+1]=f.pal[c+1];im.data[i*4+2]=f.pal[c+2];im.data[i*4+3]=255;}}
      tg.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.drawImage(tmp,x0,y0,dw,dh);shown++;};
    const tick=()=>{if(playing!==P)return;const now=snd&&ctx&&isAvi?(ctx.currentTime-snd.t0)*1000:performance.now()-t0,want=Math.min(total,Math.floor(now/ms)+1);
      let n=0;while(shown<want&&n++<4)show();if(shown<want&&n>=4)shown=want;   /* never more than four a tick: a slow machine drops frames, not time */
      if(shown>=total&&now>=total*ms+hold*1000){stopFilm();return;}requestAnimationFrame(tick);};
    show();requestAnimationFrame(tick);});}
  /* the Rabblings title (the look's Title option, Painted): one of our own paintings (redbaron/art/), the game's name over it */
  const ART_BASE=(()=>{try{const x=[...document.scripts].find(s=>/rbshell\.js/.test(s.src));if(x)return x.src.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'art/';})();
  function painted(secs){const L=root.RabRBLook;if(!L||!L.on||!L.on('screens'))return null;
    return new Promise(done=>{const im=el('img','position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1',{alt:''}),t=el('div','position:absolute;left:0;right:0;top:6%;z-index:2;text-align:center;font:bold clamp(34px,7vw,92px) "Times New Roman",Times,serif;color:#f1d28a;letter-spacing:.06em;text-shadow:0 3px 0 #3a210c,0 0 24px rgba(0,0,0,.7);pointer-events:none',{textContent:'Red Baron'});
      let ok=true;S.dataset.title='ours';const P={side:'r',done:()=>{delete S.dataset.title;im.remove();t.remove();if(!starting)layer.hidden=col.hidden=false;done(ok);}};im.dataset.id='title';t.dataset.id='title-words';
      im.onload=()=>{if(playing!==P)return;setTimeout(()=>{if(playing===P)stopFilm();},secs*1000);};
      im.onerror=()=>{ok=false;if(playing===P)stopFilm();};im.addEventListener('pointerdown',skip);
      im.src=ART_BASE+'title-'+'abcd'[Math.floor(Math.random()*4)]+'.jpg';S.append(im,t);S.hidden=false;skipB.hidden=false;layer.hidden=col.hidden=true;playing=P;});}
  /* the Rabblings opening (the look's Title option, Painted): our four paintings in turn, in place of the game's own film
     (INTRO.AVI, not drawn yet), each held a few seconds and faded into the next; any key, a tap, a click or Skip ends it */
  const OPENING=['opening-1.jpg','opening-2.jpg','opening-3.jpg','opening-4.jpg'];
  function opening(secs=3.4){const L=root.RabRBLook;if(!L||!L.on||!L.on('screens'))return null;
    return new Promise(done=>{const ims=OPENING.map((n,i)=>{const im=el('img','position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;opacity:0;transition:opacity .9s',{alt:''});im.dataset.id='opening';im.dataset.n=String(i+1);im.src=ART_BASE+n;im.addEventListener('pointerdown',skip);return im;});
      let at=-1,timer=0;S.dataset.title='opening';const P={side:'r',done:()=>{delete S.dataset.title;clearTimeout(timer);for(const im of ims)im.remove();if(!starting)layer.hidden=col.hidden=false;done(true);}};
      const next=()=>{if(playing!==P)return;at++;if(at>=ims.length){stopFilm();return;}ims[at].style.opacity='1';if(at>0){const prev=ims[at-1];setTimeout(()=>{prev.style.opacity='0';},900);}timer=setTimeout(next,secs*1000);};
      g.fillStyle='#000';g.fillRect(0,0,640,480);S.append(...ims);S.hidden=false;skipB.hidden=false;layer.hidden=col.hidden=true;playing=P;
      ims[0].onload=()=>{if(at<0)next();};ims[0].onerror=()=>{if(playing===P)stopFilm();};if(ims[0].complete&&ims[0].naturalWidth)next();});}
  async function still(name,palName,secs,side){const b=vol.get(name),p=pal(palName);if(!b||!p)return false;const pic=RB().bitmap(b);
    return new Promise(done=>{draw(sc,pic,p);S.hidden=false;skipB.hidden=false;layer.hidden=col.hidden=true;S.dataset.title='game';const P={side,done:()=>{delete S.dataset.title;if(!starting)layer.hidden=col.hidden=false;done(true);}};playing=P;setTimeout(()=>{if(playing===P)stopFilm();},secs*1000);});}

  /* ---- music: the menu's three pieces in turn, from Shellsnd ---- */
  let tune=0,stopped=true;const bufs={};
  async function wav(n){if(!(n in bufs))bufs[n]=await decodeWav(await read(n));return bufs[n];}
  async function playMusic(){if(!musicOn()||!stopped)return;stopped=false;for(let i=0;i<3&&!stopped;i++){const n=FILMS.music[tune%3];const b=await wav(n);if(stopped)return;if(b){music=playBuf(b,{gain:.6*musicVol(),onend:()=>{music=null;tune++;if(!stopped){stopped=true;playMusic();}}});return;}tune++;}}
  function stopMusic(){stopped=true;if(music){music.stop(.6);music=null;}}

  /* ---- the main menu: the room, its film in its place, the heading and the seven plates ---- */
  const roomPal=pal('rmmain.pal'),roomPic=vol.get('rmmain.bmp')?RB().bitmap(vol.get('rmmain.bmp')):null;
  const plates=vol.get('rmmain.pba')?pictures(vol.get('rmmain.pba')):[];
  layer.innerHTML='';let heading=null;
  if(plates[0]){heading=el('img','position:absolute;width:48.75%;pointer-events:none',{src:canvasOf(plates[0],roomPal).toDataURL(),alt:'Main menu'});heading.style.left=166/6.4+'%';heading.style.top='0%';layer.append(heading);}
  BUTTONS.forEach((B,i)=>{const b=el('button',null,{className:'plate',title:B.tip});b.dataset.id=B.id;b.setAttribute('aria-label',B.game);const up=plates[1+i*2],down=plates[2+i*2];   /* the game's own plates: bright, and dark under the pointer */
    if(up&&roomPal){b.append(el('img',null,{className:'up',src:canvasOf(up,roomPal).toDataURL(),alt:B.game}),el('img',null,{className:'down',src:canvasOf(down||up,roomPal).toDataURL(),alt:''}));}else b.textContent=B.game;
    b.style.left='0%';b.style.top=(78+44*i)/4.8+'%';b.onclick=()=>choose(B.id);col.append(b);});
  addEventListener('keydown',e=>{if(S.hidden||playing||active!==col||opts||e.target&&/INPUT|SELECT/.test(e.target.tagName))return;const n=/^Digit([1-7])$/.exec(e.code);if(n){e.preventDefault();col.children[+n[1]-1].click();}});
  fit();
  let roomFilm=null,roomOn=false,roomT=0;const rtmp=el('canvas');
  async function room(){starting=false;S.hidden=false;layer.hidden=false;fit();if(roomPic&&roomPal)draw(sc,roomPic,roomPal);else{g.fillStyle='#000';g.fillRect(0,0,640,480);}
    if(!roomFilm){const b=await read(FILMS.room);if(b){try{roomFilm=root.RabFLI.open(b);rtmp.width=roomFilm.w;rtmp.height=roomFilm.h;}catch(e){}}}
    roomOn=true;playMusic();const im=roomFilm?rtmp.getContext('2d').createImageData(roomFilm.w,roomFilm.h):null;let t0=performance.now(),shown=0;
    const tick=now=>{if(!roomOn||S.hidden)return;if(roomFilm&&!playing&&active===col){const want=Math.floor((now-t0)/roomFilm.speed);if(want>shown){shown=want;roomFilm.next();const f=roomFilm;for(let i=0;i<f.w*f.h;i++){const c=f.px[i]*3;im.data[i*4]=f.pal[c];im.data[i*4+1]=f.pal[c+1];im.data[i*4+2]=f.pal[c+2];im.data[i*4+3]=255;}rtmp.getContext('2d').putImageData(im,0,0);g.drawImage(rtmp,164,48);}}   /* the room's film sits at 164, 48 of rmmain.bmp, frame for frame on it */
      requestAnimationFrame(tick);};requestAnimationFrame(tick);}
  function leave(){if(rooms&&rooms.current)rooms.close(true);showMain();roomOn=false;stopMusic();S.hidden=true;closeOpts();}
  let returnTo=null;function leaveFor(r){returnTo=r||null;leave();}
  /* back from a flight that a room began: that room again */
  async function afterFlight(){if(!returnTo)return false;const r=returnTo;returnTo=null;const LG=root.RabRBBoard&&root.RabRBBoard.LOG;if(rooms&&LG&&LG.last&&!LG.last.shown){await room();rooms.open('debrief',{then:r});return true;}   /* (game) the debrief's map and board first */
    if(r==='menu'||!rooms){await menu();return true;}await room();rooms.open(r,{from:r==='single'?'single':r==='campaign'?'campaign':'menu'});return true;}
  const $=id=>document.getElementById(id),change=e=>{if(e)e.dispatchEvent(new Event('change'));};
  function choose(id){audio();if(root.RabRBSound&&root.RabRBSound.ui)root.RabRBSound.ui('click');
    if(rooms&&{single:1,campaign:1,preview:1,aces:1}[id]){rooms.open(id,{from:'menu'});return;}
    if(id==='options'){if(rooms){rooms.open('prefs',{from:'menu'});return;}openOpts();return;}
    if(id==='fly'){flyNow('menu');return;}
    leave();
    if(id==='fly'){const m=$('mission');if(m&&[...m.options].some(x=>x.value==='dog1')){m.value='dog1';change(m);}if(o.rb&&o.rb.fly)o.rb.fly();}
    else if(id==='missions'){const m=$('mission'),K=root.RabRBMission&&RabRBMission.KINDS;if(m&&K&&!K.some(k=>k.id===m.value)&&[...m.options].some(x=>x.value===K[0].id)){m.value=K[0].id;change(m);}
      if(m){m.focus();m.style.outline='3px solid #d8b25a';setTimeout(()=>{m.style.outline='';},2500);}}}
  /* the options: a word or two each, the rest in the hover titles */
  let opts=null;function closeOpts(){if(opts){opts.remove();opts=null;}}
  function openOpts(into){closeOpts();opts=el('div',null,{className:'opts'});opts.append(el('h3',null,{textContent:into?'Sound':'Options'}));
    const row=(label,tip,choices,get,set)=>{const r=el('div',null,{className:'row',title:tip});r.append(el('span',null,{textContent:label}));
      for(const [v,w,t] of choices){const b=el('button',null,{textContent:w,title:t||tip});b.classList.toggle('on',get()===v);b.onclick=()=>{set(v);for(const x of r.querySelectorAll('button'))x.classList.remove('on');b.classList.add('on');};r.append(b);}opts.append(r);};
    const sel=id=>({get:()=>$(id)?$(id).value:'',set:v=>{if($(id)){$(id).value=v;change($(id));}}});
    const F=sel('feel'),E=sel('foe');
    if(!into)row('Flying','How the planes fly',[['easy','Easy','The game\'s gentler flight model; the wing cannot be pulled past its stall'],['mid','Mid','Intermediate: the Authentic figures with the stall softened'],['real','Real','The game\'s Authentic figures: rotary engines pull and twist, a hard pull stalls the wing']],F.get,F.set);
    if(!into)row('Enemy','How good the enemy\'s pilots are',[['novice','Novice'],['veteran','Veteran'],['ace','Ace']],E.get,E.set);
    row('Music','The menu\'s music',[['on','On'],['off','Off']],()=>keep.get('music','on'),v=>{keep.set('music',v);if(v==='off')stopMusic();else playMusic();});
    if(root.RabRBSound&&root.RabRBSound.options)root.RabRBSound.options(row);   /* Sound and Volume: redbaron/rbsound.js */
    row('Films','The game\'s films at the start and after missions',[['on','On'],['off','Off']],()=>keep.get('films','on'),v=>keep.set('films',v));
    const back=el('button',null,{className:'back',textContent:'Back',title:into?'Back to the preferences (Escape)':'Back to the main menu (Escape)'});back.onclick=closeOpts;opts.append(back);(into||layer).append(opts);}
  addEventListener('keydown',e=>{if(S.hidden||playing)return;if(e.code==='Escape'&&opts){closeOpts();e.stopImmediatePropagation();}},true);
  /* a way back from the hangar: Menu, beside the hangar's own choices */
  const bar=$('bar');if(bar&&!$('menub')){const m=el('button',null,{id:'menub',textContent:'Menu',title:'The main menu'});m.onclick=()=>{menu();};bar.prepend(m);}
  /* Fly Now as its settings have it (rbrooms.js): Random planes thrown at each flight, the enemy's level, the minutes, the hour */
  function flyNow(from){const r=o.rb||root.rb;if(!r||!r.single)return;let s={};try{s=JSON.parse(keep.get('flynow','{}'))||{};}catch(e){}leaveFor(from||'menu');
    r.single({kind:'dog',flynow:true,plane:s.plane==null?'random':s.plane,foePlane:s.foePlane,foes:s.minutes===0?0:1,wingmen:0,ai:s.ai||s.skill||'random',minutes:s.minutes==null?5:s.minutes});}
  async function menu(){closeOpts();if(rooms&&rooms.current)rooms.close(true);showMain();await room();}
  function hideMain(){active=rcol;if(heading)heading.hidden=true;closeOpts();fit();}
  function showMain(){active=col;if(heading)heading.hidden=false;fit();if(roomPic&&roomPal)draw(sc,roomPic,roomPal);}
  /* the rooms after the main menu: redbaron/rbrooms.js */
  const rooms=root.RabRBRooms?root.RabRBRooms.create({S,layer,sc,g,vol,draw,keep,read,hideMain,showMain,menu,music:()=>{stopMusic();if(musicOn())playMusic();},flyNow:()=>flyNow('menu'),
    column:()=>rcol,fitColumn:()=>fit(),playing:()=>!!playing,names:()=>o.names?o.names():[],has:n=>!!by.get(n),
    rb:()=>o.rb||root.rb,career:()=>{const r=o.rb||root.rb;return r&&r.career;},options:into=>openOpts(into),
    voice:async(n,vol=1)=>{try{if(localStorage.getItem('rb3d.sound')==='off'||!by.get(n))return null;const b=await wav(n);return b?playBuf(b,{gain:.9*vol}):null;}catch(e){return null;}},
    fly(spec,from){const r=o.rb||root.rb;leaveFor(from);if(r&&r.single)r.single(spec);},leaveFor}):null;

  /* ---- after a mission: the game's own film for how it went, over the paused sky ---- */
  const seen=new WeakSet();let lostAt=0;
  const sideNow=()=>{const id=+(($('plane')||{}).value||0);return id<19?'german':'allied';};   /* shapes 03 00 to 03 12 German (rbmain.js) */
  async function after(kind){if(!films()||playing)return;const r=o.rb,was=r?r.paused:false;if(r)r.paused=true;const deb=await wav(FILMS.debrief);
    await film(FILMS[kind][sideNow()],{hold:2,sound:deb});S.hidden=true;if(r)r.paused=was;}
  setInterval(()=>{const r=o.rb;if(!r||!S.hidden||playing)return;const M=r.mission,F=r.fight;
    if(M&&M.over&&!seen.has(M)){seen.add(M);const dead=F&&F.planes&&F.planes[0]&&F.planes[0].dead||r.me&&r.me.crashed;if(dead)after('dead');else if(M.result&&M.result.success)after('won');return;}
    const lost=!M&&F&&!seen.has(F)&&(F.over==='lost'||F.planes&&F.planes[0]&&F.planes[0].dead);   /* shot down in a dogfight: the fall seen first */
    if(lost){if(!lostAt)lostAt=performance.now();if(performance.now()-lostAt>2500){seen.add(F);lostAt=0;after('dead');}}else lostAt=0;},250);

  /* (#rbshell's data-title says which is up: 'game' title.bmp, 'opening' our paintings, 'ours' our painted title; the tests follow it)
  ---- the title: one side's alone (the look's Title option). The game's own: title.bmp. Ours: the four opening
     paintings in the intro's place, then our painted title in place of title.bmp (title.bmp only if ours cannot be
     loaded). The look changed while a title is up (the Rabblings badge's slider): that one ends and the other side's
     title is shown in its place, never one after the other otherwise ---- */
  const oursNow=()=>{const L=root.RabRBLook;return !!(L&&L.on&&L.on('screens'));};
  let swapped=false;const unwatch=root.RabRBLook&&root.RabRBLook.watch?root.RabRBLook.watch(()=>{const P=playing;if(P&&P.side&&P.side!==(oursNow()?'r':'c')){swapped=true;stopFilm();}}):null;
  async function titles(){let opened=false;
    for(let n=0;n<4;n++){swapped=false;
      if(oursNow()){if(!opened){opened=true;await opening();if(swapped)continue;}
        const ok=await painted(5);if(swapped)continue;if(ok===false)await still('title.bmp','title.pal',4,'r');}
      else await still('title.bmp','title.pal',4,'c');
      if(!swapped)break;}
    if(unwatch)unwatch();}
  /* ---- the start: the films, the title, the menu ---- */
  S.hidden=false;
  if(films()){for(const n of FILMS.start)await film(n);await titles();}
  await room();
  return {vol,menu,film,opening,leave,leaveFor,afterFlight,rooms,get room(){return rooms&&rooms.current;},get playing(){return !!playing;},get shown(){return !S.hidden;},plates:plates.length,buttons:BUTTONS};}

/* the Rabblings menu holds the rooms' music still with the rest of the game (rbmenu.js) */
let held=false;function hold(v){held=!!v;if(ctx)try{const p=held?ctx.suspend():ctx.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
const api={pictures,FILMS,BUTTONS,start,cover,hold};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBShell=api;
})(typeof window!=='undefined'?window:globalThis);
