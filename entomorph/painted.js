/* Entomorph: the painted frame of the full screen (ours): stone and moss round the edges, the two tubes, and a bar with the buttons and spell slots, from our own pictures
   (ui/skins/hive). It only shows: a press goes through it to the game, and WHERE says which of the game's own buttons lies under it.
     const H=EntoPainted.create({parent, skin, icons, W, big})    W dots across, 480 high
     H.press(x, y)  -> [x, y] of the game's own button under it, false on dead stone, null on the world; big: true makes the bar large enough for fingers
         H.show({...}) what the bars and slots hold now      H.fit(box, inset)      H.remove() */
(function(root){
'use strict';
const BAR={w:600,h:87};
/* across the flat middle: what, where in it, and the middle of the game's own button for it */
const ITEMS=[['pack',-118,[80,436]],['book',-71,[172,436]],['slot0',-24,[248,444]],['slot1',23,[305,444]],['slot2',70,[362,444]],['menu',117,[567,436]]],SIZE=42,LINE=437;
const BIG=1.27,up=(y,s)=>480-(480-y)*s;/* everything in the bar grows from the foot of the screen */
function places(W,big){const m=W/2,s=big?BIG:1;return ITEMS.map(([n,x,to])=>({name:n,x:m+x*s,y:up(LINE,s),r:SIZE/2*s,to}));}
const tubes=(W,ins,big)=>[['life',17+ins],['mana',W-47-ins]].map(([name,x])=>({name,x,y:big?60:84,w:30,h:big?270:300}));
/* a button's place on the game's own foot; false: stone with nothing to press; null: not on the frame at all */
function press(W,x,y,big,ins){const p=places(W,big).find(q=>(x-q.x)**2+(y-q.y)**2<=(q.r+1)**2);if(p)return p.to;const s=big?BIG:1,d=Math.abs(x-W/2)/s,h=(480-y)/s;if(d<165&&h<78||d<BAR.w/2&&h<78-(d-165)*.5)return false;return tubes(W,ins||0,big).some(t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h)?false:null;}
function create(o){const doc=root.document,W=o.W,big=!!o.big,s=big?BIG:1,pic=n=>o.skin+n+'.webp',host=doc.createElement('div'),parts={};host.id='hive';host.style.cssText='position:absolute;pointer-events:none;overflow:hidden;z-index:1';o.parent.appendChild(host);let k=0,inset=-1,was={};
  const el=(css,bg,size)=>{const e=doc.createElement('div');e.style.cssText='position:absolute;'+css+(bg?';background:url("'+pic(bg)+'") 0 0/'+(size||'100% 100%')+' no-repeat':'');host.appendChild(e);return e;};
  const at=(e,x,y,w,h)=>{e.style.left=x*k+'px';e.style.top=y*k+'px';e.style.width=w*k+'px';e.style.height=h*k+'px';};
  for(const n of ['top','bottom','left','right']){const e=el('');e.style.background='url("'+pic(n==='left'||n==='right'?'side':n)+'") 0 0 '+(n==='left'||n==='right'?'repeat-y':'repeat-x');if(n==='right')e.style.transform='scaleX(-1)';parts[n]=e;}
  for(const n of ['tl','tr','bl','br']){const e=parts[n]=el('','corner-'+n),m='linear-gradient(to '+(n[1]==='l'?'right':'left')+',#000 78%,transparent),linear-gradient(to '+(n[0]==='t'?'bottom':'top')+',#000 78%,transparent)';e.style.webkitMaskImage=e.style.maskImage=m;e.style.webkitMaskComposite='source-in';e.style.maskComposite='intersect';}/* its ends melt into the lengths that run on under it */
  /* a tube in three pieces, so that only its glass grows: claws at the ends, and the liquid between, its top kept as it falls */
  const tube=(n,liquid)=>{const t=parts[n]=el('');t.glass=el('');t.glass.style.cssText+=';border-style:solid;border-width:0;border-image:url("'+pic('tube')+'") 116 0 116 0 fill / 1 / 0 stretch';t.fill=el('overflow:hidden');t.in=doc.createElement('div');t.in.style.cssText='position:absolute;left:0;bottom:0;width:100%;border-image:url("'+pic(liquid)+'") 30 0 30 0 fill stretch;border-style:solid';t.fill.appendChild(t.in);t.claws=el('');t.claws.style.cssText+=';border-style:solid;border-image:url("'+pic('tube')+'") 116 0 116 0 stretch';return t;};
  tube('life','liquid-red');tube('mana','liquid-green');parts.bar=el('','bar');
  const flat=(n,liquid,icon)=>{const t=parts[n]=el('','tube-flat');t.fill=el('','');t.fill.style.background='url("'+pic(liquid)+'") 0 0 no-repeat';t.icon=el('',icon,'contain');t.icon.style.backgroundPosition='center';return t;};
  flat('claws','liquid-amber','claw');flat('shell','liquid-amber','shell');flat('charge','liquid-blue','wisp');
  for(const [n] of ITEMS){const e=parts[n]=el('',/^slot/.test(n)?'slot':'button');const i=e.icon=doc.createElement(/^slot/.test(n)?'canvas':'img');if(i.tagName==='IMG'){i.alt='';i.src=o.icons+({pack:'inventory',book:'spells',menu:'settings'})[n]+'.webp';i.style.cssText='position:absolute;left:24%;top:24%;width:52%;height:52%;object-fit:contain;filter:drop-shadow(0 1px 2px #000)';}else{i.width=i.height=52;i.style.cssText='position:absolute;left:16%;top:16%;width:68%;height:68%;border-radius:50%;display:none';}e.appendChild(i);}
  const TUBE=Object.assign({claw:27},tubes(W,0,big)[0]),FLAT={w:84*s,h:15.3*s};
  function lay(){const T=14,c=68;at(parts.top,0,-.5,W,T);at(parts.bottom,0,480.5-T,W,T);at(parts.left,-.5,0,T,480);at(parts.right,W-T+.5,0,T,480);parts.top.style.backgroundSize=parts.bottom.style.backgroundSize='auto '+T*k+'px';parts.left.style.backgroundSize=parts.right.style.backgroundSize=T*k+'px auto';
    at(parts.tl,-3,-3,c,c);at(parts.tr,W-c+3,-3,c,c);at(parts.bl,-3,480-c+3,c,c);at(parts.br,W-c+3,480-c+3,c,c);
    for(const {name:n,x} of tubes(W,inset,big)){const t=parts[n],b=TUBE.claw*k;at(t.glass,x,TUBE.y,TUBE.w,TUBE.h);at(t.claws,x,TUBE.y,TUBE.w,TUBE.h);for(const e of [t.glass,t.claws]){e.style.boxSizing='border-box';e.style.borderWidth=b+'px 0';}at(t.fill,x+5,TUBE.y+17,TUBE.w-10,TUBE.h-34);t.in.style.boxSizing='border-box';t.in.style.borderWidth=7*k+'px 0';t.in.style.height=(TUBE.h-34)*k+'px';}
    at(parts.bar,(W-BAR.w*s)/2,480-BAR.h*s+1,BAR.w*s,BAR.h*s);for(const q of places(W,big))at(parts[q.name],q.x-q.r,q.y-q.r,q.r*2,q.r*2);
    /* the strength of the next blow and the shell lie on the wings' inner ends, the spell's charge over the slots while one is held */
    for(const [n,x,y] of [['claws',W/2-143*s-FLAT.w,up(443,s)],['shell',W/2+(143+20)*s,up(443,s)],['charge',W/2+23*s-FLAT.w/2,up(388,s)]]){const t=parts[n];at(t,x,y,FLAT.w,FLAT.h);at(t.icon,x-19*s,y-2*s,19*s,19*s);t.box=[x+9.5*s,y+3.2*s,FLAT.w-19*s,FLAT.h-6.4*s];}was={};}
  const level=(n,v)=>{v=Math.max(0,Math.min(1,v||0));if(was[n]===v)return;was[n]=v;const t=parts[n];if(t.in){const h=(TUBE.h-34)*v;t.in.style.height=Math.max(h?4:0,h)*k+'px';t.in.style.display=h?'':'none';}else{const [x,y,w,h]=t.box;at(t.fill,x,y,w*v,h);t.fill.style.backgroundSize=w*k+'px '+h*k+'px';}};
  const see=(n,on)=>{if(was['see'+n]===on)return;was['see'+n]=on;const t=parts[n];for(const e of [t,t.fill,t.icon])if(e)e.style.display=on?'':'none';},face=(n,f)=>{if(was['face'+n]===f)return;was['face'+n]=f;parts[n].style.backgroundImage='url("'+pic(f)+'")';};
  return {host,W,big,press:(x,y)=>press(W,x,y,big,inset),places:()=>places(W,big),
    fit(box,ins){const nk=box.height/480;if(nk===k&&ins===inset)return;k=nk;inset=ins;host.style.width=box.width+'px';host.style.height=box.height+'px';lay();},
    /* {life, mana, claws, shell: 0 to 1, charge: 0 to 1 or null, slots:[{pic:{w,h,rgba}, key, state}|null], over: name, open: name, light: 0 to 1} */
    show(q){level('life',q.life);level('mana',q.mana);see('claws',q.claws!=null);see('shell',q.shell!=null);see('charge',q.charge!=null);if(q.claws!=null)level('claws',q.claws);if(q.shell!=null)level('shell',q.shell);if(q.charge!=null)level('charge',q.charge);
      for(const n of ['pack','book','menu'])face(n,q.open===n?'button-on':q.over===n?(q.down?'button-down':'button-hi'):'button');
      q.slots.forEach((s,i)=>{const n='slot'+i,c=parts[n].icon;face(n,s?s.state==='charge'?'slot-charge':'slot-ready':'slot');const key=s?s.key:'';if(was['key'+n]===key)return;was['key'+n]=key;c.style.display=s?'':'none';if(s&&s.rgba){c.width=s.w;c.height=s.h;c.getContext('2d').putImageData(new ImageData(s.rgba,s.w,s.h),0,0);}});
      const l=q.light==null?1:q.light;if(was.light!==l){was.light=l;host.style.filter=l>=1?'':'brightness('+l+')';}},
    hide(h){host.style.display=h?'none':'';},remove(){host.remove();}};}
const api={create,press,places,BAR};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.EntoPainted=api;
})(typeof window!=='undefined'?window:globalThis);
