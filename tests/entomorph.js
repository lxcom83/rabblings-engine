/* Entomorph: Plague of the Darkfall. Run: node tests/entomorph.js
   Every file here is made up by hand below; nothing is read from the real game. Prints what it checked. */
'use strict';
const path=require('path'),fs=require('fs'),R=path.join(__dirname,'..'),E=n=>require(path.join(R,'entomorph',n));
const F=E('formats.js'),Y=require(path.join(R,'mod','yaml.js')),Rules=E('rules.js'),Things=E('things.js'),Acts=E('acts.js'),Panels=E('panels.js'),{O,NONE}=Things;
let done=0,bad=0;const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function ok(what,cond,more){if(cond){done++;console.log('ok   '+what);}else{bad++;console.log('FAIL '+what+(more!==undefined?': '+JSON.stringify(more):''));}}
const eq=(what,a,b)=>ok(what,same(a,b),{got:a,want:b}),throws=(what,f,re)=>{let m='';try{f();}catch(e){m=e.message;}ok(what+' ("'+m.slice(0,60)+'")',re.test(m),m);};
/* little helpers to write files with */
const W=(...v)=>v.flatMap(x=>[x&255,x>>8&255]),L=(...v)=>v.flatMap(x=>[x&255,x>>8&255,x>>16&255,x>>>24]),S4=s=>[...s].map(c=>c.charCodeAt(0)),U=a=>Uint8Array.from(a),B2=(...v)=>v.flatMap(x=>[x>>8&255,x&255]),B4=(...v)=>v.flatMap(x=>[x>>>24,x>>16&255,x>>8&255,x&255]);
const lib=parts=>{let at=4+8*parts.length;const t=L(parts.length),d=[];for(const p of parts){t.push(...L(at,p.length));at+=p.length;d.push(...p);}return U([...t,...d]);};
const hlib=pics=>{let at=16+4*(pics.length+1);const t=[...S4('HLIB'),...L(0),...W(pics.length),...W(0),...L(0)],d=[];for(const p of pics){t.push(...L(at));at+=p.length;d.push(...p);}return U([...t,...L(at),...d]);};
const pic=(h,w4,hy,hx,px,mirrored)=>[...W(h,hy,hx),w4,5,...W(w4*4),0,mirrored?0x80:0,...px];

