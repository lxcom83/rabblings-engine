// Rabblings engine — procedural wall weathering overlays. Composites aging/grain detail onto a base texture so flat
// game tiles read as real stone or wood. Stone is isotropic (pitting, cracks, moss, soot); wood is directional
// (grain + knots along the plank axis, seam darkening, floor rot). Blend rules: multiply / overlay / soft-light /
// normal-alpha, exactly as a layered material would. Procedural now (so the look is tunable immediately); the same
// apply() can later composite authored overlay art instead.
(function(root){
'use strict';
const MATERIALS=[['stone','Stone'],['wood','Wood']];
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const layer=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function blend(ctx,lay,mode,alpha){ctx.save();ctx.globalCompositeOperation=mode;ctx.globalAlpha=alpha;ctx.drawImage(lay,0,0);ctx.restore();}

// --- stone: pitting speckle (multiply), branching cracks (multiply), soot vignette (multiply), moss+seepage from the top (normal) ---
function stone(ctx,w,h,k,rng,opts){const no=opts&&opts.without||[];   /* a layer left out is still drawn aside, so the others fall where they did */
  const area=Math.max(1,(w*h)/4096); // keep crack/moss density consistent at any texture size, so bigger walls vary block-to-block
  // micro pitting / mineral speckle
  const sp=layer(w,h),sg=sp.getContext('2d'),id=sg.createImageData(w,h),d=id.data;
  for(let i=0;i<w*h;i++){const r=rng();let v=255;if(r<0.22)v=150+((rng()*90)|0);else if(r<0.5)v=225+((rng()*30)|0);
    d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255;}
  sg.putImageData(id,0,0);if(!no.includes('pitting'))blend(ctx,sp,'multiply',0.35+0.45*k);
  // a few branching cracks
  const cr=layer(w,h),cg=cr.getContext('2d');cg.strokeStyle='rgba(40,32,24,1)';cg.lineCap='round';
  const cracks=Math.max(1,Math.round((0.12+0.5*k)*area));
  for(let n=0;n<cracks;n++){let x=rng()*w,y=rng()*h,a=rng()*6.28;const segs=5+((rng()*6)|0);cg.lineWidth=0.4+rng()*0.5;cg.beginPath();cg.moveTo(x,y);
    for(let s=0;s<segs;s++){a+=(rng()-0.5)*1.2;x+=Math.cos(a)*(2+rng()*5);y+=Math.sin(a)*(2+rng()*5);cg.lineTo(x,y);}cg.stroke();
    if(rng()<0.5){cg.lineWidth=0.4;cg.beginPath();cg.moveTo(x,y);let a2=a+(rng()-0.5)*2;for(let s=0;s<4;s++){a2+=(rng()-0.5)*1.2;x+=Math.cos(a2)*4;y+=Math.sin(a2)*4;cg.lineTo(x,y);}cg.stroke();}}
  if(!no.includes('cracks'))blend(ctx,cr,'multiply',0.14+0.18*k);
  // soot / grime vignette, darker at edges and base
  const vg=layer(w,h),vgc=vg.getContext('2d');const grad=vgc.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'rgba(90,90,90,1)');grad.addColorStop(0.5,'rgba(255,255,255,1)');grad.addColorStop(1,'rgba(120,120,120,1)');
  vgc.fillStyle=grad;vgc.fillRect(0,0,w,h);if(!no.includes('grime'))blend(ctx,vg,'multiply',0.25*k);
  // moss + seepage streaking down from the top edge
  const mo=layer(w,h),mg=mo.getContext('2d');const streaks=Math.max(0,Math.round((0.15+0.7*k)*area));
  for(let n=0;n<streaks;n++){const x=rng()*w,len=h*(0.12+rng()*0.4),wd=2+rng()*4;const g=mg.createLinearGradient(x,0,x,len);
    const green=rng()<0.5;g.addColorStop(0,green?'rgba(74,92,52,0.42)':'rgba(44,54,60,0.4)');g.addColorStop(1,'rgba(0,0,0,0)');
    mg.fillStyle=g;mg.fillRect(x-wd/2,0,wd,len);}
  if(!no.includes('moss'))blend(ctx,mo,'source-over',0.3+0.3*k);}

// --- wood: directional grain (soft-light) + knots, plank-seam darkening (multiply), floor rot (normal) ---
function wood(ctx,w,h,k,rng,opts){
  const vertical=(opts&&opts.plankAxis)==='v';const L=vertical?h:w,T=vertical?w:h; // L = along plank, T = across
  const area=Math.max(1,(w*h)/4096);
  const planks=Math.max(2,Math.round(T/14)),gap=T/planks;
  // soft grain + an occasional knot, drawn in plank space (x = along the board) then rotated for vertical boards
  const gr=layer(w,h),g=gr.getContext('2d');g.save();if(vertical){g.translate(w,0);g.rotate(Math.PI/2);}
  for(let p=0;p<planks;p++){const y0=p*gap,lines=2+Math.round(gap/6);
    for(let i=0;i<lines;i++){const y=y0+1.5+rng()*(gap-3),dark=rng()<0.5;
      g.strokeStyle=dark?'rgba(60,40,20,0.13)':'rgba(232,206,164,0.09)';g.lineWidth=0.7+rng()*1.0;g.beginPath();g.moveTo(0,y);
      let yy=y;for(let x=0;x<=L;x+=14){yy+=(rng()-0.5)*0.8;g.lineTo(x,Math.max(y0+1,Math.min(y0+gap-1,yy)));}g.stroke();}
    // knots — usually one, sometimes two: a dark core with a soft halo and the grain swept around it
    const nk=rng()<0.45*k?2:rng()<0.55+0.3*k?1:0;
    for(let n=0;n<nk;n++){const cx=rng()*L,cy=y0+gap*(0.25+rng()*0.5),rx=1.4+rng()*2.6,ry=rx*(1.3+rng()*0.8);
      const rad=g.createRadialGradient(cx,cy,0.3,cx,cy,ry*1.3);rad.addColorStop(0,'rgba(34,20,8,0.7)');rad.addColorStop(0.45,'rgba(60,38,18,0.33)');rad.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=rad;g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,6.283);g.fill();
      g.strokeStyle='rgba(40,24,10,0.16)';g.lineWidth=0.6;for(let rr=ry*1.5;rr<ry*2.5;rr+=1.3){g.beginPath();g.ellipse(cx,cy,rr*0.85,rr,0,-1.1,1.1);g.stroke();g.beginPath();g.ellipse(cx,cy,rr*0.85,rr,Math.PI,-1.1,1.1);g.stroke();}}
    // the odd split running along the grain
    if(rng()<0.5*k){const y=y0+2+rng()*(gap-4),x0=rng()*L*0.6,len=L*(0.15+rng()*0.3);g.strokeStyle='rgba(20,12,5,0.4)';g.lineWidth=0.5+rng()*0.6;
      g.beginPath();g.moveTo(x0,y);let yy=y;for(let x=x0;x<=x0+len;x+=10){yy+=(rng()-0.5)*0.6;g.lineTo(x,yy);}g.stroke();}}
  // scuffs / gouges across the grain
  const scuffs=Math.round((1+2*k)*area);
  for(let n=0;n<scuffs;n++){const x=rng()*L,y=rng()*T,len=3+rng()*7,ang=(rng()-0.5)*0.8+Math.PI/2;g.strokeStyle=rng()<0.5?'rgba(235,212,170,0.1)':'rgba(30,18,8,0.14)';g.lineWidth=0.6+rng()*0.8;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(ang)*len,y+Math.sin(ang)*len);g.stroke();}
  // soft weather/age stains
  const stains=Math.round((0.5+1.5*k)*area);
  for(let n=0;n<stains;n++){const x=rng()*L,y=rng()*T,r=4+rng()*10,rad=g.createRadialGradient(x,y,1,x,y,r);rad.addColorStop(0,'rgba(30,20,10,0.12)');rad.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=rad;g.beginPath();g.ellipse(x,y,r,r*0.7,rng()*3,0,6.283);g.fill();}
  // peg / nail holes near the plank ends
  for(let p=0;p<planks;p++){const yc=p*gap+gap/2;g.fillStyle='rgba(24,14,6,0.5)';
    if(rng()<0.7){g.beginPath();g.ellipse(3+rng()*4,yc+(rng()-0.5)*gap*0.3,1,1.2,0,0,6.283);g.fill();}
    if(rng()<0.7){g.beginPath();g.ellipse(L-3-rng()*4,yc+(rng()-0.5)*gap*0.3,1,1.2,0,0,6.283);g.fill();}}
  g.restore();blend(ctx,gr,'soft-light',0.8);blend(ctx,gr,'overlay',0.22*k);
  // plank seams: a soft groove with a thin highlight lip below, so the boards read with depth
  const sm=layer(w,h),smc=sm.getContext('2d');smc.save();if(vertical){smc.translate(w,0);smc.rotate(Math.PI/2);}
  for(let p=1;p<planks;p++){const y=p*gap+(rng()-0.5)*1.2;
    smc.fillStyle='rgba(22,13,6,0.5)';smc.fillRect(0,y-0.7,L,1.4);
    smc.fillStyle='rgba(236,212,172,0.12)';smc.fillRect(0,y+0.9,L,0.7);}
  smc.restore();blend(ctx,sm,'source-over',0.5+0.3*k);
  // subtle damp/worn darkening along the floor edge (bottom)
  const rt=layer(w,h),rtc=rt.getContext('2d');const gg=rtc.createLinearGradient(0,h,0,h*0.68);
  gg.addColorStop(0,'rgba(30,32,22,0.45)');gg.addColorStop(1,'rgba(0,0,0,0)');rtc.fillStyle=gg;rtc.fillRect(0,h*0.6,w,h*0.4);
  blend(ctx,rt,'source-over',0.25+0.35*k);}

