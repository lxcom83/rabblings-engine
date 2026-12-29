/* Rabblings Engine: the countryside laid out over a Rabblings level, for every game that goes over open land (the flight
   games draw it; the land games will drive and march over it). Our own code. No Three.js, no pictures: plain numbers, the
   same in node and in any browser, and the same every time for a given level, seed, era and date.

     RabCountry.RULES                     the rules as shipped (world/country.yaml says the same, for mods)
     RabCountry.rules(over)               the shipped rules with a mod's laid over them (objects merged key by key)
     const C = RabCountry.plan(level, {seed, era: 'ww1' | 'ww2', date: 'yyyy-mm', rules})
     C.table                              256 x 256 x 4 random bytes from the seed: the one source of chance that the ground's
                                          drawing and this file share (a picture of it, looked up by whole numbers, gives the
                                          same bytes on the graphics card as here, so a hedge drawn far off is where its 3D
                                          pieces stand near to)
     C.region(x, y)                       the stretch of country (about 2 km across, its own lie of the fields) a place is in:
                                          {i, j, sx, sy (its farm's place), edge (metres to the farm track at its edge), a, style}
     C.field(x, y)                        the field there: {r (the region), ci, row, strip, crop (0..1), W, H, lx, ly, edge
                                          (metres to the field's edge), arable, farm (metres from the farmyard), lane (metres
                                          from the farm's lane), qx, qy}
     C.kind(x, y)                         the land there by the plan's grid: {farm 0..1, arable, front 0..1, town}
     C.hedges(rect, q)                    the hedges of the fields in rect {x0, y0, x1, y1} (map metres): 10 m pieces, gates
                                          in their gaps, a hedgerow tree here and there; each piece in the one rect its middle
                                          is in, so a game can ask piece by piece. q (0..1) keeps that share of the trees
     C.farms, C.hamlets, C.stations       what the plan added: each with its buildings among C.objects
     C.objects                            the plan's buildings and trees as a level's objects [{id, kind, x, y, heading, scale}]
     C.lines                              its lanes, sidings and streams as a level's lines [{id, kind, points, width}]
     C.water                              every stretch of water by its kind (docs/MODEL-FORMAT.md): [{id, line, kind, from, to}]
                                          from and to metres along the line; kind 'deep' | 'bank' | 'ford' | 'bridge'
     C.crossings                          every place a way crosses water or a railway: [{id, kind ('bridge' | 'ford' |
                                          'level-crossing'), type ('stone-arch', 'timber-trestle', 'iron-girder', 'rail',
                                          'pontoon', 'footbridge', 'causeway', 'gates'), x, y, heading, length, width, way,
                                          over, takes: ['troops', 'vehicles', 'trains'], name}]
     C.trenches                           WW1 only (none in WW2): [{id, side, line ('front' | 'support' | 'reserve' |
                                          'communication'), points}], C.wire [{id, side, points, width}], C.front (the line
                                          that month, wandering as a real one does), C.frontDepth(x, y) (metres, + on its
                                          first side), C.crater(x, y) -> 0..1 how torn up the ground is there
     RabCountry.frontLine(line, {seed, rules, ok})   the front along a line a game reads from its own map, its works made a
                                          stretch at a time (flight/country.js front)
     C.stats()                            how many of each, for tests and the load report
     C.save()                             what a land game keeps of it: the crossings, the water, the trenches, the wire
   Map places are metres, x east, y north (levels/level.js). Headings are degrees clockwise from north. */
(function(root){
'use strict';
let LV_,GEN_,FR_;const LV=()=>root.RabLevel||LV_||(LV_=require('../levels/level.js')),GEN=()=>root.RabLandGen||GEN_||(GEN_=require('../levels/landgen.js')),FR=()=>root.RabFront||FR_||(FR_=require('../levels/front.js'));

/* ---------- the rules as shipped ---------- */
const RULES={
  seed:0,                                   /* 0: the level's own */
  fields:{region:2100,rows:[150,280],columns:[170,430],strips:4,size:[.75,1.3],
    hedged:{arable:.5,pasture:.78},stretch:120,gap:.1,gate:.035,tree:.11,trees:[['tree-oak',5],['tree-beech',2],['tree-poplar',1]],
    track:3,lane:2.4,yard:42,way_grid:25,min_piece:5000,min_width:22,roadside:.72},
  farms:{share:.6,orchard:8,away_from_roads:70},
  /* one map object, a small group drawn: [model, along (m), across (m), turn (degrees), chance] about the object's place,
     its front to its heading. A level may place a "farm" or a "cottage_garden" as one object */
  groups:{farm:[['farmhouse',0,14,180,1],['barn',-4,-18,0,1],['barn',-24,0,90,.7],['cottage',20,-14,270,.4],['wall',-11,-31,0,.8],['wall',-6,-31,0,.8],['wall',4,-31,0,.8],['wall',9,-31,0,.8],['wall',14,-28,90,.8],['wall',14,-23,90,.8]],
    cottage_garden:[['cottage',0,0,0,1],['wall',-4,-13,0,1],['wall',1,-13,0,1],['wall',-6.5,-10.5,90,1],['wall',3.5,-10.5,90,1],['tree-orchard',-2,-9,0,.8]]},
  hamlets:{every:2600,houses:[9,18],church:.55,r:260,keep_off:900,gardens:.8},
  stations:{near_town:1500,platform:150,loop:420},
  rivers:{deep_over:30,stream:'bank',bank_trees:.5},
  crossings:{road:'stone-arch',rail:'rail',lane:{stream:'ford',river:'footbridge'},canal:{road:'iron-girder',lane:'timber-trestle',rail:'iron-girder'},front:'pontoon'},
  trenches:{era:'ww1',wander:260,no_mans_land:[110,380],support:[70,150],reserve:[380,620],communication:620,wire:[14,32],wire_width:9,
    craters:{no_mans_land:1,front:.55,rear:2200}},
  /* the countryside's look by season (sRGB, 0..255): each crop a share, a colour and how it is drawn
     (grass, rows, furrow, stubble, snow, flower). The pasture list is for the grass fields */
  seasons:{
    spring:{arable:[['young wheat',.26,[104,122,68],'rows'],['barley',.14,[114,126,74],'rows'],['ploughed',.14,[92,76,60],'furrow'],['harrowed',.12,[114,100,80],'furrow'],
        ['beans',.1,[86,102,64],'rows'],['fallow',.1,[110,110,80],'grass'],['clover',.08,[94,112,66],'grass'],['mustard',.06,[160,152,84],'flower']],
      pasture:[['pasture',.6,[88,104,64]],['meadow',.4,[100,110,70]]],grass:[88,100,62],woods:'spring',snow:0,leaves:[118,140,76]},
    summer:{arable:[['wheat',.24,[146,128,86],'rows'],['barley',.14,[156,142,102],'rows'],['oats',.1,[134,126,88],'rows'],['stubble',.1,[158,144,110],'stubble'],
        ['beet',.12,[70,88,52],'rows'],['potatoes',.08,[80,94,58],'rows'],['hay',.12,[120,120,82],'grass'],['ploughed',.1,[98,82,64],'furrow']],
      pasture:[['pasture',.6,[82,94,60]],['meadow',.4,[100,104,70]]],grass:[80,92,58],woods:'summer',snow:0,leaves:null},
    autumn:{arable:[['stubble',.24,[142,126,96],'stubble'],['ploughed',.3,[86,70,56],'furrow'],['winter wheat',.16,[102,102,74],'rows'],['beet',.1,[82,92,58],'rows'],
        ['fallow',.1,[122,110,82],'grass'],['harrowed',.1,[108,92,74],'furrow']],
      pasture:[['pasture',.6,[98,104,66]],['rough grass',.4,[124,114,82]]],grass:[104,104,68],woods:'autumn',snow:0,leaves:[156,102,54]},
    winter:{arable:[['snow on plough',.4,[172,174,182],'snow'],['snow on stubble',.3,[184,186,194],'snow'],['ploughed',.15,[112,102,96],'furrow'],['winter wheat',.15,[156,162,160],'snow']],
      pasture:[['snow',.7,[188,190,198]],['grass in snow',.3,[158,164,158]]],grass:[182,184,192],woods:'winter',snow:.85,leaves:[106,96,90]}},
  /* how much is drawn at each quality (phones start on Low) */
  quality:{low:{trees:.35,hedges:900,gates:0,trenches3d:0,wire:0,craters:false,far:.6},medium:{trees:.65,hedges:1500,gates:250,trenches3d:500,wire:300,craters:true,far:.8},
    high:{trees:1,hedges:2400,gates:450,trenches3d:900,wire:600,craters:true,far:1}}};

function merge(a,b){if(b==null)return a;if(Array.isArray(a)||Array.isArray(b)||typeof a!=='object'||typeof b!=='object'||!a)return b;const o=Object.assign({},a);for(const k in b)o[k]=merge(a[k],b[k]);return o;}
const rules=over=>merge(JSON.parse(JSON.stringify(RULES)),over||null);

/* ---------- chance ---------- */
function rng(seed){let a=(seed>>>0)||1;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
function makeTable(seed){const r=rng(seed*2654435761>>>0^0x9e3779b9),t=new Uint8Array(256*256*4);for(let i=0;i<t.length;i++)t[i]=Math.floor(r()*256);return t;}
const H32=(a,b,c)=>{let x=(Math.imul(a|0,73856093)^Math.imul(b|0,19349663)^Math.imul(c|0,83492791))>>>0;x=Math.imul(x^x>>>15,2246822507)>>>0;return ((x^x>>>13)>>>0)/4294967296;};
const fl=Math.floor,mix=(a,b,t)=>a+(b-a)*t;

/* ---------- ways and lines ---------- */
function lengths(P){const d=[0];for(let k=1;k<P.length;k++)d.push(d[k-1]+Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]));return d;}
function pointAt(P,d,s){s=Math.max(0,Math.min(d[d.length-1],s));let k=1;while(k<d.length-1&&d[k]<s)k++;const a=P[k-1],b=P[k],L=d[k]-d[k-1]||1,t=(s-d[k-1])/L;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,(b[0]-a[0])/L,(b[1]-a[1])/L];}
function nearestOn(P,x,y){let best={d:1e18,s:0,k:0};const d=lengths(P);for(let k=0;k+1<P.length;k++){const [ax,ay]=P[k],[bx,by]=P[k+1],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)),q=Math.hypot(x-ax-dx*t,y-ay-dy*t);
  if(q<best.d)best={d:q,s:d[k]+t*Math.sqrt(l),k,x:ax+dx*t,y:ay+dy*t,ux:dx/Math.sqrt(l),uy:dy/Math.sqrt(l)};}return best;}
