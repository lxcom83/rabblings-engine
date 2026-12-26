/* Makes Rabblings Skies' first level, skies/levels/vale.json: the land from the generator's seed (levels/landgen.js), then
   the river, the airfields, the towns, the roads and the rest set down by hand here. Our own made-up country.
     node tools/make-skies-level.js      (writes the file; the same every time) */
const fs=require('fs'),path=require('path'),LV=require('../levels/level.js'),G=require('../levels/landgen.js');
const SEED=4417,SIZE=400,CELL=100;   /* 40 by 40 km, a cell every 100 m */
const land=G.generate({seed:SEED,size:[SIZE,SIZE],cell:CELL,water:0,height:420,hills:9000,roughness:.55,forest:.45,fields:.55});
/* the land eases down to an even height at the map's edges, so the plain country beyond meets it without a cliff */
const EDGE=70;for(let j=0;j<=SIZE;j++)for(let i=0;i<=SIZE;i++){const d=Math.min(i,j,SIZE-i,SIZE-j)*CELL,t=Math.min(1,d/3000),k=t*t*(3-2*t),q=j*(SIZE+1)+i;land.heights[q]=EDGE+(land.heights[q]-EDGE)*k;}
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

/* bridges where the roads and the railway cross the river */
function cross(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(!den)return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den,u=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/den;return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+r[0]*t,a[1]+r[1]*t,Math.atan2(r[0],r[1])*180/Math.PI]:null;}
let nb=0;for(const l of L.lines.filter(l=>l.kind==='road'||l.kind==='rail'))for(let i=0;i+1<l.points.length;i++)for(let k=0;k+1<river.length;k++){const c=cross(l.points[i],l.points[i+1],river[k],river[k+1]);
  if(c){nb++;const id='bridge-'+nb;L.places.push({kind:'bridge',id,name:(l.kind==='rail'?'Rail bridge ':'Bridge ')+nb,x:Math.round(c[0]),y:Math.round(c[1]),heading:Math.round((c[2]+360)%360),length:170,width:l.kind==='rail'?6:9,line:l.id});}}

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
console.log('wrote '+out+': '+Math.round(text.length/1024)+' KB, '+L.objects.length+' objects (buildings in '+towns.map(t=>t.id+' '+t.n).join(', ')+'), '+nb+' bridges; airfields at '+ashby.h+' and '+kestrel.h+' m');
