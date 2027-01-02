/* Rabblings Engine: a small round map for the corner of a game's screen. Our own code; it never learns a game's name.
   The game gives the land as one picture, a few dots for each square, and tells it what the player has seen (ui/automap.js keeps that memory).
     const M = RabMinimap.create({parent, rim:'../ui/skins/hive/slot.webp', hole:.7, title:'Map'})   rim: a picture with a round hole or bowl; hole: how much of it the map takes
     M.land({key, w, h, dot, rgba})     w x h squares, dot picture dots to a square (rgba is w*dot x h*dot)
     M.open(x, y)                       square (x, y) has been seen;   M.clear() nothing has
     M.show({x, y, face, others:[[x, y, '#colour']]})    places in squares, with parts of one; face in degrees, 0 up
     M.place(left, top, size)           in page pixels inside parent;   M.hide(true|false);   M.remove()
   A click changes between a near view, a wider one and the whole land. */
(function(root){
'use strict';
const ZOOM=[34,70,0];/* squares across; 0: the whole land */
/* the part of the land to show: its corner and how many squares across */
function part(zoom,w,h,x,y){const n=ZOOM[zoom]||Math.hypot(w,h)*.98;return ZOOM[zoom]?{x:x-n/2,y:y-n/2,n}:{x:w/2-n/2,y:h/2-n/2,n};}
function create(o){const doc=root.document,box=doc.createElement('div'),cv=doc.createElement('canvas'),hole=o.hole||.7;box.className='rab-minimap';box.style.cssText='position:absolute;z-index:2;cursor:pointer;touch-action:none;border-radius:50%;background:url("'+o.rim+'") 0 0/100% 100% no-repeat;filter:drop-shadow(0 2px 4px #000)';box.title=o.title||'Map';
  cv.style.cssText='position:absolute;border-radius:50%;left:'+(1-hole)*50+'%;top:'+(1-hole)*50+'%;width:'+hole*100+'%;height:'+hole*100+'%';box.appendChild(cv);o.parent.appendChild(box);
  let L=null,full=null,seen=null,fresh=true,zoom=0,size=0,last='';const sheet=(w,h)=>{const c=doc.createElement('canvas');c.width=w;c.height=h;return c;};
  const stop=e=>{e.stopPropagation();if(e.cancelable)e.preventDefault();};for(const n of ['pointerdown','pointermove','pointerup','mousedown','mouseup','contextmenu','touchstart'])box.addEventListener(n,stop);box.addEventListener('pointerup',()=>{zoom=(zoom+1)%ZOOM.length;fresh=true;});
  return {
    get key(){return L&&L.key;},
    land(q){L=q;full=sheet(q.w*q.dot,q.h*q.dot);full.getContext('2d').putImageData(new ImageData(q.rgba,full.width,full.height),0,0);seen=sheet(full.width,full.height).getContext('2d');fresh=true;},
    open(x,y){if(!L)return;const d=L.dot;seen.drawImage(full,x*d,y*d,d,d,x*d,y*d,d,d);fresh=true;},
    clear(){if(seen)seen.clearRect(0,0,full.width,full.height);fresh=true;},
    place(l,t,s){box.style.left=l+'px';box.style.top=t+'px';if(s===size)return;size=s;box.style.width=box.style.height=s+'px';cv.width=cv.height=Math.max(8,Math.round(s*hole*Math.min(2,root.devicePixelRatio||1)));fresh=true;},
    show(q){if(!L||!size)return;const now=[q.x.toFixed(1),q.y.toFixed(1),q.face,(q.others||[]).map(a=>a[0].toFixed(1)+a[1].toFixed(1))].join();if(!fresh&&now===last)return;last=now;fresh=false;
      const c=cv.getContext('2d'),W=cv.width,p=part(zoom,L.w,L.h,q.x,q.y),k=W/p.n,d=L.dot,at=(x,y)=>[(x-p.x)*k,(y-p.y)*k];c.fillStyle='#0b0a08';c.fillRect(0,0,W,W);c.imageSmoothingEnabled=true;c.drawImage(seen.canvas,-p.x*k,-p.y*k,L.w*k,L.h*k);
      for(const [x,y,col] of q.others||[]){const [a,b]=at(x,y);c.beginPath();c.arc(a,b,W*.022,0,7);c.fillStyle=col;c.strokeStyle='#000';c.lineWidth=W*.008;c.fill();c.stroke();}
      const [a,b]=at(q.x,q.y),r=W*.055;c.save();c.translate(a,b);c.rotate((q.face||0)*Math.PI/180);c.beginPath();c.moveTo(0,-r);c.lineTo(r*.75,r*.8);c.lineTo(0,r*.4);c.lineTo(-r*.75,r*.8);c.closePath();c.fillStyle='#f4e070';c.strokeStyle='#000';c.lineWidth=W*.014;c.stroke();c.fill();c.restore();},
    hide(h){box.style.display=h?'none':'';},remove(){box.remove();}};}
const api={create,part,ZOOM};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabMinimap=api;
})(typeof window!=='undefined'?window:globalThis);
