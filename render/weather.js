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
function stone(ctx,w,h,k,rng){
  const area=Math.max(1,(w*h)/4096); // keep crack/moss density consistent at any texture size, so bigger walls vary block-to-block
  // micro pitting / mineral speckle
  const sp=layer(w,h),sg=sp.getContext('2d'),id=sg.createImageData(w,h),d=id.data;
  for(let i=0;i<w*h;i++){const r=rng();let v=255;if(r<0.22)v=150+((rng()*90)|0);else if(r<0.5)v=225+((rng()*30)|0);
    d[i*4]=d[i*4+1]=d[i*4+2]=v;d[i*4+3]=255;}
  sg.putImageData(id,0,0);blend(ctx,sp,'multiply',0.35+0.45*k);
  // a few branching cracks
  const cr=layer(w,h),cg=cr.getContext('2d');cg.strokeStyle='rgba(20,16,12,1)';cg.lineCap='round';
  const cracks=Math.max(1,Math.round((0.15+0.7*k)*area));
  for(let n=0;n<cracks;n++){let x=rng()*w,y=rng()*h,a=rng()*6.28;const segs=6+((rng()*8)|0);cg.lineWidth=1+rng()*1.5;cg.beginPath();cg.moveTo(x,y);
    for(let s=0;s<segs;s++){a+=(rng()-0.5)*1.2;x+=Math.cos(a)*(2+rng()*5);y+=Math.sin(a)*(2+rng()*5);cg.lineTo(x,y);}cg.stroke();
    if(rng()<0.6){cg.lineWidth=1;cg.beginPath();cg.moveTo(x,y);let a2=a+(rng()-0.5)*2;for(let s=0;s<4;s++){a2+=(rng()-0.5)*1.2;x+=Math.cos(a2)*4;y+=Math.sin(a2)*4;cg.lineTo(x,y);}cg.stroke();}}
  blend(ctx,cr,'multiply',0.4+0.4*k);
  // soot / grime vignette, darker at edges and base
  const vg=layer(w,h),vgc=vg.getContext('2d');const grad=vgc.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'rgba(90,90,90,1)');grad.addColorStop(0.5,'rgba(255,255,255,1)');grad.addColorStop(1,'rgba(120,120,120,1)');
  vgc.fillStyle=grad;vgc.fillRect(0,0,w,h);blend(ctx,vg,'multiply',0.25*k);
  // moss + seepage streaking down from the top edge
  const mo=layer(w,h),mg=mo.getContext('2d');const streaks=Math.max(0,Math.round((0.15+0.7*k)*area));
  for(let n=0;n<streaks;n++){const x=rng()*w,len=h*(0.12+rng()*0.4),wd=2+rng()*4;const g=mg.createLinearGradient(x,0,x,len);
    const green=rng()<0.5;g.addColorStop(0,green?'rgba(74,92,52,0.42)':'rgba(44,54,60,0.4)');g.addColorStop(1,'rgba(0,0,0,0)');
    mg.fillStyle=g;mg.fillRect(x-wd/2,0,wd,len);}
  blend(ctx,mo,'source-over',0.3+0.3*k);}

// --- wood: directional grain (soft-light) + knots, plank-seam darkening (multiply), floor rot (normal) ---
function wood(ctx,w,h,k,rng,opts){
  const vertical=(opts&&opts.plankAxis)==='v';const L=vertical?h:w,T=vertical?w:h; // L = along plank, T = across
  const area=Math.max(1,(w*h)/4096);
  const gr=layer(w,h),gg=gr.getContext('2d');gg.save();if(vertical){gg.translate(w,0);gg.rotate(Math.PI/2);} // draw in plank space then rotate
  // fine grain fibres running along the plank
  for(let i=0;i<L*0.9;i++){const y=rng()*T;const dark=rng()<0.5;gg.strokeStyle=dark?'rgba(40,26,12,0.18)':'rgba(220,190,150,0.14)';gg.lineWidth=0.6+rng()*0.8;
    gg.beginPath();gg.moveTo(0,y);let yy=y;for(let x=0;x<=L;x+=8){yy+=(rng()-0.5)*1.4;gg.lineTo(x,yy);}gg.stroke();}
  // a few knot rings
  const knots=Math.max(0,Math.round((0.2+0.5*k)*area));
  for(let n=0;n<knots;n++){const cx=rng()*L,cy=rng()*T;for(let r=1.5;r<4+rng()*5;r+=1.2){gg.strokeStyle='rgba(50,32,16,'+(0.3*rng()+0.15)+')';gg.lineWidth=0.8;gg.beginPath();gg.ellipse(cx,cy,r,r*0.7,0,0,6.283);gg.stroke();}}
  gg.restore();blend(ctx,gr,'soft-light',0.6+0.4*k);blend(ctx,gr,'multiply',0.15*k);
  // plank seams across the boards at intervals (darken the joint)
  const sm=layer(w,h),smc=sm.getContext('2d');const planks=Math.max(2,Math.round(T/14)),gap=T/planks;   // ~14px planks at any size
  smc.save();if(vertical){smc.translate(w,0);smc.rotate(Math.PI/2);}
  for(let p=1;p<planks;p++){const y=p*gap+(rng()-0.5)*gap*0.2;const g=smc.createLinearGradient(0,y-2.5,0,y+2.5);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(0.5,'rgba(20,12,6,0.85)');g.addColorStop(1,'rgba(255,255,255,0)');smc.fillStyle=g;smc.fillRect(0,y-2.5,L,5);
    // nail/peg stains at the ends
    if(rng()<0.8){smc.fillStyle='rgba(60,40,20,0.5)';smc.beginPath();smc.ellipse(4+rng()*4,y,1.6,1.6,0,0,6.283);smc.ellipse(L-4-rng()*4,y,1.6,1.6,0,0,6.283);smc.fill();}}
  smc.restore();blend(ctx,sm,'multiply',0.5+0.4*k);
  // damp rot creeping up from the floor edge (bottom)
  const rt=layer(w,h),rtc=rt.getContext('2d');const g=rtc.createLinearGradient(0,h,0,h*0.5);
  g.addColorStop(0,'rgba(34,40,26,0.65)');g.addColorStop(0.5,'rgba(44,36,24,0.3)');g.addColorStop(1,'rgba(0,0,0,0)');rtc.fillStyle=g;rtc.fillRect(0,h*0.4,w,h*0.6);
  blend(ctx,rt,'source-over',0.4+0.5*k);}

// apply(base, material, opts) → a new canvas = base with the material's weathering composited on top.
// opts: { intensity 0..1 (default .6), plankAxis 'h'|'v' (wood), seed }
function apply(base,material,opts){opts=opts||{};const w=base.width,h=base.height,k=opts.intensity==null?0.6:Math.max(0,Math.min(1,opts.intensity));
  const out=layer(w,h),c=out.getContext('2d');c.drawImage(base,0,0);const rng=mulberry32((opts.seed||1)>>>0);
  if(k>0){if(material==='wood')wood(c,w,h,k,rng,opts);else stone(c,w,h,k,rng);}
  return out;}

const api={MATERIALS,apply};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabWeather=api;
})(typeof window!=='undefined'?window:globalThis);
