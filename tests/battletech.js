/* BattleTech's file reader (battletech/btfiles.js), on hand-made data in both versions' shapes. Run: node tests/battletech.js */
const T=require('../battletech/btfiles.js');let n=0;const ok=(c,m)=>{if(!c){console.error('FAILED: '+m);process.exit(1);}n++;},same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]),no=(f,m)=>{let t=0;try{f();}catch(e){t=1;}ok(t,m);};
ok(same(T.unpack([3,1,2,3,0xfe,9,0,1,2,7],0,10,true).data,[1,2,3,9,9,...Array(258).fill(7)]),'the three kinds of packed run, big-endian count');
ok(T.unpack([0,2,1,7],0,4,false).data.length===258,'little-endian count');no(()=>T.unpack([5,1,2],0,3,true),'a run that is cut short is refused');no(()=>T.unpack([0xfe],0,1,true),'a repeat with nothing to repeat is refused');
const pack=(d,big)=>{const o=[];for(let i=0;i<d.length;){let k=1;while(k<60000&&d[i+k]===d[i])k++;if(k>2){o.push(0,...(big?[k>>8,k&255]:[k&255,k>>8]),d[i]);i+=k;}else{const c=Math.min(100,d.length-i);o.push(c,...d.slice(i,i+c));i+=c;}}return o;};
const W=320,H=200,want=Uint8Array.from({length:W*H},(_,i)=>i%W<16?(i*3+(i>>6))&15:(i/W|0)>>4);
const dos=way=>{const d=[];d.length=32000;for(let y=0;y<H;y++)for(let x=0;x<160;x++)d[way===2?x*H+y:y*160+x]=want[y*W+x*2]<<4|want[y*W+x*2+1];const p=[way,...pack(d,false)];return Uint8Array.from([p.length&255,p.length>>8,...p]);};
const ami=way=>{const d=Array(32000).fill(0);for(let i=0;i<W*H;i++)for(let p=0;p<4;p++)if(want[i]>>p&1){const y=i/W|0,x=i%W;d[p*8000+(way===2?(x>>3)*H+y:y*40+(x>>3))]|=128>>(x&7);}const p=[way,...pack(d,true)],pal=[];for(let k=0;k<16;k++)pal.push(k&7,(k&7)<<4|7-(k&7));return Uint8Array.from([...pal,p.length>>8,p.length&255,...p]);};
for(const way of [1,2]){const a=T.picture(ami(way)),d=T.picture(dos(way));ok(a.amiga&&!d.amiga,'which version a picture is from is told from the file');ok(same(a.px,want)&&same(d.px,want),'a picture packed '+(way===1?'by rows':'by columns')+' in both versions');}
ok(same(T.picture(ami(1)).pal[3],[102,102,136]),'the Amiga picture brings its own colours, doubled');
no(()=>T.sheet(new Uint8Array(500)),'a file that is no picture is refused');
/* 170 tiles kept unpacked, as the Amiga's star chart is: they are the last of the 250 */
const st=new Uint8Array(34+170*128);st[32]=170*128>>8;st[33]=170*128&255;st[34]=0x80;st[36]=0x80;const q=T.tiles(st);ok(q.n===170&&q.first===80&&q.px[0]===3&&q.px[1]===0,'the unpacked sheet and its first number');
const map=(w,h,at)=>{const b=new Uint8Array(541+w*h);b[3]=w;b[4]=h;let o=541;for(let by=0;by<h;by+=8)for(let bx=0;bx<w;bx+=8)for(let y=0;y<8;y++)for(let x=0;x<8;x++)b[o++]=at(bx+x,by+y);return b;},at=(x,y)=>(x*3+y*5)&255;
const m=T.map(map(32,16,at));ok(m.w===32&&m.h===16&&m.tiles.every((v,i)=>v===at(i%32,i/32|0)),'a map\'s blocks of 8 x 8 are put together');no(()=>T.map(new Uint8Array(700)),'a file that is no map is refused');
const two=T.maps(Uint8Array.from([...map(32,16,at),...map(8,8,at),...new Uint8Array(768)]));ok(two.length===3&&two[1].w===8&&two[2].chart,'the Amiga\'s one file of maps is taken apart');no(()=>T.maps(new Uint8Array(600)),'a damaged file of maps is refused');
console.log('battletech: '+n+' checks passed');
