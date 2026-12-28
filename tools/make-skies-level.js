/* Makes Rabblings Skies' first level, skies/levels/vale.json: the land from the generator's seed (levels/landgen.js), then
   the river, the airfields, the towns, the roads and the rest set down by hand here. Our own made-up country.
     node tools/make-skies-level.js      (writes the file; the same every time) */
const fs=require('fs'),path=require('path'),LV=require('../levels/level.js'),G=require('../levels/landgen.js');
const SEED=4417,SIZE=400,CELL=100;   /* 40 by 40 km, a cell every 100 m */
const land=G.generate({seed:SEED,size:[SIZE,SIZE],cell:CELL,water:0,height:420,hills:9000,roughness:.55,forest:.45,fields:.55});
/* the land eases down to an even height at the map's edges, so the plain country beyond meets it without a cliff */
const EDGE=70;for(let j=0;j<=SIZE;j++)for(let i=0;i<=SIZE;i++){const d=Math.min(i,j,SIZE-i,SIZE-j)*CELL,t=Math.min(1,d/3000),k=t*t*(3-2*t),q=j*(SIZE+1)+i;land.heights[q]=EDGE+(land.heights[q]-EDGE)*k;}
/* gentle relief: low swells and dips a few metres high across the farmland, so the ground between the hills is not a table
   top. Laid before the river is cut and the streams find their way, so every water still runs downhill */
{const R=G.rng(SEED+5),N=64,V=new Float32Array(N*N);for(let i=0;i<V.length;i++)V[i]=R()*2-1;
  const sm=t=>t*t*(3-2*t),at=(i,j)=>V[((j%N+N)%N)*N+((i%N+N)%N)],vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=sm(x-i),v=sm(y-j);return at(i,j)*(1-u)*(1-v)+at(i+1,j)*u*(1-v)+at(i,j+1)*(1-u)*v+at(i+1,j+1)*u*v;};
  for(let j=0;j<=SIZE;j++)for(let i=0;i<=SIZE;i++){const x=i*CELL,y=j*CELL,d=Math.min(i,j,SIZE-i,SIZE-j)*CELL,t=Math.min(1,d/3000),k=t*t*(3-2*t);
    land.heights[j*(SIZE+1)+i]+=k*(7*vn(x/1300+.3,y/1300+.7)+3.5*vn(x/520+11.1,y/520+4.2)+1.5*vn(x/260+3.3,y/260+9.9));}}
const L={format:LV.FORMAT,id:'vale',name:'The Vale',author:'Rabblings',about:'Rolling country with a river down the middle: our airfield in the south-west, theirs in the north-east, three towns between.',
  land,lines:[],places:[],objects:[],points:[],areas:[],scatter:[]};
const hAt=(x,y)=>LV.heightAt(L,x,y);

/* the river, from the north-west corner to the south-east */
const riverPts=[[8500,40000],[11500,35000],[15500,31000],[19800,26500],[20300,21000],[23000,16000],[29000,10500],[34000,5000],[37500,0]];
const river=G.river(land,riverPts,{width:90,depth:4,valley:1800});
L.lines.push({kind:'river',id:'river',name:'The Wend',width:90,points:river.filter((p,i)=>i%2===0||i===river.length-1).map(p=>[Math.round(p[0]),Math.round(p[1])])});

/* the airfields: flat ground, a concrete runway, and by it steel hangars, a wooden one, two old canvas ones used as
   stores, a control tower, a row of Nissen huts, fuel, a windsock, gun pits round the field and poplars along its edge */
function airfield(id,name,side,x,y,heading){const rw={x,y,length:1400,width:50,heading};
  const h=G.flatten(land,{x,y,length:2000,width:700,heading},{margin:700});G.paint(land,{x,y,length:1900,width:600,heading},'grass');
  const a=heading*Math.PI/180,ux=Math.sin(a),uy=Math.cos(a),side_=(d,s)=>[Math.round(x+ux*d+uy*s),Math.round(y+uy*d-ux*s)];   /* along the runway d, to its right s */
  const P={kind:'airfield',id,name,side,x,y,h:Math.round(h*10)/10,r:1200,runways:[rw]};L.places.push(P);
  const face=((heading+270)%360+360)%360;   /* the buildings' fronts towards the runway, which is on their left */
  const put=(kind,d,s,hd,scale)=>L.objects.push({kind,x:side_(d,s)[0],y:side_(d,s)[1],heading:Math.round(((hd==null?face:hd)%360+360)%360),scale:scale||1,place:id});
  put('hangar-steel',-260,200);put('hangar-steel',-195,200);put('hangar-wood',-110,192);
  put('control-tower',160,120);put('fuel-tank',300,200);put('fuel-tank',318,214);
  for(let k=0;k<6;k++)put('nissen',-420-k*16,175);
  put('hangar-canvas',430,190);put('hangar-canvas',460,190);
  put('windsock',-650,70,0);
  for(const [d,s] of [[-640,-140],[640,-140],[-640,150],[700,140]])put('gun-pit',d,s,heading);
  L.objects.push(...G.trees(land,{line:[side_(-700,265),side_(700,265)],n:40,seed:id.length*31,kind:'tree-poplar'}).map(t=>Object.assign(t,{place:id})));
  /* parked aircraft stand by the hangars: the game puts its own planes there; here a place for them */
  L.points.push({kind:'dispersal',id:id+'-dispersal',x:side_(-200,110)[0],y:side_(-200,110)[1],name:name+' dispersal'});
  return P;}
