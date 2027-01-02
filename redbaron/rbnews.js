/* The career's newspapers, from the player's files: the war's news by date (camphist.dat and ch*.txt) and the story of an ace
   of the squadron lost (aced**.txt), on the original's page (newsback.flc, paper??.flc, page??.bmp, paprclip.bmp). */
(function(root){
  'use strict';
  const BIT={german:1,french:2,british:4,american:8},CODE={german:'gm',french:'fr',british:'br',american:'us'};
  const side=n=>n==='german'?'g':'a';
  /* camphist.dat: from byte 68, 16 to a record: u32 number, u8 year-1900, month, day, 0, nations, 1<<(kind-1), texts */
  function events(b,day){const out=[];if(!b)return out;for(let o=68;o+16<=b.length;o+=16){const id=(b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24)>>>0,m=b[o+5],d=b[o+6],bits=b[o+9];
      if(!id||m<1||m>12||d<1||d>31||!bits)continue;const kinds=[1,2,3,4,5].filter(k=>bits&(1<<(k-1)));if(!kinds.length)continue;
      out.push({id,day:day(1900+b[o+4],m,d),nations:b[o+8],kind:kinds[0],kinds,texts:b[o+10]||1,films:[11,12,13,14,15].map(k=>b[o+k])});}return out;}
  /* (game, 0x4f4dc0) the film of a history page or a card: one of the (up to five) numbers its record names, by a throw: chsNNN.flc
     if there is such a file, else chdNNN.flc; a page that names none has none */
  const filmOf=(e,r)=>{const l=(e.films||[]).filter(Boolean);return l.length?String(l[Math.min(l.length-1,Math.floor(r()*l.length))]).padStart(3,'0'):'';};
  const fileName=(e,v,k)=>'ch'+String(e.id).padStart(4,'0')+(k||e.kind)+v+'.txt';
  /* the pages his nation reads that are dated after `after` and no later than `upTo`: (game, 0x4f4300) every kind, and where
     a date has several kinds, one of them by a throw */
  const due=(list,nation,after,upTo)=>list.filter(e=>(e.nations&BIT[nation])&&e.day>after&&e.day<=upTo).sort((a,b)=>a.day-b.day||a.id-b.id);
  const aceFile=(subject,reader)=>'acedt'+side(subject)+side(reader)+'.txt';
  /* a story's file: the headline, the heading over the column, the column; each %s takes the next of `args` */
  function story(text,args){if(!text)return null;let i=0;const t=String(text).replace(/\0[\s\S]*$/,'').replace(/\r/g,'').replace(/%s/g,()=>args&&args[i]!=null?args[i++]:'').trim().split('\n');
    const head=(t.shift()||'').trim(),title=(t.shift()||'').trim();return {head,title,body:t.map(x=>x.trim()).join('\n').trim()};}
  /* the other kinds' files are their words alone */
  const plain=text=>{const t=String(text).replace(/\0[\s\S]*$/,'').replace(/\r/g,'').trim();return t?{head:'',title:'',body:t}:null;};
  /* (game, 0x4f43e7 to 0x4f4a20) how each of the other kinds is set out on the 640 by 480 screen: the film that opens it, the
     picture over its last frame, the sheet the words are on with where it starts, stops, and how far it goes each so many ms,
     the words' place and size on it, and the picture laid over all */
  const PAGES={
    1:{film:filmOf,over:{pic:'border.bmp',at:[70,90]},words:{at:[112,116],w:416,h:252,px:13,light:true}},
    3:{film:()=>'TYPE.FLC',sheet:{pic:'typepapr.bmp',from:[132,363],to:[132,60],step:[0,-14],ms:300},words:{at:[14,14],w:340,h:304,px:11,line:14},mask:{pic:'typepart.bmp',at:[105,317]}},
    4:{film:()=>'TICKER1.FLC',sheet:{pic:'ticktape.bmp',from:[600,365],to:[43,365],step:[-20,0],ms:60},words:{at:[8,2],w:538,h:16,px:12,run:true},mask:{pic:'tickmask.bmp',at:[0,365]}},
    5:{film:filmOf,sheet:{pic:'textcard.bmp',from:[600,72],to:[300,72],step:[-20,0],ms:40},words:{at:[34,18],w:212,h:288,px:11,line:13},mask:{pic:'textmask.bmp',at:[587,68]}}};
  const two=n=>String(n).padStart(2,'0');
  /* what the campaign room has to show him on coming back: the squadron's aces lost since the last paper, then the news by
     date. Marks them read. texts: name -> string or null */
  function collect(pl,o){const out=[];if(!pl)return out;const since=pl.paperDay;
    if(since!=null){for(const x of pl.news||[]){if(x.kind!=='death'||!x.ace||x.printed)continue;x.printed=true;const name=String(x.name||''),k=name.indexOf(' '),when=o.dateOf(x.day);
        const s=story(o.text(aceFile(pl.nation,pl.nation)),[k<0?'':name.slice(0,k),k<0?name:name.slice(k+1),o.squadron||'',two(when.m)+'/'+two(when.d)+'/'+when.y]);if(s)out.push(s);}
      for(const e of due(o.events,pl.born==='american'?'american':pl.nation,since,pl.day)){const rnd=o.rnd||Math.random,k=e.kinds[Math.min(e.kinds.length-1,Math.floor(rnd()*e.kinds.length))],v=1+Math.floor(rnd()*e.texts),t=o.text(fileName(e,v,k))||o.text(fileName(e,1,k));if(!t)continue;
        const s=k===2?story(t,[]):plain(t);if(s)out.push(Object.assign(s,{kind:k,id:e.id,films:e.films}));}}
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
  /* one of the other kinds, in a box 640 by 480 scaled to its panel: the film plays once, then the sheet slides in with the
     words. env as page's, and add(tag, css) -> an element put in the box; gives back {stop(), finish()} */
  function show(x,env,rnd){const P=PAGES[x.kind],K=P&&P.sheet;let dead=false,skip=false,timer=0;if(!P)return null;
    const layer=(w,h,l,t,z)=>{const c=env.add('canvas','position:absolute;left:'+l/6.4+'%;top:'+t/4.8+'%;width:'+w/6.4+'%;height:'+h/4.8+'%;image-rendering:auto;z-index:'+z);c.width=w;c.height=h;return c;};
    const paint=(c,b,pal)=>{const g=c.getContext('2d'),t=c.ownerDocument.createElement('canvas');t.width=b.w;t.height=b.h;const q=t.getContext('2d'),im=q.createImageData(b.w,b.h),clear=b.clear!==false;
      for(let i=0;i<b.w*b.h;i++){const p=b.px[i];if(!p&&clear)continue;im.data[i*4]=pal[p*3];im.data[i*4+1]=pal[p*3+1];im.data[i*4+2]=pal[p*3+2];im.data[i*4+3]=255;}q.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.clearRect(0,0,c.width,c.height);g.drawImage(t,0,0,c.width,c.height);};
    const wait=ms=>new Promise(r=>{if(skip||dead)return r();timer=setTimeout(r,ms);S.go=()=>{clearTimeout(timer);r();};});
    const S={go:null,stop(){dead=true;if(S.go)S.go();},finish(){skip=true;if(S.go)S.go();}};
    S.done=(async()=>{const back=layer(640,480,0,0,1);let f=null;const nm=P.film(x,rnd||Math.random),b=P.film===filmOf?(nm?await env.read('CHS'+nm+'.FLC')||await env.read('CHD'+nm+'.FLC'):null):await env.read(nm);if(b)try{f=env.fli.open(b);}catch(e){f=null;}
      if(dead)return false;if(!f)return false;const n=f.frames||1;for(let i=0;i<n&&!dead;i++){f.next();if(!skip||i===n-1)paint(back,{w:f.w,h:f.h,px:f.px},f.pal);await wait(f.speed||70);}
      if(dead)return false;const W=P.words,say=(box,l,t)=>{const d=env.add('div','position:absolute;left:'+l+';top:'+t+';white-space:'+(W.run?'nowrap':'pre-wrap')+';overflow:'+(W.run?'hidden':'auto')+';font-family:'+(W.run?'Courier New,Cousine,monospace':'Times New Roman,Tinos,serif')+';color:'+(W.light?'#e8ddd0':'#111')+';font-weight:'+(W.light?'bold':'normal')+';z-index:3');d.dataset.id='column';d.textContent=W.run?x.body.replace(/\s+/g,' '):x.body;return d;};
      const size=(d,w,h)=>{d.style.width=w;d.style.height=h;d.style.fontSize='calc('+W.px+'px*var(--k,1))';d.style.lineHeight=W.line?'calc('+W.line+'px*var(--k,1))':'1.2';};
      if(P.over){const o=env.bitmap(P.over.pic);if(o)paint(layer(o.w,o.h,...P.over.at,2),o,f.pal);size(say(null,W.at[0]/6.4+'%',W.at[1]/4.8+'%'),W.w/6.4+'%',W.h/4.8+'%');return true;}
      const sh=env.bitmap(K.pic),m=P.mask&&env.bitmap(P.mask.pic);if(!sh)return false;const c=layer(sh.w,sh.h,...K.from,2);paint(c,sh,f.pal);if(m)paint(layer(m.w,m.h,...P.mask.at,5),m,f.pal);
      const t=say(null,'0','0');t.style.zIndex=4;size(t,W.w/6.4+'%',W.h/4.8+'%');let at=K.from.slice();
      const put=()=>{c.style.left=at[0]/6.4+'%';c.style.top=at[1]/4.8+'%';t.style.left=(at[0]+W.at[0])/6.4+'%';t.style.top=(at[1]+W.at[1])/4.8+'%';};put();
      while(!dead&&!(at[0]===K.to[0]&&at[1]===K.to[1])){await wait(K.ms);if(skip)at=K.to.slice();else at=at.map((v,i)=>K.step[i]<0?Math.max(K.to[i],v+K.step[i]):v);put();}
      /* a message on the tape is longer than the tape: it runs on past it */
      if(W.run&&!dead){const over=()=>t.scrollWidth-t.clientWidth;while(!dead&&t.scrollLeft<over()-1){await wait(60);t.scrollLeft+=skip?over():4*(t.clientWidth/W.w);}}
      return !dead;})();
    return S;}
  const api={PAGES,plain,show,events,fileName,due,aceFile,story,collect,page,BIT};
  if(typeof module!=='undefined')module.exports=api;else root.RabRBNews=api;
})(typeof window!=='undefined'?window:globalThis);