/* where two lines cross: [{x, y, sa, sb, ua: [ux, uy], ub}] (sa, sb metres along each) */
const BOXES=new WeakMap();
function boxOf(P){let b=BOXES.get(P);if(b)return b;let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;for(const [x,y] of P){if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y;}
  /* and its segments in 250 m buckets */const g=new Map();for(let k=0;k+1<P.length;k++){const i0=Math.floor(Math.min(P[k][0],P[k+1][0])/250),i1=Math.floor(Math.max(P[k][0],P[k+1][0])/250),j0=Math.floor(Math.min(P[k][1],P[k+1][1])/250),j1=Math.floor(Math.max(P[k][1],P[k+1][1])/250);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const kk=i*100003+j;let a=g.get(kk);if(!a)g.set(kk,a=[]);a.push(k);}}
  b={x0,y0,x1,y1,g};BOXES.set(P,b);return b;}
function crossings(A,B){const out=[],ba=boxOf(A),bb=boxOf(B);if(ba.x1<bb.x0||bb.x1<ba.x0||ba.y1<bb.y0||bb.y1<ba.y0)return out;const da=lengths(A),db=lengths(B),seen=new Set();
  for(const [kk,list] of bb.g){const la=ba.g.get(kk);if(!la)continue;for(const i of la)for(const j of list){const pk=i*1000003+j;if(seen.has(pk))continue;seen.add(pk);const [ax,ay]=A[i],[bx,by]=A[i+1],[cx,cy]=B[j],[ex,ey]=B[j+1];
    const r1=bx-ax,r2=by-ay,s1=ex-cx,s2=ey-cy,den=r1*s2-r2*s1;if(Math.abs(den)<1e-9)continue;const t=((cx-ax)*s2-(cy-ay)*s1)/den,u=((cx-ax)*r2-(cy-ay)*r1)/den;
    if(t<0||t>1||u<0||u>1)continue;const la=Math.hypot(r1,r2),lb=Math.hypot(s1,s2);out.push({x:ax+r1*t,y:ay+r2*t,sa:da[i]+la*t,sb:db[j]+lb*u,ua:[r1/la,r2/la],ub:[s1/lb,s2/lb]});}}
  out.sort((a,b)=>a.sa-b.sa);return out;}
/* a line's segments in buckets, so the nearest point of a long line is found quickly: I.near(x, y, max) -> as nearestOn, or null past max */
function lineIndex(P,B){B=B||250;const d=lengths(P),grid=new Map(),key=(i,j)=>i*100003+j;
  for(let k=0;k+1<P.length;k++){const [ax,ay]=P[k],[bx,by]=P[k+1],i0=fl(Math.min(ax,bx)/B),i1=fl(Math.max(ax,bx)/B),j0=fl(Math.min(ay,by)/B),j1=fl(Math.max(ay,by)/B);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const kk=key(i,j);let a=grid.get(kk);if(!a)grid.set(kk,a=[]);a.push(k);}}
  function near(x,y,max){const r=Math.ceil(max/B),ci=fl(x/B),cj=fl(y/B);let best=null,bd=max;
    for(let ring=0;ring<=r;ring++){for(let j=cj-ring;j<=cj+ring;j++)for(let i=ci-ring;i<=ci+ring;i++){if(Math.max(Math.abs(i-ci),Math.abs(j-cj))!==ring)continue;const a=grid.get(key(i,j));if(!a)continue;
        for(const k of a){const [ax,ay]=P[k],[bx,by]=P[k+1],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)),q=Math.hypot(x-ax-dx*t,y-ay-dy*t);
          if(q<bd){const sl=Math.sqrt(l);bd=q;best={d:q,s:d[k]+t*sl,k,x:ax+dx*t,y:ay+dy*t,ux:dx/sl,uy:dy/sl};}}}
      if(best&&best.d<(ring)*B)break;}
    return best;}
  return {near,length:d[d.length-1]};}
const headingOf=(ux,uy)=>((Math.atan2(ux,uy)*180/Math.PI)%360+360)%360;
/* a line offset sideways by off(s) metres (s along it), sampled every step metres */
function offsetLine(P,off,step){const d=lengths(P),L=d[d.length-1],out=[];for(let s=0;s<=L;s+=step){const [x,y,ux,uy]=pointAt(P,d,s),o=off(s);out.push([x-uy*o,y+ux*o]);}return out;}

/* ---------- the trench system along a given front ---------- */
/* a traversed trench: bays and traverses, a square wave along it (s metres along, amp metres either way, per its length) */
const bays=(amp,per)=>s=>{const u=(s/per)%1;return amp*(u<.42?1:u<.5?1-(u-.42)/.08*2:u<.92?-1:-1+(u-.92)/.08*2);};
/* the runs of points where ok(x, y): each dry run its own trench */
function runs(pts,ok){const out=[];let cur=[];for(const p of pts){if(ok(p[0],p[1]))cur.push(p);else{if(cur.length>3)out.push(cur);cur=[];}}if(cur.length>3)out.push(cur);return out;}
/* A front from a game's own map data: a line (map metres) wandering as a real one does, and the works either side of it,
   made a stretch at a time so a long front costs only what is near. o: {seed, rules (over RULES), ok(x, y) -> may a trench
   or wire lie here}. W.points is the wandered line; W.chunks how many stretches of W.chunk metres;
   W.stretch(k) -> {trenches, wire} as plan() gives them, the same every time */