const ashby=airfield('ashby','Ashby Field','blue',8000,8500,70),kestrel=airfield('kestrel','Kestrel Down','red',31500,31500,250);

/* roads and a railway */
const road=(id,name,pts)=>L.lines.push({kind:'road',id,name,width:7,points:pts});
road('road-1','Ashby road',[[8000,9200],[8600,14000],[9800,21500],[14000,23500],[18800,25200]]);
road('road-2','Kestrel road',[[18800,25200],[23500,27500],[28000,30500],[31500,31500]]);
road('road-3','Wendham road',[[18800,25200],[21500,19500],[27200,13400],[18000,9800],[8000,8500]]);
L.lines.push({kind:'rail',id:'rail',name:'The railway',width:4,points:[[0,19000],[9800,21000],[18600,24800],[26000,24000],[40000,22500]]});

/* the villages: the ground eased flat, a village green, houses and shops along the roads through it, a church in the
   middle, lanes off the roads with cottages, farms with barns and orchards further out (levels/landgen.js village) */
function town(id,name,x,y,r,seed,n){G.flatten(land,{x,y,r:r*.5},{margin:r*.8});G.paint(land,{x,y,r:r*.18},'town');
  const keep=(hx,hy)=>G.distToLine(river,hx,hy)>130;
  const hs=G.village(land,{x,y,r,seed,n,keep,place:id,roads:L.lines.filter(l=>l.kind==='road').map(l=>l.points),clear:L.lines.filter(l=>l.kind==='rail').map(l=>l.points)});L.objects.push(...hs);
  hs.lanes.forEach((pts,k)=>L.lines.push({kind:'lane',id:id+'-lane-'+(k+1),name:name+' lane',width:4.5,points:pts}));
  L.places.push({kind:'town',id,name,x,y,r});return hs.filter(o=>!/^tree-/.test(o.kind)).length;}
const towns=[['millbrook','Millbrook',18800,25200,650,11,70],['hollin','Hollin',9800,21500,480,12,45],['wendham','Wendham',27200,13400,560,13,55]].map(t=>({id:t[0],n:town(...t)}));

/* streams: from springs on the high ground down the steepest way to the river, each ending where it meets the river
   or another stream; and a canal along the valley floor east of the river, from Millbrook's reach down to Wendham's.
   A river line is cut into the land; a stream's or the canal's is narrow, and the game lets its bed into the ground
   where it is drawn near (world/country.js, flight/country.js), so the land here is left as it is */
