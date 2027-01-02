/* Entomorph: the running game without a screen: its state, worlds and the way from one to the next, the clock, the camera, sounds asked for, and
   saved games. A page (or a test) gives it the game's files and what the player presses, and steps it 71 times a second.
     const S=EntoSim.create({files, rules, host, seed})
        files(path)   -> Uint8Array, or a promise of one ('WORLDS/HOME.LIB', 'GPLS/GPL110.COD', 'ENGINE/PC.LIB' ...)
        rules         what EntoRules.build gives;  host   {play(id,vol,pan), playing(id), stop(id), music(track), voice(name), film(n)}, all may be left out
     S.start(S.newGame({name, difficulty}))   or  S.start(S.loadGame(saved))
     S.step()          one step of the clock; false when the game is over (S.over says how: 1 left, 4 dead, 5 and 6 endings)
     S.input           {keys: mask, typed: [codes], x, y, buttons}   see KEY for the mask
     S.saveGame(name)  everything a saved game holds, as plain data
   Waiting (talk, fades, loading) is done by generators, so nothing here ever blocks. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports,need=(f,n)=>node?require(f):root[n];
const F=need('./formats.js','EntoFormats'),T=need('./things.js','EntoThings'),PARTS=[T,need('./script.js','EntoScript'),need('./acts.js','EntoActs'),need('./spells.js','EntoSpells'),need('./hero.js','EntoHero')],{O,NONE,REC}=T;
const KEY={up:0x40,down:0x80,left:0x100,right:0x200,act:0x8405,slot1:0x800,slot2:0x1000,slot3:0x2000};
/* pictures the whole game shares: set number -> [file, part with the pictures, part with the rows]. Set 0, the hero, has four of each */
const SETS={5:['SPELLS',1,0],6:['SYSFILE',2,1],7:['SYSFILE',11,12],8:['PIC',1,0],9:['SYSFILE',13,14],10:['SYSFILE',6,7]};
const text=b=>{let s='';for(const c of b)s+=String.fromCharCode(c);return s;};