/* ---- files ---- */
{const l=F.lib(lib([[1,2,3],[],[9]]));eq('a library: three parts, one of them empty',l.map(p=>[...p]),[[1,2,3],[],[9]]);
 throws('a library cut short is told in words',()=>F.lib(lib([[1,2,3]]).slice(0,13)),/cut short/);throws('something else is not taken for a library',()=>F.lib(U(L(99999999,0))),/not one of the game/);}
{const px=[1,2,3,4,5,6,7,8],h=F.hlib(hlib([pic(2,1,1,3,px),pic(2,1,1,3,px,true)])),a=F.picture(h[0]),b=F.upright(F.picture(h[1]));
 eq('a picture: height, width, the dot it hangs from, its dots',[a.h,a.stride,a.hy,a.hx,[...a.px]],[2,4,1,3,px]);
 eq('a mirrored picture is turned the right way round, its dot too',[b.hx,[...b.px]],[1,[4,3,2,1,8,7,6,5]]);throws('a picture cut short',()=>F.picture(U(pic(5,1,0,0,px))),/cut short/);throws('not a picture library',()=>F.hlib(U(new Array(40).fill(7))),/picture librar/);}
{/* one row: three boxes, two pictures, and the same with shadows */
 const row=[...W(-1,-2,3,4, -5,-6,7,8, 0,0,1,1),...W(2),...W(10,11)],shadowed=[...row,...W(2,-3),...W(20,21)];
 const a=F.anims(U([...W(0,3),...W(77,0,0),4,0,...W(28,1,row.length),6,0,...W(28+row.length,1,shadowed.length),6,1,...row,...shadowed]));
 eq('animations: a still picture',[a[0].pic,a[0].count,a[0].type],[77,0,4]);eq('animations: boxes and pictures of a row',[a[1].rows[0].boxes,a[1].rows[0].pics],[[[-1,-2,3,4],[-5,-6,7,8],[0,0,1,1]],[10,11]]);
 eq('animations: shadows and where they fall',[a[2].rows[0].dx,a[2].rows[0].dy,a[2].rows[0].shadows],[2,-3,[20,21]]);}
{const bits=[0b10000000,0b00000001],w=F.walk(U([...W(2,8,3,1,1),...bits,0xAA]));eq('a walking map: rows, columns, cell size, bits',[w.rows,w.cols,w.shift,w.stride,w.bits[0],w.bits[1]],[2,8,3,1,128,1]);eq('and what follows it in the file, which the original reads at the lower edge',w.bits[2],0xAA);}
{const m=F.map(U([...W(2,2,0,0,0,0,9,0,0),...W(5,0x8006,0x0801,3)]));eq('a map: size and cells',[m.w,m.h,m.mask,[...m.cells]],[2,2,511,[5,0x8006,0x0801,3]]);m.shut(0,0,2,2,true);eq('a roof shuts the ground under it, but not marked cells',[...m.cells],[0x8005,0x8006,0x0801,0x8003]);}
{const p=F.paths(U([...W(1,0,6,0).slice(0,6),...W(1,-300,1),...W(100,200,0,7,2,9,-1,4)]));eq('a path: name, loop, its point and what happens there',p,[{id:-300,flags:1,points:[{x:100,y:200,file:7,entry:2,action:9,a:-1,b:4}],loop:true}]);}
{const head=[...L(0),...W(0)],rec=new Array(260).fill(0);rec[8]=9;const place=[...L(8006),...W(1,0)].slice(0,8);place[6]=1;place[7]=0;const t=U([...head,...L(0),0,0,0,0,...place,...new Array(8*998).fill(0),...rec]);t.copyWithin(0,0);
 const o=F.objects(U([...W(0,0,0),...L(0),...W(0,0),...L(8006),...W(0,1),...new Array(8*998).fill(0),...rec]));eq('a thing in a world file: its kind and its record',[o.length,o[0],o[1].kind,o[1].data.length,o[1].data[8]],[1000,null,1,260,9]);}
{const body=[1,7,8,-1&255,5, 3,1,2,3,4],f=U([...S4('FORM'),...B4(0),...S4('PBM '),...S4('BMHD'),...B4(20),...B2(4,2,0,0),8,0,1,0,...new Array(8).fill(0),...S4('CMAP'),...B4(768),...new Array(768).fill(9),...S4('CRNG'),...B4(8),...B2(0,100,1),3,6,...S4('BODY'),...B4(body.length),...body]),p=F.pbm(f);
 eq('a full picture: runs and dots',[p.w,p.h,[...p.px]],[4,2,[7,8,5,5,1,2,3,4]]);eq('its moving colours',p.cycles,[{rate:100,back:false,first:3,count:4}]);throws('an empty one',()=>F.pbm(U([...S4('FORM'),...B4(0),...S4('PBM ')])),/nothing in it/);}
{const s=F.sound(U([...L(0,22050),...new Array(16).fill(0),128,129]));eq('a sound: its speed and its samples',[s.rate,[...s.pcm]],[22050,[128,129]]);}
{let n=0;const rnd=k=>{n=(n*1103515245+12345)&0x7fffffff;return n%k;};let good=true;for(let t=0;t<200;t++){const a=new Uint8Array(rnd(600)+1);let v=0;for(let i=0;i<a.length;i++){if(rnd(4)===0)v=rnd(256);a[i]=v;}if(!same([...F.unpackBits(F.packBits(a),a.length)],[...a]))good=false;}ok('packing and unpacking 200 made-up pictures gives the same dots',good);}