function frontLine(line,o){o=o||{};const R=rules(o.rules),T=R.trenches,seed=(o.seed||R.seed||1918)>>>0,ok=o.ok||(()=>true),n=rng(seed^0x5151),ph=[n()*6.28,n()*6.28,n()*6.28];
  const wander=s=>T.wander*(.55*Math.sin(s/2300+ph[0])+.3*Math.sin(s/1100+ph[1])+.15*Math.sin(s/530+ph[2]));
  const P=offsetLine(line,wander,40),D=lengths(P),L=D[D.length-1],CH=1600;
  const vary=(s,a,b,c)=>Math.max(0,Math.min(1,.5+.34*Math.sin(s/a+ph[c])*Math.cos(s/b+ph[(c+1)%3])+.16*Math.sin(s/(b*.37)+ph[(c+2)%3])));
  const nml=s=>mix(T.no_mans_land[0],T.no_mans_land[1],vary(s,1700,900,1));
  function sub(s0,s1,step){const out=[];for(let s=s0;s<s1;s+=step){const [x,y,ux,uy]=pointAt(P,D,s);out.push([x,y,ux,uy,s]);}const [x,y,ux,uy]=pointAt(P,D,s1);out.push([x,y,ux,uy,s1]);return out;}
  const off=(run,f)=>run.map(([x,y,ux,uy,s])=>{const d=f(s);return [x-uy*d,y+ux*d];});
  /* the same works made a part at a time (a game in flight makes them over several frames) */
  function* steps(k){const s0=k*CH,s1=Math.min(L,s0+CH),trenches=[],wire=[];if(!(s1>s0))return {trenches,wire};
    for(const si of [1,-1]){yield;
      const fOff=s=>si*nml(s)/2,sOff=s=>si*(nml(s)/2+mix(T.support[0],T.support[1],vary(s,1300,610,si>0?0:2))),rOff=s=>si*(nml(s)/2+mix(T.reserve[0],T.reserve[1],vary(s,2100,830,si>0?2:0)));
      const B1=bays(T.bay||5,26+4*si),B2=bays((T.bay||5)*.7,38);
      const put=(line,f,step)=>runs(off(sub(s0,s1,step),f),ok).forEach((r,q)=>trenches.push({id:'front:'+k+':'+si+':'+line+':'+q,side:si,line,points:r}));
      put('front',s=>fOff(s)+si*(B1(s)+9*Math.sin(s/71+si)+5*Math.sin(s/29)),2);
      yield;put('support',s=>sOff(s)+si*(B2(s)+14*Math.sin(s/97+si*2)),3);
      yield;put('reserve',s=>rOff(s)+si*(9*Math.sin(s/37)+22*Math.sin(s/163+si)),6);
      yield;/* the wire: a belt out in front of the fire trench, with gaps */
      {const wd=s=>fOff(s)-si*mix(T.wire[0],T.wire[1],vary(s,600,370,si>0?1:2));let cur=[],q=0;const done=()=>{if(cur.length>3)wire.push({id:'wire:'+k+':'+si+':'+(q++),side:si,points:cur,width:T.wire_width});cur=[];};
        for(const [x,y,ux,uy,s] of sub(s0,s1,6)){const d=wd(s),px=x-uy*d,py=y+ux*d;if(H32(seed+si,fl(s/90),3)<.12||!ok(px,py))done();else cur.push([px,py]);}done();}
      yield;/* communication trenches winding back from the fire trench to the reserve and beyond; shorter ones to the support */
      const every=T.communication;for(let m=Math.ceil(s0/every);m*every<s1;m++){for(const [shift,far,name] of [[0,s=>rOff(s)+si*(60+200*H32(seed,m,si+5)),'communication'],[.5,sOff,'communication']]){
        const s=(m+shift+.5*(H32(seed,m,si+2+shift*8)-.5))*every;if(s<0||s>L)continue;const [x,y,ux,uy]=pointAt(P,D,s),a=fOff(s),b=far(s),zig=14+8*H32(seed,m,7),amp=6+5*H32(seed,m,8),slant=(H32(seed,m,si+11+shift*4)-.5)*260,pts=[];
        const steps=Math.max(2,Math.ceil(Math.abs(b-a)/zig));for(let i=0;i<=steps;i++){const t=i/steps,d=a+(b-a)*t,w=(i%2?1:-1)*amp*(i&&i<steps?1:0)+45*Math.sin(t*5+s)*Math.sin(t*Math.PI)+slant*t;pts.push([x-uy*d+ux*w,y+ux*d+uy*w]);}
        runs(pts,ok).forEach((r,q)=>trenches.push({id:'front:'+k+':'+si+':c'+m+':'+shift+':'+q,side:si,line:name,points:r}));}}}
    return {trenches,wire};}
  const stretch=k=>{const g=steps(k);let r;while(!(r=g.next()).done);return r.value;};
  return {rules:R,seed,table:null,points:P,along:D,length:L,chunk:CH,chunks:Math.ceil(L/CH),nml,stretch,steps};}