const rv=L.lines[0].points,streams=[];
{/* the way water runs: the land's hollows filled (a priority flood from the river and the map's edges), so a stream
     always finds its way down; each corner's next corner downhill on the filled land */
  const N=SIZE+1,F=Float32Array.from(land.heights),seen=new Uint8Array(N*N),down=new Int32Array(N*N).fill(-1),heap=[];
  const push=(k)=>{heap.push(k);let i=heap.length-1;while(i){const p=(i-1)>>1;if(F[heap[p]]<=F[heap[i]])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&F[heap[l]]<F[heap[m]])m=l;if(r<heap.length&&F[heap[r]]<F[heap[m]])m=r;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return top;};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i;if(i===0||j===0||i===N-1||j===N-1||land.heights[k]<land.water+.5||G.distToLine(rv,i*CELL,j*CELL)<CELL){seen[k]=1;push(k);}}
  while(heap.length){const k=pop(),i=k%N,j=(k-i)/N;for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>=N||b>=N)continue;const q=b*N+a;if(seen[q])continue;seen[q]=1;
      if(F[q]<=F[k])F[q]=F[k]+.01;down[q]=k;push(q);}}
  const R=G.rng(SEED+77),cand=[];for(let y=2000;y<38000;y+=2600)for(let x=2000;x<38000;x+=2600){const px=x+(R()-.5)*1800,py=y+(R()-.5)*1800,h=hAt(px,py);
    if(h>140&&G.distToLine(rv,px,py)>3000&&!L.places.some(p=>Math.hypot(p.x-px,p.y-py)<(p.r||300)+900))cand.push([h,px,py]);}
  cand.sort((a,b)=>b[0]-a[0]);
  const near=(x,y,m)=>{for(const st of streams)if(G.distToLine(st,x,y)<m)return true;return false;};
  for(const [,sx,sy] of cand){if(streams.length>=5)break;if(near(sx,sy,3500))continue;
    let k=Math.round(sy/CELL)*N+Math.round(sx/CELL);const pts=[];let ok=false,bad=false;
    while(k>=0){const i=k%N,j=(k-i)/N,x=i*CELL,y=j*CELL;pts.push([x,y]);
      if(L.places.some(p=>p.kind!=='bridge'&&Math.hypot(p.x-x,p.y-y)<(p.r||300)*.8)){bad=true;break;}
      if(G.distToLine(rv,x,y)<CELL*1.2){ok=true;break;}if(streams.length&&pts.length>8&&near(x,y,300)){/* it joins the other: the last step to it */let bp=null,bd=1e9;for(const st of streams)for(const q of st){const d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;bp=q;}}pts.push([bp[0],bp[1]]);ok=true;break;}if(i===0||j===0||i===N-1||j===N-1)break;k=down[k];}
    const len=pts.length*CELL;if(!ok||bad||len<3500)continue;
    /* smoothed, and a little wander: the corners' steps are 100 m */
    const sm=G.smooth(pts.filter((p,i)=>i%3===0||i===pts.length-1),60).filter((p,i,a)=>i%2===0||i===a.length-1).map((p,i,a)=>i===0||i===a.length-1?p:[p[0]+(R()-.5)*25,p[1]+(R()-.5)*25]);streams.push(sm);}
  const names=['Ash Brook','Mill Beck','Holt Brook','Kesting Water','Thornby Brook','Lark Beck'];
  streams.forEach((st,k)=>L.lines.push({kind:'stream',id:'stream-'+(k+1),name:names[k]||'Stream '+(k+1),width:5+(k%3),points:st.map(p=>[Math.round(p[0]),Math.round(p[1])])}));}
/* the canal: the river's course from Millbrook's reach to Wendham's, 800 m to its east, kept off the towns */
{const d=[0];for(let k=1;k<rv.length;k++)d.push(d[k-1]+Math.hypot(rv[k][0]-rv[k-1][0],rv[k][1]-rv[k-1][1]));const pts=[];
  for(let k=0;k<rv.length;k++){const [x,y]=rv[k];if(y>24300||y<14200)continue;const a=rv[Math.max(0,k-3)],b=rv[Math.min(rv.length-1,k+3)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;
    /* the river runs south-east here: its left bank is the east */
    const px=x-dy/l*800,py=y+dx/l*800;if(L.places.some(p=>p.kind==='town'&&Math.hypot(p.x-px,p.y-py)<p.r+150))continue;pts.push([Math.round(px),Math.round(py)]);}
  const sm=pts.filter((p,i)=>i%3===0||i===pts.length-1);if(sm.length>2)L.lines.push({kind:'canal',id:'canal',name:'The Wend Navigation',width:12,locks:3,points:sm});}

/* bridges where the roads and the railway cross the river: on the ways' smooth courses, as they are drawn */
function cross(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(!den)return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+r[0]*t,a[1]+r[1]*t,Math.atan2(r[0],r[1])*180/Math.PI]:null;}
let nb=0;for(const l of L.lines.filter(l=>l.kind==='road'||l.kind==='rail')){const lp=G.smooth(l.points,120);for(let i=0;i+1<lp.length;i++)for(let k=0;k+1<rv.length;k++){const c=cross(lp[i],lp[i+1],rv[k],rv[k+1]);
  if(c){nb++;const id='bridge-'+nb;L.places.push({kind:'bridge',id,name:(l.kind==='rail'?'Rail bridge ':'Bridge ')+nb,x:Math.round(c[0]),y:Math.round(c[1]),heading:Math.round((c[2]+360)%360),length:170,width:l.kind==='rail'?6:9,line:l.id});}}}