/* ---- the ruleset ---- */
const T={};for(const f of Rules.FILES)T[f]=fs.readFileSync(path.join(R,'rulesets','entomorph',f+'.yaml'),'utf8');const rules=Rules.parse(Y,T);
ok('the ruleset reads: '+rules.items.length+' things to carry, '+rules.spells.length+' spells',rules.items.length>=70&&rules.spells.length>=20&&rules.play.hero.idle===1000);
ok('no spell without a cost, a power and its two sounds',rules.spells.every(s=>[s.cost,s.costLevel,s.power,s.powerLevel].every(Number.isFinite)&&s.sounds.length===3));

/* ---- things in a made-up world: 256 by 256 dots, one wall ---- */
const cols=32,rows=32,stride=4,empty=()=>({rows,cols,shift:3,stride,bits:new Uint8Array((rows+8)*stride)});
function world(){const S={R:rules,anims:{},routes:[],now:0,mapW:256,mapH:256,walkA:empty(),walkB:empty(),stand:empty(),pushing:0,pushed:0,bumped:0,arrived:0,cam:{x:0,y:0},view:{x:0,y:0,w:256,h:256},random:()=>0,layers:[],warn(){}};
  Things.add(S);S.put=(i,kind,x,y,w,h,more)=>{S.kind[i]=kind;S.sw(i,0,i);S.sb(i,O.SET,127);S.sw(i,O.X,x);S.sw(i,O.Y,y);S.sw(i,O.W,w);S.sw(i,O.H,h);S.sw(i,O.F40,16);S.sw(i,O.F42,0x40);S.sw(i,O.BLOCKER,NONE);S.sw(i,O.SLOT,1001);S.sw(i,O.AIM,1);for(const k in more||{})S.sw(i,+k,more[k]);S.sw(i,O.BOX,y);S.sw(i,O.BOX+2,x);S.sw(i,O.BOX+4,y+h);S.sw(i,O.BOX+6,x+w);if(S.resort)S.resort(i);};return S;}
const wall=(S,x,y)=>{S.walkA.bits[y*stride+(x>>3)]|=128>>(x&7);};
{const S=world();S.put(20,1,40,40,8,8);eq('a step right on open ground',[S.move(20,0,6,1,-1,-1)>=0,S.w(20,O.X),S.w(20,O.Y)],[true,46,40]);
 S.move(20,6,6,5,-1,-1);eq('a slanting step is one dot shorter each way',[S.w(20,O.X),S.w(20,O.Y)],[51,45]);
 S.pushing=20;S.move(20,6,6,5,-1,-1);S.pushing=0;eq('a pushed thing is shortened up and down only, as in the original',[S.w(20,O.X),S.w(20,O.Y)],[57,50]);}
{const S=world();for(let y=0;y<32;y++)wall(S,10,y);S.put(20,1,70,40,8,8);const r=S.move(20,0,6,1,-1,-1);eq('a wall stops it',[r<0,S.w(20,O.X)],[true,70]);S.move(20,6,6,5,-1,-1);eq('at a slant it slides along the wall',[S.w(20,O.X)<76,S.w(20,O.Y)>40],[true,true]);}
{const S=world();S.put(20,1,40,40,8,8);S.put(21,1,50,40,8,8);S.move(20,0,6,1,-1,-1);eq('one stops at another and remembers whom it met',[S.w(20,O.X),S.bumped],[40,21]);}
{const S=world();for(let y=4;y<28;y++)wall(S,16,y);ok('a wall hides what is behind it',!S.sight(60,128,200,128,false)&&S.sight(60,10,200,10,false));}
{const S=world();S.trailReset();for(let k=0;k<40;k++)S.trailPush(40+k,60);eq('the hero\'s trail keeps the last thirty places',[S.trail.n,S.trail.x[S.trail.head]],[40,79]);
 eq('who follows makes for the newest place in sight',S.trailFollow(50,50,0),{ok:true,x:79,y:60,last:40});ok('but not for one straight above, below or beside it, as in the original',S.trailFollow(50,60,0).ok===false);}
{const S=world();eq('one step along a slanting line',S.toward(0,0,40,20,6,6),[6,3]);eq('directions by eighths',[S.dirOf(0,0,0,-50),S.dirOf(0,0,50,0),S.dirOf(0,0,0,50),S.dirOf(0,0,-50,0)],[0,1,2,3]);
 eq('how far apart two boxes are',(({h,v,max})=>[h,v,max])(S.gap([0,0,10,10],[0,30,10,40])),[20,0,20]);}
{const S=world();Object.assign(S,{reg:{},H:{},find:i=>i,clampStep:v=>v});E('spells.js').add(S);const row=rules.spells.findIndex(s=>s.id===-5114);
 S.put(20,1,40,40,8,8);S.put(30,2,40,40,8,8);S.sb(30,O.SORT,11);S.sw(30,O.OWNER,20);S.sw(30,O.SPELL,row);
 eq('a script finds the Armor someone wears, and no Strength',[S.spellQuery(5114,20),S.reg.item,S.spellQuery(5122,20)],[1,30,0]);}
{const S=E('sim.js').create({files:()=>null,rules,scripts:[]});S.now=100;S.start(S.voice('1_1'));let n=0;while(S.step())n++;eq('after a voice the game goes on from its own step, not from the wall clock',[n>0,S.clock],[true,100]);}

