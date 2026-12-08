// Hand-made Xeen test files (no game data): a tiny .CC and .CUR built from scratch.
const X=require('../xeen/xeen.js');
function packCC(files,scramble){ // files: [[name, Uint8Array]]
 const n=files.length,index=new Uint8Array(n*8),parts=[];let pos=2+n*8;
 files.forEach(([nm,data],i)=>{const id=X.nameId(nm),o=i*8;index.set([id&255,id>>8,pos&255,(pos>>8)&255,pos>>16,data.length&255,data.length>>8,0],o);
  parts.push(scramble?data.map(b=>b^0x35):data);pos+=data.length;});
 // scramble the index the opposite way to how the reader unscrambles it
 let k=0xAC;for(let i=0;i<index.length;i++){const v=(index[i]-k)&255;index[i]=((v>>2)|(v<<6))&255;k=(k+0x67)&255;}
 const out=new Uint8Array(pos);out[0]=n&255;out[1]=n>>8;out.set(index,2);let p=2+n*8;for(const d of parts){out.set(d,p);p+=d.length;}return out;}
function sprite(){ // one frame, one cell: 4x2 pixels using each kind of drawing command
 const cell=[0,0,4,0,0,0,2,0,
  5,0, 0x01,7,8, 0x40,9,          // line 0: x=0, two plain pixels (7,8), then colour 9 three times -> 5 wide... (run of 3)
  3,1, 0x80,4,5];                 // line 1: x=1, two-colour pair 4,5 twice
 const body=new Uint8Array(6+cell.length);body.set([1,0,6,0,0,0],0);body.set(cell,6);return body;}
function maze(id,outdoors){const b=new Uint8Array(892);
 for(let i=0;i<256;i++){b[i*2]=outdoors?0x02:0;b[i*2+1]=0;}
 if(!outdoors){b[(5*16+5)*2]=0x00;b[(5*16+5)*2+1]=0x80;}  // square 5,5 has a north wall of type 8
 b[768]=id;b[770]=0;b[772]=0;b[774]=0;b[776]=0;b[780]=0;b[781]=outdoors?0x80:0;
 for(let i=0;i<16;i++){b[782+i]=i;b[798+i]=i;}b[826]=3;return b;}
function mob(){const b=[];for(let i=0;i<16;i++)b.push(i===0?7:255);for(let i=0;i<16;i++)b.push(i===0?1:255);for(let i=0;i<16;i++)b.push(255);
 b.push(3,4,0,2, 255,255,255,255, 6,7,0,0, 255,255,255,255, 255,255,255,255);return new Uint8Array(b);}
function pal(){const p=new Uint8Array(768);for(let i=0;i<256;i++){p[i*3]=i&63;p[i*3+1]=63;p[i*3+2]=0;}return p;}
module.exports={packCC,
 cc:()=>packCC([['mm4.pal',pal()],['ftown1.fwl',sprite()]],true),
 cur:()=>packCC([['maze0001.dat',maze(1,true)],['maze0001.mob',mob()],['maze0025.dat',maze(25,false)]],false)};
if(require.main===module){const fs=require('fs'),d=process.argv[2]||'.';fs.writeFileSync(d+'/XEEN.CC',module.exports.cc());fs.writeFileSync(d+'/XEEN.CUR',module.exports.cur());console.log('wrote test XEEN.CC and XEEN.CUR to',d);}
