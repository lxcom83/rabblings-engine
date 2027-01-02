/* BattleTech: The Crescent Hawk's Inception: the game's 320 x 200 screen in 16 colours: windows, words, choices, figures and the view of the land. Our own code.
     const S = RabBTScreen.create({frames, windows, menus, steps, art})
     S.px    the glass: 320 x 200 colour numbers; 16 is see-through (the view of the land lies under it)
     S.land  the view: 216 x 200 colour numbers, at dot 104 of the screen
     S.open(n) S.use(n) S.frame(n) S.clear() S.print(text) S.at(x,y)   the game's own numbered windows; codes in the text: 13 new line, 6 n ink, 2 n paper, 9 n column
     S.choices(n, rows) -> {x,y,w,n}   where a menu's rows lie, in letters;  S.mark(x,y,w)  a row turned over
   The letters are ours: the original takes them from the machine (Amiga or PC), not from its files. */
(function(root){
'use strict';
/* letters of 5 x 7 for 32-126: a sign of base 32 for each row, the leftmost dot the highest; drawn twice, a dot apart, where that stays clear */
const F='0000000 4444404 aa00000 aavavaa 4fke5u4 op248j3 cik8lid c480000 2488842 8422248 04lel40 044v440 0000c48 000v000 00000cc 01248g0 ehjlphe 4c4444e eh1248v v2421he 26aiv22 vgu11he 68guhhe v124888 ehhehhe ehhf12c 0cc0cc0 0cc0c48 248g842 00v0v00 8421248 eh12404 eh1dlle ehhhvhh uhhuhhu ehggghe sihhhis vgguggv vgguggg ehgnhhf hhhvhhh e44444e 72222ic hikokih ggggggv hrllhhh hhpljhh ehhhhhe uhhuggg ehhhlid uhhukih fgge11u v444444 hhhhhhe hhhhha4 hhhllla hha4ahh hhha444 v1248gv e88888e 0g84210 e22222e 4ah0000 000000v 8420000 00e1fhf ggmphhu 00egghe 11djhhf 00ehvge 698s888 0fhhf1e ggmphhh 40c444e 20622ic ggikoki c44444e 00qllhh 00mphhh 00ehhhe 00uhugg 00djf11 00mpggg 00ege1u 88s8896 00hhhjd 00hhha4 00hhlla 00ha4ah 00hhf1e 00v248v 2448442 4444444 8442448 008l200'.split(' ').map(g=>[...g].map(c=>parseInt(c,32))),WIDE={77:[99,119,127,107,99,99,99],87:[99,99,99,107,127,119,99],109:[0,0,118,127,107,107,107],119:[0,0,107,107,107,127,54]},THIN=new Set([...'#%@&*$'].map(c=>c.charCodeAt(0)));
const SEE=16;
function create(o){const px=new Uint8Array(64000),land=new Uint8Array(216*200),W=o.windows,at=[];for(let i=0;i<9;i++)at.push({x:W[i*8],y:W[i*8+1],w:W[i*8+2],h:W[i*8+3],ink:15,paper:0,cx:0,cy:0});let cur=4;const framed=new Map();
  const rect=(x0,y0,x1,y1,c)=>{for(let y=Math.max(0,y0);y<=Math.min(199,y1);y++)px.fill(c,y*320+Math.max(0,x0),y*320+Math.min(319,x1)+1);};
  const letter=(c,x,y,ink,paper)=>{if(x<0||x>39||y<0||y>24)return;const g=F[c-32]||F[0];for(let v=0;v<8;v++){let r=v<7?g[v]<<2:0;if(WIDE[c])r=v<7?WIDE[c][v]:0;else if(!THIN.has(c))r|=r>>1;for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=r>>6-u&1?ink:paper;}};
  const line=(s,x,y,ink,paper)=>{for(let i=0;i<s.length;i++)letter(s.charCodeAt(i),x+i,y,ink,paper);};
  const S={px,land,SEE,rect,line,windows:at,get now(){return cur;},get w(){return at[cur];},use(n){cur=n;},
    clear(){const w=at[cur];rect(w.x*8,w.y*8,(w.x+w.w)*8-1,(w.y+w.h)*8-1,w.paper);w.cx=w.cy=0;w.full=false;},
    open(n){cur=n;S.w.ink=15;S.w.paper=0;S.clear();},
    at(x,y){at[cur].cx=x;at[cur].cy=y;at[cur].full=false;},
    /* the game's words, put down as its own routine does (Amiga 2a81e, DOS 16955, run on its own to be sure): a line and a word are gathered apart. A word that does not fit
       begins the next line, and the blanks after it are passed over; a line that is just full goes on by itself, so that a line's end after it leaves one empty */
    print(s){const w=at[cur];let line='',word='',col=w.cx,i=0;
      const emit=(t,nl)=>{let x=w.cx;if(w.cy>=w.h){const n=w.cy-w.h+1;void n;for(let y=w.y*8;y<(w.y+w.h-1)*8;y++)px.copyWithin(y*320+w.x*8,(y+8)*320+w.x*8,(y+8)*320+(w.x+w.w)*8);rect(w.x*8,(w.y+w.h-1)*8,(w.x+w.w)*8-1,(w.y+w.h)*8-1,w.paper);x=0;w.cy=w.h-1;}
        for(let k=0;k<t.length&&x+k<w.w;k++)letter(t.charCodeAt(k),w.x+x+k,w.y+w.cy,w.ink,w.paper);if(nl){w.cx=0;w.cy++;}else{w.cx+=t.length;if(w.cx>=w.w){w.cx=0;w.cy++;}}};
      const flush=nl=>{if(word.length+col>w.w){emit(line,1);emit(word,nl);}else emit(line+word,nl);line=word='';col=w.cx;};
      for(;i<s.length;i++){const c=s.charCodeAt(i);
        if(c===13)flush(1);else if(c===6){if(line||word)flush(0);w.ink=s.charCodeAt(++i)&15;}else if(c===2){if(line||word)flush(0);w.paper=s.charCodeAt(++i)&15;}
        else if(c===9){if(line||word)flush(0);col=w.cx=s.charCodeAt(++i);if(w.cx>=w.w)col=w.cx=0;}
        else if(c===19){const n=s.charCodeAt(++i);if(w.cx<n){word+=' '.repeat(n-w.cx);line+=word;col+=word.length;word='';}}
        else if(c===32){const sum=word.length+col;if(sum>w.w){emit(line,1);line=word+' ';col=line.length;word='';while(s.charCodeAt(i+1)===32)i++;}else{if(sum<w.w&&sum)word+=' ';line+=word;col+=word.length;word='';}}
        else if(word.length>=w.w-1){if(line)emit(line,1);emit(word+s[i],1);line=word='';col=0;}else word+=s[i];}
      if(line||word)flush(0);},
    /* the border: pieces of 8 x 8 from the game's own picture; the corners first, then the runs for top, left, right and foot */
    frame(n){framed.set(cur,n);const B=o.border();const f=at[cur],T=o.frames[n]||o.frames[0];const put=(k,x,y)=>{if(x<0||x>39||y<0||y>24)return;for(let v=0;v<8;v++)for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=B[v*320+k*8+u];};
      put(T[0],f.x-1,f.y-1);put(T[1],f.x+f.w,f.y-1);put(T[2],f.x-1,f.y+f.h);put(T[3],f.x+f.w,f.y+f.h);let p=4;
      const run=(n,x,y,dx,dy)=>{let s=p;for(let i=0;i<n;i++){put(T[s],x+dx*i,y+dy*i);s++;if(T[s]===255)s=p;}while(T[p]!==255)p++;p++;};
      run(f.w,f.x,f.y-1,1,0);run(f.h,f.x-1,f.y,0,1);run(f.h,f.x+f.w,f.y,0,1);run(f.w,f.x,f.y+f.h,1,0);},
    choices(n,rows){const M=o.menus,w=at[cur],q=n*8;return {x:w.x,y:w.y+M[q],w:Math.min(M[q+1],w.w),n:rows||M[q+2]};},
    /* turning it over twice puts it back: the Amiga flips two colour bits, DOS shows black on yellow */
    mark(x,y,w){for(let v=y*8;v<y*8+8;v++)for(let u=x*8;u<(x+w)*8;u++){const c=px[v*320+u];px[v*320+u]=o.dos&&o.dos()?(c===0?14:c===14?0:c===15?1:c===1?15:c):c^3;}},
    /* every border on the screen drawn again: for when the pictures change to the other machine's */
    reframe(){const k=cur;for(const [w,n] of [...framed]){cur=w;S.frame(n);}cur=k;},
    show(on){if(on)for(const k of [...framed.keys()])if(k!==3&&k!==4)framed.delete(k);for(let y=0;y<200;y++)px.fill(on?SEE:0,y*320+104,y*320+320);}};
  return S;}
/* the figures, cut out of the game's own sheet (MECHSHAP.CMP) as the original cuts them: 'Mechs 24 x 24, people 8 x 8. Number -> {w,h,px} */
function figures(pic){const out=[],cut=(n,x,y,w,h)=>{const p=new Uint8Array(w*8*h);for(let v=0;v<h;v++)for(let u=0;u<w*8;u++)p[v*w*8+u]=pic[(y+v)*320+x*8+u];out[n]={w:w*8,h,px:p};};
  for(let i=0;i<12;i++){cut(i,i*3,0,3,24);cut(146+i,i*3,48,3,24);}for(let i=0;i<4;i++){cut(12+i,i*3,24,3,24);cut(158+i,i*3,72,3,24);}for(let i=16;i<36;i++)cut(i,i-4,24,1,8);for(let r=9;r<16;r++)for(let i=12;i<24;i++){cut((r-9)*12+i+24,i,r*8,1,8);cut((r-9)*12+i+174,i+12,r*8,1,8);}
  cut(120,0,96,3,24);cut(121,3,96,3,24);cut(122,9,120,3,24);cut(123,6,120,3,24);cut(124,8,160,2,14);cut(125,10,160,2,14);cut(126,0,160,1,8);cut(127,1,160,1,8);cut(128,8,144,2,16);cut(129,10,144,2,16);for(let r=18;r<22;r++)for(let i=4;i<8;i++)cut((r-18)*4+i+126,i,r*8,1,8);
  cut(162,6,96,3,24);cut(163,9,96,3,24);cut(164,0,120,3,24);cut(165,3,120,3,24);for(let i=166;i<186;i++)cut(i,i-154,32,1,8);for(let i=270;i<290;i++)cut(i,i-258,40,1,8);for(let r=16;r<23;r++)for(let i=12;i<24;i++)cut((r-16)*12+i+278,i,r*8,1,8);cut(374,0,144,2,11);cut(375,2,144,2,11);return out;}
/* a film (.ANM): 88 x 88, each frame the one before with changes flipped in. -> [{px, ticks}] */
function film(b){const D=new Uint8Array(3872),out=[];let o=51;for(let f=0;f<32&&b[f];f++){let n=0;while(n<3872){if(o>=b.length)throw new Error('the film stops in the middle');let c=b[o++],same=false;if(!c){c=b[o]<<8|b[o+1];o+=2;same=true;}else if(c>127){c=256-c;same=true;}let v=same?b[o++]:0;while(c-->0&&n<3872)D[n++]^=same?v:b[o++];}
    const px=new Uint8Array(7744);for(let i=0;i<3872;i++){px[i*2]=D[i]>>4;px[i*2+1]=D[i]&15;}out.push({px,ticks:Math.max(1,b[32+b[f]-65]*b[50]>>1)});}return out;}
const api={create,figures,film,SEE};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTScreen=api;
})(typeof self!=='undefined'?self:this);