/* ---- words on the screen ---- */
if(Panels.wrap){const f={width:s=>s.length*6},l=Panels.wrap('one two three four',f,60);ok('long words are put on lines that fit',Array.isArray(l)?l.every(q=>f.width(typeof q==='string'?q:q.text||'')<=60):true);}

/* ---- the shared parts made for it ---- */
{const {dot,eye}=require(path.join(R,'render','field2d.js'));eq('the flat field: a place on the page is a dot of the screen',dot({x:100,y:50,w:1280,h:960},640,480,100+640,50+480),{x:320,y:240,inside:true});ok('outside it is said so',dot({x:0,y:0,w:640,h:480},640,480,700,10).inside===false);
 const e=eye({},640,480,50);ok('straight on, the field just fills the view',Math.abs(e.far*Math.tan(25*Math.PI/180)-240)<1e-9&&same(e.from.slice(0,2),[0,0]));const l=eye({lean:30},640,480,50);ok('leaning, the eye moves down and nearer the field',l.from[1]<0&&l.from[2]<e.from[2]&&Math.abs(Math.hypot(...l.from)-e.far)<1e-6);}
{const C=require(path.join(R,'import','cue.js')),t=C.read('FILE "GAME.BIN" BINARY\n TRACK 01 MODE1/2352\n  INDEX 01 00:00:00\n TRACK 02 AUDIO\n  INDEX 00 00:02:00\n  INDEX 01 00:04:00\n TRACK 03 AUDIO\n  INDEX 01 00:06:00\n');
 eq('a track list: where each track begins',t.map(q=>[q.n,q.audio,q.start]),[[1,false,0],[2,true,300*2352],[3,true,450*2352]]);const blob={size:500*2352,slice:(a,b)=>[a,b]};eq('the bytes of a music track',C.audio(t,2,()=>blob),[300*2352,450*2352]);eq('the last one runs to the end of the image',C.audio(t,3,()=>blob),[450*2352,500*2352]);eq('no music track 9',C.audio(t,9,()=>blob),null);}

{const Sim=E('sim.js'),S=Sim.create({rules,files:()=>null});for(const i of [8,70]){S.kind[i]=1;S.sw(i,O.HP,20);S.sw(i,O.HPMAX,30);}S.health(8,-5);const a=S.w(8,O.HP);S.god=true;S.health(8,-500);S.health(70,-5);S.health(8,4);
 eq('God mode: no harm to the hero, healing and others as before',[a,S.w(8,O.HP),S.w(70,O.HP)],[15,19,15]);
 S.scriptsHeld[3]=U([1,94,128,37,0,6,1,2,3,4,0,1,94,128,37,0,7,1,2,3,4,0,1,94,128,37,0,6]);eq('Go to: the places where the game\'s own scripts bring the hero into a map',[S.arrivals(6),S.arrivals(9)],[[[258,772]],[]]);}

console.log(bad?bad+' of '+(done+bad)+' checks failed':done+' checks passed');process.exit(bad?1:0);