// apply(base, material, opts) → a new canvas = base with the material's weathering composited on top.
// opts: { intensity 0..1 (default .6), plankAxis 'h'|'v' (wood), seed, without: ['pitting','cracks','moss','grime'] (stone) }
function apply(base,material,opts){opts=opts||{};const w=base.width,h=base.height,k=opts.intensity==null?0.6:Math.max(0,Math.min(1,opts.intensity));
  const out=layer(w,h),c=out.getContext('2d');c.drawImage(base,0,0);const rng=mulberry32((opts.seed||1)>>>0);
  if(k>0){if(material==='wood')wood(c,w,h,k,rng,opts);else stone(c,w,h,k,rng,opts);
    // keep the original's shape: weathering never paints into see-through pixels (cut-out gables, grilles, leaves)
    c.globalCompositeOperation='destination-in';c.drawImage(base,0,0);c.globalCompositeOperation='source-over';}
  return out;}

/* The player's own mix, the same rows for every game's Rabblings menu (ui/menu.js `settings`): how much wear, and which overlays.
   under: the option they belong to; get() -> what is kept, {amount, pitting, cracks, moss, grime, wood}; set(o, chosen)
   keeps it and shows it; chosen: something other than the usual was picked, so the overlays should be on to see it.
   wear(kept, material, intensity) -> the options for apply(), or null where nothing is to be laid on. */
