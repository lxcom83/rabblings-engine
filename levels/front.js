/* Rabblings Engine: a front line that moves with the date. Our own code. Two kinds of front:
   - the real Western Front, 1914-18, simplified (data/ww1-front.json, made by tools/make-ww1-front.js): [lat, lon] lines
     by date and notable aerodromes by period, for briefings and maps;
   - a front laid across one of our own levels (the level's "front", docs/LEVEL-FORMAT.md): two sides and a dividing
     line that shifts with the campaign date. Missions use it to put waypoints and targets on the right side.

     RabFront.use(data)                   the real front's table (in node data/ww1-front.json is read by itself)
     RabFront.lineAt(date)                the real line that month: {from, id, name, about, points: [[lat, lon], ...]}
     RabFront.aerodromes(date, side)      the notable aerodromes in use that month (side: 'blue' | 'red', or all)
     RabFront.level(L, date)              the level's front that month: {sides: [left, right], points: [[x, y], ...], by, from, name}
                                          (null if the level has none). left is the side on the left walking the line
                                          from its first point to its last
     RabFront.sideAt(F, x, y)             which side of a level front (from RabFront.level) a point is on
     RabFront.depth(F, x, y)              metres from the line, + on the left side, - on the right
     RabFront.across(F, u, side, d)       the point d metres into the side's ground, at u (0..1) along the line: [x, y]
     RabFront.along(F, u)                 the point on the line at u, and the way into the left side: {x, y, nx, ny}
   Dates are 'yyyy-mm' (or anything RabRoster.month reads). */
(function(root){
'use strict';
let D=null;
const month=d=>{if(typeof d==='number')return d;const m=/^(\d{4})-(\d{1,2})/.exec(String(d||''));return m?(+m[1]-1914)*12+(+m[2]-1):NaN;};
function use(data){D=data;return api;}
function need(){if(D)return D;if(typeof require!=='undefined'){try{D=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'..','data','ww1-front.json'),'utf8'));return D;}catch(e){}}
  throw new Error('RabFront: no front loaded (RabFront.use(data) with data/ww1-front.json).');}
/* the last entry that has begun by that month (the first if none has) */
const latest=(list,n,key)=>{let best=list[0];for(const x of list)if(month(x[key||'from'])<=n)best=x;return best;};
const lineAt=date=>latest(need().lines,month(date));
const aerodromes=(date,side)=>{const n=month(date);return need().aerodromes.filter(a=>month(a.from)<=n&&n<=month(a.to)&&(!side||a.side===side));};

/* ---------- a level's own front ---------- */
/* "front": {sides: [left, right], points: [[x, y], ...] (or lines: [{from, points}]), toward: [dx, dy] (optional),
             shifts: [{from, by, name}]: metres the line stands moved toward the right side's ground (negative: toward the left's)} */
function level(L,date){const f=L&&L.front;if(!f)return null;const n=month(date);
  let pts=f.points,from=null,name=f.name||'',by=0;
  if(Array.isArray(f.lines)&&f.lines.length){const l=isNaN(n)?f.lines[0]:latest(f.lines,n);pts=l.points;from=l.from;name=l.name||name;}
  if(!pts||pts.length<2)return null;
  if(Array.isArray(f.shifts)&&f.shifts.length&&!isNaN(n)){const s=latest(f.shifts,n);if(month(s.from)<=n){by=+s.by||0;from=s.from;if(s.name)name=s.name;}}
  /* the way toward the right side: given, or the line's own right-hand normal from end to end */
  let tx,ty;if(f.toward){tx=f.toward[0];ty=f.toward[1];}else{const a=pts[0],b=pts[pts.length-1];tx=b[1]-a[1];ty=-(b[0]-a[0]);}
  const k=Math.hypot(tx,ty)||1;tx/=k;ty/=k;
  return {sides:f.sides||['blue','red'],points:pts.map(p=>[p[0]+tx*by,p[1]+ty*by]),by,from,name,date:date||null};}
function nearest(F,x,y){let best=null;const P=F.points;for(let i=0;i+1<P.length;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l2)),cx=a[0]+dx*t,cy=a[1]+dy*t,d=Math.hypot(x-cx,y-cy);
    if(!best||d<best.d){/* left of the way from a to b: the cross product is positive */const cr=dx*(y-a[1])-dy*(x-a[0]);best={d,left:cr>0||(cr===0&&!best),i,t};}}
  return best;}
const depth=(F,x,y)=>{const q=nearest(F,x,y);return q.left?q.d:-q.d;};
const sideAt=(F,x,y)=>depth(F,x,y)>=0?F.sides[0]:F.sides[1];
function along(F,u){const P=F.points,len=[0];for(let i=1;i<P.length;i++)len.push(len[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const want=Math.max(0,Math.min(1,u))*len[len.length-1];let i=1;while(i<P.length-1&&len[i]<want)i++;
  const a=P[i-1],b=P[i],seg=len[i]-len[i-1]||1,t=(want-len[i-1])/seg,dx=(b[0]-a[0])/seg,dy=(b[1]-a[1])/seg;
  return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,nx:-dy,ny:dx};}
function across(F,u,side,d){const p=along(F,u),s=side===F.sides[0]?1:-1;return [p.x+p.nx*d*s,p.y+p.ny*d*s];}
const api={use,lineAt,aerodromes,level,sideAt,depth,across,along,month,get data(){return need();}};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabFront=api;
})(typeof window!=='undefined'?window:globalThis);
