/* Rabblings Engine: Red Baron 3D's books, boards and rooms on a phone, Rabblings side. Our own code.
   The game's screens are one 640 by 480 picture. On a phone held upright or on its side the Rabblings side cuts that picture
   into its parts (a book's two pages, a board's columns) and sets them out one after another at a size a finger can use; the
   room's own buttons are moved onto their parts (the same buttons, so keys, a controller and the rooms' code are unchanged),
   its HTML panels become full-width blocks, and the chalk summaries are written out as lines that wrap. Classic keeps the
   original's shape; a desktop window is not touched. A part with a button that no rectangle below holds is added by itself,
   so nothing can be left out of reach. */
(function(root){
'use strict';
const doc=root.document;if(!doc)return;
/* the parts of each screen, [x, y, w, h] on the 640 by 480 picture, by the room or its page */
const PAGES=[[40,30,280,395],[320,30,280,395]];
const PARTS={
  book:PAGES,
  flynow:[[6,4,198,236],[222,4,198,236],[438,6,200,126],[438,136,200,98],[6,244,198,98],[222,244,198,98],[438,244,200,98]],
  realism:[[52,14,285,148],[337,14,268,148],[52,162,285,84],[337,180,268,66],[150,254,340,48]],
  graphopts:[[30,20,195,135],[225,20,195,135],[420,20,195,135],[30,155,195,85],[225,155,195,85],[30,240,195,95],[225,240,195,95],[420,155,195,180]],
  medals:[[60,60,520,360]],
  preview:[[40,37,556,324],[285,358,90,76,3.2]],
  'planner-roster':[[45,38,555,70],[45,90,300,125],[345,105,270,110]],'planner-save':[[151,126,338,240]],'planner-saved':[[151,126,338,240]],
  'brief-nav':[[25,35,308,370],[330,15,296,425]],'brief-en':[[25,35,308,370],[330,15,296,425]],'brief-tg':[[25,35,308,370],[330,15,296,425]],'brief-photo':[[25,35,308,370],[330,15,296,425]],
  'brief-sum':[],'debrief-board':[],
  'planner-init':[[50,45,545,55],[40,110,170,90],[245,110,170,90],[435,110,175,90],[245,200,170,90],[435,200,175,90],[50,250,200,45],[49,286,300,84],[350,286,240,84]],
  'planner-card':[[95,95,445,285]]};
const BOOKS=['acesbook','dossier','statbook','sqpilots','sqinfo'];
const CHALK=['brief-sum','debrief-board'],CHIPS=/^planner-(init|card|flight|roster|start|target|map)$/;
const WHOLE=/^(planner-(map|start|target|flight)|debrief-map)/;   /* screens pointed at (the map), or one picture: left as they are */

const css=`
#rbshell.rblay{justify-content:flex-start;gap:4px}
#rbshell.rblay .box{width:100vw!important;height:auto!important;flex:1 1 0;min-height:0;overflow:auto;overscroll-behavior:contain;align-self:stretch}
#rbshell.rblay.side .box{width:auto!important;min-width:0}
#rbshell.rblay canvas.sc{visibility:hidden}
#rbshell.rblay .box>div{position:static!important}
#rbshell.rblay .rlayer{position:relative;inset:auto;min-height:100%;pointer-events:auto;--k:1}
#rbshell.rblay .rlayer>.bd{display:none}
#rbshell.rblay .rblflow{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;align-content:flex-start;gap:6px;padding:4px 0}
#rbshell.rblay .rblflow canvas{display:block}
#rbshell.rblay .rlayer>.rblpanel{position:relative!important;left:auto!important;top:auto!important;width:calc(100% - 12px)!important;height:auto!important;max-height:none!important;margin:6px;font-size:17px!important;--k:1.25}
#rbshell.rblay .rlayer>.rblpanel #rbcareer.inroom{position:static;height:auto;max-height:none;font-size:17px}
#rbshell.rblay .rlayer>.rblpanel button,#rbshell.rblay .rlayer>.rblpanel select,#rbshell.rblay .rlayer>.rblpanel input{min-height:44px}
#rbshell.rblay .rblchalk{flex:0 0 100%;box-sizing:border-box;background:#2f4a47;border:6px ridge #7a5632;color:#eef0e8;font:17px/1.5 "Times New Roman",Times,serif;padding:10px 12px;white-space:pre-wrap;overflow-wrap:anywhere}
#rbshell .rblchips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:6px;flex:0 0 100%;box-sizing:border-box}
#rbshell .rblchips button{min-height:44px;min-width:92px;background:linear-gradient(#e9c98c,#a8783e);color:#2a1a0a;border:1px solid #5a3a1a;border-radius:4px;font:bold 15px "Times New Roman",Times,serif}
@media (pointer:coarse){#rbshell .rhot.plate::after,#rbshell .rhot[data-id^=tab-]::after{content:"";position:absolute;inset:0 -4px}#rbshell.rblay .rbox[data-id^=snd-mute]::after{content:"";position:absolute;inset:-9px -60px -9px -8px}}
/* in the air, Rabblings side: the game's panels and the Keys pad on a phone upright (a sheet at the foot) and on its side */
@media (orientation:portrait) and (max-width:600px){body.rbrooms .rbsim{width:92vw;box-sizing:border-box;max-height:92vh;overflow:auto}body.rbrooms .rbsim button{min-height:48px;font-size:17px}body.rbrooms .rbsim .cols{flex-direction:column;align-items:stretch}body.rbrooms .rbsim label{min-height:36px}
 body.rbrooms #rbkeypad{left:0;top:auto;bottom:0;transform:none;width:100vw;max-width:100vw;max-height:72vh}body.rbrooms #rbkeypad .g{display:grid;grid-template-columns:repeat(4,1fr)}body.rbrooms #rbkeypad button{min-height:46px;min-width:0}}
@media (orientation:landscape) and (max-height:560px){body.rbrooms .rbsim{max-height:96vh;overflow:auto;box-sizing:border-box}body.rbrooms .rbsim .cols{flex-wrap:wrap;justify-content:center;max-width:92vw}body.rbrooms .rbsim button{min-height:40px}
 body.rbrooms #rbkeypad>div:first-child{padding-right:76px}body.rbrooms #rbkeypad{top:48px;transform:translateX(-50%);width:calc(100vw - 184px);max-width:calc(100vw - 184px);max-height:calc(100vh - 54px)}body.rbrooms #rbkeypad .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr))}body.rbrooms #rbkeypad button{min-height:40px;min-width:0}}`;
doc.head.appendChild(Object.assign(doc.createElement('style'),{id:'rblay-css',textContent:css}));

const phone=()=>{const w=innerWidth,h=innerHeight;return w<h&&w<=600?'tall':w>=h&&h<=560?'wide':'';};
const ours=()=>doc.body.classList.contains('rbrooms');
const pct=v=>/%$/.test(v)?parseFloat(v)/100:null;
/* a button's own place on the picture, as the room set it (in percent); ours are in dots, so a later move by the room shows */
function source(e){const x=pct(e.style.left),y=pct(e.style.top),w=pct(e.style.width),h=pct(e.style.height);
  if(x!=null&&y!=null){const o=e._rbl||[0,0,0,0];e._rbl=[x*640,y*480,w!=null?w*640:o[2]||(e.naturalWidth||100),h!=null?h*480:o[3]||24];e._rblw=[e.style.left,e.style.top,e.style.width,e.style.height];}
  return e._rbl;}
let on=false,comp=null,queued=false,lastSig='';
function restore(S){S.classList.remove('rblay');for(const x of S.querySelectorAll('.rblflow,.rblchips'))x.remove();
  for(const e of S.querySelectorAll('.rlayer *'))if(e._rblw){const [l,t,w,h]=e._rblw;Object.assign(e.style,{left:l,top:t,width:w,height:h});e.style.removeProperty('--k');delete e._rblw;delete e._rbl;}
  for(const e of S.querySelectorAll('.rblpanel'))e.classList.remove('rblpanel');on=false;lastSig='';}
/* the picture as it is seen: the screen, our backdrop over it, the game's boards over that */
function compose(S,R){if(!comp){comp=doc.createElement('canvas');comp.width=640;comp.height=480;}const g=comp.getContext('2d');g.clearRect(0,0,640,480);g.drawImage(S.querySelector('canvas.sc'),0,0,640,480);
  for(const b of R.querySelectorAll(':scope>.bd')){if(b.tagName==='IMG'){if(!b.complete||!b.naturalWidth){b.addEventListener('load',queue,{once:true});continue;}const k=Math.max(640/b.naturalWidth,480/b.naturalHeight);g.drawImage(b,(640-b.naturalWidth*k)/2,(480-b.naturalHeight*k)/2,b.naturalWidth*k,b.naturalHeight*k);}else g.drawImage(b,0,0);}
  return comp;}
const inside=(r,x,y)=>x>=r[0]&&x<r[0]+r[2]&&y>=r[1]&&y<r[1]+r[3];
function chipLabel(b){const id=b.dataset.id||'',t=(b.title||id).split(':')[0].replace(/^The /,'');let m;
  if((m=/^o-(\w+)-(\d)$/.exec(id)))return ({std:'Rounds',inc:'Incendiary',bomb:'Bombs',rocket:'Rockets'}[m[1]]||m[1])+' '+(+m[2]+1);
  if(/-(u|l)$/.test(id))return t+' \u2212';if(/-(d|r)$/.test(id))return t+' +';return t.length>18?t.slice(0,18):t;}
function layout(){queued=false;const S=doc.getElementById('rbshell');if(!S)return;const R=S.querySelector('.rlayer[data-room]'),mode=phone();
  if(!R||!mode||!ours()||S.hidden){if(on)restore(S);return;}
  const room=R.dataset.room,page=R.dataset.page||'',key=PARTS[page]!==undefined?page:BOOKS.includes(room)?'book':room;
  const whole=WHOLE.test(page),kids=[...R.children].filter(e=>!e.classList.contains('rblflow')&&!e.classList.contains('bd')&&!e.classList.contains('rblchips'));
  const panels=kids.filter(e=>e.classList.contains('rpanel')&&!e.classList.contains('bg')&&!e.style.backgroundImage);
  const placed=kids.filter(e=>!panels.includes(e)&&e.tagName!=='STYLE'&&source(e)&&!(e.style.inset&&!e.style.left));
  const chips=CHIPS.test(page);
  const sig=[mode,innerWidth,innerHeight,room,page,panels.length,placed.map(e=>(e.dataset.id||e.className)+':'+(e._rbl||[]).map(Math.round)+(e.hidden?'h':'')+(e.disabled?'d':'')).join()].join('|');
  if(whole){if(on)restore(S);if(chips)chipRow(S,R,placed,sig);return;}
  if(!PARTS[key]&&!panels.length&&!placed.some(e=>e.classList.contains('bg'))){if(on)restore(S);return;}
  const stale=!R.querySelector(':scope>.rblflow');
  if(sig===lastSig&&!stale&&!placed.some(e=>/%$/.test(e.style.left))){draw(S,R);return;}   /* a button the room put back on the picture is placed again */
  for(const x of S.querySelectorAll('.rblchips'))x.remove();
  S.classList.add('rblay');on=true;for(const e of panels)e.classList.add('rblpanel');
  const box=R.closest('.box');let flow=R.querySelector(':scope>.rblflow');if(!flow){flow=doc.createElement('div');flow.className='rblflow';R.prepend(flow);}flow.innerHTML='';
  const W=box.clientWidth||innerWidth;
  const parts=(PARTS[key]||[]).map(r=>({r,els:[]}));
  for(const e of placed){const [x,y,w,h]=e._rbl;if(e.classList.contains('bg')){parts.push({r:[x,y,w,h],els:[e]});continue;}
    let p=parts.find(q=>inside(q.r,x+w/2,y+h/2));if(!p){p={r:[x,y,w,h],els:[]};parts.push(p);}p.els.push(e);}
  /* a panel laid over the picture (the sound setting, the mission list) holds the buttons on it */
  const bg=parts.find(p=>p.els.length&&p.els[0].classList.contains('bg'));
  if(bg)for(const p of parts.slice())if(p!==bg){const inner=p.els.filter(e=>{const [x,y,w,h]=e._rbl;return inside(bg.r,x+w/2,y+h/2);});if(!inner.length)continue;bg.els.push(...inner);p.els=p.els.filter(e=>!inner.includes(e));if(!p.els.length)parts.splice(parts.indexOf(p),1);}
  if(CHALK.includes(page)&&R.chalk){const d=doc.createElement('div');d.className='rblchalk';const rows=new Map();
    for(const c of R.chalk){if(placed.some(e=>e.classList.contains('plate')&&inside(e._rbl,c.x,c.y+4)))continue;const k=Math.round(c.y);rows.set(k,(rows.has(k)?rows.get(k)+'    ':'')+c.s);}
    d.textContent=[...rows.keys()].sort((a,b)=>a-b).map(k=>rows.get(k).trim()).join('\n');flow.append(d);}
  for(const p of parts){const [x,y,w,h,z]=p.r,small=w<150&&h<60;
    const s=z?Math.min(z,(W-8)/w):small?Math.min(2,(W/2-8)/w):mode==='tall'?Math.min(2.2,W/w):Math.min(PARTS[key]===PAGES?(W-8)/2/w:1.75,(W-8)/w,p.els.length&&h<240?2:1.75);
    const c=doc.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));c.style.width=Math.floor(w*s)+'px';c.style.height=Math.floor(h*s)+'px';c._src=p.r;flow.append(c);p.c=c;p.s=Math.floor(w*s)/w;}
  draw(S,R);
  const o=R.getBoundingClientRect();
  for(const p of parts){const r=p.c.getBoundingClientRect(),ox=r.left-o.left,oy=r.top-o.top,[x,y]=p.r;
    for(const e of p.els){const [ex,ey,ew,eh]=e._rbl;Object.assign(e.style,{position:'absolute',left:(ox+(ex-x)*p.s)+'px',top:(oy+(ey-y)*p.s)+'px',width:(ew*p.s)+'px',height:(eh*p.s)+'px'});e.style.setProperty('--k',p.s.toFixed(3));}}
  if(chips)addChips(flow,placed);
  lastSig=sig;}
