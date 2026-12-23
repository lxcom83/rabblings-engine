/* Doom, Doom II and Final Doom in the Rabblings engine: the game's pictures, colours, light tables and sounds, read
   from the player's own IWAD (and any PWADs after it). Our own code, written from the formats as the Unofficial Doom
   Specs describe them (see doom/FORMATS.md); no code from id Software's GPL source is used. Nothing read here is kept.

     const A = DoomAssets.open([wad, ...])   wads as read by import/doom/wad.js (RabWad.readWad), base game first;
                                 a lump in a later file replaces the same name in an earlier one
     A.palette(n=0)              PLAYPAL palette n (14 of them: 0 normal, 1-8 red pain, 9-12 yellow pickup, 13 green suit)
     A.colormap()                COLORMAP: 34 tables of 256 (0 brightest .. 31 darkest, 32 invulnerability, 33 black)
     A.picture(name)             a lump in the picture format -> {w, h, left, top, px (Uint8Array, palette indices),
                                 mask (Uint8Array, 1 where drawn)}; null if missing
     A.flat(name)                a 64x64 floor or ceiling picture -> {w:64, h:64, px}
     A.sprites()                 Map of 4-letter sprite name -> Map of frame letter -> [8 rotations] (or one, rotation 0)
                                 each {lump, flip}
     A.sound(name)               a DS* sound lump -> {rate, samples (Float32Array, -1..1)}; null if missing or not PCM
     A.has(name), A.lump(name)   raw access
     A.game                      'doom' | 'doom2' | 'tnt' | 'plutonia' | 'freedoom' | 'unknown' (from the lumps)
     DoomAssets.rgba(pic, pal, colormap?, light?)  the picture as RGBA (ImageData-shaped {width, height, data}) */
