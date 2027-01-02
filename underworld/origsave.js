/* Ultima Underworld I and II: the original games' own saves (a SAVE1-SAVE4 folder: PLAYER.DAT, LEV.ARK, BGLOBALS.DAT, SCD.ARK, DESC),
   read into a game of ours. Nothing is ever written back. Where things lie was read from the programs and from saves made on DOSBox
   (FORMATS.md, "PLAYER.DAT"). Left behind: spells that were still running, and how tired you were. */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,u32=(b,o)=>(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0;
/* PLAYER.DAT is scrambled, each game in its own way. Gives the player's block: the file from its second byte on */
function open1(d){const b=d.slice();let k=3;for(let i=1;i<=0xdc&&i<b.length;i++){if(i===81||i===161)k=3;if(i<0xd3)b[i]^=d[0]+k&255;k+=3;}return b.subarray(1);}
function open2(d){let m=d[0]+7&255;const K=new Uint8Array(80);for(let i=0;i<80;i++)K[i]=m=m+6&255;for(let i=0;i<16;i++)K[i*5]=m=m+7&255;for(let i=0;i<4;i++)K[i*12]=m=m+0x29&255;for(let i=0;i<11;i++)K[i*7]=m=m+0x49&255;
  const b=d.slice(1);for(let o=0;o<0x37d;o++){const i=o%80,c=d[o+1];b[o]=i?c^(b[o-1]+d[o]+K[i]&255):c^K[0];}return b;}
const WHERE=['head','body','hands','legs','feet','shoulder1','shoulder2','right','left','ring1','ring2'];
/* what a PLAYER.DAT says, in plain form */
function readPlayer(d,uw2){const b=uw2?open2(d):open1(d),P={};let n='';for(let i=0;i<14&&b[i];i++)n+=String.fromCharCode(b[i]);
  Object.assign(P,{name:n,str:b[0x1e],dex:b[0x1f],int:b[0x20],skills:Array.from(b.subarray(0x21,0x35)),hp:b[0x35],maxhp:b[0x36],mana:b[0x37],maxmana:b[0x38],hunger:b[0x39],level:b[0x3d],
    runes:[],shelf:[],xp:u32(b,0x4e),points:b[0x52],x:u16(b,0x54)/256,y:u16(b,0x56)/256,z:(u16(b,0x58)&0x3ff)/256,yaw:u16(b,0x5a)/65536*Math.PI*2,lvl:u16(b,0x5c)});
  for(let i=0;i<24;i++)if(b[0x44+(i>>3)]>>7-(i&7)&1)P.runes.push(i);for(let i=0;i<3;i++)if(b[0x47+i]<24)P.shelf.push(b[0x47+i]);
  const k=b[0x64];Object.assign(P,{left:!(k&1),female:!!(k&2),face:k>>2&7,cls:k>>5,easy:!!b[uw2?0x301:0xb4]});
  P.poison=uw2?b[0x60]>>1&15:b[0x5f]>>2&15;P.orb=!uw2&&!!(b[0x60]&32);
  const Q=P.quest={},V=P.vars=new Array(256).fill(0);
  if(uw2){for(let i=0;i<128;i++)if(b[0x66+(i>>2)*4]>>(i&3)&1)Q[i]=1;for(let i=128;i<147;i++)Q[i]=b[0xe6+i-128];for(let i=0;i<128;i++)V[i]=u16(b,0xf9+i*2);P.xclock=Array.from(b.subarray(0x36d,0x37d));}
  else{const w=u32(b,0x65);for(let i=0;i<32;i++)if(w>>>i&1)Q[i]=1;for(let i=32;i<37;i++)Q[i]=b[0x69+i-32];for(let i=0;i<64;i++)V[i]=b[0x70+i];if(P.lvl===7&&!P.orb)P.manaKept=b[0xb0];}
  P.time=u32(b,uw2?0x369:0xce)/256/60;
  /* what you carry: 8-byte records in the levels' own layout, numbered from 1, and 19 places */
  const at=(uw2?0x3e3:0x138)-1-8,slots=(uw2?0x3a3:0xf8)-1,count=Math.max(0,u16(d,uw2?0x37e:0xd3)-1);
  const read=(i,deep)=>{const o=at+i*8;if(i<1||i>count||o+8>b.length)return null;const a=u16(b,o),p=u16(b,o+2),q=u16(b,o+4),l=u16(b,o+6);
    const t={id:a&511,flags:a>>9&7,enchant:a>>12&1,doordir:a>>13&1,invis:a>>14&1,isq:a>>15,tex:a>>9&127,z:p&127,heading:p>>7&7,y:p>>10&7,x:p>>13&7,quality:q&63,owner:l&63,link:l>>6,kids:[]};
    if(!t.isq&&t.link&&deep<12){const seen=new Set();for(let k=t.link;k&&!seen.has(k);){seen.add(k);const c=read(k,deep+1);if(!c)break;t.kids.push(c);k=u16(b,at+k*8+4)>>6;}t.link=0;}return t;};
  P.wear={};P.pack=[];for(let s=0;s<19;s++){const t=read(u16(b,slots+s*2)>>6,0);if(!t)continue;if(s<11)P.wear[WHERE[s]]=t;else{t.place=s-11;P.pack.push(t);}}
  return P;}
const wordsOf=b=>{const m={};if(b)for(let o=0;o+4<=b.length;){const k=u16(b,o),n=u16(b,o+2);o+=4;if(o+n*2>b.length)break;m[k]=Array.from({length:n},(_,i)=>u16(b,o+i*2));o+=n*2;}return m;};
/* game: a Game of ours, new; files: Map of the folder's files by name; UW: uw.js */
function load(game,files,UW){const G=game.G,uw2=!!G.uw2,R=game.R,d=files.get('PLAYER.DAT'),lev=files.get('LEV.ARK');if(!d||d.length<(uw2?0x3c9:0x11e)||!lev)throw new Error('PLAYER.DAT or LEV.ARK is missing');
  const S=readPlayer(d,uw2),no=S.lvl-1;if(!(S.lvl>=1&&S.lvl<=G.levels)||S.str>60||S.hp>S.maxhp+200)throw new Error('PLAYER.DAT could not be read');
  const all=new Map(G.files);all.set('DATA/LEV.ARK',lev);const G2=UW.openGame(all,uw2);if(!G2.level(no))throw new Error('its level is missing');
  game.newPlayer({name:S.name,female:S.female,left:S.left,face:S.face,easy:S.easy,cls:(R.classes[S.cls]||R.classes[0]).id});const P=game.P;
  /* the levels as the save has them: read by the same reader, and kept by ours as what has changed since the game's own */
  game.levels.clear();P.seen={};P.notes={};const own=G.level;G.level=G2.level;
  try{for(let n=0;n<G.levels;n++){if(!game.level(n))continue;const m=G2.startMap(n);if(m.seen.length){const s=P.seen[n]={};for(const i of m.seen)s[i]=1;}if(m.notes.length)P.notes[n]=m.notes.map(k=>[(k.x-7)/192*768,(200-k.y)/192*768,k.text]);}}finally{G.level=own;}
  for(const k of ['str','dex','int','level','hunger','points','poison','quest','vars','time','x','y','z','yaw'])P[k]=S[k];
  R.skills.forEach((s,i)=>{P.skills[s.id]=S.skills[i]|0;});P.xp=S.xp;P.exp=Math.floor(S.xp/10);P.xpPoints=Math.floor(S.xp/(R.skill_point_every||3000));
  if(S.xclock)S.xclock.forEach((v,i)=>{P.xclock[i]=v;});if(S.orb)P.orb=true;if(S.manaKept!==undefined&&S.maxmana===0){P.orbHold=true;P.manaKept=S.manaKept;}
  const own1=t=>{const o=game.make(t.id);Object.assign(o,t);o.i=game.uid++;o.kids=t.kids.map(own1);return o;};
  P.pack=S.pack.map(own1);P.wear={};for(const k in S.wear){const s=k==='right'?(P.left?'shield':'weapon'):k==='left'?(P.left?'weapon':'shield'):k;P.wear[s]=own1(S.wear[k]);}
  const L=(root.UWRules||(typeof require!=='undefined'?require('./rules.js'):{})).RUNES||[];P.runes=S.runes.map(i=>L[i]).filter(Boolean);P.shelf=S.shelf.map(i=>L[i]).filter(Boolean);
  P.globals=wordsOf(files.get('BGLOBALS.DAT'));
  if(uw2&&files.get('SCD.ARK')&&G.scd){const A=UW.readArk(files.get('SCD.ARK'),true);P.scd={};P.scdv=2;for(let i=0;i<16;i++){const x=A.get(i),y=G.scd.get(i);if(x&&(!y||x.length!==y.length||x.some((v,k)=>v!==y[k])))P.scd[i]=Array.from(x,v=>v.toString(16).padStart(2,'0')).join('');}game._scd=null;}
  game.no=no;game.L=game.levels.get(no);game.w=game.L.world;P.deepest=Math.max(P.deepest|0,no);game.derive();P.maxhp=S.maxhp;P.maxmana=S.maxmana;P.hp=Math.max(1,Math.min(S.hp,S.maxhp));P.mana=Math.min(S.mana,S.maxmana);game.lastTile=Math.floor(P.y)*64+Math.floor(P.x);P.dead=false;
  const desc=files.get('DESC');return {name:S.name,desc:desc?Array.from(desc).filter(c=>c>31&&c<127).map(c=>String.fromCharCode(c)).join('').slice(0,40):''};}
const api={readPlayer,load};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UWOrigSave=api;
})(typeof self!=='undefined'?self:this);
