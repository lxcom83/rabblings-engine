/* Rabblings Deep: the chart, drawn on a 2D canvas: the boat, what it knows of the ships about it (seen, heard or reported),
   the convoy's course, the torpedoes running, the TDC's target and its solution. North is up. Our own code.

     RabDeepChart.create(canvas) -> chart
       chart.draw(world)        once a frame while the chart is shown
       chart.zoom(f), chart.centre()   in or out (f > 1 is in), back to the boat
       chart.pick(x, y) -> the ship id of the contact at that point on the canvas (CSS pixels), or null
       chart.scale              metres a CSS pixel */
(function(root){
'use strict';
const TAU=Math.PI*2;
function create(cv){const ctx=cv.getContext('2d');let scale=25,off=null,last=null;
  const C={get scale(){return scale;},zoom(f){scale=Math.max(2,Math.min(400,scale/f));},centre(){off=null;},
    pan(dx,dy){if(!last)return;if(!off)off={x:last.boat.x,z:last.boat.z};off.x-=dx*scale;off.z-=dy*scale;},
    pick(px,py){if(!last)return null;let best=null,bd=28;for(const c of last.contacts.values()){if(c.via!=='sight'||!c.ship)continue;const [x,y]=toPx(c.x,c.z);const d=Math.hypot(x-px,y-py);if(d<bd){bd=d;best=c.ship.id;}}return best;},
    draw};
  let W2=0,H2=0,cx=0,cz=0;
  const toPx=(x,z)=>[W2+(x-cx)/scale,H2+(z-cz)/scale];
  function draw(W){last=W;const dpr=Math.min(2,root.devicePixelRatio||1),w=cv.clientWidth,h=cv.clientHeight;if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);W2=w/2;H2=h/2;const b=W.boat;cx=off?off.x:b.x;cz=off?off.z:b.z;
    /* the paper */
    ctx.fillStyle='#d9d2bd';ctx.fillRect(0,0,w,h);
    const g=ctx.createRadialGradient(W2,H2,0,W2,H2,Math.max(w,h)*.7);g.addColorStop(0,'rgba(255,250,235,0)');g.addColorStop(1,'rgba(120,100,70,.25)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    /* the grid: a line every kilometre, or every 5 or 10 */
    const step=scale<15?1000:scale<60?5000:10000;ctx.lineWidth=1;ctx.strokeStyle='rgba(60,80,110,.22)';ctx.fillStyle='rgba(40,55,80,.55)';ctx.font='11px system-ui,sans-serif';
    const x0=Math.floor((cx-W2*scale)/step)*step,z0=Math.floor((cz-H2*scale)/step)*step;
    for(let x=x0;x<cx+W2*scale;x+=step){const [px]=toPx(x,0);ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();}
    for(let z=z0;z<cz+H2*scale;z+=step){const [,py]=toPx(0,z);ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(w,py);ctx.stroke();}
    ctx.fillText((step/1000)+' km squares',8,h-8);
    /* range rings about the boat */
    const [bx,by]=toPx(b.x,b.z);ctx.strokeStyle='rgba(30,60,100,.35)';ctx.setLineDash([4,5]);
    for(const r of [1000,3000,5000,10000]){if(r/scale>Math.max(w,h))continue;ctx.beginPath();ctx.arc(bx,by,r/scale,0,TAU);ctx.stroke();ctx.fillText((r/1000)+' km',bx+r/scale*.707+3,by-r/scale*.707-3);}
    ctx.setLineDash([]);
    /* sound bearings */
    for(const c of W.contacts.values()){if(c.via!=='sound')continue;const L=14000/scale;ctx.strokeStyle='rgba(150,60,20,.55)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx+Math.sin(c.bearing)*L,by-Math.cos(c.bearing)*L);ctx.stroke();}
    /* the convoy as reported */
    const rep=W.contacts.get('convoy');if(rep){const [x,y]=toPx(rep.x,rep.z);ctx.strokeStyle='#7a2b10';ctx.fillStyle='rgba(122,43,16,.12)';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y,Math.max(16,3000/scale),Math.max(12,2200/scale),0,0,TAU);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.sin(rep.course)*60,y-Math.cos(rep.course)*60);ctx.stroke();arrow(x+Math.sin(rep.course)*60,y-Math.cos(rep.course)*60,rep.course,'#7a2b10');
      ctx.fillStyle='#7a2b10';ctx.fillText('Convoy (reported)',x+12,y+22);}
    /* the convoy's course, from the merchants in sight */
    if(W.convoy){const seen=[...W.contacts.values()].filter(c=>c.via==='sight'&&c.ship&&c.ship.kind==='merchant');if(seen.length>=2){let mx=0,mz=0;for(const c of seen){mx+=c.x;mz+=c.z;}mx/=seen.length;mz/=seen.length;
      const crs=W.convoy.base,[x,y]=toPx(mx,mz),L=12000/scale;ctx.strokeStyle='rgba(122,43,16,.6)';ctx.setLineDash([10,6]);ctx.beginPath();ctx.moveTo(x-Math.sin(crs)*L*.3,y+Math.cos(crs)*L*.3);ctx.lineTo(x+Math.sin(crs)*L,y-Math.cos(crs)*L);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='rgba(122,43,16,.85)';ctx.fillText('Convoy course '+deg(crs),x+Math.sin(crs)*L*.5+8,y-Math.cos(crs)*L*.5);}}
    /* the TDC's solution */
    const lock=W.tdc&&W.tdc.id;if(lock){const s=W.solution();if(s&&s.est){const [ex,ey]=toPx(s.est.x,s.est.z);ctx.strokeStyle='rgba(0,90,60,.8)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(ex,ey,10,0,TAU);ctx.stroke();
      if(s.ok){const [ix,iy]=toPx(s.x,s.z);ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(ix,iy);ctx.lineTo(ex,ey);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(ix,iy,4,0,TAU);ctx.stroke();}}}
    /* ships in sight */
    for(const c of W.contacts.values()){if(c.via!=='sight'||!c.ship)continue;const s=c.ship,[x,y]=toPx(c.x,c.z),esc=s.kind==='escort',col=s.down?'#777':esc?'#1d3f7a':'#222';
      ctx.save();ctx.translate(x,y);ctx.rotate(c.course||0);ctx.fillStyle=col;const len=Math.max(7,s.length/scale),wd=Math.max(3,s.beam/scale*1.6);
      ctx.beginPath();if(esc){ctx.moveTo(0,-len*.6);ctx.lineTo(wd,len*.4);ctx.lineTo(-wd,len*.4);}else{ctx.moveTo(0,-len*.55);ctx.lineTo(wd*.8,-len*.25);ctx.lineTo(wd*.8,len*.5);ctx.lineTo(-wd*.8,len*.5);ctx.lineTo(-wd*.8,-len*.25);}ctx.closePath();ctx.fill();
      if(!s.down&&c.kn>.5){ctx.strokeStyle=col;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-len*.6);ctx.lineTo(0,-len*.6-c.kn*4);ctx.stroke();}
      ctx.restore();if(s.id===lock){ctx.strokeStyle='#0a6a3a';ctx.lineWidth=2;ctx.strokeRect(x-12,y-12,24,24);}
      if(scale<9||s.id===lock||(esc&&scale<30)){ctx.fillStyle=col;ctx.fillText(s.name+(s.down?' (sinking)':''),x+10,y-8);}}
    /* torpedoes running */
    for(const t of W.torps){if(t.done)continue;const [x,y]=toPx(t.x,t.z),[x0,y0]=toPx(t.x-Math.sin(t.heading)*t.run,t.z+Math.cos(t.heading)*t.run);ctx.strokeStyle='rgba(160,20,20,.8)';ctx.setLineDash([2,3]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#a01414';ctx.beginPath();ctx.arc(x,y,2.5,0,TAU);ctx.fill();}
    /* the boat */
    ctx.save();ctx.translate(bx,by);ctx.rotate(b.heading);ctx.fillStyle=b.surfaced?'#0b5d2f':'#0b3d5d';ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(5,7);ctx.lineTo(0,4);ctx.lineTo(-5,7);ctx.closePath();ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(0,-10-Math.max(0,b.kn)*5);ctx.stroke();ctx.restore();
    /* the compass rose */
    ctx.fillStyle='rgba(40,55,80,.7)';ctx.font='bold 13px system-ui,sans-serif';ctx.fillText('N',w-24,26);ctx.beginPath();ctx.moveTo(w-20,32);ctx.lineTo(w-15,46);ctx.lineTo(w-25,46);ctx.closePath();ctx.fill();}
  function arrow(x,y,a,col){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,3);ctx.lineTo(-5,3);ctx.closePath();ctx.fill();ctx.restore();}
  const deg=a=>String(Math.round(((a*180/Math.PI)%360+360)%360)).padStart(3,'0')+'°';
  return C;}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabDeepChart=api;
})(typeof window!=='undefined'?window:globalThis);
