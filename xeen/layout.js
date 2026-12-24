/* Xeen screen layouts, kept apart from the player so they can be swapped (Settings: Screen layout).
   simple   the toolbar along the top, the view filling the screen (phones, and the default)
   classic  Xeen's own frame, read from the player's game files (back.raw), with its buttons (main.icn),
            the party's faces (charNN.fac) and health gems (hpbars.icn); the view sits in the frame's window, 4:3
   wide     a widescreen layout in the spirit of Might and Magic IX: the view fills the screen, the party
            down the left, a compass top right, buttons bottom right, using the shared bronze interface art
   The page hands in what it needs (ctx); nothing here reaches into the page. */
(function(){
'use strict';
const esc=t=>window.XeenSettings.esc(t);
const FACE_X=[10,45,81,117,153,189],FACE_Y=150,GEM_X=[13,50,86,122,158,194],GEM_Y=182;
/* the buttons on Xeen's frame: [x,y,first picture in main.icn,what it does] (two pictures each: up, pressed) */
const BUTTONS=[[235,75,0,'attack'],[260,75,2,'cast'],[286,75,4,'rest'],[235,96,6,'bash'],[260,96,8,'dismiss'],[286,96,10,'quests'],
 [235,117,12,'map'],[260,117,14,'info'],[286,117,16,'party'],
 [235,148,20,'key:tl'],[260,148,22,'key:fwd'],[286,148,24,'key:tr'],[235,169,26,'key:left'],[260,169,28,'key:back'],[286,169,30,'key:right']];
const GEM_BTN=[106,135,18,'settings'];   /* the purple gem on the sword under the view */
const TIPS={attack:'Attack (Enter)',cast:'Cast a spell (K)',rest:'Rest (R)',bash:'Bash a door or thin wall (B)',dismiss:'Dismiss',quests:'Quests (J)',map:'Big map (M)',info:'Party purse',party:'Party (P)',settings:'Control panel (Tab)',
 'key:tl':'Turn left','key:fwd':'Forward','key:tr':'Turn right','key:left':'Step left','key:back':'Back','key:right':'Step right'};
const VIEW={x:8,y:8,w:216,h:132},MAP={x:233,y:9,w:79,h:63},LOGO=[232,9];

function create(ctx){
 /* a phone has places of its own (phone.js) */
 const phone=window.XeenPhone&&ctx.phone?XeenPhone.create(Object.assign({mode:()=>mode,party:ctx.party,purse:ctx.purse,press:ctx.press,act:ctx.act,shown:ctx.shown,film:()=>!!(ctx.film&&ctx.film()),resized:ctx.resized,ready:m=>!!(ctx.ready&&ctx.ready(m)),face:m=>pic(faceFile(m),0),pic:(f,i)=>pic(f,i),buttons:BUTTONS,tips:TIPS,
  frame:()=>{build();return ctx.pal()&&backPic()?frame.querySelector('canvas'):null;},blank:backPic,frameSig:()=>JSON.stringify([ctx.extrasSig&&ctx.extrasSig()])},ctx.phone)):null;
 let warned=false,mode='simple',built=false,frame=null,g=null,back=null,pressed=null,sig='';
 const pics=new Map();
 const el=(tag,id,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e;};
 /* one picture from the player's files, as a canvas (null if it isn't there) */
 function pic(file,i){const k=file+'|'+i;if(pics.has(k))return pics.get(k);let c=null;
  try{const b=ctx.getArt(file);if(b){const f=XEEN.readSprite(b).frame(i);if(f){c=document.createElement('canvas');c.width=f.w;c.height=f.h;
   c.getContext('2d').putImageData(new ImageData(XEEN.frameRGBA(f,ctx.pal()),f.w,f.h),0,0);}}}catch(e){c=null;}
  if(c)pics.set(k,c);return c;}   /* a picture not there yet (the files still loading) is looked for again next time */
 function backPic(){if(back)return back;const p=ctx.pal();if(!p)return null;   /* no game files yet */const b=ctx.getArt('back.raw');if(!b||b.length<64000)return null;const d=new Uint8ClampedArray(64000*4);
  for(let i=0;i<64000;i++){const c=b[i]*3;d[i*4]=p[c];d[i*4+1]=p[c+1];d[i*4+2]=p[c+2];d[i*4+3]=255;}
  /* the frame's left edge has gaps the game fills with moving ornaments; patch them with the stone just above */
  for(let x=0;x<8;x++)for(let y=8;y<200;y++){const i=y*320+x;if(b[i]!==0)continue;let k=y;while(k>8&&b[(k)*320+x]===0)k--;const j=(k-((y-k)%24))*320+x;d.set(d.subarray(j*4,j*4+4),i*4);}
  for(let y=VIEW.y;y<VIEW.y+VIEW.h;y++)for(let x=VIEW.x;x<VIEW.x+VIEW.w;x++){const i=y*320+x;if(b[i]===0)d[i*4+3]=0;}
  back=document.createElement('canvas');back.width=320;back.height=200;back.getContext('2d').putImageData(new ImageData(d,320,200),0,0);return back;}
 const faceFile=m=>'char'+String(m.slot+1).padStart(2,'0')+'.fac';
 /* full, less, a quarter or less, more than full, nothing left (the game's) */
 const gemOf=m=>m.hp<1?4:m.hp>m.maxHp?3:m.hp===m.maxHp?0:m.hp>=(m.maxHp>>2)?1:2;

 function build(){if(built)return;built=true;
  // classic: the frame is one canvas; clickable spots sit over its buttons
  frame=el('div','lay-classic');const cv=el('canvas');cv.width=320;cv.height=200;frame.appendChild(cv);g=cv.getContext('2d');
  for(const b of [...BUTTONS,GEM_BTN]){const s=el('button',null,'lay-hot');s.title=TIPS[b[3]]||'';s.dataset.act=b[3];
   const w=b===GEM_BTN?18:24,h=b===GEM_BTN?13:20;Object.assign(s.style,{left:b[0]/3.2+'%',top:b[1]/2+'%',width:w/3.2+'%',height:h/2+'%'});
   hold(s,b);frame.appendChild(s);}
  {const s=el('button',null,'lay-hot');s.title='Map';Object.assign(s.style,{left:MAP.x/3.2+'%',top:MAP.y/2+'%',width:MAP.w/3.2+'%',height:MAP.h/2+'%'});s.onclick=()=>ctx.act('panel');frame.appendChild(s);}   /* the corner panel: the game's name, or the map when clicked */
  FACE_X.forEach((x,i)=>{const s=el('button',null,'lay-hot');s.dataset.face=i;Object.assign(s.style,{left:x/3.2+'%',top:FACE_Y/2+'%',width:32/3.2+'%',height:40/2+'%'});
   s.onclick=()=>ctx.act('hero'+i);frame.appendChild(s);});
  document.body.appendChild(frame);
  // wide: party down the left, compass and purse top right, buttons bottom right
  const w=el('div','lay-wide');w.innerHTML='<div class="party"></div><div class="compass"><div class="ring"></div><b></b></div><div class="purse"></div><div class="dock"></div>';
  for(const [act,icon] of [['attack','touch/attack'],['cast','touch/cast'],['rest','icons/rest'],['map','icons/map'],['party','icons/party'],['quests','icons/journal']]){
   const b=el('button');b.dataset.icon=icon;b.textContent=TIPS[act]||act;b.onclick=()=>ctx.act(act);w.querySelector('.dock').appendChild(b);}
  const ring=window.RabSkin?RabSkin.img('touch','face',''):null;if(ring)w.querySelector('.ring').appendChild(ring);
  document.body.appendChild(w);if(window.RabSkin)RabSkin.apply(w);
  // the menu button that opens the toolbar in the classic and wide layouts
  const mb=el('button','lay-menu');mb.title='The toolbar';mb.dataset.icon='icons/menu';mb.textContent='Toolbar';mb.onclick=()=>document.body.classList.toggle('bar-open');
  document.body.appendChild(mb);if(window.RabSkin)RabSkin.apply(mb);}
 /* frame buttons: movement ones are held, the rest act on release; the pressed picture shows while held */
 function hold(s,b){const act=b[3];let since=0;
  const release=()=>{const wait=70-(performance.now()-since);if(wait>0)setTimeout(()=>ctx.press(act.slice(4),false),wait);else ctx.press(act.slice(4),false);};   /* the quickest tap still counts as a step */
  const down=e=>{e.preventDefault();pressed=b;if(act.startsWith('key:')){since=performance.now();ctx.press(act.slice(4),true);}draw(true);};
  const up=()=>{if(pressed!==b)return;pressed=null;if(act.startsWith('key:'))release();else ctx.act(act);draw(true);};
  s.addEventListener('pointerdown',down);s.addEventListener('pointerup',up);s.addEventListener('pointerleave',()=>{if(pressed===b){pressed=null;if(act.startsWith('key:'))release();draw(true);}});}

 function draw(force){if(!ctx.pal()||(XeenClock.held&&!force))return;   /* nothing to draw with until the game files are in */
  if(mode==='classic')drawClassic(force);if(phone&&phone.on()){phone.draw(force);return;}if(mode==='wide')drawWide(force);}
 function drawClassic(force){const P=ctx.party();const s=JSON.stringify([P&&P.members.map(m=>[m.slot,m.hp,m.maxHp,m.cond]),pressed&&pressed[2],ctx.extrasSig&&ctx.extrasSig()]);
  if(!force&&s===sig)return;sig=s;const bk=backPic();if(!bk){g.fillStyle='#222';g.fillRect(0,0,320,200);if(!warned){warned=true;ctx.say('Xeen\'s frame (back.raw) is not in these game files, so the Classic layout can\'t be drawn. Press the Rabblings badge and choose the whole window under How it plays.');}return;}
  g.clearRect(0,0,320,200);   /* a sign, or a page of talk, that hung over the view a moment ago */
  g.drawImage(bk,0,0);{const l=ctx.logo&&ctx.logo(),p=l&&pic(l,0);if(p)g.drawImage(p,LOGO[0],LOGO[1]);}   /* Swords of Xeen lays its own name over Might and Magic's */
  for(const b of [...BUTTONS,GEM_BTN]){const p=pic('main.icn',b[2]+(pressed===b?1:0));if(p)g.drawImage(p,b[0],b[1]);}
  if(P)P.members.slice(0,6).forEach((m,i)=>{const ff=ctx.faceOf?ctx.faceOf(m):[faceFile(m),0],f=pic(ff[0],ff[1])||pic(faceFile(m),0);if(f)g.drawImage(f,FACE_X[i],FACE_Y);
   const gm=pic('hpbars.icn',gemOf(m));if(gm)g.drawImage(gm,GEM_X[i],GEM_Y);});if(ctx.extras)ctx.extras(g);}
 function drawWide(force){const P=ctx.party(),w=document.getElementById('lay-wide');if(!w)return;
  const s=JSON.stringify([P&&P.members.map(m=>[m.slot,m.hp,m.maxHp,m.sp,m.maxSp,ctx.ready&&ctx.ready(m)]),ctx.facing(),ctx.purse()]);if(!force&&s===sig)return;sig=s;
  const box=w.querySelector('.party');box.textContent='';
  if(P)for(const m of P.members){const d=el('div',null,'pc'+(m.hp<=0?' down':'')+(ctx.ready&&ctx.ready(m)?' ready':''));const f=pic(faceFile(m),0);
   const face=el('div',null,'face');if(f){const c=el('canvas');c.width=32;c.height=32;c.getContext('2d').drawImage(f,0,0);face.appendChild(c);}
   if(m.hp<=0&&window.RabSkin){const bd=RabSkin.img('conditions','unconscious','down');bd.className='cond';face.appendChild(bd);}
   const pct=(a,b)=>Math.max(0,Math.min(100,b?a/b*100:0));
   d.appendChild(face);const info=el('div',null,'info');info.innerHTML='<div class="nm"></div><div class="bar hp"><i></i><span>HP '+esc(m.hp+'/'+m.maxHp)+'</span></div>'+(m.maxSp?'<div class="bar sp"><i></i><span>SP '+esc(m.sp+'/'+m.maxSp)+'</span></div>':'');
   info.querySelector('.nm').textContent=m.name;info.querySelector('.hp i').style.width=pct(m.hp,m.maxHp)+'%';if(m.maxSp)info.querySelector('.sp i').style.width=pct(m.sp,m.maxSp)+'%';
   info.title=m.name+' · HP '+m.hp+'/'+m.maxHp+(m.maxSp?' · SP '+m.sp+'/'+m.maxSp:'');d.appendChild(info);d.onclick=e=>{if(e.shiftKey||!(ctx.ready&&ctx.ready(m)))ctx.act('party');else if(ctx.pick)ctx.pick(m);};box.appendChild(d);}
  w.querySelector('.compass b').textContent='NESW'[ctx.facing()]||'';
  const pu=ctx.purse();w.querySelector('.purse').textContent=pu.gold+' gold · '+pu.gems+' gems · '+pu.food+' food';}

 /* where the 3D view goes, in CSS pixels */
 function viewRect(){if(phone&&phone.on())return phone.viewRect();if(mode!=='classic')return {x:0,y:0,w:innerWidth,h:innerHeight};const r=frameRect();
  return {x:Math.round(r.x+VIEW.x*r.sx),y:Math.round(r.y+VIEW.y*r.sy),w:Math.round(VIEW.w*r.sx),h:Math.round(VIEW.h*r.sy)};}
 /* the frame keeps the 4:3 shape the game was drawn for */
 function frameRect(){const q=phone&&phone.on()&&!(ctx.film&&ctx.film())&&phone.rect();if(q)return q;const W=Math.min(innerWidth,innerHeight*4/3),H=W*3/4;return {x:(innerWidth-W)/2,y:(innerHeight-H)/2,w:W,h:H,sx:W/320,sy:H/200};}
 let lastShow=null;
 function place(){if(!built)return;const show=ctx.shown();if(show!==lastShow){lastShow=show;sig='';setTimeout(()=>{ctx.resized();draw(true);},0);}document.body.classList.toggle('lay-on',show&&mode!=='simple');
  const ph=!!phone&&show&&phone.place();frame.style.display=show&&mode==='classic'&&(!ph||ctx.phone.windowed())?'block':'none';document.getElementById('lay-wide').style.display=show&&mode==='wide'?'block':'none';
  if(mode==='classic'){const r=frameRect();Object.assign(frame.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
   const s=document.body.style;s.setProperty('--mapx',Math.round(r.x+MAP.x*r.sx)+'px');s.setProperty('--mapy',Math.round(r.y+MAP.y*r.sy)+'px');
   s.setProperty('--mapw',Math.round(MAP.w*r.sx)+'px');s.setProperty('--maph',Math.round(MAP.h*r.sy)+'px');
   /* where a line of our own may lie on the view: between the stone figures, above the sword and its gem */
   for(const [k,v] of [['--vcx',r.x+(VIEW.x+VIEW.w/2)*r.sx],['--vct',r.y+(VIEW.y+4)*r.sy],['--vcb',r.y+(GEM_BTN[1]-3)*r.sy],['--vcw',(VIEW.w-24)*r.sx]])s.setProperty(k,Math.round(v)+'px');}}
 function set(m){mode=m;build();document.body.classList.remove('lay-classic','lay-wide','lay-simple','bar-open');document.body.classList.add('lay-'+mode);
  sig='';place();ctx.resized();draw(true);}
 /* new game files: forget pictures read from the old ones */
 function reset(){pics.clear();back=null;sig='';warned=false;draw(true);}
 setInterval(()=>{place();draw(false);},250);
 addEventListener('resize',()=>{place();draw(true);});
 /* a hero is struck: their portrait flashes red and the damage rises off it, as in Might and Magic VI */
 function hurt(m,dmg){if(phone&&phone.on()){phone.hurt(m,dmg);return;}if(mode!=='wide')return;const P=ctx.party(),i=P?P.members.indexOf(m):-1;if(i<0)return;draw(true);
  const d=document.querySelectorAll('#lay-wide .party .pc')[i],f=d&&d.querySelector('.face');if(!f)return;const r=f.getBoundingClientRect();
  /* laid over the portrait from outside, so redrawing the party doesn't cut it short */
  const face=el('div',null,'lay-hurt');Object.assign(face.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});document.body.appendChild(face);
  const fl=el('div',null,'hurt');face.appendChild(fl);const n=el('div',null,'dmg');n.textContent=String(dmg);face.appendChild(n);
  if(fl.animate){fl.animate([{opacity:.85},{opacity:0}],{duration:450,easing:'ease-out'});n.animate([{transform:'translate(-50%,0)',opacity:1},{transform:'translate(-50%,-26px)',opacity:0}],{duration:900,easing:'ease-out'});}
  setTimeout(()=>face.remove(),950);}
 /* a hero's face as a small canvas (the turn-order strip uses it) */
 function face(m){const f=m?pic(faceFile(m),0):null;if(!f)return null;const c=document.createElement('canvas');c.width=c.height=32;c.getContext('2d').drawImage(f,0,0);return c;}
 return {set,reset,viewRect,rect:frameRect,face,hurt,get mode(){return mode;},draw,phone};}
window.XeenLayout={create};
})();
