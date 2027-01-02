/* BattleTech: The Crescent Hawk's Inception: fights. Our own code; the rules are the original's, read in its program and checked against its own routines (FORMATS.md, "Fights").
   Units are numbered as in the original: 0-3 our 'Mechs, 4-11 our people on foot, 12-15 enemy 'Mechs, 16-23 enemy people. A round has twelve beats; in each, every unit takes one
   step of its route and may fire one weapon.
     const W = RabBTFight.create(E)      E: what btgame.js lends (its screen, menus, dice, words and the party, G)
     W.foes(mechs, people, where)        sets up enemies:  where 'field', 'arena' or 'hangar'
     await W.fight(kind)                 -1 Rex's rescue, 0 met by chance, 1 a mission, 2 the Arena, 3 the hangar. Afterwards W.fled says whether the party ran
   Nothing here knows how many kinds of 'Mech there are or which may turn up: that is E.rules (btrules.js). */
(function(root){
'use strict';
const need=n=>typeof module!=='undefined'&&module.exports?require('./'+n+'.js'):null,RU=need('btrules')||root.RabBTRules,R=RU.R;
const MECH=u=>u<4||u>11&&u<16,KICK=32,DONE=128,NO=-1;
/* where a hit goes on to when a place is gone: armour to the structure behind it, a limb to the torso beside it, a side to the middle (as 0x2146a does) */
const ON=s=>s>=17&&s<=24?s+11:[29,32,34,18,21,18,0,0,23,21,23][s-25];
/* the sheet's figures for a 'Mech firing and kicking, by the way it faces; its second look stands 8 further on */
const GUN=[[0,2],[120,121],[120,121],[120,121],[8,10],[122,123],[122,123],[122,123],[17],[6,18],[6,18],[6,18],[16],[13,19],[13,19],[13,19]],FOOT=[[2,3],[6,7],[6,7],[6,7],[10,11],[14,15],[14,15],[14,15],[17,3],[5,6],[5,6],[5,6],[16,9],[13,14],[13,14],[13,14]];
/* and for people: a row of twelve figures for each sort of weapon, three to a side */
const ARM=[108,36,36,36,84,84,84,48,48,60,96,96,72,72,60],SIDE=[2,1,1,1,0,3,3,3];
function aimed(w,d){const g=ARM[w]+SIDE[d]*3,l=[32+SIDE[d],g,g+1,g+2];if((w===9||w===14)&&(d===0||d===4))l.push(g+1,g);return l;}
const SPARK=[[34,35,36,37,36,35],[26,27,28,29,28,27],[26,27,28,29,28,27],[26,27,28,29,28,27],[38,39,40,41,40,39],[30,31,32,33,32,31],[30,31,32,33,32,31],[30,31,32,33,32,31]];
function create(E){const {P,G,S,land,dice,six,say,names,toward,tile,WAY}=E,T=P;
  const s8=v=>v<<24>>24,two=()=>six()+six(),menOff=P.bytes('men',16),mechOff=P.bytes('mechs',8),steps=P.bytes('steps',128),arms=P.weapons(33),where=P.bytes('where',44),missiles=P.bytes('missiles',77),moved=P.bytes('moved',24),facing=P.bytes('facing',16),grass=P.bytes('grass',4),arrows=P.bytes('arrows',64),spreadX=P.bytes('spreadX',24),spreadY=P.bytes('spreadY',16);
  const arm=(w,k)=>arms[w*18+k],armName=w=>{let s='';for(let i=0;i<11&&arms[w*18+i];i++)s+=String.fromCharCode(arms[w*18+i]);return s;};
  const V=G.v,W={on:false,fled:false,cam:{x:0,y:0},units:[],path:null,cursor:null,shots:[],messages:2,graphics:true,locked:false,practice:false,arena:false,wrecks:[]};
  const U=W.units,foeMechs=[null,null,null,null],foeMen=Array(8).fill(null);let target=12;
  W.foeMechs=foeMechs;W.foeMen=foeMen;
  const blank=()=>({on:false,x:-999,y:-999,face:NO,seq:NO,was:0,pic:0,step:0,pace:0,dead:false,auto:false,orders:[],route:[],aim:Array(12).fill(NO),sunk:0,tile:0,behind:0});
  const mechNo=u=>u<4?u:u-8,manNo=u=>u<12?u-4:u-8,unitOfMan=i=>i<8?i+4:i+8;
  const mech=m=>m<4?G.mechs[m]:foeMechs[m-4],man=i=>i<8?G.men[i]:foeMen[i-8];
  const ours=u=>u<12,gone=u=>{U[u].on=false;U[u].x=U[u].y=-999;};
  const name=r=>{let s='';for(let i=0;i<15&&r[i];i++)s+=String.fromCharCode(r[i]);return s.trimEnd();};W.name=name;
  const dist=(a,x,y)=>{const u=Math.abs(a.x-x),v=Math.abs(a.y-y);return u>v?v+(u>>1):u+(v>>1);};   /* the longer way is halved, not the shorter: so the original does it, and its ranges are made for it */
  /* ---- what the land does: how deep a unit stands, and what lies behind a 'Mech ---- */
  /* (the original works this out as it draws, so only for those in sight of Jason; the others keep what they had: kept) */
  const insight=(q,big)=>{const x=q.x-W.cam.x,y=q.y-W.cam.y;return x>=(big?-15:-13)&&x<=13&&y>=-12&&y<=(big?14:12);};
  const settle=()=>{for(let u=0;u<24;u++){const q=U[u];if(!q.on||!insight(q,MECH(u)))continue;q.tile=tile(q.x,q.y);q.sunk=E.sunk(q.x,q.y,MECH(u));q.behind=land.tile(q.x+1>>1,(q.y>>1)-1);}};
  /* ---- the picture ---- */
  W.paint=(put,X,Y,w,h,px,stand)=>{const figs=E.fig();
    for(let u=23;u>=0;u--){const q=U[u];if(!q.on)continue;const f=figs[q.pic+q.step];if(!f)continue;const big=f.w===24,low=E.sunk(q.x,q.y,MECH(u));if(big&&stand&&mech(mechNo(u))&&stand(mech(mechNo(u)).id,(u<12?'m':'e')+u%12,X(q.x)+4,Y(q.y)+5,Math.min(low,f.h),[q.x,q.y],q.seq>=0?q.seq:q.face,q.act))continue;if(!big&&stand&&stand(u>11?'raider':q.pic===150?'hero':'friend',(u<12?'m':'e')+u%12,X(q.x)+4,Y(q.y)+7,Math.min(low,f.h),[q.x,q.y],q.seq>=0?q.seq:q.face,q.act))continue;put(f,X(q.x)-(big?8:0),Y(q.y)-(big?16:0),Math.min(low,f.h));}
    const dot=(x,y,c)=>{if(x>=0&&x<w&&y>=0&&y<h)px[y*w+x]=c;};
    /* in the original's own picture, its own signs: the unit whose turn it is stands on its colours turned over, the route is a row of its little arrows, and so is the place pointed at */
    if(!stand&&w===216){const flip=(x0,y0,n,c)=>{for(let y=Math.max(0,y0);y<Math.min(h,y0+n);y++)for(let x=Math.max(0,x0);x<Math.min(w,x0+n);x++)px[y*w+x]^=c;};
      if(W.mark){const q=U[W.mark-1];if(q&&q.on)MECH(W.mark-1)?flip(X(q.x)-8,Y(q.y)-16,24,15):flip(X(q.x),Y(q.y),8,15);}
      if(W.path){let x=W.path.x,y=W.path.y;for(const [dx,dy] of W.path.route){x+=dx;y+=dy;const k=WAY.findIndex(v=>v[0]===dx&&v[1]===dy);if(k<0)continue;for(let v=0;v<8;v++)for(let u=0;u<8;u++)dot(X(x)+u,Y(y)+v,arrows[k*8+v]>>7-u&1?15:0);}}
      if(W.cursor)flip(X(W.cursor.x),Y(W.cursor.y),8,P.amiga?3:14);}
    else{
    if(W.path){let x=W.path.x,y=W.path.y;const line=(x0,y0,x1,y1)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let i=0;i<=n;i++){const a=Math.round(x0+(x1-x0)*i/n),b=Math.round(y0+(y1-y0)*i/n);dot(a,b,15);dot(a+1,b,15);}};
      for(const [dx,dy] of W.path.route){line(X(x)+4,Y(y)+4,X(x+dx)+4,Y(y+dy)+4);x+=dx;y+=dy;}}
    const box=(x,y,a,b,c)=>{for(let i=0;i<a;i++){dot(x+i,y,c);dot(x+i,y+b-1,c);}for(let i=0;i<b;i++){dot(x,y+i,c);dot(x+a-1,y+i,c);}};
    if(W.mark){const q=U[W.mark-1];if(q&&q.on)MECH(W.mark-1)?box(X(q.x)-9,Y(q.y)-17,26,26,15):box(X(q.x)-1,Y(q.y)-1,10,10,15);}
    if(W.cursor){const x=X(W.cursor.x),y=Y(W.cursor.y);box(x,y,8,8,14);box(x-1,y-1,10,10,0);}}
    for(const s of W.shots){if(s.f)put(figs[s.f],X(s.x/8)|0,Y(s.y/8)|0,0);else for(const [x,y] of s.dots)dot(X(x/8)|0,Y(y/8)|0,s.c);}};
  const view=u=>{W.cam.x=U[u].x;W.cam.y=U[u].y;},show=()=>E.look();
  const key=async()=>{S.print('\r'+say('Press a key.').trim());await E.pause();};
  const note=async s=>{E.msg();await E.tell(s);show();};
  const rest=async()=>{if(G.speed>=5)await E.pause();else if(W.graphics||W.messages)await E.event(G.speed*35);};
  /* ---- movement ---- */
  /* how far a 'Mech can go: hips, other leg joints and heat slow it */
  function points(m,mode){W.legs=0;W.hot=0;const q=mech(m),r=q.rec;let p=r[R.walk];if(mode===2)p=r[R.jump];
    else{const a=r[R.left],b=r[R.right];if(!((a|b)&8)){p=1;W.legs=1;}else{if(!(a&8)||!(b&8)){p=(p>>1)+(r[R.walk]&1);W.legs=1;}for(const k of [4,2,1]){if(!(a&k)){p--;W.legs=1;}if(!(b&k)){p--;W.legs=1;}if(W.legs&&!p)p=1;}}
      W.hot=q.heat/5|0;p-=W.hot;if(mode===1)p+=(p>>1)+(r[R.walk]&1);}
    return q.heat===30||p<0?0:p;}
  /* and a man: by his dexterity, half in heavy armour. The original looks up enemy men four places early, so they are as quick as one of ours, or slow: kept */
  function paces(n){if(n>=12)return 6;const q=G.men[n-4];let p=Math.max(3,(q?q.dex:0)*3>>2);if(q&&q.armour>1)p>>=1;return Math.min(8,p);}
  const TRY=[0,1,-2,3,-4,5,-6,7];
  /* one step from a place towards another, past what is in the way. -> [dx,dy] or null */
  function pace(u,a,X,Y){const q=U[u],d=toward(a.x,a.y,X,Y);W.stop=false;if(d<0)return null;const t=d-a.way&7;let w=a.way;if(t)w=t<5?w+1&7:w-1&7;
    for(const k of TRY){w=w+k&7;const [dx,dy]=WAY[w],x=a.x+dx,y=a.y+dy,t=x+1>>1;if(land.tile(t,y>>1)>=85)continue;if(q&&MECH(u)&&land.tile(x&1?t-1:t+1,y>>1)>=85)continue;
      if(q&&blocked(u,x,y)){if(x===X&&y===Y)W.stop=true;continue;}a.x=x;a.y=y;a.way=w;return [dx,dy];}return null;}
  /* is the place taken? People stop people and 'Mechs; 'Mechs stop 'Mechs and their own people */
  function blocked(u,x,y){for(let v=0;v<24;v++){const q=U[v];if(v===u||q.x<-900||q.y!==y)continue;const d=Math.abs(q.x-x);if(MECH(u)){if(q.on&&(MECH(v)?d<3:ours(v)===ours(u)&&d<2))return true;}else if(MECH(v)?d<2:d===0)return true;}return false;}
  /* an enemy on foot under a 'Mech's foot */
  async function crush(u,x,y){for(let v=ours(u)?16:4,n=v+8;v<n;v++){const q=U[v];if(!q.on||q.y!==y||Math.abs(q.x-x)>=2)continue;const i=manNo(v);E.win(4);S.w.ink=2;if(W.messages)S.print((i>=8?say('Enemy human'):names(man(i).name))+say(' is squashed underfoot.'));S.w.ink=15;await E.hear(9);await rest();mark(126,q.x,q.y);gone(v);killMan(i);}}
  function killMan(i){if(i<8){G.men[i]=null;if(i<2){G.alive=false;G.lost=i;}}else foeMen[i-8]=null;}
  function mark(k,x,y){G.marks.push([k,x,y]);if(G.marks.length>64)G.marks.shift();}
  const COST=[9,3,12,6];
  /* the orders turned into a route, as far as the points go. Hard ground costs 2, woods 3; a jump clears both */
  function route(u,left){const q=U[u],X0=q.x,Y0=q.y,a={x:q.x,y:q.y,way:q.face<0?0:q.face};q.route=[];
    for(const o of q.orders){if(ours(u)&&!q.auto||q.face<0){const d=toward(a.x,a.y,o.x,o.y);a.way=d<0?7:d;}W.stop=false;
      while(left>0&&!(a.x===o.x&&a.y===o.y)&&!W.stop){const s=pace(u,a,o.x,o.y)||[0,0];if(q.route.length<24)q.route.push(s);const c=(a.x^X0)&1,r=(a.y^Y0)&1;let m=COST[r*2+c];if(c&&X0&1)m^=10;if(r&&Y0&1)m^=5;const t=land.tile((X0>>1)+((a.x-X0+13)>>1)-6+(c&X0&1),a.y>>1);let n=1;   /* (from an odd place the original looks a tile to the side here: kept) */
      if(o.way!==2&&t<64&&t&m)n=(t&240)===32?3:2;left=Math.max(0,left-n);}}
    return {x:a.x,y:a.y,left};}
  const reach=u=>u<4?points(u,U[u].orders.length?U[u].orders[0].way:0):u<12?paces(u):u<16?points(u-8,U[u].orders.length?U[u].orders[0].way:0):paces(u-8);
  /* ---- seeing and ranges ---- */
  /* does the straight way to a place cross a wall? The steps over the tiles are counted as the original counts them */
  function sees(u,v){const q=U[u],X=U[v].x,Y=U[v].y;if(W.arena&&v===13)return true;let x=q.x,y=q.y,tx=x+1>>1,ty=y>>1,a=x&1?0:1,b=y&1,d=toward(x,y,X,Y);if(land.tile(tx,ty)>=85)return false;
    for(let n=0;n<4000&&!(x===X&&y===Y);n++){const k=toward(x,y,X,Y),t=k-d&7;if(t)d=(t>=5?d-1:d+1)&7;const [dx,dy]=WAY[d];x+=dx;y+=dy;if(dx){a=dx+a&1;if(!a)tx+=dx;}if(dy){b=dy+b&1;if(!b)ty+=dy;}if(land.tile(tx,ty)>=85)return false;}return true;}
  /* 0 short, 1 medium, 2 long, 3 out of range */
  function band(from,v,w){let x=U[v].x,y=U[v].y;if(MECH(v)&&dist(from,x,y)>3){if(x>from.x)x--;else if(x<from.x)x++;if(y>from.y)y-=2;}const d=dist(from,x,y);let m=arm(w,14)&31,s=arm(w,14)>>5;if(arm(w,12)<128&&w!==KICK){m*=3;s*=3;}return d<s?0:d<m?1:d<arm(w,15)?2:3;}
  const RANGE=['Short','Med','Long','OUT'],range=k=>say(RANGE[k]);
  /* a 'Mech's weapons in their order: [{w, slot, broken}] */
  const weapons=r=>{const l=[];for(let i=R.slots;i<86;i++){const v=r[i]&127;if(v>15&&v<33)l.push({w:v-1,slot:i,broken:r[i]>127});}return l;};W.weapons=weapons;
  const ready=(r,n)=>{const w=weapons(r)[n];return !w||r[R.ammo+n]===0?NO:w.broken?DONE:w.w;};
  /* ---- the computer's choices, for the enemy and for any of ours left to it ---- */
  function think(u){const q=U[u],foe=u>=12,me=MECH(u);q.orders=[];if(!foe)q.auto=true;const mode=me&&!mech(mechNo(u)).heat?1:0,left=me?points(mechNo(u),mode):paces(foe?u-8:u);
    let best=32767,t=23;const scan=(from,n)=>{for(let v=from;v<from+n;v++){const o=U[v];if(!o.on||W.arena&&v===13||foe&&V[39]&&V[37]+4===v)continue;const d=dist(q,o.x,o.y);if(d<best){best=d;t=v;}}return best<32767;};
    const mine=foe?0:12,men=foe?4:16;if(me?!scan(mine,4)&&!scan(men,8):!scan(men,8)&&!scan(mine,4)){q.aim.fill(NO);q.route=[];return;}
    let X=U[t].x,Y=U[t].y,near;if(!me)near=arm(man(manNo(u)).weapon,14)>>5;else{near=255;for(const w of weapons(mech(mechNo(u)).rec))if(!w.broken)near=Math.min(near,arm(w.w+1,14)&224);near=near===255?0:near>>3;}   /* (the original looks one weapon too far on here: kept) */
    let can=sees(u,t);if(!me&&MECH(t)){W.fled=!foe;if(foe)W.running=true;if(q.x>X)X=q.x+6;else if(q.x<X)X=q.x-6;if(q.y>Y)Y=q.y+6;else if(q.y<Y)Y=q.y-6;can=false;near=0;}   /* people run from 'Mechs */
    if(!near||!can)q.orders=[{way:mode,x:X,y:Y}];else if(best>near){const dx=Math.sign(X-q.x),dy=Math.sign(Y-q.y);let x=q.x,y=q.y;while(best-->near){x+=dx;y+=dy;}q.orders=[{way:mode,x,y}];}
    if(!me){q.aim[0]=!foe&&V[39]&&V[37]+4===u?NO:t;}
    else{if(MECH(t)&&sees(u,t)&&Math.abs(U[t].x-q.x)<=3&&Math.abs(U[t].y-q.y)<2){q.seq=NO;q.orders=[];q.face=toward(q.x,q.y,U[t].x,U[t].y);}
      const m=mech(mechNo(u));q.aim.fill(NO);if(m.heat<30){for(let i=0;i<10;i++)if(ready(m.rec,i)!==NO)q.aim[i]=t;q.aim[11]=t;}else q.orders=[];}
    route(u,left);}
  W.think=think;
  /* ---- the player's orders ---- */
  const plan=(u,y)=>{view(u);W.path=null;W.mark=u+1;let e={x:U[u].x,y:U[u].y};if(u<12){e=route(u,reach(u));W.path={x:U[u].x,y:U[u].y,route:U[u].route.filter(s=>s[0]||s[1])};}show();return e;};
  const unitName=(u,more)=>{S.w.ink=15;if(u<4){const m=mech(u);S.print(names(G.men[m.rec[R.pilot]]?G.men[m.rec[R.pilot]].name:0)+"'s "+name(m.rec));return;}const i=u-4,m=man(i);S.print(names(m.name));if(V[39]&&V[37]===i&&more){S.print(' looks very suspicious to you.');G.warned=true;return;}
      S.print(E.health(m));S.at(0,7);S.w.ink=10;S.print('Weapon:\r\rArmor:');S.w.ink=15;S.at(0,8);S.print(E.gun(m.weapon));S.at(0,10);if(!m.armour)S.print('None');else if(!m.points){S.w.ink=E.tint(11,8);S.print('Ruined');}else{if(m.points!==E.armour[m.armour-1])S.w.ink=E.tint(3,14);S.print(E.coat(m.armour));}S.w.ink=15;};
  async function orders(){let u=U.findIndex((q,i)=>i<12&&q.on),row=null;for(;;){const q=U[u],m=u<4;if(W.locked)q.auto=false;E.win(4);unitName(u,false);S.w.ink=15;if(q.auto){S.print('\r'+say('The computer is currently'));think(u);}plan(u);
      E.win(3);S.print(m?'Walk\rRun\rJump\rUse Weapons\rKick\rComputer\rScan Unit\rNext Unit\rFlee\rBegin Fight':'Move\rClear Moves\rUse Weapon\rComputer\rScan Unit\rNext Unit\rFlee\rBegin Fight');const n=m?10:8;
      const k=await E.rows(0,n,row==null||row>=n?n-1:row);row=k;const what=m?['walk','run','jump','weapons','kick','computer','scan','next','flee','fight'][k]:['move','clear','weapon','computer','scan','next','flee','fight'][k];
      if(what==='fight'||what==='flee'){W.path=null;W.mark=0;return what==='flee';}
      if(what==='next'){do u=(u+1)%12;while(!U[u].on);row=u<4?7:5;}
      else if(what==='walk'||what==='run'||what==='jump'||what==='move')await move(u,m?k:0);
      else if(what==='clear'){q.orders=[];q.auto=false;}
      else if(what==='computer'){if(!W.locked)think(u);}
      else if(what==='scan')await scan(u);
      else if(what==='kick'){const r=mech(u).rec;E.win(4);if(r[R.left]&8&&r[R.right]&8){S.print(say('Choose the enemy to kick'));const t=await pick(u,KICK);if(t!=null)q.aim[11]=t;}else{S.print(say("This 'Mech can't kick"));await E.pause();}}
      else if(what==='weapons')await choose(u);else if(what==='weapon')await draw1(u);}}
  const DO=['walk','run','jump'];
  async function move(u,way){const q=U[u];if(q.auto){q.orders=[];q.auto=false;}
    if(u<4&&q.orders.length&&q.orders[0].way!==way&&(way!==2||mech(u).rec[R.jump])){const was=q.orders[0].way;E.win(4);S.print(say('This mech is now')+DO[was]+(was===1?'n':'')+say('ing.')+'\r'+say('Do you wish to')+DO[way]+say(' instead?'));if(!await E.yesno(1))return;S.clear();S.print(say('All your current movement')+'\r'+say('Press a key to enter new'));q.orders=[];plan(u);await E.pause();}
    let left=u<4?points(u,way):paces(u),end=route(u,left);E.win(4);const legs=W.legs,hot=W.hot;
    if(!end.left){if(way===2&&u<4&&!mech(u).rec[R.jump])S.print(say("This 'Mech has no jump"));else if(u<4&&mech(u).heat===30)S.print(say("This 'Mech has overheated"));
      else if(u<4&&(legs||hot)){S.print(say('Movement is inhibited'));S.print(say(legs?'leg damage.':"this 'Mech's heat"));}else{S.print("You can't "+(u<4?DO[way]:'move')+say(' any further this turn'));if(u<4&&way!==1)S.print('\r'+say('You might move farther').trim());}await key();return;}
    S.print('You have '+end.left+' movement point'+(end.left>1?'s':'')+' left.  Move the cursor to where you want to go.');
    /* one more place is added to the orders, and follows the cursor until it is settled */
    const c={x:end.x,y:end.y},at=q.orders.length;W.cursor=c;show();
    for(;;){const e=await E.event(0);if(!e)continue;if(e.key==='Enter'||e.key===' '||e.key==='ok'||e.key==='Escape'){if(e.key==='Escape')q.orders.length=at;break;}let x=c.x,y=c.y;
      if(e.click){if(e.click[0]<104)break;x=q.x+(e.click[0]>>3)-26;y=q.y+(e.click[1]>>3)-12;if(x===c.x&&y===c.y)break;}else if(e.way!=null&&e.way>=0){x+=WAY[e.way][0];y+=WAY[e.way][1];}else if(/^Arrow/.test(e.key||'')){const d=WAY[{ArrowUp:0,ArrowRight:2,ArrowDown:4,ArrowLeft:6}[e.key]];x+=d[0];y+=d[1];}else continue;
      if(Math.abs(x-q.x)>13||Math.abs(y-q.y)>12)continue;c.x=x;c.y=y;q.orders.length=at;if(at<12&&!q.orders.some(o=>o.x===x&&o.y===y))q.orders.push({way,x,y});plan(u);}
    W.cursor=null;S.clear();}
  /* choosing an enemy for a weapon: a unit's number, or null */
  async function pick(u,w){for(let guard=0;guard<99;guard++){if(!U[target].on){target=target===23?12:target+1;continue;}const t=target;
      E.win(3);S.print('Target here\rNext enemy\rCancel');S.use(4);plan(t);S.w.ink=10;S.at(0,4);S.print('Target:');S.at(0,5);S.w.ink=15;S.print((t>15?'Human':name(mech(t-8).rec)).padEnd(11));S.w.ink=10;S.at(0,6);S.print('Range:');S.w.ink=15;S.at(0,7);S.print(range(band(U[u],t,w)).padEnd(6));
      S.w.ink=10;S.at(0,8);S.print(t>15?'Weapon:':''.padEnd(11));S.w.ink=15;S.at(0,9);S.print((t>15?E.gun(man(t-8).weapon):'').padEnd(11));S.use(3);const k=await E.rows(0,3);if(k===0)return t;if(k===2)return null;target=t===23?12:t+1;}return null;}
  async function choose(u){const q=U[u],m=mech(u),r=m.rec;q.auto=false;E.win(4);if(m.heat===30){S.print(say("This 'Mech has overheated"));await key();q.aim.fill(NO);return;}
    if(r[R.sensors]===1){S.print(say("This Mech's sensors are damaged"));await E.pause();}if(r[R.sensors]>=2){S.print(say("This Mech's sensors are destroyed"));await E.pause();return;}
    for(;;){plan(u);E.win(4);S.print(say('Select the weapon to fire'));const l=weapons(r),w=S.windows[5],old={...w};Object.assign(w,{h:l.length+2,y:22-l.length});E.win(5);S.frame(0);S.w.ink=10;S.print('Weapon     Ammo Target');
      l.forEach((g,i)=>{const t=q.aim[i];S.at(0,i+1);S.w.ink=g.broken?E.tint(11,8):t>=0?E.tint(3,14):15;S.print(armName(g.w));S.at(11,i+1);if(g.broken){S.print('Destroyed');q.aim[i]=NO;return;}const a=r[R.ammo+i];S.print(a===255?'Full':a===0?'Out':String(a).padStart(3));S.at(16,i+1);if(t>=0&&t<24&&!U[t].on)q.aim[i]=NO;if(q.aim[i]>=0){S.print(t>15?'Human':name(mech(t-8).rec).slice(0,7));S.at(23,i+1);S.print(' '+range(band(q,t,g.w)));}else S.print('None');});
      S.at(0,l.length+1);S.w.ink=15;S.print('Done');const k=await E.rows(1,l.length+1);Object.assign(w,old);if(k===l.length)break;const g=l[k];
      if(g.broken||!r[R.ammo+k]){E.win(4);S.print(say(g.broken?'That weapon has been':'That weapon is out of'));await E.pause();continue;}
      if(q.aim[k]>=0){E.win(4);S.print(say('That weapon is already'));if(!await E.yesno(1))continue;}q.aim[k]=NO;E.win(4);S.print(say('Choose the enemy to shoot'));show();const t=await pick(u,g.w);if(t!=null)q.aim[k]=t;show();}
    show();}
  async function draw1(u){const q=U[u],m=man(u-4),w=m.weapon,t=q.aim[0];q.auto=false;plan(u);E.win(4);if(t>=0&&t<24&&U[t].on){S.print(say('You are using your ')+E.gun(w)+say(' against a ')+(t>15?'Human':name(mech(t-8).rec))+' at '+range(band(q,t,w))+say(' range already'));if(!await E.yesno(1))return;S.clear();}
    S.print('Use your\r'+E.gun(w)+'\ragainst:');const n=await pick(u,w);q.aim[0]=n==null?NO:n;}
  async function scan(u){E.win(3);S.print('Scan...\rFriends\rEnemies\rCancel');const k=await E.rows(1,3);if(k===2)return;let big=true;if(k===1){if(u>3){if(U.some((q,i)=>i>11&&i<16&&q.on)){E.win(4);S.print(say('You can only see and'));await E.pause();}big=false;}else if(mech(u).rec[R.sensors]>=2){E.win(4);S.print(say('Because your sensors'));await E.pause();big=false;}}
    const all=[];for(let v=k*12;v<k*12+12;v++)if(U[v].on&&(big||!MECH(v))&&!(W.arena&&v>12))all.push(v);if(!all.length){E.win(4);S.print(say('There are no enemy humans'));await key();return;}
    for(let i=0;;i=(i+1)%all.length){const v=all[i];E.win(4);if(v<12)unitName(v,true);else if(v<16)S.print('Enemy\r'+name(mech(v-8).rec));else{S.print(say('Enemy human')+E.health(man(v-8)));S.at(0,7);S.w.ink=10;S.print('Weapon:');S.w.ink=15;S.at(0,8);S.print(E.gun(man(v-8).weapon));}
      if(v>11){S.w.ink=10;S.print('\rDirection:');S.w.ink=15;const d=toward(U[u].x,U[u].y,U[v].x,U[v].y);if(d>=0)S.print(E.ways[d]);}plan(v);const more=MECH(v)&&big;E.win(3);S.print('Scan...\rNext Unit\r'+(more?'Detail Scan\r':'')+'Done');const a=await E.rows(1,more?3:2);if(a===0)continue;if(more&&a===1){await E.detail(mech(mechNo(v)),v<4);show();i--;continue;}break;}}
  /* ---- damage ---- */
  const live=(r,o,n)=>{let c=0;for(let i=0;i<n;i++)if(r[o+i]&&r[o+i]<128)c++;return c;};
  const breakOne=(r,o,n)=>{if(!live(r,o,n))return 0;let i=dice()&3;if(i>=n)i=0;while(!r[o+i]||r[o+i]>127)i=(i+1)%n;r[o+i]|=128;return 1;};
  const PART={28:[51,7],29:[58,7],30:[79,2],31:[85,1],32:[83,2],33:[65,7],34:[72,7],35:[81,2]};
  /* a hit on the structure: what breaks inside. W.dead is set when the 'Mech is finished */
  function critical(r,s){const all=!r[s],q=two();let n=q<8?1:(q-8>>1)+1;const [o,k]=PART[s];W.crit=W.messages>0;
    if(all){for(let i=0;i<k;i++)if(r[o+i])r[o+i]|=128;if(s===28)r[R.left]&=15;else if(s===33)r[R.right]&=15;else if(s===30)r[R.left]&=240;else if(s===35)r[R.right]&=240;return;}
    for(let guard=0;n>0&&guard<2000;guard++){
      if(s===31){const d=six();if(d===1||d===6){if(r[R.life]){if(r[R.life]!==255)r[R.life]=255;n--;}}else if(d===2||d===5){if(r[R.sensors]<2){r[R.sensors]++;n--;}}else if(d===3){n=0;r[31]=0;W.dead=true;}else n-=breakOne(r,85,1);}
      else if(s===32){if(six()<=3){n--;if(six()<=3){if(++r[R.gyro]>=2){n=0;r[32]=0;W.dead=true;}}else if(++r[R.engine]>=3){n=0;r[32]=0;W.dead=true;}}else n-=breakOne(r,83,2);}
      else if(s===29||s===34){if(!live(r,o,7))n=0;else n-=breakOne(r,o,7);}
      else{const leg=s===30||s===35,act=s===28||s===30?R.left:R.right,half=leg?15:240,top=leg?16:256;if(!(r[act]&half)&&!live(r,o,k)){n=0;continue;}const d=six();if(d>=3&&r[act]&half){const bit=top>>d-2;if(r[act]&bit){r[act]&=~bit;n--;}}else n-=breakOne(r,o,k);}}}
  W.critical=critical;
  /* a 'Mech is finished: its men jump clear */
  function wreck(u,say1){const m=mechNo(u),q=mech(m),b=U[u];b.on=false;b.dead=true;for(const o of U)for(let i=0;i<12;i++)if(o.aim[i]===u)o.aim[i]=NO;W.wrecks[m]=q;
    if(m<4){G.mechs[m]=null;const out=(i,dx)=>{if(i===255||!G.men[i])return;G.men[i].in=8;const o=U[i+4];o.on=true;o.x=b.x+dx;o.y=b.y;};out(q.rec[R.pilot],0);out(q.rec[R.rider],1);say1.push('\x06\x0a\rMen eject!');}
    else{foeMechs[m-4]=null;if(W.arena){if(m===4){foeMechs[1]=null;U[13].on=false;}else if(m===5)E.hole(true);}}
    W.crit=W.armOff=false;if(!(W.arena&&u===13)&&W.messages)say1.unshift('\x06\x0a\rMech is destroyed!');}
  /* what a hit of so many points does to a 'Mech, from the place it lands on */
  function strike(u,s,d,words){const r=mech(mechNo(u)).rec;while(d>0){const have=r[s];if(d<=have){if(d===have&&(s===28||s===33))W.armOff=true;r[s]-=d;d=0;if(s>27&&s<36)critical(r,s);if((s===31||s===32)&&!r[s]){wreck(u,words);return true;}}
      else{d-=have;r[s]=0;if(have&&(s===28||s===33))W.armOff=true;if(s>27&&s<36)critical(r,s);s=ON(s);if(!s||W.dead){wreck(u,words);return true;}}}return false;}
  W.strike=strike;
  /* a miss may set the cover alight */
  function fire(u,dx,dy){const n=two();if(n<5||n>9)mark(124,U[u].x+dx,U[u].y+dy);}
  const less=(r,a)=>{const v=r[a];return (v&4?0:1)+(v&2?0:1)+(v&1?0:1);};
  /* (for an enemy the original looks past its table of 'Mechs, into the map of what has been explored: it kicks badly until that part is walked. Kept) */
  const legs=(u,r,a)=>u<12?less(r,a):less(G.seen,u*125+a-1000);
  /* what has to be rolled on two dice, before the target's cover */
  function odds(u,v,w,bandNo,went){const q=U[u],me=MECH(u),m=me?mech(mechNo(u)):null,who=me?m.rec[R.pilot]:manNo(u);let n=bandNo*2+4;if(w===KICK)n=3+legs(u,m.rec,R.left)+legs(u,m.rec,R.right);n+=(q.orders.length?q.orders[0].way+1:0)+moved[went[v]];if(me){if(m.rec[R.sensors])n+=2;for(const h of [8,13,17,24])if(m.heat>=h)n++;}
    const p=man(who===255?0:who);return n-(p?p.skill[arm(w,16)]||0:0);}   /* an enemy 'Mech has no pilot of its own: the original reads Jason's skill for it, and so do we */
  W.odds=odds;
  const PLACE=['Left Torso','Left Leg','Left Arm','Left Rear Torso','Right Torso','Right Leg','Right Arm','Right Rear Torso','Center Torso','Head','Rear Center Torso'],AT={17:2,18:0,19:1,20:9,21:8,22:6,23:4,24:5,25:3,26:10,27:7};
  async function shoot(u,i,went){const q=U[u],v=q.aim[i];if(v===NO||v&DONE)return false;const me=MECH(u),m=me?mech(mechNo(u)):null;if(me&&m.heat>=30)return false;let w;
    if(!me)w=man(manNo(u)).weapon;else if(i===11){if(!(m.rec[R.left]&8&&m.rec[R.right]&8)){q.aim[11]=NO;return false;}w=KICK;}else{w=ready(m.rec,i);if(w===NO){q.aim[i]=NO;return false;}}
    if(w&DONE)return false;const t=U[v];if(!t.on){q.aim[i]=NO;return false;}const b=band(q,v,w);if(b>2)return false;let d=toward(q.x,q.y,t.x,t.y);if(d<0)d=0;if(!sees(u,v))return false;
    if(!me&&ours(u)){const s=arm(w,16),k=u-4;if(V[88+k]===s){V[80+k]++;if(!V[80+k]&&G.men[k].skill[s]<4)G.men[k].skill[s]++;}else{V[88+k]=s;V[80+k]=0;}}   /* practice: 256 shots with one sort of weapon */
    if(me&&i<11&&m.rec[R.ammo+i]!==255)m.rec[R.ammo+i]--;
    let n=odds(u,v,w,b,went);if(me)m.hot+=arm(w,13)&15;const words=[],full=W.messages===2;if(W.messages)E.win(4);S.w.ink=ours(u)?15:E.tint(3,14);const spectator=W.arena&&v===13;
    if(W.messages){const who=me?m.rec[R.pilot]:manNo(u);if(full)S.print(ours(u)?names(G.men[who]?G.men[who].name:0)+(me?"'s Mech ":''):say('An enemy ')+(me?'Mech ':'human'));if(w===KICK)S.print(full?'kicks':'Kick');else{if(full)S.print(me?'uses a ':' uses a ');S.print(armName(w));}
      if(full){S.print(' on ');if(!ours(v)||spectator)S.print(spectator?'a Spectator.':say('an enemy ')+(MECH(v)?'Mech.':'human.'));else if(MECH(v)){const p=G.men[mech(v).rec[R.pilot]];S.print((p?names(p.name):names(0))+"'s Mech.");}else S.print(names(man(v-4).name)+'.');}}
    let hit=false,killed=false,dead=false;W.crit=W.armOff=W.dead=false;const hot=w>15&&w<19||w===11;
    if(!MECH(v)){const o=man(manNo(v));n+=t.sunk>>1;let hurt=127,shots=arm(w,12);if(shots&128){hurt=arm(w,11)&15;for(let k=arm(w,11)>>4;k>0;k--)hurt+=six();}shots&=127;if(!hurt)hurt=1;
      if(two()<n){words.push('\rMissed!');shots=0;if(t.sunk&&hot&&t.tile>15&&t.tile<64)fire(v,-1,0);}else words.push('\rHit!');
      for(;shots>0;shots--){hit=true;if(o.points){if(o.points>=hurt>>1){hurt>>=1;o.points-=hurt;}else{hurt-=o.points;o.points=0;}}o.health=Math.max(0,o.health-hurt);}
      killed=!o.health;}
    else{n+=t.sunk>>3;const r=mech(mechNo(v)).rec,was=t.seq<0?t.was:t.seq,side=facing[7-d+was];let s=where[side*11+two()-2],hurt=arm(w,11);if(w===KICK){hurt=m.rec[R.tons]/5|0;s=where[(dice()&8)+1];}
      if(!(arm(w,12)&128)){if(arm(w,12)>1)hurt*=missiles[(two()-2)*7+arm(w,12)-2];
        if(two()<n){words.push('\rMissed!');hurt=0;if(t.sunk&&hot&&t.tile>15&&t.tile<64)fire(v,0,-1);if(t.behind>=85)mark(127,t.x,t.y&1?t.y-2:t.y-1);}
        else{hit=true;words.push('\r\x06\x02Hit '+PLACE[AT[s]]+'.');}
        if(w===11&&hurt){mech(mechNo(v)).burn=3;hurt=0;}if(hurt)dead=strike(v,s,hurt,words);if(W.crit&&!dead)words.push('\rCritical!');}}
    if(W.log)W.log([u,v,w,+hit,dice.state.join(),n,t.sunk,t.tile]);await action(u,v,w,d,hit,killed,dead,words,went);return true;}
  /* ---- what is seen of it ---- */
  async function action(u,v,w,d,hit,killed,dead,words,went){const q=U[u],t=U[v],old=q.step,pics=W.graphics&&G.alive;if(killed)words.push('\rKilled him!');
    if(pics){q.act=[d,w===KICK];if(q.seq>=0)q.was=q.seq;const l=MECH(u)?(w===KICK?FOOT:GUN)[d+(q.pic?8:0)]:aimed(w,d);for(const f of l){q.step=f;show();await E.event(5);}
      /* what each weapon sounds like (0x25468); a kick has no noise of its own */
      const bang=w<3?10:w===23||w===9||w>18&&w<23?3:w===3?5:w===7||w===8?6:w>3&&w<7?7:0;if(bang)await E.hear(bang);
      const fly=w===10||w===11||w>24&&w<32,beam=w===12||w===13||w>14&&w<19;
      if(fly||beam){const mz=P.bytes('muzzle',48),k=MECH(u)?(q.pic?16:0):32;let x=q.x*8,y=q.y*8,X=t.x*8,Y=t.y*8-(MECH(v)?8:0);if(beam){X+=3;Y+=3;x+=s8(mz[k+d]);y+=s8(mz[k+8+d]);}const n=Math.max(Math.abs(X-x),Math.abs(Y-y)),c=w<14?(u>15?10:3):u>11?5:2;
        if(n>8){let first=fly;const shot=fly?{f:0,x,y}:{dots:[],c};W.shots=[shot];const by=fly?8:Math.max(8,n>>3);for(let i=0;i<=n;i+=by){if(fly){shot.f=104+SPARK[d][(i/by)%6];shot.x=x+(X-x)*i/n;shot.y=y+(Y-y)*i/n;if(first){first=false;show();await E.hear(1);}}else for(let j=i;j<Math.min(n,i+by);j++)shot.dots.push([x+(X-x)*j/n,y+(Y-y)*j/n]);show();await E.event(fly?3:1);}W.shots=[];}if(beam)await E.hear(w<14?11:2,w+1);}
      /* a hit that can be seen has its own film for some weapons, shown now and then */
      if(hit)await E.hear(4,MECH(v));
      const seen=insight(t,MECH(v)),reel=MECH(v)&&(w===10||w===11)?1:w>14&&w<19?(ours(u)?(q.pic?7:4):v===0&&q.pic?3:0):0;
      if(hit&&w>6&&seen){for(const f of [124,125,124]){W.shots=[{f:f+250-124,x:t.x*8,y:t.y*8-(MECH(v)?8:0)}];show();await E.event(4);}W.shots=[];if(reel){for(const x of words.splice(0))if(W.messages)S.print(x);await E.film(reel,0);}}
      if(MECH(u))q.step=old;q.seq=NO;q.act=null;}
    if(W.messages&&(w===KICK||!(MECH(v)&&arm(w,12)&128)))for(const s of words)S.print(s);S.w.ink=15;
    if(killed){t.dead=true;mark(126,t.x,t.y);killMan(manNo(v));for(const o of U)for(let i=0;i<12;i++)if(o.aim[i]>=0&&(o.aim[i]&127)===v)o.aim[i]=NO;gone(v);}
    if(dead&&!(W.arena&&v===13))mark(t.pic?129:128,t.x-1,t.y-1);if(dead&&!(W.arena&&v===13)&&pics){show();await E.hear(8);}if(dead){const sp=W.arena&&v===13;if(sp){await E.hear(12);await guards();}gone(v);}
    if(pics){show();if(W.armOff&&!(W.arena&&v===13))await E.film(16,0);else if(W.crit&&G.men[0]&&MECH(v)&&G.men[0].in===mechNo(v))await E.film(5,0);}
    if(W.messages||pics)await rest();}
  async function guards(){await note(say("Your 'Mech has destroyed part"));await note(say('Some Kurita UrbanMechs'));for(const k of [2,3]){foeMechs[k]=fresh(E.rules.guards[k%E.rules.guards.length]);const q=U[12+k];Object.assign(q,blank(),{on:true,x:E.wx(0x97d),y:E.wy(k===2?0x8030:0x8070),face:4,seq:4,pic:foeMechs[k].look});}W.arena=false;V[35]=1;}
  const fresh=id=>{const t=E.rules.mechs.get(id);return {id,rec:t.rec.slice(),look:t.look,heat:0,burn:0,hot:0};};W.fresh=fresh;
  /* ---- a round: twelve beats ---- */
  async function round(){const went=new Uint8Array(24),at=new Uint8Array(24);for(let beat=0;beat<12&&G.alive;beat++){let any=!beat;
      for(let u=0;u<24;u++){const q=U[u];if(!q.on)continue;const s=q.route[at[u]];if(!s||at[u]>11||!(s[0]||s[1]))continue;const x=q.x+s[0],y=q.y+s[1];if(blocked(u,x,y))continue;if(MECH(u))await crush(u,x,y);any=true;at[u]++;q.x=x;q.y=y;const d=WAY.findIndex(w=>w[0]===s[0]&&w[1]===s[1]);went[u]++;if(q.seq!==d)q.pace=0;q.step=steps[(MECH(u)?0:64)+d*8+2+q.pace];q.pace=q.pace+1&3;q.seq=q.face=d;}
      if(any){centre();settle();if(W.graphics){show();await E.event(4);}}
      for(let u=0;u<24&&G.alive;u++)if(U[u].on)for(let i=0;i<12;i++)if(await shoot(u,i,went)){U[u].aim[i]|=DONE;if(U[u].aim[i]<0)U[u].aim[i]=NO;break;}
      for(let u=0;u<12;u++){const q=U[u],o=q.orders[0];if(o&&o.x===q.x&&o.y===q.y)q.orders.shift();}}
    if(G.alive)cool(went);}
  W.round=round;
  const centre=()=>{const J=G.men[0],u=J&&J.in<4?J.in:4;if(U[u].on)view(u);};
  /* the heat of a round: walking 1, running 2, a jump 3 or its length; 5 for each hit on the engine; the weapons; less the sinks, and less 4 in water */
  function cool(went){for(const o of U)for(let i=0;i<12;i++)if(o.aim[i]!==NO){o.aim[i]&=127;if(!U[o.aim[i]].on)o.aim[i]=NO;}
    for(let m=0;m<8;m++){const q=mech(m);if(!q)continue;const u=m<4?m:m+8,b=U[u],r=q.rec;let n=b.orders.length?b.orders[0].way+1:0;if(n===3&&went[u]>3)n=went[u];n+=r[R.engine]*5-r[R.sinks];for(let i=R.slots;i<86;i++)if(r[i]===RU.SINK)n--;q.heat+=n+q.hot;q.hot=0;if(q.burn){q.burn--;q.heat+=6;}if(b.sunk&&b.tile<16)q.heat-=4;q.heat=Math.max(0,Math.min(m<4?30:127,q.heat));}}
  W.cool=cool;
  /* ---- who is met ---- */
  const person=(w,skills,mask,tough)=>{const o={name:0,body:0,dex:0,cha:0,skill:[0,0,0,0,0,0,0],weapon:0,in:8,armour:0,points:0,health:0,flags:0};for(let k=0;k<skills;k++)o.skill[k]=dice()&mask;o.body=two();o.health=o.body*10;o.weapon=dice()%w;return o;};
  function clear(){for(let u=0;u<24;u++)U[u]=Object.assign(U[u]||{},blank());foeMechs.fill(null);foeMen.fill(null);W.wrecks=[];target=12;}
  clear();W.clear=clear;
  W.foes=(n,people,place)=>{clear();let X,Y,id=E.rules.practice[0];const damage=W.practice?0:Math.min(6,V[3]),from=l=>l[l.length===11?two()-2:(two(),dice()%l.length)];
    if(place==='arena'){X=E.wx(0xa10)+(dice()&3);if(dice()&1)X=E.wx(0xa28)+(dice()&3);Y=E.wy(0x806f)+(dice()&3);if(W.arena&&E.rules.crowd&&G.parked.some(p=>!p))n=2;id=from(E.rules.own);if(W.arena)id=E.rules.lent[dice()%E.rules.lent.length];}
    else{X=E.wx(0xc65)+(dice()&7);Y=E.wy(0xc059)+(dice()&7);if(place==='hangar'){X=E.wx(0xd10);Y=E.wy(0x7024);}if(V[0]===2)X=E.wx(0xc72);if(E.rules.practice.length>1)id=E.rules.practice[dice()%E.rules.practice.length];}
    if(W.practice)n=4;
    for(let k=0;k<n;k++){const sp=W.arena&&k>0,m=sp?{id:'spectator',rec:crowd(),look:0,heat:0,burn:0,hot:0}:fresh(W.practice?E.rules.raiders[k%E.rules.raiders.length]:id);foeMechs[k]=m;const r=m.rec;for(let i=17;i<28;i++)r[i]=Math.max(0,r[i]-E.less[damage]);
      if(damage>4){for(let i=0;i<5;i++){const s=(dice()&31)+52;if(r[s])r[s]|=128;}if(damage>5){r[R.engine]=dice()&1;r[R.sensors]=dice()&1;r[R.gyro]=dice()&1;}}
      Object.assign(U[12+k],{on:true,pic:m.look,step:12,face:6,seq:6,x:X+s8(spreadX[k]),y:Y+s8(spreadY[k])});if(sp)Object.assign(U[13],{pic:0,step:16,face:2,seq:2,x:E.wx(0xa06),y:E.wy(0x8066)});}
    for(let k=0;k<Math.min(8-n,people);k++){const i=8+n+k,o=person(14,6,1);foeMen[i-8]=o;Object.assign(U[i+8],{on:true,pic:254,step:28,face:6,seq:6,x:X+s8(spreadX[i]),y:Y+s8(spreadY[i])});}};
  /* the man in the stands: a place to hit and nothing more */
  function crowd(){const r=new Uint8Array(125);r.fill(32,0,15);[...'Spectator'].forEach((c,i)=>{r[i]=c.charCodeAt(0);});r[R.tons]=20;r[R.pilot]=0;r[R.rider]=255;for(const i of [20,21,25,26,27,29,31,32,34])r[i]=1;r[R.left]=r[R.right]=0xcf;r[R.sinks]=6;return r;}
  W.ambush=(list)=>{clear();for(const [i,x,y,w] of list){const o=person(w,6,1);foeMen[i]=o;Object.assign(U[16+i],{on:true,pic:254,step:28,face:6,seq:6,x,y});}};
  /* met in the wild: up to eight people, and a 'Mech for each of ours, each as likely as not */
  function chance(){let dx=(dice()&7)+10;if(dice()&1)dx=-dx;let dy=(dice()&7)+10;if(dice()&1)dy=-dy;let x=G.x+dx,y=G.y+dy,n=0;const x0=x,free=(x,y)=>{const t=tile(x,y);return t>15&&t<85;};for(let u=12;u<24;u++)gone(u);
    for(let i=0;i<8;i++){foeMen[i]=null;if(!(dice()&1))continue;const o={name:1,in:8,cha:0,flags:0,skill:[]};let g=0;for(let k=0;k<7;k++)g+=dice()&3;o.weapon=P.bytes('guns',22)[g];o.body=two();o.health=o.body*10;o.dex=two();for(let k=0;k<7;k++)o.skill.push(dice()&3);o.armour=dice()&3;o.points=two()+two();foeMen[i]=o;}
    for(let i=0;i<4;i++){foeMechs[i]=null;if(!(dice()&1)||!G.mechs[i])continue;const k=dice()%3;foeMechs[i]=fresh(E.rules.wild[E.rules.wild.length>3?dice()%E.rules.wild.length:k%E.rules.wild.length]);}
    const next=(k,w)=>{x+=k;n+=k;if(n>w){n=0;x=x0;y++;}},px=G.x>>4,py=G.y>>4,inView=(x,y)=>{const a=(x+1>>4)-px,b=(y>>4)-py;return a>=-1&&a<=1&&b>=-1&&b<=1;};
    for(let i=0;i<8;i++){if(!foeMen[i])continue;let g=0;while(!free(x,y)&&g++<2000)next(1,16);if(g<2000&&inView(x,y))Object.assign(U[16+i],{on:true,x,y,pic:254,step:16,seq:NO,face:NO});else foeMen[i]=null;next(1,16);}
    x++;n++;for(let i=0;i<4;i++){if(!foeMechs[i])continue;let g=0;while(!(free(x,y)&&free(x&1?x-2:x+2,y))&&g++<2000)next(1,16);if(g<2000&&inView(x,y))Object.assign(U[12+i],{on:true,x,y,pic:foeMechs[i].look,step:0,seq:NO,face:NO});else foeMechs[i]=null;next(3,8);}}
  /* can the first of them be reached within thirty steps? */
  function near(){const t=U.findIndex((q,i)=>i>11&&q.on);if(t<0)return false;const a={x:G.x,y:G.y,way:0};for(let i=0;i<30;i++){if(a.x===U[t].x&&a.y===U[t].y)return true;if(!pace(99,a,U[t].x,U[t].y))return false;}return a.x===U[t].x&&a.y===U[t].y;}
  /* ---- a whole fight ---- */
  W.fight=async kind=>{const from=[G.x,G.y],open0=V[24];if(!kind)clear();else for(const q of U){q.aim.fill(NO);q.orders=[];q.route=[];}W.fled=W.running=false;G.warned=false;
    let n=0;G.men.forEach((m,i)=>{const q=U[i+4];if(m&&m.in>=8){Object.assign(q,{on:true,x:G.x+s8(menOff[n]),y:G.y+s8(menOff[8+n]),pic:m.look,step:m.step,seq:m.way>=0?m.way:4,face:kind?m.way:NO});n++;}else{q.on=false;if(m)q.pic=m.look;}});
    n=0;G.mechs.forEach((m,i)=>{const q=U[i];if(m){m.heat=m.burn=m.hot=0;Object.assign(q,{on:true,x:G.x+s8(mechOff[n]),y:G.y+s8(mechOff[4+n]),pic:m.look,step:m.step,seq:m.way>=0?m.way:4,face:kind?m.way:NO});n++;}else q.on=false;});
    let engage=true;if(!kind){chance();if(!near()||open0||!await E.open())return 'none';W.on=true;W.cam={x:G.x,y:G.y};show();E.win(4);const a=foeMechs.filter(Boolean).length,b=foeMen.filter(Boolean).length;S.print(say('Attacking force:')+(a?a+" 'Mech"+(a>1?'s':''):'')+(a&&b?' and\r':'')+(b?b+' human'+(b>1?'s':''):'')+'.');E.win(3);S.print(say('Engage in combat?'));engage=await E.yesno(1);if(!engage){if(dice()&3){W.on=false;E.back();return 'evaded';}S.clear();S.print(say('You did not evade'));await key();engage=true;}}
    W.on=true;W.cam={x:G.x,y:G.y};settle();show();if(W.practice)await note(say("These 'Mechs are unlike"));let uneasy=0,all=false;
    if(!W.locked){E.win(3);S.print(say('Do you want the computer'));all=await E.yesno(W.all?1:0);W.all=all;}E.win(3);S.print(say('Combat messages:'));W.messages=await E.rows(2,3,W.messages);E.win(3);S.print(say('See combat graphics:'));W.graphics=await E.yesno(W.graphics?1:0);
    let over=0,escaped=0,burst=false;
    for(let guard=0;!over&&guard<5000;guard++){W.fled=false;escaped=0;
      if(!all){for(let u=0;u<12;u++)if(U[u].x<-900)U[u].on=false;const flee=await orders();escaped=flee?1:0;if(W.practice){const q=U[0].on?U[0]:U[4],a=q.x-E.wx(0xb7f),y=q.y-E.wy(0xb07f);if(!(q.y<E.wy(0xd000)&&q.x<E.wx(0xd00)&&y>=0&&a>=0))escaped=2;}
        if(escaped){if(escaped!==2)escaped=dice()&3?1:0;E.win(3);if(kind>=2)escaped=0;if(W.practice&&escaped!==2){S.print(say('You cannot escape these'));escaped=0;await key();}else if(!escaped){S.print(say('You do not escape!'));await key();}else if(kind>0)W.fled=true;}
        if(!escaped)for(let u=0;u<12;u++)if(U[u].on){if(U[u].auto)think(u);else route(u,reach(u));}}
      else{for(let u=0;u<12;u++)if(U[u].on)think(u);if(W.fled&&!G.mechs.some(Boolean))escaped=dice()&3;}
      if(escaped)break;W.running=false;for(let u=12;u<24;u++)if(U[u].on)think(u);centre();E.win(4);S.frame(4);await round();
      if(G.alive&&V[39]&&G.warned)await traitor();
      const lead=U[0];if(V[35]&&lead.on&&lead.x>E.wx(0x900)&&lead.x<E.wx(0xa07))burst=true;
      over=!U.some((q,i)=>i>11&&q.on)?1:0;
      if(!over&&W.running&&!kind){if(U.some((q,i)=>i>11&&i<16&&q.on)){let some=false;for(let u=16;u<24;u++){const q=U[u],t=q.aim[0];if(q.on&&t>=0&&dist(q,U[t&31].x,U[t&31].y)>25){some=true;gone(u);foeMen[u-16]=null;}}if(some)await note(say('Some of the enemy humans'));}else if(dice()&1){over=1;await note(say('The enemy humans have fled'));}}
      if(kind===1&&!U[0].on)over=1;if(kind===2&&!U[0].on&&!V[35])over=1;if(burst||!G.alive)over=1;if(!G.men.some(Boolean))over=1;
      if(W.practice)for(let k=over?5-uneasy:1;k>0&&uneasy<5;k--){if(uneasy===1)await E.film(2,1);await note(say(["They're trying to actually","Those are Kurita 'Mechs!",'You look around and see the citadel','Kuritans must have raided','They broke down the southeast'][uneasy++]));if(uneasy===3){E.ruin();show();}E.win(4);}
      if(all&&E.pressed())all=false;}
    await after(kind,escaped,burst);for(const o of G.mechs)if(o){o.heat=o.burn=0;}
    if(!kind||kind===3||kind<0){if(G.alive){E.win(4);E.status();await note(say('You return to where'));G.x=from[0];G.y=from[1];}}
    G.men.forEach(m=>{if(m)m.step=16;});G.mechs.forEach(m=>{if(m)m.step=0;});W.on=false;W.path=W.cursor=null;W.mark=0;W.shots=[];E.back();return escaped?'fled':'over';};
  async function after(kind,escaped,burst){if(!G.alive)return;
    if(kind<1||kind===3){if(escaped){E.win(3);S.print(say('You have eluded your'));await key();return;}W.cam={x:G.x,y:G.y};S.use(1);S.frame(1);S.clear();if(U.some((q,i)=>i>11&&q.dead)){S.print(say('After an invigorating'));await key();}
      if(G.mechs.some(Boolean)&&U.some((q,i)=>i>11&&i<16&&q.dead)&&G.men.some(m=>m&&m.skill[5]))await E.scavenge(W);
      if(U.some((q,i)=>(i<4||i>11&&i<16)&&q.dead)&&G.men.some(m=>m&&m.skill[4]&&m.in>7)&&G.mechs.some(m=>!m)&&!E.town())await E.salvage(W);
      await E.loot(W);V[41]=0;E.win(3);if(G.men.some(m=>m&&m.body*10!==m.health))await E.heal(0);return;}
    if(W.practice){if(escaped===2){E.win(3);S.print(say('You have eluded your'));await key();}return;}
    if(kind===1)await note(say('You should return to base'));else if(!burst){V[33]=G.mechs[0]?1:0;await note(say(G.mechs[0]?'Congratulations!':'The crowd boos'));}}
  /* the double agent shows his hand (V[37]: which man; V[39]: still among us) */
  async function traitor(){const i=V[37],m=G.men[i];if(!m)return;const who=names(m.name),q=U[i+4];E.win(6);S.frame(0);
    if(m.in>7){S.print(say('You watched ')+who+say(' carefully, and saw that')+say(" the Dracos didn't shoot")+say('which involved fists')+say('double agent!  You put'));mark(126,q.x,q.y);gone(i+4);}
    else{const c=G.mechs[m.in],r=c.rec,b=U[m.in];if(r[R.pilot]===i){const o=r[R.rider],p=o===255?null:G.men[o];S.print(who+say(' tried to turn and fire'));
        if(p&&p.skill[4]){S.print(names(p.name)+say(' was able to overcome him and throw')+say('Then he took command')+say('jolted the controls'));r[R.pilot]=o;r[R.rider]=255;mark(126,b.x,b.y);}
        else{if(!p)S.print(say('You were able to stop him')+say('was piloting also.'));else{S.print(names(p.name)+say(' was able to stop him')+say("cockpit.  He was able"));p.in=8;Object.assign(U[o+4],{on:true,x:b.x,y:b.y});}mark(c.look?129:128,b.x,b.y);G.mechs[m.in]=null;gone(m.in);}}
      else{r[R.rider]=255;mark(126,b.x,b.y);const p=G.men[r[R.pilot]];S.print(who+say(' knew you were suspicious')+say('he was riding in')+names(p.name)+say(' was able to overcome him, and')+say('Then he "accidentally"'));}}
    await E.pause();G.men[i]=null;U[i+4].on=false;V[39]=0;V[36]=127;show();}
  W.blocked=blocked;W.route=route;W.sees=sees;W.band=band;W.points=points;W.settle=settle;W.shoot=shoot;W.chance=chance;
  return W;}
const api={create,ON,aimed};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTFight=api;
})(typeof self!=='undefined'?self:this);
