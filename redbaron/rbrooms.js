/* Rabblings Engine: Red Baron 3D's menu rooms, after the main menu. Our own code. Every picture, film and word comes from
   the player's own install, read in the page (rbshell.vol, Data/Video, the Single folder): see redbaron/FORMATS.md, "The
   shell's rooms", for where each thing is and how it was found.

     RabRBRooms.ROOMS                 each room: its picture and palette, its plates (PBMA), the heading's place, the film's
                                      place and the plates' slots, as Baron.exe sets them out (or marked ours)
     RabRBRooms.slot(n)               a plate's place in the column the game puts them in: [x, y] on the 640 by 480 screen
     RabRBRooms.singles(name, bytes)  a single mission's description (Single/*.DSC): {name, text, type, squadron}
     RabRBRooms.previewItems(bytes)   previtem.dat: what the object preview shows, by page
     RabRBRooms.ART, art(slot)        the pictures for the Rabblings side, slot by slot (see "Art slots" below)
     RabRBRooms.create(env)           on the page, from rbshell.js: {open(id), close(), get current}
   Rooms: single (single mission), campaign, prefs (preferences), flynow (Fly Now's settings), realism (realism options),
   squadron (squadron ops), person (personal record), medals (the medals case), preview (object preview), aces (ace preview).
   Every plate is a button: a tap or click, Tab and Enter, or its number key; Escape goes back. Words on screen are a word
   or two; the rest is in the hover titles. */