/* where nobody has said what a numbered picture is made of (ours): brown, grey and pale ones take the stone pass; strong colours (water, lava, grass, lights) are left alone.
   Never wood: seams drawn on something that is not planks look wrong */
function guess(src){const w=src.width,h=src.height,d=src.getContext('2d').getImageData(0,0,w,h).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>127){r+=d[i];g+=d[i+1];b+=d[i+2];n++;}
  if(n<w*h*.5)return null;r/=n;g/=n;b/=n;const hi=Math.max(r,g,b),lo=Math.min(r,g,b),s=hi?(hi-lo)/hi:0;if(hi>225)return null;if(s<.35)return 'stone';return r>=g&&g>=b&&s<.62?'stone':null;}
const AMOUNT={light:.5,normal:1,heavy:1.6},LAYERS=[['pitting','Pitting','Fine speckle and pits all over stone.'],['cracks','Cracks','Fine cracks in stone and plaster.'],['moss','Moss','Moss and damp running down from the top of stone.'],['grime','Grime','Soot and dirt at the top and foot of stone.'],['wood','Wood wear','Grain, knots, scuffs and dark seams on doors, beams and furniture.']];
function wear(kept,material,intensity){const o=kept||{};if(material==='wood'&&o.wood===false)return null;
  return {intensity:Math.min(1,intensity*(AMOUNT[o.amount]||1)),without:['pitting','cracks','moss','grime'].filter(k=>o[k]===false)};}
function settings(o){const now=()=>o.get()||{},put=(k,v)=>o.set({...now(),[k]:v},k==='amount'?v!=='normal':!v),row=x=>({tab:o.under?'how':'sound',under:o.under,...x});
  return [row({id:'wear-amount',label:'Amount',type:'choice',def:'normal',options:[['light','Light'],['normal','Normal'],['heavy','Heavy']],note:'How worn everything looks.',turns:v=>v!=='normal'?'r':null,get:()=>AMOUNT[now().amount]?now().amount:'normal',set:v=>put('amount',v)}),
    ...LAYERS.filter(l=>!o.layers||o.layers.includes(l[0])).map(([k,label,note])=>row({id:'wear-'+k,label,note,type:'toggle',def:true,turns:v=>v?null:'r',get:()=>now()[k]!==false,set:v=>put(k,v)}))];}
/* the same option in every game */
const OPTION={k:'wear',name:'Surfaces',c:'As drawn',r:'Weathered',why:'Pits, cracks, moss and grime laid over the game\'s own walls and floors. The original art is never replaced.'},STONE=['pitting','cracks','moss','grime'];
const api={MATERIALS,LAYERS,STONE,OPTION,apply,wear,guess,settings};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabWeather=api;
})(typeof window!=='undefined'?window:globalThis);
