/* A way on and a way back by hand for every window of the original (Lucas, 25 December: a prompt that only names a key does not work on every device). The
   original leaves some windows by a key alone: "press any key", or Esc with no button drawn for it. For those a plain button stands beside the picture: Go on,
   Back, OK. A phone puts the same ones among its keys (phone.js), a computer or a tablet gets them here. The original's own picture is not touched. Our own code.
     XeenWays.extra(buttons, how, film) -> [{key, word}]    what a window lacks
     XeenWays.create({screen() -> the painted screen that is up or null, busy(), film()}) */
(function(root){
'use strict';
/* how (screen.js): 'any' waits for any key, 'type' for typed letters, 'fight' and 'must' have no way out but their own buttons */
function extra(L,how,film){const own=L.filter(b=>b[4]!=null&&b[2]<300),all=L.map(b=>b[4]);if(how==='type')return [{key:'Enter',word:'OK'},{key:'Escape',word:'Back'}];
 if(!own.length)return !film||how==='any'?[{key:'Enter',word:'Go on'}]:[];
 return !how&&!all.includes('Escape')&&!all.every(k=>k==='Y'||k==='N')?[{key:'Escape',word:'Back'}]:[];}
function create(ctx){
 let box=null,sig='',next='',since=0;
 const css='#ways{position:absolute;z-index:61;display:none;gap:6px;flex-direction:column}#ways button{min-width:84px;min-height:44px;padding:0 12px;border:2px solid #222;background:#77746e;color:#111;font:17px Georgia,serif;box-shadow:inset 2px 2px 0 #aaa,inset -2px -2px 0 #444;cursor:pointer;touch-action:manipulation}#ways button:active{filter:brightness(1.25)}';
 let small=null;function hide(){sig=next='';if(box)box.style.display='none';if(small){small.style.transform='';small=null;}}
 function look(){const s=document.body.classList.contains('phone')||ctx.busy()?null:ctx.screen(),L=s&&s.canvas&&s.how!=='fight'?extra(s.buttons,s.how,ctx.film()):[];
  if(!L.length){hide();return;}
  const c=s.canvas,r={x:c.offsetLeft,y:c.offsetTop,width:c.offsetWidth,height:c.offsetHeight,right:c.offsetLeft+c.offsetWidth,bottom:c.offsetTop+c.offsetHeight},now=JSON.stringify([L,r.x,r.y,r.width,r.height,innerWidth,innerHeight]);if(now===sig)return;
  if(now!==next){next=now;since=performance.now();hide();next=now;return;}if(performance.now()-since<200)return;   /* a picture that is only passing gets none */
  if(!box){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);box=document.createElement('div');box.id='ways';document.body.appendChild(box);box.addEventListener('pointerdown',e=>e.stopPropagation());}
  sig=now;box.textContent='';for(const q of L){const b=document.createElement('button');b.type='button';b.textContent=q.word;b.dataset.key=q.key;b.onclick=()=>{const s=ctx.screen();hide();if(s)s.send(q.key);};box.appendChild(b);}
  /* beside the picture where there is room, below it where there is some, else over its lower right corner, where the frame's arrows rest while a window is up.
     Never on the Rabblings badge, which lies above everything */
  const w=100,h=50*L.length;if(ctx.film()&&innerWidth-r.right<w+8&&innerHeight-r.bottom<54){const k=(innerHeight-54-r.y)/r.height;c.style.transformOrigin='50% 0';c.style.transform='scale('+k+')';small=c;r.right-=r.width*(1-k)/2;r.width*=k;r.height*=k;r.bottom=r.y+r.height;}   /* a film's words may stand anywhere on it: it makes room */
  const side=innerWidth-r.right>=w+8,below=innerHeight-r.bottom>=54;box.style.flexDirection=below&&!side?'row':'column';box.style.display='flex';
  const bw=box.offsetWidth,bh=box.offsetHeight;let x=side?r.right+8:r.right-bw-r.width*.02,y=side?r.bottom-bh-8:below?r.bottom+5:r.bottom-bh-r.height*.02;
  for(const e of document.querySelectorAll('.rab-badge')){const b=e.getBoundingClientRect();if(b.width&&x<b.right+4&&x+bw>b.x-4&&y<b.bottom+4&&y+bh>b.y-4){if(side)y=b.y-bh-8;else x=b.x-bw-8;}}
  box.style.left=x+'px';box.style.top=y+'px';}
 setInterval(look,100);return {look};}
root.XeenWays={extra,create};
})(window);