function addChips(into,placed){const list=placed.filter(e=>e.tagName==='BUTTON'&&!e.disabled&&e.dataset.id!=='map'&&!e.classList.contains('plate')&&Math.min(parseFloat(e.style.width)*(/%$/.test(e.style.width)?innerWidth/100:1),parseFloat(e.style.height)*(/%$/.test(e.style.height)?innerWidth*.0075:1))<30);
  if(!list.length)return null;const d=doc.createElement('div');d.className='rblchips';for(const e of list){const b=doc.createElement('button');b.type='button';b.dataset.id='chip-'+e.dataset.id;b.textContent=chipLabel(e);b.title=e.title;b.onclick=()=>e.click();d.append(b);}into.append(d);return d;}
function chipRow(S,R,placed,sig){if(sig===lastSig&&S.querySelector('.rblchips'))return;for(const x of S.querySelectorAll('.rblchips'))x.remove();const d=addChips(R.closest('.box').parentNode,placed);if(d){const side=S.classList.contains('side');Object.assign(d.style,{flex:side?'0 1 176px':'0 0 auto',maxHeight:side?'100%':'45vh',alignContent:'flex-start',overflow:'auto'});}lastSig=sig;}
function draw(S,R){const src=compose(S,R);for(const c of R.querySelectorAll(':scope>.rblflow>canvas')){const [x,y,w,h]=c._src,g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(src,x,y,w,h,0,0,c.width,c.height);}}
function queue(){if(queued)return;queued=true;requestAnimationFrame(layout);}
function watch(){const S=doc.getElementById('rbshell');if(!S)return false;
  new MutationObserver(m=>{if(m.some(x=>!(x.target.closest&&x.target.closest('.rblflow,.rblchips'))&&!(x.type==='attributes'&&x.attributeName==='style'&&!/%/.test(x.target.style.left||''))))queue();}).observe(S,{subtree:true,childList:true,attributes:true,attributeFilter:['style','data-page','hidden','disabled']});
  new MutationObserver(queue).observe(doc.body,{attributes:true,attributeFilter:['class']});addEventListener('resize',()=>{lastSig='';queue();});
  setInterval(()=>{if(on&&!S.hidden){const R=S.querySelector('.rlayer[data-room]');if(R)draw(S,R);}},400);queue();return true;}
const t=setInterval(()=>{if(watch())clearInterval(t);},300);
root.RabRBLayout={PARTS,layout,get on(){return on;}};
})(typeof window!=='undefined'?window:globalThis);
