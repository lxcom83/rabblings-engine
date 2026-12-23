/* The MOD folder (Lucas, 23 Dec): when a player chooses their original game folder and it holds a folder named MOD,
   whatever is in that folder overrides that game's defaults. Players change what they want without touching the
   original files. New races and classes are added this way only (YAML), never from a button in the game.
     MOD/*.yaml          lists laid over the game's own, entry by entry, matched by id (a new id adds an entry);
                         any other value replaces the default. Files are applied in name order, so 10-x.yaml beats 05-x.yaml.
     MOD/portraits/*.png (or .jpg, .gif, .webp) extra portraits offered to every hero
   RabModFolder.collect(files) -> {found, root, yaml:[{name, data}], pictures:[{name, file}], errors:[]}   (async)
   RabModFolder.overlay(base, mod) -> the base with the mod laid over it (base is not changed)
   Our own code. */
(function(root){
'use strict';
const PIC=/\.(png|jpe?g|gif|webp)$/i,MAX_YAML=1<<20,MAX_PIC=4<<20;
// the MOD folder is the one sitting directly in the game folder the player chose ("Game/MOD/..."), or the chosen folder itself
function modPath(f){const p=(f.webkitRelativePath||'').replace(/\\/g,'/');if(!p)return null;const parts=p.split('/');
  const k=parts.findIndex((x,i)=>i<=1&&x.toUpperCase()==='MOD');if(k<0)return null;return {root:parts.slice(0,k+1).join('/'),rest:parts.slice(k+1)};}
async function collect(files){const out={found:false,root:null,yaml:[],pictures:[],errors:[]};const Y=root.RabYaml;
  const list=[...files].map(f=>({f,m:modPath(f)})).filter(x=>x.m&&x.m.rest.length).sort((a,b)=>a.m.rest.join('/').localeCompare(b.m.rest.join('/')));
  for(const {f,m} of list){out.found=true;out.root=m.root;const name=m.rest.join('/');
    if(/\.ya?ml$/i.test(name)&&m.rest.length===1){
      if(f.size>MAX_YAML){out.errors.push(name+': larger than 1 MB, left out');continue;}
      try{const data=Y.parse(await f.text());if(data&&typeof data==='object')out.yaml.push({name,data});else out.errors.push(name+': nothing to read');}
      catch(e){out.errors.push(name+': '+e.message);}}
    else if(m.rest.length===2&&m.rest[0].toLowerCase()==='portraits'&&PIC.test(name)){
      if(f.size>MAX_PIC){out.errors.push(name+': picture larger than 4 MB, left out');continue;}out.pictures.push({name:m.rest[1],file:f});}}
  return out;}
const isIdList=v=>Array.isArray(v)&&v.length>0&&v.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&'id' in x);
function overlay(base,mod){if(mod==null)return base;if(base==null)return mod;
  if(isIdList(mod)&&Array.isArray(base)){const list=base.map(x=>x&&typeof x==='object'?Object.assign({},x):x);
    for(const e of mod){const i=list.findIndex(x=>x&&x.id===e.id);if(i>=0)list[i]=overlay(list[i],e);else list.push(Object.assign({},e));}return list;}
  if(typeof base==='object'&&typeof mod==='object'&&!Array.isArray(base)&&!Array.isArray(mod)){const out=Object.assign({},base);
    for(const k of Object.keys(mod))out[k]=k in base?overlay(base[k],mod[k]):mod[k];return out;}
  return mod;}
// a picture the browser can draw, as a small square (data URL)
function pictureURL(file,size){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');const s=Math.min(im.width,im.height);
    g.imageSmoothingEnabled=im.width>size*2;g.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,size,size);URL.revokeObjectURL(u);ok(c.toDataURL('image/png'));};
  im.onerror=()=>{URL.revokeObjectURL(u);no(new Error(file.name+' is not a picture this browser can show'));};im.src=u;});}
root.RabModFolder={collect,overlay,pictureURL,modPath};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RabModFolder;
})(typeof window!=='undefined'?window:globalThis);
