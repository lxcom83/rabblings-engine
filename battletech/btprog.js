/* BattleTech: The Crescent Hawk's Inception: what the player's own program file holds besides code: its messages and its tables. Our own code.
   Nothing of the game is kept here: each message is asked for by its first few words and comes, whole, out of the player's copy; tables are read from
   places found by study of the two releases (Amiga 2.3, DOS 1.03) and checked before use.
     RabBTProg.open(bytes) -> {amiga, say(start) -> text, bytes(name,n), words(name,n), pairs, offsets}
     RabBTProg.exepack(bytes), RabBTProg.hunks(bytes)   the two ways the program is packed */
(function(root){
'use strict';
const u16=(b,o)=>b[o]|b[o+1]<<8,b32=(b,o)=>(b[o]<<24|b[o+1]<<16|b[o+2]<<8|b[o+3])>>>0;
/* DOS: a program packed by EXEPACK: runs are put back from the end to the start */
function exepack(b){if(b[0]!==0x4d||b[1]!==0x5a)throw new Error('this is not a DOS program');const head=u16(b,8)*16,last=u16(b,2),size=last?(u16(b,4)-1)*512+last:u16(b,4)*512,im=b.subarray(head,Math.min(size,b.length)),p=u16(b,22)*16,ip=u16(b,20);
  if(u16(im,p+ip-2)!==0x4252)return im;const dest=u16(im,p+12)*16,out=new Uint8Array(Math.max(dest,p)+64);out.set(im.subarray(0,p));let i=p-1,d=dest;while(i>0&&im[i]===255)i--;
  for(;;){const c=im[i],n=im[i-1]<<8|im[i-2];i-=3;if(i<0||d-n<0)throw new Error('the program file is damaged');if((c&254)===0xb0)out.fill(im[i--],d-n,d);else if((c&254)===0xb2){out.copyWithin(d-n,i-n+1,i+1);if(d<=p+16)out.set(im.subarray(i-n+1,i+1),d-n);i-=n;}else throw new Error('the program file is damaged');d-=n;if(c&1)break;}
  return out.subarray(0,dest);}
/* Amiga: a program in parts ("hunks"), with a list of the places that hold addresses */
function hunks(b){if(b32(b,0)!==0x3f3)throw new Error('this is not an Amiga program');const n=b32(b,8);let o=20+n*4;const H=[],room=l=>{if(l>4<<20||H.length>63)throw new Error('the program file is damaged');return l;};
  while(o<b.length){const t=b32(b,o)&0x3fffffff;o+=4;if(t===0x3e9||t===0x3ea){const l=room(b32(b,o)*4);H.push(b.slice(o+4,o+4+l));o+=4+l;}else if(t===0x3eb){room(b32(b,o)*4);H.push(new Uint8Array(0));o+=4;}
    else if(t===0x3ec){while(b32(b,o))o+=8+4*b32(b,o);o+=4;}else if(t===0x3f0){while(b32(b,o))o+=8+4*b32(b,o);o+=4;}else if(t!==0x3f2)break;}
  return H;}
/* where each table lies: [part, place] on the Amiga (part 1 is the data), the place in the unpacked program on DOS */
const AT={chart:[[0,0x1ec56],0x1d1cb],places:[[1,0x64],0x27eb0],patches:[[0,0x1ed68],0x1d2dd],wood:[[0,0x201e8],0x1e75d],fliph:[[0,0x20268],0x1e7dd],flipv:[[0,0x20288],0x1e7fd],dots:[[0,0x202a8],0x1e81d],windows:[[1,0x1530],0x285b0],menus:[[1,0x15c2],0x28642],
  steps:[[1,0x164],0x280f0],armour:[[1,0x1351],0x3bb8c],armourPrice:[[1,0x1436],0x3bcda],weaponPrice:[[1,0x1450],0x3bcf4],healPrice:[[1,0x147c],0x3bd20],frames:[[1,0x1850],0x288d0],drift:[[1,0x6ec],0x37052],films:[[1,0x1c40],0],buildings:[[1,0x7d6],0],grass:[[1,0x2260],0x370de],men:[[1,0x1024],0x3a7c6],mechs:[[1,0x1034],0x3a7d6],scene:[[1,0x8dd],0x381ca],mendPrice:[[1,0x144a],0x3bcee],healDice:[[1,0xa64],0x393b2],rubbleX:[[1,0x916],0x383e2],rubbleY:[[1,0x91e],0x383ea],quizAt:[[1,0xa84],0x39674],quizIs:[[1,0xaac],0x3969c],
  kinds:[[1,0x8a6],0x38192],kindLook:[[1,0x8d2],0x381be],wild:[[1,0xae8],0x39ba8],spreadX:[[1,0x8f7],0x383f2],spreadY:[[1,0x903],0x383fe],less:[[1,0x90f],0x3840a],refitArmour:[[1,0x926],0x38bd4],refitPrice:[[1,0x944],0x38b3c],reload:[[1,0x931],0x38e10],
  where:[[1,0xc34],0x39bf2],missiles:[[1,0xc60],0x39c1e],moved:[[1,0xb21],0x39aca],facing:[[1,0xb12],0x39aba],weapons:[[1,0xcca],0x39c88],guns:[[1,0xafc],0x39aa4],muzzle:[[1,0xb2e],0x39ad8],rescued:[[1,0x954],0x38c2a],rescueX:[[1,0x95b],0x38c32],rescueY:[[1,0x963],0x38c3a],hole:[[1,0xac2],0x3993e],termX:[[1,0x97e],0x38f7e],termY:[[1,0x99f],0x38fa0],termKind:[[1,0x9c0],0x38fc2],doorShow:[[1,0x9ee],0x3921e],doorX:[[1,0x9fa],0x3922a],doorY:[[1,0xa06],0x39236],doorRed:[[1,0xa12],0x39242],doorBlue:[[1,0xa1e],0x3924e],doorYellow:[[1,0xa2a],0x3925a],password:[[1,0xa36],0x391ce],hallDots:[[0,0x203a2],0x1e917],hall:[[1,0x96c],0x38e6c],bars:[[1,0x75e],0x37f4a],arrows:[[0,0x1d50a],0x26d29]};
/* a mark of each table's first 16 bytes: not the table, only enough to know it again. A program that somebody has changed keeps its tables, but not always in the
   same place: each is then looked for by its mark, and one that was changed itself (the chart of towns, say) lies as far from its neighbour as it always did */
const MARK={chart:[650169416,650169416],places:[1768495365,1768495365],patches:[254231063,254231063],wood:[3861379503,3861379503],fliph:[4289022005,4289022005],flipv:[244597877,244597877],dots:[3673213837,3411158387],windows:[1726283843,589326035],menus:[1578895417,1035172788],steps:[4186339194,4186339194],armour:[3480703100,611534779],armourPrice:[424433358,6008516],weaponPrice:[2764001363,1969189923],healPrice:[1975750245,1855695374],frames:[999247754,2492657412],drift:[1501527964,258419934],films:[1404856796,0],buildings:[1933854373,0],grass:[2005719325,147965477],men:[2065731861,2065731861],mechs:[444566212,1789492729],scene:[494370006,494370006],mendPrice:[1233970711,689266035],healDice:[248960900,248960900],rubbleX:[3295325062,3295325062],rubbleY:[3694701680,1601722120],quizAt:[3584999336,470234594],quizIs:[1168061212,2789620814],kinds:[4124014255,1064944071],kindLook:[803711772,1541263451],wild:[2817972623,557722691],spreadX:[2510281256,2510281256],spreadY:[1403240389,1403240389],less:[763492466,1933543216],refitArmour:[3604624870,1505351030],refitPrice:[1895429593,3647747697],reload:[1122217611,2193663432],where:[2103569525,2103569525],missiles:[3050149534,3050149534],moved:[2177040534,4023576642],facing:[3817454735,3817454735],weapons:[896787308,896787308],guns:[598373023,598373023],muzzle:[325040284,325040284],rescued:[1751410164,1598334901],rescueX:[3164597907,3164597907],rescueY:[2893068437,3701365103],hole:[2669577374,2669577374],termX:[75023687,75023687],termY:[4011996421,4011996421],termKind:[3058704092,3058704092],doorShow:[4214229381,4214229381],doorX:[2628667953,2628667953],doorY:[2883709512,2883709512],doorRed:[3392875514,3392875514],doorBlue:[432730317,432730317],doorYellow:[640723302,2834103858],password:[1784442483,738858732],hallDots:[2576280340,2030803714],hall:[1404308158,1404308158],bars:[2738800885,3214659797],arrows:[497680825,497680825]};
const mark=(b,o)=>{let h=2166136261;for(let i=0;i<16;i++)h=Math.imul(h^b[o+i],16777619)>>>0;return h;};
function locate(parts,amiga){const A=amiga?0:1,where={},names=Object.keys(AT).filter(n=>amiga||AT[n][1]),known=n=>amiga?AT[n][0]:[0,AT[n][1]];let same=0;for(const n of names){const [k,o]=known(n);if(parts[k]&&o+16<=parts[k].length&&mark(parts[k],o)===MARK[n][A])same++;}
  if(same===names.length)return {where:Object.fromEntries(names.map(n=>[n,known(n)])),moved:0,changed:[]};
  const wanted=new Map();for(const n of names)if(!wanted.has(MARK[n][A]))wanted.set(MARK[n][A],n);const hits={};parts.forEach((b,k)=>{for(let o=0;o+16<=b.length;o++){const n=wanted.get(mark(b,o));if(n)(hits[n]=hits[n]||[]).push([k,o]);}});
  const changed=[];   /* (a mark met all over the place, as that of a table that begins with zeros, tells nothing) */
  for(const n of names){const [k,o]=known(n),h=(hits[n]||[]).filter(x=>x[0]===k);if(h.length&&h.length<9)where[n]=h.reduce((a,x)=>Math.abs(x[1]-o)<Math.abs(a[1]-o)?x:a);}
  const found=Object.keys(where);if(found.length<names.length*.6)throw new Error('this release of the game is not known yet. Known: Amiga 2.3 and DOS 1.03, and programs changed from those');
  for(const n of names)if(!where[n]){const [k,o]=known(n);let best=null;for(const f of found){const [fk,fo]=known(f);if(fk===k&&(!best||Math.abs(fo-o)<Math.abs(known(best)[1]-o)))best=f;}if(!best)throw new Error('the '+n+' table is missing from the program');where[n]=[k,o+where[best][1]-known(best)[1]];changed.push(n);}
  return {where,moved:found.filter(n=>where[n][1]!==known(n)[1]).length,changed};}
function open(bytes){const amiga=b32(bytes,0)===0x3f3,parts=amiga?hunks(bytes):[exepack(bytes)];
  const L=locate(parts,amiga),place=name=>{const a=L.where[name];if(!a)throw new Error(name);return [parts[a[0]],a[1]];};
  const P={amiga,parts,changed:L.changed,moved:L.moved,bytes(name,n,at){const [b,o]=place(name);return b.slice(o+(at||0),o+(at||0)+n);},
    words(name,n,at){const [b,o]=place(name),r=[];for(let i=0;i<n;i++){const q=o+(at||0)+i*2,v=amiga?b[q]<<8|b[q+1]:u16(b,q);r.push(v<<16>>16);}return r;},
    longs(name,n){const w=P.words(name,n*2),r=[];for(let i=0;i<n;i++){const a=w[i*2]&65535,c=w[i*2+1]&65535;r.push(amiga?a*65536+c:c*65536+a);}return r;}};
  /* the weapons, 18 bytes each: a name of 11, [11] damage, [12] shots, [13] heat, [14] near ranges, [15] far, [16] the skill. DOS leaves the last byte out */
  P.weapons=n=>{const b=P.bytes('weapons',n*18),knife=[75,110,105,102,101],step=knife.every((c,i)=>b[17+i]===c)?17:18,r=new Uint8Array(n*18);for(let i=0;i<n;i++)r.set(b.subarray(i*step,i*step+17),i*18);return r;};
  /* a table of addresses -> 'part:place' of what each points at (the Amiga's are places in the data part, the DOS ones segment and offset) */
  P.pointers=(name,n)=>{if(amiga)return P.longs(name,n).map(v=>'1:'+v);const w=P.words(name,n*2).map(v=>v&65535),r=[];for(let i=0;i<n;i++)r.push('0:'+(w[i*2+1]*16+w[i*2]));return r;};
  /* messages: ended by a 0; asked for by how they begin */
  /* a message's start is looked for after a 0 or after code first; a few follow a branch whose last byte looks like a letter, so anywhere will do after that */
  const seen=new Map(),find=(start,any)=>{for(const b of parts)for(let i=0;i+start.length<b.length;i++){let j=0;while(j<start.length&&b[i+j]===start.charCodeAt(j))j++;if(j<start.length||(!any&&i&&b[i-1]>=32&&b[i-1]<127&&!(b[i-1]===0x75&&b[i-2]===0x4e)))continue;let s='';for(let q=i;q<b.length&&b[q];q++)s+=String.fromCharCode(b[q]);return s;}return null;};
  const whole=t=>{for(const b of parts)for(let i=1;i+t.length<b.length;i++){if(b[i]!==t.charCodeAt(0)||b[i+t.length]||b[i-1]>=32&&b[i-1]<127)continue;let j=1;while(j<t.length&&b[i+j]===t.charCodeAt(j))j++;if(j===t.length)return t;}return null;};
  P.say=start=>{if(seen.has(start))return seen.get(start);const s=whole(start)||find(start,false)||find(start,true);   /* a message that is just these letters goes before a longer one that begins with them ("Med", "Medical") */if(s==null)throw new Error('the program does not hold the message that begins "'+start+'"');seen.set(start,s);return s;};
  P.exact=text=>{for(const b of parts)for(let i=1;i+text.length<b.length;i++){let j=0;while(j<text.length&&b[i+j]===text.charCodeAt(j))j++;if(j===text.length&&!b[i+j])return text;}throw new Error('no message '+text);};
  P.has=s=>{try{P.say(s);return true;}catch(e){return false;}};
  /* the Amiga's letter pairs: 16 first letters, then 8 followers for each */
  if(amiga){const b=parts[1];let at=-1;for(let i=0;i<b.length-144&&at<0;i++)if(b[i]===32&&b[i+1]===101&&b[i+2]===111&&b[i+3]===116&&b[i+4]===97&&b[i+5]===110&&b[i+6]===105)at=i;if(at<0)throw new Error('the letter table is missing');P.pairs=b.slice(at,at+144);}
const pl=P.bytes('places',256);for(let k=1;k<=10;k++)if(pl.indexOf(k)<0)throw new Error('the program\'s chart of towns cannot be found');
  return P;}
const api={open,exepack,hunks};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTProg=api;
})(typeof self!=='undefined'?self:this);
