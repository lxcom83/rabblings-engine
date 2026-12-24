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
  if(/CUR$/.test(n)){jobs.push([n+' as a whole game',b,q=>X.readSide(X.readCC(q,n),X.readCC(q,n),'x'),.05]);jobs.push([n+' its party',b,q=>{const u=X.readCC(q,n);const chr=u.get('maze.chr'),pty=u.get('maze.pty');X.readParty(chr,pty);X.readRoster(chr,pty);},.05]);}
  const names=/CC$/.test(n)?['mm4.pal','fnt','esc.icn','xeen.mon','dark.mon','main.icn','town.m','outdoors.m','pow1.voc','hello.voc','promus','sky.sky','ftown1.fwl','stown.swl','001.mon','001.att','016.obj','100.0bj','mount.wal','dirt.srf','aaze0028.txt','char01.fac','golmback.vga','lose.int','clouds.dat']:[1,2,28,29,49].flatMap(i=>['.dat','.mob','.evt'].map(e=>X.mazeName(i)+e));
  for(const m of names){const p=c.get(m);if(!p)continue;const k=(/^(xeen|dark)\.mon$/.test(m)?KINDS.find(q=>q[1]==='the monsters'):KINDS.find(q=>q[0].test(m)));if(k)jobs.push([n+' '+m+' ('+k[1]+')',p,k[2],1]);}}}
else{const W=FX.playable?FX.playable():null,cc=(W&&W.cc)||FX.cc,cur=(W&&W.cur)||FX.cur;jobs.push(['XEEN.CC',cc,q=>{const c=X.readCC(q,'XEEN.CC');for(const id of c.entries.keys())c.getId(id);},1],['XEEN.CUR as a whole game',cur,q=>X.readSide(X.readCC(q,'XEEN.CUR'),X.readCC(q,'XEEN.CUR'),'x'),1],['XEEN.CUR its party',cur,q=>{const u=X.readCC(q,'XEEN.CUR');const chr=u.get('maze.chr'),pty=u.get('maze.pty');X.readParty(chr,pty);X.readRoster(chr,pty);},1]);
 for(const [arc,n] of [[X.readCC(cc,'XEEN.CC'),'XEEN.CC'],[X.readCC(cur,'XEEN.CUR'),'XEEN.CUR']])for(const id of arc.entries.keys()){const p=arc.getId(id);for(const k of KINDS)jobs.push([n+' piece '+id+' read as '+k[1],p,k[2],.15]);}}
/* the party itself, from a damaged record of its heroes or of its purse: whoever comes out of it is somebody the page can play and save */
const sound=P=>{if(!P)return;const V=require('../xeen/saves.js'),w=P.members.length&&V.problem({at:1,plays:{clouds:{party:{members:JSON.parse(JSON.stringify(P.members,(k,v)=>v instanceof Set?{__set:[...v]}:v))},gold:P.gold,gems:P.gems,food:P.food,day:P.day,minutes:P.minutes}}});if(w)bad.push('a party that could not be saved: '+w+' '+JSON.stringify(P.members).slice(0,900));};
{const u=dir?fs.readdirSync(dir).filter(f=>/^(XEEN|SWRD|DARK)\.CUR$/i.test(f)).map(f=>[f,X.readCC(new Uint8Array(fs.readFileSync(path.join(dir,f))),f.toUpperCase())]):[['XEEN.CUR',X.readCC(FX.playable().cur,'XEEN.CUR')]];
 for(const [f,c] of u){const chr=c.get('maze.chr'),pty=c.get('maze.pty');if(!chr||!pty)continue;if(!X.readParty(chr,pty))bad.push(f+': no party was read');jobs.push([f+' its heroes',chr,q=>{sound(X.readParty(q,pty));X.readRoster(q);},1],[f+' its purse and places',pty,q=>sound(X.readParty(chr,q)),1]);}}