function plan(level,o){o=o||{};const R=rules(o.rules),L=level,D=L.land,[w,h]=D.size,cell=D.cell,ox=D.origin[0],oy=D.origin[1],names=D.typeNames||LV().TYPES;
  const seed=(o.seed||R.seed||(D.generator&&D.generator.seed)||(String(L.id||'level').split('').reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7)))>>>0;
  const era=o.era||null,date=o.date||null,table=makeTable(seed);
  const tab=(ix,iy,ch)=>table[(((iy%256)+256)%256*256+(((ix%256)+256)%256))*4+ch]/255;
  const hAt=(x,y)=>LV().heightAt(L,x,y),typeAt=(x,y)=>{const i=fl((x-ox)/cell),j=fl((y-oy)/cell);if(i<0||j<0||i>=w||j>=h)return 'grass';return names[D.types[j*w+i]];};
  const F=R.fields,RG=F.region;
  /* ----- the ways that bound fields: roads, the railway, lanes (not farm lanes, which run on field edges), rivers, streams,
     the canal. A region that a main way crosses near its middle lies square to it or along it ----- */
  const BOUND=(L.lines||[]).filter(l=>/^(road|rail|lane|river|stream|canal)$/.test(l.kind)),MAINW=BOUND.filter(l=>/^(road|rail|canal)$/.test(l.kind)).map(l=>GEN().smooth(l.points,120));
  const AQ=new Map();
  function angleOf(i,j){const k=i*7919+j;let v=AQ.get(k);if(v!=null)return v;const sx=(i+.15+.7*tab(i,j,0))*RG,sy=(j+.15+.7*tab(i,j,1))*RG;let best=null;
    for(const P of MAINW){const q=nearestOn(P,sx,sy);if(q.d<RG*.45&&(!best||q.d<best.d))best=q;}
    if(best){let a=Math.atan2(best.uy,best.ux);if(tab(i,j,3)>.5)a+=Math.PI/2;a=((a%Math.PI)+Math.PI)%Math.PI;v=Math.round(a/Math.PI*255)/255*Math.PI;AQ.set(k,v);return v;}
    v=tab(i,j,2)*Math.PI;AQ.set(k,v);return v;}
  const aligned=(i,j)=>{angleOf(i,j);return AQ.get(i*7919+j)!==tab(i,j,2)*Math.PI;};
  /* ----- the regions: a jittered grid of farms, each the middle of its own stretch of country ----- */
  function region(x,y){const gx=x/RG,gy=y/RG,gi=fl(gx),gj=fl(gy);let b=1e9,s=1e9,bi=0,bj=0,bx=0,by=0,sx=0,sy=0;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const cx=gi+di,cy=gj+dj,px=cx+.15+.7*tab(cx,cy,0),py=cy+.15+.7*tab(cx,cy,1),d=(gx-px)*(gx-px)+(gy-py)*(gy-py);
      if(d<b){s=b;sx=bx;sy=by;b=d;bi=cx;bj=cy;bx=px;by=py;}else if(d<s){s=d;sx=px;sy=py;}}
    const sep=Math.hypot(sx-bx,sy-by)||1e-6,edge=(s-b)/(2*sep)*RG;
    return {i:bi,j:bj,sx:bx*RG,sy:by*RG,edge,a:angleOf(bi,bj),style:tab(bi,bj,3)};}
  /* ----- the fields: rows across the region's lie, each row cut into fields, each field into strips ----- */
  const regionInfo=new Map();
  function field(x,y,rg){const r=rg||region(x,y),c=Math.cos(r.a),s=Math.sin(r.a),qx=c*x+s*y,qy=-s*x+c*y,sc=mix(F.size[0],F.size[1],r.style);
    const H=mix(F.rows[0],F.rows[1],tab(r.i+3,r.j+7,0))*sc,row=fl(qy/H),W=mix(F.columns[0],F.columns[1],tab(row,r.i*7+r.j*13+5,0))*sc,off=tab(row,r.i*7+r.j*13+5,1)*W;
    const qx2=qx+off,ci=fl(qx2/W),lx=qx2-ci*W,ly=qy-row*H,ns=1+fl(tab(ci+r.i*57,row+r.j*57+31,1)*(F.strips-.01)),sw=W/ns,si=fl(lx/sw),sxl=lx-si*sw;
    /* a way across the field (a road, the railway, a lane, water) splits it: each side its own field, its own crop; a piece
       too small or too narrow to farm is left rough grass */
    const P=piece(x,y,c,s,ci,row,W,H,off),crop=tab(ci*4+si+r.i*57+11+P.side*101,row+r.j*57+17+P.side*53,0);
    /* the field's own middle says whether it is ploughed land or grass (the level's fields or its grass there) */
    const mx=(ci+.5)*W-off,my=(row+.5)*H,cx=c*mx-s*my,cy=s*mx+c*my,arable=typeAt(cx,cy)==='fields'||typeAt(cx,cy)==='mud';
    const RI=regionAt(r.i,r.j),fd=RI.farm?Math.hypot(x-RI.yx,y-RI.yy):1e9;
    let lane=1e9;if(RI.farm){const sq=-s*r.sx+c*r.sy,lr=Math.round(sq/H)*H,sqx=c*r.sx+s*r.sy;if(qx>sqx-6)lane=Math.abs(qy-lr);}
    return {r,ci,row,strip:si,strips:ns,crop,W,H,lx,ly,edge:Math.min(lx,W-lx,ly,H-ly),stripEdge:Math.min(sxl,sw-sxl),arable,farm:fd,lane,qx,qy,off,split:P.split,side:P.side,area:P.area,rough:P.rough,way:P.key};}
  /* the piece of field (ci, row) a place is in: split by the way nearest it when that way runs through the field. The way's
     signed distance, as the grid holds it, is near enough linear across a field for its corners to say where it runs */
  function piece(x,y,c,s,ci,row,W,H,off){const k0=wayKey(x,y);if(!k0)return {split:false,side:0,area:W*H,rough:false,key:0};const d0=waySD(x,y),sg=d0>=0?1:-1;
    /* the way here as a straight line (its distance's slope): where the field's corners lie from it */
    const gx=(waySD(x+8,y)-d0)/8,gy=(waySD(x,y+8)-d0)/8;
    const U0=ci*W-off,V0=row*H,cs=[[U0,V0],[U0+W,V0],[U0+W,V0+H],[U0,V0+H]].map(([u,v])=>{const X=c*u-s*v,Y=s*u+c*v;return d0+(X-x)*gx+(Y-y)*gy;});
    if(cs.every(f=>f*sg>=0))return {split:false,side:0,area:W*H,rough:false,key:k0};
    const F4=cs.map(f=>f*sg);let n=0;for(let iy=0;iy<4;iy++)for(let ix=0;ix<4;ix++){const tx=(ix+.5)/4,ty=(iy+.5)/4;if(mix(mix(F4[0],F4[1],tx),mix(F4[3],F4[2],tx),ty)>=0)n++;}
    const area=n*W*H/16,wide=Math.max(...F4);   /* by 16 points, as the ground's drawing does */
    return {split:true,side:sg>0?1:0,area,rough:area<F.min_piece||wide<F.min_width,key:k0};}
  /* ----- the plan's grid, one entry a cell of the level: farmland, ploughed land, the front's ground, town ----- */
  const grid=new Uint8Array(w*h*4);
  /* ----- what the plan adds: farms, hamlets, stations; and lines ----- */
  const objects=[],lines=[],farms=[],hamlets=[],stations=[];
  const roads=(L.lines||[]).filter(l=>l.kind==='road'||l.kind==='lane'||l.kind==='rail').map(l=>({l,P:GEN().smooth(l.points,l.kind==='lane'?40:120)}));   /* as flight/world.js draws them */
  const nearWay=(x,y,m,kinds)=>roads.some(r=>(!kinds||kinds.includes(r.l.kind))&&GEN().distToLine(r.P,x,y)<m);
  const towns=(L.places||[]).filter(p=>p.kind==='town'),airfields=(L.places||[]).filter(p=>p.kind==='airfield');
  const nearTown=(x,y,m)=>towns.concat(hamlets).some(t=>Math.hypot(t.x-x,t.y-y)<(t.r||400)+m),nearAir=(x,y,m)=>airfields.some(a=>Math.hypot(a.x-x,a.y-y)<(a.r||1000)+m);
  const farmland=t=>t==='fields'||t==='grass'||t==='mud';   /* the level's odd bare cell is ploughed land too */
  /* region flags, made once each: has it a farm */
  const RM=new Map();
  function regionAt(i,j){const k=i*7919+j;let v=RM.get(k);if(v)return v;const sx0=(i+.15+.7*tab(i,j,0))*RG,sy0=(j+.15+.7*tab(i,j,1))*RG;
    /* the farmyard: the region's middle moved onto the nearest row edge, where its lane runs out to the track (no dog-leg) */
    const a0=angleOf(i,j),c0=Math.cos(a0),s0=Math.sin(a0),H0=mix(F.rows[0],F.rows[1],tab(i+3,j+7,0))*mix(F.size[0],F.size[1],tab(i,j,3)),u0=c0*sx0+s0*sy0,lr0=Math.round((-s0*sx0+c0*sy0)/H0)*H0;
    const sx=c0*u0-s0*lr0,sy=s0*u0+c0*lr0;
    const ok=sx>ox+200&&sy>oy+200&&sx<ox+w*cell-200&&sy<oy+h*cell-200&&farmland(typeAt(sx,sy))&&farmland(typeAt(sx+40,sy))&&farmland(typeAt(sx-40,sy))&&farmland(typeAt(sx,sy+40))&&farmland(typeAt(sx,sy-40))
      &&hAt(sx,sy)>D.water+3&&!nearWay(sx,sy,R.farms.away_from_roads)&&!nearAir(sx,sy,150)&&H32(seed,i,j)<R.farms.share;
    v={i,j,farm:ok,sx:sx0,sy:sy0,yx:sx,yy:sy};RM.set(k,v);return v;}
  /* ----- the front (WW1): the line that month, wandering, and the trenches either side ----- */
  let front=null,trenches=[],wire=[],frontDepth=()=>1e9;
  const T=R.trenches,ww1=era?era===T.era:false;
  if(ww1&&L.front){const F0=FR().level(L,date||'1916-07');if(F0){const base=GEN().smooth(F0.points,400),dl=lengths(base),n=rng(seed^0x5151);
      const ph=[n()*6.28,n()*6.28,n()*6.28],wander=s=>T.wander*(.55*Math.sin(s/2300+ph[0])+.3*Math.sin(s/1100+ph[1])+.15*Math.sin(s/530+ph[2]));
      const P=offsetLine(base,wander,40);front={sides:F0.sides,points:P,name:F0.name,from:F0.from,by:F0.by};
      const FP=front.points,FI=lineIndex(FP,250);frontDepth=(x,y,max)=>{const q=FI.near(x,y,max||6000);if(!q)return 1e9;const cr=q.ux*(y-q.y)-q.uy*(x-q.x);return cr>0?q.d:-q.d;};
      const fd=lengths(FP),FL=fd[fd.length-1],nml=s=>mix(T.no_mans_land[0],T.no_mans_land[1],.5+.5*Math.sin(s/1700+ph[1]*2)*Math.cos(s/900+ph[2]));
      const tid=(side,line,k)=>'trench:'+side+':'+line+(k!=null?':'+k:'');
      for(const [si,side] of [[1,F0.sides[0]],[-1,F0.sides[1]]]){
        const fOff=s=>si*nml(s)/2,sOff=s=>si*(nml(s)/2+mix(T.support[0],T.support[1],.5+.5*Math.sin(s/1300+si+ph[0]))),rOff=s=>si*(nml(s)/2+mix(T.reserve[0],T.reserve[1],.5+.5*Math.sin(s/2100+si*2+ph[2])));
        /* the fire trench is traversed: bays and traverses, a square wave along it; the support line less so; the reserve wanders */
        const B1=bays(2.6,15+3*si),B2=bays(1.8,22);
        const line=(id,off,step)=>{const pts=offsetLine(FP,off,step).filter(p=>p[0]>ox&&p[1]>oy&&p[0]<ox+w*cell&&p[1]<oy+h*cell);return pts;};
        const keep=pts=>runs(pts,(x,y)=>hAt(x,y)>D.water+.8&&typeAt(x,y)!=='water');   /* cut where the line goes under water */
        let k=0;for(const r of keep(line('front',s=>fOff(s)+si*B1(s),1.5)))trenches.push({id:tid(side,'front',k++),side,line:'front',points:r});
        k=0;for(const r of keep(line('support',s=>sOff(s)+si*B2(s),2)))trenches.push({id:tid(side,'support',k++),side,line:'support',points:r});
        k=0;for(const r of keep(line('reserve',s=>rOff(s)+si*1.2*Math.sin(s/9),4)))trenches.push({id:tid(side,'reserve',k++),side,line:'reserve',points:r});
        /* the wire: a belt out in front of the fire trench, with gaps */
        k=0;{const wd=s=>fOff(s)-si*mix(T.wire[0],T.wire[1],.5+.5*Math.sin(s/600+si*3));let cur=[];for(let s=0;s<=FL;s+=6){const [x,y,ux,uy]=pointAt(FP,fd,s),o2=wd(s),px=x-uy*o2,py=y+ux*o2;
            const gap=H32(seed+si,fl(s/90),3)<.12;if(gap||hAt(px,py)<D.water+.8){if(cur.length>3)wire.push({id:'wire:'+side+':'+(k++),side,points:cur,width:T.wire_width});cur=[];}else cur.push([px,py]);}
          if(cur.length>3)wire.push({id:'wire:'+side+':'+(k++),side,points:cur,width:T.wire_width});}
        /* the communication trenches, from the reserve up to the front line, zigzag */
        k=0;for(let s=T.communication*(.5+.4*n());s<FL;s+=T.communication*(.7+.6*n())){const [x,y,ux,uy]=pointAt(FP,fd,s),a=fOff(s),b=rOff(s)+si*30,pts=[];
          const zig=8+4*n(),amp=4+3*n();for(let t=0,m=0;t<=1.0001;t+=zig/Math.abs(b-a),m++){const d=a+(b-a)*t,side2=(m%2?1:-1)*amp+30*Math.sin(t*3+s);pts.push([x-uy*d+ux*side2,y+ux*d+uy*side2]);}
          for(const r of keep(pts.filter(p=>p[0]>ox&&p[1]>oy&&p[0]<ox+w*cell&&p[1]<oy+h*cell)))trenches.push({id:tid(side,'communication',k++),side,line:'communication',points:r});}}}}
  const crater=(x,y)=>{if(!front)return 0;const d=Math.abs(frontDepth(x,y,T.no_mans_land[1]/2+T.craters.rear+50)),C=T.craters,nm=T.no_mans_land[1]/2;if(d<nm)return C.no_mans_land;return Math.max(0,C.front*(1-(d-nm)/C.rear));};
  /* ----- the grid ----- */
  /* how far each cell's middle is from the front: each piece of the line stamps the cells near it */
  const fdist=new Float32Array(w*h).fill(1e9);
  if(front){const R2=T.no_mans_land[1]/2+T.craters.rear+cell,P=front.points;for(let k=0;k+1<P.length;k++){const [ax,ay]=P[k],[bx,by]=P[k+1],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1;
      const i0=Math.max(0,fl((Math.min(ax,bx)-R2-ox)/cell)),i1=Math.min(w-1,fl((Math.max(ax,bx)+R2-ox)/cell)),j0=Math.max(0,fl((Math.min(ay,by)-R2-oy)/cell)),j1=Math.min(h-1,fl((Math.max(ay,by)+R2-oy)/cell));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=ox+(i+.5)*cell,y=oy+(j+.5)*cell,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/l)),q=Math.hypot(x-ax-dx*t,y-ay-dy*t);if(q<fdist[j*w+i])fdist[j*w+i]=q;}}}
  const craterD=d=>{const C=T.craters,nm=T.no_mans_land[1]/2;if(d<nm)return C.no_mans_land;return Math.max(0,C.front*(1-(d-nm)/C.rear));};
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const x=ox+(i+.5)*cell,y=oy+(j+.5)*cell,t=names[D.types[j*w+i]],q=(j*w+i)*4;
    const inTown=towns.some(p=>Math.abs(p.x-x)<(p.r||400)&&Math.hypot(p.x-x,p.y-y)<(p.r||400)*.42),town=inTown||airfields.some(a=>Math.hypot(a.x-x,a.y-y)<(a.r||1000)*.85);   /* a town's middle; its fields come up to its houses */
    grid[q]=farmland(t)&&!town?255:0;grid[q+1]=t==='fields'||t==='mud'?255:0;grid[q+2]=front?Math.round(Math.min(1,craterD(fdist[j*w+i]))*255):0;grid[q+3]=inTown?255:0;}
  /* ----- hamlets: every few kilometres along the roads, away from the towns, with lanes of their own ----- */
  {const H=R.hamlets;let n=0;for(const {l,P} of roads){if(l.kind!=='road')continue;const d=lengths(P),Ln=d[d.length-1];
      for(let s=H.every*.6;s<Ln-300;s+=H.every*(.8+.4*H32(seed,n,5))){const [x,y,ux,uy]=pointAt(P,d,s),r=H.r;n++;
        if(nearTown(x,y,H.keep_off)||nearAir(x,y,500)||hAt(x,y)<D.water+3||!farmland(typeAt(x,y))||(front&&Math.abs(frontDepth(x,y))<600))continue;
        const hm={id:'hamlet-'+n,kind:'hamlet',name:'Hamlet '+n,x:Math.round(x),y:Math.round(y),r};
        const house=fl(mix(H.houses[0],H.houses[1]+1,H32(seed,n,7)));
        const got=GEN().village(D,{x,y,r,seed:seed+n*101,roads:[l.points],clear:roads.filter(q=>q.l.kind==='rail').map(q=>q.l.points),n:house,place:hm.id});
        const out=got.filter(ob=>ob.kind!=='church'||H32(seed,n,9)<H.church);
        if(out.filter(ob=>!/^tree/.test(ob.kind)).length<3)continue;hamlets.push(hm);
        out.forEach((ob,k)=>objects.push(Object.assign({id:hm.id+':'+k},ob)));
        /* the cottages' gardens behind them, walled, a fruit tree in each */
        out.forEach((ob,k)=>{if(!/^cottage/.test(ob.kind)||H32(seed,n,k)>H.gardens)return;const g=expand({kind:'cottage_garden',id:hm.id+':'+k,x:ob.x,y:ob.y,heading:ob.heading},R).filter(m=>m.kind!=='cottage');
          if(g.every(m=>!nearWay(m.x,m.y,4)))g.forEach((m,q)=>objects.push(Object.assign(m,{id:hm.id+':g'+k+':'+q,place:hm.id})));});
        (got.lanes||[]).forEach((ln,k)=>lines.push({kind:'lane',id:hm.id+'-lane-'+k,name:hm.name+' lane',width:4,points:ln}));}}}
  /* ----- the farms: a farmhouse and its barns round a yard at each region's middle, an orchard behind ----- */
  {const i0=fl(ox/RG)-1,i1=fl((ox+w*cell)/RG)+1,j0=fl(oy/RG)-1,j1=fl((oy+h*cell)/RG)+1;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const RI=regionAt(i,j);if(!RI.farm)continue;if(nearTown(RI.yx,RI.yy,250)){RI.farm=false;continue;}
      if(front&&Math.abs(frontDepth(RI.yx,RI.yy))<T.no_mans_land[1]+T.reserve[1]){RI.farm=false;continue;}   /* no farm left standing among the trenches */
      const a=angleOf(i,j),c=Math.cos(a),s=Math.sin(a),hd=(90-a*180/Math.PI+360)%360,id='farm:'+i+':'+j,r=rng(H32(seed,i,j)*4294967296>>>0);
      /* along the region's lie (u) and across it (v): the house to the lane, the barns round the yard */
      const at=(u,v)=>[RI.yx+c*u-s*v,RI.yy+s*u+c*v];farms.push({id,x:Math.round(RI.yx),y:Math.round(RI.yy),heading:Math.round(hd),region:[i,j]});
      const put=(k,u,v,dh)=>{const [x,y]=at(u,v);objects.push({id:id+':'+objects.length,kind:k,x:Math.round(x*10)/10,y:Math.round(y*10)/10,heading:Math.round((hd+dh+360)%360),place:id});};
      for(const ob of expand({kind:'farm',id,x:RI.yx,y:RI.yy,heading:hd},R))objects.push(Object.assign(ob,{id:id+':'+objects.length}));
      for(let k=0;k<R.farms.orchard;k++)put('tree-orchard',-34-(k%4)*7+r()*2,14+fl(k/4)*7+r()*2,r()*360);
      /* the farm's lane: along the row edge nearest its yard, out to the track at the region's edge */
      {const st=tab(i,j,3),sc=mix(F.size[0],F.size[1],st),H=mix(F.rows[0],F.rows[1],tab(i+3,j+7,0))*sc,sq=-s*RI.sx+c*RI.sy,sqx=c*RI.sx+s*RI.sy,lr=Math.round(sq/H)*H,pts=[];
        for(let u=sqx;u<sqx+1600;u+=20){const x=c*u-s*lr,y=s*u+c*lr,g=region(x,y);if(hAt(x,y)<D.water+1.5)break;pts.push([Math.round(x),Math.round(y)]);if(g.i!==i||g.j!==j||g.edge<1)break;}
        if(pts.length>2)lines.push({kind:'lane',id:id+':lane',name:'Farm lane',width:3.6,farm:true,points:pts});}}}
  /* ----- stations: where the railway passes a town, platforms, a station house and a goods shed, and a passing loop ----- */
  for(const {l,P} of roads){if(l.kind!=='rail')continue;const d=lengths(P);
    for(const t of towns.concat(hamlets.filter(x=>x.r>200))){const q=nearestOn(P,t.x,t.y);if(q.d>R.stations.near_town||stations.some(s=>Math.hypot(s.x-q.x,s.y-q.y)<3000))continue;
      const id='station-'+t.id,hd=headingOf(q.ux,q.uy),nx=-q.uy,ny=q.ux,sd=((t.x-q.x)*nx+(t.y-q.y)*ny)>0?1:-1;
      const st={id,kind:'station',name:(t.name||'')+' station',x:Math.round(q.x),y:Math.round(q.y),heading:Math.round(hd),line:l.id,town:t.id,side:sd,platform:R.stations.platform,at:q.s};stations.push(st);
      const put=(k,u,v,dh)=>objects.push({id:id+':'+objects.length,kind:k,x:Math.round((q.x+q.ux*u+nx*v*sd)*10)/10,y:Math.round((q.y+q.uy*u+ny*v*sd)*10)/10,heading:Math.round((hd+dh+360)%360),place:id});
      put('terrace',0,16,sd>0?-90:90);put('barn',-58,19,sd>0?-90:90);put('shop',62,12,sd>0?-90:90);
      /* the loop: a second track beside the first through the station */
      const L2=R.stations.loop,pts=[];for(let u=-L2/2;u<=L2/2;u+=30){const [x,y,ux,uy]=pointAt(P,d,q.s+u),k=Math.min(1,(L2/2-Math.abs(u))/60)*5.5*-sd;pts.push([Math.round(x-uy*k),Math.round(y+ux*k)]);}
      lines.push({kind:'rail',id:id+'-loop',name:st.name+' loop',width:3.2,points:pts});}}
  /* ----- the ways' grid: for each 25 m square, the nearest boundary way's number and its distance on one side or the
     other (+ left of its way), so the ground's drawing and the hedges here split the fields alike; and the hedges along
     each way, beside its verge ----- */
  const WG=F.way_grid,WR=600,wn=Math.ceil(w*cell/WG),wh=Math.ceil(h*cell/WG),wgrid=new Uint8Array(wn*wh*2),wbest=new Float32Array(wn*wh).fill(1e9),WAYW=new Float32Array(256);
  for(let i=0;i<wn*wh;i++)wgrid[i*2]=255;
  const bways=BOUND.concat(lines.filter(l=>l.kind==='rail'||(l.kind==='lane'&&!l.farm))),roadside=new Map(),RB=250;
  bways.forEach((l,k)=>{const key=(k%255)+1,P=GEN().smooth(l.points,l.kind==='lane'?40:l.kind==='stream'||l.kind==='canal'?30:l.kind==='river'?60:120);
    WAYW[key]=l.kind==='river'?0:(l.width||6)/2+(l.kind==='canal'?7:5)+.5;
    for(let q=0;q+1<P.length;q++){const [ax,ay]=P[q],[bx,by]=P[q+1],dx=bx-ax,dy=by-ay,ll=dx*dx+dy*dy||1;
      const i0=Math.max(0,fl((Math.min(ax,bx)-WR-ox)/WG)),i1=Math.min(wn-1,fl((Math.max(ax,bx)+WR-ox)/WG)),j0=Math.max(0,fl((Math.min(ay,by)-WR-oy)/WG)),j1=Math.min(wh-1,fl((Math.max(ay,by)+WR-oy)/WG));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const X=ox+(i+.5)*WG,Y=oy+(j+.5)*WG,t=Math.max(0,Math.min(1,((X-ax)*dx+(Y-ay)*dy)/ll)),d=Math.hypot(X-ax-dx*t,Y-ay-dy*t);
        if(d<wbest[j*wn+i]){wbest[j*wn+i]=d;const sd=(dx*(Y-ay)-dy*(X-ax))>=0?d:-d;wgrid[(j*wn+i)*2]=Math.round(128+Math.max(-WR,Math.min(WR,sd))*127/WR);wgrid[(j*wn+i)*2+1]=key;}}}
    /* its hedges: a 10 m piece each side, beside the verge, all along */
    if(!WAYW[key])return;const d=lengths(P),Ln=d[d.length-1];
    for(let m=0;(m+1)*10<Ln;m++){const [x,y,ux,uy]=pointAt(P,d,(m+.5)*10);for(const sd of [1,-1]){const px=x-uy*WAYW[key]*sd,py=y+ux*WAYW[key]*sd,bk=fl(px/RB)*100003+fl(py/RB);
        let a=roadside.get(bk);if(!a)roadside.set(bk,a=[]);a.push({id:'w'+key+'_'+m+'_'+(sd>0?1:0),x:px,y:py,heading:(headingOf(ux,uy)+270)%360,key,side:sd});}}});
  const waySD=(x,y)=>{const fx=(x-ox)/WG-.5,fy=(y-oy)/WG-.5,i=fl(fx),j=fl(fy),u=fx-i,v=fy-j,g=(a,b)=>{a=a<0?0:a>=wn?wn-1:a;b=b<0?0:b>=wh?wh-1:b;return wgrid[(b*wn+a)*2];};
    const c=(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v;return (c-128)*WR/127;};
  const wayKey=(x,y)=>{const i=fl((x-ox)/WG),j=fl((y-oy)/WG);if(i<0||j<0||i>=wn||j>=wh)return 0;return wgrid[(j*wn+i)*2+1];};
  /* ----- the water: every stretch by its kind; and every crossing of water or a railway ----- */
  const water=[],cross=[],moved=[],waters=(L.lines||[]).concat(lines).filter(l=>l.kind==='river'||l.kind==='stream'||l.kind==='canal');
  for(const wl of waters){const P=GEN().smooth(wl.points,wl.kind==='river'?60:12),d=lengths(P),wide=(wl.width||8)>=R.rivers.deep_over,base=wl.water||(wl.kind==='canal'||wide?'deep':R.rivers.stream);
    const cuts=[];
    for(const {l,P:Q} of roads.concat(lines.filter(x=>x.kind==='lane'||x.kind==='rail').map(x=>({l:x,P:GEN().smooth(x.points,x.kind==='lane'?40:120)})))){for(const X of crossings(P,Q)){
        /* the level's own bridge for this way over this water: by its line, the nearest (a level made from the ways' corners, not
           the smooth course they are drawn along, may have put it some way off: C.moved says which, and where it now stands) */
        let own=null,od=1e9;for(const p of (L.places||[]))if(p.kind==='bridge'){const d=Math.hypot(p.x-X.x,p.y-X.y);if((p.line?p.line===l.id&&d<900:d<(p.length||150))&&d<od){own=p;od=d;}}
        if(own&&od>.5)moved.push({id:own.id,from:[own.x,own.y],to:[Math.round(X.x),Math.round(X.y)],heading:Math.round(headingOf(...X.ub))});const span=Math.max(12,(wl.width||8)*1.6+8);
        let kind,type;if(own){kind='bridge';type=own.type||(l.kind==='rail'?R.crossings.rail:R.crossings.road);}
        else if(wl.kind==='canal'){kind='bridge';type=R.crossings.canal[l.kind]||'iron-girder';}
        else if(l.kind==='lane'){const t=wide?R.crossings.lane.river:R.crossings.lane.stream;kind=t==='ford'||t==='causeway'?'ford':'bridge';type=t;}
        else{kind='bridge';type=l.kind==='rail'?R.crossings.rail:R.crossings.road;}
        if(cross.some(c=>Math.hypot(c.x-X.x,c.y-X.y)<20))continue;
        const takes=kind==='ford'?['troops','vehicles']:type==='footbridge'?['troops']:type==='rail'?['trains']:['troops','vehicles'];
        cross.push({id:own?'bridge:'+(own.id||own.name):'crossing:'+wl.id+':'+l.id+':'+Math.round(X.sa),kind,type,x:Math.round(X.x),y:Math.round(X.y),heading:Math.round(headingOf(...X.ub)),
          length:own?own.length||150:Math.round(span),width:own?own.width||8:(l.width||5)+(kind==='ford'?4:1),way:l.id,over:wl.id,takes,name:own?own.name:(kind==='ford'?'Ford':'Bridge')+' on '+(wl.name||wl.id),target:!!own});
        cuts.push([X.sa,kind==='ford'?'ford':'bridge',kind==='ford'?14:span]);}}
    /* the front's own crossing: engineers' pontoons over a deep river close behind the lines */
    if(front&&wide){const X=crossings(P,front.points)[0];if(X)for(const [si,side] of [[1,front.sides[0]],[-1,front.sides[1]]]){const back=(T.reserve[0]+T.reserve[1])/2+150;let best=null;
        for(let s=0;s<d[d.length-1];s+=20){const [x,y]=pointAt(P,d,s),dd=frontDepth(x,y)*si;if(dd>back-80&&dd<back+80&&(!best||Math.abs(dd-back)<Math.abs(best.dd-back)))best={s,x,y,dd};}
        if(best){const [x,y,ux,uy]=pointAt(P,d,best.s);cross.push({id:'crossing:'+wl.id+':pontoon:'+side,kind:'bridge',type:R.crossings.front,x:Math.round(x),y:Math.round(y),heading:Math.round(headingOf(-uy,ux)),length:Math.round((wl.width||60)+16),width:4,way:null,over:wl.id,takes:['troops','vehicles'],name:'Pontoon bridge ('+side+')',side});cuts.push([best.s,'bridge',(wl.width||60)+16]);}}}
    /* the stretches between: the river's own kind, and each crossing its own */
    cuts.sort((a,b)=>a[0]-b[0]);let at=0,k=0;const Ln=d[d.length-1];
    for(const [s,kind,len] of cuts){const a=Math.max(at,s-len/2),b=Math.max(a,Math.min(Ln,s+len/2));if(a>at)water.push({id:wl.id+':'+(k++),line:wl.id,kind:base,from:Math.round(at),to:Math.round(a)});water.push({id:wl.id+':'+(k++),line:wl.id,kind,from:Math.round(a),to:Math.round(b)});at=b;}
    if(at<Ln)water.push({id:wl.id+':'+(k++),line:wl.id,kind:base,from:Math.round(at),to:Math.round(Ln)});}
  /* the narrow waters as the drawing needs them: their courses every 12 m and where they are forded or bridged */
  const channels=waters.filter(wl=>wl.kind==='stream'||wl.kind==='canal').map(wl=>{const P=GEN().smooth(wl.points,12),d=lengths(P);
    const at=cross.filter(c=>c.over===wl.id).map(c=>({kind:c.kind,s:nearestOn(P,c.x,c.y).s,len:c.length}));return {id:wl.id,kind:wl.kind,width:wl.width||(wl.kind==='canal'?12:5),points:P,length:d[d.length-1],at};});
  /* where a road or lane crosses the railway: a level crossing with its gates */
  for(const {l:A,P:PA} of roads.filter(r=>r.l.kind==='rail'))for(const {l:B,P:PB} of roads.filter(r=>r.l.kind!=='rail')){for(const X of crossings(PA,PB)){
    if(cross.some(c=>Math.hypot(c.x-X.x,c.y-X.y)<40))continue;cross.push({id:'crossing:'+A.id+':'+B.id+':'+Math.round(X.sa),kind:'level-crossing',type:'gates',x:Math.round(X.x),y:Math.round(X.y),heading:Math.round(headingOf(...X.ub)),length:12,width:(B.width||6)+2,way:B.id,over:A.id,takes:['troops','vehicles','trains'],name:'Level crossing'});}}
  /* ----- the hedges, piece by piece ----- */
  const kindAt=(x,y)=>{const i=fl((x-ox)/cell),j=fl((y-oy)/cell);if(i<0||j<0||i>=w||j>=h)return {farm:0,arable:false,front:0,town:false};   /* town: a town's middle (an airfield is neither farm nor town) */const q=(j*w+i)*4;return {farm:grid[q]/255,arable:grid[q+1]>127,front:grid[q+2]/255,town:grid[q+3]>127};};
  /* the share of farmland at a place, as the ground blends the grid's cells (between their middles), looked up where warp says */
  const farmShare=(x,y,warp)=>{const [qx,qy]=warp?warp(x,y):[x,y],fx=(qx-ox)/cell-.5,fy=(qy-oy)/cell-.5,i=fl(fx),j=fl(fy),u=fx-i,v=fy-j;
    const g=(a,b)=>{a=a<0?0:a>=w?w-1:a;b=b<0?0:b>=h?h-1:b;return grid[(b*w+a)*4]/255;};return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v;};
  const gridShare=(ch,x,y,warp)=>{const [qx,qy]=warp?warp(x,y):[x,y],fx=(qx-ox)/cell-.5,fy=(qy-oy)/cell-.5,i=fl(fx),j=fl(fy),u=fx-i,v=fy-j;
    const g=(a,b)=>{a=a<0?0:a>=w?w-1:a;b=b<0?0:b>=h?h-1:b;return grid[(b*w+a)*4+ch]/255;};return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v;};
  const hedgeOK=(x,y,o2)=>gridShare(0,x,y,o2.warp)>.55&&!(front&&gridShare(2,x,y,o2.warp)>=.5);
  /* the hedge of a boundary piece: the stretch hedged (row edges by stretches, field sides by the field), and the piece not a gap.
     Returns null, or {gap, gate, tree} */
  const hShare=rg=>mix(F.hedged.pasture,F.hedged.arable,tab(rg.i,rg.j,3));
  function hedgeRow(rg,row,m){const st=fl(m*10/F.stretch);if(tab(st+rg.i*31,row+rg.j*31+77,0)>hShare(rg)-.0001)return null;
    const g0=tab(m+rg.i*19,row*3+rg.j*19+5,0),g1=tab(m+rg.i*19,row*3+rg.j*19+5,1),g2=tab(m+rg.i*19,row*3+rg.j*19+5,2);return {gate:g2<F.gate,gap:g0<F.gap,tree:g1<F.tree,u:g0};}
  function hedgeCol(rg,ci,row,m){if(tab(ci+rg.i*57,row+rg.j*57+31,2)>hShare(rg)-.0001)return null;
    const g0=tab(m+ci*7+rg.i*19,row*5+rg.j*19+9,0),g1=tab(m+ci*7+rg.i*19,row*5+rg.j*19+9,1),g2=tab(m+ci*7+rg.i*19,row*5+rg.j*19+9,2);return {gate:g2<F.gate,gap:g0<F.gap,tree:g1<F.tree,u:g0};}
  const TK=Array.isArray(F.trees)?F.trees:Object.entries(F.trees),treeTot=TK.reduce((a,k)=>a+k[1],0),treeOf=u=>{let s=u*treeTot;for(const [k,n] of TK){s-=n;if(s<=0)return k;}return TK[0][0];};
  function hedges(rect,q,o2){o2=o2||{};q=q==null?1:q;const out=[],seen=new Set();
    /* the hedges along the ways, stretch by stretch (a gap, a gate, a tree as in the fields) */
    for(let bj=fl(rect.y0/RB);bj<=fl((rect.y1-1e-9)/RB);bj++)for(let bi=fl(rect.x0/RB);bi<=fl((rect.x1-1e-9)/RB);bi++)for(const p of roadside.get(bi*100003+bj)||[]){
      if(p.x<rect.x0||p.x>=rect.x1||p.y<rect.y0||p.y>=rect.y1)continue;if(tab(fl(p.x/120)+p.key*3,fl(p.y/120)+p.side*7+40,0)>=F.roadside)continue;
      if(!hedgeOK(p.x,p.y,o2)||(o2.avoid&&o2.avoid(p.x,p.y)))continue;const g=tab(fl(p.x/10)+p.key*5,fl(p.y/10)+p.side*3,0),g1=tab(fl(p.x/10)+p.key*5,fl(p.y/10)+p.side*3,1),g2=tab(fl(p.x/10)+p.key*5,fl(p.y/10)+p.side*3,2);
      if(g2<F.gate){out.push({id:'g'+p.id,kind:'gate',x:p.x,y:p.y,heading:p.heading,scale:1});continue;}if(g<F.gap)continue;
      out.push({id:'h'+p.id,kind:'hedge',x:p.x,y:p.y,heading:p.heading,scale:1,shade:.85+.25*g});
      if(g1<F.tree&&g*7%1<q){out.push({id:'t'+p.id,kind:treeOf(g*13%1),x:p.x,y:p.y,heading:(g*997)%360,scale:.8+.45*((g*17)%1),shade:.85+.3*((g*5)%1)});}}const i0=fl((rect.x0-RG)/RG),i1=fl((rect.x1+RG)/RG),j0=fl((rect.y0-RG)/RG),j1=fl((rect.y1+RG)/RG);
    /* each region near the rect: walk its boundaries in its own frame over the rect's corners there */
    const regs=[];for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)regs.push([i,j]);
    for(const [ri,rj] of regs){const a=angleOf(ri,rj),c=Math.cos(a),s=Math.sin(a),st=tab(ri,rj,3),sc=mix(F.size[0],F.size[1],st),H=mix(F.rows[0],F.rows[1],tab(ri+3,rj+7,0))*sc;
      const RI=regionAt(ri,rj),rg={i:ri,j:rj,a,sx:RI.sx,sy:RI.sy};
      /* the rect's corners in the region's frame */
      const cs=[[rect.x0,rect.y0],[rect.x1,rect.y0],[rect.x1,rect.y1],[rect.x0,rect.y1]].map(([x,y])=>[c*x+s*y,-s*x+c*y]);
      const qx0=Math.min(...cs.map(p=>p[0])),qx1=Math.max(...cs.map(p=>p[0])),qy0=Math.min(...cs.map(p=>p[1])),qy1=Math.max(...cs.map(p=>p[1]));
      const toMap=(u,v)=>[c*u-s*v,s*u+c*v],inR=(x,y)=>x>=rect.x0&&x<rect.x1&&y>=rect.y0&&y<rect.y1;
      const mine=(x,y)=>{const g=region(x,y);return g.i===ri&&g.j===rj&&g.edge>F.track+2.5;};
      const farmQ=RI.farm?[c*RI.sx+s*RI.sy,-s*RI.sx+c*RI.sy]:null,laneRow=farmQ?Math.round(farmQ[1]/H):null;
      const emit=(x,y,hd,b,id)=>{if(!inR(x,y)||seen.has(id))return;seen.add(id);
        if(o2.avoid&&o2.avoid(x,y))return;if(RI.farm&&Math.hypot(x-RI.yx,y-RI.yy)<F.yard+12)return;
        if(b.gate){out.push({id:'g'+id,kind:'gate',x,y,heading:hd,scale:1});return;}if(b.gap)return;
        out.push({id:'h'+id,kind:'hedge',x,y,heading:hd,scale:1,shade:.85+.25*b.u});
        if(b.tree&&b.u*7%1<q){const k=treeOf(b.u*13%1);out.push({id:'t'+id,kind:k,x:x+(b.u-.5)*6,y:y+((b.u*3)%1-.5)*1.5,heading:(b.u*997)%360,scale:.8+.45*((b.u*17)%1),shade:.85+.3*((b.u*5)%1)});}};
      /* the row edges, along u */
      for(let row=fl(qy0/H)-1;row<=fl(qy1/H)+1;row++){const v=row*H;if(v<qy0-2||v>qy1+2)continue;
        for(let m=fl(qx0/10)-1;m<=fl(qx1/10)+1;m++){const u=(m+.5)*10,[x,y]=toMap(u,v);if(!inR(x,y))continue;
          if(farmQ&&row===laneRow&&u>farmQ[0]-16)continue;   /* the farm's lane runs here instead */
          const [ax,ay]=toMap(u-5,v),[bx,by]=toMap(u+5,v);if(!mine(ax,ay)||!mine(bx,by)||!mine(x,y))continue;if(!hedgeOK(ax,ay,o2)||!hedgeOK(bx,by,o2))continue;
          const b=hedgeRow(rg,row,m);if(!b)continue;emit(x,y,(360-a*180/Math.PI)%360,b,'r'+ri+'_'+rj+'_'+row+'_'+m);}}
      /* the field sides, along v, row by row */
      for(let row=fl(qy0/H)-1;row<=fl(qy1/H)+1;row++){const v0=row*H,v1=v0+H;if(v1<qy0||v0>qy1)continue;
        const W=mix(F.columns[0],F.columns[1],tab(row,ri*7+rj*13+5,0))*sc,off=tab(row,ri*7+rj*13+5,1)*W;
        for(let ci=fl((qx0+off)/W)-1;ci<=fl((qx1+off)/W)+1;ci++){const u=ci*W-off;if(u<qx0-2||u>qx1+2)continue;
          for(let m=fl(v0/10);m*10<v1;m++){const vm=(m+.5)*10;if(vm-5<v0+.5||vm+5>v1-.5)continue;const [x,y]=toMap(u,vm);if(!inR(x,y))continue;
            if(farmQ&&Math.abs(vm-laneRow*H)<8&&u>farmQ[0]-16)continue;
            const [ax,ay]=toMap(u,vm-5),[bx,by]=toMap(u,vm+5);if(!mine(ax,ay)||!mine(bx,by)||!mine(x,y))continue;if(!hedgeOK(ax,ay,o2)||!hedgeOK(bx,by,o2))continue;
            const b=hedgeCol(rg,ci,row,m);if(!b)continue;emit(x,y,(270-a*180/Math.PI+360)%360,b,'c'+ri+'_'+rj+'_'+row+'_'+ci+'_'+m);}}}}
    return out;}
  function stats(){const by={};for(const ob of objects)by[ob.kind]=(by[ob.kind]||0)+1;const ck={};for(const c of cross)ck[c.kind+':'+c.type]=(ck[c.kind+':'+c.type]||0)+1;const tl={};for(const t of trenches)tl[t.line]=(tl[t.line]||0)+1;
    let tlen=0;for(const t of trenches){const d=lengths(t.points);tlen+=d[d.length-1];}
    return {seed,farms:farms.length,hamlets:hamlets.length,stations:stations.length,objects:objects.length,objectKinds:by,lines:lines.length,crossings:cross.length,crossingKinds:ck,water:water.length,trenches:trenches.length,trenchLines:tl,trenchKm:Math.round(tlen/100)/10,wire:wire.length};}
  const save=()=>({format:'rabblings-country/1',level:L.id||'',seed,era,date,crossings:cross,water,trenches:trenches.map(t=>({id:t.id,side:t.side,line:t.line,points:t.points.map(p=>[Math.round(p[0]*10)/10,Math.round(p[1]*10)/10])})),wire:wire.map(x=>({id:x.id,side:x.side,width:x.width,points:x.points.map(p=>[Math.round(p[0]),Math.round(p[1])])})),stations,farms,hamlets});
  return {seed,era,date,rules:R,moved,channels,wayGrid:{data:wgrid,n:[wn,wh],cell:WG,range:WR,widths:WAYW},waySD,wayKey,aligned,angleOf,table,tab,region,field,regionAt,kind:kindAt,farmShare,gridShare,grid,gridSize:[w,h],hedges,farms,hamlets,stations,objects,lines,water,crossings:cross,trenches,wire,front,frontDepth,crater,stats,save};}