(function(root){
'use strict';
const s16=(u,o)=>(u[o]|u[o+1]<<8)<<16>>16,u16=(u,o)=>u[o]|u[o+1]<<8,u32=(u,o)=>(u[o]|u[o+1]<<8|u[o+2]<<16|u[o+3]<<24)>>>0;

function decodePicture(d,name){
  if(!d||d.length<8)return null;const w=s16(d,0),h=s16(d,2);
  if(w<=0||h<=0||w>4096||h>4096||d.length<8+w*4)return null;
  const px=new Uint8Array(w*h),mask=new Uint8Array(w*h);
  for(let x=0;x<w;x++){let o=u32(d,8+x*4),guard=0,top=-1;
    while(o<d.length&&guard++<256){let row=d[o];if(row===255)break;
      /* tall patches: a top that is not below the last post adds to it (the DeePsea / tall-patch rule) */
      if(top>=0&&row<=top)row+=top;top=row;const len=d[o+1];o+=3;
      for(let i=0;i<len&&o+i<d.length;i++){const y=row+i;if(y>=0&&y<h){px[y*w+x]=d[o+i];mask[y*w+x]=1;}}
      o+=len+1;}}
  return {w,h,left:s16(d,4),top:s16(d,6),px,mask,name};}

function rgba(pic,pal,cmap,light){const n=pic.w*pic.h,out=new Uint8ClampedArray(n*4),map=cmap&&light!=null?cmap.subarray(light*256,light*256+256):null;
  for(let i=0;i<n;i++){if(pic.mask&&!pic.mask[i])continue;let v=pic.px[i];if(map)v=map[v];out[i*4]=pal[v*3];out[i*4+1]=pal[v*3+1];out[i*4+2]=pal[v*3+2];out[i*4+3]=255;}
  return {width:pic.w,height:pic.h,data:out};}

function open(wads){if(!wads||!wads.length)throw new Error('No game file was given.');
  const where=new Map();                                   /* the last file holding a name wins */
  for(const w of wads)w.lumps.forEach((l,i)=>{if(l.size>0||!where.has(l.name))where.set(l.name,{w,i});});
  const lump=n=>{const e=where.get(String(n).toUpperCase());if(!e)return null;try{return e.w.data(e.i);}catch(err){return null;}};
  const has=n=>where.has(String(n).toUpperCase());
  /* lumps between markers (F_START..F_END, S_START..S_END, with the FF_/SS_ spellings PWADs use) */
  function between(starts,ends){const out=new Map();
    /* sections nest (F_START holds F1_START to F3_START), so count how deep we are rather than switching on and off */
    for(const w of wads){let depth=0;w.lumps.forEach((l,i)=>{if(starts.includes(l.name)||/^[FS]\d_START$|^[FS]{2}_START$/.test(l.name)&&starts.some(s=>s[0]===l.name[0])){depth++;return;}
      if(ends.includes(l.name)||/^[FS]\d_END$|^[FS]{2}_END$/.test(l.name)&&ends.some(s=>s[0]===l.name[0])){depth=Math.max(0,depth-1);return;}
      if(depth>0&&l.size>0)out.set(l.name,{w,i});});}
    return out;}
  const flats=between(['F_START','FF_START','F1_START','F2_START'],['F_END','FF_END','F1_END','F2_END']);
  const spriteLumps=between(['S_START','SS_START'],['S_END','SS_END']);
  const pals=[];{const p=lump('PLAYPAL');if(!p||p.length<768)throw new Error('The colour palette (PLAYPAL) is missing. Load the base game file, such as DOOM2.WAD, first.');
    for(let i=0;i+768<=p.length&&i<14*768;i+=768)pals.push(p.subarray(i,i+768));}
  const cmap=lump('COLORMAP');
  const pcache=new Map();
  const A={
    game:has('MAP01')?(has('CAMO1')?'tnt':has('CAVE1')?'plutonia':has('FREEDOOM')?'freedoom':'doom2'):has('E1M1')?(has('FREEDOOM')?'freedoom':'doom'):'unknown',
    has,lump,
    palette(n){return pals[Math.max(0,Math.min(pals.length-1,n|0))];},
    get palettes(){return pals.length;},
    colormap(){return cmap&&cmap.length>=256*32?cmap:null;},
    picture(name){name=String(name).toUpperCase();if(pcache.has(name))return pcache.get(name);const p=decodePicture(lump(name),name);pcache.set(name,p);return p;},
    spritePicture(name){const e=spriteLumps.get(String(name).toUpperCase());if(!e)return A.picture(name);const k='S:'+name;if(pcache.has(k))return pcache.get(k);
      let d=null;try{d=e.w.data(e.i);}catch(err){}const p=decodePicture(d,name);pcache.set(k,p);return p;},
    flat(name){const e=flats.get(String(name).toUpperCase());if(!e)return null;let d;try{d=e.w.data(e.i);}catch(err){return null;}
      if(d.length<4096)return null;return {w:64,h:64,px:d.subarray(0,4096),name};},
    flatNames(){return [...flats.keys()];},
    sprites(){const S=new Map();
      for(const nm of spriteLumps.keys()){if(nm.length<6)continue;const base=nm.slice(0,4);
        const put=(f,r,flip)=>{if(!/^[A-Z\[\]\\^]$/.test(f)||!/^[0-8]$/.test(r))return;let F=S.get(base);if(!F){F=new Map();S.set(base,F);}let rots=F.get(f);if(!rots){rots=[];F.set(f,rots);}
          if(r==='0'){for(let k=0;k<8;k++)if(!rots[k])rots[k]={lump:nm,flip};rots.single=true;}else rots[+r-1]={lump:nm,flip};};
        put(nm[4],nm[5],false);if(nm.length>=8)put(nm[6],nm[7],true);}
      return S;},
    sound(name){const d=lump(name);if(!d||d.length<8||u16(d,0)!==3)return null;const rate=u16(d,2),n=Math.min(u32(d,4),d.length-8);
      /* DMX sounds carry 16 padding bytes at each end of the samples; play the samples between them */
      const pad=n>32?16:0,count=Math.max(0,n-pad*2),out=new Float32Array(count);for(let i=0;i<count;i++)out[i]=(d[8+pad+i]-128)/128;return {rate:rate||11025,samples:out};}};
  return A;}

const api={open,decodePicture,rgba};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DoomAssets=api;
})(typeof self!=='undefined'?self:this);
