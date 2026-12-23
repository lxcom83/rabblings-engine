/* Star Trail's own play screen (Classic): the frame PLAYMASK.AIF, as the original draws it on its 320 x 200 screen.
   Measured against the original in DOSBox (23 Dec 2026, CD version, Kvirasim):
   - the 3D view shows through the frame's colour 0 in its top part (between the pillars, under the snakes);
   - the compass (COMPASS.NVF: picture 1 the frame, picture 0 the letter strip) at the top of the view;
   - the time of day (TIMEDISP.NVF pictures 0-3: dawn, day, night, deep night) in the box under the logo (244,30);
   - nine icons (ICONS.NVF, 24 x 24) at x 241/268/295, y 57/84/111; town: split party, join parties, next party,
     automap, magic, camp, game disk (the icon numbers are the ones the original shows there);
   - the text line (x 3-316, y 141-151) with the place's name or the last message, in FONT.NVF;
   - six hero slots 43 pixels apart from x 3, and the seventh (a joining character) at x 277: the head (32 x 32) at
     y 157, a green life bar at x+34 and a red astral bar at x+38 (3 wide, 32 high, filled from the bottom), the name
     under it at y 190.
   No Three.js here: the page draws the 3D view into VIEW and puts this picture over it. */
(function(root){
const VIEW={x:0,y:0,w:240,h:138};                 // the part of the screen the 3D view fills (behind the frame)
const ICON_AT=[[241,57],[268,57],[295,57],[241,84],[268,84],[295,84],[241,111],[268,111],[295,111]];
const SLOT_X=[3,46,89,132,175,218,277],SLOT_Y=157;
const TEXT={x:3,y:141,w:314,h:11};
// the town's icons as the original shows them, and what each does (the page decides what it can do yet)
const TOWN_ICONS=[{icon:12,id:'split'},{icon:45,id:'join'},{icon:68,id:'next'},{icon:39,id:'automap'},{icon:11,id:'magic'},
  {icon:65,id:'camp'},{icon:40,id:'disk'},null,null];
function rgba(pixels,pal,w,h,clear0){const o=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){const v=pixels[i];if(clear0&&!v)continue;
  o[i*4]=pal[v*3];o[i*4+1]=pal[v*3+1];o[i*4+2]=pal[v*3+2];o[i*4+3]=255;}return o;}
function make(star){const B=root.ROA2BATTLE,mask=B.readAIF(star.get('PLAYMASK.AIF'));
  const icons=B.readNVF(star.get('ICONS.NVF')),time=B.readNVF(star.get('TIMEDISP.NVF')),comp=B.readNVF(star.get('COMPASS.NVF'));
  const font=root.ROA2SCENE&&root.ROA2SCENE.font(star);
  // the frame: colour 0 is see-through where the 3D view is, black everywhere else
  const frame=rgba(mask.pixels,mask.palette,320,200,false);
  for(let y=0;y<VIEW.y+VIEW.h;y++)for(let x=0;x<VIEW.x+VIEW.w;x++)if(!mask.pixels[y*320+x])frame[(y*320+x)*4+3]=0;
  const pic=(p,pal,clear0)=>({w:p.w,h:p.h,rgba:rgba(p.pixels,pal,p.w,p.h,clear0)});
  const iconPics=icons.pictures.map(p=>pic(p,icons.palette||mask.palette,false));
  const timePics=time.pictures.map(p=>pic(p,time.palette||mask.palette,true));
  const compFrame=pic(comp.pictures[1],comp.palette||mask.palette,true),strip=comp.pictures[0];
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=200;const cx=canvas.getContext('2d');
  const img=cx.createImageData(320,200);
  function put(p,x,y,dim){for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){const s=(j*p.w+i)*4;if(!p.rgba[s+3])continue;const X=x+i,Y=y+j;if(X<0||Y<0||X>=320||Y>=200)continue;
      const d=(Y*320+X)*4,k=dim?.45:1;img.data[d]=p.rgba[s]*k;img.data[d+1]=p.rgba[s+1]*k;img.data[d+2]=p.rgba[s+2]*k;img.data[d+3]=255;}}
  function fill(x,y,w,h,c){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){const d=(j*320+i)*4;img.data[d]=c[0];img.data[d+1]=c[1];img.data[d+2]=c[2];img.data[d+3]=255;}}
  function text(t,x,y,col,max){if(!font||!t)return;let s=String(t);if(max)while(s.length>1&&font.width(s)>max)s=s.slice(0,-1);font.draw(img.data,320,s,x,y,col);return font.width(s);}
  // state: {time:0-3, dir:0-3 (N E S W), text, icons:[{icon,id,off}|null x9], party:[{name,life,lifeMax,astral,astralMax,head:canvas|null,away}] }
  let heads=[];
  function draw(st){img.data.set(frame);
    if(st.time!=null&&timePics[st.time])put(timePics[st.time],244,30);
    // the compass: the strip's letters sit 24 apart from N at 11; the window shows the 17 pixels round the heading
    if(st.dir!=null){put(compFrame,95,1);const c=11+24*(((st.dir%4)+4)%4);
      for(let j=0;j<strip.h;j++)for(let i=0;i<17;i++){const sx=c-8+i;if(sx<0||sx>=strip.w)continue;const v=strip.pixels[j*strip.w+sx];if(!v)continue;
        const k=v*3,pal=comp.palette||mask.palette,d=((3+j)*320+107+i)*4;img.data[d]=pal[k];img.data[d+1]=pal[k+1];img.data[d+2]=pal[k+2];img.data[d+3]=255;}}
    (st.icons||[]).forEach((ic,i)=>{if(ic&&iconPics[ic.icon])put(iconPics[ic.icon],ICON_AT[i][0],ICON_AT[i][1],ic.off);});
    fill(TEXT.x,TEXT.y,TEXT.w,TEXT.h,[0,0,0]);text(st.text,TEXT.x+3,TEXT.y+2,[255,255,255],TEXT.w-6);
    heads=[];(st.party||[]).slice(0,7).forEach((h,i)=>{if(!h)return;const x=SLOT_X[i],y=SLOT_Y;heads[i]=h;
      const bar=(bx,v,max,col)=>{fill(bx,y,3,32,[0,0,0]);if(max>0){const n=Math.max(0,Math.min(32,Math.round(32*v/max)));fill(bx,y+32-n,3,n,col);}};
      bar(x+34,h.life,h.lifeMax,[0,255,0]);bar(x+38,h.astral||0,h.astralMax||0,[255,0,0]);
      fill(x-1,190,43,9,[0,0,0]);if(font){const w=font.width(h.name||'');text(h.name,x+Math.max(0,Math.round((41-w)/2)),191,h.away?[120,120,120]:[255,255,255],41);}});
    cx.putImageData(img,0,0);
    (st.party||[]).slice(0,7).forEach((h,i)=>{if(h&&h.head){cx.imageSmoothingEnabled=false;cx.drawImage(h.head,SLOT_X[i],SLOT_Y,32,32);if(h.away){cx.fillStyle='rgba(0,0,0,.55)';cx.fillRect(SLOT_X[i],SLOT_Y,32,32);}}});
    return canvas;}
  // what is at a point of the 320 x 200 screen
  function hit(x,y){for(let i=0;i<9;i++){const [ix,iy]=ICON_AT[i];if(x>=ix&&x<ix+24&&y>=iy&&y<iy+24)return {icon:i};}
    for(let i=0;i<7;i++){const sx=SLOT_X[i];if(x>=sx&&x<sx+41&&y>=SLOT_Y&&y<199)return {hero:i};}
    if(x>=VIEW.x+15&&x<VIEW.x+223&&y>=VIEW.y+2&&y<VIEW.y+137)return {view:true};
    if(y>=TEXT.y&&y<TEXT.y+TEXT.h)return {text:true};
    if(x>=244&&y<52)return {logo:true};return null;}
  return {canvas,draw,hit};}
const api={VIEW,ICON_AT,SLOT_X,TOWN_ICONS,make};
root.ROA2SCREEN=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
