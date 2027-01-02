/* Rabblings engine: MechWarrior 2, the cockpit's instruments, drawn on a 640x400 picture laid over the view. Our own code.
   The dials' shapes, the lettering and the sixteen fixed colours come from the player's MW2.PRJ; where they stand was
   measured from the original in DOSBox (game). MWHUD.create(canvas, prj, pal) -> {draw(sim, state), text, colour} */
(function(root){
'use strict';
const F=root.MW2,W=640,H=400,RAD=Math.PI/180;
const LENS=2/3,C={fan:1,gold:2,blue:6,bright:7,dark:8,red:10,hot:11,shade:12,dim:13,green:14,lime:15,white:254,amber:3};const SIDES=[C.green,C.red,C.blue];
/* the picture of a mech's damage goes by the first letters of its model (game) */
const DAMAGE=n=>{n=String(n||'').toLowerCase();return n==='warhawk'?'WARKDMG':n.slice(0,4).toUpperCase()+'DMG';};
function create(canvas,prj,pal){canvas.width=W;canvas.height=H;const g=canvas.getContext('2d');g.imageSmoothingEnabled=false;
  const colour=i=>'rgb('+pal[i*3]+','+pal[i*3+1]+','+pal[i*3+2]+')';let font=null;for(const n of ['BASE6X7'])if(!font&&prj.get('FONT',n))try{font=F.readFont(prj.get('FONT',n));}catch(e){}
  const glyphs=new Map(),shapes=new Map();
  function sheet(c){if(glyphs.has(c))return glyphs.get(c);const list=font.chars.map(ch=>{if(!ch.w)return null;const k=document.createElement('canvas');k.width=ch.w;k.height=font.h;const x=k.getContext('2d'),d=x.createImageData(ch.w,font.h);for(let i=0;i<ch.px.length;i++)if(ch.px[i]!==font.clear){d.data[i*4]=pal[c*3];d.data[i*4+1]=pal[c*3+1];d.data[i*4+2]=pal[c*3+2];d.data[i*4+3]=255;}x.putImageData(d,0,0);return k;});glyphs.set(c,list);return list;}
  const size=t=>{let w=0;if(font)for(const ch of String(t)){const q=font.chars[ch.charCodeAt(0)];if(q)w+=q.w*2;}return w;};
  function text(t,x,y,c,wide){t=String(t);const end=wide?x+wide:Infinity;if(!font){g.fillStyle=colour(c);g.font='12px monospace';g.fillText(t,x,y+11);return;}for(const k of [...t]){const n=k.charCodeAt(0),q=font.chars[n];if(!q)continue;if(x+q.w*2>end)return;const s=sheet(c)[n];if(s)g.drawImage(s,Math.round(x),Math.round(y),q.w*2,font.h*2);x+=q.w*2;}}
  function shape(name,tint){const key=name+':'+(tint||'');if(shapes.has(key))return shapes.get(key);let out=null;const b=prj.get('SHP',name);if(b)try{const s=F.readShapes(b)[0];if(s&&s.w){const k=document.createElement('canvas');k.width=s.w;k.height=s.h;const x=k.getContext('2d'),d=x.createImageData(s.w,s.h);for(let i=0;i<s.px.length;i++){if(!s.on[i]||!s.px[i])continue;const c=tint||s.px[i];d.data[i*4]=pal[c*3];d.data[i*4+1]=pal[c*3+1];d.data[i*4+2]=pal[c*3+2];d.data[i*4+3]=255;}x.putImageData(d,0,0);out={k,x:s.x,y:s.y,w:s.w,h:s.h,px:s.px};}}catch(e){}shapes.set(key,out);return out;}
  const put=(name,x,y,tint)=>{const s=shape(name,tint);if(s)g.drawImage(s.k,Math.round(x+s.x*2),Math.round(y+s.y*2),s.w*2,s.h*2);return s;};
  const box=(x,y,w,h,c)=>{g.strokeStyle=colour(c);g.lineWidth=2;g.strokeRect(x+1,y+1,w-2,h-2);};
  /* a bar is a rod: its colour, the brighter one after it, its colour again and the darker one before it, two lines each (game) */
  const rod=(x,y,w,c)=>[0,1,0,-1].forEach((d,i)=>{g.fillStyle=colour(c+d);g.fillRect(x,y+i*2,w,2);});
  const bar=(x,y,w,part,lit,rest)=>{const n=Math.round(w*Math.max(0,Math.min(1,part)));if(n<w)rod(x+n,y,w-n,rest);if(n)rod(x,y,n,lit);};
  /* the damage picture: each closed part of the outline is one section, found by where it lies in the picture */
  const parts=new Map();
  function damage(name){if(parts.has(name))return parts.get(name);const s=shape(name);let out=null;if(s){const n=s.w*s.h,id=new Int8Array(n).fill(-1),seen=new Uint8Array(n);
      const where=(x,y)=>{const u=x/s.w,v=y/s.h;if(v>.62)return u<.5?7:6;if(u<.2)return 5;if(u>.8)return 4;if(v<.2&&u>.36&&u<.64)return 0;return u<.4?3:u>.6?1:2;};
      for(let i=0;i<n;i++){if(seen[i]||s.px[i])continue;const q=[i],all=[];seen[i]=1;let edge=false,sx=0,sy=0;while(q.length){const k=q.pop(),x=k%s.w,y=k/s.w|0;all.push(k);sx+=x;sy+=y;if(!x||!y||x===s.w-1||y===s.h-1)edge=true;for(const m of [x?k-1:-1,x<s.w-1?k+1:-1,k-s.w,k+s.w])if(m>=0&&m<n&&!seen[m]&&!s.px[m]){seen[m]=1;q.push(m);}}
        if(!edge&&all.length>6){const w=where(sx/all.length,sy/all.length);for(const k of all)id[k]=w;}}out={s,id};}
    parts.set(name,out);return out;}
  const state=q=>{if(q.lost||!q.present)return -1;const a=q.armourMax?q.armour/q.armourMax:1;if(q.internal<q.internalMax)return C.hot;return a>.66?0:a>.33?C.gold:C.red;};
  function drawDamage(u,x,y){const d=damage(DAMAGE(u.g.chassisName));if(!d){u.sections.forEach((q,i)=>{const c=state(q);g.fillStyle=colour(c<0?C.dark:c||C.blue);g.fillRect(x+i*12,y+40-36*(q.armourMax?q.armour/q.armourMax:0),8,4+36*(q.armourMax?q.armour/q.armourMax:0));});return;}
    x=(x+51-d.s.w)&~1;y=(y+32-d.s.h)&~1;for(let i=0;i<d.id.length;i++){const px=i%d.s.w,py=i/d.s.w|0;let c=d.s.px[i]?C.blue:0;if(d.id[i]>=0){const q=u.sections[d.id[i]];c=q.lost?(py%2?C.dark:0):Math.max(0,state(q));if(c&&!q.lost&&(px+py)%2)c=0;}if(c){g.fillStyle=colour(c);g.fillRect(x+px*2,y+py*2,2,2);}}}
  /* the target in the box: its shape in lines, nearer faces hiding the farther ones, as seen level from three times its size away,
     along our bearing to it, with the lens drawn out twice (game) */
  function wire(sim,u,i){const q=sim.markOf(i);if(!q)return;const b=sim.bearing([u.x,0,u.z],q.at)*RAD,c=Math.cos(b),s=Math.sin(b),far=q.size*3,F=[];
    const add=(poly,m)=>{const mo=poly>=0&&sim.ground.model(poly);if(!mo)return;for(const bl of sim.ground.fine(mo)){const P=[];for(let k=0;k<bl.pos.length;k+=3){const x=bl.pos[k],y=bl.pos[k+1],z=bl.pos[k+2],wx=m[0]*x+m[1]*y+m[2]*z+m[3]-q.at[0],wy=m[4]*x+m[5]*y+m[6]*z+m[7]-q.at[1],wz=m[8]*x+m[9]*y+m[10]*z+m[11]-q.at[2],d=Math.max(1,far+wx*s+wz*c);P.push([72+(wx*c-wz*s)/d*104,324-wy/d*87,d]);}
        for(const f of bl.faces){const n=f.ix.length;if(n<3)continue;const v=f.ix.map(k=>P[k]);let a=0,d=0;for(let k=0;k<n;k++){const p=v[k],r=v[(k+1)%n];a+=p[0]*r[1]-r[0]*p[1];d+=p[2];}if(a<0)F.push([d/n,v]);}}};
    if(i<10000){for(const [n,m] of sim.pose(sim.units[i]))if(n)add(n.poly,m);}else{const n=q.nodes[sim.things[i-10000].dead?1:0];if(n)add(n.poly,sim.where(n));}
    F.sort((a,b)=>b[0]-a[0]);g.save();g.beginPath();g.rect(22,292,100,64);g.clip();for(const [,v] of F){g.fillStyle=colour(0);g.beginPath();v.forEach((p,k)=>k?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.fill();g.fillStyle=colour(C.bright);v.forEach((p,k)=>{const r=v[(k+1)%v.length];line(p[0],p[1],r[0],r[1]);});}g.restore();}
  /* lines in the game's own dots, two of ours wide and high */
  const dot=(x,y)=>g.fillRect(Math.floor(x/2)*2,Math.floor(y/2)*2,2,2);
  function line(x0,y0,x1,y1){const n=Math.max(1,Math.ceil(Math.max(Math.abs(x1-x0),Math.abs(y1-y0))/2));for(let i=0;i<=n;i++)dot(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);}
  function ring(cx,cy,rx,ry){const m=rx*rx/Math.hypot(rx,ry),k=ry*ry/Math.hypot(rx,ry);for(let x=-m;x<=m+1;x+=2)for(const s of [-1,1])dot(cx+x,cy+s*ry*Math.sqrt(Math.max(0,1-x*x/rx/rx)));for(let y=-k;y<=k+1;y+=2)for(const s of [-1,1])dot(cx+s*rx*Math.sqrt(Math.max(0,1-y*y/ry/ry)),cy+y);}
  const seen=v=>!v.gone&&!v.dead&&v.power!==1&&(v.g.flags==null||(v.g.flags&0x1400)!==0);
  function radar(sim,u,cx,cy,rx,ry,range,zoom){g.fillStyle=colour(C.gold);ring(cx,cy,rx,ry);
    /* the two lines are the sides of what the glass shows: they close as the lens draws out (game) */const face=u.twist,a=Math.atan(1.235/(zoom||1))/RAD,k=.967;g.fillStyle=colour(C.fan);for(const s of [-a,a])line(cx,cy,cx+Math.sin((face+s)*RAD)*rx*k,cy-Math.cos((face+s)*RAD)*ry*k);g.fillStyle=colour(C.green);g.fillRect(cx-5,cy-1,10,2);g.fillRect(cx-5,cy-3,2,2);g.fillRect(cx+3,cy-3,2,2);
    const at=(x,z)=>{const d=Math.hypot(x-u.x,z-u.z)/range,b=(sim.bearing([u.x,0,u.z],[x,0,z])-u.heading)*RAD;return d>1?null:[cx+Math.sin(b)*d*rx,cy-Math.cos(b)*d*ry];};
    const inn=([x,y])=>[Math.floor(x/2)*2,Math.floor(y/2)*2],mark=(n,p)=>put(n,...inn(p)),rim=q=>{const b=(sim.bearing([u.x,0,u.z],q)-u.heading)*RAD;return [cx+Math.sin(b)*rx,cy-Math.cos(b)*ry];};
    /* the player's places in reach, darker once he has been there (game) */
    for(const nav of sim.navs()){const p=at(nav.pos[0],nav.pos[2]);if(p)mark(nav.been?'RRNP':'RNP',p);}
    /* what the lists of targets hold is on the radar: scenery marked so in the colour of its side, and no mech whose reactor is off (game) */
    sim.world.targets.forEach((t,i)=>{if(!(t.flags&0x1400)||sim.things[i].dead)return;const s=sim.spot(i),p=s&&at(s[0],s[2]);if(p)mark('RGP'+'FEN'[sim.sideOf(10000+i)],p);});
    for(const v of sim.units){if(v===u||!seen(v))continue;const p=at(v.x,v.z);if(p)mark('RGP'+'FEN'[sim.sideOf(v.i)],p);}
    /* the chosen one: a cross, a square when no list holds it, and a bigger mark on the rim while it is farther off (game) */
    const nav=sim.navs()[u.nav],q=u.target>=0?sim.markOf(u.target):null;
    if(q){const p=at(q.at[0],q.at[2]),f='FEN'[sim.sideOf(u.target)];mark((p?q.flags&0x1400?'RTGTGP':'RTGTGT':'RTGTOF')+f,p||rim(q.at));}
    else if(nav){const p=at(nav.pos[0],nav.pos[2]);mark(p?nav.been?'RRTGTNP':'RTGTNP':'RTGTOFF',p||rim(nav.pos));}}
  /* the satellite map lies over the land seen from above: north at the top, the field of view as two lines to the edge, dots for
     everyone and crosses for the named places (game) */
  function map(sim,u,st){const k=200*LENS*2/st.mapHigh,at=(x,z)=>[320+(x-u.x)*k*1.2,200-(z-u.z)*k],into=p=>p[0]>2&&p[0]<638&&p[1]>2&&p[1]<398;
    g.fillStyle=colour(C.fan);for(const s of [-1,1]){const a=(u.heading+u.twist)*RAD+s*Math.PI/4,dx=Math.sin(a)*1.2,dy=-Math.cos(a),n=Math.min(320/Math.max(1e-6,Math.abs(dx)),200/Math.max(1e-6,Math.abs(dy)));line(320,200,320+dx*n,200+dy*n);}
    const mark=(p,c)=>{g.fillStyle=colour(c);g.fillRect(p[0]-1,p[1]-1,2,2);};
    for(const nav of sim.navs()){const p=at(nav.pos[0],nav.pos[2]);if(into(p))put(nav.been?'RRNP':'RNP',Math.floor(p[0]/2)*2,Math.floor(p[1]/2)*2);}
    /* everyone is there as his own mech seen from above, in the colour of his side; a dot keeps the smallest in sight (ours) */
    for(const v of sim.units){if(!seen(v)&&v!==u)continue;const p=at(v.x,v.z);if(into(p))mark(p,SIDES[sim.sideOf(v.i)]);}}
  /* where the chosen one stands to us: how far, how far aside of the legs and of the aim, and how far above the aim */
  function bearings(sim,u,p){const dx=p[0]-u.x,dz=p[2]-u.z,far=Math.hypot(dx,dz),b=sim.bearing([u.x,0,u.z],p)-u.heading;return {far,legs:sim.wrap(b),aim:sim.wrap(b-u.twist),up:Math.atan2(p[1]-u.y-u.B.hipY,far)/RAD-u.tilt};}
  /* which sight (game): a broken ring when the chosen weapon is gone, empty, leaving or loading, or there is none; for weapons that follow their target one for each
     stage of the lock; for all others a second one while the target is within reach and within three degrees of the aim */
  function sight(sim,u,a){const w=u.weapons[u.chain];if(!w||w.out||w.shots===0||w.left>0||w.ready>sim.time)return 'RCLINOP';const R=w.rule;if(R.lock)return u.target<0||!(u.lock>0)?'RCLNOLK':u.lock>=sim.rules.weapons_rules.lock_ticks?'RCLGLOC':'RCLPLOC';
    const on=a&&u.target>=0&&a.far>(R.arc||0)&&a.far<R.range&&Math.abs(a.up)<3&&Math.abs(a.aim)<3;/* unguided missiles have a pair of their own */return R.shot===3?on?'RCLLOCK':'RCLNOLK':on?'RCLTGT':'RETICLE';}
  /* the arrows round the compass and beside the height scale that lead to the chosen one (game) */
  function leads(sim,u,a,nav,low){const side=Math.trunc(nav?a.legs:a.aim),up=a.up;if(up>-3)put('CRTUP',320,20);if(up<3)put('CRTDOWN',320,52);
    g.save();g.beginPath();g.rect(230,22,182,40);g.clip();if(side)put('CMPMKR1',320+side*2,30);else{put('CMPMKR2',320,30);put('CMPMKR4',320,30);}g.restore();
    if(side>-3){put('CRTRGHT',416,34);if(side>90)put('CRTRGHT',418,34);}if(side<3){put('CRTLFT',224,34);if(side<-90)put('CRTLFT',222,34);}
    const y=Math.floor((186+(u.y-low)/100*4)/2)*2;if(y<148)put('CRTUP',66,148);else if(y>224)put('CRTDOWN',66,224);else put('CRTLFT',62,y);}
  /* the frame round the chosen one in the picture, as wide as it is big; a cross at the edge while it is out of sight (game) */
  function framed(sim,st,q,side){const f='FEN'[side],p=st.project(q.at);if(!p[3]){put('TGTOFF'+f,...edge(p));return;}
    const s=Math.min(q.half?160:1e4,320*q.size*(q.half?.5:1)/p[2]);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([i,j],k)=>put('TGTGP'+(k+1)+(side?f:''),p[0]+i*s,p[1]+j*s));}
  const edge=p=>{const x=p[0]-320,y=p[1]-200,k=Math.min(320/Math.max(1e-6,Math.abs(x)),200/Math.max(1e-6,Math.abs(y)));return [320+x*k,200+y*k];};
  const metres=d=>{d=Math.floor(d/100);return d>1000?(d/1000).toFixed(2)+'k':String(d).padStart(3)+'m';};
  function draw(sim,st){const u=sim.player;g.clearRect(0,0,W,H);if(!u)return;/* how fast he really goes, falling and jumping too: the longest of the three ways and a quarter of the others (game) */const way=[u.vx,u.vy,u.vz].map(v=>Math.abs(v||0)).sort((a,b)=>b-a),kph=Math.round((way[0]+(way[1]+way[2])/4)*65536/10002*1.5);
    /* the reactor stops: in one second the radar shrinks into its middle, the target box closes to a line and the line to nothing; it starts: the same backwards (game: measured) */
    const open=u.dead?1:u.power===1?1-(sim.time-(u.turned||0))/182:u.power===2&&u.startedAt?(sim.time-u.startedAt)/182:1,part=Math.max(0,Math.min(1,open));
    const small=()=>{if(st.radar===2)map(sim,u,st);else if(st.radar&&part>.03)radar(sim,u,...(st.radar===3?[320,200,236*part,196*part]:[91,73,76*part,64*part]),st.range);if(!part)return;const w=104*Math.min(1,part*2),h=Math.max(2,68*(part*2-1)),x=Math.round((72-w/2)/2)*2,y=Math.round((324-h/2)/2)*2;g.fillStyle=colour(0);g.fillRect(x,y,w,h);box(x,y,w,h,C.dark);};
    if(u.power===1&&!u.dead){if(!st.bare)small();menu(sim,st);messages(st);return;}
    if(st.bare){menu(sim,st);messages(st);return;}
    /* starting up: radar, an empty target box and the weapons' names; at the start of a mission those come one place of ten after another (game: measured) */
    if(u.power===2&&!u.dead){const rows=[0,0],lit=u.startedAt?9:Math.floor((sim.time-440)/30);for(const w of u.weapons){const r=w.column||0,k=rows[r]++;if(k>8)continue;if((r?9-Math.min(k,4):Math.min(k,4))<=lit)text(w.rule.name,r?538:430,32+k*20,w.out?C.dark:C.green);}
      small();menu(sim,st);messages(st);return;}
    /* a broken instrument comes and goes (which one an arm or sensor hit takes is drawn by lot: ours) */
    const works=i=>!(u.broken&&u.broken[i])||Math.sin(performance.now()/90+i*2)*Math.sin(performance.now()/410+i)>.55;
    /* compass: numbers in tens of degrees, growing to the left; it follows the legs, and the bar over it shows how far the body is twisted (game) */
    const h=(u.heading%360+360)%360,x0=230,x1=412;g.save();g.beginPath();g.rect(x0,28,x1-x0,28);g.clip();const strip=shape('COMPASS');
    if(strip&&works(1)){for(const k of [-1,0,1])g.drawImage(strip.k,Math.round(320-710+h*2+k*720),30,strip.w*2,strip.h*2);}g.restore();g.fillStyle=colour(C.green);g.fillRect(320,26,2,4);g.fillRect(320,42,2,2);
    if(Math.abs(u.twist)>.5){const w=Math.min(88,Math.abs(u.twist)*2);g.fillStyle=colour(C.green);g.fillRect(u.twist<0?321-w:321,26,w,2);}
    const nav=u.target<0?sim.navs()[u.nav]:null,mark=u.target>=0?sim.markOf(u.target):null,lead=mark||nav?bearings(sim,u,mark?mark.at:nav.pos):null;
    if(lead)leads(sim,u,lead,!!nav,mark?mark.low:nav.pos[1]);
    /* the height in metres (game) */
    g.save();g.beginPath();g.rect(8,148,54,76);g.clip();const high=u.y/100;for(let d=Math.floor(high/5)*5-15;d<=high+20;d+=5){const y=186-(d-high)*4;if(y<140||y>230||d>200)continue;g.fillStyle=colour(C.green);g.fillRect(38,y,12,2);g.fillRect(38,y+10,6,2);text(d,36-size(d),y-5,C.green);}/* over 200 m it only says so (game) */if(high>202)text('>200',36-size('>200'),181,C.green);g.restore();g.fillStyle=colour(C.lime);g.fillRect(50,186,6,2);g.fillStyle=colour(C.blue);g.fillRect(56,186,6,2);
    /* weapons: what sits on the left and in the middle, then what sits on the right (game: seen on the Nova) */
    let rows=[0,0];if(!st.hide.weapons&&works(2))u.weapons.forEach((w,i)=>{const right=w.column||0,x=right?544:436,y=32+rows[right]++*20;if(rows[right]>8)return;/* gone or empty dark, loading red, ready in the colour of its group: green, white, gold (game) */const off=w.out||w.shots===0,wait=w.ready>sim.time&&!w.left/* not yet while its salvo leaves (game) */,c=off?C.dark:wait?C.hot:[C.green,C.white,C.amber][st.groups[i]-1]||C.green;text(w.rule.name+(w.shots>=0?' '+w.shots:''),x,y,c,100/* a sign that would leave its column is left out (game) */);if(u.chain===i)box(x-8,y-2,104,16,c);});
    /* radar, target, heat, jets, damage, throttle */
    if(!works(0))g.fillRect(0,0,0,0);else if(st.radar===2)map(sim,u,st);else if(st.radar)radar(sim,u,...(st.radar===3?[320,200,236,196]:[91,73,76,64]),st.range,st.zoom);if(st.radar===2){text('Range: '+(st.mapHigh/100).toFixed(1)+'m',6,4,C.green);text('Bearing: '+((u.heading%360+360)%360).toFixed(1),6,20,C.green);}else if(st.radar)text('R: '+(st.range<1e5?(st.range/100).toFixed(1)+'m':(st.range/1e5).toFixed(1)+'km'),...(st.radar===3?[122,52]:[12,14]),C.green);
    /* the box of the target: its shape or the sign of a place, its name in the colour of its side, how far it is; for a while what an
       inspection told (game) */
    if(st.tgt){if(mark&&st.tgt===2)g.clearRect(20,290,104,68);else{g.fillStyle=colour(0);g.fillRect(20,290,104,68);}box(20,290,104,68,C.dark);}
    if(lead&&st.tgt&&works(3)){const t=u.target,side=mark?sim.sideOf(t):0;if(mark){if(st.tgt===1)wire(sim,u,t);}else put(nav.been?'VTGT_NR':'VTGT_NP',70,322);
      const told=st.told&&st.told.till>sim.time&&st.told.i===t?st.told.text:null;text(told||(mark?sim.nameOf(t):nav.name||'Nav Point'),22,365,mark?SIDES[side]:nav.been?C.fan:C.gold);text(metres(lead.far),22,379,C.green);}
    if(lead&&st.radar!==2&&st.project){if(mark)framed(sim,st,mark,sim.sideOf(u.target));else{const p=st.project(nav.pos);p[3]?put('TGTNP',p[0],p[1]):put('TGTOFFF',...edge(p));}}
    if(u.auto2)text('AUTOPILOT',111,379,C.green);
    /* gold comes in from both ends until it meets at half; from there red spreads from the middle (game) */
    {const h=Math.max(0,Math.min(55,Math.floor(u.heat*.55))),hot=h>=27,e=hot?55-h:h;if(h<=0||h>=55)rod(220,356,110,hot?C.red:C.blue);else{rod(220,356,112,hot?C.red:C.blue);rod(220,356,e*2+2,C.gold);rod(330-e*2,356,e*2+2,C.gold);}}text('Heat',220,368,C.green);
    /* only what makes him hotter shows: gold over blue up to three quarters of a point in one picture, then red over gold; twenty pictures a second (ours) */
    {const v=u.rate*sim.TICK/20/.75;bar(340,356,70,v>1?v-1:v,v>1?C.red:C.gold,v>1?C.gold:C.blue);}text('dH/dT',340,368,C.green);
    if(u.mek.jump){bar(420,356,70,u.fuel/sim.rules.move.jet_ticks,C.green,C.red);text('Jets',420,368,C.green);}
    if(st.mfd>=1&&st.mfd<=3){if(st.mfd===1&&!st.shot){g.fillStyle=colour(0);g.fillRect(516,290,104,68);}else g.clearRect(516,290,104,68);box(516,290,104,68,C.blue);put(['','VP_WPN','VP_DWN','VP_RER'][st.mfd],570,294);}else if(st.mfd&&works(5)){if(st.mfd===5)htal(u);else drawDamage(u,517,292);}
    text((u.speed<0?-kph:kph)+' kph',550,376,u.speed<0?C.blue:C.green);box(624,278,12,114,C.red);const f=u.goal,back=u.back;{const a=back?350:350-Math.round(36*f)*2,h=back?Math.round(-19*f)*2+2:Math.round(36*f)*2+4;[0,1,0,-1].forEach((d,k)=>{g.fillStyle=colour((back?C.blue:C.green)+d);g.fillRect(626+k*2,a,2,h);});};
    if(!st.outside&&st.radar!==2){const L=st.look||{pan:0,nod:0},Z=267*(L.pan||L.nod?st.zoom:1),x=320-Math.tan(L.pan*RAD)*Z,y=198-Math.tan((u.tilt-L.nod)*RAD)*Z;if(x>0&&x<640&&y>0&&y<400)put(sight(sim,u,lead),x,y);}if(u.masc)text('MASC',555,388,C.gold);if(st.goals)goals(sim);menu(sim,st);messages(st);}
  /* the armour as hanging rods, a dot for every six points of it: head, torso (each with its back beside it), arms, legs (game);
     a rod of structure in blue takes the place of armour that is gone (ours) */
  function htal(u){const Q=u.sections,rod=(x,wide,n,c)=>{for(let k=0;k<wide;k++){g.fillStyle=colour(c+[0,1,0,-1][k]);g.fillRect(x+k*2,312,2,Math.ceil(n/6)*2);}},shade=q=>q.armour/q.armourMax>.66?C.green:q.armour/q.armourMax>.33?C.gold:C.red,
      bar=(x,wide,q)=>{if(q.lost||!q.present)return;if(q.armour>0)rod(x,wide,q.armour,shade(q));else rod(x,wide,q.internal,C.blue);};
    [['H',529],['T',549],['A',577],['L',600]].forEach(([t,x])=>text(t,x,295,C.blue));bar(530,4,Q[0]);
    [1,2,3].forEach((i,n)=>{const q=Q[i],x=542+n*10;bar(x,2,q);if(!q.lost&&q.rear>0){g.fillStyle=colour(C.green);const l=Math.ceil(q.rear/6)*2;g.fillRect(x+4,312,2,l);g.fillStyle=colour(C.dim);g.fillRect(x+6,312,2,l);}});
    bar(574,4,Q[4]);bar(584,4,Q[5]);bar(596,4,Q[6]);bar(606,4,Q[7]);}
  /* the objectives, as the original lists them */
  function goals(sim){const L=sim.orders.shown(),D=sim.orders.states,left=61,right=601,H=14,half=6;let y=140;
    const clock=(t,part)=>{const h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=t%60,two=n=>String(n).padStart(2,'0');return two(h)+':'+two(m)+':'+(part?s.toFixed(2).padStart(5,'0'):two(Math.floor(s)));};
    text('MISSION OBJECTIVES',left,y,C.blue);g.fillStyle=colour(C.blue);g.fillRect(left,y+15,size('MISSION OBJECTIVES'),2);y+=H+half;
    const group=rank=>{for(const e of L){if((e.rank||0)!==rank)continue;const at=left+size('Secondary: '),t=String(e.text);
      text({1:'Primary: ',2:'Secondary: ',8:'Return: '}[rank]||'Tertiary: ',left,y,C.blue);text(t.slice(0,32),at,y,C.green);if(t.length>32)text(t.slice(32),at,y+H,C.green);
      const [w,c]=e.state===D.DONE?['Successful',C.bright]:e.state===D.FAILED?['Failed',C.hot]:['In progress',C.green];text(w,right-size(w),y,c);y+=t.length>32?2*H:H;}};
    group(1);y+=half;group(2);y+=half;group(4);group(0);y+=half;group(8);y+=H+half;
    const S=sim.orders.mine;if(!S)return;const t=S.state===2?'Successful at '+clock(S.ended):S.state===3?'Failed at '+clock(S.ended):S.state===4?'Out of time at '+clock(S.ended):S.time>0?'Time Remaining: '+clock(Math.max(0,S.time-sim.time/182),1):'Elapsed Time: '+clock(sim.time/182,1);text(t,left,y,C.blue);}
  /* the original's two lists over the picture */
  function menu(sim,st){if(!st.menu)return;const sys=st.menu==='systems',x=sys?350:141,y=sys?140:126;
    const [head,L]=st.menuList();
    const w=size(head);text(head,x,y,C.green);g.fillStyle=colour(C.gold);g.fillRect(x,y+15,w,2);if(!sys&&!L.length)text('NO STAR MATES',x+34,y+18,C.green);L.push(['0','(Esc to exit)','']);L.forEach((l,i)=>{const q=y+(sys?20:18)+(i+(sys||L.length>1?0:1))*(sys?14:12);text(l[0],x+(sys?6:10),q,C.green);text(l[1],x+(sys?30:34),q,C.green);if(l[2])text(l[2],x+(sys?230:200),q,C.green);});}
  function messages(st){if(st.says){const s=put('MSGBAR',0,0);if(!s){g.fillStyle='#777';g.fillRect(0,0,W,28);}text(st.says,8,7,C.green);}if(st.foot){const s=put('MSGBAR',0,372);if(!s){g.fillStyle='#777';g.fillRect(0,372,W,28);}text(st.foot,8,379,C.green);}}
  return {draw,text,size,colour,C};}
root.MWHUD={create,DAMAGE};
})(typeof window!=='undefined'?window:globalThis);