function create(o){const S={R:o.rules,host:o.host||{},KEY,input:{keys:0,typed:[],x:320,y:210,buttons:0},control:1,clock:0,now:0,seed:(o.seed==null?1:o.seed)|0,difficulty:2,heroName:'',
    cam:{x:0,y:0},view:{w:0,h:0,x:0,y:0},anims:[],libs:{},scriptsHeld:{},screenPal:new Uint8Array(768),basePal:new Uint8Array(768),hold:true,log:[]};
  for(const p of PARTS)p.add(S);const {w,sw,uw,b,sb,d,sd,on,off,has,kind}=S;
  S.warn=t=>{if(S.log.length<200&&!S.log.includes(t))S.log.push(t);};

  /* ---- chance: the original's own row of numbers ---- */
  S.random=n=>{n=n|0;if(n<=1)return 0;S.seed=Math.imul(S.seed,0x6d25)+1|0;const q=Math.trunc((n+0x3fffffff)/n);return Math.trunc((S.seed&0x3fffffff)/q);};

  /* ---- files ---- */
  S.read=function*(path){let r=o.files(path);if(r&&typeof r.then==='function'){let got=null,bad=null;r.then(v=>{got=v||false;if(!v)bad=new Error('missing');},e=>{bad=e||new Error('missing');});while(got===null&&!bad)yield;if(bad)throw new Error('The game\'s file '+path+' could not be read: '+(bad.message||bad));r=got;}
    if(!r)throw new Error('The game\'s file '+path+' is missing.');return r;};
  const libOf=function*(n){return S.libs[n]||(S.libs[n]=F.lib(yield* S.read('ENGINE/'+n+'.LIB')));};
  S.pics=[];const cache=[];const setPics=(s,l)=>{S.pics[s]=l;cache[s]=[];};
  const EMPTY=F.picture(new Uint8Array(0));
  S.picture=(s,n)=>{const c=cache[s];if(!c)return EMPTY;let p=c[n];if(!p){const l=S.pics[s];p=c[n]=l&&n>=0&&n<l.length?F.upright(F.picture(l[n])):EMPTY;}return p;};
  S.loadShared=function*(scripts){for(const s in SETS){const [f,p,a]=SETS[s],l=yield* libOf(f);setPics(+s,F.hlib(l[p]));S.anims[s]=F.anims(l[a]);}yield* libOf('PC');
    if(!S.worlds)S.worlds=text(S.libs.SYSFILE[20]).split(/\r\n|\r|\n/).map(t=>t.trim()).filter(t=>t&&t[0]!=='@').map(t=>t.split(/[\s@]/)[0]);
    for(const n of scripts||o.scripts||[])S.scriptsHeld[n]=yield* S.read('GPLS/GPL'+n+'.COD');};
  S.scripts=n=>S.scriptsHeld[n]||null;
  const heroLook=S.heroLook=n=>{n=Math.max(0,Math.min(3,n));if(S.look0===n)return;S.look0=n;const l=S.libs.PC;setPics(0,F.hlib(l[2*n+1]));S.anims[0]=F.anims(l[2*n]);};

  /* ---- worlds ---- */
  const copyTask=t=>Object.assign({},t,{in:t.in&&Object.assign({},t.in),out:t.out&&Object.assign({},t.out),keep:t.keep}),copyRoute=r=>Object.assign({},r,{pts:r.pts.map(p=>p.slice?p.slice():Object.assign({},p))});
  const keepWorld=()=>({things:S.T.slice(0,1000*REC),kind:S.kind.slice(0,1000),tasks:S.task.slice(0,1000).map(copyTask),routes:S.routes.map(copyRoute)});
  function layWorld(k){S.T.fill(0);S.T.set(k.things);S.kind.fill(0);S.kind.set(k.kind);S.count=0;for(let i=0;i<1000;i++)if(S.kind[i])S.count++;S.clearTasks();k.tasks.forEach((t,i)=>{S.task[i]=copyTask(t);});k.routes.forEach((r,i)=>{S.routes[i]=copyRoute(r);});}
  S.homes=()=>{for(let i=0;i<1000;i++)if(kind[i]===1){sw(i,224,w(i,O.X));sw(i,226,w(i,O.Y));sw(i,228,w(i,O.F40));sb(i,230,b(i,O.FRAME));sb(i,231,b(i,O.STATE));sw(i,232,0);sd(i,234,0);}};
  S.loadWorld=function*(n){const name=S.worlds[n];if(!name)throw new Error('The game asks for a world it does not have ('+n+').');const W=F.world(F.lib(yield* S.read('WORLDS/'+name+'.LIB')));
    S.world=W;S.still=null;S.area=n;S.worldName=name;S.walkA=W.walkA;S.walkB=W.walkB;S.mapW=W.map.w*16;S.mapH=W.map.h*16;for(let s=0;s<4;s++){setPics(s+1,W.sets[s].pics);S.anims[s+1]=W.sets[s].anims;}
    const k=S.visited[n];if(k)layWorld(k);else{S.T.fill(0);S.kind.fill(0);S.count=0;W.objects.forEach((q,i)=>{if(q){S.kind[i]=q.kind;S.T.set(q.data,i*REC);S.count++;}});S.clearTasks();S.homes();}S.dirty=true;};
  /* everything carried from one world to the next: the hero, his packs, and what lasts on him */
  function pack(){const lay=i=>S.T.slice(i*REC,i*REC+REC),out={hero:lay(8),chains:[],lasting:[]};
    const take=i=>{const l=[];while(i!==NONE&&S.used(i)){const q=S.look(i,2);sb(i,O.SET,q[0]);sw(i,O.SEQ,q[1]);l.push(lay(i));const n=w(i,O.NEXT);S.drop(i);S.remove(i);i=n;}return l;};
    for(const h of [[O.BAG1,1],[O.BAG0,0],[O.BAG2,2]])out.chains.push({slot:h[1],items:take(w(8,h[0]))});
    for(let i=8;i<1000;i++)if(kind[i]===2&&w(i,O.OWNER)===8&&b(i,O.SORT)===11)out.lasting.push(take(i));return out;}
  function unpack(P){S.T.set(P.hero,8*REC);S.kind[8]=1;for(const h of [O.BAG0,O.BAG1,O.BAG2])sw(8,h,NONE);sw(8,O.HELD,0);
    const put=q=>{const i=S.make(2,2);if(i!==NONE){S.T.set(q,i*REC);sw(i,O.ID,i);sw(i,O.SLOT,1001);}return i;};
    for(const c of P.chains)for(const q of c.items){const i=put(q);if(i===NONE)continue;sw(i,O.NEXT,NONE);sw(i,O.OWNER,NONE);S.putInto(i,8,c.slot);}
    for(const l of P.lasting){let last=NONE;for(const q of l){const i=put(q);if(i===NONE)continue;sw(i,O.OWNER,8);sw(i,O.NEXT,NONE);if(last===NONE)S.lastOn(i,w(i,O.SPELL),8);else sw(last,O.NEXT,i);last=i;}}}

  function initThings(){for(let i=8;i<1000;i++){const k=kind[i];if(!k)continue;if(k===3){continue;}sw(i,O.ID,i);if(k!==4)sd(i,O.LAST,0);off(i,O.F40,0x100);S.frame(i,0,b(i,O.STATE),1,0);if(k===1){sd(i,O.READY,0);sd(i,O.TIMER,0);sw(i,O.BLOCKER,NONE);}
      if(k!==4){const h=S.H[uw(i,84)&0xfff];if(h){const g=h(i,0);if(g&&g.next)g.next();}}}
    S.rebuild();S.lists();}
  S.enter=function*(again){const G=S.vars;heroLook(w(8,140));initThings();if(!again){S.zonesFresh();S.pan={obj:NONE,step:0,every:0,file:0,entry:0,next:0};S.follow=1;S.bits=0;}
    S.pan.there=false;on(8,O.F44,0x80);S.quickSlots();if(!again)S.unstick(8,15);if(!(uw(8,O.T3)&0xfff)){sw(8,O.T3,uw(8,O.T3)&0xf000|S.R.play.hero.hook);sw(8,110,S.R.play.hero.hookEntry);}
    if(!G.GL[5])G.GL[5]=S.R.play.health.manaEvery;S.cam.y=w(8,O.Y)-(S.view.h>>1);S.cam.x=w(8,O.X)-(S.view.w>>1)&~3;S.look304(8,true);S.setSwings(uw(8,170)|1);G.GN[13]=S.difficulty;clampCam();S.occupy();
    S.world.palette&&S.basePal.set(S.world.palette);S.stopAll=false;S.changed=false;if(!again&&S.world.start.file)yield* S.trigger(8,S.world.start.file,S.world.start.entry);S.attach();
    S.trailReset();S.redraw();S.hold=false;const L=S.later;if(again)yield* S.fade(S.faded.amount,S.R.play.fades.enter,S.faded.mode===6?7:S.faded.mode);else if(!(L&&L.file&&L.dark))yield* S.fade(255,S.R.play.fades.enter,1);
    if(L&&L.file&&!again){S.later=null;yield* S.trigger(8,L.file,L.entry);}};
  const clampCam=()=>{const m=S.mapH-S.view.h,n=S.mapW-S.view.w;S.cam.y=Math.min(Math.max(0,S.cam.y),m);S.cam.x=Math.min(Math.max(0,S.cam.x),n);};

  /* leaving for another world */
  const go=function*(area){yield* S.fade(255,S.R.play.fades.leave,0);S.hold=true;S.dropMarked();S.dropBits(NONE);const P=pack();S.visited[S.area]=keepWorld();yield* S.loadWorld(area);unpack(P);};
  const arrived=()=>{S.changed=true;S.stopAll=true;S.now=S.clock;};
  S.edge=function*(mark,area,side){const m=S.reg.me;if(!S.used(m))return 0;const s=[w(m,18),w(m,20),w(m,22),w(m,24)];if(area===NONE)area=S.area;yield* go(area);const r=S.relState(8,0,0),g=S.find(mark);
    if(g===NONE)S.warn('World '+S.worldName+' has no place '+mark+' to arrive at.');else{const q=[w(g,18),w(g,20),w(g,22),w(g,24)],dv=(a,c)=>c?Math.trunc(a/c):0,along=k=>q[k]+dv((q[k+2]-q[k])*dv((w(8,k?O.X:O.Y)-s[k])*100,s[k+2]-s[k]),100);let x=w(8,O.X),y=w(8,O.Y);
      if(side===0){x=along(1);y=q[0]-(r[2]+1);}else if(side===1){y=along(0);x=q[3]-r[1]+1;}else if(side===2){x=along(1);y=q[2]-r[0]+1;}else if(side===3){y=along(0);x=q[1]-(r[3]+1);}sw(8,O.X,x);sw(8,O.Y,y);}
    yield* S.enter(false);arrived();return 1;};
  S.travel=function*(i,area,x,y,flag){if(area===NONE)area=S.area;if(area===9998){S.destroy(i);return 1;}if(area===9996||area===9994||area===9993){S.act(i,30,x,y,area,flag);return 1;}
    const show=area===9997||area===9995;
    if(area===S.area||show){const step=function*(n,by){while(n>0){const until=d(8,O.LAST)+10;while(S.clock<=until)yield;S.now=S.clock;if(n>1)S.frame(8,by,-1,1,1);else if(by>0){on(8,O.F40,0x400);S.dirty=true;}sd(8,O.LAST,S.now);n--;}};
      if(i===8){if(show){yield* S.fade(255,S.R.play.fades.leave,0);}else{S.sound(8,127,64,NONE);sd(8,O.LAST,S.clock);S.face(8,0);sb(8,O.SET,6);sw(8,O.SEQ,0);S.frame(8,0,0,1,1);yield* step(S.frames(8),1);}}
      else if(S.used(i)&&flag===1&&y===0&&x>=0&&x<=7){const V=S.view,c=S.cam,h=w(i,O.H),z=w(i,O.Z),W=w(i,O.W),mx=(V.w>>1)+c.x,my=(V.h>>1)+c.y;[y,x]=[[c.y-(h+z),mx],[my,W+c.x+V.w],[c.y+V.h+h+z+4,mx],[my,c.x-W],[c.y-h,W+c.x+V.w],[h+c.y+V.h,W+c.x+V.w],[h+c.y+V.h,c.x-W],[c.y-h,c.x-W]][x];}
      S.putAt(i,x,y);if(i!==8)return 1;if(S.follow)S.look304(8,true);
      if(show){if(area===9997)yield* S.fade(255,S.R.play.fades.leave,1);}
      else{S.sound(8,127,64,NONE);off(8,O.F40,0x400);S.dirty=true;const n=S.frames(8);sd(8,O.LAST,S.clock);S.frame(8,n-1,6,1,1);yield* step(n,-1);sb(8,O.SET,0);sw(8,O.SEQ,0);S.frame(8,0,0,1,1);}
      return 1;}
    yield* go(area);const g=S.find(i);if(g!==NONE&&S.used(g)){sw(g,O.X,x);sw(g,O.Y,y);}S.clock=S.now;yield* S.enter(false);arrived();return 1;};

  /* ---- for testing (ours): any world at once. Where the game's own scripts bring the hero into it, or the open place nearest to its middle ---- */
  S.arrivals=area=>{const l=[];for(const n in S.scriptsHeld){const c=S.scriptsHeld[n];for(let i=0;i+10<c.length;i++)if(c[i]===94&&c[i+1]===128&&(c[i+2]===37||c[i+2]===38)&&c[i+3]===0&&c[i+4]===area&&c[i+5]<32&&c[i+7]<32&&c[i+9]===0&&c[i+10]<8)l.push([c[i+5]<<8|c[i+6],c[i+7]<<8|c[i+8]]);}return l;};
  S.goTo=function*(area){yield* go(area);const X=S.mapW,Y=S.mapH,M=S.world.map,bare=new Map(),ground=(x,y)=>{const n=M.cells[(y>>4)*M.w+(x>>4)]&M.mask;if(!bare.has(n)){const p=F.picture(S.world.tiles[n]||new Uint8Array(0)).px;bare.set(n,p.some(v=>v!==p[0]));}return bare.get(n);},/* one flat colour is the dark outside a map's floor */covers=[];for(let i=64;i<1000;i++)if(S.used(i)&&b(i,O.SET)===127&&!has(i,O.F40,0x2000))covers.push([w(i,O.Y),w(i,O.X),w(i,O.H),w(i,O.W)]);/* the black sheets over rooms not opened yet */
    const shut=(x,y)=>covers.some(q=>y>=q[0]&&x>=q[1]&&y<q[0]+q[2]&&x<q[1]+q[3]),free=(x,y,m=28)=>ground(x,y)&&!shut(x,y)&&x>=32&&y>=40&&x<=X-32&&y<=Y-24&&!S.blocked([y-m,x-m,y+m,x+m],8,0,3);
    const all=S.arrivals(area).filter(q=>q[0]<X&&q[1]<Y);let at=all.find(q=>free(q[0],q[1]))||all.find(q=>free(q[0],q[1],8))||null;for(let r=0;!at&&r<Math.max(X,Y);r+=16)for(let a=0;a<32&&!at;a++){const x=(X>>1)+Math.round(Math.cos(a/5.1)*r),y=(Y>>1)+Math.round(Math.sin(a/5.1)*r);if(free(x,y))at=[x,y];}
    at=at||[X>>1,Y>>1];sw(8,O.X,at[0]);sw(8,O.Y,at[1]);if(has(8,O.F40,0x2000)){off(8,O.F40,0x2000);for(const [k,v] of S.R.play.hero.ready||[])sw(8,k,v);S.setSwings(1);}/* what the opening scene does to him, when it was not played */S.clock=S.now;yield* S.enter(false);arrived();};

  /* ---- the camera ---- */
  S.setWindow=n=>{const r=S.R.windows.find(q=>q.id===n)||S.R.windows[2];S.windowSize=n;const q=r.window;S.view={x:q[0],y:q[1],w:q[2]-q[0],h:q[3]-q[1]};S.quietBox=r.quiet;S.redraw();};
  S.look304=(i,all)=>{const q=S.quietBox,c=S.cam,V=S.view,m=S.R.play.camera.step,was=[c.x,c.y],ax=(v,k,lo,hi,max)=>{let g=v-c[k];if(g<lo){g=lo-g;if(!all)g=Math.min(g,m);c[k]=Math.max(0,c[k]-g);}else if(g>hi){g-=hi;if(!all)g=Math.min(g,m);c[k]+=g;if(c[k]>max)c[k]=max;}};
    ax(w(i,O.Y),'y',q[1],V.h-q[3],S.mapH-V.h);ax(w(i,O.X),'x',q[0],V.w-q[2],S.mapW-V.w);return c.x!==was[0]||c.y!==was[1];};
  S.lookAt=(x,y,c,e,ob)=>{const i=S.find(ob);if(x===NONE){if(i!==NONE&&S.used(i))S.look304(i,true);return;}S.pan={obj:i,step:x,every:y,file:c,entry:e,next:0,there:false};};
  S.panStep=()=>{const p=S.pan;if(p.obj===NONE||S.now<p.next)return;p.next=S.now+p.every;if(!S.used(p.obj)){p.there=true;return;}const q=S.box(p.obj,1),c=S.cam,V=S.view,was=[c.x,c.y],ax=(v,k,size,max)=>{const L=(size>>1)-5,H=size-L;v-=c[k];if(v<L)c[k]=Math.max(0,c[k]-Math.min(L-v,p.step));else if(v>H)c[k]=Math.min(max,c[k]+Math.min(v-H,p.step));};
    ax(q[0]+(q[2]-q[0]>>1),'y',V.h,S.mapH-V.h);ax(q[1]+(q[3]-q[1]>>1),'x',V.w,S.mapW-V.w);if(c.x===was[0]&&c.y===was[1])p.there=true;};

  /* ---- colours of the screen: fades change them a step at a time, as the original does ---- */
  S.faded={amount:255,mode:0};
  S.fadeTo=function*(to,n){const from=S.screenPal.slice(),t0=S.clock;if(n>0)for(;;){const k=S.clock-t0;if(k>=n)break;for(let i=0;i<768;i++)S.screenPal[i]=from[i]+Math.trunc((to[i]-from[i])*k/n);yield;}S.screenPal.set(to);};
  S.fade=function*(amount,n,mode){S.faded={amount,mode};const cur=S.screenPal,W=S.world?S.world.palette:S.basePal,to=new Uint8Array(768),less=(src,k)=>{for(let i=0;i<765;i++)to[i]=k[i%3]?Math.max(0,src[i]-amount):src[i];};
    if(mode===1)to.set(W);else if(mode===2)less(cur,[0,1,1]);else if(mode===3)less(cur,[1,1,0]);else if(mode===4)less(cur,[1,0,1]);else if(mode===5)for(let i=0;i<765;i++)to[i]=Math.min(255,cur[i]+amount);else if(mode===6)less(W,[1,1,1]);else if(mode===7)less(W,[1,1,1]);
    else if(mode===20||mode===21){const p=S.libs.SYSFILE&&F.hlib(S.libs.SYSFILE[0])[0];if(p&&p.length>=780)to.set(p.subarray(12,780));}else if(mode!==0&&mode!==22)return;
    yield* S.fadeTo(to,n);};

  /* ---- sounds: one may be asked for in each step, the most important wins ---- */
  S.ask={id:0,vol:0,pan:0,prio:0,last:0};
  S.sound=(id,vol,pan,prio)=>{if(!id)return;const H=S.host;if(prio===NONE||prio==null){if(H.play)H.play(id,Math.min(vol,127),pan>127?64:pan);return;}const a=S.ask;if(prio>=a.prio){a.id=id;a.vol=vol;a.pan=pan;a.prio=prio;}};
  S.soundStep=()=>{const a=S.ask,H=S.host;if(!a.id)return;if(H.playing&&H.playing(a.id)&&a.prio<a.last)return;if(H.play)H.play(a.id,Math.min(a.vol,127),a.pan>127?64:a.pan);a.last=a.prio;a.id=0;};
  S.track=0;S.music=v=>{if(v&0x100&&(v&255)===S.track)return;if(!v)return;S.track=v&255;if(S.host.music)S.host.music(S.track);};
  S.voice=function*(name){if(!name)return;const h=S.host.voice&&S.host.voice(name);while(h&&!h.done&&!S.taken(27))yield;if(h&&h.stop)h.stop();yield* S.pause(S.R.play.voiceAfter);S.clock=S.now;};

  /* ---- waiting and pressing ---- */
  S.taken=c=>{const l=S.input.typed,i=l.indexOf(c);if(i<0)return false;l.splice(i,1);return true;};
  S.pause=function*(n){for(let i=0;i<n;i++)yield;};
  /* what the panels of the game bring (panels.js puts its own in their place); without them talk goes by unseen and questions are answered no */
  Object.assign(S,{say(){},clearText(){},redraw(){},setCounter(k,v){if(k)S.countB=v;else S.countA=v;},panel:function*(){return 0;},speak:function*(){},window:function*(){return 0;},yesNo:function*(){return false;},transition:function*(){},cine:function*(){},popup:function*(){},speaker:0,corner:3,wide:0,countA:0,countB:0});

  /* ---- a new game, a saved one ---- */
  function session(){Object.assign(S,{over:0,quiet:1,charge:0,chargeAt:0,swinging:0,slotHeld:0,slotAt:0,slotUntil:0,pips:0,pushing:0,pushed:0,strafe:false,spare:1,held:0,riders:false,later:null,hook:{file:0,entry:0,every:0,last:0},fight:0,calm:0,quick:0,sinceStart:0,prevKeys:0,buttons:0,moveLock:0,toggled:0,before:{x:0,y:0,frame:0,state:0,face:0},pan:{obj:NONE,step:0,every:0,file:0,entry:0,next:0,there:false},follow:1,changed:true,stopAll:false,frozenBars:false});S.setWindow(2);}
  S.extras=S.extras||{};/* what the page wants kept with a game: name -> {out() -> plain data, in(data), clear()} */
  function forget(){const G=S.vars;for(const k in G)if(Array.isArray(G[k]))G[k].fill('');else G[k].fill(0);Object.assign(S.reg,{r37:8,me:0,other:0,found:0,item:0,x:0,y:0,area:0,face:0,frame:0,last:0,anim:0});S.clock=S.now=0;S.countA=S.countB=0;S.visited={};S.track=0;S.look0=-1;S.tested=false;for(const k in S.extras)S.extras[k].clear();}
  S.newGame=function*(q){q=q||{};S.hold=true;yield* S.loadShared(q.scripts);forget();S.difficulty=q.difficulty==null?2:q.difficulty;S.heroName=q.name||S.R.play.start.name;S.vars.GS[1]=S.heroName;session();const P=S.R.play.start;yield* S.loadWorld(q.world==null?P.world:q.world);
    for(let i=16;i<64;i++)if(kind[i]){S.kind[i]=0;S.count--;}if(q.hero){S.T.set(q.hero,8*REC);S.kind[8]=1;}if(!kind[8])throw new Error('World '+S.worldName+' has no hero in it, so a game cannot begin there.');
    sw(8,0,8);sb(8,2,0);sw(8,18,0);sb(8,13,0);sw(8,40,uw(8,40)&~0x18|0x10);on(8,42,0x40);sb(8,48,1);on(8,108,0x4000);heroLook(w(8,140));S.frame(8,0,1,1,0);S.homes();S.rebuild();S.lists();
    if(q.x!=null){sw(8,O.X,q.x);sw(8,O.Y,q.y);}S.stopAll=false;S.changed=false;if(!q.quiet)yield* S.trigger(8,P.script,P.entry);yield* S.enter(false);S.changed=true;yield* S.playOn();};
  S.playOn=function*(){while(!S.over){S.atRest=false;if(S.going!=null){const a=S.going;S.going=null;yield* S.goTo(a);}yield* S.pass();S.atRest=!S.over;yield;}S.atRest=false;S.going=null;S.hold=true;};/* atRest: between two rounds, where the original's own menu would open: here a game can be saved */
  const b64={to(u){let s='';for(const c of u)s+=String.fromCharCode(c);return typeof btoa==='function'?btoa(s):Buffer.from(u).toString('base64');},from(t){if(typeof atob==='function'){const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}return new Uint8Array(Buffer.from(t,'base64'));}};
  const packed=u=>b64.to(F.packBits(u)),unpacked=(t,n)=>F.unpackBits(b64.from(t),n),bytesOf=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
  const plainWorld=k=>({things:packed(k.things),kind:packed(k.kind),tasks:k.tasks.map((t,i)=>t.state||t.in||t.out?[i,t]:null).filter(Boolean),routes:k.routes.map((r,i)=>r.n?[i,r]:null).filter(Boolean)});
  const plain=new WeakMap(),asPlain=k=>{let p=plain.get(k);if(!p)plain.set(k,p=plainWorld(k));return p;};/* a world left behind does not change until the hero is back in it: the same object each time tells the store so */
  const KEPT=['area','heroName','difficulty','clock','seed','track','countA','countB','quiet','pushing','strafe','held','hook','follow','later','pan','faded','calm','fight','spare'];
  S.saveGame=()=>{const o={game:'entomorph',version:1,worlds:{},cam:{x:S.cam.x,y:S.cam.y}};for(const k of KEPT)o[k]=S[k]===undefined?null:JSON.parse(JSON.stringify(S[k]));if(S.tested)o.tested=true;o.clock=S.now;const G=S.vars;o.vars={GF:packed(G.GF),GN:packed(bytesOf(G.GN)),GL:packed(bytesOf(G.GL)),GS:G.GS.slice(),arr:Array.from(G.arr)};
    for(const n in S.visited)if(+n!==S.area)o.worlds[n]=asPlain(S.visited[n]);o.worlds[S.area]=plainWorld(keepWorld());for(const k in S.extras)(o.extras=o.extras||{})[k]=S.extras[k].out();return o;};
  S.takeUp=function*(o){if(!o||o.game!=='entomorph'||!o.worlds||!o.worlds[o.area])throw new Error('This is not a saved game of Entomorph.');S.hold=true;yield* S.loadShared();forget();session();const G=S.vars;G.GF.set(unpacked(o.vars.GF,101));bytesOf(G.GN).set(unpacked(o.vars.GN,1600));bytesOf(G.GL).set(unpacked(o.vars.GL,800));G.GS=o.vars.GS.slice();G.arr.set(o.vars.arr);for(const k in S.extras)if(o.extras&&o.extras[k])S.extras[k].in(o.extras[k]);
    for(const n in o.worlds){const k=o.worlds[n],W=S.visited[n]={things:unpacked(k.things,1000*REC),kind:unpacked(k.kind,1000),tasks:[],routes:[]};S.clearTasks();W.tasks=S.task.slice(0,1000).map(copyTask);for(const [i,t] of k.tasks)W.tasks[i]=t;W.routes=S.routes.map(copyRoute);for(const [i,r] of k.routes)W.routes[i]=r;plain.set(W,k);}
    for(const k of KEPT)if(o[k]!=null)S[k]=o[k];S.tested=!!o.tested;const track=S.track;S.now=S.clock;yield* S.loadWorld(o.area);yield* S.enter(true);S.changed=true;if(track&&S.host.music)S.host.music(track);};
  S.loadGame=function*(o){yield* S.takeUp(o);yield* S.playOn();};

  let run=null;S.start=g=>{run=g;S.over=0;S.going=null;if(S.layers){S.layers.length=0;S.still=null;S.redraw();}};/* nothing of the game before stays on the screen *//* a Go to not used yet ends with the game it was asked in */S.step=()=>{if(!run)return false;S.clock++;const r=run.next();if(r.done)run=null;return !r.done;};
  return S;}

const api={create,KEY,SETS};
if(node)module.exports=api;else root.EntoSim=api;
})(typeof window!=='undefined'?window:globalThis);
