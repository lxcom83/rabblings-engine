/* Amiga disks and bitplane pictures (import/adf.js, import/amiga.js), on a disk and pictures made here by hand. Run: node tests/amiga.js */
const A=require('../import/adf.js'),P=require('../import/amiga.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;};
/* a small OFS disk: the files given, the last one inside a drawer */
function disk(name,files){const b=Buffer.alloc(901120),B=i=>b.subarray(i*512,i*512+512),root=880;let next=2;const take=()=>{while(next===root||next===881)next++;return next++;};
  const sum=i=>{const x=B(i);x.writeUInt32BE(0,20);let s=0;for(let k=0;k<512;k+=4)s=(s+x.readUInt32BE(k))>>>0;x.writeUInt32BE((-s)>>>0,20);},put=(i,s)=>{const x=B(i);x[432]=s.length;x.write(s,433,'latin1');};
  const hash=s=>{let h=s.length;for(const c of s.toUpperCase())h=(h*13+c.charCodeAt(0))&0x7ff;return h%72;},link=(dir,i,s)=>{const d=B(dir),o=24+hash(s)*4;B(i).writeUInt32BE(d.readUInt32BE(o),496);d.writeUInt32BE(i,o);};
  b.write('DOS\0',0,'latin1');const r=B(root);r.writeUInt32BE(2,0);r.writeUInt32BE(72,12);r.writeInt32BE(1,508);put(root,name);const dirs={};
  for(const [path,data] of files){const q=path.split('/'),f=q.pop();let at=root;if(q.length){const d=q[0];if(!dirs[d]){const i=dirs[d]=take(),x=B(i);x.writeUInt32BE(2,0);x.writeUInt32BE(i,4);x.writeInt32BE(2,508);x.writeUInt32BE(root,500);put(i,d);link(root,i,d);}at=dirs[d];}
    const h=take(),x=B(h);x.writeUInt32BE(2,0);x.writeUInt32BE(h,4);x.writeInt32BE(-3,508);x.writeUInt32BE(at,500);x.writeUInt32BE(data.length,324);put(h,f);const bl=[];for(let o=0;o<data.length;o+=488)bl.push(take());
    x.writeUInt32BE(Math.min(72,bl.length),8);x.writeUInt32BE(bl[0]||0,16);
    bl.forEach((k,i)=>{const y=B(k),part=data.subarray(i*488,i*488+488);y.writeUInt32BE(8,0);y.writeUInt32BE(h,4);y.writeUInt32BE(i+1,8);y.writeUInt32BE(part.length,12);y.writeUInt32BE(bl[i+1]||0,16);Buffer.from(part).copy(y,24);sum(k);});
    let hd=h;for(let c=0;c<bl.length;c+=72){if(c){const e=take(),y=B(e);y.writeUInt32BE(16,0);y.writeUInt32BE(e,4);y.writeInt32BE(-3,508);y.writeUInt32BE(h,500);y.writeUInt32BE(Math.min(72,bl.length-c),8);B(hd).writeUInt32BE(e,504);hd=e;}bl.slice(c,c+72).forEach((k,i)=>B(hd).writeUInt32BE(k,308-i*4));}
    link(at,h,f);}
  for(let i=2;i<1760;i++)if([2,16].includes(B(i).readUInt32BE(0)))sum(i);return new Uint8Array(b);}
module.exports={disk};if(require.main!==module)return;
const big=Uint8Array.from({length:50000},(_,i)=>(i*7+(i>>8))&255),d=A.open(disk('My Disk',[['hello',Buffer.from('hi there')],['BIG.DAT',big],['Drawer/inside',Buffer.from('deep')]]));
ok(d.name==='My Disk'&&d.kind==='OFS'&&d.files.size===3,'the disk\'s name, kind and files');
ok(Buffer.from(d.get('hello')).toString()==='hi there','a small file');ok(Buffer.compare(Buffer.from(d.get('BIG.DAT')),Buffer.from(big))===0,'a file longer than one block of its list can hold, byte for byte');
ok(Buffer.from(d.get('Drawer/inside')).toString()==='deep','a file in a drawer');ok(d.problems.length===0,'nothing wrong is reported on a good disk');
let threw=false;try{A.open(new Uint8Array(1000));}catch(e){threw=true;}ok(threw,'a file that is no disk is refused');
/* a disk with one file that says it is 4 GB: no more comes back than the disk holds */
{const b=Buffer.alloc(901120);b.write('DOS');const R=880*512,F=881*512,sum=o=>{let t=0;b.writeUInt32BE(0,o+20);for(let i=0;i<512;i+=4)t=(t+b.readUInt32BE(o+i))>>>0;b.writeUInt32BE(-t>>>0,o+20);};b.writeUInt32BE(2,R);b.writeInt32BE(1,R+508);b.writeUInt32BE(881,R+24);b.writeUInt32BE(2,F);b.writeInt32BE(-3,F+508);b.writeUInt32BE(0xfffffff0,F+512-188);b[F+432]=1;b.write('A',F+433);sum(R);sum(F);const d=A.open(new Uint8Array(b)),g=d.get('A');ok(g&&g.length<=901120&&d.problems.length>0,'a file cannot be larger than its disk');}
ok(A.open(new Uint8Array(901120)).files.size===0,'an empty disk holds no files');
/* the same picture laid out in each of the four ways comes back the same */
const w=32,h=6,want=Uint8Array.from({length:w*h},(_,i)=>(i*5+(i>>4))&15),wb=w>>3,size=wb*h;
for(const way of ['planes','words','rows','columns']){const b=new Uint8Array(size*4+3);for(let p=0;p<4;p++)for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(want[y*w+x]>>p&1){const X=x>>3,o=way==='planes'?p*size+y*wb+X:way==='rows'?(y*4+p)*wb+X:way==='columns'?p*size+X*h+y:y*wb*4+(x>>4)*8+p*2+(X&1);b[3+o]|=128>>(x&7);}
  ok(Buffer.compare(Buffer.from(P.planes(b,w,h,4,way,3)),Buffer.from(want))===0,'bitplanes laid out by '+way);}
threw=false;try{P.planes(new Uint8Array(10),32,6,4,'planes');}catch(e){threw=true;}ok(threw,'a picture cut short is refused');
ok(JSON.stringify(P.colours([0x0f,0x80,0x07,0x77],0,2))==='[[255,136,0],[119,119,119]]','Amiga colours, 0-15 a part');
ok(JSON.stringify(P.colours([0x07,0x30],0,1,true))==='[[238,102,0]]','ST colours are doubled: 7 is 14 of 15');
console.log('amiga: '+n+' checks passed');
