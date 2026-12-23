// Damaged files by the thousand for everything of Xeen's that reads a file: nothing may hang, and what goes wrong must be said in plain words.
//   node tests/xeen_damage.js [rounds] [folder with the player's own XEEN.CC, XEEN.CUR ... to damage copies of]
// Without a folder it damages the hand-made files of xeen_fixture.js. Nothing is written anywhere.
const fs=require('fs'),path=require('path'),X=require('../xeen/xeen.js'),Snd=require('../xeen/sound.js'),Mus=require('../xeen/music.js'),Film=require('../xeen/film.js'),Pr=require('../xeen/program.js'),FX=require('./xeen_fixture.js');
const rounds=+process.argv[2]||300,dir=process.argv[3],LIMIT=1500;
let seed=20261223;const rnd=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return Math.floor(seed/4294967296*n);};
const plain=m=>/^[A-Z].{8,}[.!]$/s.test(m)&&!/undefined|null|NaN|not a function|Cannot|Invalid|out of|offset|\bindex\b|\[object/i.test(m);
function hurt(src){const b=Uint8Array.from(src),k=rnd(7);if(!b.length)return b;
 if(k===0)return b.slice(0,rnd(b.length));                                                       // cut short
 if(k===1){for(let i=0;i<1+rnd(8);i++)b[rnd(b.length)]=rnd(256);return b;}                       // a few bytes wrong
 if(k===2){const a=rnd(b.length),n=rnd(Math.min(4096,b.length));b.fill(rnd(2)?255:0,a,a+n);return b;}    // a stretch wiped
 if(k===3){for(let i=0;i<b.length;i+=1+rnd(40))b[i]=rnd(256);return b;}                          // noise all over
 if(k===4){for(let i=0;i<Math.min(64,b.length);i++)if(rnd(3)===0)b[i]=rnd(256);return b;}        // the head
 if(k===5){const a=rnd(b.length);b.copyWithin(a,rnd(b.length));return b;}                        // pieces moved
 return Uint8Array.from({length:rnd(5000)},()=>rnd(256));}                                       // something else altogether
const bad=[],told=new Map();let tries=0;
function go(what,fn){tries++;const t=performance.now();try{fn();}catch(e){const m=String(e&&e.message);if(e instanceof TypeError||e instanceof RangeError||!plain(m)){if(bad.length<20)bad.push(what+': '+(e.stack||m).split('\n').slice(0,3).join(' | '));else bad.push(what);}else told.set(m,(told.get(m)||0)+1);}
 const ms=performance.now()-t;if(ms>LIMIT)bad.push(what+' took '+Math.round(ms)+' ms');}
const sprite=b=>{const S=X.readSprite(b);for(let i=0;i<Math.min(S.count,12);i++){const f=S.frame(i);if(f){X.bounds(f);X.frameRGBA(f,new Uint8Array(768));}S.frame(i,0);S.frame(i,1);}};
const song=b=>Mus.create()._render(b,.4,8000),effect=b=>{for(const n of [7,21,49])Mus.create()._render(b,.2,8000,n);};
const KINDS=[[/\.(vga|icn|obj|0bj|mon|att|pic|wal|fwl|swl|srf|gnd|sky|til|fac|out|int|end)$/,'a picture',sprite],[/\.frm$/,'a packed picture',b=>Film.unpack(b)],[/\.voc$/,'a sound',b=>Snd.readVoc(b)],[/\.m$/,'a song',song],[/mus$/,'the effects',effect],
 [/\.dat$/,'a map',b=>{const m=X.readMaze(b,1);if(m)for(let y=0;y<16;y++)for(let x=0;x<16;x++)X.square(m,x,y);}],[/\.mob$/,'who and what is on a map',b=>X.readMob(b)],[/\.mon$/,'the monsters',b=>X.readMonsters(b)],[/\.evt$/,'a script',b=>X.readEvents(b)],
 [/\.txt$/,'words',b=>{X.readTexts(b);X.readRaw(b);}],[/\.pal$/,'colours',b=>X.readPalette(b)]];
/* the pieces to damage */
const jobs=[];
if(dir){for(const f of fs.readdirSync(dir)){const n=f.toUpperCase();if(!/\.(CC|CUR|DAT|EXE)$/.test(n))continue;const b=new Uint8Array(fs.readFileSync(path.join(dir,f)));
  if(/\.(DAT|EXE)$/.test(n)){jobs.push([n,b,q=>Pr.read(q),.05]);continue;}
  jobs.push([n,b,q=>{const c=X.readCC(q,n);for(const id of [...c.entries.keys()].slice(0,5))c.getId(id);},.05]);const c=X.readCC(b,n);
  if(/CUR$/.test(n)){jobs.push([n+' as a whole game',b,q=>X.readSide(X.readCC(q,n),X.readCC(q,n),'x'),.05]);jobs.push([n+' its party',b,q=>{const u=X.readCC(q,n);X.readParty(u);X.readRoster(u);},.05]);}
  const names=/CC$/.test(n)?['mm4.pal','fnt','esc.icn','xeen.mon','dark.mon','main.icn','town.m','outdoors.m','pow1.voc','hello.voc','promus','sky.sky','ftown1.fwl','stown.swl','001.mon','001.att','016.obj','100.0bj','mount.wal','dirt.srf','aaze0028.txt','char01.fac','golmback.vga','lose.int','clouds.dat']:[1,2,28,29,49].flatMap(i=>['.dat','.mob','.evt'].map(e=>X.mazeName(i)+e));
  for(const m of names){const p=c.get(m);if(!p)continue;const k=(/^(xeen|dark)\.mon$/.test(m)?KINDS.find(q=>q[1]==='the monsters'):KINDS.find(q=>q[0].test(m)));if(k)jobs.push([n+' '+m+' ('+k[1]+')',p,k[2],1]);}}}
else{const W=FX.playable?FX.playable():null,cc=(W&&W.cc)||FX.cc,cur=(W&&W.cur)||FX.cur;jobs.push(['XEEN.CC',cc,q=>{const c=X.readCC(q,'XEEN.CC');for(const id of c.entries.keys())c.getId(id);},1],['XEEN.CUR as a whole game',cur,q=>X.readSide(X.readCC(q,'XEEN.CUR'),X.readCC(q,'XEEN.CUR'),'x'),1],['XEEN.CUR its party',cur,q=>{const u=X.readCC(q,'XEEN.CUR');X.readParty(u);X.readRoster(u);},1]);
 for(const [arc,n] of [[X.readCC(cc,'XEEN.CC'),'XEEN.CC'],[X.readCC(cur,'XEEN.CUR'),'XEEN.CUR']])for(const id of arc.entries.keys()){const p=arc.getId(id);for(const k of KINDS)jobs.push([n+' piece '+id+' read as '+k[1],p,k[2],.15]);}}
for(const [what,b,read,share] of jobs)for(let i=0;i<Math.max(3,Math.round(rounds*share));i++)go(what,()=>read(hurt(b)));
/* saves that are not saves */
const S=require('../xeen/saves.js');for(const t of ['','{','null','[]','{"plays":3}','{"v":2,"plays":{"clouds":null}}','x'.repeat(9999)])if(S.parse)go('a save',()=>S.parse(t));
console.log(jobs.length+' kinds of piece, '+tries+' damaged copies read');for(const [m,k] of [...told].sort((a,b)=>b[1]-a[1]).slice(0,12))console.log('  said '+k+' times: '+m);
if(bad.length){console.log('PROBLEMS: '+bad.length);for(const b of [...new Set(bad)].slice(0,20))console.log('  '+b);process.exit(1);}
console.log('nothing hung; every complaint was in plain words');
