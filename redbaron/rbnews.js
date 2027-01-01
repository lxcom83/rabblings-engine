/* The career's newspapers, from the player's files: the war's news by date (camphist.dat and ch*.txt) and the story of an ace
   of the squadron lost (aced**.txt), on the original's page (newsback.flc, paper??.flc, page??.bmp, paprclip.bmp). */
(function(root){
  'use strict';
  const BIT={german:1,french:2,british:4,american:8},CODE={german:'gm',french:'fr',british:'br',american:'us'};
  const side=n=>n==='german'?'g':'a';
  /* camphist.dat: from byte 68, 16 to a record: u32 number, u8 year-1900, month, day, 0, nations, 1<<(kind-1), texts */
  function events(b,day){const out=[];if(!b)return out;for(let o=68;o+16<=b.length;o+=16){const id=(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,m=b[o+5],d=b[o+6],bits=b[o+9];
      if(!id||m<1||m>12||d<1||d>31||!bits)continue;out.push({id,day:day(1900+b[o+4],m,d),nations:b[o+8],kind:1+Math.round(Math.log2(bits&-bits)),texts:b[o+10]||1});}return out;}
  const fileName=(e,v)=>'ch'+String(e.id).padStart(4,'0')+e.kind+v+'.txt';
  /* the newspapers (kind 2) his nation reads that are dated after `after` and no later than `upTo` */
  const due=(list,nation,after,upTo)=>list.filter(e=>e.kind===2&&(e.nations&BIT[nation])&&e.day>after&&e.day<=upTo).sort((a,b)=>a.day-b.day||a.id-b.id);
  const aceFile=(subject,reader)=>'acedt'+side(subject)+side(reader)+'.txt';
  /* a story's file: the headline, the heading over the column, the column; each %s takes the next of `args` */
  function story(text,args){if(!text)return null;let i=0;const t=String(text).replace(/\0[\s\S]*$/,'').replace(/\r/g,'').replace(/%s/g,()=>args&&args[i]!=null?args[i++]:'').trim().split('\n');
    const head=(t.shift()||'').trim(),title=(t.shift()||'').trim();return {head,title,body:t.map(x=>x.trim()).join('\n').trim()};}
  const two=n=>String(n).padStart(2,'0');
  /* what the campaign room has to show him on coming back: the squadron's aces lost since the last paper, then the news by
     date. Marks them read. texts: name -> string or null */
  function collect(pl,o){const out=[];if(!pl)return out;const since=pl.paperDay;
    if(since!=null){for(const x of pl.news||[]){if(x.kind!=='death'||!x.ace||x.printed)continue;x.printed=true;const name=String(x.name||''),k=name.indexOf(' '),when=o.dateOf(x.day);
        const s=story(o.text(aceFile(pl.nation,pl.nation)),[k<0?'':name.slice(0,k),k<0?name:name.slice(k+1),o.squadron||'',two(when.m)+'/'+two(when.d)+'/'+when.y]);if(s)out.push(s);}
      for(const e of due(o.events,pl.born==='american'?'american':pl.nation,since,pl.day)){const v=1+Math.floor((o.rnd||Math.random)()*e.texts),s=story(o.text(fileName(e,v))||o.text(fileName(e,1)),[]);if(s)out.push(s);}}
    pl.paperDay=pl.day;return out;}
  /* the page: on a 640 by 480 canvas over the room, then the column on its clipped card. env: {read, fli, bitmap, get} */
  async function page(canvas,nation,env){const g=canvas.getContext('2d'),code=CODE[nation]||'br';
    const film=async n=>{const b=await env.read(n);if(!b)return null;try{const f=env.fli.open(b);for(let i=0;i<(f.frames||1);i++)f.next();return f;}catch(e){return null;}};
    const back=await film('NEWSBACK.FLC'),paper=await film('PAPER'+code.toUpperCase()+'.FLC');
    const draw=(w,h,px,pal,step,x,y)=>{const c=canvas.ownerDocument.createElement('canvas');c.width=w;c.height=h;const t=c.getContext('2d'),im=t.createImageData(w,h);
      for(let i=0;i<w*h;i++){const p=px[i];if(!p)continue;im.data[i*4]=pal[p*step];im.data[i*4+1]=pal[p*step+1];im.data[i*4+2]=pal[p*step+2];im.data[i*4+3]=255;}t.putImageData(im,0,0);g.drawImage(c,x,y);};
    g.clearRect(0,0,640,480);if(back)draw(back.w,back.h,back.px,back.pal,3,0,0);
    const sheet=env.bitmap('page'+code+'.bmp');if(sheet&&paper)draw(sheet.w,sheet.h,sheet.px,paper.pal,3,0,70);
    const clip=env.bitmap('paprclip.bmp');return {drawn:!!(back&&sheet&&paper),card:h=>{if(clip&&paper){g.save();g.beginPath();g.rect(290,80,clip.w,h);g.clip();draw(clip.w,clip.h,clip.px,paper.pal,3,290,80);g.restore();}}};}
  const api={events,fileName,due,aceFile,story,collect,page,BIT};
  if(typeof module!=='undefined')module.exports=api;else root.RabRBNews=api;
})(typeof window!=='undefined'?window:globalThis);
