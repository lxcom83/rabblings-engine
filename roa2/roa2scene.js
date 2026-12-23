/* Star Trail's talking scenes (the tavern introduction in Kvirasim), drawn as the original draws them, from the
   player's own files:
     the scene picture (ELSUR1.BOB wide shot / ELSUR2.BOB close-up, ALATZ1.BOB / ALATZ2.BOB) at (56,21) of the
     320 x 200 screen, inside the silver frame ADFRAME.AIF; its parts (eyes, mouth, candle) run their own loops,
     the mouth only while the voice speaks; one line of SEQUENCE.LTX under it in the game's small font (FONT.NVF),
     with its voice (ELSURn / ALATZn from SPEECH.DAT).
   Which shot goes with which line is the original's, read off a DOSBox recording of the scene.
   OUR ASSUMPTION: a loop's ticks are counted at 60 a second (not yet checked against the program).
   ROA2SCENE.font(star) -> {width(text), draw(rgba, W, text, x, y, [r,g,b])}
   ROA2SCENE.play(name, {star, canvas, voice(name) -> Promise, skip:{on}}) -> Promise (resolves when done or skipped) */
(function(root){
'use strict';
const SCENES={
  ELSURION:{wide:'ELSUR1.BOB',close:'ELSUR2.BOB',voice:'ELSUR',first:0,count:9,shots:'WWCCCWWCC'},
  ALATZER:{wide:'ALATZ1.BOB',close:'ALATZ2.BOB',voice:'ALATZ',first:10,count:8,shots:'WCWCWCCW'}};
const PIC_X=56,PIC_Y=21,TICK=1000/60;
// FONT.NVF's glyphs in order: space, A-Z, Ä Ö Ü, 1-9 0, a-z, ä ö ü ß, ( ) ! ? : „ " / _ , . ' - + ? ; &
const ORDER=' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ1234567890abcdefghijklmnopqrstuvwxyzäöüß()!?:\u201e"/_,.\'-+\u2193;&';
function font(star){const f=root.ROA2BATTLE.readNVF(star.get('FONT.NVF')),map=new Map();
  [...ORDER].forEach((c,i)=>{if(f.pictures[i])map.set(c,f.pictures[i]);});
  const glyph=c=>map.get(c)||map.get(c.toUpperCase())||null;
  // the game writes <...> for speech; on screen the marks are „ and "
  const clean=t=>String(t).replace(/</g,'\u201e').replace(/>/g,'"').replace(/[\u200b\u00ad]/g,'');
  const SP=6;   // measured on the original's text line
  const width=t=>{let w=0;for(const c of clean(t)){const g=c===' '?null:glyph(c);w+=g?g.w+1:SP;}return Math.max(0,w-1);};
  function draw(rgba,W,t,x,y,col){for(const c of clean(t)){const g=c===' '?null:glyph(c);if(!g){x+=SP;continue;}
      for(let j=0;j<g.h;j++)for(let i=0;i<g.w;i++)if(g.pixels[j*g.w+i]){const o=((y+j)*W+x+i)*4;if(o>=0&&o<rgba.length){rgba[o]=col[0];rgba[o+1]=col[1];rgba[o+2]=col[2];rgba[o+3]=255;}}
      x+=g.w+1;}}
  // break a line into rows no wider than max (the @ in the game's texts is a new row)
  function wrap(t,max){const out=[];for(const para of clean(t).split('@')){let row='';
      for(const w of para.split(/\s+/).filter(Boolean)){const next=row?row+' '+w:w;if(row&&width(next)>max){out.push(row);row=w;}else row=next;}
      if(row)out.push(row);}return out;}
  return {width,draw,wrap,height:(map.get('A')||{h:8}).h};}
function rgbaOf(pixels,palette,w,h,transparent0){const out=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++){const v=pixels[i];if(transparent0&&!v)continue;const k=v*3;out[i*4]=palette[k];out[i*4+1]=palette[k+1];out[i*4+2]=palette[k+2];out[i*4+3]=255;}return out;}
function play(name,opt){const S=SCENES[name];if(!S)return Promise.resolve(false);
  const {star,canvas}=opt,M=root.ROA2MEDIA,C=root.ROA2CHARS;let lines,frame,shots={},fnt;
  try{lines=C.readTexts(star.get('SEQUENCE.LTX'));const fa=root.ROA2BATTLE.readAIF(star.get('ADFRAME.AIF'));frame={w:fa.w,h:fa.h,rgba:rgbaOf(fa.pixels,fa.palette,fa.w,fa.h,true)};
    for(const k of ['wide','close']){const r=M.readBob(star.get(S[k]));
      const pal=r.palette;   // the scene's own colours (matches the original's screen to under 1 level in 255)
      shots[k]={bob:r,back:rgbaOf(r.pixels,pal,r.w,r.h,false),
      parts:r.parts.map(p=>({p,talk:/^M/.test(p.name),frames:p.frames.map(f=>f&&rgbaOf(f,pal,p.w,p.h,true)),step:0,left:0,cur:1}))};}
    fnt=font(star);}catch(e){return Promise.resolve(false);}
  canvas.width=320;canvas.height=200;const g=canvas.getContext('2d'),img=g.createImageData(320,200),d=img.data;
  const blit=(src,w,h,x0,y0,keep)=>{for(let y=0;y<h;y++){const ty=y0+y;if(ty<0||ty>=200)continue;for(let x=0;x<w;x++){const tx=x0+x;if(tx<0||tx>=320)continue;
      const s=(y*w+x)*4;if(keep&&!src[s+3])continue;const o=(ty*320+tx)*4;d[o]=src[s];d[o+1]=src[s+1];d[o+2]=src[s+2];d[o+3]=255;}}};
  let shot=null,talking=false,text=[],last=performance.now(),raf=0,stopped=false;
  function advance(dt){for(const q of shot.parts){const L=q.p.loop;if(!L.length)continue;
      if(q.talk&&!talking){q.cur=1;continue;}   // frame 1 is the part at rest (the picture under it is cut away)
      q.left-=dt;let guard=0;while(q.left<=0&&guard++<64){const s=L[q.step%L.length];q.step++;q.cur=s.frame;q.left+=Math.max(1,s.ticks)*TICK;}}}
  function render(){d.fill(0);for(let i=3;i<d.length;i+=4)d[i]=255;
    const b=shot.bob;blit(shot.back,b.w,b.h,PIC_X,PIC_Y,false);
    for(const q of shot.parts){const f=q.frames[Math.max(1,q.cur)-1];if(f)blit(f,q.p.w,q.p.h,PIC_X+q.p.x,PIC_Y+q.p.y,true);}
    blit(frame.rgba,frame.w,frame.h,0,0,true);
    const lh=fnt.height+1,y0=200-4-text.length*lh;text.forEach((row,i)=>fnt.draw(d,320,row,Math.round((320-fnt.width(row))/2),y0+i*lh,[255,255,255]));
    g.putImageData(img,0,0);}
  function tick(){if(stopped)return;const now=performance.now();advance(Math.min(200,now-last));last=now;render();raf=requestAnimationFrame(tick);}
  const skip=opt.skip||{};
  return (async()=>{
    for(let i=0;i<S.count&&!skip.on;i++){shot=shots[S.shots[i]==='C'?'close':'wide'];text=fnt.wrap(lines[S.first+i]||'',300);
      if(!raf){last=performance.now();tick();}
      talking=true;const said=opt.voice?opt.voice(S.voice+(i+1)):null;
      const t0=performance.now();
      // the line stays until its voice ends (or, without the voice files, for a reading time), then a short pause
      await Promise.race([said||new Promise(r=>setTimeout(r,1200+60*String(lines[S.first+i]||'').length)),new Promise(r=>{const w=()=>skip.on||skip.next?r():setTimeout(w,50);w();})]);
      talking=false;skip.next=false;
      if(!skip.on)await new Promise(r=>setTimeout(r,Math.max(300,700-(performance.now()-t0)/20)));}
    stopped=true;cancelAnimationFrame(raf);return true;})();}
// A place's own scene (TEMPLE.BOB, SMITH.BOB ...) drawn into a canvas with its parts running their loops, until stop().
function animate(bob,canvas){const r=bob,W=r.w,H=r.h;canvas.width=W;canvas.height=H;const g=canvas.getContext('2d'),img=g.createImageData(W,H),d=img.data;
  const back=rgbaOf(r.pixels,r.palette,W,H,false);
  const parts=r.parts.map(p=>({p,frames:p.frames.map(f=>f&&rgbaOf(f,r.palette,p.w,p.h,true)),step:0,left:0,cur:1}));
  let last=performance.now(),raf=0,stopped=false;
  function tick(){if(stopped)return;const now=performance.now(),dt=Math.min(200,now-last);last=now;
    for(const q of parts){const L=q.p.loop;if(!L.length)continue;q.left-=dt;let guard=0;
      while(q.left<=0&&guard++<64){const st=L[q.step%L.length];q.step++;q.cur=st.frame;q.left+=Math.max(1,st.ticks)*TICK;}}
    d.set(back);
    for(const q of parts){const f=q.frames[Math.max(1,q.cur)-1];if(!f)continue;const P=q.p;
      for(let y=0;y<P.h;y++){const ty=P.y+y;if(ty<0||ty>=H)continue;for(let x=0;x<P.w;x++){const tx=P.x+x;if(tx<0||tx>=W)continue;const s=(y*P.w+x)*4;if(!f[s+3])continue;const o=(ty*W+tx)*4;d[o]=f[s];d[o+1]=f[s+1];d[o+2]=f[s+2];d[o+3]=255;}}}
    g.putImageData(img,0,0);raf=requestAnimationFrame(tick);}
  tick();return {stop(){stopped=true;cancelAnimationFrame(raf);}};}
// which scene a place shows. Temples: the priestess for a goddess's temple (Kvirasim's temple of Peraine shows her in the
// original), the priest otherwise. OUR CHOICE until the program's rule is decoded: other places alternate between the
// keeper's two pictures by the place's number.
const GODDESS=new Set([2,4,6,8,10,12,14]);
// The flag byte in the place's own table row picks the keeper's picture: checked in Kvirasim (the shop of Jadwina
// Greenston, flag 1, shows the woman; the Lovely Meadow, flag 0, the first tavern).
function placeScene(kind,opt){const odd=opt&&opt.flag!=null?!!opt.flag:((opt&&opt.number)|0)%2===1;
  switch(kind){case 'temple':return GODDESS.has(opt&&opt.god)?'TEMPLE.BOB':'TEMPLE_M.BOB';
    case 'healer':return odd?'HEALERES.BOB':'HEALER.BOB';case 'inn':return odd?'INN_F.BOB':'INN.BOB';
    case 'smith':return odd?'SMITH_F.BOB':'SMITH.BOB';case 'tavern':return odd?'TAVERN_2.BOB':'TAVERN.BOB';
    case 'shop':{const k={weapons:'WSHOP',herbs:'HSHOP',general:'GSHOP'}[opt&&opt.sells]||'GSHOP';return k+(odd?'_F':'_M')+'.BOB';}
    case 'market':return 'MARKET.BOB';case 'brothel':return 'BROTHEL.BOB';default:return null;}}
root.ROA2SCENE={SCENES,font,play,animate,placeScene};
if(typeof module!=='undefined'&&module.exports)module.exports=root.ROA2SCENE;
})(typeof window!=='undefined'?window:globalThis);
