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
function hunks(b){if(b32(b,0)!==0x3f3)throw new Error('this is not an Amiga program');const n=b32(b,8);let o=20+n*4;const H=[];
  while(o<b.length){const t=b32(b,o)&0x3fffffff;o+=4;if(t===0x3e9||t===0x3ea){const l=b32(b,o)*4;H.push(b.slice(o+4,o+4+l));o+=4+l;}else if(t===0x3eb){H.push(new Uint8Array(b32(b,o)*4));o+=4;}
    else if(t===0x3ec){while(b32(b,o))o+=8+4*b32(b,o);o+=4;}else if(t===0x3f0){while(b32(b,o))o+=8+4*b32(b,o);o+=4;}else if(t!==0x3f2)break;}
  return H;}
/* where each table lies: [part, place] on the Amiga (part 1 is the data), the place in the unpacked program on DOS */
const AT={chart:[[0,0x1ec56],0x1d1cb],places:[[1,0x64],0x27eb0],patches:[[0,0x1ed68],0x1d2dd],wood:[[0,0x201e8],0x1e75d],fliph:[[0,0x20268],0x1e7dd],flipv:[[0,0x20288],0x1e7fd],dots:[[0,0x202a8],0x1e81d],windows:[[1,0x1530],0x285b0],menus:[[1,0x15c2],0x28642],
  steps:[[1,0x164],0x280f0],armour:[[1,0x1351],0x3bb8c],armourPrice:[[1,0x1436],0x3bcda],weaponPrice:[[1,0x1450],0x3bcf4],healPrice:[[1,0x147c],0x3bd20],frames:[[1,0x1850],0x288d0],drift:[[1,0x6ec],0x37052],films:[[1,0x1c40],0],buildings:[[1,0x7d6],0],grass:[[1,0x2260],0x370de],men:[[1,0x1024],0x3a7c6],mechs:[[1,0x1034],0x3a7d6],scene:[[1,0x8dd],0x381ca],mendPrice:[[1,0x144a],0x3bcee],healDice:[[1,0xa64],0x393b2],rubbleX:[[1,0x916],0x383e2],rubbleY:[[1,0x91e],0x383ea],quizAt:[[1,0xa84],0x39674],quizIs:[[1,0xaac],0x3969c]};
function open(bytes){const amiga=b32(bytes,0)===0x3f3,parts=amiga?hunks(bytes):[exepack(bytes)];
  const place=(name)=>{const a=AT[name];if(!a)throw new Error(name);return amiga?[parts[a[0][0]],a[0][1]]:[parts[0],a[1]];};
  const P={amiga,parts,bytes(name,n,at){const [b,o]=place(name);return b.slice(o+(at||0),o+(at||0)+n);},
    words(name,n,at){const [b,o]=place(name),r=[];for(let i=0;i<n;i++){const q=o+(at||0)+i*2,v=amiga?b[q]<<8|b[q+1]:u16(b,q);r.push(v<<16>>16);}return r;},
    longs(name,n){const w=P.words(name,n*2),r=[];for(let i=0;i<n;i++){const a=w[i*2]&65535,c=w[i*2+1]&65535;r.push(amiga?a*65536+c:c*65536+a);}return r;}};
  /* messages: ended by a 0; asked for by how they begin */
  /* a message's start is looked for after a 0 or after code first; a few follow a branch whose last byte looks like a letter, so anywhere will do after that */
  const seen=new Map(),find=(start,any)=>{for(const b of parts)for(let i=0;i+start.length<b.length;i++){let j=0;while(j<start.length&&b[i+j]===start.charCodeAt(j))j++;if(j<start.length||(!any&&i&&b[i-1]>=32&&b[i-1]<127&&!(b[i-1]===0x75&&b[i-2]===0x4e)))continue;let s='';for(let q=i;q<b.length&&b[q];q++)s+=String.fromCharCode(b[q]);return s;}return null;};
  P.say=start=>{if(seen.has(start))return seen.get(start);const s=find(start,false)||find(start,true);if(s==null)throw new Error('the program does not hold the message that begins "'+start+'"');seen.set(start,s);return s;};
  P.exact=text=>{for(const b of parts)for(let i=1;i+text.length<b.length;i++){let j=0;while(j<text.length&&b[i+j]===text.charCodeAt(j))j++;if(j===text.length&&!b[i+j])return text;}throw new Error('no message '+text);};
  P.has=s=>{try{P.say(s);return true;}catch(e){return false;}};
  /* the Amiga's letter pairs: 16 first letters, then 8 followers for each */
  if(amiga){const b=parts[1];let at=-1;for(let i=0;i<b.length-144&&at<0;i++)if(b[i]===32&&b[i+1]===101&&b[i+2]===111&&b[i+3]===116&&b[i+4]===97&&b[i+5]===110&&b[i+6]===105)at=i;if(at<0)throw new Error('the letter table is missing');P.pairs=b.slice(at,at+144);}
  const pl=P.bytes('places',256);for(let k=1;k<=10;k++)if(pl.indexOf(k)<0)throw new Error('this release of the game is not known yet. Known: Amiga 2.3 and DOS 1.03');
  return P;}
const api={open,exepack,hunks};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabBTProg=api;
})(typeof self!=='undefined'?self:this);