/* a target: the fuel depot outside Wendham */
L.places.push({kind:'target',id:'depot',name:'Wendham depot',x:28300,y:12600,r:150});
for(let k=0;k<6;k++)L.objects.push({kind:'fuel-tank',x:28240+(k%3)*45,y:12560+Math.floor(k/3)*50,heading:0,scale:1.3,place:'depot'});
L.objects.push({kind:'barn',x:28260,y:12700,heading:90,scale:1,place:'depot'},{kind:'nissen',x:28370,y:12520,heading:0,place:'depot'},{kind:'gun-pit',x:28150,y:12500,heading:200,place:'depot'},{kind:'gun-pit',x:28450,y:12720,heading:20,place:'depot'});
G.paint(land,{x:28300,y:12620,r:160},'concrete');

/* copses, and rows of poplars along the roads near the towns, by hand */
let ts=100;for(const [x,y,r,n] of [[12000,12000,90,30],[15000,20000,70,22],[24000,22000,120,40],[20000,15000,80,26],[30000,26000,100,30],[6000,15000,90,28]])L.objects.push(...G.trees(land,{x,y,r,n,seed:ts++,kind:['tree-oak','tree-oak','tree-beech']}));
L.objects.push(...G.trees(land,{line:[[8150,10200],[8600,13600]],n:30,seed:ts++,kind:'tree-poplar'}),...G.trees(land,{line:[[23700,27560],[27600,30360]],n:40,seed:ts++,kind:'tree-poplar'}));
/* made when drawn, from these seeds and the land types (levels/landgen.js): the woods, thick at their edges and thinner
   inside; hedges along the field edges with a tree in them here and there; lone trees in the meadows */
L.scatter.push({kind:'woods',on:'forest',seed:SEED+1,edge:1/60,inside:1/260,trees:{'tree-oak':4,'tree-beech':3,'tree-pine':2}},
  {kind:'hedges',on:'fields',seed:SEED+3,gap:.12,trees:.07},{kind:'tree',on:'grass',per_cell:.25,seed:SEED+2});

/* named points and areas for missions */
L.points.push({kind:'nav',id:'west-gate',name:'West gate',x:6000,y:26000},{kind:'nav',id:'east-gate',name:'East gate',x:30000,y:20000},
  {kind:'nav',id:'ridge',name:'The ridge',x:24000,y:34000},{kind:'nav',id:'south-point',name:'South point',x:16000,y:5000});
L.areas.push({kind:'sector',id:'home',name:'Our side',x:12000,y:12000,r:12000,side:'blue'},{kind:'sector',id:'theirs',name:'Their side',x:30000,y:30000,r:10000,side:'red'},
  {kind:'zone',id:'flak-wendham',name:'Guns at Wendham',x:28300,y:12600,r:1800});

/* the front: a line across the Vale between the two sides, moved by the campaign date as the real Western Front moved
   (levels/front.js, docs/LEVEL-FORMAT.md). Our own scaling: the Vale is 40 km across, so tens of kilometres at the real
   front are a few kilometres here. by: metres the line stands toward their side (our gain); negative, toward ours. */
L.front={sides:['blue','red'],name:'The line',points:[[40500,1500],[35000,7400],[30000,12100],[26000,16300],[21000,21200],[16500,25300],[12000,30100],[7000,34800],[1500,40500]],
  shifts:[{from:'1914-10',by:0,name:'Dug in'},{from:'1916-07',by:500,name:'The summer battles'},{from:'1916-11',by:1200,name:'After the autumn battles'},
    {from:'1917-03',by:3500,name:'Their withdrawal'},{from:'1917-06',by:4000,name:'The ridge taken'},{from:'1917-11',by:4500,name:'The autumn of 1917'},
    {from:'1918-04',by:-3000,name:'Their spring offensive'},{from:'1918-06',by:-4200,name:'Their offensive at its height'},{from:'1918-08',by:-2000,name:'Our counter-attack'},
    {from:'1918-09',by:2500,name:'The advance'},{from:'1918-11',by:7000,name:'The Armistice'}]};

const bad=LV.validate(L);if(bad.length){console.error(bad.join('\n'));process.exit(1);}
const out=path.join(__dirname,'..','skies','levels','vale.json');fs.mkdirSync(path.dirname(out),{recursive:true});
const text=LV.stringify(L,{space:1});fs.writeFileSync(out,text);
console.log('wrote '+out+': '+Math.round(text.length/1024)+' KB, '+L.objects.length+' objects (buildings in '+towns.map(t=>t.id+' '+t.n).join(', ')+'), '+nb+' bridges, '+L.lines.filter(l=>l.kind==='stream').length+' streams and a canal; airfields at '+ashby.h+' and '+kestrel.h+' m');
