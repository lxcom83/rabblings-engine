/* The original's own play screen, for the Classic setting: the frame picture with the 3D view in its window, the compass,
   the flasks, the gargoyle's eyes, the dragons, the body with what is worn and carried, the weight you can still carry, the
   message scroll and the command icons. Everything is drawn from the player's own files onto a 320x200 screen, shown at 4:3
   as the original's monitor showed it. Our own code; every place below was measured on screenshots of the originals running
   in DOSBox (matching each picture of the game's own .GR files against the screen).
   page.js keeps its names inside its own function, so it gives this file what it needs (see Classic's constructor). */
(function(root){
'use strict';
const Front=root.UWFront;
/* where things are on the screen, in the original's 320x200 pixels */
const LAYOUT={
  uw1:{bg:()=>'MAIN',pal:0,
    view:[52,19,172,112],                       /* the 3D window: left, top, width, height */
    lens:{cx:86,cy:57,fx:88.91,fy:73.41,tilt:1},   /* the centre of view and the focal lengths in the game's pixels, from the program (UW.EXE: half sizes 86 and 56, sideways
       x 25842 and ahead x 24996 of 32768, heights as they are; read from memory as it drew). Looking up or down it tilts the eye, 1/64 of a turn a press */
    compass:[112,131],                          /* COMPASS.GR 0-3, the rose turned by sixteenths; 4-19 the red point at north */
    eyes:[128,4],power:[4,139],
    body:[260,11],                              /* BODIES.GR: face + 5 for a woman */
    armour:{legs:[268,26],body:[262,22],hands:[261,42],feet:[266,66],head:[267,10]},
    flasks:{x:[248,284],y:125,glass:75,strips:[0,25],poison:50,
      top:[151,149,147,145,143,141,140,139,138,136,134,132]},   /* FLASKS.GR: twelve bands from the bottom up, red, blue, green when poisoned */
    icons:[['options',8,10,0],['talk',7,27,2],['get',6,47,4],['look',6,65,6],['fight',8,80,8],['use',8,99,10]],   /* LFTI.GR: dark, then lit */
    dragons:[[0,36,134],[1,36,145],[14,40,65],[18,228,134],[19,204,145],[32,224,65]],   /* DRAGONS.GR at rest */
    slots:{shoulder1:[245,13],shoulder2:[294,13],weapon:[242,34],shield:[296,34],ring1:[254,51],ring2:[285,51]},
    pack:{x:241,y:82,dx:19,dy:18,n:8},   /* measured again on DOSBox: the first column is at 241 (it was 242) */
    /* an open bag, as the original shows it (measured): INV.GR 6 over the pack's circles, the open bag's picture beside the body,
       and BUTTONS.GR 27 / 28 to scroll a row of four down / up when the bag holds more than eight */
    bag:{back:[6,235,80],pic:[241,64],more:[27,296,70],less:[28,306,70]},
    /* the rune bag's panel (PANELS.GR 1): the runes you have, four to a row (OBJECTS.GR 232-255), and the rune shelf under the
       window, where the runes picked lie, measured on the original's own screens */
    runes:{at:[236,7],x:244,y:12,dx:18,dy:15,shelf:[176,138,15],shelfBox:[174,136,47,18]},
    weight:[304,59,224],                        /* the stones still to carry, in the grey pebble: centre, top, colour */
    scroll:{x:15,y:169,w:288,lines:5,lh:6,font:'FONT5X6P',col:46,   /* measured on the original's own messages: five lines, six pixels apart, ink colour 46 */
      fill:[15,169,291,30,42],edges:[[0,11,169],[5,306,169]]},   /* the parchment: colour 42, SCRLEDGE.GR at each end */
    /* the map (BLNKMAP.BYT in palette 1), measured on the original's own map with a whole level marked seen: each square is
       3 x 3 pixels from (7, 4), north at the top; a floor is the parchment darkened 2 to 4 steps, water two blues, a wall a
       line in the solid square beside the floor, darkened 6 to 8 steps; the level's number after the word Level */
    map:{bg:'BLNKMAP',pal:1,x:7,y:4,s:3,water:[177,178],lava:[50,51],num:[286,5],close:[263,150,48,26],erase:[270,120,34,30]},
    /* the options (OPTBTNS.GR), laid over the command icons at (4, 10): each screen's picture, its buttons a row of 15 pixels
       from the top (dark picture, lit picture after it), the headers that say how things stand; the scroll lists the saves in green */
    opts:{at:[4,10],bx:1,by:2,dy:15,bw:31,bh:14,green:212,str:{none:161,prompt:168,ok:165,fail:164,title:null},
      main:{pic:1,rows:{0:'save',1:'restore',2:'music',3:'sound',4:'detail',5:'return',6:'quit'},lit:{0:7,1:9,2:11,3:13,4:15,5:17,6:19}},
      save:{pic:2,rows:{1:1,2:2,3:3,4:4,5:'cancel'},lit:{1:31,2:33,3:35,4:37,5:25}},
      restore:{pic:2,head:{pic:46,row:0},rows:{1:1,2:2,3:3,4:4,5:'cancel'},lit:{1:31,2:33,3:35,4:37,5:25}},
      music:{pic:4,head:{pic:[47,48],row:0},head2:{pic:51,row:1},rows:{2:'on',3:'off',4:'done'},lit:{2:21,3:23,4:27}},
      sound:{pic:4,head:{pic:[49,50],row:0},head2:{pic:52,row:1},rows:{2:'on',3:'off',4:'done'},lit:{2:21,3:23,4:27}},
      detail:{pic:5,head:{pic:[53,54,55,56],row:0,off:-1},   /* its header sits a pixel higher than the others' */
             rows:{2:0,3:1,4:2,5:3,6:'done'},lit:{2:39,3:41,4:43,5:45,6:29}},
      quit:{pic:3,rows:{2:'yes',3:'no'},lit:{2:58,3:60}}},
    inks:{6:212},
    /* talking: the original's conversation screen over the window, from CONVERSE.GR, every place measured on DOSBox screenshots
       of the original talking to Shak (level 2), pixel by pixel: the two scroll ends at (42, 48) and (42, 126), their dark middles
       painted over by the paper (colour 42) from (52, 51), 172 x 81, with SCRLEDGE 10 and 16 down its sides every 27 rows */
    talk:{names:[[0,43,0],[0,139,0]],frames:[[2,43,9],[2,195,9]],faces:[[45,11],[197,11]],trade:[[1,82,9],[1,139,9]],
      top:[3,42,48],bottom:[4,42,126],paper:[52,51,172,81,42],edges:[[10,52],[16,220]],text:{x:59,y:53,w:160,lines:13,lh:6,ink:46,me:38,pr:1,more:11,moreRows:11},nameInk:101,   /* [MORE] in white (11) on the twelfth row, under eleven of text (Biden, level 4, on DOSBox); a narrator's words (the script's print) in black (1): Judy on level 5 and the mute prisoner on level 3 */
     
      /* the trade places (measured): the four things in each box, and the cross beside each that turns white (colour 11) when
         the thing is part of the deal */
      wares:{them:[82,9],me:[139,9],at:[[9,2],[30,2],[9,20],[30,20]],plus:[[6,9],[48,9],[6,27],[48,27]],lit:11}},
    chain:[272,121,10,18],noTalk:156,
    /* the character panel (PANELS.GR 2) that the chain swaps for the body, measured on the original's own: the name, the class
       and level, the six values, then six skills at a time, scrolled one at a time by the two buttons under them */
    stats:{at:[236,7],font:'FONT5X6I',ink:1,sk:104,name:[277,14],rows:[21,28,35,42,49,56,63],left:242,skLeft:242,right:312,skills:[71,7,6],up:[263,111,13,10],down:[276,111,13,10]}},   /* noTalk: the game's line for talking to a thing */
  uw2:{bg:()=>4,pal:0,                          /* BYT.ARK picture 4 */
    view:[16,18,208,126],
    lens:{cx:104,cy:64.5,fx:101.45,fy:83.9,tilt:1},   /* from the program (UW2.EXE 0xDFD0: half sizes 104 and 64, sideways x 24382 and ahead x 24996 of 32768), as the first */
    compass:[94,148],eyes:[110,4],power:[113,151],
    needle:{4:[115,148],5:[108,148],6:[102,149],7:[96,151],8:[94,153],9:[93,154],10:[100,157],11:[107,158],12:[114,159],13:[122,158],14:[132,157],15:[136,154],16:[139,153],17:[136,151],18:[131,149],19:[123,148]},
    body:[258,8],
    armour:{legs:[266,23],body:[260,19],hands:[259,39],feet:[264,63],head:[265,7]},
    flasks:{x:[248,288],y:132,glass:75,strips:[0,25],poison:50,
      top:[158,156,154,152,150,148,147,146,145,143,141,139]},
    block:{pic:0,lit:1,x:243,y:171,cells:[['fight',0,0,26,14],['use',26,0,26,14],['get',52,0,25,14],['talk',0,15,26,14],['look',26,15,26,14],['options',52,15,25,14]]},   /* OPTB.GR: the six icons in one picture, lit in the other */
    dragons:[],
    slots:{shoulder1:[243,12],shoulder2:[292,12],weapon:[240,34],shield:[295,34],ring1:[253,51],ring2:[283,51]},
    pack:{x:239,y:81,dx:19,dy:18,n:8},   /* measured on DOSBox: 239, 258, 277 across, 81 and 99 down */
    weight:[304,56,136],
    scroll:{x:16,y:169,w:204,lines:5,lh:6,font:'FONT5X6P',col:118,   /* measured on the original's messages, as the first game's */
      fill:[16,169,208,30,113],edges:[[0,12,169],[5,224,169]]},
    /* the second game's options take the place of the body panel (OPTBTNS.GR 3-7 at (236, 5), seven rows of 16 pixels); a lit
       button is the same rows of the lit picture (8-12); the headers that change are strips of 13, 14 and 15 (measured) */
    opts:{at:[236,5],bx:0,by:2,dy:16,bw:80,bh:16,green:72,str:{none:175,prompt:183,ok:179,fail:178,title:288},
      main:{pic:3,litPic:8,rows:{0:'save',1:'restore',2:'music',3:'sound',4:'detail',5:'quit',6:'return'}},
      save:{pic:6,litPic:11,rows:{1:1,2:2,3:3,4:4,5:'cancel'}},
      restore:{pic:6,litPic:11,head:{pic:14,strip:1,row:0},rows:{1:1,2:2,3:3,4:4,5:'cancel'}},
      music:{pic:7,litPic:12,head:{pic:15,strip:[1,0],row:0},rows:{2:'on',3:'off',4:'done'}},
      sound:{pic:7,litPic:12,head:{pic:15,strip:[3,2],row:0},head2:{pic:14,strip:2,row:1},rows:{2:'on',3:'off',4:'done'}},
      detail:{pic:4,litPic:9,head:{pic:13,strip:[0,1,2,3],row:0},rows:{2:0,3:1,4:2,5:3,6:'done'}},
      quit:{pic:5,litPic:10,rows:{2:'yes',3:'no'}}},
    inks:{6:72},
    /* talking: BYT.ARK picture 2 is the second game's conversation screen; every place measured on DOSBox talking to Julia in the
       castle: the portraits, the talker's name set in from the left of its box and yours to the right of the top one, the text */
    talk:{bg:2,region:[0,0,236,200],faces:[[2,3],[168,3]],name:[[71,70,'l'],[164,2,'r']],text:{x:24,y:81,w:193,lines:13,lh:6,ink:117,first:118,me:104,pr:1,more:18},nameInk:199,   /* inks measured: the talker's first words 118, later ones 117, yours 104, a narrator's 1, [MORE] 18 */
      
      paper:[17,79,206,81,113],edges:[[10,17],[16,219]],more:[[236,160,84,40],[314,0,6,160]],scroll:{x:8,w:296,fill:[8,169,304,30,113],edges:[[0,4,169],[5,312,169]]},   /* the paper laid over the picture's, with its rolling sides, as the first game's */
      /* six trade places a side (two across, three down); the original draws every cross, black (colour 1), or a shaded red one (33, with 35 and 36, as litShape)
         when the thing beside it is in the deal; the crosses and the things' places measured on DOSBox bartering with Rogwump
         in the sewers (his six things and three of ours put out: each thing's picture sits a row lower than the first pass had it, at y 13, 31, 49) */
      wares:{them:[0,0],me:[49,0],at:[[75,13],[94,13],[75,31],[94,31],[75,49],[94,49]],plus:[[71,20],[113,20],[71,38],[113,38],[71,56],[113,56]],shape:[[0,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1],[0,2]],dark:1,lit:33,litShape:[[0,-1,36],[-1,0,35],[0,0,33],[1,0,35],[-1,1,33],[0,1,33],[1,1,33],[0,2,33]]}},
    /* the rune bag, an open bag and the map, measured on DOSBox with a save given things (the record count + 1 at 0x37E, as the
       first game's at 0xD3): runes every 18 across and 15 down from (241, 11), the shelf from (179, 149) every 14, the bag's pieces */
    runes:{at:[235,7],x:241,y:11,dx:18,dy:15,shelf:[179,149,14],shelfBox:[174,147,49,18]},   /* runes' places measured on DOSBox (a save given a rune bag) */
    bag:{back:[6,238,77],pic:[239,61],more:[27,294,66],less:[28,304,66]},   /* measured on DOSBox with a sack of eleven things */
    /* the second game's pin is a small orange head (251, 252) with its blue-grey needle (250) slanting down to the right, the same
       whichever way you face; its notes in colour 78, and it marks no doors: measured on its castle map, standing in two places */
    map:{bg:0,pal:1,x:7,y:4,s:3,ink:78,noDoors:true,   /* water in three blues (177-179) */
      pin:[[0,-4,251],[-1,-3,251],[0,-3,251],[1,-3,252],[0,-2,252],[5,-3,250],[6,-3,250],[4,-2,250],[5,-2,250],[6,-2,250],[2,-1,250],[3,-1,250],[4,-1,250],[5,-1,250],[6,-1,250],[2,0,250],[3,0,250]],water:[177,178,179],lava:[50,51],num:[279,9],close:[255,142,48,24],erase:[263,108,32,28]},
    stats:{at:[235,7],font:'FONT5X6I',ink:196,sk:201,name:[275,10],rows:[17,24,31,38,45,52,59],left:240,skLeft:240,right:309,skills:[67,7,6],up:[257,107,13,12],down:[272,107,13,12],points:'SKILL PT'},   /* measured as the first game's; the skill list starts with the skill points */
    chain:[272,119,15,32],noTalk:170},
};
/* the original's own pointer (CURSORS.GR), drawn by the game, centred on the mouse: in the 3D window one of nine pictures by where it
   is (a column and a row of the window; measured on DOSBox by moving the mouse across it), elsewhere the cross (0), on the map the quill (12) */
LAYOUT.uw1.cursor={cols:[109,168],rows:[88,110],map:12};
LAYOUT.uw2.cursor={cols:[85,156],rows:[93,120],map:12};
LAYOUT.uw1.needle={4:[136,131],5:[128,133],6:[120,134],7:[116,137],8:[112,141],9:[112,145],10:[116,147],11:[124,150],12:[136,152],13:[144,150],14:[156,147],15:[160,145],16:[160,141],17:[156,137],18:[152,134],19:[144,133]};   /* the red point for each sixteenth */
const MODES=['talk','get','look','fight','use'];

class Classic{
  /* page gives: G, R, game(), view, act(hit,mode), target(nx,ny), show(panel), menu(), onClick hooks */
  constructor(page){this.page=page;this.on=false;this.mode=null;this.lines=[];this.hand=null;
    const c=this.cv=document.createElement('canvas');c.id='classic';c.width=320;c.height=200;c.hidden=true;
    c.style.cssText='position:fixed;left:0;top:0;z-index:0;image-rendering:pixelated;touch-action:none';
    document.body.insertBefore(c,document.getElementById('view'));
    this.ctx=c.getContext('2d');this.img=this.ctx.createImageData(320,200);
    c.addEventListener('pointerdown',e=>{const had=this.hand;this.down(e);if(this.G&&!this.G.uw2&&!had&&this.hand&&e.button===0)this.pend1=this.at(e);});c.addEventListener('pointermove',e=>{this.hover=this.at(e);this.pendMove(e);});c.addEventListener('pointerup',e=>this.pendUp(e));c.addEventListener('contextmenu',e=>e.preventDefault());
    addEventListener('resize',()=>{if(this.on)this.layout();});
    /* the pointer: its own canvas over everything, so it shows over the 3D window too; the system pointer is hidden over the screen */
    const k=this.cur=document.createElement('canvas');k.width=320;k.height=200;k.hidden=true;k.style.cssText='position:fixed;left:0;top:0;z-index:60;image-rendering:pixelated;pointer-events:none';document.body.appendChild(k);
    this.curCtx=k.getContext('2d');this.curImg=this.curCtx.createImageData(320,200);
    const st=document.createElement('style');st.textContent='body.uwclassic #classic,body.uwclassic #view,body.uwclassic #view canvas{cursor:none!important}body.uwclassic #held{display:none!important}';   /* ours' "Use key on..." box over the window is not in Classic (the scroll says it), and it would catch the click meant for the door */document.head.appendChild(st);
    addEventListener('pointermove',e=>{if(!this.on||!this.box)return;const b=this.box;this.ms={x:Math.floor((e.clientX-b.x)/b.w*320),y:Math.floor((e.clientY-b.y)/b.h*200)};});}
  /* which of the original's pointers: the thing in the hand, the map's quill, the nine in the 3D window, or the cross */
  cursorPic(){const L=this.L,C=L.cursor,m=this.ms;if(!C||!m)return null;const O=this.G.gr('OBJECTS'),P=this.G.gr('CURSORS');
    if(this.hand)return O[this.hand.id];if(this.mapView)return P[C.map];
    const g=this.page.game&&this.page.game();if(!this.G.uw2&&g&&g.holding&&O[g.holding.id])return O[g.holding.id];
    if(g&&g.aiming)return P[g.markKind&&g.markKind(g.aiming.spell)==='creature'?(this.G.uw2?10:11):9];   /* the first game's Smite Undead: the red X (CURSORS.GR 11, DOSBox) */   /* the second game's Smite Undead: the blue-white cross (DOSBox) */   /* a spell or wand waiting for its mark: the red target ring (DOSBox: Magic Arrow cast, and its wand used) */   /* "Use key on what?": the first game's pointer is the key until it is used (DOSBox) */
    /* with Get, Look or Use lit the first game's pointer is the red cross everywhere: window, scroll, body panel and icons (DOSBox, levels 1 and 7) */
    if(!this.G.uw2&&!this.talkOn&&!this.opt&&['get','look','use'].includes(this.mode))return P[11];
    const [vx,vy,vw,vh]=L.view;if(!this.talkOn&&!this.opt&&m.x>=vx&&m.x<vx+vw&&m.y>=vy&&m.y<vy+vh){
      const c=m.x<C.cols[0]?0:m.x<C.cols[1]?1:2,r=m.y<C.rows[0]?0:m.y<C.rows[1]?1:2;return P[[[7,1,8],[5,0,6],[3,2,4]][r][c]];}
    return P[0];}
  drawCursor(){const k=this.cur;if(!k||!this.on)return;const b=this.box;if(b)Object.assign(k.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px'});k.hidden=false;
    const d=this.curImg.data;d.fill(0);const p=this.cursorPic(),m=this.ms,pal=this.S.pal;
    if(p&&m&&m.x>=0&&m.y>=0&&m.x<320&&m.y<200){const x0=m.x-(p.w>>1)+1,y0=m.y-(p.h>>1);for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){const v=p.px[j*p.w+i];if(!v)continue;const X=x0+i,Y=y0+j;if(X<0||Y<0||X>=320||Y>=200)continue;const o=(Y*320+X)*4;d[o]=pal[v*3];d[o+1]=pal[v*3+1];d[o+2]=pal[v*3+2];d[o+3]=255;}}
    this.curCtx.putImageData(this.curImg,0,0);}
  use(G,R){this.G=G;this.R=R;this.L=LAYOUT[G.uw2?'uw2':'uw1']||null;this.S=new Front.Screen();this.S.pal=this.L&&G.pals[this.L.pal]||G.pal;this.font={};this.lines=[];this.mode=null;}
  F(n){if(!(n in this.font)){const f=this.G.files.get('DATA/'+n+'.SYS');this.font[n]=f?root.UWCuts.readFont(f):null;}return this.font[n];}
  /* turn the original's screen on or off */
  set(on){on=!!on&&!!this.L;if(on===this.on&&!on)return;this.on=on;this.cv.hidden=!on;if(this.cur)this.cur.hidden=true;document.body.classList.toggle('uwclassic',on);
    if(!on){const V=this.page.view();if(V){V.win=null;V.size();}if(this.onLayout)this.onLayout(null);this.drop();return;}this.layout();}
  /* a 4:3 box in the middle of the page, black round it, and the 3D view laid over the original's window */
  /* look: both originals slide the picture at most 36 of their pixels up or down (measured), as a share of the focal length */
  layout(){const W=innerWidth,H=innerHeight;let w=W,h=Math.round(W*3/4);if(h>H){h=H;w=Math.round(H*4/3);}const x=(W-w)>>1,y=(H-h)>>1;this.box={x,y,w,h};
    Object.assign(this.cv.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    const [vx,vy,vw,vh]=this.L.view,sx=w/320,sy=h/200,X=Math.round(x+vx*sx),Y=Math.round(y+vy*sy);
    this.win={x:X,y:Y,w:Math.round(x+(vx+vw)*sx)-X,h:Math.round(y+(vy+vh)*sy)-Y,lens:{cx:this.L.lens.cx/vw,cy:this.L.lens.cy/vh,fx:this.L.lens.fx/vw,fy:this.L.lens.fy/vh,look:36/this.L.lens.fy,tilt:this.L.lens.tilt},px:[sx,sy],dots:[vw,vh]};const V=this.page.view();if(V){V.win=this.win;V.size();}if(this.onLayout)this.onLayout(this.win);this.pointer();}
  /* the message scroll keeps the last lines */
  /* a line may start with the game's colour mark (\6 green, as "Save Game Succeeded."), which colours it as the original does */
  msg(t){const F=this.F(this.L.scroll.font);if(!F)return;for(const s of String(t).split('\n')){const m=/^\\(\d)/.exec(s),c=m&&this.L.inks?this.L.inks[m[1]]:undefined;for(const l of F.wrap(s.replace(/\\\w/g,'').trim(),this.L.scroll.w))this.lines.push(c===undefined?l:{s:l,c});}while(this.lines.length>this.L.scroll.lines){this.lines.shift();this.roll=(this.roll|0)+1;}}   /* the rolled ends turn a step for each line scrolled off (measured) */
  /* ---------- drawing ---------- */
  /* ---------- the map, which fills the whole screen as in the original ---------- */
  mapOpen(){if(!this.L.map)return false;this.mapView=true;this.mapSeed=(Math.random()*4294967296)>>>0;this.hide3d(true);return true;}
  mapClose(){if(!this.mapView)return;this.mapView=false;this.hide3d(false);if(!this.G.uw2)this.lines=[];}   /* the first game's scroll is empty when the map is closed (DOSBox: the map used from the shoulder, then Escape) */
  hide3d(h){const V=this.page.view();if(V&&V.V&&V.V.canvas)V.V.canvas.style.visibility=h?'hidden':'';const a=document.getElementById('arm');if(a)a.style.visibility=h?'hidden':'';}
  drawMap(g){const G=this.G,M=this.L.map,S=this.S,L=g.L,P=g.P,seen=P.seen[g.no]||{},bg=G.bitmap(M.bg);S.pal=G.pals[M.pal]||G.pal;S.bitmap(bg);if(!L)return;
    const B=bg.px,X=x=>M.x+x*M.s,Y=y=>M.y+(63-y)*M.s,seed=this.mapSeed|0,r=(k)=>{let h=((k^seed)*2654435761)>>>0;h^=h>>>15;h=(h*2246822519)>>>0;h^=h>>>13;return h%3;};
    /* the original's dither is drawn afresh, at random, each time the map is opened (two openings on DOSBox differ); measured on
       a whole level: a floor dot is the parchment + 2, 3 or 4, evenly; a wall dot + 5 to 7, the colours 63 and 65 never used (64 or 66) */
    const open=(x,y)=>{if(x<0||y<0||x>63||y>63)return false;const t=L.tiles[y*64+x];return !!(t&&t.type&&seen[y*64+x]);};
    const put=(px,py,v)=>{if(px>=0&&px<320&&py>=0&&py<200)S.px[py*320+px]=v;};
    const shade=(px,py,k)=>{if(k<5)return put(px,py,Math.min(255,B[py*320+px]+k+r(py*320+px)));let v=B[py*320+px]+5+r(py*320+px);if(v===63)v=64;else if(v===65)v=r(py*320+px+7)&1?66:64;put(px,py,Math.min(255,v));};
    /* the floor of each seen square, in the shape of its square (diagonals are half squares) */
    const half={2:(i,j)=>i+j>=2,3:(i,j)=>j>=i,4:(i,j)=>i>=j,5:(i,j)=>i+j<=2};   /* the open half: 2 south-east, 3 south-west, 4 north-east, 5 north-west (j counts down from the north) */
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){if(!open(x,y))continue;const t=L.tiles[y*64+x],lq=g.liquid(x+.5,y+.5),inn=half[t.type];
      for(let j=0;j<3;j++)for(let i=0;i<3;i++){if(inn&&!inn(i,j))continue;const px=X(x)+i,py=Y(y)+j;if(lq==='water')put(px,py,M.water[r(py*320+px)%M.water.length]);else if(lq==='lava')put(px,py,M.lava[r(py*320+px)&1]);else shade(px,py,2);}}
    /* walls: a line in the solid square next to a floor */
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){if(!open(x,y))continue;const t=L.tiles[y*64+x],X0=X(x),Y0=Y(y),solid=(i,j)=>{const n=L.tiles[(y+j)*64+x+i];return !n||!n.type;};
      if(solid(0,1)&&![2,3].includes(t.type))for(let i=0;i<3;i++)shade(X0+i,Y0-1,6);
      if(solid(0,-1)&&![4,5].includes(t.type))for(let i=0;i<3;i++)shade(X0+i,Y0+3,6);
      if(solid(1,0)&&![3,5].includes(t.type))for(let j=0;j<3;j++)shade(X0+3,Y0+j,6);
      if(solid(-1,0)&&![2,4].includes(t.type))for(let j=0;j<3;j++)shade(X0-1,Y0+j,6);
      if(half[t.type])for(let k=0;k<3;k++)shade(X0+k,Y0+(t.type===2||t.type===5?2-k:k),6);}
    /* doors: a dark mark across the doorway */
    if(!M.noDoors)for(let y=0;y<64;y++)for(let x=0;x<64;x++){if(!open(x,y))continue;const t=L.tiles[y*64+x],d=t.list.find(o=>o.id>=320&&o.id<336&&((o.id&7)!==7||o.found||o.id>=328));if(!d)continue;
      for(let k=0;k<3;k++)d.heading&2?put(X(x)+1,Y(y)+k,44):put(X(x)+k,Y(y)+1,44);}
    /* the notes written on the map (kept in the player's notes, in a 768-wide square) */
    const F=this.F('FONT4X5P');if(F)for(const n of P.notes[g.no]||[])S.text(F,n[2],Math.round(M.x+n[0]/768*192),Math.round(M.y+n[1]/768*192)-5,M.ink||45);
    /* you: the yellow pin on your square */
    const tx=Math.floor(P.x),ty=Math.floor(P.y),cx=X(tx),fy=Y(ty)+1;(M.pin||[[0,-4,18],[-1,-3,18],[0,-3,20],[1,-3,22],[0,-2,22],[0,-1,100],[0,0,102]]).forEach(([i,j,v])=>put(cx+i,fy+j,v));
    const FB=this.F('FONTBIG');if(FB)S.text(FB,String(g.no+1),M.num[0],M.num[1],45);}
  mapClick(g,x,y,right){const M=this.L.map,hit=(a)=>x>=a[0]&&x<a[0]+a[2]&&y>=a[1]&&y<a[1]+a[3];
    if(hit(M.close)||right){this.page.close();return;}if(hit(M.erase)){this.erasing=!this.erasing;return;}
    if(x>=M.x&&x<M.x+192&&y>=M.y&&y<M.y+192){const X=(x-M.x)/192*768,Y=(y-M.y)/192*768;if(this.erasing){const N=g.P.notes[g.no]||[],i=N.findIndex(n=>Math.abs(n[1]-6-Y)<16&&X>n[0]-8&&X<n[0]+n[2].length*14);if(i>=0)N.splice(i,1);this.erasing=false;return;}if(this.page.note)this.page.note(X,Y);}}
  /* ---------- talking ---------- */
  talkStart(C){this.talkOn=true;this.paperRoll=0;this.gone=0;if(this.L.talk.text.first!==undefined)this.roll=(this.roll|0)+1;this.rowsAll=0;this.faceNow=undefined;this.nameNow=null;this.lastKind=null;this.saidAny=false;this.moreOn=false;this.say=[];this.menu=null;this.asking=null;this.who=C;this.tbox=[];this.tsel=[];this.hide3d(true);}
  talkEnd(){if(!this.talkOn)return;this.talkOn=false;this.roll=(this.roll|0)+2;this.tbox=[];this.tsel=[];this.menu=null;this.asking=null;this.hide3d(false);this.lines=[];}
  /* the talk's paper, as the original's (measured on DOSBox over Lord British's speech): it shows the last 13 rows (12 and [MORE] while waiting); a talker's words
     ending in the script's \\m mark stop there with [MORE] on the 13th row until a key or click, and a blank row follows them */
  talkRows(t,kind){const T=this.L.talk.text,F=this.F(this.L.scroll.font);if(!F)return [];const out=[];
    const c=kind==='me'?T.me:kind==='pr'?(T.pr??T.ink):(T.first!==undefined&&!this.saidAny?T.first:T.ink);
    /* a row after a new line keeps its leading space, as the original's (Judy on level 5: ' "Tom?" she says') */const parts=String(t).replace(/\\\w/g,'').split('\n');parts.forEach((s,k)=>{const w=F.wrap(s.trimEnd(),T.w);if(!w.length&&k&&T.first!==undefined)out.push({s:'',c});for(const l of w)out.push({s:l,c});});if(!out.length&&T.first!==undefined)out.push({s:'',c});return out;}   /* and words with nothing in them (the Talorids' lone \\m after "My, how formal!") a blank row before the [MORE] */   /* the second game: a new line with nothing after it is a blank row (the Talorids' "That would be most ekzellent." ends so, DOSBox) */
  talkBlank(){this.say.push({s:'',c:0});this.rowsAll=(this.rowsAll|0)+1;this.trim();}
  /* the paper's sides roll a step for each row gone past the top of the paper (13 rows, or 12 and [MORE]; measured over a whole speech) */
  trim(){const T=this.L.talk.text;this.rowsAll=(this.rowsAll|0);while(this.say.length>T.lines||(this.say.length&&this.rowsAll-this.say.length<(this.gone|0)))this.say.shift();}
  roll6(){const T=this.L.talk.text;return Math.max(0,(this.rowsAll|0)-Math.min(this.say.length,this.moreOn?(T.moreRows||T.lines-1):T.lines));}   /* rows that have gone past the top of what is shown */
  talkLine(t,kind){if(kind===true)kind='me';else if(!kind)kind='say';for(const r of this.talkRows(t,kind)){this.say.push(r);this.rowsAll=(this.rowsAll|0)+1;}if(kind==='say')this.saidAny=true;this.lastKind=kind;if(this.who){this.faceNow=this.who.face;this.nameNow=this.who.name;}   /* the portrait and name stay the speaker's of the words on the paper, behind a [MORE] too */
    this.trim();}
  /* [MORE] on the paper's last row; any key or click goes on */
  talkMore(go){const T=this.L.talk.text;this.moreOn=true;
    /* the second game: each [MORE] takes one more row off the top of the paper, full or not (DOSBox: the Talorids' dialogue on level 32 lost
       its first row at the first [MORE] with only seven written, two at the second, three at the third; Rawstag's greeting went at his) */
    if(T.first!==undefined){this.gone=(this.gone|0)+1;this.trim();}this.lines=[];this.menu={list:[],pick:()=>{this.menu=null;this.moreOn=false;go();}};}
  /* the answers are listed on the message scroll, numbered, as the original does */
  talkMenu(list,pick){const two=this.L.talk.text.first!==undefined;this.menu={list,pick:two?i=>{this.roll=(this.roll|0)+1;pick(i);}:pick};this.roll=(this.roll|0)+(two?1:2);
    /* the second game turns the ends one step as the answers go up and one as they are taken down (and one as a talk opens): measured on DOSBox
       over the goblin armorer's, Rawstag's and the Talorids' talks; a [MORE] alone turns nothing */   /* each new set of answers turns the scroll's rolled ends two steps (SCRLEDGE 0-4, 5-9), as seen on DOSBox */
    /* a long answer runs on to the next row from the scroll's left edge, as the original's (seen with Nell) */
    const sc=this.talkOn&&this.L.talk.scroll?Object.assign({},this.L.scroll,this.L.talk.scroll):this.L.scroll,F=this.F(sc.font);this.lines=[];this.menuRows=[];
    list.forEach((m,i)=>{const t=(i+1)+'. '+String(m).replace(/\\\w/g,'').trim(),rows=F?F.wrap(t,sc.w):[t];for(const r of rows){this.lines.push(r);this.menuRows.push(i);}});this.asking=null;}
  talkAsk(go){this.asking={text:'',go};this.menu=null;this.lines=[];}
  talkWait(go,quiet){this.menu={list:[],pick:()=>{this.menu=null;go();}};this.lines=quiet?[]:['[MORE]'];}
  /* the original fades the screen to black at the end of a talk (about half a second), then the game comes back */
  fadeOut(done){const t0=performance.now(),cv=this.cv,step=t=>{const k=Math.min(1,(t-t0)/450);cv.style.filter='brightness('+(1-k)+')';if(k<1)requestAnimationFrame(step);else{cv.style.filter='';done();}};requestAnimationFrame(step);}
  drawTalk(g){const T=this.L.talk;if(T.bg!==undefined)return this.drawTalk2(g);const S=this.S,gr=n=>this.G.gr(n),C=this.who,P=g.P,cv=gr('CONVERSE'),F=this.F(this.L.scroll.font);
    /* the original blacks out (colour 1) the strip the names and trade boxes stand in, and the window, before drawing them */
    {const [vx,vy,vw,vh]=this.L.view;for(let j=0;j<47;j++)S.px.fill(1,j*320+42,j*320+233);for(let j=vy;j<vy+vh;j++)S.px.fill(1,j*320+vx,j*320+vx+vw);}
    for(const [i,x,y] of [...T.names,...T.frames,...T.trade])S.blit(cv[i],x,y);S.blit(cv[T.top[0]],T.top[1],T.top[2]);S.blit(cv[T.bottom[0]],T.bottom[1],T.bottom[2]);
    {const [x,y,w,h,c]=T.paper;for(let j=y;j<y+h;j++)S.px.fill(c,j*320+x,j*320+x+w);}
    for(const [i,x] of T.edges)for(let k=0;k<3;k++)S.blit(gr('SCRLEDGE')[i+this.roll6()%6],x,T.paper[1]+k*27);   /* the paper's sides roll a step (of six) for each line that scrolls off its top, as the original's */
    if(C){const w=(this.faceNow!==undefined?this.faceNow:C.face)||C.npc&&C.npc.npc&&C.npc.npc.whoami,ch=gr('CHARHEAD'),p=w&&ch[w-1]||C.npc&&gr('GENHEAD')[C.npc.id-64];if(p)S.blit(p,T.faces[0][0],T.faces[0][1]);
      const me=gr('HEADS')[P.face+(P.female?5:0)];if(me)S.blit(me,T.faces[1][0],T.faces[1][1]);
      if(F){const nm=s=>{s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);};/* the talker's name as the game writes it: the level 3 prisoner is "prisoner" in the original (DOSBox) */S.text(F,String(this.nameNow||C.name||''),T.names[0][1]+5,T.names[0][2]+2,T.nameInk);S.text(F,nm(P.name),T.names[1][1]+5,T.names[1][2]+2,T.nameInk);}}   /* set in 5 from the left of each bar, as the original's */
    this.drawWares(g);
    if(F){const rows=this.moreOn?this.say.slice(-(T.text.moreRows||T.text.lines-1)):this.say;rows.forEach((l,i)=>S.text(F,l.s,T.text.x,T.text.y+i*T.text.lh,l.c));if(this.moreOn)S.text(F,'[MORE]',T.text.x,T.text.y+rows.length*T.text.lh,T.text.more??T.text.me);}
    if(this.asking)this.lines=['>'+this.asking.text+'_'];}
  /* the trade places while bartering: the talker's things on the left, what you have put out on the right; a white cross
     beside the ones in the deal, as the original */
  drawWares(g){const W=this.L.talk.wares,C=g.conv||this.who;if(!W||!C)return;   /* (the talk may be over, waiting for a key) */const S=this.S,O=this.G.gr('OBJECTS');
    /* things traded away leave your box; the rest stay there (also after the bartering stops, as the original's) and go back
       to the pack when the talk ends; the talker's things are only out while bartering */
    this.tbox=(this.tbox||[]).map(o=>o&&g.has(o)?o:null);this.tsel=(this.tsel||[]).filter(o=>this.tbox.includes(o));   /* (your box by place: a place can stand empty) */if(C.barter)C.mine=this.tsel.slice();   /* the crosses on your side are the deal's offer */
    const n=W.at.length,shape=W.shape||[[0,0],[1,0],[-1,0],[0,1],[0,-1]],cross=(b,i,c)=>{const px=b[0]+W.plus[i][0],py=b[1]+W.plus[i][1];for(const [dx,dy,k] of (c===W.lit&&W.litShape)||shape)S.px[(py+dy)*320+px+dx]=k===undefined?c:k;};
    const box=(b,list,pick)=>{if(W.dark!==undefined)for(let i=0;i<n;i++)cross(b,i,W.dark);list.slice(0,n).forEach((o,i)=>{if(!o||o===this.hand)return;S.blit(O[o.id],b[0]+W.at[i][0],b[1]+W.at[i][1]);if(pick.includes(o))cross(b,i,W.lit);});};
    box(W.them,C.barter?C.wares():[],C.theirs);box(W.me,this.tbox,this.tsel);}
  /* a click on a trade place: the talker's things go in or out of the deal; on yours, the thing in the hand is put out (and is in
     the deal at once), or one put out goes in or out of it; a right click takes it back into the hand */
  waresClick(g,x,y,right){const W=this.L.talk&&this.L.talk.wares,C=g.conv;if(!W||!C)return false;
    const at=(b)=>{for(let i=0;i<W.at.length;i++){const px=b[0]+W.at[i][0],py=b[1]+W.at[i][1];if(x>=px-2&&x<px+18&&y>=py-1&&y<py+17)return i;}return -1;};
    const tog=(l,o)=>{const k=l.indexOf(o);if(k>=0)l.splice(k,1);else l.push(o);};
    let i=C.barter?at(W.them):-1;if(i>=0){const o=C.wares()[i];if(o)tog(C.theirs,o);return true;}
    i=at(W.me);if(i<0)return false;const T=this.tbox||(this.tbox=[]),h=this.hand;
    const L=this.tsel||(this.tsel=[]);
    /* a thing put out goes to the place it is dropped on (seen on DOSBox: Shak's meat dropped on the lower left place lies there), or
       the first free place if that one is taken */
    if(h){if(g.has(h)&&!T.includes(h)){let k=T[i]?-1:i;if(k<0)for(let j=0;j<W.at.length;j++)if(!T[j]){k=j;break;}if(k>=0){T[k]=h;if(!L.includes(h))L.push(h);this.drop();}}return true;}
    const o=T[i];if(!o)return true;if(right){T[i]=null;L.splice(L.indexOf(o)>>>0,L.includes(o)?1:0);this.take(o);}else tog(L,o);return true;}
  drawTalk2(g){const S=this.S,T=this.L.talk,gr=n=>this.G.gr(n),C=this.who,P=g.P,F=this.F(this.L.scroll.font),bg=this.G.bitmap(T.bg),[rx,ry,rw,rh]=T.region;
    if(bg)for(const [rx,ry,rw,rh] of [T.region,...(T.more||[])])for(let y=ry;y<ry+rh;y++)S.px.set(bg.px.subarray(y*320+rx,y*320+rx+rw),y*320+rx);
    if(T.paper){const [x,y,w,h,c]=T.paper;for(let j=y;j<y+h;j++)S.px.fill(c,j*320+x,j*320+x+w);for(const [i,ex] of T.edges)for(let k=0;k<3;k++)S.blit(gr('SCRLEDGE')[i+this.roll6()%6],ex,y+k*27);}
    if(C){const w=(this.faceNow!==undefined?this.faceNow:C.face)||C.npc&&C.npc.npc&&C.npc.npc.whoami,ch=gr('CHARHEAD'),p=w&&ch[w-1]||C.npc&&gr('GHED')[C.npc.id-64];if(p)S.blit(p,T.faces[0][0],T.faces[0][1]);
      const me=gr('HEADS')[P.face+(P.female?5:0)];if(me)S.blit(me,T.faces[1][0],T.faces[1][1]);
      if(F){const nm=s=>{s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);};S.text(F,String(this.nameNow||C.name||''),T.name[0][0],T.name[0][1],T.nameInk,T.name[0][2]);   /* the talker's name as the game writes it, in the second game too: "goblin armorer" in the prison tower (DOSBox) */S.text(F,nm(P.name),T.name[1][0],T.name[1][1],T.nameInk,T.name[1][2]);}}
    this.drawWares(g);if(F){const rows=this.moreOn?this.say.slice(-(T.text.moreRows||T.text.lines-1)):this.say;rows.forEach((l,i)=>S.text(F,l.s,T.text.x,T.text.y+i*T.text.lh,l.c));if(this.moreOn)S.text(F,'[MORE]',T.text.x,T.text.y+rows.length*T.text.lh,T.text.more??T.text.me);}if(this.asking)this.lines=['>'+this.asking.text+'_'];}
  talkClick(x,y){const sc=this.L.scroll;if(this.menu&&!this.menu.list.length){this.menu.pick();return;}   /* waiting: any click goes on */
    if(this.menu&&y>=sc.y&&y<sc.y+sc.lines*sc.lh){const r=Math.floor((y-sc.y)/sc.lh),i=this.menuRows?this.menuRows[r]:r;if(i!==undefined&&i<this.menu.list.length)this.menu.pick(i);}}
  talkKey(e){if(!this.talkOn)return false;if(this.asking){const A=this.asking;if(e.key==='Enter'){this.asking=null;this.lines=[];A.go(A.text);}else if(e.key==='Backspace')A.text=A.text.slice(0,-1);else if(e.key.length===1&&A.text.length<30)A.text+=e.key;return true;}
    if(this.menu){const n=/^[1-9]$/.exec(e.key);if(!this.menu.list.length&&(e.key.length===1||e.key==='Enter'||e.key==='Escape')){this.menu.pick();return true;}if(n&&+e.key<=this.menu.list.length){this.menu.pick(+e.key-1);return true;}}return false;}
  frame(){if(!this.on)return;const g=this.page.game();if(!g||!g.P)return;
    if(this.mapView){this.drawMap(g);this.S.rgba(this.img.data);this.ctx.putImageData(this.img,0,0);this.drawCursor();return;}const G=this.G,L=this.L,S=this.S,P=g.P,gr=n=>G.gr(n);
    S.pal=G.pals[L.pal]||G.pal;S.bitmap(G.bitmap(L.bg()));
    const [vx,vy,vw,vh]=L.view;for(let y=vy;y<vy+vh;y++)S.px.fill(0,y*320+vx,y*320+vx+vw);
    for(const [i,x,y] of L.dragons)S.blit(gr('DRAGONS')[i],x,y);
    /* compass: the rose for the sixteenth you face, and the red point toward north */
    const h16=Math.round(((P.yaw%(Math.PI*2))+Math.PI*2)%(Math.PI*2)/(Math.PI/8))&15,C=gr('COMPASS');S.blit(C[h16&3],L.compass[0],L.compass[1]);const nd=L.needle[4+h16];if(nd)S.blit(C[4+h16],nd[0],nd[1]);
    S.blit(gr('EYES')[0],L.eyes[0],L.eyes[1]);S.blit(gr('POWER')[0],L.power[0],L.power[1]);
    this.drawFlasks(P);
    /* the body, what it wears, and the pack */
    {const Ru=L.runes,O=gr('OBJECTS');if(Ru)(P.shelf||[]).slice(0,3).forEach((r,i)=>S.blit(O[232+root.UWRules.RUNES.indexOf(r)],Ru.shelf[0]+i*Ru.shelf[2],Ru.shelf[1]));}
    if(this.panel==='stats')this.drawStats(g,P);else if(this.panel==='runes')this.drawRunes(P);else{
    const B=gr('BODIES')[P.face+(P.female?5:0)];S.blit(B,L.body[0],L.body[1]);const A=gr(P.female?'ARMOR_F':'ARMOR_M')||[];
    for(const s of ['legs','body','hands','feet','head']){const o=P.wear[s];if(!o||o.id<32)continue;const q=Math.min(3,Math.floor((o.quality|0)/16)),i=o.id<0x2f?(o.id-0x20)+15*q:o.id-0x2f+60,at=L.armour[s];S.blit(A[i],at[0],at[1]);}
    const O=gr('OBJECTS'),pic=o=>O[o.id];
    for(const s in L.slots){const o=P.wear[this.side(s,P)];if(o&&o!==this.hand)S.blit(pic(o),L.slots[s][0],L.slots[s][1]);}
    const pk=L.pack,list=this.packList(g),bx=this.box3();if(bx&&L.bag){const Bg=L.bag,BT=gr('BUTTONS');S.blit(gr('INV')[Bg.back[0]],Bg.back[1],Bg.back[2]);S.blit(O[this.openPic(bx)],Bg.pic[0],Bg.pic[1]);
      const all=this.bagAll(g);if(this.top+pk.n<all.length)S.blit(BT[Bg.more[0]],Bg.more[1],Bg.more[2]);if(this.top>0)S.blit(BT[Bg.less[0]],Bg.less[1],Bg.less[2]);}
    for(let i=0;i<pk.n&&i<list.length;i++){const o=list[i];if(o&&o!==this.hand)S.blit(pic(o),Math.round(pk.x+(i&3)*pk.dx),pk.y+(i>>2)*pk.dy);}
    const f4=this.F('FONT5X6P');if(f4)S.text(f4,String(Math.max(0,Math.floor((P.maxload-g.load()+(this.hand&&g.has(this.hand)?g.mass(this.hand):0))/10))),L.weight[0],L.weight[1],L.weight[2],'c');}
    /* icons: the one in use is lit */
    if(this.opt&&L.opts)this.drawOpts();else if(L.icons){const I=gr('LFTI');for(const [m,x,y,k] of L.icons)if(m===this.mode)S.blit(I[k+1],x,y);}
    if(L.block){const B=L.block,O2=gr('OPTB');S.blit(O2[B.pic],B.x,B.y);const c=B.cells.find(c=>c[0]===this.mode),p=O2[B.lit];if(c&&p)S.blit(this.part(p,c[1],c[2],c[3],c[4]),B.x+c[1],B.y+c[2]);}
    /* the talk's screen first (the second game's covers the scroll's place too), then the scroll over it, which in the second game's
       talks runs the whole width (measured) */
    if(this.talkOn){this.drawTalk(g);if(L.talk.more)this.drawFlasks(P);}   /* the second game's flasks stand over its talk screen's foot */
    /* the scroll */const sc=this.talkOn&&L.talk.scroll?Object.assign({},L.scroll,L.talk.scroll):L.scroll,F=this.F(sc.font);{const [fx,fy,fw,fh,fc]=sc.fill;for(let y=fy;y<fy+fh;y++)S.px.fill(fc,y*320+fx,y*320+fx+fw);for(const [i,x,y] of sc.edges)S.blit(gr('SCRLEDGE')[i+(this.roll|0)%5],x,y);}if(F)(this.opt&&this.optLines?this.optLines():this.lines).forEach((l,i)=>{const t=typeof l==='string'?{s:l}:l;S.text(F,t.s,t.x??sc.x,sc.y+i*sc.lh,t.c??sc.col);});
    S.rgba(this.img.data);if(!this.talkOn)for(let y=vy;y<vy+vh;y++)for(let x=vx;x<vx+vw;x++)this.img.data[(y*320+x)*4+3]=0;this.ctx.putImageData(this.img,0,0);this.drawCursor();}
  ink(){return this.L.scroll.col;}
  /* the flasks: the glass, then a band for each twelfth full */
  drawFlasks(P){const S=this.S,L=this.L,Fk=this.G.gr('FLASKS'),fl=L.flasks;
    [[P.hp,P.maxhp,P.poison?fl.poison:fl.strips[0]],[P.mana,P.maxmana,fl.strips[1]]].forEach(([v,m,base],k)=>{const x=fl.x[k];S.blit(Fk[fl.glass],x,fl.y);const n=m>0?Math.min(12,Math.ceil(12*Math.max(0,v)/m)):0;for(let i=0;i<n;i++){const p=Fk[base+i];if(p)S.blit(p,x,fl.top[i]);}});}
  /* ---------- the options, as the original's ---------- */
  openOpts(){this.opt={at:'main'};this.page.pause(true);}
  closeOpts(){this.opt=null;this.page.pause(false);}
  optRow(x,y){const O=this.L.opts,lx=x-O.at[0]-O.bx,ly=y-O.at[1]-O.by;if(lx<0||lx>=O.bw||ly<0)return -1;const r=Math.floor(ly/O.dy);return ly-r*O.dy<O.bh?r:-1;}
  drawOpts(){const O=this.L.opts,S=this.S,B=this.G.gr('OPTBTNS'),sc=O[this.opt.at],st=this.page.opts();S.blit(B[sc.pic],O.at[0],O.at[1]);
    /* a header: a whole picture (first game), or a 16-row strip of one (second); pic or strip may be a list chosen by how things stand */
    const head=(h,v)=>{if(!h)return;const pick=a=>Array.isArray(a)?a[v|0]:a,p=B[pick(h.pic)],y=O.at[1]+O.by+h.row*O.dy+(h.off|0);if(!p)return;if(h.strip===undefined)S.blit(p,O.at[0]+O.bx,y);else S.blit(this.part(p,0,16*pick(h.strip),p.w,16),O.at[0]+O.bx,y);};
    head(sc.head,this.opt.at==='music'?(st.music?0:1):this.opt.at==='sound'?(st.sound?0:1):this.opt.at==='detail'?st.detail:0);head(sc.head2);
    const h=this.hover?this.optRow(this.hover.x,this.hover.y):-1,lit=r=>{if(sc.litPic!==undefined){const p=B[sc.litPic];if(p&&sc.rows[r]!==undefined)S.blit(this.part(p,0,O.by+r*O.dy,p.w,O.bh),O.at[0]+O.bx,O.at[1]+O.by+r*O.dy);}else if(sc.lit[r]!==undefined)S.blit(B[sc.lit[r]],O.at[0]+O.bx,O.at[1]+O.by+r*O.dy);};
    const at=this.opt.at,now=at==='music'?(st.music?'on':'off'):at==='sound'?(st.sound?'on':'off'):at==='detail'?st.detail:null;
    /* one button is always lit, as the original's keyboard choice: at first the one for how things stand, or the screen's first; the pointer moves it */
    const o=this.opt;if(o.focusAt!==at){o.focusAt=at;o.focus=now!==null?+Object.keys(sc.rows).find(k=>sc.rows[k]===now):+Object.keys(sc.rows)[0];}if(sc.rows[h]!==undefined)o.focus=h;lit(o.focus);if(this.opt.typing)lit(+Object.keys(sc.rows).find(k=>sc.rows[k]===this.opt.typing.n));}
  /* the scroll while saving or restoring: the four saves' descriptions, or the one being typed (the game's own words, strings block 1) */
  optLines(){const o=this.opt,O=this.L.opts,g=this.page.game(),t=i=>String(g.t1(i)||'').replace(/\\\d/g,'').replace(/\n/g,'');
    /* the game's own lines keep their leading spaces, which set them in from the edge as in the original */
    if(o.typing)return [{s:t(O.str.prompt),c:O.green},{s:'>'+o.typing.text+'_',c:O.green}];
    if(o.said)return [{s:o.said,c:O.green}];
    if(o.at!=='save'&&o.at!=='restore')return [];const l=this.page.saveList(),R=['I','II','III','IV'];
    /* the first game has no string for the title or empty slots (they are in its program); read off its screen */
    return [{s:O.str.title?t(O.str.title):'    Save Game Descriptions',c:O.green}].concat(R.map((r,i)=>({s:r+'- '+(l[i+1]||'<not used yet>'),c:O.green})));}
  optClick(x,y){const o=this.opt,sc=this.L.opts[o.at],r=this.optRow(x,y),a=sc.rows[r];if(a===undefined)return;const P=this.page,g=P.game(),t=i=>String(g.t1(i)||'').replace(/\\\d/g,'').trim();o.said=null;
    if(o.at==='main'){if(a==='return')this.closeOpts();else o.at=a;return;}
    if(a==='cancel'||a==='done'||a==='no'){o.at='main';o.typing=null;return;}
    if(o.at==='save'){o.typing={n:a,text:P.saveList()[a]||''};return;}
    if(o.at==='restore'){if(!P.saveList()[a]){o.said=t(this.L.opts.str.none);return;}this.closeOpts();P.restore(String(a));return;}
    if(o.at==='music'||o.at==='sound'){P.setOpt(o.at,a==='on');return;}
    if(o.at==='detail'){P.setOpt('detail',a);return;}
    if(o.at==='quit'&&a==='yes'){this.closeOpts();P.quit();}}
  /* typing a save's description: the original's keys, Enter to save, Escape to stop */
  optKey(e){const o=this.opt;if(!o||!o.typing)return false;const T=o.typing,P=this.page,g=P.game();
    if(e.key==='Enter'){const ok=P.saveAs(String(T.n),T.text.trim()||'');o.typing=null;o.at='main';this.closeOpts();this.msg(String(g.t1(ok?this.L.opts.str.ok:this.L.opts.str.fail)||''));return true;}
    if(e.key==='Escape'){o.typing=null;return true;}if(e.key==='Backspace')T.text=T.text.slice(0,-1);else if(e.key.length===1&&T.text.length<30)T.text+=e.key;return true;}
  drawRunes(P){const S=this.S,Ru=this.L.runes,O=this.G.gr('OBJECTS'),RU=root.UWRules.RUNES;S.blit(this.G.panels()[1],Ru.at[0],Ru.at[1]);
    RU.forEach((r,i)=>{if(P.runes.includes(r))S.blit(O[232+i],Ru.x+(i&3)*Ru.dx,Ru.y+(i>>2)*Ru.dy);});}
  /* the character panel: the game's own words for the class and skills (strings block 2), written in capitals as the original does */
  drawStats(g,P){const S=this.S,T=this.L.stats,F=this.F(T.font),tx=(b,i)=>String(this.G.text.get(b,i)||'').toUpperCase();S.blit(this.G.panels()[2],T.at[0],T.at[1]);if(!F)return;
    const R=this.R,ci=R.classes.findIndex(c=>c.id===P.cls),lv=P.level|0,ord=lv+(lv%100>10&&lv%100<14?'TH':['TH','ST','ND','RD'][lv%10]||'TH');
    S.text(F,String(P.name||'').toUpperCase(),T.name[0],T.name[1],T.ink,'c');S.text(F,tx(2,23+Math.max(0,ci)),T.left,T.rows[0],T.ink);S.text(F,ord,T.right,T.rows[0],T.ink,'r');
    [P.str,P.dex,P.int,Math.max(0,Math.ceil(P.hp))+'/'+P.maxhp,Math.max(0,Math.floor(P.mana))+'/'+P.maxmana,P.exp|0].forEach((v,i)=>S.text(F,String(v),T.right,T.rows[i+1],T.ink,'r'));
    const list=(T.points?[[T.points,P.points|0]]:[]).concat(R.skills.map((k,i)=>[tx(2,31+i),P.skills[k.id]|0])),[y0,lh,n]=T.skills,top=this.skillTop=Math.max(0,Math.min(list.length-n,this.skillTop|0));
    for(let i=0;i<n;i++){const k=list[top+i];if(!k)break;S.text(F,k[0],T.skLeft,y0+i*lh,T.sk);S.text(F,String(k[1]),T.right,y0+i*lh,T.sk,'r');}}
  /* a part of a picture */
  part(p,x,y,w,h){const px=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0;i<w;i++)px[j*w+i]=p.px[(y+j)*p.w+x+i]||0;return {w,h,px};}
  /* the game's own words for talking to something that cannot talk */
  noTalk(g){return g.t1(this.L.noTalk)||'';}
  /* the slots on the left of the panel are the body's right side (it faces you); a left-handed player holds the weapon on the other side */
  side(s,P){if(s==='weapon'||s==='shield')return P.left?(s==='weapon'?'shield':'weapon'):s;return s;}
  box3(){return this.open&&this.open.length?this.open[this.open.length-1]:null;}
  bagAll(g){const b=this.box3();return b?g.kids(b).filter(o=>o.id<464&&!(o.id>=384)):g.P.pack;}
  /* what the pack shows: the pack, or eight of the open bag's things from the row scrolled to */
  /* things put out for a trade leave the pack; their places stay empty, the rest keep their places, in both games (seen on DOSBox:
     three of seven put out with Rogwump in the second; the first of six plain things put out with Shak in the first) */
  packList(g){const T=this.tbox||[];if(!this.box3()){this.top=0;return this.places(g).map(o=>o&&T.includes(o)?null:o);}const all=this.bagAll(g).map(o=>T.includes(o)?null:o);const n=this.L.pack.n;this.top=Math.max(0,Math.min(this.top|0,Math.max(0,Math.ceil((all.length-n)/4)*4)));return all.slice(this.top,this.top+n);}
  /* the pack's own places: each thing keeps the place it was put in (o.place), and the thing in the hand leaves its place empty;
     a thing given without a place takes the first free one (DOSBox, second game: of five things, the third dragged out left a gap,
     dropped on the sixth place it lay there, the first dropped on it changed over with it, and the hand's thing clicked on the
     empty third place went there; ours had closed up the gaps) */
  places(g){const n=this.L.pack.n,out=new Array(n).fill(null),P=g.P.pack.filter(o=>o!==this.hand);
    for(const o of P)if(Number.isInteger(o.place)&&o.place>=0&&o.place<out.length&&!out[o.place])out[o.place]=o;
    for(const o of P){if(out.includes(o))continue;let k=out.indexOf(null);if(k<0){out.push(null);k=out.length-1;}out[k]=o;o.place=k;}return out;}
  /* a bag's open picture is the next one along in OBJECTS.GR (sack 128 -> 129, box 132 -> 133 ...); the rune bag and others have only one */
  openPic(b){const c=this.R.obj.get(b.id+1)||{};return /^open /.test(c.name||'')?b.id+1:b.id;}
  /* ---------- the mouse on the screen ---------- */
  at(e){const r=this.cv.getBoundingClientRect();return {x:Math.floor((e.clientX-r.left)/r.width*320),y:Math.floor((e.clientY-r.top)/r.height*200)};}
  down(e){e.preventDefault();const {x,y}=this.at(e),L=this.L,g=this.page.game();if(!g||!g.P)return;const right=e.button===2;
    if(this.mapView){this.mapClick(g,x,y,right);return;}
    if(this.opt){this.optClick(x,y);return;}
    if(this.talkOn){const C=g.conv;if(this.waresClick(g,x,y,right))return;if(y>=this.L.scroll.y||!(C&&C.barter)&&!(x>=235&&y<121)){this.talkClick(x,y);return;}}   /* the pack (the body panel) can be used all through a talk, to put things out: seen on DOSBox with Shak, whose "let's have a look" reads what you put out (show_inv) with no barter set up; while bartering, the rest too */
    const pick=m=>{if(m==='options'){if(L.opts)this.openOpts();else this.page.menu();return;}this.mode=this.mode===m?null:m;};
    if(L.icons)for(const [m,ix,iy,k] of L.icons){const p=this.G.gr('LFTI')[k];if(p&&x>=ix&&x<ix+p.w&&y>=iy&&y<iy+p.h)return pick(m);}
    if(L.block)for(const [m,cx,cy,w,h] of L.block.cells)if(x>=L.block.x+cx&&x<L.block.x+cx+w&&y>=L.block.y+cy&&y<L.block.y+cy+h)return pick(m);
    const hit=(px,py,w,h)=>x>=px&&x<px+(w||16)&&y>=py&&y<py+(h||16);
    if(L.runes){const sb=L.runes.shelfBox;if(hit(sb[0],sb[1],sb[2],sb[3])){if(right)g.P.shelf=[];else if(this.page.cast)this.page.cast();return;}}
    if(this.panel==='runes'){const Ru=L.runes,RU=root.UWRules.RUNES;for(let i=0;i<RU.length;i++)if(g.P.runes.includes(RU[i])&&hit(Ru.x+(i&3)*Ru.dx,Ru.y+(i>>2)*Ru.dy,16,15)){const P=g.P;if(right||this.mode==='look'){g.look(g.make(232+i));return;}if(P.shelf.length>=3)P.shelf=[];P.shelf.push(RU[i]);return;}
      /* the picture of a rune going into the bag, under them, takes the runes off the shelf; the chain goes back to the body */
      if(hit(Ru.at[0],Ru.at[1]+96,83,18)){g.P.shelf=[];return;}const c=L.chain;if(hit(c[0],c[1],c[2],c[3]))this.panel=null;return;}
    if(this.panel==='stats'){const T=L.stats;if(hit(...T.up))this.skillTop=(this.skillTop|0)-1;else if(hit(...T.down))this.skillTop=(this.skillTop|0)+1;else{const c=L.chain;if(hit(c[0],c[1],c[2],c[3]))this.panel=null;}return;}
    /* the second game (DOSBox, things in the pack by an edited save): with no icon lit and nothing in the hand a left click on a
       thing in the pack or on the body uses it (the water: "The water refreshes you."), a right click looks at it, and a thing comes
       into the hand only by a drag with the right button held; let go on a full place, the two change over (below) */
    /* the first game the same (DOSBox, things in the pack by an edited save: a left click on the bread ate it, a right click on the fish
       "You see a day-old fish."), except that a drag with either button takes the thing (the left one most often) */
    if(!this.hand&&this.mode!=='use'&&this.mode!=='look'){let o=null,ref=null;
      for(const s in L.slots)if(hit(...L.slots[s])){const k=this.side(s,g.P);o=g.P.wear[k];ref={slot:k};break;}
      if(!ref&&!this.box3()){const pk=L.pack;for(let i=0;i<pk.n;i++)if(hit(Math.round(pk.x+(i&3)*pk.dx),pk.y+(i>>2)*pk.dy)){o=this.packList(g)[i];ref={i};break;}}
      if(ref&&o){if(right||(!this.G.uw2&&!this.mode)){this.pend={o,x,y,b:right?2:1};try{this.cv.setPointerCapture(e.pointerId);}catch(x){}return;}if(!this.mode){this.lookOrUse(g,o,true);return;}}}
    for(const s in L.slots)if(hit(...L.slots[s])){this.slot(g,this.side(s,g.P),right);return;}
    if(this.box3()&&L.bag){const Bg=L.bag,BT=this.G.gr('BUTTONS'),all=this.bagAll(g);
      if(this.top+L.pack.n<all.length&&hit(Bg.more[1],Bg.more[2],BT[Bg.more[0]].w,BT[Bg.more[0]].h)){this.top+=4;return;}
      if(this.top>0&&hit(Bg.less[1],Bg.less[2],BT[Bg.less[0]].w,BT[Bg.less[0]].h)){this.top-=4;return;}
      if(hit(Bg.pic[0],Bg.pic[1])){if(this.hand){if(this.page.putIn(this.box3(),this.hand))this.drop();}else{this.open.pop();this.top=0;}return;}}
    const pk=L.pack;for(let i=0;i<pk.n;i++)if(hit(Math.round(pk.x+(i&3)*pk.dx),pk.y+(i>>2)*pk.dy)){this.packSlot(g,i,right);return;}
    if(hit(L.body[0],L.body[1],36,69)){this.wearHand(g);return;}
    const c=L.chain;if(hit(c[0],c[1],c[2],c[3])){this.panel=this.panel==='stats'?null:'stats';return;}}
  /* the thing in the hand stays where it is (so a save never loses it) until it is put somewhere; it is the mouse pointer meanwhile */
  take(o){this.hand=o;this.pointer();}
  drop(){this.hand=null;this.pointer();}
  pointer(){const o=this.hand,s=this.box?Math.max(1,Math.round(this.box.w/320)):2;if(!o||(this.on&&this.L&&this.L.cursor)){document.body.style.cursor='';return;}   /* in Classic the thing in the hand is the drawn pointer */
    const p=this.G.gr('OBJECTS')[o.id];if(!p)return;const c=document.createElement('canvas');c.width=p.w*s;c.height=p.h*s;const k=c.getContext('2d'),d=k.createImageData(p.w,p.h),pal=this.S.pal;
    for(let i=0;i<p.w*p.h;i++){const v=p.px[i];if(!v)continue;d.data[i*4]=pal[v*3];d.data[i*4+1]=pal[v*3+1];d.data[i*4+2]=pal[v*3+2];d.data[i*4+3]=255;}
    const t=document.createElement('canvas');t.width=p.w;t.height=p.h;t.getContext('2d').putImageData(d,0,0);k.imageSmoothingEnabled=false;k.drawImage(t,0,0,c.width,c.height);
    document.body.style.cursor='url('+c.toDataURL()+') '+(c.width>>1)+' '+(c.height>>1)+', auto';}
  /* the second game's right-button drag out of the pack: moved a few pixels with the button held, the thing comes into the hand;
     let go without moving, it is looked at; let go after a drag over the panel, it is put there as a left click would */
  pendMove(e){const p=this.pend;if(!p||p.took||!(e.buttons&(p.b||2)))return;const {x,y}=this.at(e);if(Math.abs(x-p.x)+Math.abs(y-p.y)>2){p.took=true;this.take(p.o);}}
  /* the first game: a thing picked up with the left button and let go somewhere else is put there, as a click there would (DOSBox:
     the fish dragged from the third place of the pack to the sixth lay there, and dragged onto a full place changed over with it) */
  pendUp(e){const q=this.pend1;if(q){this.pend1=null;const {x,y}=this.at(e);if(this.hand&&Math.abs(x-q.x)+Math.abs(y-q.y)>2)this.down({clientX:e.clientX,clientY:e.clientY,button:0,preventDefault(){}});return;}
    const p=this.pend;if(!p)return;this.pend=null;const g=this.page.game();if(!g)return;try{this.cv.releasePointerCapture(e.pointerId);}catch(x){}if(!p.took){if(p.b===1)this.lookOrUse(g,p.o,true);else g.look(p.o);return;}const {x,y}=this.at(e);if(Math.abs(x-p.x)+Math.abs(y-p.y)<=2)return;
    /* let go over the 3D window: put down or thrown there, as the original (DOSBox, second game: three things dragged out of the pack and let go low, in the middle and high in the window lay 0.94, 2.19 and 3.31 squares ahead) */if(this.page.put3d&&this.page.put3d(e))return;
    this.down({clientX:e.clientX,clientY:e.clientY,button:0,preventDefault(){}});}
  wornSlot(g,o){return Object.keys(g.P.wear).find(k=>g.P.wear[k]===o)||null;}
  /* a slot on the body: pick up what is there, or put the hand's thing on */
  slot(g,s,right){const o=g.P.wear[s],h=this.hand;if(!h&&this.mode==='use'){if(o)this.lookOrUse(g,o,true);return;}if(this.mode==='look'||(right&&!h)){if(o)this.lookOrUse(g,o,right&&this.mode!=='look');return;}
    if(h){if(h===o){this.drop();return;}if(!o){if(g.equip(h,s))this.drop();return;}if(g.useOn(h,o))this.drop();return;}
    if(o)this.take(o);}
  /* a place in the pack (or in the open bag shown there) */
  packSlot(g,i,right){const list=this.packList(g),o=list[i],h=this.hand,box=this.open&&this.open[this.open.length-1];
    /* with the use icon lit a click uses (opens a bag, the rune bag); with look lit it looks; a left click on a bag or the rune
       bag opens it with no icon lit too, as the original's left click uses (other things are still picked up, as in ours) */
    if(!h&&(this.mode==='use'||(!right&&!this.mode&&o&&g.R.hold.has(o.id)))){if(o)this.lookOrUse(g,o,true);return;}
    if(this.mode==='look'||(right&&!h)){if(o)this.lookOrUse(g,o,right&&this.mode!=='look');else if(right&&box){this.open.pop();}return;}
    if(h){if(h===o){this.drop();return;}
      if(o&&g.R.hold.has(o.id)){if(this.page.putIn(o,h))this.drop();return;}
      if(o&&this.G.uw2&&g.combines&&g.combines(h,o)&&g.useOn(h,o)){this.drop();return;}   /* the first game uses one thing on another only through Use (below: they change over) */
      /* both games: let go of a thing on a full place in the pack and the two change over, the other one coming into the hand
         (DOSBox, first game level 7: the key let go on the skull's place took that place and the skull came into the hand; second
         game, the castle: the water dragged onto the ale took its place and the ale came into the hand) */
      if(o&&!box){const P=g.P.pack;if(P.includes(o)){if(!P.includes(h)){const w=this.wornSlot(g,h);if(w)g.P.wear[w]=null;else g.remove(h);P.push(h);}h.place=i;delete o.place;g.ui.changed('inv');this.take(o);return;}}
      if(!o){if(box){if(this.page.putIn(box,h))this.drop();}else{if(!g.P.pack.includes(h)){const w=this.wornSlot(g,h);if(w)g.unequip(w);else{g.remove(h);g.give(h);}}if(g.P.pack.includes(h))h.place=i;g.ui.changed('inv');this.drop();}}return;}
    if(o)this.take(o);}
  /* the hand's thing dropped on the body: worn or readied where it belongs */
  wearHand(g){const h=this.hand;if(!h)return;if(g.equip(h))this.drop();}
  /* a click in the 3D window with something in the hand puts it down in front of you */
  view(g){const h=this.hand;if(!h)return false;g.drop(h);this.drop();return true;}
  lookOrUse(g,o,use){if(use){if(o.id===143){this.panel='runes';return;}if(g.R.hold.has(o.id)&&o.id!==143){this.open=(this.open||[]).concat(o);this.top=0;return;}g.use(o);}else g.look(o);}
}
root.UWClassic={Classic,LAYOUT};
})(self);
