/* The way in to the Rabblings menu from the game's own menus (Master Rules 1.13; Lucas, 29 December): one more button, Rabblings, in the control panel (World's and
   Swords'), in the title's Options and on Swords' title page, in Classic and in Rabblings alike. Each is made at run time out of the buttons the player's own files
   draw there, so that it has the same stone, the same letters and the same colours; nothing of theirs is kept. The original's own buttons and words stay where they
   are: the box grows downwards by one row. The badge on it is the shared menu's (RabMenu.mark), laid over the picture by screen.js. Comparison pictures
   (RabMenu.hideBadge) have neither button nor row: the original's own window, dot for dot. Our own code.
     XeenWayIn.on()              is it to be drawn?
     .panel(s)                   the control panel's button, in window 23, made ROW dots higher for it  -> the place a finger answers, for setButtons
     .options(s, y)              the brown button of the title's Options
     .slab(s)                    the stone on Swords' title page, one row longer, with the word on it
   s is a surface of screen.js */
(function(root){
'use strict';
const WORD='Rabblings',BADGE=28,ROW=16;   /* BADGE: what is left free for the badge, which is never under 28 dots of the page */
const on=()=>!!(root.RabMenu&&root.RabMenu.mark)&&!document.getElementById('rab-hidebadge');
/* a button as wide as is wanted: its two ends, and between them a piece of it that has no letters on it, over and over, every other time turned round */
function stretch(f,w,end,from,n){const index=new Uint8Array(w*f.h),alpha=new Uint8Array(w*f.h);
 for(let x=0;x<w;x++){let c=x;if(x>=w-end)c=f.w-(w-x);else if(x>=end){const k=x-end,q=k%n;c=from+((k/n|0)%2?n-1-q:q);}for(let y=0;y<f.h;y++){index[y*w+x]=f.index[y*f.w+c];alpha[y*w+x]=f.alpha[y*f.w+c];}}
 const o={w,h:f.h,index,alpha};return {get:()=>o};}
const place=(x,y,w,h)=>[x,y,w,h,'Rabblings',[x+BADGE,y,w-BADGE,h],{badge:true}];
/* in the middle of what the badge leaves free */
const middle=(s,x,w)=>x+BADGE+Math.floor((w-BADGE-s.measure(WORD))/2);
function panel(s){const [X,Y,W,H]=s.windows(23),f=s.sprite('cpanel.icn'),w=90,x=X+Math.floor((W-w)/2),y=Y+H-23;if(f)s.draw(stretch(f.get(0),w,5,5,20),0,x,y);s.write(WORD,middle(s,x,w),y+2,f?[s.ink(11)]:[s.ink(0)]);return place(x,y,w,13);}
function options(s,y){const f=s.sprite('start.icn'),x=93,w=134;if(f)s.draw(stretch(f.get(4),w,4,4,30),0,x,y);s.write(WORD,middle(s,x,w),y+5,f?[1,67,31]:[s.ink(0)]);return place(x,y,w,20);}
/* the slab is part of the picture: 126 by 44 at 96,81. Its last four rows move down, and plain stone from beside its words fills the gap */
function slab(s){const a=s.sprite('start.int'),x=96,y=81,w=127,h=44,more=14;if(!a||a.count<2)return null;const A=a.get(0),B=a.get(1),at=(X,Y)=>X<A.w?A.index[Y*A.w+X]:B.index[Y*B.w+X-A.w],n=h+more-4-36,index=new Uint8Array(w*(n+4)),alpha=new Uint8Array(w*(n+4)).fill(1);
 if(A.w+B.w<x+w||A.h<y+h)return null;
 for(let Y=0;Y<n+4;Y++)for(let X=0;X<w;X++){const last=Y>=n,Q=last?y+h-4+Y-n:y+5+Y,k=X-7,q=k%16;index[Y*w+X]=!last&&X>=7&&X<w-9?at(x+7+((k/16|0)%2?15-q:q),Q):at(x+X,Q);}
 /* the words on the rows that are left as they are end at row 36 */
 const o={w,h:n+4,index,alpha};s.draw({get:()=>o},0,x,y+36+4);const top=y+h-2;s.write(WORD,middle(s,x,w)-6,top+1,[31,254]);return place(x+4,top-1,w-8,13);}
root.XeenWayIn={on,panel,options,slab,ROW};
})(window);
