/* Entomorph: paints the world and the panel round it onto the 640 x 480 picture of 256 colours, in the order the original does: ground, then
   things and the higher parts of the map by depth, then the glass (light, darkness and mist) over all of it. No browser needed.
     EntoScene.add(S, RabPaint8)
     S.paintWorld(surface)     the window onto the world;   S.paintPanel(surface)  frame, buttons, slots, bars
     S.uiPic(surface, set, x, y, row, state, n) -> the picture's own word (0x4000 marks the last of a row) */
(function(root){
'use strict';
const T=typeof module!=='undefined'&&module.exports?require('./things.js'):root.EntoThings,F=typeof module!=='undefined'&&module.exports?require('./formats.js'):root.EntoFormats,{O,NONE}=T;
const HOW=[0,3,1,0,15,31,63,1];

function add(S,D){const {w,uw,b,has,kind}=S;let made=null,pane=D.surface(640,480);
  /* colour tables of a world, made once for each */
  function look(){const W=S.world;if(made&&made.W===W)return made;const table=new Uint8Array(256*8);for(let i=0;i<table.length;i++)table[i]=i&255;if(W.remap&&W.remap.length)table.set(W.remap.subarray(0,256));if(W.shade&&W.shade.length)table.set(W.shade.subarray(0,1536),512);
    return made={W,table,remap:table.subarray(0,256),shade:table.subarray(512,768),tables:D.tables(W.palette),tiles:[]};}
  const tile=(L,n)=>L.tiles[n]||(L.tiles[n]=n<L.W.tiles.length?F.picture(L.W.tiles[n]):S.picture(99,0));
  S.uiPic=(P,set,x,y,row,state,n)=>{const a=S.anims[set]&&S.anims[set][row];if(!a)return 0;let v=a.pic;if(a.count){const r=a.rows[Math.min(state||0,a.count-1)].pics;v=r[n<r.length?n:0];}P.blit(S.picture(set,v&0x3fff),y,x,{find:k=>S.picture(set,k)});return v;};

  S.paintWorld=P=>{if(!S.world)return;const V=S.view,cam=S.cam,L=look(),M=S.world.map,top=cam.y,bottom=cam.y+V.h,left=cam.x,right=cam.x+V.w,ox=V.x-cam.x,oy=V.y-cam.y;
    const y1=Math.min(V.h,S.mapH-cam.y),x1=Math.min(V.w,S.mapW-cam.x);P.whole();if(y1<V.h||x1<V.w)P.fill(V.y,V.x,V.y+V.h,V.x+V.w,0);P.setClip(V.y,V.x,V.y+y1,V.x+x1);
    const c0=left>>4,c1=Math.min(M.w-1,right-1>>4);
    for(let r=top>>4;r<=Math.min(M.h-1,bottom-1>>4);r++)for(let c=c0;c<=c1;c++){const v=M.cells[r*M.w+c];if(!(v&0xf800))P.blit(tile(L,v&M.mask),r*16+oy,c*16+ox);}
    /* the higher parts of the map stand in rows, each as deep as its foot */
    let band=(top&~15)+16;const limit=bottom+80,raise=B=>{for(let k=1;k<=4;k++){if(B-16*(k-1)<=top)break;const r=B-16*k>>4;if(r<0||r>=M.h)continue;for(let c=c0;c<=c1;c++){const v=M.cells[r*M.w+c];if((v&0x7800)!==k<<11||v&0x8000||!(v&0x7ff))continue;P.blit(tile(L,v&0x7ff),r*16+oy,c*16+ox);}}};
    const base={remap:L.remap,shade:L.shade,tables:L.tables};
    for(const e of S.list){while(band<=e.key&&band<limit){raise(band);band+=16;}const i=e.i,f=uw(i,O.F40);if(f&0x2100||!kind[i])continue;const set=b(i,O.SET),find=n=>S.picture(set,n);
      let own=i;if(kind[i]===2&&w(i,O.OWNER)!==NONE&&S.used(w(i,O.OWNER)))own=w(i,O.OWNER);let cut=false;if(has(own,O.F44,0x8000)&&kind[own]!==3){const m=w(own,88);if(m&&S.used(m)){const q=S.boxState(m,2,0);if(q[2]<bottom){if(q[2]<=top)continue;P.setClip(V.y,V.x,Math.min(V.y+y1,q[2]+oy),V.x+x1);cut=true;}}}
      const sh=uw(i,O.SHADOW);if(sh&&w(i,O.SBOX+4)>=top&&w(i,O.SBOX)<=bottom&&w(i,O.SBOX+2)<=right&&w(i,O.SBOX+6)>=left)P.blit(S.picture(set,(sh&0x3fff)-1),w(i,O.SDY)+w(i,O.Y)+oy,w(i,O.SDX)+w(i,O.X)+ox,{mode:15,flip:sh&0x8000,shade:L.shade,find});
      if(w(i,36)>=top&&w(i,32)<=bottom&&w(i,34)<=right&&w(i,38)>=left){
        if(set===127){const y=w(i,32)-w(i,O.Z)+oy,x=w(i,34)+ox;P.fill(y,x,y+w(i,O.H),x+w(i,O.W),w(i,O.FRAME)&255);}
        else{const pic=uw(i,O.PIC),fl=uw(i,O.F44),d=b(i,O.DRAW);const how=Object.assign({flip:pic&0x8000,find,mode:0},base);if(fl&33)how.mode=fl&1?1:3;else if(b(i,O.SORT)===5){if(w(i,4)===1){how.mode=1;how.remap=S.R.unseen;}}else{how.mode=HOW[d]||0;if(d===6)how.level=Math.max(0,Math.min(8,w(i,4)));}
          P.blit(S.picture(set,pic&0x3fff),w(i,O.Y)-w(i,O.Z)+oy,w(i,O.X)+ox,how);}}
      if(cut)P.setClip(V.y,V.x,V.y+y1,V.x+x1);}
    while(band<limit){raise(band);band+=16;}
    /* glass: every colour number of this layer picks one of the world's colour tables for what is under it */
    const seen=(S.glass||[]).filter(i=>S.used(i)&&!has(i,O.F40,0x2000)&&w(i,36)>=top&&w(i,32)<=bottom&&w(i,34)<=right&&w(i,38)>=left);
    if(seen.length||S.spare!==1){if(pane.w!==P.w||pane.h!==P.h)pane=D.surface(P.w,P.h);const G=pane,k=P.clip,W=P.w;G.setClip(...k);G.fill(k[0],k[1],k[2],k[3],S.spare&255);for(const i of seen){if(b(i,O.SET)===127){const y=w(i,32)-w(i,O.Z)+oy,x=w(i,34)+ox;G.fill(y,x,y+w(i,O.H),x+w(i,O.W),w(i,O.FRAME)&255);}else G.blit(S.picture(4,uw(i,O.PIC)&0x3fff),w(i,O.Y)+oy,w(i,O.X)+ox,{find:n=>S.picture(4,n)});}
      const t=L.table,g=G.px,p=P.px;for(let y=k[0];y<k[2];y++)for(let q=y*W+k[1],z=y*W+k[3];q<z;q++){const v=g[q];if(v!==255&&v<8)p[q]=t[v<<8|p[q]];}}
    P.whole();};

  S.bars={left:1,right:1,next:0,turn:0};
  const level=(v,m)=>m>0?Math.max(0,Math.min(220,Math.floor(v*Math.floor(0xdc0000/m)/65536))):0;
  S.paintPanel=P=>{const u=(x,y,row,n)=>S.uiPic(P,10,x,y,row,0,n),clip=(y0,x0,y1,x1)=>P.setClip(y0,x0,y1,x1),B=S.bars,N=S.vars.GN;P.whole();u(0,0,11,0);u(0,30,11,1);u(580,30,11,2);u(0,390,11,3);u(46,403,0,0);u(139,404,1,0);u(534,403,2,0);
    [[222,418],[279,418],[336,419]].forEach(([x,y],k)=>{const s=S.slots[k];if(s)S.uiPic(P,s.look[0],x,y,s.look[1],0,0);else S.uiPic(P,7,x,y,0,0,0);});
    const n=S.pips?S.castLevel():0;if(n){clip(0,0,480,246+(n-1)*14);u(235,398,3,0);clip(0,246+(n-1)*14,480,640);}u(235,398,3,1);
    if(S.clock>B.next&&!S.frozenBars){B.next=S.clock+5;B.turn^=1;const k=B.turn?'right':'left',a=S.anims[10][B.turn?10:9],r=a&&a.rows[0]&&a.rows[0].pics;if(r)B[k]=B[k]>=r.length||r[B[k]]&0x4000?1:B[k]+1;}
    const hp=level(w(8,O.HP),w(8,O.HPMAX)),mp=level(w(8,O.MANA),w(8,O.MANAMAX));clip(342-hp,0,480,640);u(18,120,9,B.left);clip(0,0,342-hp,640);u(18,120,9,0);clip(344-mp,0,480,640);u(607,122,10,B.right);clip(0,0,344-mp,640);u(607,122,10,0);
    const a=Math.max(0,Math.min(91,N[20]*0xf2aaa>>16)),c=Math.max(0,Math.min(91,(N[21]+w(8,176))*0x50e38>>16));
    if(!S.mostSwing){P.whole();u(408,427,4,0);}else{clip(0,408,480,407+a);u(408,427,4,S.charge>=2&&S.swings&2?2:0);clip(0,Math.max(408,407+a),480,640);u(408,427,4,1);}
    clip(0,409,480,408+c);u(409,453,5,0);clip(0,Math.max(409,408+c),480,640);u(409,453,5,1);P.whole();};
  S.paintAll=P=>{S.paintWorld(P);S.paintPanel(P);};}

const api={add};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoScene=api;
})(typeof window!=='undefined'?window:globalThis);
