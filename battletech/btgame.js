/* BattleTech: The Crescent Hawk's Inception: the game itself, without a page: walking, houses and their scripts, shops, training, the townsfolk. Our own code;
   the rules are the original's, read in its program; where something is ours it says so. Its words come from the player's copy (btprog.js).
     const g = RabBTGame.create({prog, maps, buildings, film(n) -> bytes|null, art:{border, figures}, amiga}, io)
     await g.run()                     plays until the player quits
     io.show(what)                     the screen has changed ('land' also when the view has moved)
     io.event(ticks) -> Promise        {key}, {click:[x,y]} or null when that many 50ths of a second have gone; ticks 0: waits for ever
     io.way() -> 0-7 or -1             the way the player is holding (north is 0, then by the clock), by key, pad or finger
     io.save(slot, text), io.load(slot) -> text|null
   Places are kept in half tiles over the whole world (0-2047), which is how the original moves. */
(function(root){
'use strict';
const need=n=>typeof module!=='undefined'&&module.exports?require('./'+n+'.js'):null,T=need('btfiles')||root.RabBT,L=need('btland')||root.RabBTLand,SC=need('btscreen')||root.RabBTScreen;
const WAY=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]],NONE=255,NOT_YET={};
/* the world's two words, as scripts hold them, to half tiles */
const wx=v=>(v>>8&15)*128+(v&127),wy=v=>(v>>12&15)*128+(v&127);
/* the order in which a walker tries other ways when his own is shut: turns, each added to the last (tables at 0xf98 of the Amiga's data) */
const TRY=[[0,1,-2,3,-4,5,-6,7],[0,-1,2,-3,4,-5,6,-7]];
function create(D,io){
  const P=D.prog,say=P.say,S=SC.create({windows:P.words('windows',72),menus:P.words('menus',41*8),frames:[24,24,24,12,0].map(n=>P.words('frames',36).slice(n)),border:()=>D.art.border,dos:()=>!D.amiga}),rim=()=>D.amiga?3:14,on=()=>D.amiga?'\x06\x0c\x02\x03':'\x06\x01\x02\x0e';
  const dice=L.random(4,3,2),noise=new Uint8Array(256);for(let i=0;i<256;i++)noise[i]=dice();
  const places=P.bytes('places',256),land=L.create({chart:P.bytes('chart',256),places,patches:P.bytes('patches',1024),wood:P.bytes('wood',64),fliph:P.bytes('fliph',64),flipv:P.bytes('flipv',64),maps:D.maps,noise});
  const steps=P.bytes('steps',128),grass=P.bytes('grass',4),menOff=P.bytes('men',16),mechOff=P.bytes('mechs',8),armour=P.bytes('armour',5),scenes=P.bytes('scene',25),fig=D.art.figures,s8=v=>v<<24>>24;
  const six=()=>{for(;;){const r=dice()&7;if(r<=5)return r+1;}};
  const G={};let quit=false,town=null,townNo=0,walkers=[];
  function fresh(){G.v=new Uint8Array(100);G.x=wx(0xc45);G.y=wy(0xc019);G.money=20;G.stock=[0,0,0];G.next=1;G.rate=1;G.films=0;G.alive=true;G.allow=50;G.kit=0;G.surgery=0;G.turns=0;G.seen=new Uint8Array(2048);for(let i=0;i<6;i++)G.seen[0x62c+i*16]=31;
    G.men=Array.from({length:8},()=>null);G.men[0]={name:0,body:8,dex:9,cha:7,skill:[0,0,0,0,0,0,0],weapon:0,in:8,armour:0,points:0,health:80,flags:0,look:150,step:16,way:-1};G.mechs=[null,null,null,null];town=null;townNo=0;walkers=[];visit();}
  const names=i=>P.say(['Jason','Rex','Edward','Russ','Rick','Zeke','Possum','Marco','Rusty','Hunter','Hawk'][i]);
  const V=G;
  /* ---- the picture ---- */
  const men=()=>G.men.filter(m=>m&&m.in>=8);
  const at=(x,y)=>land.tile(x+1>>1,y>>1);   /* the tile under a walker */
  const sunk=(x,y,big)=>{const t=at(x,y);if(t>=246||(t&0xf0)>=48)return 0;const g=grass[((y&1)<<1)|((x&1)^1)];if(!(t&g))return 0;return (t&0xf0)===32?(big?16:4):(big?8:2);};
  /* the land and all on it, painted w x h dots large with the party's own 8 x 8 cell at cx, cy */
  function paint(px,w,h,cx,cy){const sh=D.art.sheet(townNo),x0=(G.x+1)*8-cx,y0=G.y*8-cy;   /* the land's dot at the picture's left top */
    for(let ty=y0>>4;ty*16<y0+h;ty++)for(let tx=x0>>4;tx*16<x0+w;tx++){const k=land.tile(tx,ty)*256,X=tx*16-x0,Y=ty*16-y0,u0=Math.max(0,-X),u1=Math.min(16,w-X);for(let v=Math.max(0,-Y);v<16&&Y+v<h;v++)px.set(sh.subarray(k+v*16+u0,k+v*16+u1),(Y+v)*w+X+u0);}
    const put=(f,x,y,low)=>{if(!f)return;for(let v=0;v<f.h-low;v++)for(let u=0;u<f.w;u++){const c=f.px[v*f.w+u],X=x+u,Y=y+v;if(c&&X>=0&&X<w&&Y>=0&&Y<h)px[Y*w+X]=c;}};
    men().forEach((m,i)=>{const dx=s8(menOff[i]),dy=s8(menOff[8+i]);put(fig[m.look+m.step],cx+dx*8,cy+dy*8,sunk(G.x+dx,G.y+dy));});
    for(const q of walkers)if(!q.wait)put(fig[254+q.step],cx+(q.x-G.x)*8,cy+(q.y-G.y)*8,sunk(q.x,q.y));
    let n=0;for(const m of G.mechs)if(m){const dx=s8(mechOff[n]),dy=s8(mechOff[4+n]);n++;m.sunk=sunk(G.x+dx,G.y+dy,true);put(fig[m.look+m.step],cx+dx*8-8,cy+dy*8-16,m.sunk);}}
  const draw=()=>paint(S.land,216,200,104,96);
  const look=()=>{draw();S.show(true);io.show('land');};
  /* ---- windows, waiting and choosing ---- */
  const show=()=>io.show();
  const win=n=>{S.open(n);},msg=()=>{S.open(7);S.frame(0);};
  const event=async t=>{show();return io.event(t||0);};
  async function pause(){await event(25);for(;;){const e=await event(0);if(e)return;}}   /* half a second first, so that a key held for walking does not skip the words */
  async function tell(s){S.print(s);await pause();}
  /* a menu opens on the row chosen last time, and the shops look there for what was wanted */
  const last={};
  async function menu(n,rows,first){const c=S.choices(n,rows);if(first!=null)last[n]=first;let k=last[n]<c.n?last[n]:0;const flip=()=>S.mark(c.x,c.y+k,c.w);flip();
    for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[1]>>3)-c.y,x=e.click[0]>>3;if(x>=c.x&&x<c.x+c.w&&q>=0&&q<c.n){flip();k=q;flip();show();flip();last[n]=k;return k;}continue;}
      const a=e.key;if(a==='Enter'||a===' '||a==='ok'){flip();last[n]=k;return k;}if(a==='ArrowUp'||a==='ArrowDown'){flip();k=(k+(a==='ArrowUp'?c.n-1:1))%c.n;flip();}}}
  async function yesno(first){let yes=first!==0;const w=S.w,ink=w.ink;S.print('\r');const y=w.cy=Math.min(w.cy,w.h-1);const put=()=>{w.cx=0;w.cy=y;S.print(yes?on()+'Yes\x06\x0f\x02\x00 No ':'\x06\x0f\x02\x00Yes '+on()+'No\x06\x0f\x02\x00 ');};put();
    for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[0]>>3)-w.x;if((e.click[1]>>3)===w.y+y&&q>=0&&q<7){yes=q<4;put();break;}continue;}const a=e.key;if(a==='ArrowLeft')yes=true;else if(a==='ArrowRight')yes=false;else if(a==='y'||a==='Y'){yes=true;put();break;}else if(a==='n'||a==='N'){yes=false;put();break;}else if(a==='Enter'||a===' '||a==='ok')break;put();}
    w.ink=ink;w.cx=0;w.cy=y+1;show();return yes;}
  /* a sum typed in: seven figures at most, as in the original; io may ask for it in its own way on a screen without keys */
  async function amount(){let s='0';const w=S.w,x=w.cx,y=Math.min(w.cy,w.h-1);w.ink=10;for(;;){w.cx=x;w.cy=y;S.print(s);S.rect((w.x+w.cx)*8,(w.y+w.cy)*8,(w.x+w.w)*8-1,(w.y+w.cy)*8+7,0);show();const e=await io.event(0,'number');if(!e)continue;const a=e.key;if(a==='Enter'||a==='ok')break;if(/^\d$/.test(a)&&s.length<7)s=(s==='0'?'':s)+a;else if(a==='Backspace')s=s.slice(0,-1)||'0';else if(a==='Escape')s='0';else if(e.number!=null){s=String(Math.min(9999999,e.number));break;}}w.ink=15;return +s;}
  function status(all){const now=S.now;S.use(3);S.frame(3);if(all)S.clear();S.line('BDC',9,13,15,0);let row=14;
    for(const m of G.men){if(!m||row>20)continue;S.line(names(m.name),1,row,15,0);const bar=(v,c,lost)=>{const x=c*8,y=row*8,line=(a,b,d,e)=>S.rect(a,b,d,e,rim());line(x+1,y,x+5,y);line(x,y+1,x,y+13);line(x+6,y+1,x+6,y+13);line(x+1,y+14,x+5,y+14);S.rect(x+2,y+14-v,x+4,y+13,10);if(lost)S.rect(x+2,y+14-v,x+4,y+14-v+lost,2);};
      const h=m.health/10|0;bar(m.body,9,m.body-(h||1));bar(m.dex,10);bar(m.cha,11);row+=2;}
    money();S.use(4);S.frame(4);S.use(now);}
  function money(){const n=S.now;S.use(3);S.at(0,9);S.print(say('\x06\x0fC-Bills:'));S.w.ink=10;S.w.cx=0;S.print(String(G.money).padEnd(10));S.w.ink=15;S.use(n);}
  /* ---- films in the small window ---- */
  async function film(n,how){if(!n&&n!==0)return;const r=dice()&[3,15,63][G.films],run=r===0||how===2||(n!==16&&(n===0||n>7||n===6||n===2));if(!run)return;let b;try{b=D.film(n);}catch(e){return;}if(!b)return;let fr;try{fr=SC.film(b);}catch(e){return;}const old=S.now;
    for(let k=n===8?7:1;k>0;k--)for(const f of fr){for(let y=0;y<88;y++)S.px.set(f.px.subarray(y*88,y*88+88),(y+8)*320+8);const e=await event(f.ticks);if(e){k=0;break;}}
    if(!how){await event(50);S.open(4);}S.use(old);}
  /* ---- towns and the people in them ---- */
  function visit(){const n=land.place(G.x>>1,G.y>>1);if(!n||n===townNo&&town)return;townNo=n;town=D.maps[n-1];const fx=G.x&~127,fy=G.y&~127;town.doors=town.doorX.map((x,i)=>({x,y:town.doorY[i],name:town.houses[i],building:town.building[i],outX:town.outX[i],outY:town.outY[i]}));
    walkers=Array.from({length:8},(_,i)=>{const a=dice()&7,b=town.walk[a]&15;return {name:town.people[i],from:a,to:b,x:town.doorX[a],y:town.doorY[a],wait:n<=10?1:-1,step:16,pace:0,way:0,walk:-1};});}
  let wind=30,side=0;
  function folk(){if(!town)return;for(const w of walkers){if(w.wait<0)continue;
      if(w.wait>0){w.wait--;if(!w.wait){w.x=town.doorX[w.from];w.y=town.doorY[w.from];}continue;}
      const near=(v,p)=>v>(p&~15)-16&&v<(p|15)+16;if(!near(w.x,G.x)||!near(w.y,G.y))continue;
      const X=town.doorX[w.to],Y=town.doorY[w.to];walk(w,X,Y);
      if(w.walk!==w.way){w.walk=w.way;w.pace=0;}w.step=steps[64+w.way*8+2+w.pace];w.pace=w.pace+1&3;
      if(w.x===X&&w.y===Y){w.wait=(dice()&31)||32;w.from=w.to;w.to=town.walk[w.from]&15;w.x=w.y=-99;}}}
  function toward(x,y,X,Y){const dx=X-x,dy=Y-y,ax=Math.abs(dx),ay=Math.abs(dy);if(!dx&&!dy)return -1;let a=0,b=0;if(dy*2>=ax&&dy>0)b=1;if(-dy*2>=ax&&dy<0)b=-1;if(dx*2>=ay&&dx>0)a=1;if(-dx*2>=ay&&dx<0)a=-1;return WAY.findIndex(w=>w[0]===a&&w[1]===b);}
  function walk(w,X,Y){if(!--wind){wind=30;side^=1;}let d=toward(w.x,w.y,X,Y);if(d<0)return;const t=d-w.way&7;let a=w.way;if(t)a=t<5?a+1&7:a-1&7;for(const q of TRY[side]){a=a+q&7;const x=w.x+WAY[a][0],y=w.y+WAY[a][1];if(at(x,y)<85){w.x=x;w.y=y;w.way=a;return;}}}
  /* ---- the player's own step: true when nothing is in the way ---- */
  async function step(d){const [dx,dy]=WAY[d];let hit=false;G.asked=false;
    const px=G.x>>4,py=G.y>>4,nx=dx<0&&!(G.x&15)?-1:dx>0&&(G.x&15)===15?1:0,ny=dy<0&&!(G.y&15)?-1:dy>0&&(G.y&15)===15?1:0;
    if((nx||ny)&&land.deep(px+nx,py+ny)){G.asked=true;msg();await tell(say('The water is too'));return false;}
    const wall=townNo===14?33:85,doors=town?town.doors:[];
    for(const [i,m] of men().entries()){const x=G.x+s8(menOff[i])+dx,y=G.y+s8(menOff[8+i])+dy;
      if(!G.asked&&town&&land.place(x>>1,y>>1)===townNo)for(let k=0;k<12;k++)if(doors[k].x===x&&doors[k].y===y&&doors[k].name){G.asked=true;msg();S.print(say('Will you enter the'));S.print(doors[k].name);S.print('?');if(await yesno(1))await enter(k);break;}
      if(at(x,y)>=wall){hit=true;break;}}
    /* a 'Mech is two tiles wide, and may miss a door by one to either side */
    let n=0;if(!hit)for(const m of G.mechs){if(!m)continue;const x=G.x+s8(mechOff[n])+dx,y=G.y+s8(mechOff[4+n])+dy;n++;const t=x+1>>1;if(land.tile(t,y>>1)>=wall||land.tile(x&1?t-1:t+1,y>>1)>=wall)hit=true;
      if(!G.asked&&town&&!V.v[10])for(let k=0;k<12;k++)if(doors[k].name&&doors[k].y===y&&Math.abs(doors[k].x-x)<2){G.asked=true;msg();S.print(say('Will you enter the'));S.print(doors[k].name);S.print('?');if(await yesno(1))await enter(k);break;}
      if(hit)break;}
    if(hit)return false;
    const X=G.x+dx,Y=G.y+dy;if(X>=0&&X<2048)G.x=X;if(Y>=0&&Y<2048)G.y=Y;visit();return true;}
  /* ---- houses: the scripts ---- */
  async function enter(k){V.v[10]=1;G.house=k;let b=k;if(k!==18&&k<22)b=town.building[k];
    if(b===0&&!V.v[20]&&!(await quiz())){/* the quiz was passed or failed: see below */}
    if(b===0&&V.v[20])return back();
    try{await visitHouse(b);}catch(e){if(e!==NOT_YET)throw e;await later();}
    back();if(G.out){G.out=false;}}
  async function visitHouse(b){if(scenes[b])await film(scenes[b],1);await script(D.buildings[b]);V.v[14]=others();
    if(!V.v[50]&&(b===8||b===10)&&V.v[48]&&!V.v[24]&&V.v[14]){win(6);S.print(say('When you get outside'));await tell(say("holoviewer to watch"));await script(D.buildings[18]);}
    else if(b===19&&V.v[14])await script(D.buildings[18]);}
  const back=()=>{S.open(4);S.use(3);status(true);look();};
  async function later(){win(6);S.frame(0);S.print('\x06\x0e(Rabblings) \x06\x0fThis part of the game, its fights and its \'Mechs, is not in here yet.');await pause();}
  const others=()=>G.men.filter((m,i)=>i&&m).length;
  async function script(b){let p=0,left=200000;const w=()=>{const v=b[p]|b[p+1]<<8;p+=2;return v;},jump=yes=>{const v=w();if(yes)p=v;};
    while(left-->0){if(p<0||p>=b.length)throw new Error('a building\'s script runs off its end');const c=b[p++];
      switch(c){case 255:return;
        case 254:S.use(b[p++]);break;case 253:S.clear();break;case 252:{const e=b.indexOf(0,p);S.print(T.words(b.subarray(p,e),P.pairs));p=e+1;break;}
        case 251:await pause();break;case 250:S.frame(b[p++]);break;
        case 249:{const n=b[p++],k=await menu(n);p=(b[p+k*2]|b[p+k*2+1]<<8);break;}
        case 248:p=w();break;case 247:{const v=V.v[b[p++]];jump(v);break;}case 246:{const y=await yesno(1);jump(y);break;}
        case 245:await special(b[p++]);break;case 244:V.v[b[p]]=b[p+1];p+=2;break;
        case 243:{const v=V.v[b[p++]];p=b[p+v*2]|b[p+v*2+1]<<8;break;}case 242:break;   /* a half-second's wait: the pause after it has it */
        case 241:V.v[b[p]]+=b[p+1];p+=2;break;case 240:S.at(s8(b[p]),s8(b[p+1]));p+=2;break;
        case 239:{const n=w();jump(G.money>=n);break;}case 238:G.money=Math.max(0,G.money-w());money();break;
        case 237:{const s=b[p++],v=b[p++];jump(G.men.some(m=>m&&m.skill[s]>=v));break;}case 236:jump(G.kit);break;case 235:jump(G.surgery);break;
        case 234:await film(b[p],b[p+1]);p+=2;break;case 233:await joins(b[p++]);break;case 232:{const r=dice()&b[p++];jump(r);break;}
        case 231:{const v=w();jump(wx(v)===G.x&&(v>>8&15)===(G.x>>7));break;}case 230:G.x=wx(w());G.y=wy(w());visit();break;
        case 229:G.money+=w();money();break;case 228:p++;break;   /* a sound: still to come */
        default:break;}}
    throw new Error('a building\'s script never ends');}
  /* someone joins the party, good at one thing */
  async function joins(skill){const i=G.men.findIndex(m=>!m);if(i<0)return;const name=G.next;dice.state[0]=dice.state[1]=0;dice.state[2]=name*391>>8&255;G.next++;if(G.next>=10)G.next=2;
    const two=()=>six()+six(),m={name,body:two(),dex:two(),cha:two(),skill:[],weapon:0,in:8,armour:0,points:0,health:0,flags:0,look:0,step:16,way:-1,pace:0};m.health=m.body*10;for(let k=0;k<7;k++)m.skill.push(dice()&1);m.skill[4]=0;m.skill[skill]=3;if(skill===4)m.health-=m.body*2;G.men[i]=m;
    S.print(say('His name is '));S.print(names(name));S.print(say(' and he will be '));S.print(say('on foot.'));status();await pause();if(!V.v[38]&&dice()&1){V.v[37]=i;V.v[38]=1;V.v[39]=1;V.v[36]=31;}const d=town&&town.doors[G.house];if(d){G.x=d.outX;G.y=d.outY;}}
  const pick=(...a)=>{for(const s of a)if(P.has(s))return say(s);throw new Error('no message '+a[0]);};
  const money10=(v,x)=>{S.w.ink=10;S.print(String(v));S.w.ink=15;};
  const STOCKS=['DefHes','NasDiv','BakPhar'],RANK=['completely unskilled','an amateur','competent','a whiz','a grand master'],FIELD=[' in the use of bows and blades',' when it comes to pistols',' with a rifle or sub'];
  const gun=i=>P.say(['Cudgel','Knife','Sword','VibroBlade','Shortbow','Longbow','Crossbow','Pistol','Rifle','MachineGun','SR Missile','Inferno','LaserPistl','LaserRifle','Flamer'][i]),coat=i=>P.say(['None','Flak Vest','Flak Suit','Lt Env Suit','Hv Env Suit','Ablative'][i]);
  const right=(s,x,y,ink)=>S.line(s,x-s.length,y,ink==null?15:ink,0);
  async function special(n){const A=V.v,J=G.men[0];
    switch(n){
      case 1:return mission();
      case 2:{const k=G.mechs[0]?G.mechs[0].kind:0;if(k===0)S.print(say('Locust, the results'));else{S.print(say(k===1?'Wasp':'Chameleon'));S.print(say(', the results are all'));}break;}
      case 3:G.mechs[0]=null;J.in=8;G.x=wx(0xc2e);G.y=wy(0xc076);visit();break;
      case 4:for(let i=0;i<3;i++)right(String(J.skill[i]*125+75),39,i+S.w.y+5);break;
      case 5:{const s=A[8],v=J.skill[s];S.print(say('By looking at your'));S.print(say(RANK[Math.min(4,v)]));S.print(say(FIELD[s]));if(v===4){S.print(say("I'm afraid that we here"));A[9]=0;}else if(G.money>=v*125+75){G.money-=v*125+75;J.skill[s]++;A[9]=1;money();}else{S.print(say("\r\rI'm afraid you don't"));S.print(say('Come back when you can afford it.'));A[9]=0;}break;}
      case 6:{const w=S.w;right(String(G.money),39,w.y+1,10);A.held=0;G.held=0;for(let i=0;i<3;i++)if(G.stock[i]){S.print(say(STOCKS[i]));right(String(G.stock[i]),39,w.y+w.cy-1,10);G.held++;}if(!G.held)S.print('\r'+say('None'));break;}
      case 7:{if(!G.money){S.print(say('\r\rYou need some cash'));break;}S.clear();S.print(say('Invest in which'));if(S.w.cx)S.print('\r');S.w.cx=0;S.w.cy=1;for(const s of STOCKS)S.print(say(s));const k=await menu(7);S.print(say('\r\rInvest how much'));S.line(say('C-bill account:'),S.w.x,23,15,0);right(String(G.money),39,23,10);let v=await amount();if(v>G.money){v=G.money;S.print(say("\r\rYou don't have that much, but you invest"));}
        if(v){S.print(say('\r\rYou have invested'));money10(v);S.print(say('\x06\x0f in '));S.print(say(STOCKS[k]));S.print(say('bringing your balance in that'));G.stock[k]+=v;G.money-=v;money10(G.stock[k]);S.print('.');money();}else{S.print(say('\r\rYou invest'));S.print(say(' nothing this time.'));}break;}
      case 8:{if(!G.held){S.print(say('\r\rYou have no stock'));break;}S.clear();S.print(say('Sell which stock'));S.w.cx=0;S.w.cy=1;for(const s of STOCKS)S.print(say(s));const k=await menu(7);if(!G.stock[k]){S.print(say("\r\rYou can't sell any"));break;}S.print(say('\r\rSell how much'));S.line(say('Stock account:'),S.w.x,23,15,0);right(String(G.stock[k]),39,23,10);let v=await amount();if(v>G.stock[k]){v=G.stock[k];S.print(say("\r\rYou don't have that much, but you sell"));}
        if(v){S.print(say('\r\rYou have sold'));money10(v);S.print(say('\x06\x0f of '));S.print(say(STOCKS[k]));S.print(say('stock, bringing your'));G.stock[k]-=v;G.money+=v;money10(G.stock[k]);S.print('.');money();}else{S.print(say('\r\rYou sell'));S.print(say(' nothing this time.'));}break;}
      case 9:{const k=(last[A[10]?13:14]||0)-1;A[11]=0;if(k<0)break;const price=P.longs('armourPrice',5)[k];if(G.money>=price){G.money-=price;A[11]=1;money();await give('armour',k+1,armour[k]);}break;}
      case 10:S.w.ink=10;S.print(String(G.money));S.w.ink=15;S.print('.');break;
      case 11:{const k=(A[12]===6?(last[17]||0)+6:A[12]===9?(last[18]||0)+9:last[16]||0)-1;A[11]=0;if(k<0)break;const price=P.longs('weaponPrice',12)[k];if(G.money>=price){G.money-=price;A[11]=1;money();await give('weapon',k+1);}break;}
      case 12:return talk();
      case 13:{const who=[];S.w.cx=0;const y=S.w.cy;G.men.forEach((m,i)=>{if(m){S.print(names(m.name)+'\r');who.push(i);}});const k=await rows(y,who.length);A[14]=who[k];break;}
      case 14:A[14]=others();break;
      case 15:case 21:{const f=n===15?5:6,bit=n===15?1:2,m=G.men[A[14]];if(G.money>=500){G.money-=500;m.skill[f]++;m.flags|=bit;A[14]=1;money();}else A[14]=0;break;}
      case 16:A[15]=G.men[A[14]].flags&1;break;case 22:A[15]=G.men[A[14]].flags&2;break;
      case 17:A[16]=G.mechs.filter(Boolean).length;break;
      case 23:A[25]=G.men.some(m=>m&&m.body*10!==m.health)?1:0;break;
      case 24:{if(A[26]){const c=P.words('healPrice',6)[A[26]-1];if(G.money>=c){G.money-=c;money();await heal(A[26]);}else{S.print('\r');S.print(say('Come back when you can afford it.'));await pause();G.money+=25;money();}}else await heal(0);break;}
      case 25:G.kit=1;break;case 26:G.surgery=1;break;
      case 29:A[16]=0;break;case 31:A[31]=G.men[A[14]].armour;break;
      case 32:return mend(G.men[A[14]]);
      case 36:G.alive=false;break;case 47:if(J.health>5)J.health-=4;break;
      default:throw NOT_YET;}}
  /* the shops' last menu choice: the row under the bar (an item's number in the original) */
  async function rows(y,n){const c={x:S.w.x,y:S.w.y+y,w:S.w.w,n};let k=0;const flip=()=>S.mark(c.x,c.y+k,c.w);flip();for(;;){const e=await event(0);if(!e)continue;if(e.click){const q=(e.click[1]>>3)-c.y,x=e.click[0]>>3;if(x>=c.x&&x<c.x+c.w&&q>=0&&q<n){flip();return q;}continue;}if(e.key==='Enter'||e.key===' '||e.key==='ok'){flip();return k;}if(e.key==='ArrowUp'||e.key==='ArrowDown'){flip();k=(k+(e.key==='ArrowUp'?n-1:1))%n;flip();}}}
  /* ---- gear handed on from one to the next ---- */
  async function give(what,k,points){const arm=what==='armour',nm=i=>arm?coat(i):gun(i);
    for(let guard=0;guard<40;guard++){if(!k)return;const who=G.men.map((m,i)=>m?i:-1).filter(i=>i>=0);
      if(who.length<2){const m=G.men[0];if(arm){m.armour=k;m.points=points;}else m.weapon=k;return;}
      S.clear();S.print(say('Give '));S.print(nm(k));S.print(say(' to:'));for(const i of who){const m=G.men[i];S.print(names(m.name));S.w.cx=10;S.print(nm(arm?m.armour:m.weapon)+'\r');}S.print(say('Drop it'));if(arm)S.print(String(points));
      const c=await menu(4,who.length+1);if(c===who.length)return;const m=G.men[who[c]],old=arm?m.armour:m.weapon,op=m.points;if(arm){m.armour=k;m.points=points;}else m.weapon=k;
      if(old===k){S.at(0,20);await tell(say(arm?'He already has that type':'He already has that weapon'));}k=old;points=op;}}
  async function mend(m){const per=P.bytes('mendPrice',5)[m.armour-1]||0,full=armour[m.armour-1]||0;let lost=full-m.points;if(!lost){await tell(say('Why, this armor'));return;}
    S.print(say('This armor has lost '));if(m.points)S.print(lost+say(' points'));else S.print(say('all'));S.print(say(' of its protective capacity'));S.print(String(per*lost));S.print(say(' C-bills to repair it'));await special(10);S.print(say('  Do you want it'));if(!await yesno(1))return;
    let some=false;while(lost&&G.money>=per){some=true;lost--;G.money-=per;m.points++;}money();if(lost){S.print(say('\r\rYou did not have'));S.print(say(some?'finish the job':'get your armor'));}else S.print(say('\r\rThere you are'));await pause();}
  /* ---- healing ---- */
  const healDice=P.bytes('healDice',32);   /* skill by means: dice to roll; the high half, if any, times over */
  async function heal(by){const hurt=G.men.some(m=>m&&m.body*10!==m.health);if(V.v[41]){msg();await tell(say(hurt?'Your characters need':'Nobody is wounded.'));return;}
    if(!hurt){if(!by){msg();await tell(say('Nobody is wounded.'));}return;}
    let best=0,skill=0;G.men.forEach((m,i)=>{if(m&&m.skill[6]>skill){skill=m.skill[6];best=i;}});S.use(1);S.frame(1);S.clear();let kit=G.kit?2:1;if(skill>=3&&G.surgery)kit=3;if(by){kit=by<=2?2:4;S.print(say('The doctor'));skill=by;}else S.print(names(G.men[best].name));
    if(skill){S.print(say(' uses his '));S.print(say(['First Aid','Adv. First Aid','Field Surgery','Hospital Surgery'][skill>=5?3:skill>=3?skill-2:skill-1]));S.print(say(' skill and his '));S.print(say(['torn cloth','MedKit','Field Surgery Kit','Hospital Facilities'][kit-1]));}else S.print(say(' fumbles with'));S.print(say(' to assist'));S.w.ink=10;
    for(const m of G.men){if(!m||m.health===m.body*10)continue;S.print('\r');S.print(names(m.name));S.print(say(' healing.'));let d=healDice[skill*4+kit-1],by2=1,sum=0;if(d&0xf0){by2=d>>4;d&=15;}while(d--)sum+=six();m.health=Math.min(m.body*10,m.health+sum*by2);}
    S.w.ink=15;await pause();status();V.v[41]=63;}
  /* ---- talking in a house ---- */
  async function talk(){const b=V.v[13];let h=0;while(h<8&&town.building[h]!==b)h++;S.clear();const here=walkers.filter(w=>w.wait>0&&w.from===h);if(!here.length){S.print(say('Nobody here seems'));await pause();return;}
    S.print(say('You look around and see'));const y=S.w.cy;for(const w of here)S.print(w.name+'\r');S.print(say('Done'));const k=await rows(y,here.length+1);if(k===here.length)return;V.v[46]=0;S.clear();
    if(!V.v[4]){S.print(say('Hi, Jason, how are'));S.print(say(['go on a training mission','hone some of my','buy me some of that','buy a new pistol','get me one of those','watch the men work','catch up on my sleep','boogie.','','buy a MedKit','watch some good'][b]));S.print(say("  After I'm done here"));S.print(town.houses[here[k].to]);S.print('.');}
    else S.print(say(['Go away, kid','Wait your turn','Back offa me','Excuse me, but',"I don't have time","What's the big idea","Whatcha lookin'",'Know what you need'][dice()&7]));await pause();}
  /* ---- the written test before the first mission ---- */
  const PARTS=['Intercooler','Hip Unit','Foot Unit','Weather Seal','Foot Casting','Foot Actuator','Shoulder Joint','Leg Mainshaft','Balance Strut','Armor Plating','Elbow Actuator','Myomer Bundle','Antennae Mount','Collective Strut','Stabilizer','Torso Mainframe','Jump Jet Intake','Heat Sink','Gyro Housing','Venting'];
  async function quiz(){if(io.skipQuiz&&io.skipQuiz())return true;win(6);S.frame(0);await tell(say('Before you can go on'));S.look='BTSTATS';let wrong=false;const done=[],ax=P.words('quizAt',20),is=P.words('quizIs',10);
    for(let q=0;q<3;q++){S.px.set(D.art.quiz);S.rect(128,0,128,192,9);S.open(8);S.print(say("Identify this 'Mech"));PARTS.forEach((p,i)=>S.line(say(p),0,i+4,15,0));let n;do n=dice()%10;while(done.includes(n));done.push(n);
      const x=ax[n]-3,y=ax[10+n]-3;S.rect(x,y,x+8,y,15);S.rect(x,y+8,x+8,y+8,15);S.rect(x,y,x,y+8,15);S.rect(x+8,y,x+8,y+8,15);S.rect(128,y+2,x,y+6,15);S.w.cy=0;const k=await rows(4,20);if(k!==is[n])wrong=true;}
    S.look='land';S.px.fill(0);status(true);S.open(4);S.frame(4);if(wrong){win(6);S.frame(0);S.print(say('That was miserable'));V.v[20]=255;await pause();}return !wrong;}
  /* ---- the training missions ---- */
  async function mission(){const n=V.v[0],kind=V.v[2];if(n>1)throw NOT_YET;const J=G.men[0],mech={kind,look:kind?146:0,step:0,way:-1,pace:0,pilot:0};G.mechs=[mech,null,null,null];J.in=0;G.x=wx(0xc3c);G.y=wy(0xc04f);townNo=0;visit();await film(0,0);S.show(true);
    for(let k=0;k<4;k++){turnMech(2);look();await event(18);G.x++;}
    const m=D.maps[townNo-1],ox=G.x&~127,oy=G.y&~127;let was=0,cell=0,found=false,asked=false,steps=0;
    const sx=P.bytes('rubbleX',8),sy=P.bytes('rubbleY',8);let rx=0,ry=0;if(n===0){rx=61;ry=61;}else{const r=dice()&7;rx=sx[r];ry=sy[r];}cell=ry*m.w+rx;was=m.tiles[cell];m.tiles[cell]=n?80:0;land.reset();
    if(n&&kind===0){msg();await tell(say('Other cadets snicker'));S.show(true);}look();
    for(;;){if(G.x-ox<=0x3c&&G.y-oy>=0x49&&G.y-oy<=0x4f){if(found)break;if(!asked){msg();S.print(say("Don't come back here"));await pause();S.show(true);look();}asked=true;}
      const e=await turn(10);if(e==='menu')continue;steps+=1+(mech.sunk>>3||0);
      if(n===0&&!found&&G.x-ox>=0x78&&G.y-oy>=0x7c){found=true;msg();await tell(say("You've made it to the southeast"));S.show(true);look();}
      if(n===1&&!found){const x=(G.x-ox)>>1,y=(G.y-oy)>>1;if(x>=rx-1&&x<=rx&&y===ry+1){found=true;msg();if(kind===0)S.print(say('You realize your Locust'));else{S.print(say("You use your 'Mech's hands"));m.tiles[cell]=was;land.reset();}await pause();S.show(true);look();}}}
    m.tiles[cell]=was;land.reset();V.v[1]=0;if(n===0){if(kind===0)steps-=50;if(found&&steps<215)V.v[1]=1;}else{if(kind)V.v[1]=1;if(J.skill[4]<3)J.skill[4]++;}}
  /* ---- one turn of the world ---- */
  const turnMech=d=>{for(const m of G.mechs)if(m){if(m.way!==d){m.way=d;m.pace=0;}m.step=steps[d*8+2+m.pace];m.pace=m.pace+1&3;}},turnMen=d=>{for(const m of G.men)if(m){if(m.way!==d){m.way=d;m.pace=0;}m.step=steps[64+d*8+2+m.pace];m.pace=m.pace+1&3;}};
  let beat=0;
  async function turn(ticks){const d=io.way();let e=null;
    if(d<0){show();e=await io.event(ticks);}
    if(e&&(e.key==='menu'||e.key===' '||e.key==='Escape'||e.right)){if(!G.mechs[0]||!V.v[10]){await mainMenu();look();return 'menu';}return 'menu';}
    let w=d;if(w<0&&e)w=e.way!=null?e.way:-1;
    if(w>=0){const r=G.mechs.some(Boolean)&&V.v[10]?1:G.rate;for(let k=0;k<r;k++){await step(w);if(G.asked||quit)break;}
      turnMech(w);turnMen(w);seen();if(!G.asked){S.use(4);S.w.ink=15;S.print(P.exact(['\rNorth','\rNortheast','\rEast','\rSoutheast','\rSouth','\rSouthwest','\rWest','\rNorthwest'][w]));}}
    time();if(++beat===3){beat=0;folk();}look();if(w>=0){show();await io.event(G.pace||5,'walk');}return w>=0?'went':'';}
  function time(){const A=V.v;G.turns++;if(A[41])A[41]--;if(A[20])A[20]--;if(A[21])A[21]--;if(A[22])A[22]--;const due=!A[23];A[23]=A[23]-1&255;
    if(due){const all=G.money+G.stock[0]+G.stock[1]+G.stock[2];if(!A[4]&&all<G.allow)G.money+=15;money();const dr=P.words('drift',6);if(A[4]||all<G.allow)for(let i=0;i<3;i++){const q=dr[3+i];if(dr[i]&dice()){G.stock[i]=Math.floor(G.stock[i]*100/q);if(i===2&&G.stock[i]>18000)G.stock[i]=G.stock[i]>>2;}else G.stock[i]=Math.floor(G.stock[i]*q/110);}}}
  /* ---- the menu on the space bar ---- */
  async function mainMenu(){const more=io.rabblings?1:0;Object.assign(S.windows[1],{y:13-more,h:7+more});S.open(1);S.frame(1);S.print(pick('Return to Game\r','Return to game\r'));S.print(pick('\rInspect Character'));S.print(say('\rShow Overhead Map'));if(more)S.print('\rRabblings');const k=await menu(1,7+more,0);if(k===7){back();io.rabblings();return;}
    if(k===1)await settings();else if(k===2)await inspect();else if(k===3)await heal(0);else if(k===4)await load();else if(k===5)await saveGame();else if(k===6)await overview();back();}
  /* what has been walked near stays on the overhead map: a patch each way; with the Mapper, the whole field (a bit for each of a field's eight patches, 16 fields to a row) */
  const seen=()=>{const fx=G.x>>7,py=G.y>>4,px=G.x>>4&7;if(V.v[49]){for(let i=0;i<8;i++)G.seen[((G.y>>7)*8+i)*16+fx]=255;return;}let m=0xe0>>Math.max(0,px-1);if(px===7)m=7;if(px===6)m=7;for(const y of [py-1,py,py+1])if(y>=0&&y<128)G.seen[y*16+fx]|=m;};
  async function overview(){const fx=Math.max(0,Math.min(11,(G.x>>7)-2)),fy=Math.max(0,Math.min(13,(G.y>>7)-1)),px=S.px,tiny=D.art.tiny,dots=P.bytes('dots',256);S.px.fill(0);
    for(let y=0;y<24;y++)for(let x=0;x<40;x++){const X=fx*8+x,Y=fy*8+y;if(!(G.seen[Y*16+(X>>3)]&128>>(X&7)))continue;const p=land.patch(X,Y);
      if(p.kind>127){for(let v=0;v<8;v++)for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=dots[land.tile(X*8+u,Y*8+v)];}
      else{const n=p.kind===16?64:(p.kind>=32?p.kind-16:p.kind)|p.edge,c=n%40*8,r=(n/40|0)*8;for(let v=0;v<8;v++)for(let u=0;u<8;u++)px[(y*8+v)*320+x*8+u]=tiny[(r+v)*320+c+u];}}
    S.line(say('Press any key to return to'),0,24,15,0);const at=((G.y>>1)-fy*64)*320+Math.min(318,(G.x>>1)-fx*64);
    for(;;){const c=dice()&15;[0,1,320,321].forEach(o=>{px[at+o]=c;});show();const e=await io.event(8);if(e)break;}}
  async function settings(){S.clear();S.print('Walking speed\rFilms\rQuit game\rCancel');const k=await rows(0,4);if(k===0){S.clear();S.print(say('Set Movement Rate'));const r=await rows(1,3);G.rate=[1,2,4][r];}else if(k===1){S.clear();S.print(say('Show Outtakes'));G.films=await rows(1,3);}else if(k===2){S.clear();S.print(say('Quitting will'));S.print(say('Are you sure you want to quit?'));if(await yesno(0))quit=true;}}
  const HEALTH=[' looks like Death',' amazingly, is'," can't take another",' is bleeding pretty',' has definitely been',' is grimacing in',' is showing some',' could use some band',' is starting to get',' is just getting warmed',' is the picture of'];
  async function inspect(){S.open(6);S.frame(0);let i=0;if(others()){S.print(say('Examine which character'));S.w.cx=0;const y=S.w.cy;const who=[];G.men.forEach((m,j)=>{if(m){S.print(names(m.name)+'\r');who.push(j);}});i=who[await rows(y,who.length)];S.clear();}
    const m=G.men[i],put=(s,x,y)=>{S.w.ink=15;S.at(x,y);S.print(s);};S.w.ink=10;S.print(say('Name  :'));S.print(say('Bow & Blade'));put(names(m.name),8,0);put(gun(m.weapon),8,1);put(coat(m.armour),8,2);
    S.at(8,4);S.w.ink=15;S.w.x+=8;S.w.w-=8;S.at(0,4);S.print(names(m.name));S.print(say(HEALTH[Math.min(10,m.health/m.body|0)]));S.w.x-=8;S.w.w+=8;
    if(V.v[39]&&V.v[37]===i){S.w.ink=3;S.at(0,8);S.print(say("You don't like the way"));}else if(m.armour){const full=armour[m.armour-1],lost=full-m.points;put(say('Armor '),0,8);if(!lost)S.print(say('has not been'));else{S.print(say('has lost '));if(m.points){S.w.ink=10;S.print(String(lost));}else S.print(say('all'));S.w.ink=15;S.print(say(' of its '));S.print(String(full));S.print(say(' protective points.'));}}
    m.skill.forEach((v,k)=>put(say(['Unskilled','Amateur','Adequate','Good','Excellent'][Math.min(4,v)]),12,k+13));put(G.kit?'Yes':'No',8,21);put(V.v[49]?'Yes':'No',20,21);put(G.surgery?'Yes':'No',19,22);await pause();}
  /* ---- keeping a game (ours: the original's own files are not read yet) ---- */
  const pack=()=>JSON.stringify({game:'battletech',v:1,x:G.x,y:G.y,vars:[...G.v],money:G.money,stock:G.stock,next:G.next,rate:G.rate,films:G.films,alive:G.alive,kit:G.kit,surgery:G.surgery,men:G.men,turns:G.turns,seen:btoa(String.fromCharCode(...G.seen))});
  function unpack(t){const o=JSON.parse(t);if(o.game!=='battletech'||o.v!==1||!Array.isArray(o.men)||o.men.length!==8||!(o.x>=0&&o.x<2048&&o.y>=0&&o.y<2048))throw new Error('not one of this game\'s saves');fresh();G.v.set(o.vars.slice(0,100));for(const k of ['x','y','money','stock','next','rate','films','alive','kit','surgery','men','turns'])G[k]=o[k];if(o.seen)G.seen=Uint8Array.from(atob(o.seen),c=>c.charCodeAt(0));townNo=0;town=null;world();visit();}
  const world=()=>{places[204]=V.v[4]?11:1;places[52]=V.v[50]?12:0;land.reset();};
  async function slots(title){S.open(3);S.frame(3);S.print(title);S.w.cx=0;return rows(1,7);}
  async function saveGame(){const k=await slots(say('Save Game:'));if(k<6){try{await io.save(k,pack());}catch(e){S.clear();S.w.ink=2;await tell(say('Save game failed'));}}}
  async function load(){const k=await slots(say('Load Game:'));if(k<6){let t=null;try{t=await io.load(k);if(t)unpack(t);}catch(e){t=null;}if(!t){S.clear();S.print('There is no saved game there.');await pause();}}}
  async function picture(name){S.look=name;S.px.set(D.art.picture(name));show();const e=await io.event(name==='INFOCOM'?400:0);return e;}
  async function intro(){await picture('INFOCOM');await picture('BTTITLE');S.look='land';fresh();world();S.px.fill(0);status(true);win(6);S.frame(0);for(const t of ['"BattleTech" is a','(C) 1988 and is used','characters and universe','Computer program by','Is this your first time'])S.print(say(t));if(await yesno(1))return;S.print(say('\r\rYou can load a prev'));if(await yesno(1))await load();}
  async function run(skip){S.look='land';if(!skip)await intro();else{fresh();world();}S.px.fill(0);back();while(!quit&&G.alive){await turn(10);}return quit?'quit':'over';}
    /* the pictures have been changed to the other machine's: what shows is drawn again in its colours */
  const repaint=()=>{if(S.look!=='land')return;S.reframe();const now=S.now,w=S.windows.map(q=>({...q}));status();S.use(now);w.forEach((q,i)=>Object.assign(S.windows[i],q));draw();};
  return {G,S,land,run,repaint,overview,paint,picture,fresh,special,script,enter,step,folk,draw,look,status,menu,rows,yesno,film,names,others,six,dice,turn,pack,unpack,heal,give,quiz,world,toward,get town(){return town;},get walkers(){return walkers;},NOT_YET};}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTGame=api;
})(typeof self!=='undefined'?self:this);