/* a group object (rules.groups) as its members, the same every time for its id */
function expand(ob,R){const G=(R||RULES).groups[ob.kind];if(!G)return [ob];const a=(ob.heading||0)*Math.PI/180,fx=Math.sin(a),fy=Math.cos(a),rx=fy,ry=-fx,out=[];
  const hs=String(ob.id||ob.x+','+ob.y).split('').reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
  G.forEach(([k,u,v,dh,ch],i)=>{if(ch<1&&H32(hs,i,17)>=ch)return;out.push({id:(ob.id||'g')+':'+i,kind:k,x:Math.round((ob.x+rx*u+fx*v)*10)/10,y:Math.round((ob.y+ry*u+fy*v)*10)/10,heading:Math.round(((ob.heading||0)+dh+360)%360),place:ob.place||ob.id,scale:ob.scale||1});});
  return out;}
/* which season a date is in, by the month (the northern year): Mar-May spring, Jun-Aug summer, Sep-Nov autumn, else winter */
function seasonOf(date){const m=/^\d{4}-(\d{1,2})/.exec(String(date||''));if(!m)return 'summer';const n=+m[1];return n>=3&&n<=5?'spring':n>=6&&n<=8?'summer':n>=9&&n<=11?'autumn':'winter';}
const SEASONS=['spring','summer','autumn','winter'];
const api={RULES,rules,plan,frontLine,makeTable,expand,seasonOf,SEASONS,rng,lengths,pointAt,nearestOn,crossings,offsetLine,merge};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabCountry=api;
})(typeof window!=='undefined'?window:globalThis);
