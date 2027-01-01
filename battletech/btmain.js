/* BattleTech: The Crescent Hawk's Inception: a first look at the maps, on the shared flat field (render/field2d.js). Not a game yet. Our own code. */
(function(){
'use strict';
const $=id=>document.getElementById(id),SETS=['amiga','dos'];
let art={},grids=[],V=null,F=null,L=null,at=[0,0],zoom=1,lean=0,who='amiga',no=0;
/* (ours, from how they look; to be read in the program) which tiles each map is drawn with: the star chart has its own, the Star League base too */
const tilesOf=i=>i===14?'MAP.ICN':i===13?'STARLEAG.ICN':'BTTLTECH.ICN';
RabLoad.create({box:$('load'),game:'battletech',start:'Look at the maps',accept:'.icn,.cmp,.mtp,.bld,.exe',amiga:true,mods:false,together:true,
  about:{status:'Only the maps can be looked at so far.',bring:'your own copy: the Amiga disk (.adf), the DOS game folder, or a zip of either or both.'},
  titles:[{id:'bt',name:'The Crescent Hawk\'s Inception',needs:['BTTLTECH.ICN',['MAPS','MAP1.MTP']]}],onStart:take});
async function take(r){const sides={amiga:new Map(),dos:new Map()};
  for(const x of r.all){const n=x.path.split('/').pop().toUpperCase(),b=/\.(ICN|MTP)$|^MAPS$/.test(n)?new Uint8Array(await x.file.arrayBuffer()):null;if(!b)continue;
    if(n.endsWith('.ICN')){try{const t=RabBT.tiles(b),side=t.amiga?'amiga':'dos';if(!sides[side].has(n))sides[side].set(n,t);}catch(e){}}else if(n==='MAPS'){if(!grids.length)grids=RabBT.maps(b);}else{const k=+(/^MAP(\d+)\.MTP$/.exec(n)||[])[1];if(k)(take.dos=take.dos||[])[k-1]=b;}}
  if(!grids.length)grids=(take.dos||[]).map(b=>RabBT.map(b));
  art=sides;who=sides.amiga.size?'amiga':'dos';$('front').hidden=true;$('bar').hidden=false;$('map').innerHTML='';grids.forEach((g,i)=>g&&$('map').add(new Option('Map '+(i+1)+' ('+g.w+' x '+g.h+')',i)));
  for(const s of SETS)$(s).hidden=!sides[s].size;V=RabView3D.create({parent:$('view'),fov:40,background:0x0b0f14});show(0);V.start(()=>{});window.btlab={V,get F(){return F;},art,grids,show,set lean(v){lean=v;rig();},set zoom(v){zoom=v;rig();},at(x,y){at=[x,y];rig();}};}
function show(i,keep){no=i;const g=grids[i],t=art[who].get(tilesOf(i));if(!g||!t)return;const w=g.w*16,h=g.h*16,px=new Uint8Array(w*h);
  for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){const k=g.tiles[y*g.w+x]-t.first;if(k<0||k>=t.n)continue;for(let r=0;r<16;r++)px.set(t.px.subarray(k*256+r*16,k*256+r*16+16),(y*16+r)*w+x*16);}
  if(!keep||!F){if(F)F.dispose();F=RabField2D.create(V,{w,h});L=F.layer({name:'map',rect:[0,0,w,h]});at=[w/2,h/2];zoom=1;}
  const pal=new Uint8Array(768);t.pal.forEach((c,k)=>pal.set(c,k*3));F.palette(pal);L.write(px,w);$('map').value=i;for(const s of SETS)$(s).classList.toggle('on',s===who);rig();}
function rig(){if(!F)return;at=[Math.max(0,Math.min(F.w,at[0])),Math.max(0,Math.min(F.h,at[1]))];F.rig({lean,zoom,about:at});}
$('map').onchange=()=>show(+$('map').value);for(const s of SETS)$(s).onclick=()=>{who=s;show(no,true);};
$('lean').oninput=()=>{lean=+$('lean').value;rig();};$('flat').onclick=()=>{$('lean').value=lean=0;rig();};
/* drag to move, wheel or two fingers to come closer */
const P=new Map(),E=$('view');let far=0;const dots=()=>F.h/zoom/Math.max(1,E.clientHeight);
E.addEventListener('pointerdown',e=>{if(!F)return;E.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);E.classList.add('drag');far=0;});
E.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p||!F)return;const d=[e.clientX-p[0],e.clientY-p[1]];P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===1){const k=dots();at=[at[0]-d[0]*k,at[1]-d[1]*k/Math.cos(lean*Math.PI/180)];}else{const [q,r]=[...P.values()],n=Math.hypot(q[0]-r[0],q[1]-r[1]);if(far)zoom=Math.max(1,Math.min(24,zoom*n/far));far=n;}rig();});
for(const n of ['pointerup','pointercancel'])E.addEventListener(n,e=>{P.delete(e.pointerId);far=0;if(!P.size)E.classList.remove('drag');});
E.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(1,Math.min(24,zoom*Math.exp(-e.deltaY*.0015)));rig();},{passive:false});
addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k&&F&&!$('bar').hidden&&e.target.tagName!=='SELECT'&&e.target.tagName!=='INPUT'){at=[at[0]+k[0]*32,at[1]+k[1]*32];rig();}});
})();