(function(root){
'use strict';
const slot=n=>[0,78+44*n];   /* (game) the column of plates every room uses: x 0, y 78 + 44 for each slot (Baron.exe 0x506d90) */
/* the rooms. pic/pal/pba: the room's picture, palette and plates in rbshell.vol (the program's own names for them).
   head: the heading plate's place (game, English: the program picks it by language). film: the room's own film in
   Data/Video and its place (game). buttons: [id, plate pair (0 = the first after the heading), slot, tip] (game, where
   the program lists them; ours where marked) */
const ROOMS={
  single:{pic:'rmsingle.bmp',pal:'rmmain.pal',pba:'rmsingle.pba',head:[155,0],film:['RMSINGLE.FLC',203,116],
    buttons:[['fly',0,0,'Fly the chosen mission'],['brief',1,1,'The chosen mission\'s brief'],['select',2,2,'Choose a mission: the game\'s own, or one you made'],
      ['new',3,3,'Make a mission: your plane, the enemy, how many, how good, where'],['edit',4,4,'Change the mission you made'],['menu',5,5,'Back to the main menu (Escape)']]},
  campaign:{pic:'rmcampgn.bmp',pal:'rmmain.pal',pba:'rmcampgn.pba',head:[155,0],film:['RMCAMPGN.FLC',169,49],
    buttons:[['next',0,0,'Fly your next mission'],['squad',1,1,'Your squadron: its pilots, their scores, transfers'],['intel',2,2,'What is happening at the front'],
      ['log',3,3,'Your victories, medals and log'],['stats',4,4,'Your personal record'],['medals',5,5,'Your medals'],['newpilot',6,6,'Enlist a new pilot, or choose another'],['menu',7,7,'Back to the main menu (Escape)']]},
  prefs:{pic:'rmpref.bmp',pal:'rmmain.pal',pba:'rmpref.pba',head:[155,0],film:['RMPREF.FLC',184,49],
    buttons:[['realism',0,0,'How the planes fly and how good the enemy is'],['graphic',1,1,'How much is drawn: the slider, then each option'],['sound',2,2,'Music, the buttons\' sounds and the sounds in the air'],
      ['flynow',4,3,'What Fly Now gives you: your plane, the enemy, his skill'],['back',5,4,'Back (Escape)']]},   /* slot 4: Single Mission, Campaign or Main Menu, by where you came from (game) */
  flynow:{pic:'rmflynow.bmp',pal:'pref.pal',pba:'prefflyn.pba',noHead:true,buttons:[],keep:[[6,4,198,236],[222,4,198,236],[438,6,200,126],[438,136,200,98],[6,244,198,98],[222,244,198,98],[438,244,200,98]]},
  graphopts:{pic:'rmgraph.bmp',pal:'pref.pal',pba:'rmgraph.pba',noHead:true,buttons:[]},   /* the Graphic Options page (game) */
  realism:{pic:'rmreal.bmp',pal:'pref.pal',pba:'rmreal.pba',noHead:true,buttons:[],keep:[[42,6,566,314],[200,272,110,32,48,272],[200,304,110,14,48,304]]},   /* keep: (ours) the boards' places, measured on the pictures; [x, y, w, h, to x, to y] a patch of the board laid over the operator's head where he sits in front of it */
  squadron:{pic:'rmsquad.bmp',pal:'rmsquad.pal',pba:'rmsquad.pba',head:[160,0],
    buttons:[['kills',0,0,'The kill board: the squadron\'s pilots and their victories'],['dossiers',1,1,'Each pilot\'s dossier'],['info',2,2,'The squadron: its aerodrome, quality and planes'],
      ['transfer',3,3,'Ask HQ for a transfer'],['paint',4,4,'The paint shop: what your plane, and the squadron\'s, are flown in'],['campaign',5,5,'Back to the campaign (Escape)'],['menu',6,6,'The main menu']]},   /* slot 6 ours */
  person:{pic:'rmperson.bmp',pal:'rmperson.pal',pba:'rmperson.pba',head:[120,0],   /* (ours) the heading's place, and the slots */
    buttons:[['log',0,0,'Your victories, medals and log'],['stats',1,1,'Your personal record'],['medals',2,2,'Your medals'],['campaign',3,3,'Back to the campaign (Escape)'],['menu',4,4,'The main menu']]},
  medals:{pic:{german:'medgerm.bmp',allied:'medally.bmp'},pal:{german:'medalgrm.pal',allied:'medally.pal'},pba:'book.pba',platePba:'book.pba',platePal:'blotter.pal',noHead:true,
    buttons:[['back',3,'free',[262,420],'Done (Escape)']]},   /* (game) the case (small, middling or big) by the pilot's side, Done under it */
  /* (game) the Intelligence room (rmintel.bmp, its own plates), its Top Aces screen (rmtopace.bmp) and its film (rmreport.bmp) */
  intel:{pic:'rmintel.bmp',pal:'rmintel.pal',pba:'rmintel.pba',head:[166,0],buttons:[['topaces',0,0,'The leading aces and their victories today'],['dossiers',1,1,'The dossiers of the aces at the front'],['squads',2,2,'The squadrons on your front'],['reports',3,3,'A film and what to make of it'],['campaign',4,4,'Back to the campaign (Escape)']]},
  topaces:{pic:'rmtopace.bmp',pal:'rmtopace.pal',pba:'rmtopace.pba',head:[163,0],platePba:'book.pba',platePal:'blotter.pal',buttons:[['back',3,'free',[132,420],'Done (Escape)']]},
  report:{pic:'rmreport.bmp',pal:'rmreport.pal',pba:'rmreport.pba',platePba:'book.pba',platePal:'blotter.pal',noHead:true,buttons:[['back',3,'free',[160,440],'Done (Escape)'],['replay',4,'free',[362,440],'See it again']]},
  preview:{pic:'rmprev.bmp',pal:'rmprev.pal',pba:'rmprev.pba',noHead:true,view:[40,37,596,382],
    /* (game) the places Baron.exe gives each of the room's buttons (0x48e780 and after) */
    buttons:[['up',0,'free',[307,362],'Turn it over (Up)'],['left',1,'free',[290,380],'Turn it left (Left)'],['down',2,'free',[308,410],'Turn it back (Down)'],['right',3,'free',[335,381],'Turn it right (Right)'],
      ['zoom',4,'free',[308,381],'Nearer or further (Z)'],['list',5,'free',[244,433],'Choose what to look at'],['menu',6,'free',[434,433],'Back to the main menu (Escape)'],['specs',7,'free',[53,433],'Its figures and its story']]},
  aces:{pic:'rmtopace.bmp',pal:'rmtopace.pal',pba:'rmtopace.pba',head:[166,0],film:['RMKILL.FLC',410,236],platePba:'campbttn.pba',platePal:'rmmain.pal',
    buttons:[['prev',0,'free',[14,436],'The page before'],['nextp',1,'free',[140,436],'The next page'],['menu',3,'free',[266,436],'Back to the main menu (Escape)']]}};   /* the paging plates: ours */
/* the game's books (rbbooks.js), each a room of its own on the blotter (game: blotter.bmp, blotter.pal) */
for(const k of ['acesbook','dossier','statbook','sqpilots','sqinfo','intelaces','intelsquads','transfer'])ROOMS[k]={pic:'blotter.bmp',pal:'blotter.pal',noHead:true,buttons:[],book:true};
/* the game's chalk boards (rbboard.js): the briefing, the debrief and the mission builder (game: planchlk.bmp, planner.pal) */
for(const k of ['brief','debrief','planner'])ROOMS[k]={pic:'planchlk.bmp',pal:'planner.pal',noHead:true,buttons:[],board:true};
/* the paint shop and its Paint Plane page (rbpaint.js) */
ROOMS.paintshop={pic:'rmmark.bmp',pal:'rmmark.pal',noHead:true,buttons:[],board:true};ROOMS.paintplane={pic:'rmpaint.bmp',pal:'rmpaint.pal',noHead:true,buttons:[],board:true};
/* the campaign's Next Mission room (game: rmnext.bmp, its plates in the column; the heading's place ours to the dot) */
ROOMS.nextmis={pic:'rmnext.bmp',pal:'rmnext.pal',pba:'rmnext.pba',head:[166,0],buttons:[['fly',0,0,'Fly the mission'],['plan',1,1,'The flight plan: the navigation chart'],['rebrief',2,2,'The briefing again'],['campaign',3,3,'Back to the campaign (Escape)']]};
const FROM={single:'Single Mission',campaign:'Campaign',menu:'Main Menu'};

/* ---------- reading ---------- */
/* Single/NAME.DSC: 128 bytes of description (ending in 0 or a return), u32 the mission's type (briefstr.dat 300 +
   type), u32 the player's squadron (SQUADRON.DAT's id), 16 bytes the mission's name */
function singles(name,bytes){const C=(typeof RabRBCampaign!=='undefined'&&RabRBCampaign)||(typeof globalThis!=='undefined'&&globalThis.RabRBCampaign);   /* one reader: rbcampaign.js's, where it is loaded */
  if(C&&C.single){try{const d=C.single(bytes);return {name:(d.name||name).trim(),file:name,text:d.text.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim(),type:d.kind,squadron:d.squadron};}catch(e){return null;}}
  const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(b.length<140)return null;const v=new DataView(b.buffer,b.byteOffset,b.length);
  let t='';for(let i=0;i<128&&b[i];i++)t+=String.fromCharCode(b[i]);
  let n='';for(let i=136;i<Math.min(152,b.length)&&b[i];i++)n+=String.fromCharCode(b[i]);
  return {name:(n||name).trim(),file:name,text:t.replace(/\s+/g,' ').trim(),type:v.getUint32(128,true),squadron:v.getUint32(132,true)};}
/* previtem.dat (a dated table of 8-byte records): u32 the page (0 German planes, 1 Allied planes, 2 ground forces,
   3 structures: rmprev.dat 0 to 3), u8 a kind (1 a plane, 2 a ground thing, 4 a balloon), u8 the shape's class, u8 its
   number, u8 (planes only: not read) */
function previewItems(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.length),n=v.getUint16(20,true),size=v.getUint16(22,true),out=[];
  for(let r=0;r<n&&100+(r+1)*size<=b.length;r++){const o=100+r*size;out.push({page:v.getUint32(o,true),kind:b[o+4],cls:b[o+5],no:b[o+6]});}return out;}
/* which of our missions flies a game mission of each type (briefstr.dat 300 + type): (ours), our missions are fewer */
const KIND_OF=t=>({0:'ground',1:'patrol',2:'ground',3:'patrol',4:'intercept',5:'intercept',6:'balloon',7:'escort',8:'intercept',9:'intercept',10:'ground',11:'patrol',12:'patrol',13:'dog'})[t]||'patrol';
const KINDS=[['dog','Dogfight','Your flight against theirs, nothing else'],['patrol','Patrol','Along the front, taking on whoever you meet'],['intercept','Intercept','Bring down their two-seaters over our lines'],['escort','Escort','Take our two-seaters over and back'],['balloon','Balloons','Burn their observation balloon'],['ground','Ground attack','Bomb and strafe a target behind their lines']];

/* ---------- art slots: the Rabblings side's own pictures ----------
   Each slot names one picture. Leave it null and the game's own is drawn; give it a picture (a path under redbaron/art/,
   or any URL) and the Rabblings side shows ours in its place. backdrop.<room> is the room's whole 640 by 480 picture
   (medals.german and medals.allied for the two cases); medal.<n> is medal n (planrstr.dat 1100 + n) as it lies in the
   case, and medalBig.<n> the same medal looked at close; slider.plate and slider.knob the Realism Settings slider's groove
   and knob. A room whose picture carries the game's own boards of words and boxes (Fly Now, Realism Options) keeps those
   boards over our backdrop (keep: their places on the picture), as it has no words of ours yet. */
const ART={backdrop:{single:'room-single.jpg',campaign:'office.jpg',prefs:'room-prefs.jpg',flynow:'room-prefs.jpg',realism:'room-prefs.jpg',squadron:'office.jpg',intel:'office.jpg',person:'office.jpg','medals.german':'medal-case.jpg','medals.allied':'medal-case.jpg',preview:'hangar.jpg',aces:'room-aces.jpg'},
  medal:{},medalBig:{},slider:{plate:'slider-plate.png',knob:'slider-knob.png'}};   /* our pictures (redbaron/art/README.md); a medal's own slot left empty takes the career's picture for it (career.yaml) */
for(let i=0;i<16;i++){ART.medal[i]=null;ART.medalBig[i]=null;}
const lookOn=k=>!!(root.RabRBLook&&root.RabRBLook.on&&root.RabRBLook.on(k));
const ours={on:(kind)=>lookOn(kind==='medal'||kind==='medalBig'?'medals':kind==='backdrop'||kind==='slider'?'rooms':'screens')};   /* which side is shown: the look's Rooms option for backdrops, its Medals option for medals */
const ART_BASE=()=>{try{const x=[...document.scripts].find(s=>/rbrooms\.js/.test(s.src));if(x)return x.src.replace(/[^/]*$/,'')+'art/';}catch(e){}return 'art/';};
/* art('backdrop.single'), art('medal.3'): the picture for that slot on the side now shown, or null for the game's own */
function art(name){const [a,...b]=name.split('.'),k=b.join('.');if(!ours.on(a))return null;let v=ART[a]&&ART[a][k];
  if(!v&&(a==='medal'||a==='medalBig')){const C=root.rb&&root.rb.career;const u=C&&C.medalPic?C.medalPic(+k):null;if(u)return u;}
  if(!v)return null;return /^(https?:|data:|\/)/.test(v)?v:ART_BASE()+v;}

/* ---------- on the page ---------- */
function create(env){
  const doc=document,S=env.S,layer=env.layer,g=env.g;
  const el=(t,css,attrs)=>{const e=doc.createElement(t);if(css)e.style.cssText=css;if(attrs)Object.assign(e,attrs);return e;};
  if(!doc.getElementById('rbrooms-style')){const s=el('style',null,{id:'rbrooms-style'});s.textContent=
    '#rbshell .rlayer{position:absolute;inset:0;pointer-events:none}#rbshell .rlayer>*{pointer-events:auto}#rbshell .rlayer .bd,#rbshell .rlayer .rfield{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#rbshell .col{z-index:2}'+   /* the plates stay above our own backdrop */
    '#rbshell .rlayer .plate.free{position:absolute}#rbshell .rlayer .plate:disabled{opacity:.45;cursor:default}'+
    '#rbshell .rpanel{position:absolute;box-sizing:border-box;overflow:auto;color:#2a1a0a;font:bold calc(13px*var(--k,1) + 2px) "Times New Roman",Times,serif;line-height:1.3}'+
    '#rbshell .rpanel.paper{background:#ecd9aef2;border:3px ridge #b98b4e;border-radius:4px;padding:calc(10px*var(--k,1)) calc(12px*var(--k,1))}'+
    '#rbshell .rpanel.dark{color:#f3e2b8}#rbshell .rpanel.bg{background-size:100% 100%;background-repeat:no-repeat}'+
    '#rbshell .rpanel h3{margin:0 0 .4em;text-align:center;font-size:1.2em;letter-spacing:.04em}#rbshell .rpanel table{border-collapse:collapse;width:100%}#rbshell .rpanel td{padding:1px 6px 1px 0;vertical-align:top}#rbshell .rpanel td.n{text-align:right}'+
    '#rbshell .rpanel .pick{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid #0003;color:inherit;font:inherit;padding:3px 4px;cursor:pointer;min-height:calc(18px*var(--k,1) + 8px)}#rbshell .rpanel .pick:hover,#rbshell .rpanel .pick:focus-visible{background:#a8783e55}#rbshell .rpanel .pick.on{background:#7a1a12;color:#f6e2b0}'+
    '#rbshell .sdesc .scom,#rbshell .slist .scom{color:#f6f2e6;font:calc(12px*var(--k,1))/1.25 Arial,Helvetica,sans-serif;overflow:hidden}#rbshell .sdesc .scom{position:absolute;left:6%;top:21%;width:88%;height:30%}#rbshell .sdesc .srow{position:absolute;left:6%;top:76%;width:88%;height:12%;color:#f6f2e6;font:calc(11px*var(--k,1)) Arial,Helvetica,sans-serif;white-space:nowrap}'+
    '#rbshell .srow span{display:inline-block;overflow:hidden;vertical-align:top}#rbshell .srow span:nth-child(1){width:23%}#rbshell .srow span:nth-child(2){width:31%}#rbshell .srow span:nth-child(3){width:46%}'+
    '#rbshell .slist .slistrows::-webkit-scrollbar{display:none}#rbshell .slist .pick.srow{display:block;width:100%;height:calc(100%/13);min-height:0;padding:0;border:0;background:none;color:#a9a294;font:calc(11px*var(--k,1)) Arial,Helvetica,sans-serif;text-align:left;cursor:pointer;white-space:nowrap}#rbshell .slist .pick.srow.on{color:#fff;background:none}#rbshell .slist .pick.srow:hover{color:#e4ddcc;background:none}'+
    '#rbshell .fnlist::-webkit-scrollbar{display:none}#rbshell .fnlist .pick.fn{display:block;width:100%;height:'+(100/6)+'%;min-height:0;padding:0 2px;text-align:left;background:none;border:0;color:#f3ead2;font:calc(14px*var(--k,1)) "Times New Roman",Times,serif;cursor:pointer;white-space:nowrap;overflow:hidden}#rbshell .fnlist .pick.fn.on{color:#e8a23a}#rbshell .fnlist .pick.fn:hover{color:#ffd88a}'+
    '#rbshell .rpanel .row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0}#rbshell .rpanel .row>span{flex:0 0 7.5em}'+
    '#rbshell .rpanel button.ch,#rbshell .rbtn{background:linear-gradient(#e9c98c,#a8783e);color:#2a1a0a;border:1px solid #5a3a1a;border-radius:3px;padding:3px 9px;font:bold 1em "Times New Roman",Times,serif;cursor:pointer;min-height:calc(20px*var(--k,1) + 6px)}#rbshell .rpanel button.ch.on{background:linear-gradient(#7a1a12,#4a0a08);color:#f6e2b0}'+
    '#rbshell .rpanel select,#rbshell .rpanel input{font:bold 1em "Times New Roman",Times,serif;background:#f6ead0;color:#2a1a0a;border:1px solid #5a3a1a;border-radius:3px;padding:2px 4px;max-width:100%;min-height:calc(20px*var(--k,1) + 6px)}'+
    '#rbshell .rpanel .dim{opacity:.75;font-weight:normal}#rbshell .rpanel img.pt{float:left;margin:0 10px 6px 0;width:calc(95px*var(--k,1));border:2px solid #5a3a1a}'+
    '#rbshell .rbox{position:absolute;padding:0;border:0;background:none;cursor:pointer}#rbshell .rbox img{width:100%;height:100%;display:block}#rbshell .rbox:disabled{cursor:default;opacity:.55}#rbshell .rbox:focus-visible{outline:2px solid #7a1a12}'+
    '@media (pointer:coarse){#rbshell .rbox::after,#rbshell .rmedal::after{content:"";position:absolute;inset:-1px -80px -1px -6px}#rbshell .rmedal::after{inset:-6px}#rbshell .rbox.knob::after{inset:-4px -8px}#rbshell .rbox.track::after{inset:-6px 0}}'+   /* a finger's reach round the small boxes and arrows */
    '#rbshell .rfield{position:absolute;display:flex;align-items:center;justify-content:center;color:#f3e2b8;font:bold calc(12px*var(--k,1) + 3px) "Times New Roman",Times,serif;pointer-events:none;text-align:center}'+
    '#rbshell .rmedal{position:absolute;padding:0;border:0;background:none;cursor:pointer}#rbshell .rmedal img{width:100%;height:100%;object-fit:contain;display:block}#rbshell .rmedal:focus-visible{outline:2px solid #f6d27a}'+
    '#rbshell #rbcareer.inroom{position:absolute;left:0;top:0;transform:none;width:100%;max-height:100%;height:100%;box-sizing:border-box;z-index:1;background:#ecd9aef2;border:3px ridge #b98b4e;border-radius:4px;color:#2a1a0a;font:bold calc(12px*var(--k,1) + 3px)/1.35 "Times New Roman",Times,serif}'+
    '#rbshell #rbcareer.inroom h3,#rbshell #rbcareer.inroom h4{color:#5a1a0a}#rbshell #rbcareer.inroom .dim,#rbshell #rbcareer.inroom td:first-child{color:#5a4630}#rbshell #rbcareer.inroom .note{color:#7a1a12}#rbshell #rbcareer.inroom .row{border-bottom-color:#0002}'+
    '#rbshell #rbcareer.inroom button{background:linear-gradient(#e9c98c,#a8783e);color:#2a1a0a;border:1px solid #5a3a1a;border-radius:3px;font:inherit}#rbshell #rbcareer.inroom button.go,#rbshell #rbcareer.inroom button.on{background:linear-gradient(#7a1a12,#4a0a08);color:#f6e2b0}'+
    '#rbshell #rbcareer.inroom select,#rbshell #rbcareer.inroom input{background:#f6ead0;color:#2a1a0a;border-color:#5a3a1a;font:inherit}';
    doc.head.appendChild(s);}
  const vol=env.vol,pals={},plates={},pics={};
  const pal=n=>{if(!(n in pals)){const b=vol.get(n);pals[n]=b?root.RabRB.palette(b):null;}return pals[n];};
  const pic=n=>{if(!(n in pics)){const b=vol.get(n);try{pics[n]=b?root.RabRB.bitmap(b):null;}catch(e){pics[n]=null;}}return pics[n];};
  const pba=n=>{if(!(n in plates)){const b=vol.get(n);try{plates[n]=b?root.RabRBShell.pictures(b):[];}catch(e){plates[n]=[];}}return plates[n];};
  /* a picture as a data URL; clear: palette colour 0 shows through (the medals, the dossiers' portraits) */
  const url=(p,P,clear)=>{if(!p||!P)return null;const c=el('canvas');c.width=p.w;c.height=p.h;const x=c.getContext('2d'),im=x.createImageData(p.w,p.h);
    for(let i=0;i<p.w*p.h;i++){const k=p.px[i]*4;im.data[i*4]=P[k];im.data[i*4+1]=P[k+1];im.data[i*4+2]=P[k+2];im.data[i*4+3]=clear&&!p.px[i]?0:255;}x.putImageData(im,0,0);return c.toDataURL();};
  const pct=(v,of)=>(v/of*100)+'%';
  const at=(e,x,y,w,h)=>{e.style.left=pct(x,640);e.style.top=pct(y,480);if(w!=null)e.style.width=pct(w,640);if(h!=null)e.style.height=pct(h,480);return e;};
  const click=()=>{if(root.RabRBSound&&root.RabRBSound.ui)root.RabRBSound.ui('click');};
  const W=async()=>{const C=env.career&&env.career();if(!C||!C.world)return null;try{return await C.world();}catch(e){return null;}};
  const P=()=>{const C=env.career&&env.career();return C?C.pilot:null;};
  const K=root.RabRBCareer,CP=root.RabRBCampaign;
  let R=null,id=null,came='menu',film=null,filmOn=false,keyH=null;
  /* ---- a room: its picture, heading, plates, film ---- */
  function open(rid,opt={}){click();close(true);const L=ROOMS[rid];if(!L)return;id=rid;if(opt.from)came=opt.from;else if(rid==='single'||rid==='campaign')came=rid==='single'?'single':'campaign';
    env.hideMain();R=el('div',null,{className:'rlayer'});R.dataset.room=rid;layer.append(R);
    const side=opt.side||'allied',picName=typeof L.pic==='string'?L.pic:L.pic[side],palName=typeof L.pal==='string'?L.pal:L.pal[side],PL=pal(palName);
    const mine=art('backdrop.'+(rid==='medals'?'medals.'+side:rid));
    g.fillStyle='#000';g.fillRect(0,0,640,480);const bp=pic(picName);if(bp&&PL)env.draw(env.sc,bp,PL);
    if(mine){R.append(el('img',null,{className:'bd',src:mine,alt:''}));
      if(L.keep&&bp&&PL){const c=el('canvas',null,{className:'bd keep',width:640,height:480}),t=el('canvas',null,{width:bp.w,height:bp.h}),x=c.getContext('2d');env.draw(t,bp,PL);   /* the game's boards, over our backdrop */
        x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=10;x.shadowOffsetY=3;for(const [bx,by,bw,bh,tx=bx,ty=by] of L.keep){if(tx!==bx||ty!==by)x.shadowColor='transparent';x.drawImage(t,bx,by,bw,bh,tx,ty,bw,bh);}R.append(c);}}
    const set=pba(L.platePba||L.pba),ppal=pal(L.platePal||palName)||PL;
    if(L.head&&pba(L.pba)[0]){const h=el('img','position:absolute;pointer-events:none',{src:url(pba(L.pba)[0],pal(palName)),alt:''});at(h,L.head[0],L.head[1],pba(L.pba)[0].w);R.append(h);}
    const off=L.platePba||L.noHead?0:1,col=env.column();col.innerHTML='';const keys=[];
    for(const [bid,pair,sl,place,tipIn] of L.buttons.map(b=>b.length===4?[b[0],b[1],b[2],null,b[3]]:b)){
      let tip=tipIn;const b=el('button',null,{className:'plate',title:tip});b.dataset.id=bid;b.type='button';
      let pr=pair;
      if(rid==='prefs'&&bid==='back'){pr=came==='single'?3:came==='campaign'?6:5;b.title='Back to the '+FROM[came].toLowerCase()+' (Escape)';}
      const u=set[off+pr*2],d=set[off+pr*2+1];
      if(u&&ppal){b.append(el('img',null,{className:'up',src:url(u,ppal),alt:bid}),el('img',null,{className:'down',src:url(d||u,ppal),alt:''}));b.style.width=pct(u.w,640);b.style.height=pct(u.h,480);}else b.textContent=bid;
      b.setAttribute('aria-label',tip);
      if(sl==='free'){b.classList.add('free');at(b,place[0],place[1]);R.append(b);}
      else{const [x,y]=slot(sl);at(b,x,y);col.append(b);}
      b.onclick=()=>{click();act(bid);};keys.push(b);}
    env.fitColumn(col);
    keyH=e=>{if(S.hidden||env.playing()||!R)return;if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(L.book||L.board)return;   /* the books and boards keep their own keys (rbbooks.js, rbboard.js) */
      if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();const back=['back','campaign','menu'].map(i=>keys.find(b=>b.dataset.id===i)).find(Boolean)||R.querySelector('.plate[data-id=cancel]');if(panelOpen()){const f=escBack;closePanel();if(f)f();}else if(back)back.click();else menu();return;}
      const n=/^Digit([1-9])$/.exec(e.code);if(n&&keys[+n[1]-1]&&!keys[+n[1]-1].disabled){e.preventDefault();e.stopImmediatePropagation();keys[+n[1]-1].click();return;}
      if(id==='preview'){const m={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyZ:'zoom'}[e.code];if(m){e.preventDefault();e.stopImmediatePropagation();act(m);}}};
    addEventListener('keydown',keyH,true);
    if(L.film&&!opt.nofilm&&!mine)startFilm(L.film,bp,PL);   /* under our own backdrop the game's film would not be seen */
    ROOM[rid]&&ROOM[rid].open&&ROOM[rid].open(opt);
    if(keys[0]&&!opt.nofocus)setTimeout(()=>{try{keys[0].focus({preventScroll:true});}catch(e){}},0);}
  function close(quiet){stopFilm();hush();closePanel();if(env.career&&env.career()&&env.career().mount){const C=env.career();C.mount(null);if(C.box)C.box.hidden=true;}   /* the career's screens are shown only in the campaign's room */if(PV)PV.stop();if(keyH)removeEventListener('keydown',keyH,true);keyH=null;if(R){R.remove();R=null;}const c=env.column(true);if(c)c.innerHTML='';const was=id;id=null;if(!quiet&&was)env.showMain();}
  function menu(){close();env.menu();}
  /* the room's film, round and round in its place, as the main room's (frames drawn whole over the picture) */
  async function startFilm([name,x,y],bp,PL){const room=R;const b=await env.read(name);if(!b||!R||R!==room)return;let f;try{f=root.RabFLI.open(b);}catch(e){return;}
    const tmp=el('canvas');tmp.width=f.w;tmp.height=f.h;const tg=tmp.getContext('2d'),im=tg.createImageData(f.w,f.h);film=f;filmOn=true;let t0=performance.now(),shown=-1;
    const tick=now=>{if(R!==room||!filmOn||film!==f)return;if(!S.hidden&&!env.playing()&&!panelOpen()){const want=Math.floor((now-t0)/(f.speed||70));if(want>shown){shown=want;f.next();for(let i=0;i<f.w*f.h;i++){const c=f.px[i]*3;im.data[i*4]=f.pal[c];im.data[i*4+1]=f.pal[c+1];im.data[i*4+2]=f.pal[c+2];im.data[i*4+3]=255;}tg.putImageData(im,0,0);g.drawImage(tmp,x,y);}}
      requestAnimationFrame(tick);};requestAnimationFrame(tick);
    filmRedraw=()=>{if(bp&&PL)env.draw(env.sc,bp,PL);};}
  let filmRedraw=null;function stopFilm(){filmOn=false;film=null;filmRedraw=null;}
  /* ---- panels: what a room shows over its picture ---- */
  let panels=[];
  const panelOpen=()=>panels.some(p=>!p.dataset.info);
  let escBack=null;function closePanel(){escBack=null;for(const p of panels)p.remove();panels=[];{const d=R&&R.querySelector('.sdesc');if(d)d.style.visibility='';}if(filmRedraw&&R)filmRedraw();}
  function panel(x,y,w,h,cls,bg){if(!R)return null;{const d=R.querySelector('.sdesc');if(d&&!/slist/.test(cls||''))d.style.visibility='hidden';}   /* the Selected Mission panel gives way to a brief or the builder */const p=el('div',null,{className:'rpanel '+(cls||'paper')});at(p,x,y,w,h);if(bg){p.classList.add('bg');p.style.backgroundImage='url('+bg+')';}R.append(p);panels.push(p);return p;}
  const add=(p,t,x,cls)=>{const e=el(t);if(x!=null)e.textContent=x;if(cls)e.className=cls;p.append(e);return e;};
  const table=(p,rows)=>{const t=el('table');for(const r of rows){const tr=el('tr');r.forEach((c,i)=>{const td=el('td');td.textContent=c==null?'':String(c);if(i&&typeof c==='number')td.className='n';tr.append(td);});t.append(tr);}p.append(t);return t;};
  const choice=(p,label,tip,list,get,set)=>{const r=el('div',null,{className:'row',title:tip});r.append(el('span',null,{textContent:label}));
    for(const [v,w,t] of list){const b=el('button',null,{className:'ch',textContent:w,title:t||tip,type:'button'});b.classList.toggle('on',get()===v);b.onclick=()=>{click();set(v);for(const x of r.querySelectorAll('button'))x.classList.remove('on');b.classList.add('on');};r.append(b);}p.append(r);return r;};
  const selectRow=(p,label,tip,opts,val,on)=>{const r=el('div',null,{className:'row',title:tip});r.append(el('span',null,{textContent:label}));const s=el('select',null,{title:tip});
    for(const [v,w] of opts){const o=el('option',null,{value:String(v),textContent:w});s.append(o);}s.value=String(val);if(!s.value&&opts.length)s.value=String(opts[0][0]);s.onchange=()=>on(s.value);r.append(s);p.append(r);return s;};
  const btn=(p,word,tip,f)=>{const b=el('button',null,{className:'rbtn',textContent:word,title:tip,type:'button'});b.onclick=()=>{click();f();};p.append(b);return b;};
  const names=()=>(env.rb()&&env.rb().names)||[];
  const pname=k=>names()[k]||('Plane '+k);
  const strings=n=>{const b=vol.get(n);try{return b?CP.strings(b):new Map();}catch(e){return new Map();}};
  const txt=n=>{const b=vol.get(n);return b?String.fromCharCode(...b).replace(/\r/g,'').trim():'';};
  const MAPNAMES=['The Marne','Flanders','Verdun','Alsace','The island'];

  /* ---------- the single mission ---------- */
  const keep=env.keep,J=(k,d)=>{try{const v=keep.get(k,null);return v?JSON.parse(v):d;}catch(e){return d;}},setJ=(k,v)=>keep.set(k,JSON.stringify(v));
  let SINGLES=null;
  async function gameSingles(){if(SINGLES)return SINGLES;SINGLES=[];for(const n of env.names().filter(n=>/\.DSC$/i.test(n))){const b=await env.read(n);const d=b&&singles(n.replace(/\.DSC$/i,''),b);if(d)SINGLES.push(d);}
    SINGLES.sort((a,b)=>a.file.localeCompare(b.file));return SINGLES;}
  const own=()=>J('single.own',[]);
  const hidden=()=>J('single.hidden',[]);   /* the game's missions deleted here: hidden from the list (the player's own files are never changed) */
  const gameSq=q=>!q?'':/^\d+( RNAS)?$/.test(q.name)?q.name+' Squadron':q.name;   /* (game) the list's way: "1 Squadron", "Jasta  2", "94th Aero" */
  const chosen=()=>J('single.chosen',null);
  const sideOf=k=>k<19?'german':'allied';
  const flyable=k=>{const r=env.rb();return r&&r.has&&r.has(k);};
  /* a game mission: its .DAT and .MIS read as the program reads them (rbsingle.js), for its brief; it is flown from them */
  async function fromGame(d){const SG=root.RabRBSingle;if(!SG)return {error:'The single missions\' reader is not on this page.'};const got={};
    for(const e of ['dat','mis','dsc']){got[e]=await env.read((d.file+'.'+e).toUpperCase());}const f=SG.read(got);if(f.problems.length)return {error:f.problems.join(' ')};
    const FT=SG.playerFlight(f.mis),w=await W(),sq=w&&w.sq.get(FT.squadron),day=CP.fromJulian(f.dat.day),b=sq&&K.baseOf(w,sq,day),plane=FT.planes[f.mis.player.position];
    if(!flyable(plane))return {error:'Your plane in this mission, '+pname(plane)+', is not one we can fly yet.'};
    const sqName=id=>{const q=w&&w.sq.get(id);return q?K.sqName(q):'Squadron '+id;},hh=ms=>{const m=Math.floor(ms/6e4);return String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
    const flights=f.mis.flights.map(g=>({n:g.count,plane:g.planes[0],squadron:sqName(g.squadron),side:sideOf(g.planes[0]),mine:g===FT,at:hh(g.start)}));
    return {file:d.file,listSq:sq?gameSq(sq):'',kind:KIND_OF(d.type),plane,map:f.dat.map,squadron:FT.squadron,name:d.name,text:d.text,type:d.type,squadronName:sq?K.sqName(sq):'',base:b?b.name:'',day,hour:hh(FT.start),seat:f.mis.player.position,flights,pilot:f.dat.pilot.name};}
  function briefOf(m){const types=strings('briefstr.dat'),out=[];if(!m)return ['No mission chosen.'];
    out.push(m.name||'Your mission');if(m.text)out.push(m.text);
    const k=KINDS.find(x=>x[0]===m.kind);const tw=m.type!=null&&types.get(300+m.type)?types.get(300+m.type):k?k[1]:m.kind;out.push(tw[0].toUpperCase()+tw.slice(1)+(m.type!=null&&k&&!m.file?' (flown as our '+k[1].toLowerCase()+')':''));
    if(m.file){/* the game's own mission, from its files */out.push('Your plane: '+pname(m.plane)+(m.seat?', number '+(m.seat+1)+' in the flight':', leading'));if(m.pilot&&m.pilot!=='John Doe')out.push('You fly as '+m.pilot);
      if(m.squadronName)out.push('Squadron: '+m.squadronName+(m.base?', '+m.base:''));out.push('Date: '+CP.dateText(m.day)+', '+m.hour);if(m.map!=null)out.push('Over: '+MAPNAMES[m.map]);
      for(const g of m.flights||[])if(!g.mine)out.push((g.side===sideOf(m.plane)?'With you: ':'Enemy: ')+g.n+' '+pname(g.plane)+', '+g.squadron+', from '+g.at);
      return out;}
    if(m.plane!=null)out.push('Your plane: '+pname(m.plane));if(m.foePlane!=null)out.push('The enemy: '+pname(m.foePlane));
    if(m.foes)out.push('Enemies: '+m.foes);if(m.wingmen!=null)out.push('Wingmen: '+m.wingmen);
    if(m.squadronName)out.push('Squadron: '+m.squadronName+(m.base?', '+m.base:''));if(m.day!=null)out.push('Date: '+CP.dateText(m.day));
    if(m.map!=null)out.push('Over: '+MAPNAMES[m.map]);out.push('Enemy pilots: '+(m.skill||'veteran'));return out;}
  const ROOM={};
  /* ---------- the game's books (rbbooks.js) ---------- */
  const BK=root.RabRBBooks?root.RabRBBooks.create({vol,sc:env.sc,click,W,pilot:()=>P(),career:()=>CUI(),pname,specs:k=>{const r=env.rb();return r&&r.specs?r.specs[k]:null;},
    mates:async()=>{const x=await mates();return x?x.aces:[];},
    done(kind,o={}){if(kind==='intel')open('intel',{from:'campaign'});else if(kind==='intel-squads')open('intelsquads',{from:'campaign'});else if(kind==='aces')menu();else if(kind==='dossier'){if(o.none)menu();else open('campaign',{view:false});}else if(kind==='squad')open('squadron',{from:'campaign'});else open('campaign',{view:false});}}):null;
  const BD=root.RabRBBoard?root.RabRBBoard.create({vol,sc:env.sc,click,read:env.read,rb:env.rb,W,pilot:()=>P(),pname,flyable,
    panelOf:k=>{const r=env.rb(),F=r&&r.files;if(!F||!root.RabRBPit||!F.has('cockpit.dat'))return '';try{const c=root.RabRBPit.cockpits(F.get('cockpit.dat')).get(k);return c?c.panel:'';}catch(e){return '';}},
    saveMission(m){const L=own().filter(x=>x.id!==m.id);L.unshift(m);setJ('single.own',L.slice(0,30));setJ('single.chosen',m);},
    done(kind,o={}){if(kind==='brief'){if(o.then==='next')open('nextmis',{from:'campaign'});else if(o.then==='fly'&&o.m)fly(o.m);else open('single');}
      else if(kind==='debrief'){const LG=root.RabRBBoard.LOG;if(LG.last)LG.last.shown=true;if(o.then==='campaign'||o.then==='nextmis')open('campaign',{view:'last'});else if(o.then==='single'||o.then==='brief'||o.then==='planner')open('single');else menu();}   /* a career's mission is flown from the Next Mission room: back to the campaign */
      else if(kind==='planner'){if(o.quick){open('single');builder(null);}else open('single');}}}):null;
  if(BD&&root.RabRBBoard.LOG){root.RabRBBoard.LOG.words=strings('debrfstr.dat');root.RabRBBoard.LOG.briefWords=strings('briefstr.dat');}
  let lastBoard=null;
  ROOM.brief={open(o){if(BD&&R)lastBoard=BD.brief(R,o.m||chosen(),o);}};
  ROOM.debrief={open(o){const LG=root.RabRBBoard&&root.RabRBBoard.LOG;if(BD&&R)lastBoard=BD.debrief(R,LG&&LG.last,o);}};
  ROOM.planner={open(o){if(BD&&R)lastBoard=BD.planner(R,Object.assign({quick:ours.on('rooms')},o));}};
  const nextOf=()=>{const C=CUI();return C&&C.pilot&&C.pilot.next?Object.assign({career:true},C.pilot.next):null;};
  ROOM.nextmis={act:{fly(){const C=CUI();if(!(C&&C.flyNext()))open('campaign',{view:false});},plan:()=>open('brief',{m:nextOf(),then:'next',page:'nav'}),rebrief:()=>open('brief',{m:nextOf(),then:'next'}),campaign:()=>open('campaign',{view:false})}};
  const bookRoom=(k,f)=>{ROOM[k]={open(o){if(BK&&R)lastBoard=BK[f](R,o||{});}};};
  bookRoom('acesbook','aces');bookRoom('dossier','dossier');bookRoom('statbook','stats');bookRoom('sqpilots','squadPilots');bookRoom('sqinfo','squadInfo');bookRoom('intelaces','intelAces');bookRoom('intelsquads','intelSquads');bookRoom('transfer','transfer');
  /* the Selected Mission panel (game: singdesc.bmp at 159, 330, always shown): the comments, then the file, the type and the squadron */
  function descPanel(m){if(!R)return;let d=R.querySelector('.sdesc');if(!d){const pic=vol.get('singdesc.bmp'),P=pal('rmmain.pal');d=el('div','position:absolute;z-index:1;background-size:100% 100%',{className:'sdesc'});d.dataset.id='selected';at(d,159,330,330,130);
      if(pic)d.style.backgroundImage='url('+url(root.RabRB.bitmap(pic),P)+')';d.append(el('div',null,{className:'scom'}),el('div',null,{className:'srow'}));R.append(d);}
    const types=strings('briefstr.dat');d.querySelector('.scom').textContent=m?(m.text||briefOf(m).slice(1).join('. ')):'';
    const r=d.querySelector('.srow');r.innerHTML='';if(m)for(const t of [m.file||m.name||'Mine',m.file?(types.get(300+m.type)||''):((KINDS.find(x=>x[0]===m.kind)||[0,''])[1]),m.file?(m.listSq||m.squadronName||''):'(yours)'])r.append(el('span',null,{textContent:t}));}
  ROOM.single={async open(){const c=chosen();const rid=R;if(c){descPanel(c);return;}descPanel(null);const L=await gameSingles(),a=L.find(d=>/^ace1$/i.test(d.file))||L[0];if(!a||R!==rid)return;const f=await fromGame(a);if(f&&!f.error&&R===rid&&!chosen()){setJ('single.chosen',f);descPanel(f);}},act:{
    fly(){const m=chosen();if(!m){select();return;}fly(m);},
    brief(){if(BD)open('brief',{m:chosen(),then:'single'});else showBrief(chosen());},select,new:()=>BD?open('planner'):builder(null),edit(){const m=chosen();builder(m&&m.own?m:null);}}};   /* (game) the briefing's chalk board and the mission builder; our builder edits a mission of ours */
  function showBrief(m,small){closePanel();const p=small?panel(352,372,284,104):panel(200,70,420,330);if(!p)return;if(!small)add(p,'h3','Briefing');
    const lines=briefOf(m);if(small){p.dataset.info='1';add(p,'div',lines[0]);add(p,'div',lines.slice(1).join('. ').slice(0,140),'dim');p.title=lines.join('\n');p.onclick=()=>showBrief(m);p.style.cursor='pointer';return;}
    for(const l of lines)add(p,'div',l);const r=add(p,'div',null,'row');btn(r,'Fly','Fly this mission',()=>{if(m)fly(m);});btn(r,'Close','Close the brief (Escape)',closePanel);}
  /* Select Mission (game: singlist.pba at 145, 60): the comments at the top, the missions in three columns, Filename, Type and
     Squadron, a dozen and more at a time with the arrows to page, the one picked bright; Select, Cancel and Delete where the
     game puts them. Delete takes away a mission made here, or hides one of the game's from the list */
  async function select(){closePanel();const L=await gameSingles(),mine=own(),gone=new Set(hidden()),sl=pba('singlist.pba'),PL=pal('rmmain.pal');const bg=sl[0]&&url(sl[0],PL);if(!R)return;
    const p=panel(145,60,350,360,'dark slist',bg);if(!p)return;p.style.overflow='hidden';p.style.zIndex='4';p.dataset.id='select-list';
    const com=el('div','position:absolute;left:7.4%;top:8.3%;width:85%;height:11%;overflow:hidden',{className:'scom'});
    const list=el('div','position:absolute;left:11.5%;top:35.6%;width:85%;height:54%;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain',{className:'slistrows'});p.append(com,list);
    const w=await W(),sqOf=d=>{const q=w&&w.sq.get(d.squadron);return q?gameSq(q):'';},types=strings('briefstr.dat');
    const all=[...mine.map(m=>Object.assign({own:true},m)),...L.filter(d=>!gone.has(d.file)).map(d=>({game:d,name:d.file,text:d.text,type:d.type}))];
    const c0=chosen();let pick=all.find(m=>c0&&(m.game?c0.file===m.game.file:c0.id&&c0.id===m.id))||all[0]||null,top=0;const ROWS=13;
    const say=()=>{com.textContent=pick?(pick.text||briefOf(pick).slice(1).join('. ')):'';};
    if(!all.length)add(list,'div','No missions: make one with New, or choose the game\'s Single folder with its files.','dim');
    const fill=()=>{if(!all.length)return;const st=list.scrollTop;list.innerHTML='';for(const m of all){const b=el('button',null,{className:'pick srow',type:'button'});
        for(const t of [m.game?m.game.file:(m.name||'Mine'),m.game?(types.get(300+m.game.type)||''):(KINDS.find(x=>x[0]===m.kind)||[0,''])[1],m.game?sqOf(m.game):'(yours)'])b.append(el('span',null,{textContent:t}));
        b.title=m.text||briefOf(m).join('. ');b.classList.toggle('on',m===pick);b.onclick=()=>{click();pick=m;fill();say();};b.ondblclick=()=>choose();list.append(b);}list.scrollTop=st;};
    fill();say();if(pick){const at0=all.indexOf(pick);if(at0>=ROWS)list.scrollTop=list.scrollHeight*at0/all.length;}   /* (ours) the rows also scroll by a swipe or the wheel */
    async function choose(){if(!pick)return;let m=pick;if(m.game){const f=await fromGame(m.game);if(!f||f.error){com.textContent=f?f.error:'This mission could not be read.';return;}m=f;}setJ('single.chosen',m);closePanel();descPanel(m);}
    const put=(e,x,y,ww,h)=>{e.style.position='absolute';e.style.zIndex='5';at(e,x,y,ww,h);R.append(e);panels.push(e);return e;};
    for(const [d,i,y,tip] of [[-1,1,177,'The page before'],[1,3,358,'The next page']]){const b=put(el('button',null,{className:'rbox',type:'button',title:tip}),153,y,20,20);b.dataset.id='list-'+(d<0?'up':'down');if(sl[i])b.append(el('img',null,{src:url(sl[i],PL),alt:''}));b.onclick=()=>{click();list.scrollTop+=d*list.clientHeight;};}
    for(const [w2,i,x,tip,f] of [['select',5,152,'Choose this mission',choose],['cancel',7,274,'Close the list (Escape)',()=>{closePanel();}],['delete',9,395,'Delete this mission: one you made goes; one of the game\'s is taken off this list',()=>{if(!pick)return;
        if(pick.own){setJ('single.own',own().filter(x=>x.id!==pick.id));if(chosen()&&chosen().id===pick.id)keep.set('single.chosen','');}else{setJ('single.hidden',[...gone,pick.game.file]);if(chosen()&&chosen().file===pick.game.file)keep.set('single.chosen','');}select();}]]){
      const u=sl[i];const b=el('button',null,{className:'plate free',title:tip,type:'button'});b.dataset.id='list-'+w2;if(u)b.append(el('img',null,{className:'up',src:url(u,PL),alt:w2}),el('img',null,{className:'down',src:url(sl[i+1]||u,PL),alt:''}));else b.textContent=w2;b.style.width=pct(90,640);b.style.height=pct(26,480);put(b,x,385);b.onclick=()=>{click();f();};}}
  function builder(m){closePanel();const r=env.rb(),ids=[];for(let k=0;k<43;k++)if(flyable(k))ids.push(k);if(!ids.length)return;
    const s=Object.assign({kind:'dog',plane:ids.includes(+keep.get('plane',''))?+keep.get('plane',''):ids[0],foePlane:null,foes:1,wingmen:0,skill:keep.get('foe','veteran'),map:0,target:3},m||{});
    const p=panel(176,56,452,404);if(!p)return;add(p,'h3',m?'Edit mission':'New mission');
    choice(p,'Mission','What to fly',KINDS.map(k=>[k[0],k[1],k[2]]),()=>s.kind,v=>{s.kind=v;tg.parentNode.hidden=v!=='ground';});
    selectRow(p,'Your plane','The plane you fly',ids.map(k=>[k,pname(k)]),s.plane,v=>{s.plane=+v;fillFoe();});
    const fs=selectRow(p,'Enemy','The plane the enemy flies: Any gives his squadrons\' own',[],'',v=>{s.foePlane=v===''?null:+v;});
    function fillFoe(){fs.innerHTML='';fs.append(el('option',null,{value:'',textContent:'Any'}));for(const k of ids)if(sideOf(k)!==sideOf(s.plane))fs.append(el('option',null,{value:String(k),textContent:pname(k)}));fs.value=s.foePlane!=null&&sideOf(s.foePlane)!==sideOf(s.plane)?String(s.foePlane):'';if(fs.value==='')s.foePlane=null;}fillFoe();
    choice(p,'Enemies','How many enemy fighters',[1,2,3,4].map(n=>[n,String(n)]),()=>s.foes,v=>{s.foes=v;});
    choice(p,'Wingmen','How many fly with you',[0,1,2,3].map(n=>[n,String(n)]),()=>s.wingmen,v=>{s.wingmen=v;});
    choice(p,'Enemy skill','How good their pilots are',[['novice','Novice'],['veteran','Veteran'],['ace','Ace']],()=>s.skill,v=>{s.skill=v;});
    const maps=MAPNAMES.map((n,i)=>[i,n]).filter(([i])=>env.has('BARON'+i+'.TED'));
    selectRow(p,'Over','Which front',maps,s.map,v=>{s.map=+v;});
    const tg=selectRow(p,'Target','What to attack',[[3,'Rail yard'],[4,'Bridge'],[5,'Factory'],[0,'Aerodrome'],[2,'Supply dump']],s.target,v=>{s.target=+v;});tg.parentNode.hidden=s.kind!=='ground';
    const nr=el('div',null,{className:'row'});nr.append(el('span',null,{textContent:'Name'}));const nm=el('input',null,{value:s.name||'',maxLength:20,placeholder:'My mission',title:'A name for the list'});nr.append(nm);p.append(nr);
    const bar=add(p,'div',null,'row');
    btn(bar,'Save','Keep this mission and choose it',()=>{s.name=nm.value.trim()||'My mission';s.own=true;s.id=s.id||('m'+Date.now().toString(36));s.squadron=null;s.day=null;const L=own().filter(x=>x.id!==s.id);L.unshift(s);setJ('single.own',L.slice(0,30));setJ('single.chosen',s);closePanel();descPanel(s);}).dataset.id='b-save';
    btn(bar,'Fly','Keep it and fly it now',()=>{bar.querySelector('[data-id=b-save]').click();fly(chosen());}).dataset.id='b-fly';
    btn(bar,'Game files','This mission in the game\'s own form, three files for its Single folder (fly it once first)',()=>{const g=s.id&&J('single.files.'+s.id,null);
      if(!g){nm.title='Fly this mission once, then its game files can be saved';nm.focus();return;}const base=(s.name||'MISSION').replace(/[^A-Za-z0-9]/g,'').slice(0,8).toUpperCase()||'MISSION';
      for(const e of ['dsc','mis','dat']){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(g[e])],{type:'application/octet-stream'}));a.download=base+'.'+e.toUpperCase();document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},2000);}}).dataset.id='b-files';
    btn(bar,'Cancel','Leave it (Escape)',closePanel);}
  function fly(m){close(true);env.fly(Object.assign({},m),'single');}

  /* ---------- the campaign ---------- */
  const CUI=()=>env.career&&env.career();
  async function careerPanel(view){closePanel();const C=CUI();if(!C)return;const p=panel(170,46,466,430,'');if(!p)return;p.style.overflow='visible';C.mount(p);if(view==='last'){if(C.box)C.box.hidden=false;return;}await (view?C[view]():C.pilot?C.squadron():C.open());}
  /* (game) with no pilot chosen, the campaign opens the pilots' dossiers (the New Pilot Dossier when there are none);
     Classic shows the room's plates and the date (rmcampdate.bmp) as the game does; the Rabblings side keeps our
     career's screens in the room */
  const hasPilot=()=>{const C=CUI();return !!(C&&C.pilot);};
  ROOM.campaign={async open(o){const rid=R;if(!hasPilot()&&BK&&o.view!=='open'){const C=CUI();if(C&&C.world)await C.world();if(R!==rid)return;
      if(C&&C.pilots&&C.pilots().length&&!C.pilot){const L=C.pilots(),act=L.filter(r=>r.pilot.status==='active');if(act.length===1){C.choose(act[0].slot);}}
      if(!hasPilot()&&!ours.on('rooms')){open('dossier',{from:'campaign'});return;}}   /* (game) Classic: the dossiers' book; the Rabblings side keeps our career's screens in the room (New Pilot opens the book) */
    campDate();
    /* (game) back from a mission: the newspapers first (rbnews.js): the squadron's aces lost, then the war's news by date */
    {const C=CUI(),pl=C&&C.pilot,N=root.RabRBNews;if(pl&&N&&(o.view==='last'||pl.paperDay==null)){const w=pl.news&&pl.news.some(x=>x.ace&&!x.printed)?await W():null;if(R!==rid)return;
      const text=n=>{const b=vol.get(n);return b?new TextDecoder('latin1').decode(b):null;},sq=w&&w.sq.get(pl.squadron);
      const L=N.collect(pl,{events:N.events(vol.get('camphist.dat'),CP.day),text,dateOf:CP.dateOf,squadron:sq?K.sqName(sq).replace(/^No\. /,''):''});if(C.save)C.save();
      if(L.length){newspapers(pl,L,0);return;}}}
    /* (game) back from a mission: a notice that there is news of the squadron in the Squadron Ops room (rmcampgn.dat 100), View or Done */
    {const C=CUI(),pl=C&&C.pilot;if(pl&&pl.unread&&pl.unread.squadron&&o.view==='last'){const w=strings('rmcampgn.dat'),q=panel(392,330,236,92,'paper notice');if(q){add(q,'p',w.get(100)||'There is news of your squadron in the Squadron Ops room.');const bar=add(q,'div',null,'bar');
        const b1=el('button');b1.textContent='View';b1.onclick=()=>open('squadron',{from:'campaign'});const b2=el('button');b2.textContent='Done';b2.onclick=()=>{pl.unread.squadron=false;closePanel();};bar.append(b1,b2);if(!ours.on('rooms'))return;}}}
    /* (game) and of new intelligence in the Intel room (ours: when a report's day has come since he last looked in) */
    {const C=CUI(),pl=C&&C.pilot;if(pl&&o.view==='last'&&!(pl.unread&&pl.unread.squadron)&&pl.reportsSeen!=null&&newReports(pl)>0){const q=panel(392,330,236,92,'paper notice');if(q){add(q,'p','There is important intelligence in the Intel room.');const bar=add(q,'div',null,'bar');
        const b1=el('button');b1.textContent='View';b1.onclick=()=>open('intel',{from:'campaign'});const b2=el('button');b2.textContent='Done';b2.onclick=()=>closePanel();bar.append(b1,b2);if(!ours.on('rooms'))return;}}}
    if(o.view!==false&&(ours.on('rooms')||o.view==='last'))careerPanel(o.view);},act:{
    next(){const C=CUI();if(!(C&&C.pilot&&C.pilot.status==='active'&&C.pilot.next)){open('dossier',{from:'campaign'});return;}if(BD)open('brief',{m:nextOf(),then:'next'});else if(!C.flyNext())open('dossier',{from:'campaign'});},   /* (game) the briefing's board, then the Next Mission room */   /* the page leaves the menus for the flight, and comes back to this room after it (rbmain.js) */
    squad:()=>open('squadron',{from:'campaign'}),stats:()=>open(BK?'statbook':'person',{from:'campaign'}),log:()=>open(BK?'dossier':'campaign',{from:'campaign',view:'record'}),
    medals:()=>medalsRoom('campaign'),newpilot:()=>BK?open('dossier',{from:'campaign',fresh:true}):careerPanel('newPilot'),intel:()=>open('intel',{from:'campaign'})}};
  /* (game) one newspaper at a time over the campaign room, Done to the next; after the last, the room and its notices */
  function newspapers(pl,list,i){closePanel();const x=list[i],p=panel(0,0,640,480,'news');if(!p)return;p.style.cssText+=';padding:0;border:0;background:none;box-shadow:none;overflow:hidden;z-index:60';
    if(x.kind&&x.kind!==2){/* (game) the other kinds of dated page: a page of history, a typed report, a message on the tape, a report on a card */
      for(const e of R.querySelectorAll('.campdate'))e.style.visibility='hidden';p.dataset.kind=x.kind;   /* the room shows round the torn film */
      const S=root.RabRBNews.show(x,{read:env.read,fli:root.RabFLI,bitmap:pic,add:(tag,css)=>{const e=el(tag,css);p.append(e);return e;}});
      const next=()=>{S.stop();if(i+1<list.length)newspapers(pl,list,i+1);else{closePanel();open('campaign',{view:'last'});}};escBack=next;
      const b=el('button','position:absolute;left:'+260/6.4+'%;top:'+443/4.8+'%;width:'+119/6.4+'%;height:'+34/4.8+'%;z-index:9',{type:'button',textContent:'Done',className:'news-done'});b.onclick=()=>{click();next();};p.append(b);
      {const f=(pba('book.pba')||[])[6];if(f){b.textContent='';b.title='Done';b.setAttribute('aria-label','Done');b.style.cssText+=';border:0;padding:0;background:url('+url(f,pal('blotter.pal'))+') 0 0/100% 100%';}}
      p.onclick=e=>{if(e.target!==b)S.finish();};   /* a click or a tap: straight to its end */
      S.done.then(ok=>{if(p.isConnected)p.dataset.drawn=ok?'1':'0';});return;}
    for(const e of R.querySelectorAll('.campdate'))e.style.visibility='hidden';   /* (game) no date over the paper */
    const cv=el('canvas','position:absolute;left:0;top:0;width:100%;height:100%');cv.width=640;cv.height=480;p.append(cv);
    const put=(e,l,t,w,h)=>{e.style.cssText+=';position:absolute;margin:0;left:'+l/6.4+'%;top:'+t/4.8+'%;width:'+w/6.4+'%'+(h?';height:'+h/4.8+'%':'');p.append(e);return e;};
    const serif=';font-family:Times New Roman,Tinos,serif;color:#111;line-height:1.15';
    const head=el('div','text-align:center;font-weight:bold;font-size:15px'+serif,{textContent:x.head});put(head,62,162,271);
    const col=el('div','font-size:12px;font-weight:normal;white-space:pre-wrap'+serif);col.dataset.id='column';col.append(el('div','font-weight:bold;font-size:15px;margin-bottom:6px',{textContent:x.title}),el('div',null,{textContent:x.body}));put(col,299,88,164);col.style.cssText+=';max-height:'+322/4.8+'%;overflow:auto';
    const done=()=>{if(i+1<list.length)newspapers(pl,list,i+1);else{closePanel();open('campaign',{view:'last'});}};escBack=done;
    const b=el('button',null,{type:'button',textContent:'Done',className:'news-done'});b.onclick=()=>{click();done();};put(b,260,443,119,34);
    {const f=(pba('book.pba')||[])[6];if(f){b.textContent='';b.title='Done';b.setAttribute('aria-label','Done');b.style.cssText+=';border:0;padding:0;background:url('+url(f,pal('blotter.pal'))+') 0 0/100% 100%';}}
    const N=root.RabRBNews;N.page(cv,pl.nation,{read:env.read,fli:root.RabFLI,bitmap:pic}).then(d=>{if(d&&d.drawn){p.dataset.drawn='1';d.card(Math.min(340,Math.max(212,col.offsetHeight*(640/(p.offsetWidth||640))+26)));}else{p.style.background='#d8cfc0';}});}
  /* (game) the campaign's date in its box at the top right (rmcampdate.bmp; the place and the words ours to the dot) */
  function campDate(){const pl=P();if(!R||!pl)return;const b=vol.get('rmcampdate.bmp'),PL=pal('rmmain.pal');if(!b||!PL)return;const pc=root.RabRB.bitmap(b);const t=CP.dateOf(pl.day);
    const d=el('div','position:absolute;pointer-events:none;background-size:100% 100%;z-index:1;display:flex;align-items:flex-start;justify-content:center;color:#d9ab6f;font:bold calc(11px*var(--k,1) + 2px) "Arial Narrow",Arial,Helvetica,sans-serif;padding-top:calc(16px*var(--k,1));box-sizing:border-box',{className:'campdate'});
    d.style.backgroundImage='url('+url(pc,PL)+')';at(d,493,3,pc.w,pc.h);d.textContent=String(t.m).padStart(2,'0')+'/'+String(t.d).padStart(2,'0')+'/'+t.y;d.dataset.id='campdate';R.append(d);}
  /* ---------- the Intelligence room ---------- */
  /* report.dat: a dated table of 16-byte records: u32 the report's number (1 to 16), u32 the day, u32 the year, u32 the
     month it comes in. The film, words and sounds of report n are the nth of REPORTS (the program's own list). Which one a
     visit shows is ours: the oldest not yet seen, else the newest (a pilot of April 1917 is shown the guns of 1915, as the
     original's was) */
  const REPORTS=['allytank:alltnk','artilary:artil1','artilry2:artil2','balloon:bloon','bomber1:bomb1','bomber2:bomb2','engtank:engtnk','frchtank:frntnk','gersuply:gersup','gunner:gunner','hardlabr:hrdlbr','recon3:recon3','recon4:recon4','recon5:recon5','recon6:recon6','tankbatl:tnkbtl'].map(x=>x.split(':'));
  function reports(){const b=vol.get('report.dat');if(!b||b.length<100)return [];const v=new DataView(b.buffer,b.byteOffset,b.length),n=v.getUint16(20,true),z=v.getUint16(22,true),out=[];
    for(let r=0;r<n&&100+(r+1)*z<=b.length;r++){const o=100+r*z,no=v.getUint32(o,true);if(REPORTS[no-1])out.push({no,day:CP.day(v.getUint32(o+8,true),v.getUint32(o+12,true),v.getUint32(o+4,true))});}
    return out.sort((a,b)=>a.day-b.day||a.no-b.no);}
  const newReports=pl=>reports().filter(r=>r.day<=pl.day).length-(pl.reportsSeen||0);
  ROOM.intel={async open(){const pl=P();if(pl&&pl.unread&&pl.unread.intel)pl.unread.intel=false;},act:{
    topaces:()=>open('topaces',{from:'campaign'}),dossiers:()=>{if(BK)open('intelaces',{from:'campaign'});},squads:()=>{if(BK)open('intelsquads',{from:'campaign'});},reports:()=>open('report',{from:'campaign'}),campaign:()=>open('campaign',{view:false})}};
  /* (game) Top Aces: the ten with the most victories to the day, on a pale sheet: rank, name, victories */
  ROOM.topaces={async open(){const x=await needPilot();if(!x||!R)return;const {w,pl}=x;const p=panel(29,59,310,348,'');if(!p)return;p.dataset.info='1';
      p.style.cssText+=';background:#fffc;color:#111;font:bold calc(13px*var(--k,1) + 2px)/1.5 "Courier New",Courier,monospace;white-space:nowrap;padding:8px 6px';
      const rows=(w.pilots||[]).map(a=>{const rk=a.ranks.filter(r=>r.day<=pl.day).sort((x,y)=>x.day-y.day).pop();return rk&&{n:a.kills.filter(k=>k.day<=pl.day).length,name:K.abbr(w,a.nation,rk.rank)+' '+a.first+' '+a.surname};}).filter(r=>r&&r.n>0).sort((a,b)=>b.n-a.n).slice(0,10);
      const t=table(p,rows.map(r=>[r.name,r.n]));t.dataset.id='topaces';if(!rows.length)add(p,'div','No victories yet.');}};
  ROOM.topaces.act={back(){open('intel',{from:'campaign'});}};
  /* (game) Intel Reports: the film on the briefing room's screen, round and round, the officer's words under it and his voice
     (a: British and American, f: French, g: German), with the film's own noise (b) */
  let voices=[],reportNo=0;const hush=()=>{for(const v of voices)try{v&&v.stop();}catch(e){}voices=[];};
  async function sayReport(no,nation){hush();if(!env.voice)return;const room=R;for(const l of [nation==='german'?'G':nation==='french'?'F':'A','B']){const v=await env.voice(l+no+'.WAV',l==='B'?.35:1);if(R!==room){try{v&&v.stop();}catch(e){}return;}if(v)voices.push(v);}}
  ROOM.report={async open(){const x=await needPilot();if(!x||!R)return;const {pl}=x,L=reports().filter(r=>r.day<=pl.day);const d=el('div','position:absolute;pointer-events:none;color:#fff;font:bold calc(11px*var(--k,1) + 1px)/1.3 Arial,Helvetica,sans-serif;overflow:auto',{className:'reporttext'});at(d,40,362,570,72);R.append(d);
      if(!L.length){d.textContent='No reports yet.';return;}const seen=pl.reportsSeen||0,r=seen<L.length?L[seen]:L[L.length-1];if(seen<L.length){pl.reportsSeen=seen+1;const C=CUI();if(C&&C.save)C.save();}
      reportNo=r.no;const [film_,words]=REPORTS[r.no-1];d.textContent=txt((pl.nation==='german'?'g_':'a_')+words+'.txt').replace(/\s+/g,' ');R.dataset.report=String(r.no);
      const bp=pic('rmreport.bmp'),PL=pal('rmreport.pal');startFilm([film_.toUpperCase()+'.FLC',153,90],bp,PL);sayReport(r.no,pl.nation);}};
  ROOM.report.act={back(){open('intel',{from:'campaign'});},replay(){const pl=P();if(!reportNo||!pl)return;const [film_]=REPORTS[reportNo-1];stopFilm();startFilm([film_.toUpperCase()+'.FLC',153,90],pic('rmreport.bmp'),pal('rmreport.pal'));sayReport(reportNo,pl.nation);}};

  /* ---------- the squadron ---------- */
  const postedOn=(a,d)=>{let q=null;for(const s of a.postings)if(s.day<=d&&(!q||s.day>=q.day))q=s;return q&&q.squadron;};
  const rankAt=(w,a,d)=>{let r=null;for(const x of a.ranks)if(x.day<=d&&(!r||x.day>=r.day))r=x;return r?K.ranks(w,a.nation)[r.rank]:'';};
  const portrait=a=>{const n='ace'+String(a.no-1).padStart(2,'0')+'.bmp';   /* (game) the files run from 00 for the first ace of Pilots.dat, whose own number is 1 */return url(pic(n)||pic('ace.bmp'),pal('rmperson.pal'));};
  async function needPilot(){const w=await W(),pl=P();if(w&&pl)return {w,pl};closePanel();const p=panel(170,120,440,120);if(p){add(p,'h3','No pilot');add(p,'div','Choose or enlist a pilot in the campaign first.','dim');const r=add(p,'div',null,'row');btn(r,'Campaign','The campaign\'s pilots',()=>open('campaign',{view:'open'}));}return null;}
  ROOM.squadron={async open(){const C=CUI(),pl=C&&C.pilot,w=pl&&pl.unread&&pl.unread.squadron?await W():null;
      /* (game) the squadron's news: its pilots lost (sqdisp.dat 110, Pilot deaths:) and those new to it */
      if(pl&&pl.unread&&pl.unread.squadron){pl.unread.squadron=false;const nw=(pl.news||[]).filter(x=>x.day>=(pl.newsSeen==null?-1e9:pl.newsSeen));pl.newsSeen=pl.day+1;if(C.save)C.save();
        const d=strings('sqdisp.dat'),q=panel(172,60,300,150,'paper notice');if(q){const dead=nw.filter(x=>x.kind==='death'||x.kind==='missing').map(x=>(w?K.abbr(w,pl.nation,x.rank)+'.':'')+' '+x.name),nu=nw.filter(x=>x.kind==='new').map(x=>x.name);
          if(dead.length)add(q,'p',(d.get(110)||'Pilot deaths:')+' '+dead.join(', ')+'.');if(nu.length)add(q,'p','New pilots: '+nu.join(', ')+'.');if(!dead.length&&!nu.length)add(q,'p','No news of the squadron.');
          const b=el('button');b.textContent='Done';b.onclick=()=>closePanel();add(q,'div',null,'bar').append(b);return;}}
      if(ours.on('rooms'))kills();},act:{kills,dossiers:()=>BK?open('sqpilots',{from:'campaign'}):dossiers(),info:()=>BK?open('sqinfo',{from:'campaign'}):info(),transfer(){if(BK&&P()&&P().status==='active')open('transfer',{from:'squadron'});else open('campaign',{view:'transfer'});},paint,campaign:()=>open('campaign',{view:false})}};
  /* ---------- the paint shop (rbpaint.js) ---------- */
  const PT=root.RabRBPaint?root.RabRBPaint.create({vol,sc:env.sc,click,rb:env.rb,W,pilot:()=>P(),pname,save(){const C=CUI();if(C&&C.save)C.save();},viewer(){if(!PV)PV=viewer();return PV;},done(kind){open(kind,{from:'campaign'});}}):null;
  ROOM.paintshop={open(){if(PT&&R)PT.shop(R);}};ROOM.paintplane={open(){if(PT&&R)PT.plane(R);}};
  /* (game) only an ace, or the squadron's senior pilot, may have a plane painted (0x432f90); the words are rmsquad.dat's */
  async function paint(){const x=await needPilot();if(!x||!PT)return;if(root.RabRBPaint.rights(x.w,x.pl)){open('paintshop',{from:'campaign'});return;}
    const d=[...strings('rmsquad.dat').values()];message(d.find(t=>/rank/.test(t))||'Only an ace, or the senior pilot of the squadron, may have a plane painted.',[[d.find(t=>/^Cont/.test(t))||'Continue']]);}
  /* (game) a message in the campaign's own box (mssgcp.pba at 168, 174), its words in rmmain.pft, with one or two answers: [[word, what it does]] */
  function message(text,answers,palName='rmmain.pal'){closePanel();const S=pba('mssgcp.pba'),PL=pal(palName),PG=root.RabRBPage;if(!R)return;const p=panel(168,174,305,132,'note msgbox',S[0]&&url(S[0],PL));if(!p)return;p.dataset.id='message';p.setAttribute('role','alertdialog');p.setAttribute('aria-label',text);
    let F=null;try{F=PG.font(vol.get('rmmain.pft'));}catch(e){F=null;}const ink=PG.near(PL,20,14,8),words=(w,h,f)=>{const g=PG.page(w,h),c=el('canvas',null,{width:w,height:h});f(g);g.paint(c,PL);const x=c.getContext('2d'),im=x.getImageData(0,0,w,h);for(let k=0;k<w*h;k++)im.data[k*4+3]=g.px[k]?255:0;x.putImageData(im,0,0);return c;};
    const put=(e,x,y,w,h)=>{e.style.position='absolute';e.style.left=x/305*100+'%';e.style.top=y/132*100+'%';e.style.width=w/305*100+'%';e.style.height=h/132*100+'%';p.append(e);return e;};
    if(F){const L=PG.page(1,1).wrap(F,text,266);put(words(305,90,g=>L.slice(0,3).forEach((l,i)=>g.text(F,l,Math.round((305-F.width(l))/2),26+i*21-(L.length>2?8:0),ink))),0,0,305,90);}else add(p,'p',text);
    const at2=answers.length>1?[31,183]:[107],B=answers.map(([w,fn],i)=>{const b=el('button',null,{className:'plate',type:'button',title:w});b.setAttribute('aria-label',w);b.dataset.id='answer-'+i;if(S[1])b.append(el('img',null,{className:'up',src:url(S[1],PL),alt:''}),el('img',null,{className:'down',src:url(S[2],PL),alt:''}));else b.textContent=w;
      if(F){const c=words(91,27,g=>g.text(F,w,Math.round(45-F.width(w)/2),4,ink));c.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';b.append(c);}put(b,at2[i],90,91,27);b.onclick=()=>{click();closePanel();if(fn)fn();};return b;});
    setTimeout(()=>{try{B[0].focus({preventScroll:true});}catch(e){}},0);return p;}
  async function mates(){const x=await needPilot();if(!x)return null;const {w,pl}=x;const sq=w.sq.get(pl.squadron);
    const aces=w.pilots.filter(a=>postedOn(a,pl.day)===pl.squadron);return {w,pl,sq,aces};}
  async function kills(){const x=await mates();if(!x)return;closePanel();const {w,pl,sq,aces}=x;const p=panel(170,46,466,420);if(!p)return;add(p,'h3','Kill board: '+(sq?K.sqName(sq):''));
    /* (game) the squadron's own twelve: he and the pilots who fly with him (rbcareer.js roster), the most victories first */
    const R=K.roster?K.roster(w,pl):[],live=R.filter(x=>x.status==='active'),rows=[[K.abbr(w,pl.nation,pl.rank)+'. '+pl.name+' (you)',pl.victories.length]].concat(live.map(x=>[K.abbr(w,pl.nation,x.rank)+'. '+x.name,x.kills]));
    if(!R.length)rows.push(...aces.map(a=>[rankAt(w,a,pl.day)+' '+a.name,a.kills.filter(k=>k.day<=pl.day).length]));
    rows.sort((a,b)=>b[1]-a[1]);table(p,[['Pilot','Victories'],...rows.slice(0,12)]);}
  async function dossiers(){const x=await mates();if(!x)return;closePanel();const {w,pl,aces}=x;const p=panel(170,46,466,420);if(!p)return;add(p,'h3','Pilot dossiers');
    const list=[{you:true,name:pl.name}].concat(aces);
    for(const a of list){const b=el('button',null,{className:'pick',type:'button',textContent:a.you?K.abbr(w,pl.nation,pl.rank)+'. '+pl.name+' (you)':rankAt(w,a,pl.day)+' '+a.name});b.onclick=()=>{click();if(a.you)open('person',{from:'squadron'});else dossier(w,a,pl.day,()=>dossiers());};p.append(b);}}
  function dossier(w,a,day,back){closePanel();const p=id==='aces'?panel(196,56,436,374):panel(170,46,466,420);if(!p)return;escBack=back;const im=portrait(a);if(im)p.append(el('img',null,{className:'pt',src:im,alt:a.name}));
    add(p,'h3',a.name);const ks=day==null?a.kills:a.kills.filter(k=>k.day<=day),md=day==null?a.medals:a.medals.filter(m=>m.day<=day);
    const posts=day==null?a.postings:a.postings.filter(s=>s.day<=day);const sqs=[...new Set(posts.map(s=>s.squadron).filter(s=>s!=null))].map(s=>w.sq.get(s)).filter(Boolean).map(K.sqName);
    table(p,[['Service',a.nation[0].toUpperCase()+a.nation.slice(1)],['Rank',rankAt(w,a,day==null?99999:day)],['Victories',ks.length],['Squadrons',sqs.join(', ')||'none'],['Medals',md.map(m=>K.medalName(w,m.medal)).join(', ')||'none']]);
    const by=new Map();for(const k of ks)by.set(k.plane,(by.get(k.plane)||0)+1);if(by.size){add(p,'div','Shot down','dim');table(p,[...by].sort((a,b)=>b[1]-a[1]).map(([k,n])=>[pname(k),n]));}
    const last=a.postings[a.postings.length-1];if(last&&last.squadron==null&&(day==null||last.day<=day))add(p,'div','Left the front on '+CP.dateText(last.day)+'.','dim');
    const r=add(p,'div',null,'row');btn(r,'Back','Back to the list (Escape)',back);}
  async function info(){const x=await mates();if(!x)return;closePanel();const {w,pl,sq,aces}=x;const p=panel(170,46,466,420);if(!p)return;const bk=strings('bookstr.dat');
    add(p,'h3',sq?K.sqName(sq):'Squadron');const b=sq&&K.baseOf(w,sq,pl.day);
    table(p,[['Aerodrome',b?b.name:'none'],['Region',b?MAPNAMES[b.map]:'none'],['Quality',sq?(bk.get(2000+sq.qualityNo)||sq.quality):''],['Role',sq?sq.role:''],['Planes',sq?CP.planesOn(sq,pl.day).map(pname).join(', '):''],[bk.get(1004)||'Aces:',aces.map(a=>a.name).join(', ')||'none']]);}

  /* ---------- the personal record ---------- */
  ROOM.person={open(){stats();},act:{log:()=>open('campaign',{view:'record'}),stats,medals:()=>medalsRoom('person'),campaign:()=>open('campaign',{view:false})}};
  async function stats(){const x=await needPilot();if(!x)return;closePanel();const {w,pl}=x;const p=panel(300,90,330,370);if(!p)return;const sq=w.sq.get(pl.squadron),rk=K.ranks(w,pl.nation);
    add(p,'h3',K.abbr(w,pl.nation,pl.rank)+'. '+pl.name);
    const ST={active:'On active service',killed:'Killed in action',maimed:'Disabled, sent home',pow:'Prisoner of war',prison:'Imprisoned',executed:'Executed',retired:'Home after the Armistice'};
    table(p,[['Status',ST[pl.status]||pl.status],['Service',pl.nation[0].toUpperCase()+pl.nation.slice(1)],['Rank',rk[pl.rank]],['Squadron',sq?K.sqName(sq):'none'],['Enlisted',CP.dateText(pl.enlisted!=null?pl.enlisted:pl.day)],['Today',CP.dateText(pl.day)],
      ['Missions',pl.missions||0],['Hours',Math.round((pl.hours||0)*10)/10],['Victories',pl.victories.length],['Points',Math.round(pl.points||0)],['Conduct',Math.round(pl.conduct||0)],['Medals',pl.medals.length]]);}

  /* ---------- the medals case ---------- */
  async function medalsRoom(from){const pl=P();open('medals',{from,side:pl&&pl.nation==='german'?'german':'allied'});}
  /* (game) three cases, by how many different medals he has: the game's pictures and palettes (where one gives way to the
     next is ours: up to two, up to five, more); the felt of each, measured on its picture */
  const CASES={german:[['smalgerm.bmp','medalgrm.pal',[188,222,140,160]],['medgerm.bmp','medalgrm.pal',[150,172,346,208]],['biggerm.bmp','biggerm.pal',[100,150,420,200]]],
    allied:[['smalally.bmp','medally.pal',[196,222,150,155]],['medally.bmp','medally.pal',[150,172,344,208]],['bigally.bmp','bigally.pal',[100,150,420,200]]]};
  const BOX_OURS=[172,78,272,132];   /* the felt of our case's lid (art/medal-case.jpg), measured on it */
  ROOM.medals={async open(o){const x=await needPilot();if(!x||!R)return;const {w,pl}=x;const side=o.side||'allied';
    const got=new Map();for(const m of pl.medals)got.set(m.medal,(got.get(m.medal)||0)+1);
    const [cpic,cpal,cbox]=CASES[side][got.size<=2?0:got.size<=5?1:2];const [bx,by,bw,bh]=art('backdrop.medals.'+side)?BOX_OURS:cbox;R.dataset.case=cpic;
    if(!art('backdrop.medals.'+side)){const bp=pic(cpic),CL=pal(cpal);if(bp&&CL)env.draw(env.sc,bp,CL);}
    const PL=pal(ROOMS.medals.pal[side]);const list=[...got.keys()].sort((a,b)=>a-b);
    if(!list.length){if(!art('backdrop.medals.'+side))return;const p=panel(bx+bw/2-120,by+bh/2-30,240,60);if(p){add(p,'div','No medals yet.');add(p,'div','They are kept here as they are won.','dim');}return;}
    const n=list.length,cw=bw/Math.min(n,6),ch=n>6?bh/2:bh;
    list.forEach((m,i)=>{const set=pba('medal'+String(m).padStart(2,'0')+'.pba'),small=set[1],src=art('medal.'+m)||url(small,PL,true);
      const b=el('button',null,{className:'rmedal',title:K.medalName(w,m)+(got.get(m)>1?' ('+got.get(m)+' times)':'')+': look closer',type:'button'});b.dataset.id='medal-'+m;
      const k=small?Math.min(1,cw*.9/small.w,ch*.92/small.h):1,sw=small?small.w*k:cw*.6,sh=small?small.h*k:ch*.7;at(b,bx+(i%6)*cw+(cw-sw)/2,by+Math.floor(i/6)*ch+(ch-sh)/2,sw,sh);
      if(src)b.append(el('img',null,{src,alt:K.medalName(w,m)}));else b.textContent=K.medalName(w,m);b.onclick=()=>{click();closer(w,m,PL);};R.append(b);});}};
  function closer(w,m,PL){closePanel();const set=pba('medal'+String(m).padStart(2,'0')+'.pba'),big=set[3]||set[1],src=art('medalBig.'+m)||url(big,PL,true);
    const p=panel(60,30,520,410,'');if(!p)return;p.style.background='#000c';p.style.color='#f3e2b8';p.style.border='2px solid #b98b4e';
    if(src)p.append(el('img','float:left;height:92%;max-width:40%;object-fit:contain;margin-right:12px',{src,alt:''}));add(p,'h3',K.medalName(w,m));
    const pl=P(),won=pl&&pl.medals.find(x=>x.medal===m),fill=[pl?K.ranks(w,pl.nation)[pl.rank]:'',pl?pl.name:'',won?CP.dateText(won.day):''];let i=0;const t=txt('medal'+String(m).padStart(2,'0')+'.txt').replace(/%s/g,()=>fill[i++]||'');   /* the letter's blanks: his rank, his name, the day (our reading of their order) */
    if(t)add(p,'div',t,'dim').style.whiteSpace='pre-wrap';const r=add(p,'div',null,'row');btn(r,'Back','Back to the case (Escape)',closePanel);}
  ROOM.medals.act={back(){open(came==='person'?'person':'campaign',{from:'campaign',view:false});}};

  /* ---------- the ace preview ---------- */
  let acePage=0;
  ROOM.aces={open(o){if(BK&&!o.list&&!ours.on('rooms')){open('acesbook');return;}acePage=0;aceList();},   /* (game) Classic: the Historical Aces book; the Rabblings side keeps our mess room and its list, the book a button away */act:{prev(){if(acePage>0){acePage--;aceList();}},nextp(){acePage++;aceList();}}};
  async function aceList(){const w=await W();closePanel();const p=panel(14,60,380,368);if(!p)return;if(!w||!w.pilots||!w.pilots.length){add(p,'div','The aces are read from Pilots.dat, in the game\'s Data folder.','dim');return;}
    const L=w.pilots.slice().sort((a,b)=>b.kills.length-a.kills.length),per=12,pages=Math.ceil(L.length/per);acePage=Math.max(0,Math.min(acePage,pages-1));
    add(p,'h3','The aces ('+(acePage+1)+' of '+pages+')');if(BK){const r=add(p,'div',null,'row');btn(r,'Book','The Historical Aces: the game\'s own book',()=>open('acesbook')).dataset.id='b-acesbook';}
    L.slice(acePage*per,acePage*per+per).forEach((a,i)=>{const b=el('button',null,{className:'pick',type:'button',textContent:(acePage*per+i+1)+'. '+a.name+'  '+a.kills.length,title:a.nation[0].toUpperCase()+a.nation.slice(1)+', '+a.kills.length+' victories: his dossier'});b.dataset.id='ace-'+a.no;b.onclick=()=>{click();dossier(w,a,null,aceList);};p.append(b);});}

  /* ---------- the object preview: the game's own shapes, turned in the frame ---------- */
  let PV=null,items=null,pvAt=0,pvPage=0;
  ROOM.preview={open(){const b=vol.get('previtem.dat');items=b?previewItems(b):[];const r=env.rb();if(!PV)PV=viewer();PV.start();
    if(!items.length){const ids=[];for(let k=0;k<43;k++)if(flyable(k))ids.push({page:sideOf(k)==='german'?0:1,kind:1,cls:3,no:k});items=ids;}
    {const K=t=>String(itemName(t)).replace(/[^a-z0-9]/gi,'').toLowerCase();items=items.map((t,i)=>[t,i]).sort((a,b)=>a[0].page-b[0].page||(K(a[0])<K(b[0])?-1:K(a[0])>K(b[0])?1:a[1]-b[1])).map(x=>x[0]);}   /* (game) each page by name: the Albatros C.III first */
    pvAt=Math.max(0,items.findIndex(x=>x.cls===3&&x.no===+keep.get('plane','-1')));show();},act:{
    up:()=>PV&&PV.turn(0,.35),down:()=>PV&&PV.turn(0,-.35),left:()=>PV&&PV.turn(-.5,0),right:()=>PV&&PV.turn(.5,0),zoom:()=>PV&&PV.zoom(),list:pvList,specs}};
  const ents=()=>{if(!ents.m)ents.m=strings('entystrs.dat');return ents.m;};
  const itemName=it=>it.cls===3?pname(it.no):(ents().get(it.cls*100+it.no)||('Object '+it.cls+'.'+it.no));
  function show(){const it=items[pvAt];if(!it||!PV)return;PV.show(it);const f=R&&R.querySelector('.rfield.pvname');const t=f||el('div',null,{className:'rfield pvname'});if(!f){at(t,200,9,240,18);R&&R.append(t);}t.textContent=itemName(it);}
  function pvList(){closePanel();const words=strings('rmprev.dat'),lb=pba('listbox.pba'),PL=pal('rmprev.pal')||pal('rmmain.pal');const p=panel(222,40,195,399,'dark',lb[0]&&url(lb[0],PL));if(!p)return;
    p.style.padding='6% 6% 4%';const tabs=el('div',null,{className:'row'});p.append(tabs);const box=el('div','overflow:auto;max-height:78%');p.append(box);
    const fill=()=>{box.innerHTML='';items.forEach((it,i)=>{if(it.page!==pvPage)return;const b=el('button',null,{className:'pick'+(i===pvAt?' on':''),type:'button',textContent:itemName(it)});b.onclick=()=>{click();pvAt=i;closePanel();show();};box.append(b);});};
    for(let k=0;k<4;k++){const b=el('button',null,{className:'ch'+(k===pvPage?' on':''),type:'button',textContent:['German','Allied','Ground','Buildings'][k],title:words.get(k)||''});b.onclick=()=>{click();pvPage=k;for(const x of tabs.children)x.classList.remove('on');b.classList.add('on');fill();};tabs.append(b);}
    pvPage=items[pvAt]?items[pvAt].page:0;tabs.children[pvPage]&&tabs.children[pvPage].classList.add('on');fill();}
  async function specs(){const it=items[pvAt];if(!it)return;await W();if(!R)return;closePanel();const p=panel(60,50,520,320);if(!p)return;add(p,'h3',itemName(it));const r=env.rb(),bk=strings('bookstr.dat'),f=(n,v)=>(bk.get(n)||'%d').replace(/%[\d.]*[du]/,Math.round(v)).replace(/%[\d.]*f/,(+v).toFixed(1));
    if(it.cls===3){const s=r&&r.specs&&r.specs[it.no];if(s){const rows=[];if(s.power)rows.push(['Engine',f(3000,s.power>3000?s.power/550:s.power)]);rows.push(['Top speed',f(3001,s.top)],['Climb',Math.round(s.climb)+' feet a minute'],['Cruise',f(3003,s.cruise)]);if(s.raw4)rows.push(['Endurance',f(3002,s.raw4/60)]);if(s.weight)rows.push(['Weight',f(3004,s.weight)]);if(s.span)rows.push(['Span',f(3005,s.span)]);table(p,rows);}
      const t=txt('acdesc'+it.no.toString(16).padStart(2,'0')+'.txt');if(t)add(p,'p',t,'dim');}
    else{const o=r&&r.objects?r.objects(it.cls,it.no):null;if(o)table(p,[['Strength',o.strength]]);const t=txt('vp'+String(it.cls).padStart(2,'0')+String(it.no).padStart(2,'0')+'.txt');if(t)add(p,'p',t,'dim');}
    const rr=add(p,'div',null,'row');btn(rr,'Back','Back to the picture (Escape)',closePanel);}
  /* a small 3D view of its own in the room's frame (the hangar's renderer is behind the menus) */
  const STILL=[2.2,.6];   /* (ours, by eye to the game's Paint Plane page) the plane's first place there: it stands still until turned */
  function viewer(){const T=root.THREE;if(!T)return null;const cv=el('canvas','position:absolute;pointer-events:auto;touch-action:none;filter:none');let rd=null,scene,cam,hemi,sun,shown=null,yaw=.7,pitch=.25,far=1,on=false,spin=true,plain=false,drag=null,host=null;
    const init=()=>{if(rd)return true;try{rd=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});}catch(e){return false;}rd.setPixelRatio(Math.min(2,devicePixelRatio||1));rd.setClearColor(0x000000,0);scene=new T.Scene();   /* (game) the shape over the room's own blueprint, not a black box */
      cam=new T.PerspectiveCamera(35,556/345,1,100000);hemi=new T.HemisphereLight(0xeef2ff,0x6a6250,1.15);scene.add(hemi);sun=new T.DirectionalLight(0xfff2dc,.8);sun.position.set(300,600,400);scene.add(sun);return true;};
    cv.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];spin=false;cv.setPointerCapture(e.pointerId);});cv.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag[0])*.01;pitch=Math.max(-1.2,Math.min(1.2,pitch+(e.clientY-drag[1])*.01));drag=[e.clientX,e.clientY];});
    for(const ev of ['pointerup','pointercancel'])cv.addEventListener(ev,()=>{drag=null;});
    let radius=100;const loop=()=>{if(!on)return;if(spin)yaw+=.006;const d=radius*(plain?far?2.35:1.35:far?2.7:1.9);   /* the whole shape across the frame, as the game shows it, or nearer */if(plain){hemi.intensity=.62;sun.intensity=.5;}else{hemi.intensity=1.15;sun.intensity=.8;}cam.position.set(Math.sin(yaw)*Math.cos(pitch)*d,Math.sin(pitch)*d,Math.cos(yaw)*Math.cos(pitch)*d);cam.lookAt(0,0,0);
      const w=cv.clientWidth|0,h=cv.clientHeight|0;if(w&&h&&(cv.width!==Math.round(w*rd.getPixelRatio())||cv.height!==Math.round(h*rd.getPixelRatio()))){rd.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}rd.render(scene,cam);requestAnimationFrame(loop);};
    /* (game) behind the shape, the page's blueprint: preplane.bmp for the planes, pretank.bmp for the ground forces, prebldg.bmp
       for the structures (the room's palette; ours: drawn brighter, as the original shows its lines white) */
    const BP={},blue=page=>{const n=page===2?'pretank.bmp':page===3?'prebldg.bmp':'preplane.bmp';if(!(n in BP)){const b=vol.get(n);BP[n]=b?url(root.RabRB.bitmap(b),pal('rmprev.pal')):null;}return BP[n];};
    const setBlue=page=>{const u=blue(page);cv.style.background=u?'url('+u+') center/100% 100% no-repeat':'';cv.style.backgroundBlendMode='normal';};
    return {start(view){if(!init()||!R)return;host=R;plain=!!view;const v=view?[view[0],view[1],view[0]+view[2],view[1]+view[3]]:ROOMS.preview.view;at(cv,v[0],v[1],v[2]-v[0],v[3]-v[1]);const bd=R.querySelector('img.bd');if(bd)bd.after(cv);else R.prepend(cv);on=true;if(plain)cv.style.background='';else setBlue(0);requestAnimationFrame(loop);},
      stop(){on=false;if(cv.parentNode)cv.remove();},
      show(it){if(!rd)return;const r=env.rb(),M=r&&r.model;if(!M)return;if(shown){scene.remove(shown);shown.traverse(n=>{if(n.geometry)n.geometry.dispose();});shown=null;}
        const hx=v=>v.toString(16).padStart(2,'0');let got=null;try{got=it.cls===3?M.plane(it.no,{detail:0,scheme:it.scheme}):M.shape(hx(it.cls)+hx(it.no)+'8000.dts',hx(it.cls)+hx(it.no)+'9000.dml',0,'00');}catch(e){got=null;}
        if(!got)return;shown=new T.Group();const gr=got.group;gr.rotation.x=0;shown.add(gr);const box=new T.Box3().setFromObject(gr),c=box.getCenter(new T.Vector3());gr.position.sub(c);radius=Math.max(1,box.getSize(new T.Vector3()).length()/2);scene.add(shown);cam.far=radius*40;cam.near=radius/50;cam.updateProjectionMatrix();
        if(!it.keep){spin=!it.still;far=1;yaw=it.still?STILL[0]:.7;pitch=it.still?STILL[1]:.25;}PV.showing=itemName(it);if(!plain)setBlue(it.page);},
      turn(dy,dp){spin=false;yaw+=dy;pitch=Math.max(-1.2,Math.min(1.2,pitch+dp));},zoom(){far=far?0:1;},get on(){return on;},showing:null};}

  /* ---------- preferences ---------- */
  const $=i=>doc.getElementById(i),setSel=(i,v)=>{const e=$(i);if(e){e.value=v;e.dispatchEvent(new Event('change'));}};
  ROOM.prefs={act:{realism:()=>realismPanel(),graphic,sound,flynow:()=>open('flynow',{from:came})}};
  /* the graphics' settings: one store with the in-flight preferences (redbaron/rbkeys.js), the game's own options by name */
  const GKEY='graphics',G0={odetail:100,adetail:100,density:100,shadows:'on',props:'low',combat:'detailed',maxdetail:'on',pixel:'small',screen:'full',range:100,tdetail:100,ttex:'normal',atex:'default',clouds:'full',res:'1024'};   /* (game) the options as a new install shows them */
  const gGet=()=>{const K=root.RabRBKeys;return Object.assign({},G0,K&&K.prefs?K.prefs():{});},gSet=v=>{try{localStorage.setItem('rb3d.simprefs',JSON.stringify(v));}catch(e){}};
  /* (ours) the Graphic Settings slider's five places: each option at once, from the least drawn to the most */
  const GPLACE=i=>{const v=[20,40,60,80,100][i];return {odetail:v,adetail:v,density:v,range:v,tdetail:v,shadows:i>=3?'on':'off',combat:i>=2?'detailed':'faster',maxdetail:i>=2?'on':'off',pixel:i>=2?'small':'large',ttex:i>=1?'normal':'none',clouds:i>=1?'full':'haze'};};
  const placeOfG=g=>{for(let i=4;i>=0;i--){const P=GPLACE(i);if(Object.keys(P).every(k=>g[k]===P[k]))return i;}return -1;};
  /* a panel of the game's laid centred over the preferences (prefgrap.pba, prefsond.pba), with a blocker behind it */
  function overPanel(set,PL,id){const w0=set[0].w,h0=set[0].h,x0=(640-w0)>>1,y0=(480-h0)>>1;const block=el('div','position:absolute;inset:0;z-index:3;background:#0000');block.dataset.padBlock='1';R.append(block);panels.push(block);
    const p=el('div','position:absolute;z-index:4;pointer-events:auto',{className:'rpanel bg'});p.dataset.id=id;at(p,x0,y0,w0,h0);p.style.backgroundImage='url('+url(set[0],PL)+')';R.append(p);panels.push(p);
    const put=(e,x,y,w,h)=>{e.style.position='absolute';e.style.zIndex='5';at(e,x0+x,y0+y,w,h);R.append(e);panels.push(e);return e;};
    const plate=(bid,u,d,x,y,tip,fn)=>{if(!u)return null;const b=el('button',null,{className:'plate free',type:'button',title:tip});b.dataset.id=bid;b.append(el('img',null,{className:'up',src:url(u,PL),alt:bid}),el('img',null,{className:'down',src:url(d||u,PL),alt:''}));put(b,x,y,u.w,u.h);b.onclick=()=>{click();fn();};return b;};
    return {put,plate};}
  /* Graphic Settings (game): prefgrap.pba, the same slider as Realism's, OK, Cancel and Graphic Options where the game puts them */
  function graphic(){closePanel();if(!R)return;const set=pba('prefgrap.pba'),PL=pal('rmmain.pal');if(!set[0]){open('graphopts',{from:came});return;}
    const {put,plate}=overPanel(set,PL,'graphic-panel'),g=gGet();let place=placeOfG(g),frac=place>=0?place/4:.5,moved=false;
    const track=put(el('button',null,{className:'rbox track',type:'button',title:'Low to High: every graphic option at once (Left and Right, or tap a mark)'}),RSL.track[0],RSL.track[1],RSL.track[2],RSL.track[3]);track.dataset.id='gtrack';
    const knob=put(el('button',null,{className:'rbox knob',type:'button'}),0,0,15,35);knob.dataset.id='gknob';if(set[1])knob.append(el('img',null,{src:url(set[1],PL),alt:''}));
    const NAMES=['Low','Fair','Medium','Good','High'];
    const drawK=()=>{const cx=RSL.x[0]+frac*(RSL.x[1]-RSL.x[0]);at(knob,(640-set[0].w>>1)+cx-7,(480-set[0].h>>1)+RSL.y-17,15,35);const k=Math.round(frac*4);knob.title='Graphics: '+(moved||place>=0?NAMES[k]:'your own options')+' (Left and Right)';knob.dataset.place=moved||place>=0?String(k):'own';};
    const go=f=>{frac=Math.max(0,Math.min(1,f));moved=true;drawK();};
    const fromX=cx=>{const r=track.getBoundingClientRect(),scale=r.width/RSL.track[2],xin=(cx-r.left)/scale+RSL.track[0];return (xin-RSL.x[0])/(RSL.x[1]-RSL.x[0]);};
    let drag=false;for(const t of [track,knob]){t.addEventListener('pointerdown',e=>{drag=true;try{t.setPointerCapture(e.pointerId);}catch(x){}go(fromX(e.clientX));e.preventDefault();});
      t.addEventListener('pointermove',e=>{if(drag)go(fromX(e.clientX));});for(const ev of ['pointerup','pointercancel'])t.addEventListener(ev,()=>{if(drag){drag=false;go(Math.round(frac*4)/4);click();}});
      t.onkeydown=e=>{const d=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;if(d){e.preventDefault();e.stopPropagation();go(Math.max(0,Math.min(4,Math.round(frac*4)+d))/4);click();}};}
    drawK();const keepIt=()=>{if(moved)gSet(Object.assign(gGet(),GPLACE(Math.round(frac*4))));};
    plate('gok',set[2],set[3],RSL.ok[0],RSL.ok[1],'Keep this and go back',()=>{keepIt();closePanel();});
    plate('gcancel',set[4],set[5],RSL.cancel[0],RSL.cancel[1],'Go back without it (Escape)',closePanel);
    plate('goptions',set[6],set[7],RSL.options[0],RSL.options[1],'Every graphic option on its own',()=>{keepIt();closePanel();open('graphopts',{from:came});});
    escBack=null;setTimeout(()=>{try{knob.focus({preventScroll:true});}catch(e){}},0);}
  /* Sound Setting (game): prefsond.pba, Shell Music, Shell Sounds and Sim Sounds, each a slider from 100% at the top to 0% and a
     Mute box, OK and Cancel where the game puts them. Shell Music is the menu's music, Shell Sounds the buttons' clicks, Sim
     Sounds everything in the air (rbsound.js). The films' choice is ours, under the panel on the Rabblings side */
  const SND_COL=[67,180,290],SND_Y=[39,131],MUTE=[[28,165],[138,165],[249,165]];
  function sound(){closePanel();if(!R)return;const set=pba('prefsond.pba'),PL=pal('rmmain.pal');if(!set[0]){env.options(R);return;}
    const {put,plate}=overPanel(set,PL,'sound-panel'),RS=root.RabRBSound,num=(k,d)=>{const v=parseFloat(keep.get(k,''));return isFinite(v)?Math.max(0,Math.min(1,v)):d;};
    const cur=[{v:num('musicvol',1),m:keep.get('music','on')==='off'},{v:num('shellvol',1),m:keep.get('shellsnd','on')==='off'},{v:RS&&RS.volume!=null?RS.volume:num('volume',.7),m:RS?!RS.on:keep.get('sound','on')==='off'}];
    const names=['Shell music: the menu\'s music','Shell sounds: the buttons\' clicks','Sim sounds: everything in the air'];
    cur.forEach((c,i)=>{const x=SND_COL[i],tr=put(el('button',null,{className:'rbox track',type:'button',title:names[i]+' (Up and Down, or drag)'}),x,SND_Y[0],35,SND_Y[1]-SND_Y[0]+15);tr.dataset.id='snd-track-'+i;
      const kn=put(el('button',null,{className:'rbox knob',type:'button',title:names[i]}),x,0,35,15);kn.dataset.id='snd-knob-'+i;if(set[1])kn.append(el('img',null,{src:url(set[1],PL),alt:''}));
      const place=()=>{at(kn,(640-set[0].w>>1)+x,(480-set[0].h>>1)+SND_Y[0]+(1-c.v)*(SND_Y[1]-SND_Y[0]),35,15);kn.dataset.value=String(Math.round(c.v*100));};
      const fromY=cy=>{const r=tr.getBoundingClientRect(),k=r.height/(SND_Y[1]-SND_Y[0]+15);return 1-Math.max(0,Math.min(1,((cy-r.top)/k-7)/(SND_Y[1]-SND_Y[0])));};
      let drag=false;for(const t of [tr,kn]){t.addEventListener('pointerdown',e=>{drag=true;try{t.setPointerCapture(e.pointerId);}catch(x){}c.v=fromY(e.clientY);place();e.preventDefault();});t.addEventListener('pointermove',e=>{if(drag){c.v=fromY(e.clientY);place();}});
        for(const ev of ['pointerup','pointercancel'])t.addEventListener(ev,()=>{drag=false;});t.onkeydown=e=>{const d=e.code==='ArrowUp'?1:e.code==='ArrowDown'?-1:0;if(d){e.preventDefault();e.stopPropagation();c.v=Math.max(0,Math.min(1,Math.round(c.v*4+d)/4));place();}};}
      place();const mb=put(el('button',null,{className:'rbox',type:'button',title:'Mute: '+names[i]}),MUTE[i][0],MUTE[i][1],11,11);mb.dataset.id='snd-mute-'+i;const im=el('img',null,{alt:''});mb.append(im);
      const tick=()=>{im.src=url(set[c.m?3:2],PL);mb.dataset.on=c.m?'1':'';};tick();mb.onclick=()=>{click();c.m=!c.m;tick();};});
    plate('sok',set[4],set[5],12,195,'Keep these and go back',()=>{keep.set('musicvol',String(cur[0].v));keep.set('music',cur[0].m?'off':'on');keep.set('shellvol',String(cur[1].v));keep.set('shellsnd',cur[1].m?'off':'on');
      if(RS){RS.setVolume(cur[2].v);RS.setOn(!cur[2].m);}else{keep.set('volume',String(cur[2].v));keep.set('sound',cur[2].m?'off':'on');}if(env.music)env.music();closePanel();});
    plate('scancel',set[6],set[7],222,195,'Go back without them (Escape)',closePanel);
    if(ours.on('rooms')){const f=put(el('button',null,{className:'rbox ourfilms',type:'button'}),110,250,130,22);f.dataset.id='snd-films';const lab=()=>{f.textContent='Films: '+(keep.get('films','on')==='off'?'Off':'On');};lab();f.title='The game\'s films at the start and after missions (ours)';f.onclick=()=>{click();keep.set('films',keep.get('films','on')==='off'?'on':'off');lab();};}
    escBack=null;}
  /* ---------- realism (the shared standard, flight/realism.js; the game's places and figures, rulesets/redbaron) ---------- */
  const RZ=()=>root.RabFlyRealism||null,RB=()=>{const r=env.rb();return r&&r.realism?r.realism:null;};
  const realRules=async()=>{const r=RB();return r?await r.rules():null;};
  /* the score modifier's own figure for these settings: the career's rules (career.yaml), with or without a career */
  const modOf=async S=>{try{const w=await W();const rules=w?w.rules:root.RabRBRules?await root.RabRBRules.career():null;return rules&&K?K.modifier({rules},S):null;}catch(e){return null;}};
  /* the Realism Settings panel (game): prefreal.pba laid centred over the preferences room, its Low-to-High slider, OK,
     Cancel and Realism Options where Baron.exe puts them. The slider sets every option at once, but only once it has been
     moved (game); OK and Realism Options keep it, Cancel does not */
  const RSL={x:[84,211],y:73,ok:[15,100],cancel:[170,100],options:[70,150],track:[65,50,170,45]};   /* (game) the places Baron.exe gives them, on the panel; x: the knob's middle from Low to High */
  async function realismPanel(){closePanel();if(!R)return;const set=pba('prefreal.pba'),PL=pal('rmmain.pal'),Y=await realRules(),F=RZ(),RR=RB();
    if(!set[0]||!F||!RR){open('realism',{from:came});return;}
    const places=Y?Y.places:F.PLACES,keepK=Y&&Y.keep||[],nP=places.length,by=Y&&Y.places_by||nP,w0=set[0].w,h0=set[0].h,x0=(640-w0)>>1,y0=(480-h0)>>1,S=RR.get();
    const block=el('div','position:absolute;inset:0;z-index:3;background:#0000');block.dataset.padBlock='1';R.append(block);panels.push(block);
    const p=el('div','position:absolute;z-index:4;pointer-events:auto',{className:'rpanel bg'});p.dataset.id='realism-panel';at(p,x0,y0,w0,h0);p.style.backgroundImage='url('+url(set[0],PL)+')';R.append(p);panels.push(p);
    const put=(e,x,y,w,h)=>{e.style.position='absolute';e.style.zIndex='5';at(e,x0+x,y0+y,w,h);R.append(e);panels.push(e);return e;};
    /* where the knob stands: a place of the game's, or with the options set by hand the score modifier times a share (game) */
    let at0=F.placeOf(S,places,keepK),frac=at0>=0?at0/(nP-1):null,moved=false;
    if(frac==null){const m=await modOf(S);frac=Math.max(0,Math.min(1,(m==null?1:m)*(Y&&Y.custom_knob!=null?Y.custom_knob:.8)));}
    const placeAt=f=>Math.min(nP-1,Math.floor(f*by));   /* (game) the share times places_by, rounded down; past the last place is the last */
    const track=put(el('button',null,{className:'rbox track',type:'button',title:'Low to High: every realism option at once (Left and Right, or tap a mark)'}),RSL.track[0],RSL.track[1],RSL.track[2],RSL.track[3]);track.dataset.id='rtrack';
    const plate=art('slider.plate'),kn=art('slider.knob');   /* the Rabblings side: our brass groove over the game's track, our knob in its */
    if(plate){const im=put(el('img','pointer-events:none',{className:'rplate',src:plate,alt:''}),RSL.x[0]-18,RSL.y-9,RSL.x[1]-RSL.x[0]+36,18);im.dataset.id='rplate';}
    const knob=put(el('button',null,{className:'rbox knob',type:'button'}),0,0,15,35);knob.dataset.id='rknob';if(kn)knob.append(el('img',null,{src:kn,alt:''}));else if(set[1])knob.append(el('img',null,{src:url(set[1],PL),alt:''}));
    const NAMES=['Low','Fair','Medium','Good','High'];
    const draw=()=>{const cx=RSL.x[0]+frac*(RSL.x[1]-RSL.x[0]);if(kn)at(knob,x0+cx-11,y0+RSL.y-11,22,22);else at(knob,x0+cx-7,y0+RSL.y-17,15,35);const k=placeAt(frac);knob.title='Realism: '+(moved||at0>=0?(NAMES[k]||('Place '+(k+1))):'your own settings')+' (Left and Right)';knob.dataset.place=moved||at0>=0?String(k):'own';};
    const go=f=>{frac=Math.max(0,Math.min(1,f));moved=true;draw();};
    const toPlace=k=>go(Math.max(0,Math.min(nP-1,k))/(nP-1));
    const fromX=cx=>{const r=track.getBoundingClientRect(),scale=r.width/RSL.track[2],xin=(cx-r.left)/scale+RSL.track[0];return (xin-RSL.x[0])/(RSL.x[1]-RSL.x[0]);};
    let drag=false;for(const t of [track,knob]){t.addEventListener('pointerdown',e=>{drag=true;try{t.setPointerCapture(e.pointerId);}catch(x){}go(fromX(e.clientX));e.preventDefault();});
      t.addEventListener('pointermove',e=>{if(drag)go(fromX(e.clientX));});for(const ev of ['pointerup','pointercancel'])t.addEventListener(ev,()=>{if(drag){drag=false;toPlace(Math.round(frac*(nP-1)));click();}});   /* (ours) set down on the nearest mark */
      t.onkeydown=e=>{const d=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;if(d){e.preventDefault();e.stopPropagation();toPlace(Math.round(frac*(nP-1))+d);click();}};}
    draw();
    const apply=()=>{if(!moved)return;const cur=RR.get();RR.set(F.preset(placeAt(frac),places,cur,keepK));};
    for(const [bid,i,xy,tip] of [['ok',2,RSL.ok,'Keep this realism and go back'],['cancel',4,RSL.cancel,'Go back without it (Escape)'],['options',6,RSL.options,'Every option on its own, and the score they give']]){
      const u=set[i];if(!u)continue;const b=el('button',null,{className:'plate free',type:'button',title:tip});b.dataset.id='r'+bid;b.append(el('img',null,{className:'up',src:url(u,PL),alt:bid}),el('img',null,{className:'down',src:url(set[i+1]||u,PL),alt:''}));
      put(b,xy[0],xy[1],u.w,u.h);b.onclick=()=>{click();if(bid!=='cancel')apply();closePanel();if(bid==='options')open('realism',{from:came});};}
    escBack=null;setTimeout(()=>{try{knob.focus({preventScroll:true});}catch(e){}},0);}
  /* the Realism Options page (rmreal.bmp): every box works. Pairs and the flight model's three are each one choice; Vulnerability
     Off takes Collisions off and greys them, a flight model other than Authentic greys Torque (game). The enemy skill
     slider runs from Min to Max; the score modifier's box shows the game's own figure for what is ticked */
  const REAL=[   /* [x, y] of each box on rmreal.bmp (game: found on the picture), and the setting and value it stands for */
    ['vuln-on',63,45,'vulnerable','on'],['vuln-off',63,64,'vulnerable','off'],['coll-on',63,113,'collisions','on'],['coll-off',63,132,'collisions','off'],
    ['ord-lim',207,45,'ammo','limited'],['ord-unl',207,64,'ammo','unlimited'],['glare-on',208,113,'glare','on'],['glare-off',208,132,'glare','off'],
    ['fuel-lim',344,45,'fuel','limited'],['fuel-unl',344,64,'fuel','unlimited'],['jam-on',344,113,'jams','on'],['jam-off',344,132,'jams','off'],['torque-on',344,203,'torque','on'],['torque-off',344,222,'torque','off'],
    ['g-on',479,45,'gforce','on'],['g-off',479,64,'gforce','off'],['fm-auth',480,113,'model','authentic'],['fm-int',480,132,'model','intermediate'],['fm-easy',480,151,'model','easy'],['ins-bal',480,204,'instruments','readout'],['ins-auth',480,223,'instruments','dials']];
  const RTIP={'ins-bal':'Balanced: the plane\'s dials, and a plain readout of speed, height, heading, rounds and fuel','ins-auth':'Authentic: the plane\'s own dials only'};
  ROOM.realism={async open(){if(!R)return;const set=pba('rmreal.pba'),PL=pal('pref.pal'),off=url(set[1],PL),onp=url(set[2],PL),F=RZ(),RR=RB(),Y=await realRules();
    if(!F||!RR)return;const cur=Object.assign({},RR.get()),rid=R;const tipOf=(k,s,v)=>{if(RTIP[k])return RTIP[k];const S=F.SETTINGS.find(x=>x.id===s),c=S&&S.values.find(x=>x[0]===v);return S?S.name+': '+(c?c[1]+'. '+c[2]:v):k;};
    const boxes=[];
    for(const [k,x,y,s,v] of REAL){const b=el('button',null,{className:'rbox',type:'button',title:tipOf(k,s,v)});b.dataset.id=k;at(b,x,y,14,13);b.append(el('img',null,{src:off,alt:''}));
      b.onclick=()=>{click();cur[s]=v;if(s==='vulnerable'&&v==='off'&&(!Y||Y.invulnerable_no_collisions!==false))cur.collisions='off';redraw();};R.append(b);boxes.push([k,b,s,v]);}
    /* the enemy skill factor's slider, Min to Max (game: its own rectangle on the page) */
    const knob=el('button',null,{className:'rbox knob',type:'button',title:'Enemy skill factor: Min to Max (Left and Right, or drag)'});knob.dataset.id='skill';const kimg=url(set[0],PL);if(kimg)knob.append(el('img',null,{src:kimg,alt:''}));
    const strack=el('button',null,{className:'rbox track',type:'button',title:'Enemy skill factor: tap where you want it'});strack.dataset.id='skilltrack';at(strack,63,184,157,39);R.append(strack,knob);
    const place=()=>at(knob,63+cur.skill*142,188,15,35);
    const fromX=cx=>{const r=strack.getBoundingClientRect();return ((cx-r.left)/(r.width/157)-7)/142;};let drag=false;
    for(const t of [strack,knob]){t.addEventListener('pointerdown',e=>{drag=true;try{t.setPointerCapture(e.pointerId);}catch(x){}cur.skill=Math.max(0,Math.min(1,fromX(e.clientX)));redraw();e.preventDefault();});
      t.addEventListener('pointermove',e=>{if(drag){cur.skill=Math.max(0,Math.min(1,fromX(e.clientX)));redraw();}});for(const ev of ['pointerup','pointercancel'])t.addEventListener(ev,()=>{if(drag){drag=false;click();}});}
    knob.onclick=e=>{if(e.detail===0){cur.skill=cur.skill>=1?0:Math.min(1,Math.round(cur.skill*4+1)/4);redraw();}};   /* Enter or a tap with no drag (a keyboard's) steps it */
    knob.onkeydown=e=>{const d=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:0;if(d){e.preventDefault();e.stopPropagation();cur.skill=Math.max(0,Math.min(1,Math.round(cur.skill*20+d)/20));redraw();}};
    const lbl=el('div',null,{className:'rfield'});at(lbl,68,222,150,16);lbl.style.color='#2a1a0a';lbl.hidden=!ours.on('rooms');R.append(lbl);   /* the figure under the slider is ours: the Rabblings side only */
    const sm=el('div',null,{className:'rfield'});sm.dataset.id='score';at(sm,245,200,74,18);sm.title='The score modifier: what a career mission\'s score is multiplied by with these settings';R.append(sm);
    let ask=0;async function redraw(){const tq=!Y||Y.torque_needs_authentic!==false?cur.model==='authentic':true,cl=!(cur.vulnerable==='off'&&(!Y||Y.invulnerable_no_collisions!==false));
      for(const [k,b,s,v] of boxes){b.firstChild.src=cur[s]===v?onp:off;b.disabled=(s==='torque'&&!tq)||(s==='collisions'&&!cl);b.dataset.on=cur[s]===v?'1':'';}
      place();lbl.textContent=Math.round(cur.skill*100)+'%';const n=++ask,m=await modOf(cur);if(n!==ask||R!==rid)return;sm.textContent=m==null?'':String(Math.round(m*100)).padStart(3,' ')+'%';sm.dataset.value=m==null?'':String(m);}
    redraw();
    for(const [bid,i,x,tip] of [['ok',5,159,'Keep these and go back'],['cancel',3,348,'Go back without these (Escape)']]){const b=el('button',null,{className:'plate free',type:'button',title:tip});b.dataset.id=bid;const u=set[i],d=set[i+1];   /* (game) OK on the left, Cancel on the right, as Baron.exe puts them */
      if(u){b.append(el('img',null,{className:'up',src:url(u,PL),alt:bid}),el('img',null,{className:'down',src:url(d||u,PL),alt:''}));b.style.width=pct(u.w,640);b.style.height=pct(u.h,480);}at(b,x,264);R.append(b);
      b.onclick=()=>{click();if(bid==='ok')RR.set(cur);open('prefs',{from:came});};}}};
  /* the Graphic Options page (rmgraph.bmp): every option of the game's, its boxes and sliders where the game draws them (game:
     found on the original's own screen). What each changes here is in ORIGINAL-VS-OURS.md: the terrain range and the
     clouds are drawn so, Direct Draw and Glide are full screen, Windowed not; the others are kept as the game keeps them */
  const GBOX=[['shadows','on',68,104],['shadows','off',68,122],['props','hi',152,104],['props','low',152,122],['combat','faster',230,104],['combat','detailed',230,122],
    ['maxdetail','on',380,104],['maxdetail','off',380,122],['pixel','large',479,104],['pixel','small',479,122],['screen','window',479,158],['screen','full',479,176],['screen','glide',479,194],
    ['ttex','smooth',89,233],['ttex','normal',89,251],['ttex','none',89,269],['atex','default',230,233],['atex','custom',230,251],['clouds','full',381,233],['clouds','haze',381,251],
    ['res','512',479,233],['res','640',479,251],['res','800',479,269],['res','1024',479,287]];
  const GSL=[['odetail',66,47,'Object detail: how far off ground objects are drawn in full'],['adetail',248,47,'Aircraft detail: how far off planes are drawn in full'],['density',433,47,'Object density: how many ground objects'],
    ['range',66,175,'Terrain range: how far off the land is drawn, the haze beyond'],['tdetail',248,175,'Terrain detail: how far off the land keeps its pictures']];
  const GTIP={shadows:'Shadows',props:'Props: your own propeller drawn',combat:'Combat detail: Faster leaves out what is not needed in a fight',maxdetail:'Max detail',pixel:'Pixel size: the ground\'s pictures',screen:'Graphics: Windowed, or the full screen',ttex:'Terrain textures',atex:'Aircraft textures: one paint a plane, or every squadron\'s',clouds:'Clouds',res:'Resolution'};
  ROOM.graphopts={open(){if(!R)return;const set=pba('rmgraph.pba'),PL=pal('pref.pal'),off=url(set[1],PL),onp=url(set[2],PL),cur=gGet();const boxes=[];
    for(const [k,v,x,y] of GBOX){const b=el('button',null,{className:'rbox',type:'button',title:(GTIP[k]||k)+': '+v});b.dataset.id='g-'+k+'-'+v;at(b,x,y,14,13);b.append(el('img',null,{src:off,alt:''}));b.onclick=()=>{click();cur[k]=v;redraw();};R.append(b);boxes.push([k,v,b]);}
    const knobs=GSL.map(([k,x,y,tip])=>{const tr=el('button',null,{className:'rbox track',type:'button',title:tip+' (tap where you want it)'});tr.dataset.id='gs-'+k;at(tr,x,y,157,35);R.append(tr);
      const kn=el('button',null,{className:'rbox knob',type:'button',title:tip+' (Left and Right, or drag)'});kn.dataset.id='gk-'+k;if(set[0])kn.append(el('img',null,{src:url(set[0],PL),alt:''}));R.append(kn);
      const fromX=cx=>{const r=tr.getBoundingClientRect();return Math.max(0,Math.min(100,Math.round(((cx-r.left)/(r.width/157)-7)/142*100)));};let drag=false;
      for(const t of [tr,kn]){t.addEventListener('pointerdown',e=>{drag=true;try{t.setPointerCapture(e.pointerId);}catch(_){}cur[k]=fromX(e.clientX);redraw();e.preventDefault();});t.addEventListener('pointermove',e=>{if(drag){cur[k]=fromX(e.clientX);redraw();}});
        for(const ev of ['pointerup','pointercancel'])t.addEventListener(ev,()=>{if(drag){drag=false;click();}});t.onkeydown=e=>{const d=e.code==='ArrowRight'?10:e.code==='ArrowLeft'?-10:0;if(d){e.preventDefault();e.stopPropagation();cur[k]=Math.max(0,Math.min(100,cur[k]+d));redraw();}};}
      return [k,x,y,kn];});
    function redraw(){for(const [k,v,b] of boxes){b.firstChild.src=cur[k]===v?onp:off;b.dataset.on=cur[k]===v?'1':'';}for(const [k,x,y,kn] of knobs){at(kn,x+(cur[k]/100)*142,y,15,35);kn.dataset.value=String(cur[k]);}}
    redraw();
    for(const [bid,i,x,tip] of [['ok',5,159,'Keep these and go back'],['cancel',3,318,'Go back without these (Escape)']]){const b=el('button',null,{className:'plate free',type:'button',title:tip});b.dataset.id=bid;const u=set[i],d=set[i+1];
      if(u){b.append(el('img',null,{className:'up',src:url(u,PL),alt:bid}),el('img',null,{className:'down',src:url(d||u,PL),alt:''}));b.style.width=pct(u.w,640);b.style.height=pct(u.h,480);}at(b,x,270);R.append(b);
      b.onclick=()=>{click();if(bid==='ok')gSet(cur);open('prefs',{from:came});};}}};
  /* Fly Now's settings: the plane, the enemy's, his skill, minutes before a new enemy and the time, weather and season */
  /* Fly Now's settings (game: prefflyn.pba on rmflynow.bmp, every place found on the original's own screen): both planes from
     their lists (Random first, then the German planes and the Allied, each by name; a name clicked turns gold, Select makes it
     the choice), the weather and the season, the enemy's level (Novice, Junior, Veteran, Ace, Elite or Random), a new enemy
     every so many minutes (No Enemies, or 1 to 10), the hour (00:00 to 23:00); OK, Cancel and FLY NOW */
  const FN_AI=['novice','junior','veteran','ace','elite','random'],FN_AIW=['Novice','Junior','Veteran','Ace','Elite','Random'];
  const fnLoad=()=>{const j=J('flynow',{});const s=Object.assign({plane:null,foePlane:null,ai:'random',minutes:5,hour:13,weather:0,season:0},j);   /* (game) a new install's Fly Now */
    if(!j.ai&&j.skill&&FN_AI.includes(j.skill))s.ai=j.skill;if(!FN_AI.includes(s.ai))s.ai='random';s.minutes=Math.max(0,Math.min(10,s.minutes|0));s.hour=Math.max(0,Math.min(23,s.hour|0));return s;};
  ROOM.flynow={open(){if(!R)return;const set=pba('prefflyn.pba'),PL=pal('pref.pal'),r=env.rb();const s=fnLoad();
    /* the player's planes are those with a cockpit (cockpit.dat); the enemy's are every plane the game flies */
    let pits=null;try{const F=r&&r.files,b=F&&F.get('cockpit.dat');if(b&&root.RabRBPit)pits=new Set(root.RabRBPit.cockpits(b).keys());}catch(e){}
    const all=[];for(let k=0;k<43;k++)if(flyable(k))all.push(k);const byName=l=>l.slice().sort((a,b)=>sideOf(a)!==sideOf(b)?(sideOf(a)==='german'?-1:1):(K=>K(pname(a))<K(pname(b))?-1:K(pname(a))>K(pname(b))?1:0)(n=>n.replace(/[^a-z0-9]/gi,'').toLowerCase()));   /* (game) by name, the stops and capitals not counted: Fokker Dr.I before Fokker D.VII */
    const mineL=byName(all.filter(k=>!pits||pits.has(k))),foeL=byName(all);if(s.plane!=null&&!mineL.includes(s.plane))s.plane=null;if(s.foePlane!=null&&!foeL.includes(s.foePlane))s.foePlane=null;
    const ROWS=6,RH=17;
    const list=(x,which,opts)=>{const field=el('div',null,{className:'rfield'});field.dataset.id='fn-'+which;at(field,x+6,46,186,16);R.append(field);
      const box=el('div','position:absolute;overflow-y:auto;scrollbar-width:none;overscroll-behavior:contain',{className:'fnlist'});at(box,x+26,86,160,ROWS*RH);box.dataset.id='list-'+which;R.append(box);
      let top=0,hi=which==='foe'?s.foePlane:s.plane;const items=[null].concat(opts);
      const fill=()=>{const st=box.scrollTop;box.innerHTML='';items.forEach(k=>{const b=el('button',null,{className:'pick fn',type:'button',textContent:k==null?'Random':pname(k),title:k==null?'A plane chosen at random each time':pname(k)+(sideOf(k)==='german'?' (German)':' (Allied)')});
          b.classList.toggle('on',k===hi);b.onclick=()=>{click();hi=k;fill();};b.ondblclick=()=>{commit();};box.append(b);});box.scrollTop=st;
        const cur=which==='foe'?s.foePlane:s.plane;field.textContent=cur==null?'Random':pname(cur);};
      const commit=()=>{click();if(which==='foe')s.foePlane=hi;else s.plane=hi;fill();};
      const arrow=(d,i,y,tip)=>{const b=el('button',null,{className:'rbox',type:'button',title:tip});b.dataset.id='fn-'+which+(d<0?'-up':'-down');at(b,x-2,y,20,20);if(set[i])b.append(el('img',null,{src:url(set[i],PL),alt:''}));
        b.onclick=()=>{click();box.scrollTop+=d*box.clientHeight;};R.append(b);};   /* (ours) the list also scrolls by a swipe or the wheel */
      arrow(-1,8,85,'The list\'s page before');arrow(1,6,178,'The list\'s next page');
      const sel=el('button',null,{className:'plate free',type:'button',title:'Make the plane picked the choice (or click it twice)'});sel.dataset.id='fn-'+which+'-select';
      if(set[2])sel.append(el('img',null,{className:'up',src:url(set[2],PL),alt:'select'}),el('img',null,{className:'down',src:url(set[3]||set[2],PL),alt:''}));sel.style.width=pct(90,640);sel.style.height=pct(26,480);at(sel,x+41,206);sel.onclick=commit;R.append(sel);
      fill();const at0=items.indexOf(hi);if(at0>=ROWS)box.scrollTop=box.scrollHeight*at0/items.length;return fill;};
    list(18,'mine',mineL);list(233,'foe',foeL);
    const tick=(x,y,on,tip,f,k)=>{const b=el('button',null,{className:'rbox',type:'button',title:tip});b.dataset.id=k;at(b,x,y,14,13);b.append(el('img',null,{src:url(set[on?5:4],PL),alt:''}));b.onclick=()=>{click();f();};R.append(b);return b;};
    const WEA=['Clear','High clouds','Partly cloudy','Cloudy','Stormy'],SEA=['Summer','Autumn','Winter','Spring'];const ticks=[];
    const redrawT=()=>{for(const [b,on] of ticks){b.firstChild.src=url(set[on()?5:4],PL);b.dataset.on=on()?'1':'';}};
    WEA.forEach((w,i)=>ticks.push([tick(448,40+16*i,s.weather===i,w,()=>{s.weather=i;redrawT();},'wea-'+i),()=>s.weather===i]));
    [169,184,199,215].forEach((y,i)=>ticks.push([tick(448,y,s.season===i,SEA[i],()=>{s.season=i;redrawT();},'sea-'+i),()=>s.season===i]));redrawT();
    const field=(x,get,tip,step,k)=>{const f=el('div',null,{className:'rfield'});at(f,x+34,291,130,19);R.append(f);f.dataset.id=k;f.title=tip;
      for(const [d,i,y] of [[1,8,278],[-1,6,310]]){const b=el('button',null,{className:'rbox',type:'button',title:tip+(d>0?': up':': down')});b.dataset.id=k+(d>0?'-up':'-down');at(b,x,y,20,20);if(set[i])b.append(el('img',null,{src:url(set[i],PL),alt:''}));b.onclick=()=>{click();step(d);f.textContent=get();};R.append(b);}
      f.textContent=get();};
    field(18,()=>FN_AIW[FN_AI.indexOf(s.ai)],'The enemy pilots\' level',d=>{s.ai=FN_AI[(FN_AI.indexOf(s.ai)+d+FN_AI.length)%FN_AI.length];},'ai');
    field(233,()=>s.minutes?String(s.minutes).padStart(2,'0')+':00':'No Enemies','How many minutes before a new enemy comes; No Enemies: none at all',d=>{s.minutes=Math.max(0,Math.min(10,s.minutes+d));},'min');
    field(448,()=>String(s.hour).padStart(2,'0')+':00','The time of day',d=>{s.hour=(s.hour+d+24)%24;},'hour');
    const save=()=>{setJ('flynow',s);};
    for(const [bid,i,x,tip] of [['ok',13,156,'Keep these for Fly Now'],['cancel',11,330,'Go back without them (Escape)']]){const b=el('button',null,{className:'plate free',type:'button',title:tip});b.dataset.id=bid;const u=set[i];
      if(u){b.append(el('img',null,{className:'up',src:url(u,PL),alt:bid}),el('img',null,{className:'down',src:url(set[i+1]||u,PL),alt:''}));b.style.width=pct(u.w,640);b.style.height=pct(u.h,480);}at(b,x,344);R.append(b);
      b.onclick=()=>{click();if(bid==='ok')save();open('prefs',{from:came});};}
    const fa=vol.get('flybut-a.bmp'),fb=vol.get('flybut-b.bmp');if(fa){const P=pal('pref.pal'),A=root.RabRB.bitmap(fa),B=fb?root.RabRB.bitmap(fb):A;const b=el('button',null,{className:'plate free',type:'button',title:'Keep these and fly now'});b.dataset.id='fn-fly';
      b.append(el('img',null,{className:'up',src:url(A,P),alt:'fly now'}),el('img',null,{className:'down',src:url(B,P),alt:''}));b.style.width=pct(A.w,640);b.style.height=pct(A.h,480);at(b,230,396);R.append(b);
      b.onclick=()=>{click();save();if(env.flyNow)env.flyNow();};}}};

  function act(bid){const r=ROOM[id];if(bid==='menu'){menu();return;}if(bid==='back'){if(id==='prefs'){if(came==='single')open('single');else if(came==='campaign')open('campaign',{view:false});else menu();}else if(r&&r.act&&r.act.back)r.act.back();else menu();return;}
    if(bid==='campaign'&&!(r&&r.act&&r.act.campaign)){open('campaign',{view:false});return;}
    if(r&&r.act&&r.act[bid])r.act[bid]();}
  return {open,close,menu,papers:(pl,list)=>newspapers(pl,list,0),get board(){return lastBoard;},get current(){return id;},get panel(){return panels[0]||null;},get viewer(){return PV;},act:b=>act(b)};}

const api={ROOMS,slot,singles,previewItems,KIND_OF,KINDS,ART,art,ours,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabRBRooms=api;
})(typeof window!=='undefined'?window:globalThis);