for(const [what,b,read,share] of jobs)for(let i=0;i<Math.max(3,Math.round(rounds*share));i++)go(what,()=>read(hurt(b)));
/* saved games: a whole one with something wrong anywhere in it is refused in plain words, or is whole enough for the page to unpack and walk through */
{const V=require('../xeen/saves.js'),{memoryStore}=require('../lib/saves.js'),hero=i=>({slot:i,name:'Hero '+i,cls:'Knight',race:'Human',level:3,hp:20,maxHp:20,sp:4,maxSp:4,exp:100,stats:[{name:'Might',value:12}],skills:[0,1],awards:[3],spells:{__set:['Light']},cond:{},gear:[{cat:'weapons',id:3,mat:0,bonus:0,worn:1,v:2}]}),
  whole=()=>({v:2,doneV:2,at:5,gid:'g',side:'clouds',map:28,lx:4,ly:5,yaw:0,done:['clouds:28:1,1'],plays:{clouds:{gid:'g',home:'clouds',gold:5,gems:1,food:9,day:2,minutes:480,playedMs:1e6,party:{members:[hero(0),hero(1)]},roster:[hero(2)],marks:{__map:[[21,{__set:[1,2]}]]},edits:[{side:'clouds',maze:28,kind:'wall',x:1,y:1,dir:0,val:0}],pack:[{name:'x',g:{cat:'other',id:1,mat:1,bonus:0}}],buffs:{}}}}),
  unpack=(k,v)=>v&&v.__set?new Set(v.__set):v&&v.__map?new Map(v.__map):v,JUNK=[null,5,-1,'x',[],{},true,{__set:5},{__map:[1]},{__set:[]},[[]],1e308,'<b>'];
 if(V.problem(whole()))bad.push('a whole game is refused: '+V.problem(whole()));
 const spots=(v,out=[])=>{if(v&&typeof v==='object')for(const k of Object.keys(v)){out.push([v,k]);spots(v[k],out);}return out;};let refused=0,taken=0;
 for(let i=0;i<rounds*10;i++)go('a saved game',()=>{const g=whole();for(let n=1+rnd(3);n--;){const S=spots(g),[o,k]=S[rnd(S.length)];if(rnd(4)===0)delete o[k];else o[k]=JSON.parse(JSON.stringify(JUNK[rnd(JUNK.length)]));}
  const st=memoryStore(),s=V.create({copy:()=>new Uint8Array(9),storage:st}),r=s.importText('world',JSON.stringify({format:'rabblings-save',game:'xeen',version:1,label:'x',data:{save:g}}));if(!r.ok){refused++;if(st.length)bad.push('a refused save left something behind');throw new Error(r.error);}
  taken++;const d=JSON.parse(s.data('world',r.place),unpack);for(const P of Object.values(d.plays)){for(const m of [...(P.party?P.party.members:[]),...(P.roster||[])]){m.name.slice(0,1);m.hp.toFixed();for(const g of m.gear||[])g.cat.slice(0,1);if(m.spells)m.spells.has('x');}for(const [,v] of P.marks||[])v.has(1);for(const e of P.edits||[])String(e.kind);}for(const x of d.done||[])x.split(':');});
 for(const t of ['','{','null','[]','{"plays":3}','{"v":2,"plays":{"clouds":null}}','x'.repeat(9999)])go('a save file',()=>{const r=V.create({copy:()=>new Uint8Array(9),storage:memoryStore()}).importText('world',t);if(r.ok)bad.push('taken for a save: '+t.slice(0,40));throw new Error(r.error);});
 if(!refused||!taken)bad.push('the saves were not tried: '+refused+' refused, '+taken+' taken');console.log(refused+' damaged saves refused, '+taken+' whole enough to play');}
console.log(jobs.length+' kinds of piece, '+tries+' damaged copies read');for(const [m,k] of [...told].sort((a,b)=>b[1]-a[1]).slice(0,12))console.log('  said '+k+' times: '+m);
if(bad.length){console.log('PROBLEMS: '+bad.length);for(const b of [...new Set(bad)].slice(0,20))console.log('  '+b);process.exit(1);}
console.log('nothing hung; every complaint was in plain words');
